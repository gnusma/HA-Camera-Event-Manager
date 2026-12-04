import { expect, test } from "@playwright/test";

const origin = "http://127.0.0.1:18123";

test("actual M4: Wizard storage, private gallery, retention and legacy preview", async ({ page, request }) => {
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
  const panel = page.locator("ha-cem-panel");
  const exact = (id: string) => `/api/ha_cem/events/${id}`;
  const goStorage = () => panel.getByRole("link", { name: "Storage", exact: true }).click();

  if (process.env.HA_CEM_RESUME_ONLY === "1") {
    await page.goto("/ha-cem/events");
    await panel.getByLabel("Detection type").selectOption("Synthetic M4 Protected");
    await panel.getByLabel("Favorite").selectOption("true");
    await panel.getByRole("button", { name: "Apply filters" }).click();
    await panel.getByRole("link", { name: "Synthetic M4 Protected", exact: true }).first().click();
    await expect(panel.getByLabel("Notes")).toHaveValue("Checked in disposable M4.");
    await expect(panel.getByLabel("Protect from retention cleanup")).toBeChecked();
    await goStorage();
    await expect(panel.getByRole("heading", { name: "Recent cleanup runs" })).toBeVisible();
    await expect(panel.getByText(/removed: \d+ events, \d+ frames, [1-9]\d* B/).first()).toBeVisible();
    return;
  }

  const seeded = await request.post("/api/ha_cem_fixture/status", { headers, data: { operation: "seed_m4_archive" } });
  expect(seeded.ok()).toBe(true);
  const keys = await seeded.json() as { old: string; protected: string; recent: string };
  await page.goto("/ha-cem");
  await expect(panel.getByText("Discovery ready", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Create Monitoring Profile", exact: true }).first().click();
  const wizard = panel.locator("ha-cem-wizard");
  await wizard.getByRole("button", { name: "7. Storage", exact: true }).click();
  await wizard.getByRole("button", { name: "Test managed storage" }).click();
  await expect(wizard.getByText(/Read and write check passed/)).toBeVisible();
  await panel.getByRole("link", { name: "Events", exact: true }).click();
  await panel.getByLabel("Detection type").selectOption("Synthetic M4 Protected");
  await panel.getByRole("button", { name: "Apply filters" }).click();
  const card = panel.locator("article").filter({ has: page.locator(`a[href="/ha-cem/event/${keys.protected}"]`) });
  await card.first().scrollIntoViewIfNeeded();
  await expect(card.getByRole("img", { name: "Event thumbnail" })).toBeVisible();
  await card.getByRole("link", { name: "Synthetic M4 Protected", exact: true }).click();
  await expect(panel.getByRole("img", { name: "Saved frame 1" })).toBeVisible();
  await panel.getByLabel("Favorite", { exact: true }).check();
  await panel.getByLabel("Reviewed", { exact: true }).check();
  await panel.getByLabel("Tags").fill("synthetic, verified");
  await panel.getByLabel("Notes").fill("Checked in disposable M4.");
  await panel.getByRole("button", { name: "Save event details", exact: true }).click();
  await expect(panel.getByText("Event details saved.", { exact: true })).toBeVisible();
  const saved = await (await request.get(exact(keys.protected), { headers })).json();
  expect(saved.event.metadata).toMatchObject({ favorite: true, reviewed: true, protected: true, tags: ["synthetic", "verified"] });
  const frame = `${exact(keys.protected)}/frames/${saved.event.frames[0].id}?thumb=1`;
  expect((await request.get(frame)).status()).toBe(401);
  expect([401, 403]).toContain((await request.get(frame, { headers: { Authorization: `Bearer ${reader}` } })).status());

  await goStorage();
  await expect(panel.getByRole("heading", { name: "Storage and Retention" })).toBeVisible();
  await expect(panel.getByLabel("Fallback retention days")).toHaveValue("30");
  await expect(panel.getByLabel("Run eligible cleanup daily at 03:30")).not.toBeChecked();
  await panel.getByRole("button", { name: "Preview cleanup", exact: true }).click();
  await expect(panel.locator(`a[href="/ha-cem/event/${keys.old}"]`)).toBeVisible();
  const preview = panel.getByRole("button", { name: "Clean up previewed events", exact: true });
  const candidates = panel.locator("ha-cem-storage-view").locator("section").filter({
    has: page.getByRole("button", { name: "Clean up previewed events", exact: true }),
  }).locator('a[href^="/ha-cem/event/"]');
  const labels = await candidates.allTextContents();
  expect(labels.length).toBeGreaterThan(0);
  expect(labels.every((label) => label === "Synthetic M4 Old")).toBe(true);
  expect((await request.get(exact(keys.old), { headers })).ok()).toBe(true);
  await page.screenshot({ path: "test-results/m4-retention-preview.png", fullPage: true });
  page.once("dialog", (dialog) => void dialog.dismiss());
  await preview.click();
  expect((await request.get(exact(keys.old), { headers })).ok()).toBe(true);
  page.once("dialog", (dialog) => void dialog.accept());
  await preview.click();
  await expect(panel.getByText(/Cleanup removed [1-9]/)).toBeVisible();
  expect((await request.get(exact(keys.old), { headers })).status()).toBe(404);
  for (const id of [keys.protected, keys.recent]) expect((await request.get(exact(id), { headers })).ok()).toBe(true);
  await panel.getByRole("button", { name: "Preview legacy files", exact: true }).click();
  await expect(panel.getByText(/Unknown detection · 2\/3 frames/)).toBeVisible();
  await panel.getByRole("button", { name: "Preview frame 3", exact: true }).click();
  await expect(panel.getByRole("img", { name: "Read-only legacy frame" })).toBeVisible();
  await page.setViewportSize({ width: 412, height: 900 });
  await page.screenshot({ path: "test-results/m4-storage-narrow.png", fullPage: true });
});
