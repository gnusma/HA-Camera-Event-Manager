import { expect, test } from "@playwright/test";
import type { Catalog, DraftResponse, RuleListing } from "../src/domain";

const origin = "http://127.0.0.1:18123";

test("actual M2: replay, staged commit, evaluation modes and reusable camera", async ({ page, request }) => {
  const token = process.env.HA_CEM_DISPOSABLE_TOKEN;
  if (!token) throw new Error("Synthetic disposable session required");
  const headers = { Authorization: `Bearer ${token}` };
  const config = await (await request.get("/api/config", { headers })).json();
  expect(config.location_name).toBe("HA-CEM Disposable M0");
  expect(["2026.10.4", "2026.12.0"]).toContain(config.version);
  const list = async (): Promise<RuleListing> => (await request.get("/api/ha_cem/rules", { headers })).json();
  const emit = async () => {
    const response = await request.post("/api/ha_cem_fixture/status", { headers, data: { operation: "emit_rule_signal" } });
    expect(response.ok()).toBe(true);
    expect((await response.json()).service_calls).toBe(0);
  };
  let forbiddenRequests = 0;
  page.on("request", (req) => {
    if (/\/api\/(camera_proxy|camera_proxy_stream|services)\//.test(new URL(req.url()).pathname)) forbiddenRequests++;
  });
  await page.addInitScript(({ origin, token }) => localStorage.setItem("hassTokens", JSON.stringify({
    hassUrl: origin, clientId: `${origin}/`, access_token: token,
    token_type: "Bearer", expires_in: 3600, expires: Date.now() + 3_600_000,
  })), { origin, token });
  page.on("dialog", async (dialog) => { await dialog.accept(); });
  const panel = page.locator("ha-cem-panel");
  const form = panel.locator("ha-cem-wizard");
  const step = (name: string) => form.getByRole("button", { name, exact: true }).click();
  await page.goto("/ha-cem");
  await expect(panel.getByText("Discovery ready", { exact: true })).toBeVisible();
  const modal = page.getByText("Confirm new HTTP server configuration", { exact: true });
  if (await modal.isVisible()) await page.getByRole("button", { name: "Confirm", exact: true }).click();
  if (process.env.HA_CEM_RESUME_ONLY === "1") {
    const rule = (await list()).rules.filter((row) => row.name === "Synthetic M2 Evaluation").at(-1)!;
    expect(rule.mode).toBe("evaluate");
    const before = (await list()).recent.filter((row) => row.rule_id === rule.id).length;
    await emit();
    await expect.poll(async () => (await list()).recent.filter((row) => row.rule_id === rule.id).length).toBe(before + 1);
    await panel.getByRole("link", { name: "Rules", exact: true }).click();
    await expect(panel.getByRole("heading", { name: "Synthetic M2 Evaluation", exact: true }).last()).toBeVisible();
    expect(forbiddenRequests).toBe(0);
    return;
  }
  const catalog = await (await request.get("/api/ha_cem/discovery", { headers })).json() as Catalog;
  const camera = catalog.entities.find((row) => row.name === "Synthetic Yard" && row.domain === "camera")!;
  await panel.getByRole("button", { name: "Create Monitoring Profile", exact: true }).first().click();
  await form.getByLabel("Profile name", { exact: true }).fill("Synthetic M2 Evaluation");
  await step("2. Cameras");
  await form.getByRole("checkbox", { name: `Select ${camera.entity_id}`, exact: true }).check();
  await form.getByLabel("Reusable camera name", { exact: true }).fill("Synthetic M2 Camera");
  await form.getByRole("button", { name: "Save reusable camera", exact: true }).click();
  await expect(panel.getByText("Reusable camera configuration saved.", { exact: true })).toBeVisible();
  await step("4. Triggers");
  await form.getByRole("button", { name: "Add event-bus trigger", exact: true }).click();
  await form.getByLabel("Exact HA event type", { exact: true }).fill("example_m2_signal");
  await form.getByLabel("Event label", { exact: true }).fill("Synthetic M2 Signal");
  await step("11. Test & Validation");
  const replay = form.locator("ha-cem-rule-replay");
  await replay.getByRole("button", { name: "Run dry run", exact: true }).click();
  await expect(replay.getByRole("heading", { name: "Simulated results", exact: true })).toBeVisible();
  await expect(replay.getByText("matched", { exact: true })).toBeVisible();
  await expect(replay.getByText(/Planned capture: native for 1 camera/)).toBeVisible();
  await page.screenshot({ path: "test-results/m2-replay.png", fullPage: true });
  await step("12. Review & Activate");
  const commit = form.getByRole("button", { name: "Commit saved draft as evaluation rule", exact: true });
  await expect(commit).toBeDisabled();
  await form.getByRole("button", { name: "Save disabled draft", exact: true }).click();
  await expect(panel.getByText(/Saved disabled draft, revision 1/)).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1)!;
  await commit.click();
  await expect(panel.getByText("Evaluation rule updated.", { exact: true })).toBeVisible();
  await panel.getByRole("link", { name: "Rules", exact: true }).click();
  const card = panel.locator("article").filter({ has: page.locator(`a[href="/ha-cem/wizard/${id}"]`) });
  await expect(card.getByRole("heading", { name: "Synthetic M2 Evaluation", exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Enable evaluation", exact: true }).click();
  await expect(card).toContainText("evaluating");
  await emit();
  await expect.poll(async () => (await list()).recent.filter((row) => row.rule_id === id).length).toBe(1);
  await card.getByRole("button", { name: "Enter maintenance", exact: true }).click();
  await expect(card.getByText(/· maintenance ·/)).toBeVisible();
  await emit();
  expect((await list()).recent.filter((row) => row.rule_id === id)).toHaveLength(0);
  await card.getByRole("link", { name: "Edit staged draft", exact: true }).click();
  await step("1. General");
  await form.getByLabel("Profile name", { exact: true }).fill("Synthetic M2 Staged Edit");
  await form.getByRole("button", { name: "Save disabled draft", exact: true }).click();
  await expect(panel.getByText(/Saved disabled draft, revision 2/)).toBeVisible();
  expect((await list()).rules.find((row) => row.id === id)?.name).toBe("Synthetic M2 Evaluation");
  await step("12. Review & Activate");
  await commit.click();
  await expect(panel.getByText("Evaluation rule updated.", { exact: true })).toBeVisible();
  await panel.getByRole("link", { name: "Rules", exact: true }).click();
  await expect(card.getByRole("heading", { name: "Synthetic M2 Staged Edit", exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Restore previous revision", exact: true }).click();
  await expect(card).toContainText("disabled");
  const persisted = await (await request.get(`/api/ha_cem/drafts/${id}`, { headers })).json() as DraftResponse;
  expect(persisted.draft.profile.name).toBe("Synthetic M2 Staged Edit");
  await card.getByRole("button", { name: "Enable evaluation", exact: true }).click();
  await expect(card).toContainText("evaluating");
  await page.screenshot({ path: "test-results/m2-rules.png", fullPage: true });
  await panel.getByRole("link", { name: "Reusable Configurations", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "Synthetic M2 Camera", exact: true }).first()).toBeVisible();
  expect(forbiddenRequests).toBe(0);
});
