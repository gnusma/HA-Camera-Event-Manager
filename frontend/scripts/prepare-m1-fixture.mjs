import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const version = process.argv[2];
assert(["2026.10.4", "2026.12.0"].includes(version));
const root = new URL(`../../.ha-cem-dev/core-${version}/`, import.meta.url);
assert.equal((await readFile(new URL("DISPOSABLE_ONLY", root), "utf8")).trim(), "HA-CEM Disposable M0");
const path = new URL("session.json", root);
const session = JSON.parse(await readFile(path, "utf8"));
const origin = "http://127.0.0.1:18123";
for (const key of ["admin", "reader"]) {
  const response = await fetch(`${origin}/auth/token`, { method: "POST", redirect: "error", body: new URLSearchParams({
    grant_type: "refresh_token", refresh_token: session[key].refresh_token, client_id: `${origin}/`,
  }) });
  assert(response.ok, `Synthetic session refresh failed: HTTP ${response.status}`);
  session[key] = { ...session[key], ...await response.json() };
}
await writeFile(path, JSON.stringify(session), { mode: 0o600 });
async function api(url, data) {
  const response = await fetch(`${origin}${url}`, { method: data === undefined ? "GET" : "POST", redirect: "error",
    headers: { Authorization: `Bearer ${session.admin.access_token}`, "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  assert(response.ok, `Disposable API HTTP ${response.status}`); return response.json();
}
const config = await api("/api/config");
assert.equal(config.location_name, "HA-CEM Disposable M0"); assert.equal(config.version, version);
const entries = (await api("/api/config/config_entries/entry")).filter((entry) => entry.domain === "ha_cem_fixture");
assert(entries.length <= 1);
if (!entries.length) {
  const flow = await api("/api/config/config_entries/flow", { handler: "ha_cem_fixture", show_advanced_options: false });
  assert.equal(flow.type, "create_entry");
}
let fixture;
for (let attempt = 0; attempt < 30; attempt++) {
  try { fixture = await api("/api/ha_cem_fixture/status"); break; }
  catch (error) {
    if (error.message !== "Disposable API HTTP 404" || attempt === 29) throw error;
    await delay(1_000);
  }
}
assert.equal(fixture.service_calls, 0);
if (process.env.HA_CEM_M3_TLS === "1") {
  await api("/api/ha_cem_fixture/status", { operation: "setup_m3_smtp" });
}
console.log(`Disposable Core ${version}: synthetic registry fixture ready; throwaway sessions refreshed without printing secrets`);
