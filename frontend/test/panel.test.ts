import { afterEach, describe, expect, it, vi } from "vitest";
import { HaCemPanel } from "../src/ha-cem-panel";
import { ProfileWizard } from "../src/wizard";
import { relationships, type Catalog, type Draft, type EntityRow, type Profile } from "../src/domain";
import defaults from "../../tests/fixtures/profile.json";

const profile = () => structuredClone(defaults) as Profile;
const validation = { schema_version: 1, valid_for_review: false, activation_allowed: false, errors: [], warnings: ["Runtime unavailable"], checks: { capture: "not_implemented" } };
const status = { schema_version: 1, integration_version: "0.9.1", milestone: "M6", monitoring_available: true };
const row = (id: string, domain = "camera", device = "device1"): EntityRow => ({
  id: `registry:${id}`, entity_id: `${domain}.example_${id}`, name: `Synthetic ${id}`, domain, device_id: device, config_entry_id: "entry1",
  integration: "synthetic", platform: "synthetic", area_id: "area1", labels: ["security"], category: "", disabled: "", hidden: "", flags: [], state: "idle", attributes: {}, supported_features: 0, last_updated: null, actionable: false, actions: [],
  capabilities: { status: "discovered", snapshot_action_registered: false, capture_runtime: "unavailable_until_M3", platform_verified: false, may_wake: "unknown" },
});
const catalog = (): Catalog => ({ schema_version: 1, snapshot_id: "snapshot", generation: 1, total: 3, next_offset: null,
  entities: [row("one"), row("two", "camera", "device2"), row("motion", "binary_sensor")],
  devices: [{ id: "device1", name: "Synthetic Gate", manufacturer: "Synthetic", model: "Test", area_id: "area1", labels: ["security"], via_device_id: "hub", config_entries: ["entry1"], integrations: ["synthetic"], disabled: "" }],
  areas: [{ id: "area1", name: "Synthetic Yard" }], labels: [], mobile_devices: [], recipients: [{ id: "action:notify.mobile_app_example", name: "notify.mobile_app_example", kind: "mobile_app_action", usable: true, platform: "unknown", delivery: "unverified", attachments: "unverified" }],
});
const cleanups: (() => void)[] = [];
async function settle(panel: HaCemPanel) { await panel.updateComplete; await new Promise((resolve) => setTimeout(resolve, 0)); await panel.updateComplete; const wizard = panel.shadowRoot?.querySelector<ProfileWizard>("ha-cem-wizard"); if (wizard) await wizard.updateComplete; }
function client() {
  let saved: Draft | undefined;
  return vi.fn(async (method: string, path: string, payload?: unknown): Promise<unknown> => {
    if (path === "ha_cem/status") return status;
    if (path.startsWith("ha_cem/discovery")) return catalog();
    if (path === "ha_cem/settings") return { schema_version: 1, revision: 0, values: { pause_hours: 4, retention_days: 30, offline_seconds: 120, power: "unknown", connection: "unknown", mode: "quick" } };
    if (path === "ha_cem/rules") return { schema_version: 1, rules: [], recent: [] };
    if (path === "ha_cem/library") return { schema_version: 1, items: [] };
    if (path === "ha_cem/validate") return validation;
    if (path === "ha_cem/drafts" && method === "POST") {
      saved = { ...(payload as Draft), schema_version: 1, id: "a".repeat(32), revision: 1, created_at: "2026-12-03T00:00:00Z", updated_at: "2026-12-03T00:00:00Z" };
      return { schema_version: 1, draft: saved, validation };
    }
    if (path === "ha_cem/drafts") return { schema_version: 1, defaults: profile(), drafts: saved ? [{ ...saved, name: saved.profile.name, group: saved.profile.group, camera_count: saved.profile.cameras.length, enabled: false }] : [] };
    if (path.startsWith("ha_cem/drafts/")) return { schema_version: 1, draft: saved, validation };
    throw new Error("Unexpected endpoint");
  });
}
async function mount(admin = true, callApi = client()) {
  history.replaceState(null, "", "/ha-cem");
  const panel = new HaCemPanel();
  panel.hass = { user: { id: "synthetic-admin", is_admin: admin }, callApi };
  const route = () => { panel.route = { prefix: "/ha-cem", path: location.pathname.slice("/ha-cem".length) }; };
  window.addEventListener("location-changed", route); cleanups.push(() => window.removeEventListener("location-changed", route));
  document.body.append(panel); await settle(panel);
  return { panel, callApi };
}
async function wizard(panel: HaCemPanel) {
  const button = [...panel.shadowRoot!.querySelectorAll("button")].find((button) => button.textContent === "Create Monitoring Profile")!;
  button.click(); await settle(panel);
  return panel.shadowRoot!.querySelector<ProfileWizard>("ha-cem-wizard")!;
}
function change(input: HTMLInputElement, value: string) { input.value = value; input.dispatchEvent(new Event("change", { bubbles: true })); }
afterEach(() => { document.body.replaceChildren(); cleanups.splice(0).forEach((fn) => fn()); vi.restoreAllMocks(); });

