import { ingressPrefix, panelHref } from "./ingress";
import { css, html, LitElement, type PropertyValues, type TemplateResult } from "lit";
import { icon } from "./icons";
import { commonStyles } from "./styles";
import { defaultPowerStatus, effectiveFrames, PRESETS, ref, relationships, STEPS, type Catalog, type EntityRef, type EntityRow, type LibraryItem, type LibraryValue, type Profile, type ReplayResult, type Validation } from "./domain";
import "./entity-picker";
import "./rule-replay";
import type { PanelApi } from "./event-view";

const STEP_ICONS = ["text-box-outline", "cctv", "link-variant", "lightning-bolt-outline", "filter-outline", "camera-outline", "database-outline", "bell-outline", "heart-pulse", "gesture-tap-button", "check-circle-outline", "clipboard-check-outline"];
const NOTIFICATION_ACTIONS = [["Snapshot", "image-outline"], ["Archive", "archive-outline"], ["Live View", "video-outline"]];

export class ProfileWizard extends LitElement {
  static properties = { profile: { attribute: false }, catalog: { attribute: false }, validation: { attribute: false }, baseline: { attribute: false }, step: { type: Number }, busy: { type: Boolean }, isTemplate: { type: Boolean }, cameraDefaults: { attribute: false },
    library: { attribute: false }, libraryEditing: { attribute: false }, replay: { attribute: false },
    replayBusy: { type: Boolean }, canApply: { type: Boolean }, testEvent: {},
    api: { attribute: false }, _storageBusy: { state: true }, _storageResult: { state: true } };
  static styles = [commonStyles, css`
    nav { display: flex; flex-wrap: wrap; gap: 5px; } nav button { font-size: 13px; }
    nav button[aria-current=step] { background: var(--primary-color, #03a9f4); color: var(--text-primary-color, white); }
    footer { display: flex; flex-wrap: wrap; gap: 10px; padding-block: 18px; }
    .preview { border: 1px dashed var(--divider-color, #aaa); padding: 14px; }
  `];
  declare profile: Profile;
  declare catalog: Catalog;
  declare baseline?: Profile;
  declare validation?: Validation;
  declare library?: LibraryItem[];
  declare libraryEditing?: LibraryItem;
  declare replay?: ReplayResult;
  declare api?: PanelApi;
  private _storageBusy = false;
  private _storageResult = "";
  replayBusy = false;
  canApply = false;
  testEvent = "";
  cameraDefaults = { power: "unknown", connection: "unknown" };
  step = 1;
  busy = false;
  isTemplate = false;

  protected updated(changed: PropertyValues) {
    if (changed.has("step")) this.shadowRoot?.querySelector<HTMLElement>("h2")?.focus();
  }
  private event(name: string, detail?: unknown) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
  private changeProfile(change: (profile: Profile) => void) {
    const profile = structuredClone(this.profile);
    change(profile);
    this.event("profile-change", profile);
  }
  private get(path: string): unknown {
    return path.split(".").reduce<unknown>((value, key) => (value as Record<string, unknown>)[key], this.profile);
  }
  private set(path: string, value: unknown) {
    this.changeProfile((profile) => {
      const parts = path.split(".");
      let node = profile as unknown as Record<string, unknown>;
      for (const key of parts.slice(0, -1)) node = node[key] as Record<string, unknown>;
      node[parts.at(-1)!] = value;
    });
  }
  private input(label: string, path: string, type = "text", min = 0, max = 100000) {
    return html`<label class="field">${label}<input type=${type} min=${min} max=${max} maxlength=${["name", "site", "group"].includes(path) ? 120 : path === "notifications.message" ? 1000 : 255}
      .value=${String(this.get(path) ?? "")} @change=${(event: Event) => {
        const input = event.target as HTMLInputElement;
        if (!input.reportValidity()) return;
        this.set(path, type === "number" ? Number(input.value) : input.value);
      }}></label>`;
  }
  private select(label: string, path: string, choices: string[], names?: string[]) {
    return html`<label class="field">${label}<select .value=${String(this.get(path))} @change=${(event: Event) => this.set(path, (event.target as HTMLSelectElement).value)}>
      ${choices.map((value, index) => html`<option value=${value} .selected=${this.get(path) === value}>${names?.[index] ?? value.replaceAll("_", " ")}</option>`)}</select></label>`;
  }
  private check(label: string, path: string) {
    return html`<label class="check"><input type="checkbox" .checked=${Boolean(this.get(path))} @change=${(event: Event) => this.set(path, (event.target as HTMLInputElement).checked)}>${label}</label>`;
  }
  private advanced(label: string, fields: TemplateResult) {
    return this.profile.mode === "advanced" ? fields : html`<details><summary>${label}</summary>${fields}</details>`;
  }
  private picker(title: string, rows: EntityRow[], selected: EntityRef[], change: (refs: EntityRef[]) => void, groupByDevice = false, cameraPreviews = false) {
    const blocked = cameraPreviews ? this.profile.cameras
      .filter((camera) => ["battery", "solar"].includes(camera.power) || ["cloud", "hybrid"].includes(camera.connection))
      .flatMap((camera) => [camera.ref.id, camera.capture.id, camera.live.id]) : [];
    return html`<ha-cem-entity-picker .title=${title} .rows=${rows} .selected=${selected} .catalog=${this.catalog} .groupByDevice=${groupByDevice}
      .previewApi=${cameraPreviews ? this.api : undefined} .previewBlocked=${blocked}
      @entity-toggle=${(event: CustomEvent<EntityRow>) => {
        event.stopPropagation();
        const row = event.detail;
        change(selected.some((item) => item.id === row.id) ? selected.filter((item) => item.id !== row.id) : [...selected, ref(row)]);
      }}></ha-cem-entity-picker>`;
  }
  private recipientChoices(title: string, path: string) {
    const selected = this.get(path) as string[];
    return html`<fieldset><legend>${title}</legend>${this.catalog.recipients.length ? this.catalog.recipients.map((row) => html`
      <label class="check"><input type="checkbox" .checked=${selected.includes(row.id)} @change=${() => this.set(path, selected.includes(row.id) ? selected.filter((id) => id !== row.id) : [...selected, row.id])}>
        <span>${row.name}<br><small>${row.kind} • ${row.usable ? "Registered destination" : "Unavailable"} • delivery/attachments unverified</small></span></label>`) : html`<p>No notification destinations are registered.</p>`}</fieldset>`;
  }
  private name(id: string) { return this.catalog.entities.find((row) => row.id === id)?.name ?? id; }

