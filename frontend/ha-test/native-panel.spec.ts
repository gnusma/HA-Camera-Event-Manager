import { expect, test } from "@playwright/test";

const origin = "http://127.0.0.1:18123";

test("actual disposable HA: native panel, routes, reload and unload", async ({ page, request, browser }) => {
  const token = process.env.HA_CEM_DISPOSABLE_TOKEN;
  const readerToken = process.env.HA_CEM_DISPOSABLE_READER_TOKEN;
  if (!token) throw new Error("Set HA_CEM_DISPOSABLE_TOKEN for the repository-local disposable HA only.");
  if (!readerToken) throw new Error("Set HA_CEM_DISPOSABLE_READER_TOKEN for a synthetic non-admin in the same disposable HA.");
  const headers = { Authorization: `Bearer ${token}` };
  // Refuse to mutate an existing installation or accept a configurable remote URL.
  const configResponse = await request.get("/api/config", { headers });
  expect(configResponse.ok()).toBeTruthy();
  const config = await configResponse.json();
  expect(config.location_name).toBe("HA-CEM Disposable M0");
  expect(["2026.10.4", "2026.12.0"]).toContain(config.version);
  // A bad token is not evidence that a valid non-admin was denied.
  const readerConfig = await request.get("/api/config", {
    headers: { Authorization: `Bearer ${readerToken}` },
  });
  expect(readerConfig.status()).toBe(200);
  expect((await readerConfig.json()).location_name).toBe("HA-CEM Disposable M0");

  await page.addInitScript(({ origin, token }) => {
    localStorage.setItem("hassTokens", JSON.stringify({
      hassUrl: origin, clientId: `${origin}/`, access_token: token,
      token_type: "Bearer", expires_in: 3600, expires: Date.now() + 3_600_000,
    }));
  }, { origin, token });

  const entriesResponse = await request.get("/api/config/config_entries/entry", { headers });
  expect(entriesResponse.ok()).toBeTruthy();
  const entries = (await entriesResponse.json()).filter((entry: { domain: string }) => entry.domain === "ha_cem");
  expect(entries.length).toBeLessThanOrEqual(1);
  let entryId: string;
  if (entries.length) {
    entryId = entries[0].entry_id;
    expect((await request.post(`/api/config/config_entries/entry/${entryId}/reload`, { headers })).ok()).toBeTruthy();
  } else {
    const flowResponse = await request.post("/api/config/config_entries/flow", {
      headers, data: { handler: "ha_cem", show_advanced_options: false },
    });
    expect(flowResponse.ok()).toBeTruthy();
    const flow = await flowResponse.json();
    expect(flow.type).toBe("form");
    const createdResponse = await request.post(`/api/config/config_entries/flow/${flow.flow_id}`, { headers, data: {} });
    expect(createdResponse.ok()).toBeTruthy();
    const created = await createdResponse.json();
    expect(created.type).toBe("create_entry");
    entryId = created.result.entry_id;
  }
  await expect.poll(async () => (await request.get("/api/ha_cem/status", { headers })).status()).toBe(200);
  expect((await request.get("/api/ha_cem/status")).status()).toBe(401);
  expect([401, 403]).toContain((await request.get("/api/ha_cem/status", {
    headers: { Authorization: `Bearer ${readerToken}` },
  })).status());
  for (const endpoint of ["discovery", "drafts", "settings"]) {
    expect((await request.get(`/api/ha_cem/${endpoint}`)).status()).toBe(401);
    expect([401, 403]).toContain((await request.get(`/api/ha_cem/${endpoint}`, {
      headers: { Authorization: `Bearer ${readerToken}` },
    })).status());
  }
  expect((await request.get("/ha_cem_static/ha-cem-panel.js")).status()).toBe(200);

  const anonymousContext = await browser.newContext();
  const anonymousPage = await anonymousContext.newPage();
  await anonymousPage.goto(`${origin}/ha-cem`);
  await expect(anonymousPage).toHaveURL(/\/auth\/authorize/);
  await expect(anonymousPage.locator("ha-cem-panel")).toHaveCount(0);
  await anonymousContext.close();

  const readerContext = await browser.newContext();
  await readerContext.addInitScript(({ origin, token }) => {
    localStorage.setItem("hassTokens", JSON.stringify({
      hassUrl: origin, clientId: `${origin}/`, access_token: token,
      token_type: "Bearer", expires_in: 3600, expires: Date.now() + 3_600_000,
    }));
  }, { origin, token: readerToken });
  const readerPage = await readerContext.newPage();
  await readerPage.goto(`${origin}/ha-cem`);
  await expect(readerPage.locator("ha-sidebar")).toBeAttached();
  await expect(readerPage.locator('ha-sidebar a[href="/ha-cem"]')).toHaveCount(0);
  await expect(readerPage.locator("ha-cem-panel")).toHaveCount(0);
  await readerContext.close();

  await page.goto("/ha-cem");
  const panel = page.locator("ha-cem-panel");
  await expect(panel.getByText("Discovery ready")).toBeVisible();
  // Recent Core versions require native confirmation of the disposable port /
  // loopback setting. Do not let the pending five-minute rollback change it.
  const httpConfirmation = page.getByText("Confirm new HTTP server configuration", { exact: true });
  if (await httpConfirmation.isVisible()) {
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(httpConfirmation).not.toBeVisible();
  }
  // This locator crosses the actual HA shell's shadow DOM, not a local mock page.
  const sidebar = page.locator("ha-sidebar");
  await expect(sidebar.locator('a[href="/ha-cem"]')).toHaveCount(1);
  const back = panel.getByRole("button", { name: "Back to previous page", exact: true });
  // Opened directly, with no preceding Home Assistant page in browser history.
  await back.click();
  await expect(panel).not.toBeVisible();
  await expect(page.locator("hui-root")).toBeVisible();
  const dashboardUrl = page.url();
  await sidebar.locator('a[href="/ha-cem"]').click();
  await expect(panel.getByText("Discovery ready")).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(dashboardUrl);
  await sidebar.locator('a[href="/ha-cem"]').click();
  await expect(panel.getByText("Discovery ready")).toBeVisible();
  await page.screenshot({ path: "test-results/ha-native-panel-desktop.png", fullPage: true });
  const lightBackground = await panel.evaluate((element) => getComputedStyle(element).backgroundColor);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => panel.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(lightBackground);
  await page.screenshot({ path: "test-results/ha-native-panel-dark.png", fullPage: true });
  await page.emulateMedia({ colorScheme: "light" });
  const wizardLink = panel.getByRole("button", { name: "Create Monitoring Profile", exact: true }).first();
  await wizardLink.focus();
  await expect(wizardLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${origin}/ha-cem/wizard`);
  await expect(panel.locator("ha-cem-wizard nav button")).toHaveCount(12);
  const wizard = panel.locator("ha-cem-wizard");
  const readCaptures = async () => (await (await request.get("/api/ha_cem_fixture/status", { headers })).json()).capture_calls;
  const before = await readCaptures();
  await wizard.getByRole("button", { name: "2. Cameras", exact: true }).click();
  expect(await readCaptures()).toEqual(before);
  const substream = wizard.locator(".entity").filter({ has: page.getByRole("checkbox", { name: "Select camera.example_gate_substream", exact: true }) });
  const preview = substream.getByRole("button", { name: "Preview still" });
  await expect(preview.locator('ha-icon[icon="mdi:image-outline"] ha-svg-icon')).toBeAttached();
  page.once("dialog", async (dialog) => { await dialog.accept(); });
  await preview.click();
  const thumbnail = substream.getByRole("img", { name: /Preview of .*camera\.example_gate_substream/ });
  await expect(thumbnail).toBeVisible();
  await expect.poll(() => thumbnail.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  expect(await readCaptures()).toEqual({ ...before, gate_substream: (before.gate_substream ?? 0) + 1 });
  await substream.screenshot({ path: "test-results/ha-native-panel-camera-preview.png" });
  await back.click();
  await expect(page).toHaveURL(`${origin}/ha-cem`);
  await wizardLink.click();
  await page.reload();
  await expect(page.locator("ha-cem-panel").getByRole("heading", { name: "Monitoring Profile Wizard" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(panel.getByRole("button", { name: "Open sidebar" })).toBeVisible();
  await expect(back).toBeVisible();
  await page.screenshot({ path: "test-results/ha-native-panel-narrow.png", fullPage: true });
  await panel.getByRole("button", { name: "Open sidebar" }).click();
  await expect(sidebar.locator('a[href="/ha-cem"]')).toBeInViewport();
  await sidebar.locator('a[href="/ha-cem"]').click();
  for (let count = 0; count < 3; count++) {
    expect((await request.post(`/api/config/config_entries/entry/${entryId}/reload`, { headers })).ok()).toBeTruthy();
    // HA can navigate to Overview while the panel is temporarily unloaded.
    await expect.poll(async () => (await request.get("/api/ha_cem/status", { headers })).status()).toBe(200);
    await page.goto("/ha-cem");
    await expect(page.locator("ha-cem-panel").getByText("Discovery ready")).toBeVisible();
    await expect(page.locator('ha-sidebar a[href="/ha-cem"]')).toHaveCount(1);
  }

  // Remove only the synthetic HA-CEM config entry. Re-running recreates it.
  expect((await request.delete(`/api/config/config_entries/entry/${entryId}`, { headers })).ok()).toBeTruthy();
  expect((await request.get("/api/ha_cem/status", { headers })).status()).toBe(503);
  await page.goto("/");
  await expect(page.locator("ha-sidebar")).toBeAttached();
  await expect(page.locator('ha-sidebar a[href="/ha-cem"]')).toHaveCount(0);
});