describe("M1 native panel components with synthetic HA objects", () => {
  it("loads authenticated metadata and exposes real views without images", async () => {
    const { panel, callApi } = await mount();
    expect(callApi).toHaveBeenCalledWith("GET", "ha_cem/status");
    expect(panel.shadowRoot!.textContent).toContain("Discovery ready");
    expect(panel.shadowRoot!.textContent).toContain("Passive rule evaluation");
    expect(panel.shadowRoot!.querySelectorAll("img,video")).toHaveLength(0);
    expect(panel.shadowRoot!.querySelector('a[href="/ha-cem/recipients"]')).not.toBeNull();
  });
  it("denies the UI and never calls APIs for a reader", async () => {
    const { panel, callApi } = await mount(false);
    expect(callApi).not.toHaveBeenCalled();
    expect(panel.shadowRoot!.textContent).toContain("Administrator access required");
  });
  it("shows safe connection errors and supports retry", async () => {
    const good = client();
    const failing = vi.fn().mockRejectedValue(new Error("synthetic-sensitive-error"));
    const { panel } = await mount(true, failing);
    expect(panel.shadowRoot!.textContent).not.toContain("synthetic-sensitive-error");
    expect(panel.shadowRoot!.querySelector('[role="alert"]')?.textContent).toContain("did not respond");
    const back = panel.shadowRoot!.querySelector<HTMLButtonElement>('header button')!;
    back.click();
    expect(location.pathname).toBe("/");
    panel.hass = { user: { id: "replacement-admin", is_admin: true }, callApi: good };
    await settle(panel); expect(panel.shadowRoot!.textContent).toContain("Discovery ready");
  });
  it("uses the API schema rather than the milestone label to check compatibility", async () => {
    const good = client();
    const compatible = vi.fn(async (method: string, path: string, payload?: unknown) =>
      path === "ha_cem/status" ? { ...status, milestone: "M5" } : good(method, path, payload));
    const { panel } = await mount(true, compatible);
    expect(panel.shadowRoot!.textContent).toContain("Discovery ready");
  });
  it("explains an unsupported status response", async () => {
    const incompatible = vi.fn().mockResolvedValue({ ...status, schema_version: 2 });
    const { panel } = await mount(true, incompatible);
    expect(panel.shadowRoot!.querySelector('[role="alert"]')?.textContent).toContain("unsupported API response");
    expect(incompatible).toHaveBeenCalledTimes(1);
  });
  it("reports manual discovery progress, completion and failure", async () => {
    const { panel, callApi } = await mount();
    const refresh = Array.from(panel.shadowRoot!.querySelectorAll("button"))
      .find((button) => button.textContent === "Refresh discovery")!;
    let finish!: (value: typeof status) => void;
    callApi.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    refresh.click();
    await settle(panel);
    expect(refresh.disabled).toBe(true);
    expect(panel.shadowRoot!.querySelector('[role="status"]')?.textContent).toContain("Refreshing discovery");
    finish(status);
    await settle(panel);
    expect(refresh.disabled).toBe(false);
    expect(panel.shadowRoot!.querySelector('[role="status"]')?.textContent).toContain("Refreshed at");
    callApi.mockRejectedValueOnce(new Error("synthetic transport failure"));
    refresh.click();
    await settle(panel);
    expect(panel.shadowRoot!.querySelector('[role="status"]')?.textContent).toContain("Discovery refresh failed");
  });
  it("renders all 12 Wizard steps and preserves staged email/pause fields on save", async () => {
    const { panel, callApi } = await mount(); const form = await wizard(panel);
    expect(form.shadowRoot!.querySelectorAll("nav button")).toHaveLength(12);
    change(form.shadowRoot!.querySelector<HTMLInputElement>("input")!, "Synthetic profile"); await settle(panel);
    (form.shadowRoot!.querySelectorAll<HTMLButtonElement>("nav button")[7]).click(); await settle(panel);
    const pause = [...form.shadowRoot!.querySelectorAll<HTMLLabelElement>("label.field")].find((label) => label.textContent!.includes("Default pause duration"))!.querySelector("input")!;
    change(pause, "8"); await settle(panel);
    [...form.shadowRoot!.querySelectorAll("button")].find((button) => button.textContent === "Save disabled draft")!.click(); await settle(panel); await settle(panel);
    const saved = callApi.mock.calls.find(([method, path]) => method === "POST" && path === "ha_cem/drafts")![2] as { profile: Profile };
    expect(saved.profile.enabled).toBe(false); expect(saved.profile.notifications.pause_hours).toBe(8); expect(saved.profile.notifications.email_attachments).toBe("all");
    expect(panel.shadowRoot!.textContent).toContain("Nothing activated");
  });
  it("keeps edits after a stale-revision save failure", async () => {
    const good = client();
    const callApi = vi.fn(async (method: string, path: string, payload?: unknown) => { if (method === "POST" && path === "ha_cem/drafts") throw { status_code: 409, message: "synthetic-sensitive-conflict" }; return good(method, path, payload); });
    const { panel } = await mount(true, callApi); const form = await wizard(panel);
    change(form.shadowRoot!.querySelector<HTMLInputElement>("input")!, "Keep these edits"); await settle(panel);
    [...form.shadowRoot!.querySelectorAll("button")].find((button) => button.textContent === "Save disabled draft")!.click(); await settle(panel);
    expect(panel.shadowRoot!.textContent).toContain("Your edits are retained");
    expect(panel.shadowRoot!.textContent).not.toContain("synthetic-sensitive-conflict");
    expect(form.profile.name).toBe("Keep these edits");
  });
  it("protects unsaved drafts and cleans its browser listener on removal", async () => {
    const { panel } = await mount(); const form = await wizard(panel);
    change(form.shadowRoot!.querySelector<HTMLInputElement>("input")!, "Unsaved"); await settle(panel);
    window.confirm = vi.fn().mockReturnValue(false);
    cleanups.push(() => { Reflect.deleteProperty(window, "confirm"); });
    const back = vi.spyOn(history, "back");
    panel.shadowRoot!.querySelector<HTMLButtonElement>('header button')!.click();
    expect(back).not.toHaveBeenCalled();
    panel.shadowRoot!.querySelector<HTMLAnchorElement>('a[href="/ha-cem/cameras"]')!.click(); await settle(panel);
    expect(location.pathname).toBe("/ha-cem/wizard");
    const before = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(before); expect(before.defaultPrevented).toBe(true);
    panel.remove(); const after = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(after); expect(after.defaultPrevented).toBe(false);
  });
  it("never turns related-device or area matches into same-device entities", () => {
    const data = catalog(); data.entities.push(row("parent", "sensor", "hub"), row("external", "switch", "device3"));
    const result = relationships(data, ["registry:one"]);
    expect(result.same.map((row) => row.id)).toEqual(["registry:one", "registry:motion"]);
    expect(result.suggestions.find((row) => row.entity.id === "registry:parent")!.provenance).toContain("Parent device");
    expect(result.suggestions.find((row) => row.entity.id === "registry:external")!.provenance).toContain("Same area");
  });
  it("offers no runtime activation or test-dispatch controls", async () => {
    const { panel } = await mount(); const form = await wizard(panel);
    form.step = 12; await form.updateComplete;
    const activate = [...form.shadowRoot!.querySelectorAll("button")].find((button) => button.textContent!.includes("Commit saved draft as evaluation rule"))!;
    expect(activate.disabled).toBe(true);
  });
  it("clears privileged data on user changes", async () => {
    const { panel } = await mount(); await wizard(panel);
    panel.hass = { user: { id: "reader", is_admin: false }, callApi: client() }; await settle(panel);
    expect(panel.shadowRoot!.querySelector("ha-cem-wizard")).toBeNull();
    expect(panel.shadowRoot!.textContent).toContain("Administrator access required");
  });
});