  private resourcePicker(kind: LibraryItem["kind"]) {
    const choices = this.library?.filter((item) => item.kind === kind) ?? [];
    if (!choices.length || this.libraryEditing) return "";
    return html`<label class="field">Use saved ${kind} configuration<select @change=${(event: Event) => {
      const select = event.target as HTMLSelectElement;
      const item = choices.find((row) => row.id === select.value);
      if (item) this.changeProfile((profile) => {
        if (item.kind === "camera") {
          profile.cameras = [...profile.cameras.filter((camera) => camera.ref.id !== item.value.ref.id), { ...structuredClone(item.value), source_config: { id: item.id, revision: item.revision } }];
          if (!profile.primary_camera_id) profile.primary_camera_id = item.value.ref.id;
        } else {
          profile.notifications = structuredClone(item.value);
          profile.recipient_plan = { id: item.id, revision: item.revision };
        }
      });
      select.value = "";
    }}><option value="">Choose configuration</option>${choices.map((item) => html`<option value=${item.id}>${item.name} · revision ${item.revision}</option>`)}</select></label>`;
  }

  private saveResource(kind: LibraryValue["kind"], index = 0) {
    if (this.libraryEditing && this.libraryEditing.kind !== kind) return "";
    return html`<form class="row" @submit=${(event: SubmitEvent) => {
      event.preventDefault();
      const name = String(new FormData(event.target as HTMLFormElement).get("name") ?? "").trim();
      if (!name) return;
      const item: LibraryValue = kind === "camera"
        ? { name, kind, value: this.profile.cameras[index] }
        : { name, kind, value: this.profile.notifications };
      this.event("save-resource", item);
    }}>
      <label class="field">Reusable ${kind} name<input name="name" maxlength="120" required .value=${this.libraryEditing?.name ?? ""}></label>
      <button ?disabled=${this.busy} type="submit">${icon("content-save-outline")}${this.libraryEditing ? "Update" : "Save reusable"} ${kind}</button>
    </form>`;
  }

  private general() {
    return html`${this.input("Profile name", "name")}
      <label class="field">Description<textarea maxlength="2000" .value=${this.profile.description} @change=${(e: Event) => this.set("description", (e.target as HTMLTextAreaElement).value)}></textarea></label>
      <div class="grid">${this.select("Setup mode", "mode", ["quick", "advanced"], ["Quick Setup", "Advanced Setup"])}
        ${this.select("Preset", "preset", PRESETS)}${this.input("Site / location", "site")}${this.input("Group name (optional)", "group")}</div>
      <label class="field">Area<select .value=${this.profile.area_id} @change=${(e: Event) => this.set("area_id", (e.target as HTMLSelectElement).value)}>
        <option value="" .selected=${!this.profile.area_id}>No area</option>${this.catalog.areas.map((area) => html`<option value=${area.id} .selected=${this.profile.area_id === area.id}>${area.name}</option>`)}</select></label>
      <p>Quick Setup starts with the defaults and groups optional fields. Advanced Setup shows those fields directly. Both save disabled drafts. Presets label the intended use.</p>`;
  }

