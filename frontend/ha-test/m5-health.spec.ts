import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { DraftResponse, Profile } from "../src/domain";

const origin = "http://127.0.0.1:18123";
const site = "Synthetic M5 Site";
const recipient = "action:notify.mobile_app_example_m3_sink";
const ref = (entity_id: string) => ({ id: `state:${entity_id}`, entity_id });

test("actual M5: passive health, site filtering and technical notifications", async ({ page, request }) => {
  const purpose = `Synthetic M5 Health ${randomUUID().slice(0, 8)}`;
  const token = process.env.HA_CEM_DISPOSABLE_TOKEN;
  const reader = process.env.HA_CEM_DISPOSABLE_READER_TOKEN;
  if (!token || !reader) throw new Error("Synthetic disposable sessions required");
  const headers = { Authorization: `Bearer ${token}` };
  const get = async (path: string) => {
    const response = await request.get(path, { headers });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const post = async (path: string, data: unknown) => {
    const response = await request.post(path, { headers, data });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const config = await get("/api/config");
  expect(config.location_name).toBe("HA-CEM Disposable M0");
  expect(["2026.10.4", "2026.12.0"]).toContain(config.version);
  expect((await get("/api/ha_cem/status")).milestone).toBe("M6");
  await page.addInitScript(({ origin, token }) => localStorage.setItem("hassTokens", JSON.stringify({
    hassUrl: origin, clientId: `${origin}/`, access_token: token,
    token_type: "Bearer", expires_in: 3600, expires: Date.now() + 3_600_000,
  })), { origin, token });
  const updateFixture = (scenario: "healthy" | "outage") => post("/api/ha_cem_fixture/status", { operation: "m5_health", scenario });
  const panel = page.locator("ha-cem-panel");
  const healthPath = `/api/ha_cem/health?site=${encodeURIComponent(site)}`;
  const readHealth = async () => await get(healthPath) as {
    rows: { key: string; kind: string; status: string; rule_id: string; battery?: { value: number } }[];
    incidents: { id: number; track: string; recovered_at: string | null }[];
  };

  if (process.env.HA_CEM_RESUME_ONLY === "1") {
    await updateFixture("outage");
    await page.goto(`/ha-cem/health?site=${encodeURIComponent(site)}`);
    await expect(panel.getByRole("heading", { name: "Recent incidents" })).toBeVisible();
    expect((await readHealth()).incidents.some((row) => row.recovered_at === null)).toBe(true);
    return;
  }

  await updateFixture("healthy");
  const before = await get("/api/ha_cem_fixture/status");
  const listing = await get("/api/ha_cem/drafts");
  const camera = (await get("/api/ha_cem/discovery")).entities.find(
    (row: { name: string; domain: string }) => row.name === "Synthetic Yard" && row.domain === "camera",
  );
  expect(camera).toBeTruthy();
  const selection = { id: camera.id, entity_id: camera.entity_id };
  const defaults: Profile = listing.defaults;
  const profile: Profile = {
    ...defaults, name: purpose, site, primary_camera_id: selection.id,
    cameras: [{
      ref: selection, capture: selection, live: selection, power: "solar", connection: "local_hub",
      wake_allowed: false, frame_override: 0, request_budget: 2, request_warning_percent: 60,
      power_status: {
        sleep: [ref("binary_sensor.example_m5_sleep")], battery: [ref("sensor.example_m5_battery")],
        charging: [], solar: [], stale_seconds: 3600, warning: 30, critical: 15,
      },
    }],
    triggers: { ...defaults.triggers, items: [{ kind: "bus", event_type: "example_m5_unused", from_value: "", to_value: "", attribute: "", duration: 0, camera_ids: [], threshold: "", comparison: "above" }] },
    health: { ...defaults.health, offline_seconds: 30, hosts: [ref("binary_sensor.example_m5_hub")], recipients: [recipient] },
  };
  const saved = await post("/api/ha_cem/drafts", { profile, revision: 0, step: 9 }) as DraftResponse;
  await page.goto(`/ha-cem/wizard/${saved.draft.id}`);
  const wizard = panel.locator("ha-cem-wizard");
  await wizard.getByRole("button", { name: "9. Health", exact: true }).click();
  await expect(wizard.getByLabel("Capture requests per hour (0 uses power/transport default)")).toHaveValue("2");
  await expect(wizard.getByLabel("Request budget warning (%)")).toHaveValue("60");
  await wizard.getByLabel("Enable passive health monitoring").check();
  await wizard.getByRole("button", { name: "Save disabled draft", exact: true }).click();
  await expect(panel.getByText(/Saved disabled draft, revision 2/)).toBeVisible();
  await post("/api/ha_cem/rules", {
    operation: "apply", id: saved.draft.id, revision: 0, draft_revision: 2, mode: "evaluate", confirmed: true,
  });
  await panel.getByRole("link", { name: "Locations", exact: true }).click();
  await panel.getByRole("link", { name: "Open site health", exact: true }).first().click();
  const view = panel.locator("ha-cem-health-view");
  await expect.poll(async () => (await readHealth()).rows.filter((row) => row.rule_id === saved.draft.id).length).toBe(2);
  await expect(view.getByRole("heading", { name: "Synthetic M5 Hub", exact: true }).first()).toBeVisible();
  await expect(view.getByText(/25 %/).first()).toBeVisible();
  const rows = (await readHealth()).rows.filter((row) => row.rule_id === saved.draft.id);
  expect(rows.find((row) => row.kind === "channel")).toMatchObject({ status: "sleeping", battery: { value: 25 } });
  expect(rows.find((row) => row.kind === "host")?.status).toBe("online");
  expect([401, 403]).toContain((await request.get(healthPath, { headers: { Authorization: `Bearer ${reader}` } })).status());
  page.once("dialog", (dialog) => void dialog.accept());
  await view.locator("form").filter({ hasText: purpose }).last().getByRole("button", { name: "Send health test" }).click();
  await expect(view.getByText("Home Assistant accepted the test request.")).toBeVisible();
  expect((await get("/api/ha_cem_fixture/status")).push_calls.at(-1)?.title).toBe("Camera health test");
  await updateFixture("outage");
  const hostRow = rows.find((row) => row.kind === "host")!;
  await expect.poll(async () => (await readHealth()).rows.find((row) => row.key === hostRow.key)?.status, { timeout: 50_000 }).toBe("offline");
  const incidents = (await readHealth()).incidents.filter((row) => row.track === hostRow.key);
  expect(incidents).toHaveLength(1);
  expect(incidents[0].recovered_at).toBeNull();
  expect((await get("/api/ha_cem_fixture/status")).capture_calls).toEqual(before.capture_calls);
  await view.getByRole("button", { name: "Refresh health" }).click();
  await expect(view.getByRole("heading", { name: "Recent incidents" })).toBeVisible();
  await page.screenshot({ path: "test-results/m5-health.png", fullPage: true });
});
