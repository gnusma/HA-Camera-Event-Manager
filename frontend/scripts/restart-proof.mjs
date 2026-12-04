import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
const manifestUrl = new URL("../../custom_components/ha_cem/manifest.json", import.meta.url);
const candidateVersion = JSON.parse(await readFile(manifestUrl, "utf8")).version;
const [version, phase, expected = candidateVersion] = process.argv.slice(2);
assert(["2026.10.4", "2026.12.0"].includes(version));
assert(["prepare", "verify"].includes(phase));
assert(expected === candidateVersion || (phase === "verify" && expected === "0.7.0"));
const root = new URL(`../../.ha-cem-dev/core-${version}/`, import.meta.url);
assert.equal((await readFile(new URL("DISPOSABLE_ONLY", root), "utf8")).trim(), "HA-CEM Disposable M0");
const session = JSON.parse(await readFile(new URL("session.json", root), "utf8"));
const origin = "http://127.0.0.1:18123";
async function api(path, body) {
  const response = await fetch(origin + path, { method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${session.admin.access_token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body), redirect: "error" });
  assert(response.ok, `Disposable API HTTP ${response.status}`);
  return response.json();
}
async function digest(event, frame) {
  const response = await fetch(`${origin}/api/ha_cem/events/${event}/frames/${frame}`, {
    headers: { Authorization: `Bearer ${session.admin.access_token}` }, redirect: "error",
  });
  assert(response.ok && response.headers.get("content-type") === "image/jpeg");
  return createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");
}
async function healthIncident(id) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const data = await api("/api/ha_cem/health?site=Synthetic%20M5%20Site");
    const incident = data.incidents.find((row) => row.recovered_at === null && (!id || row.id === id));
    if (incident) return incident;
    await delay(500);
  }
  throw new Error("Expected an open synthetic health incident");
}
const config = await api("/api/config");
assert.equal(config.location_name, "HA-CEM Disposable M0"); assert.equal(config.version, version);
async function assertIntegration() {
  const status = await api("/api/ha_cem/status");
  assert.equal(status.integration_version, expected);
  assert.equal(status.milestone, expected === "0.7.0" ? "M5" : "M6");
  assert.equal(status.monitoring_available, true);
}
let entries = (await api("/api/config/config_entries/entry")).filter((entry) => entry.domain === "ha_cem");
if (phase === "prepare") {
  assert(entries.length <= 1);
  if (!entries.length) {
    const flow = await api("/api/config/config_entries/flow", { handler: "ha_cem", show_advanced_options: false });
    const created = await api(`/api/config/config_entries/flow/${flow.flow_id}`, {});
    assert.equal(created.type, "create_entry");
    entries = [created.result];
  }
  await assertIntegration();
  const listing = await api("/api/ha_cem/drafts");
  const selected = listing.drafts.find((row) => row.name === "Synthetic M1 Group" && !row.is_template);
  assert(selected, "Save the synthetic M1 group draft before restart proof");
  const draft = (await api(`/api/ha_cem/drafts/${selected.id}`)).draft;
  const committed = (await api("/api/ha_cem/rules")).rules.filter((row) => row.name === "Synthetic M2 Evaluation" && row.mode === "evaluate").at(-1);
  assert(committed, "Enable the synthetic evaluation rule before restart proof");
  const eventRow = (await api("/api/ha_cem/events?detection=Synthetic%20M3%20Detection")).events.find((row) => row.name === "Synthetic M3 Capture" && row.label === "Synthetic M3 Detection");
  assert(eventRow, "Create the synthetic capture event before restart proof");
  const event = (await api(`/api/ha_cem/events/${eventRow.id}`)).event;
  assert.equal(event.frames.length, 3);
  const jpegDigest = await digest(event.id, event.frames[0].id);
  const active = (await api("/api/ha_cem/pauses")).pauses;
  const pause = active.find((row) => row.reason === "synthetic-restart");
  assert(pause && pause.expires_at === null);
  const timed = active.find((row) => row.reason === "synthetic-expiry");
  const protectedRow = (await api("/api/ha_cem/events?detection=Synthetic%20M4%20Protected&favorite=true")).events[0];
  assert(protectedRow?.protected && protectedRow.reviewed);
  const protectedEvent = (await api(`/api/ha_cem/events/${protectedRow.id}`)).event;
  assert.equal(protectedEvent.metadata.notes, "Checked in disposable M4.");
  const cleanup = (await api("/api/ha_cem/archive")).runs[0];
  assert(cleanup.finished_at && cleanup.outcomes.removed.events > 0);
  const incident = await healthIncident();
  await writeFile(new URL("restart-proof.json", root), JSON.stringify({
    version, entry_id: entries[0].entry_id, draft, committed, event, jpegDigest, pause, timed, protectedEvent, cleanup, incident,
  }));
  console.log(`PASS Core ${version}: configured one entry before external process restart`);
} else {
  const before = JSON.parse(await readFile(new URL("restart-proof.json", root), "utf8"));
  assert.equal(entries.length, 1); assert.equal(entries[0].entry_id, before.entry_id);
  await assertIntegration();
  const draft = (await api(`/api/ha_cem/drafts/${before.draft.id}`)).draft;
  assert.deepEqual(draft, before.draft);
  assert.equal(draft.profile.enabled, false);
  const rule = (await api("/api/ha_cem/rules")).rules.find((row) => row.id === before.committed.id);
  assert.deepEqual(rule, before.committed);
  const event = (await api(`/api/ha_cem/events/${before.event.id}`)).event;
  assert.deepEqual(event, before.event);
  assert.equal(await digest(event.id, event.frames[0].id), before.jpegDigest);
  const protectedEvent = (await api(`/api/ha_cem/events/${before.protectedEvent.id}`)).event;
  assert.deepEqual(protectedEvent, before.protectedEvent);
  assert.deepEqual((await api("/api/ha_cem/archive")).runs[0], before.cleanup);
  assert.deepEqual(await healthIncident(before.incident.id), before.incident);
  const active = await api("/api/ha_cem/pauses");
  assert.deepEqual(active.pauses.find((row) => row.id === before.pause.id), before.pause);
  if (before.timed && before.timed.expires_at > active.now) {
    assert.deepEqual(active.pauses.find((row) => row.id === before.timed.id), before.timed);
    console.log("Timed pause persisted before expiry");
  }
  const panels = await new Promise((resolve, reject) => {
    const ws = new WebSocket("ws://127.0.0.1:18123/api/websocket");
    const timer = setTimeout(() => { ws.close(); reject(new Error("WS timeout")); }, 15000);
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(String(data));
      if (m.type === "auth_required") ws.send(JSON.stringify({ type: "auth", access_token: session.admin.access_token }));
      if (m.type === "auth_ok") ws.send(JSON.stringify({ id: 1, type: "get_panels" }));
      if (m.id === 1) {
        clearTimeout(timer); ws.close();
        if (m.success) resolve(m.result);
        else reject(new Error("get_panels failed"));
      }
    };
    ws.onerror = () => { clearTimeout(timer); reject(new Error("WS failed")); };
  });
  assert.equal(Object.keys(panels).filter((key) => key === "ha-cem").length, 1);
  assert.equal(panels["ha-cem"].component_name, "custom"); assert.equal(panels["ha-cem"].require_admin, true);
  console.log(`PASS Core ${version} with integration ${expected}: same entry, exact JPEG, cleanup audit, pause and open health incident`);
}