  private cameras() {
    const cameras = this.catalog.entities.filter((row) => row.domain === "camera");
    return html`<p>Select one or more cameras. Streams and channels remain distinct even when they share an NVR device. Preview still requests one image on demand from a local, mains-powered camera.</p>
      ${this.resourcePicker("camera")}
      ${this.picker("Cameras", cameras, this.profile.cameras.map((camera) => camera.ref), (refs) => this.changeProfile((profile) => {
        profile.cameras = refs.map((selected) => profile.cameras.find((camera) => camera.ref.id === selected.id) ?? {
          ref: selected, capture: selected, live: selected, power: this.cameraDefaults.power as "unknown", connection: this.cameraDefaults.connection as "unknown", wake_allowed: false, frame_override: 0, request_budget: 0, request_warning_percent: 80, power_status: defaultPowerStatus(),
        });
        if (!profile.cameras.some((camera) => camera.ref.id === profile.primary_camera_id)) profile.primary_camera_id = profile.cameras[0]?.ref.id ?? "";
      }), false, true)}
      ${this.profile.cameras.map((camera, index) => html`<fieldset><legend>${this.name(camera.ref.id)}</legend>
        <label class="check"><input type="radio" name="primary-camera" .checked=${this.profile.primary_camera_id === camera.ref.id} @change=${() => this.set("primary_camera_id", camera.ref.id)}>Primary camera</label>
        <div class="grid">${["capture", "live"].map((key) => html`<label class="field">${key === "capture" ? "Capture entity" : "Live-view entity"}<select .value=${camera[key as "capture" | "live"].id} @change=${(event: Event) => {
          const row = cameras.find((row) => row.id === (event.target as HTMLSelectElement).value);
          if (row) this.set(`cameras.${index}.${key}`, ref(row));
        }}>${!cameras.some((row) => row.id === camera[key as "capture" | "live"].id) ? html`<option value=${camera[key as "capture" | "live"].id} selected>Missing: ${camera[key as "capture" | "live"].entity_id}</option>` : ""}${cameras.map((row) => html`<option value=${row.id} .selected=${camera[key as "capture" | "live"].id === row.id}>${row.name} — ${row.entity_id}</option>`)}</select></label>`)}
          ${this.select("Power source", `cameras.${index}.power`, ["unknown", "mains", "battery", "solar"])}
          ${this.select("Connection mode", `cameras.${index}.connection`, ["unknown", "local_direct", "local_hub", "cloud", "hybrid"])}
          ${this.input("Frame override (0 = power-aware default)", `cameras.${index}.frame_override`, "number", 0, 10)}</div>
        ${this.check("Permit event-time wake-up", `cameras.${index}.wake_allowed`)}
        <p class="muted">Planned frames: ${effectiveFrames(this.profile, camera)}. Capture behavior depends on the selected camera integration.</p>
        <button @click=${() => this.changeProfile((profile) => { profile.cameras.splice(index, 1); if (profile.primary_camera_id === camera.ref.id) profile.primary_camera_id = profile.cameras[0]?.ref.id ?? ""; })}>${icon("minus-circle-outline")}Remove camera reference</button>
        ${this.saveResource("camera", index)}
      </fieldset>`)}`;
  }

  private related() {
    const related = relationships(this.catalog, this.profile.cameras.map((camera) => camera.ref.id));
    const set = (refs: EntityRef[]) => this.set("entities", refs);
    return html`<h3>All same-device entities</h3><p>Every registered domain is included. Selecting a control only stores a reference; it does not operate or enable it.</p>
      ${this.picker("Same-device entities", related.same, this.profile.entities, set, true)}
      <h3>Related-device suggestions — separate provenance</h3>
      ${related.suggestions.length ? related.suggestions.map(({ entity, provenance }) => html`<label class="check"><input type="checkbox" .checked=${this.profile.entities.some((item) => item.id === entity.id)} @change=${() => set(this.profile.entities.some((item) => item.id === entity.id) ? this.profile.entities.filter((item) => item.id !== entity.id) : [...this.profile.entities, ref(entity)])}>
        <span>${entity.name} <small>${entity.entity_id}</small><br>${provenance.join("; ")} — suggestion, not a same-device match</span></label>`) : html`<p>No related-device suggestions.</p>`}
      <h3>Arbitrary external entities / sensors</h3>
      ${this.picker("External entities", this.catalog.entities, this.profile.entities, set)}
      <h3>Selected references (including missing entities)</h3>${this.profile.entities.map((entity) => html`<p>${this.name(entity.id)} — ${entity.entity_id} <button @click=${() => set(this.profile.entities.filter((item) => item.id !== entity.id))}>${icon("minus-circle-outline")}Remove reference</button></p>`)}`;
  }

