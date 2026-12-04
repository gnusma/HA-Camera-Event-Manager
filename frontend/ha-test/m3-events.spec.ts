import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { Catalog, DraftResponse, Profile } from "../src/domain";

const origin = "http://127.0.0.1:18123";
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
type Saved = {
  id: string; created_at: string; status: string;
  frames: { id: string; camera_id: string; sequence: number }[];
  attempts: { channel: string; outcome: string }[];
};

test("actual M3: native capture, private exact links, SMTP and durable pauses", async ({ page, request }) => {
  const token = process.env.HA_CEM_DISPOSABLE_TOKEN;
  const reader = process.env.HA_CEM_DISPOSABLE_READER_TOKEN;
  if (!token || !reader) throw new Error("Synthetic disposable sessions required");
  const headers = { Authorization: `Bearer ${token}` };
  const config = await (await request.get("/api/config", { headers })).json();
  expect(config.location_name).toBe("HA-CEM Disposable M0");
  expect(["2026.10.4", "2026.12.0"]).toContain(config.version);
  expect((await (await request.get("/api/ha_cem/status", { headers })).json()).milestone).toBe("M6");
  await page.addInitScript(({ origin, token }) => localStorage.setItem("hassTokens", JSON.stringify({
    hassUrl: origin, clientId: `${origin}/`, access_token: token,
    token_type: "Bearer", expires_in: 3600, expires: Date.now() + 3_600_000,
  })), { origin, token });
  page.on("dialog", async (dialog) => { await dialog.accept(); });
  const fixture = async () => (await (await request.get("/api/ha_cem_fixture/status", { headers })).json()) as {
    capture_calls: Record<string, number>;
    push_calls: { data?: { actions: { title: string; uri: string }[]; clickAction: string; image: string; tag: string; priority: string; ttl: number; channel: string }; message: string }[];
    service_calls: number;
  };
  const event = async (id: string): Promise<Saved> => (await (await request.get(`/api/ha_cem/events/${id}`, { headers })).json()).event;
  const archive = async (rule = ""): Promise<{ id: string; name: string; status: string; label: string }[]> =>
    (await (await request.get(`/api/ha_cem/events${rule ? `?rule_id=${rule}` : ""}`, { headers })).json()).events;
  const pauses = async () => (await (await request.get("/api/ha_cem/pauses", { headers })).json()).pauses as
    { id: string; revision: number; expires_at: string | null; reason: string; scope: string; scope_id: string; channel: string }[];
  const panel = page.locator("ha-cem-panel");

  if (process.env.HA_CEM_RESUME_ONLY === "1") {
    const saved = (await (await request.get("/api/ha_cem/events?detection=Synthetic%20M3%20Detection", { headers })).json()).events as Awaited<ReturnType<typeof archive>>;
    expect(saved.every((row) => row.name === "Synthetic M3 Capture")).toBe(true);
    expect(saved.length).toBeGreaterThanOrEqual(2);
    await page.goto(`/ha-cem/event/${saved[1].id}`);
    await expect(panel.getByRole("img", { name: /Saved frame/ })).toBeVisible();
    expect((await event(saved[1].id)).frames).toHaveLength(3);
    await panel.getByRole("link", { name: "Pause Timers", exact: true }).click();
    await expect(panel.getByText(/Disabled indefinitely/)).toBeVisible();
    await expect.poll(async () => (await pauses()).some((row) => row.reason === "synthetic-expiry"), { timeout: 70_000 }).toBe(false);
    expect((await pauses()).some((row) => row.reason === "synthetic-restart")).toBe(true);
    return;
  }

  await page.goto("/ha-cem");
  await expect(panel.getByText("Discovery ready", { exact: true })).toBeVisible();
  const modal = page.getByText("Confirm new HTTP server configuration", { exact: true });
  if (await modal.isVisible()) await page.getByRole("button", { name: "Confirm", exact: true }).click();
  const catalog = async (): Promise<Catalog> => (await (await request.get("/api/ha_cem/discovery", { headers })).json());
  if (process.env.HA_CEM_M3_TLS === "1") {
    await expect.poll(async () => (await catalog()).recipients.some((row) => row.kind === "email_entity")).toBe(true);
  }
  const data = await catalog();
  const yard = data.entities.find((row) => row.domain === "camera" && row.name === "Synthetic Yard")!;
  const gate = data.entities.find((row) => row.domain === "camera" && row.name === "Synthetic Gate")!;
  for (const row of await pauses()) {
    if (row.reason.startsWith("synthetic-") || (row.scope === "camera" && row.scope_id === yard.id)) {
      expect((await request.post("/api/ha_cem/pauses", { headers, data: {
        operation: "resume", id: row.id, revision: row.revision, confirmed: true,
      } })).ok()).toBe(true);
    }
  }
  const smtp = data.recipients.find((row) => row.kind === "email_entity");
  const destination = "action:notify.mobile_app_example_m3_sink";
  const ref = ({ id, entity_id }: { id: string; entity_id: string }) => ({ id, entity_id });
  const profile = {
    name: "Synthetic M3 Capture", site: "Synthetic Site", group: "Synthetic Group",
    primary_camera_id: yard.id,
    cameras: [
      { ref: ref(yard), capture: ref(yard), live: ref(yard), power: "mains", connection: "local_direct" },
      { ref: ref(gate), capture: ref(gate), live: ref(gate), power: "solar", wake_allowed: false },
    ],
    triggers: { items: [{ kind: "bus", event_type: "example_m3_detection", label: "Synthetic M3 Detection" }] },
    conditions: { debounce: 0, cooldown: 0, camera_cooldown: 0 },
    notifications: {
      mode: smtp ? "both" : "push", recipients: [destination], email_recipients: smtp ? [smtp.id] : [],
      mappings: [{ destination_id: destination, device_id: "synthetic", platform: "android" }],
    },
  };
  const newDraft = await request.post("/api/ha_cem/drafts", { headers, data: { profile, step: 12 } });
  expect(newDraft.ok()).toBe(true);
  const saved = (await newDraft.json() as DraftResponse).draft;
  const command = { id: saved.id, operation: "apply", revision: 0, draft_revision: saved.revision, mode: "disabled", confirmed: true };
  expect((await request.post("/api/ha_cem/rules", { headers, data: command })).ok()).toBe(true);
  await page.goto("/ha-cem/rules");
  const card = panel.locator("article").filter({ has: page.locator(`a[href="/ha-cem/wizard/${saved.id}"]`) });
  await card.getByRole("button", { name: "Enable capture and delivery", exact: true }).click();
  await expect(card).toContainText("operating");
  const baseline = await fixture();
  const fire = async (count: number): Promise<Saved> => {
    expect((await request.post("/api/ha_cem_fixture/status", { headers, data: { operation: "emit_m3_detection" } })).ok()).toBe(true);
    await expect.poll(async () => (await archive(saved.id)).length).toBe(count);
    const newest = (await archive(saved.id))[0].id;
    await expect.poll(async () => (await event(newest)).attempts.filter((attempt) => attempt.outcome !== "submitting").length).toBe(smtp ? 2 : 1);
    return event(newest);
  };
  const first = await fire(1);
  const second = await fire(2);
  expect(first.frames).toHaveLength(3);
  expect(second.frames).toHaveLength(3);
  expect(new Set([...first.frames, ...second.frames].map((frame) => frame.id)).size).toBe(6);
  expect((await fixture()).capture_calls.gate ?? 0).toBe(baseline.capture_calls.gate ?? 0);
  expect((await fixture()).capture_calls.yard - (baseline.capture_calls.yard ?? 0)).toBe(6);
  const reports = (await fixture()).push_calls.slice(-2);
  const checksums = [];
  for (const [index, completed] of [first, second].entries()) {
    const report = reports[index].data!;
    expect([report.ttl, report.priority, report.channel]).toEqual([0, "high", "Security"]);
    expect(report.actions.map((action) => action.title)).toEqual(["Snapshot", "Archive", "Live View"]);
    expect(report.clickAction).toContain(completed.id);
    expect(report.image).toContain(completed.frames[2].id);
    const reply = await request.get(report.image, { headers });
    expect(reply.headers()["content-type"]).toBe("image/jpeg");
    checksums.push(hash(await reply.body()));
    expect((await request.get(report.image)).status()).toBe(401);
    expect([401, 403]).toContain((await request.get(report.image, {
      headers: { Authorization: `Bearer ${reader}` },
    })).status());
    await page.goto(report.actions[0].uri);
    await expect(panel.getByRole("img", { name: "Saved frame 3", exact: true })).toBeVisible();
  }
  expect(checksums[0]).not.toBe(checksums[1]);
  expect(reports[0].data?.tag).not.toBe(reports[1].data?.tag);
  expect((await request.get(`/api/ha_cem/events/${first.id}/frames/${second.frames[0].id}`, { headers })).status()).toBe(404);
  await page.screenshot({ path: "test-results/m3-event.png", fullPage: true });
  if (smtp) {
    expect(first.attempts).toContainEqual(expect.objectContaining({ channel: "email", outcome: "submitted" }));
    expect(second.attempts).toContainEqual(expect.objectContaining({ channel: "email", outcome: "submitted" }));
  }

  await panel.getByRole("link", { name: "Pause Timers", exact: true }).click();
  const pauseView = panel.locator("ha-cem-pause-view");
  await pauseView.getByRole("combobox", { name: "Pause scope", exact: true }).selectOption(`camera:${yard.id}`);
  await pauseView.getByRole("combobox", { name: "Channels", exact: true }).selectOption("push");
  await pauseView.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(pauseView.getByText(/push · Paused/).first()).toBeVisible();
  const paused = await fire(3);
  expect(paused.frames).toHaveLength(3);
  expect(paused.attempts).toContainEqual(expect.objectContaining({ channel: "push", outcome: "submitted" }));
  // The unpaused solar member may still produce a text status, never the paused frame.
  expect((await fixture()).push_calls.at(-1)?.data?.image).toBeUndefined();
  if (smtp) expect(paused.attempts).toContainEqual(expect.objectContaining({ channel: "email", outcome: "submitted" }));
  await page.screenshot({ path: "test-results/m3-pause.png", fullPage: true });
  await pauseView.getByRole("button", { name: "Resume now", exact: true }).first().click();
  const rule = { ...command, revision: 2, operation: "mode", mode: "disabled" };
  expect((await request.post("/api/ha_cem/rules", { headers, data: rule })).ok()).toBe(true);

  const script = data.entities.find((row) => row.entity_id === "script.example_snapshot_fixture")!;
  const scriptPlan = { ...profile, capture: { method: "existing_script", script: [ref(script)] } } as unknown as Profile;
  const scriptTest = await request.post("/api/ha_cem/event_test", {
    headers, data: { kind: "snapshot", confirmed: true, profile: scriptPlan },
  });
  expect(scriptTest.ok()).toBe(true);
  const testId = (await scriptTest.json()).event_id;
  await expect.poll(async () => (await event(testId))?.status).toBe("completed");
  expect((await event(testId)).frames).toHaveLength(1);
  expect((await fixture()).service_calls).toBe(0);

  for (const [operation, reason, minutes] of [
    ["disable", "synthetic-restart", 240], ["pause", "synthetic-expiry", 1],
  ] as const) {
    if ((await pauses()).some((row) => row.reason === reason)) continue;
    expect((await request.post("/api/ha_cem/pauses", { headers, data: {
      operation, scope: "site", scope_id: "Synthetic Site", channel: operation === "disable" ? "push" : "email",
      minutes, reason, confirmed: true,
    } })).ok()).toBe(true);
  }
});