  private triggers() {
    const selected = this.catalog.entities.filter((row) => this.profile.entities.some((ref) => ref.id === row.id));
    return html`<p>ANY accepts any matching signal. ALL requires each configured trigger to match within the correlation window. Conditions are checked when the signals qualify.</p>
      <div class="grid">${this.select("Event combination", "triggers.mode", ["ANY", "ALL"])}${this.input("Correlation window (seconds)", "triggers.window", "number", 1, 3600)}
        ${this.select("Trigger-to-camera mapping", "triggers.mapping", ["all", "related", "explicit"], ["All group cameras", "Cameras on the same device", "Explicit camera mapping"])}</div>
      ${selected.length ? html`<label class="field">Add selected trigger entity<select aria-label="Add trigger entity" .value=${""} @change=${(event: Event) => {
        const row = selected.find((row) => row.id === (event.target as HTMLSelectElement).value);
        if (row) this.changeProfile((profile) => profile.triggers.items.push({ ref: ref(row), kind: "state", from_value: "", to_value: "", attribute: "", duration: 0, camera_ids: [], threshold: "", comparison: "above" }));
        (event.target as HTMLSelectElement).value = "";
      }}><option value="">Choose an entity</option>${selected.map((row) => html`<option value=${row.id}>${row.entity_id}</option>`)}</select></label>` : html`<p>Select trigger references in Related Entities first. Empty trigger plans may still be saved as disabled drafts.</p>`}
      <button @click=${() => this.changeProfile((profile) => profile.triggers.items.push({ kind: "bus", event_type: "", from_value: "", to_value: "", attribute: "", duration: 0, camera_ids: [], threshold: "", comparison: "above" }))}>${icon("plus-circle-outline")}Add event-bus trigger</button>
      ${this.profile.triggers.items.map((trigger, index) => html`<fieldset><legend>${trigger.ref?.entity_id ?? "Event bus"}</legend><div class="grid">
        ${trigger.ref ? this.select("Trigger type", `triggers.items.${index}.kind`, ["state", "numeric", "attribute", "event"]) : this.input("Exact HA event type", `triggers.items.${index}.event_type`)}
        ${this.input("Event label", `triggers.items.${index}.label`)}
        ${["state", "attribute"].includes(trigger.kind) ? this.input("From value (literal string)", `triggers.items.${index}.from_value`) : ""}
        ${["state", "attribute", "event"].includes(trigger.kind) ? this.input("To / event value (literal string)", `triggers.items.${index}.to_value`) : ""}
        ${trigger.kind === "attribute" ? this.input("Attribute name", `triggers.items.${index}.attribute`) : ""}
        ${["state", "attribute", "numeric"].includes(trigger.kind) ? this.input("Duration (seconds)", `triggers.items.${index}.duration`, "number", 0, 86400) : ""}
        ${trigger.kind === "numeric" ? html`${this.input("Numeric threshold", `triggers.items.${index}.threshold`)}${this.select("Comparison", `triggers.items.${index}.comparison`, ["above", "below"])}` : ""}</div>
        ${this.profile.triggers.mapping === "explicit" ? this.profile.cameras.map((camera) => html`<label class="check"><input type="checkbox" .checked=${trigger.camera_ids.includes(camera.ref.id)} @change=${() => this.set(`triggers.items.${index}.camera_ids`, trigger.camera_ids.includes(camera.ref.id) ? trigger.camera_ids.filter((id) => id !== camera.ref.id) : [...trigger.camera_ids, camera.ref.id])}>${this.name(camera.ref.id)}</label>`) : ""}
        <button @click=${() => this.changeProfile((profile) => profile.triggers.items.splice(index, 1))}>${icon("minus-circle-outline")}Remove trigger plan</button></fieldset>`)}`;
  }

  private conditions() {
    return html`<p>AND/OR combines state conditions separately from event-time correlation. The schedule uses your Home Assistant time zone.</p>
      ${this.advanced("Optional condition settings", html`<div class="grid">${this.select("Condition combination", "conditions.operator", ["AND", "OR"])}${this.input("Start time (optional)", "conditions.start", "time")}${this.input("End time (optional)", "conditions.end", "time")}
      ${this.input("Debounce (seconds)", "conditions.debounce", "number", 0, 3600)}${this.input("Rule cooldown (seconds)", "conditions.cooldown", "number", 0, 86400)}${this.input("Camera cooldown (seconds)", "conditions.camera_cooldown", "number", 0, 86400)}${this.select("Unavailable inputs", "conditions.unavailable", ["block", "warn"])}</div>
      <div class="row">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => html`<label class="check"><input type="checkbox" .checked=${this.profile.conditions.days.includes(index)} @change=${() => this.set("conditions.days", this.profile.conditions.days.includes(index) ? this.profile.conditions.days.filter((value) => value !== index) : [...this.profile.conditions.days, index])}>${day}</label>`)}</div>
      ${this.picker("Alarm, presence or helper conditions", this.catalog.entities, this.profile.conditions.entities, (refs) => this.set("conditions.entities", refs))}
      ${this.input("Default required condition state", "conditions.state")}
      ${this.profile.conditions.entities.map((entity) => html`<label class="field">State override for ${this.name(entity.id)}
        <input maxlength="255" .value=${this.profile.conditions.states?.[entity.id] ?? ""} placeholder="Use default condition state" @change=${(event: Event) => {
          const value = (event.target as HTMLInputElement).value;
          const overrides = { ...this.profile.conditions.states };
          if (value) overrides[entity.id] = value;
          else delete overrides[entity.id];
          this.set("conditions.states", overrides);
        }}></label>`)}`)}`;
  }

  private capture() {
    return html`<p class="notice">Power policy applies to tests. Unknown power and battery or solar cameras without wake permission skip capture.</p>
      ${this.advanced("Optional capture settings", html`<div class="grid">${this.select("Capture adapter", "capture.method", ["native", "existing_script", "unsupported"], ["HA native snapshot", "Existing HA script", "Other adapter — unsupported"])}
        ${this.input("Mains frame count", "capture.frames", "number", 1, 10)}${this.input("Capture timeout (seconds)", "capture.timeout", "number", 1, 120)}${this.input("Retries", "capture.retries", "number", 0, 3)}
        ${this.select("Primary image", "capture.image", ["last_valid", "first_valid"])}</div>
      <label class="field">Mains offsets from event start (comma-separated seconds)<input .value=${this.profile.capture.offsets.join(", ")} @change=${(event: Event) => {
        const values = (event.target as HTMLInputElement).value.split(",").map((value) => Number(value.trim()));
        if (values.length > 10 || values.some((value) => !Number.isInteger(value) || value < 0 || value > 300)) { (event.target as HTMLInputElement).setCustomValidity("Use 1–10 integer offsets between 0 and 300 seconds"); (event.target as HTMLInputElement).reportValidity(); return; }
        (event.target as HTMLInputElement).setCustomValidity(""); this.set("capture.offsets", values);
      }}></label>${this.check("Plan parallel group capture (subject to future worker limits)", "capture.parallel")}
      ${this.profile.capture.method === "existing_script" ? html`
        ${this.picker("Existing capture script", this.catalog.entities.filter((row) => row.domain === "script"), this.profile.capture.script, (refs) => this.set("capture.script", refs.slice(-1)))}
        ${this.input("Script filename field", "capture.script_filename_field")}
        ${this.input("Script camera entity field (optional)", "capture.script_camera_field")}
        <p>The existing script receives a new private filename and can use its own approved camera configuration.</p>` : ""}`)}
      <p>Default mains offsets: +1, +3, +6 seconds. Battery/solar plans use their own event-driven frame policy, not these idle schedules.</p>
      ${this.captureTest()}`;
  }

  private captureTest() {
    const primary = this.profile.cameras.find((camera) => camera.ref.id === this.profile.primary_camera_id);
    const permitted = primary?.power === "mains" || (["battery", "solar"].includes(primary?.power ?? "") && primary?.wake_allowed);
    return html`<div class="buttons"><button ?disabled=${!permitted || this.profile.capture.method === "unsupported" || this.busy} @click=${() => this.event("test-event", { kind: "snapshot" })}>${icon("camera-outline")}Test snapshot</button>
      ${this.testEvent ? html`<a class="action" href=${panelHref(`/event/${this.testEvent}`)} target="_blank" rel="noopener">${icon("image-outline")}Open test event</a>` : ""}</div>`;
  }

  private notificationTest(kind: "push" | "email") {
    const config = this.profile.notifications;
    const destinations = kind === "push" ? config.recipients : config.email_recipients;
    if (!destinations.length) return html`<p>Select a destination to test ${kind}.</p>`;
    return html`<form class="row" @submit=${(event: SubmitEvent) => {
      event.preventDefault();
      const target = new FormData(event.target as HTMLFormElement).get("target");
      if (typeof target === "string") this.event("test-event", { kind, target });
    }}><label class="field">Test ${kind} destination<select name="target" required>
      ${destinations.map((id) => html`<option value=${id}>${this.catalog.recipients.find((row) => row.id === id)?.name ?? id}</option>`)}</select></label>
      <button type="submit" ?disabled=${this.busy}>${icon("send-outline")}Test ${kind}</button></form>`;
  }

  private storage() {
    const frames = this.profile.cameras.reduce((sum, camera) => sum + effectiveFrames(this.profile, camera), 0);
    const days = this.profile.storage.retention_days || 30;
    const estimate = frames * this.profile.storage.average_jpeg_kb * this.profile.storage.events_per_day * days / 1024;
    return html`${this.select("Managed storage root", "storage.root_id", ["managed_default"], ["Private managed archive"])}
      <div class="grid">${this.input("Retention (days)", "storage.retention_days", "number", 0, 3650)}${this.input("Average JPEG size (KB, estimate)", "storage.average_jpeg_kb", "number", 1, 20000)}
        ${this.input("Estimated events per day", "storage.events_per_day", "number", 0, 100000)}${this.input("Quota plan (MB, 0 = unset)", "storage.quota_mb", "number", 0, 10000000)}</div>
      <p>Set retention to 0 to inherit the archive policy. Estimated use over ${days} days is ${Math.round(estimate).toLocaleString("en")} MB.</p>
      <button ?disabled=${!this.api || this._storageBusy} @click=${() => void this.verifyStorage()}>${icon("harddisk")}Test managed storage</button>
      ${this._storageResult ? html`<p role="status">${this._storageResult}</p>` : ""}
      <p><a href=${panelHref("/storage")} target="_blank" rel="noopener">Open storage and cleanup preview in a new tab</a></p>`;
  }

  private async verifyStorage() {
    if (!this.api || this._storageBusy) return;
    this._storageBusy = true;
    this._storageResult = "";
    try {
      const state = await this.api<{
        schema_version: 1; free_bytes: number; total_bytes: number; low_space: boolean; quota_reached: boolean;
      }>("archive/verify", "POST", { root: this.profile.storage.root_id });
      const mib = (bytes: number) => Math.round(bytes / 1024 ** 2).toLocaleString("en");
      this._storageResult = `Read and write check passed. ${mib(state.free_bytes)} MiB free of ${mib(state.total_bytes)} MiB.`;
      if (state.low_space || state.quota_reached) this._storageResult += " The space reserve or quota may block new frames.";
    } catch {
      this._storageResult = "Managed storage could not be verified.";
    } finally {
      this._storageBusy = false;
    }
  }

  private notifications() {
    const notification = this.profile.notifications;
    const standalone = Boolean(ingressPrefix());
    return html`<p class="notice">${standalone ? "Configure the App's TLS SMTP destination to email JPEG attachments." : "Use a verified SMTP entity for attachments."} Confirm the Mobile App platform for rich Android push. A submitted action does not confirm delivery.</p>
      ${this.resourcePicker("recipient")}
      ${this.select("Notification plan", "notifications.mode", ["push", "email", "both", "archive"], ["Push only", "Email only", "Push + Email", "Archive only"])}
      ${this.recipientChoices("Push / generic notification destinations", "notifications.recipients")}
      <h3>Registered Mobile App devices — separate from destinations</h3>
      <p>${this.catalog.mobile_devices.length ? this.catalog.mobile_devices.map((row) => row.name).join(", ") : "No Mobile App device registrations."} Registration alone does not establish a usable notify action or platform.</p>
      ${notification.recipients.map((id) => {
        const mapping = notification.mappings.find((item) => item.destination_id === id);
        const setMapping = (device: string, platform: string) => this.set("notifications.mappings", [...notification.mappings.filter((item) => item.destination_id !== id), ...(device ? [{ destination_id: id, device_id: device, platform }] : [])]);
        return html`<fieldset><legend>User-confirmed mapping: ${this.catalog.recipients.find((row) => row.id === id)?.name ?? id}</legend>
          <label class="field">Registered device<select .value=${mapping?.device_id ?? ""} @change=${(event: Event) => setMapping((event.target as HTMLSelectElement).value, mapping?.platform ?? "unknown")}><option value="" .selected=${!mapping}>Unmapped / unknown</option>${this.catalog.mobile_devices.map((row) => html`<option value=${row.id} .selected=${mapping?.device_id === row.id}>${row.name}</option>`)}</select></label>
          <label class="field">Platform (user-confirmed, not inferred)<select ?disabled=${!mapping} .value=${mapping?.platform ?? "unknown"} @change=${(event: Event) => setMapping(mapping?.device_id ?? "", (event.target as HTMLSelectElement).value)}>${["unknown", "android", "ios", "other"].map((value) => html`<option .selected=${(mapping?.platform ?? "unknown") === value}>${value}</option>`)}</select></label></fieldset>`;
      })}
      <label class="field">Manual notify action references (comma-separated, staged only)<input .value=${notification.manual_targets.join(", ")} @change=${(event: Event) => this.set("notifications.manual_targets", (event.target as HTMLInputElement).value.split(",").map((value) => value.trim()).filter(Boolean))}></label>
      ${this.recipientChoices("Email targets — attachment capability unverified", "notifications.email_recipients")}
      ${this.windowFields("Security quiet hours", "notifications.quiet")}
      ${[...new Set([...notification.recipients, ...notification.email_recipients])].map((id) => html`
        <label class="check"><input type="checkbox" .checked=${notification.quiet_exempt.includes(id)} @change=${(event: Event) => this.set(
          "notifications.quiet_exempt", (event.target as HTMLInputElement).checked
            ? [...notification.quiet_exempt, id] : notification.quiet_exempt.filter((key) => key !== id)
        )}>Allow ${this.catalog.recipients.find((row) => row.id === id)?.name ?? "selected destination"} during security quiet hours</label>`)}
      <div class="grid">${this.select("Email images", "notifications.email_attachments", ["all", "last", "inline", "links"])}${this.input("Email attachment limit (MB)", "notifications.email_limit_mb", "number", 1, 25)}
        ${this.input("Default pause duration (hours)", "notifications.pause_hours", "number", 1, 24)}${this.select("Pause channels", "notifications.pause_channel", ["both", "push", "email"])}${this.select("Pause scope", "notifications.pause_scope", ["profile", "camera", "sensor", "group", "site", "global"])}</div>
      <a href=${panelHref("/pauses")}>Open Pause Timers configuration</a>
      <h3>CAM16 Classic — illustrative preview</h3>${this.input("Title template (approved variables only at future runtime)", "notifications.title")}
      ${this.input("Message template", "notifications.message")}${this.select("Group delivery", "notifications.delivery", ["group", "per_camera"])}${this.check("Send a progressive push update when the first frame is saved", "notifications.progressive")}
      ${this.select("Notification tag policy", "notifications.tag_mode", ["event", "camera"], ["Keep each event separate", "Replace the latest notification for this scope"])}
      <div class="preview"><strong>${notification.title}</strong><p>${notification.message}</p><p>${standalone ? "Snapshot opens the saved frame after Home Assistant sign-in." : "Inline preview uses the saved event frame."}</p><div class="row">${NOTIFICATION_ACTIONS.map(([name, symbol]) => html`<button disabled>${icon(symbol)}${name}</button>`)}</div><p>Default: Security channel · high priority · TTL 0 · final last-valid frame</p></div>
      <div class="buttons"><button @click=${() => this.changeProfile((profile) => { profile.notifications.title = "{camera_name} - {event_name}"; profile.notifications.message = "{event_name} | {actual_saved_count} snapshots saved | {local_time}"; profile.notifications.template = "cam16_classic"; profile.notifications.progressive = false; })}>${icon("restore")}Reset to CAM16 Defaults</button>
      </div>
      ${this.notificationTest("push")}${this.notificationTest("email")}
      ${this.testEvent ? html`<p>Notification tests can attach frames from the <a href=${panelHref(`/event/${this.testEvent}`)} target="_blank" rel="noopener">last test event</a>.</p>` : ""}
      ${this.saveResource("recipient")}`;
  }

  private health() {
    const binary = this.catalog.entities.filter((row) => row.domain === "binary_sensor");
    const sensors = this.catalog.entities.filter((row) => row.domain === "sensor");
    const labels = [["sleep", "Sleeping sensor (On means sleeping)"], ["battery", "Battery percentage sensor"],
      ["charging", "Charging sensor (On means charging)"], ["solar", "Solar power or energy sensor"]] as const;
    return html`<p>Passive health uses existing HA states after the profile is committed. Operating rules can send technical alerts with a separate opt-in.</p>
      ${this.check("Enable passive health monitoring", "health.enabled")}${this.input("Offline threshold (seconds)", "health.offline_seconds", "number", 30, 86400)}
      ${this.check("Send technical health alerts", "health.alerts")}${this.check("Send recovery notifications", "health.recovery")}
      ${this.check("Alert when battery crosses a warning or critical level", "health.battery_alerts")}
      ${this.windowFields("Technical quiet hours", "health.quiet")}${this.windowFields("Health maintenance window", "health.maintenance")}
      ${this.picker("Existing availability sensors", this.catalog.entities, this.profile.health.entities, (refs) => this.set("health.entities", refs))}
      ${this.picker("Host connectivity sensors", binary, this.profile.health.hosts, (refs) => this.set("health.hosts", refs))}
      ${this.picker("Provider connectivity sensors", binary, this.profile.health.providers, (refs) => this.set("health.providers", refs))}
      ${this.profile.cameras.map((camera, index) => {
        const path = `cameras.${index}.power_status`;
        return html`<fieldset><legend>${this.name(camera.ref.id)} power and requests</legend>
          <div class="grid">${labels.map(([role, label]) => {
            const rows = role === "sleep" || role === "charging" ? binary : sensors;
            const current = camera.power_status[role][0];
            return html`<label class="field">${label}<select @change=${(event: Event) => {
              const row = rows.find((item) => item.id === (event.target as HTMLSelectElement).value);
              this.set(`${path}.${role}`, row ? [ref(row)] : []);
            }}><option value="" .selected=${!current}>None</option>
              ${current && !rows.some((row) => row.id === current.id) ? html`<option value=${current.id} selected>Missing: ${current.entity_id}</option>` : ""}
              ${rows.map((row) => html`<option value=${row.id} .selected=${row.id === current?.id}>${row.name}</option>`)}
            </select></label>`;
          })}${this.input("Data stale after (seconds)", `${path}.stale_seconds`, "number", 60, 604800)}
          ${this.input("Battery warning (%)", `${path}.warning`, "number", 1, 100)}
          ${this.input("Battery critical (%)", `${path}.critical`, "number", 0, 99)}
          ${this.input("Capture requests per hour (0 uses power/transport default)", `cameras.${index}.request_budget`, "number", 0, 120)}
          ${this.input("Request budget warning (%)", `cameras.${index}.request_warning_percent`, "number", 1, 100)}</div></fieldset>`;
      })}
      ${this.recipientChoices("Technical health recipients", "health.recipients")}`;
  }

  private windowFields(label: string, path: string) {
    return html`<fieldset><legend>${label} (HA local time)</legend>
      <div class="grid">${this.input("Start", `${path}.start`, "time")}${this.input("End", `${path}.end`, "time")}</div>
    </fieldset>`;
  }
  private actions() {
    return html`<p class="notice">Additional actions are staged references only. No script, light, siren, PTZ or arbitrary service is dispatched. Disruptive controls will require later explicit validation.</p>
      ${this.picker("Existing scripts", this.catalog.entities.filter((row) => row.domain === "script"), this.profile.actions, (refs) => this.set("actions", refs))}`;
  }
  private validationView() {
    return html`<button class="primary" @click=${() => this.event("validate-draft")}>${icon("check-circle-outline")}Validate draft references</button>
      <p>Checks live registry references and staged configuration only. Failed checks never activate anything and do not prevent saving a disabled draft.</p>
      ${this.validation ? html`<h3>${this.validation.valid_for_review ? "References ready for review" : "Review needs attention"}</h3>
        ${this.validation.errors.length || this.validation.rule_errors?.length ? html`<ul role="alert">${[...this.validation.errors, ...(this.validation.rule_errors ?? [])].map((error) => html`<li>${error}</li>`)}</ul>` : ""}
        <ul>${this.validation.warnings.map((warning) => html`<li>${warning}</li>`)}</ul>
        <dl>${Object.entries(this.validation.checks).map(([name, result]) => html`<dt>${name.replaceAll("_", " ")}</dt><dd>${result.replaceAll("_", " ")}</dd>`)}</dl>` : html`<p>Validation has not run for these edits.</p>`}
      ${this.step === 11 ? html`${this.captureTest()}${this.notificationTest("push")}${this.notificationTest("email")}` : ""}
      ${this.step === 11 ? html`<ha-cem-rule-replay .triggers=${this.profile.triggers.items} .conditionRefs=${this.profile.conditions.entities} .result=${this.replay} .busy=${this.replayBusy}></ha-cem-rule-replay>` : ""}`;
  }
  private review() {
    const profile = this.profile;
    const changed = this.baseline ? Object.keys(profile).filter((key) => JSON.stringify(profile[key as keyof Profile]) !== JSON.stringify(this.baseline![key as keyof Profile])) : [];
    return html`<h3>${profile.name || "Untitled disabled draft"}</h3>
      <dl><dt>Mode / preset</dt><dd>${profile.mode} • ${profile.preset}</dd><dt>Group / site</dt><dd>${profile.group || "None"} / ${profile.site || "None"}</dd>
        <dt>Camera plan</dt><dd>${profile.cameras.map((camera) => html`<p>${this.name(camera.ref.id)}: capture ${camera.capture.entity_id}, live ${camera.live.entity_id}; ${camera.power}/${camera.connection}; ${effectiveFrames(profile, camera)} planned frame(s).</p>`)}</dd>
        <dt>Selected trigger/sensor references</dt><dd>${profile.entities.map((entity) => entity.entity_id).join(", ") || "None"}</dd>
        <dt>Trigger mapping</dt><dd>${profile.triggers.mode} / ${profile.triggers.mapping}, ${profile.triggers.window}s window. ${profile.triggers.items.map((trigger) => `${trigger.ref?.entity_id || trigger.event_type || "Unconfigured event"}: ${trigger.from_value} → ${trigger.to_value}`).join("; ") || "No trigger plan"}</dd>
        <dt>Conditions</dt><dd>${profile.conditions.operator}, cooldown ${profile.conditions.cooldown}s, unavailable inputs: ${profile.conditions.unavailable}</dd>
        <dt>Storage</dt><dd>Private managed archive · ${profile.storage.retention_days ? `${profile.storage.retention_days} days` : "Inherit retention policy"}</dd>
        <dt>Notifications</dt><dd>${profile.notifications.mode}; ${profile.notifications.recipients.length} push and ${profile.notifications.email_recipients.length} email references; CAM16 Classic</dd>
        <dt>Pause default</dt><dd>${profile.notifications.pause_hours} hours, ${profile.notifications.pause_channel}, ${profile.notifications.pause_scope} scope (runtime unavailable)</dd>
        <dt>Effective state</dt><dd>Disabled draft — no active monitoring or notifications</dd>
      </dl>${changed.length ? html`<p>Changed since saved: ${changed.join(", ")}. Saving increments the revision; stale revisions are rejected.</p>` : ""}
      ${this.validationView()}<button ?disabled=${!this.canApply || !this.validation?.activation_allowed || this.busy} @click=${() => this.event("commit-rule")}>${icon("check-bold")}Commit saved draft as evaluation rule</button>
      <p>Save your changes before committing. Enable passive evaluation from Rules.</p>`;
  }

  render() {
    if (!this.profile || !this.catalog) return html`<p role="status">Loading Wizard…</p>`;
    const views = [() => this.general(), () => this.cameras(), () => this.related(), () => this.triggers(), () => this.conditions(), () => this.capture(), () => this.storage(), () => this.notifications(), () => this.health(), () => this.actions(), () => this.validationView(), () => this.review()];
    return html`<h2 tabindex="-1">Monitoring Profile Wizard${this.isTemplate ? " — Template" : ""}</h2>
      <p class="notice">A draft can be tested explicitly. Capture and delivery from live signals require a separate confirmation in Rules.</p>
      <nav aria-label="Wizard steps">${STEPS.map((name, index) => html`<button aria-current=${this.step === index + 1 ? "step" : "false"} @click=${() => this.event("step-change", index + 1)}>${icon(STEP_ICONS[index])}${index + 1}. ${name}</button>`)}</nav>
      <section aria-label=${STEPS[this.step - 1]}><h3>Step ${this.step}: ${STEPS[this.step - 1]}</h3>${views[this.step - 1]()}</section>
      <footer><button ?disabled=${this.step === 1} @click=${() => this.event("step-change", this.step - 1)}>${icon("chevron-left")}Back</button><button ?disabled=${this.step === 12} @click=${() => this.event("step-change", this.step + 1)}>${icon("chevron-right")}Next</button>
        ${this.libraryEditing ? "" : html`<button class="primary" ?disabled=${this.busy} @click=${() => this.save(false)}>${icon("content-save-outline")}Save disabled draft</button><button ?disabled=${this.busy} @click=${() => this.save(true)}>${icon("content-copy")}Save as template</button>`}
        <button @click=${() => this.event("cancel-wizard")}>${icon("close")}Cancel without changes</button></footer>`;
  }
  private save(asTemplate: boolean) {
    const invalid = [...this.shadowRoot!.querySelectorAll<HTMLInputElement>("input, textarea, select")]
      .find((input) => !input.closest("form") && !input.checkValidity());
    if (invalid) { invalid.reportValidity(); return; }
    this.event("save-draft", { asTemplate });
  }
}
if (!customElements.get("ha-cem-wizard")) customElements.define("ha-cem-wizard", ProfileWizard);
