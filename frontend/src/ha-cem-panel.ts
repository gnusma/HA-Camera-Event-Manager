import { css, html, LitElement, type PropertyValues } from "lit";
import { commonStyles } from "./styles";
import { icon } from "./icons";
import { mountIngress, panelHref, sendToHomeAssistant } from "./ingress";
import { isFoundationStatus, type HomeAssistant, type PanelRoute } from "./types";
import { defaultPowerStatus, ref, relationships, type Catalog, type Draft, type DraftListing, type DraftResponse, type DraftSummary, type EntityRef, type EntityRow, type LibraryItem, type LibraryValue, type Profile, type ReplayInput, type ReplayResult, type RuleListing, type RuleMode, type RuleSummary, type Settings, type Validation } from "./domain";
import "./wizard";
import "./entity-picker";
import "./event-view";
import "./storage-view";
import "./pause-view";
import "./health-view";
import "./camera-preview";
import { repeat } from "lit/directives/repeat.js";

const NAVIGATION = [
  ["", "Overview", "view-dashboard-outline"], ["events", "Events", "timeline-outline"],
  ["cameras", "Cameras", "cctv"], ["related", "Related Entities", "link-variant"],
  ["sensors", "Sensors", "motion-sensor"], ["recipients", "Notification Recipients", "bell-outline"],
  ["rules", "Rules", "source-branch"], ["drafts", "Drafts", "file-edit-outline"],
  ["library", "Reusable Configurations", "bookshelf"], ["groups", "Groups", "group"],
  ["templates", "Templates", "file-document-outline"], ["locations", "Locations", "map-marker-outline"],
  ["pauses", "Pause Timers", "timer-pause-outline"], ["health", "Health", "heart-pulse"],
  ["storage", "Storage", "database-outline"], ["settings", "Settings", "cog-outline"],
];

export class HaCemPanel extends LitElement {
  static properties = {
    hass: { attribute: false }, narrow: { type: Boolean }, panel: { attribute: false }, route: { attribute: false },
    _catalog: { state: true }, _drafts: { state: true }, _settings: { state: true }, _settingsEdit: { state: true },
    _profile: { state: true }, _draft: { state: true }, _validation: { state: true }, _step: { state: true },
    _dirty: { state: true }, _busy: { state: true }, _loading: { state: true }, _message: { state: true }, _error: { state: true },
    _query: { state: true }, _limit: { state: true }, _cameraIds: { state: true }, _externalRefs: { state: true },
    _rules: { state: true }, _library: { state: true }, _libraryEditing: { state: true },
    _replay: { state: true }, _replayBusy: { state: true },
    _testEvent: { state: true }, _pauseTarget: { state: true },
    _manualRefresh: { state: true }, _refreshFailed: { state: true }, _lastRefresh: { state: true },
  };
  static styles = [commonStyles, css`
    :host { display: block; height: 100%; overflow: auto; background: var(--primary-background-color, #fafafa); }
    header { display: flex; align-items: center; gap: 12px; padding: 8px 16px; background: var(--app-header-background-color, var(--primary-color, #03a9f4)); color: var(--app-header-text-color, white); min-height: 64px; }
    header button { flex: 0 0 44px; padding: 0; border: 0; background: transparent; font-size: 24px; }
    header button:focus-visible { outline-color: currentColor; }
    header button :is(ha-icon,.app-icon) { --mdc-icon-size: 24px; margin: 0; }
    h1 { font-size: 20px; font-weight: 500; margin: 0; }
    main { max-width: 1100px; padding: 20px; margin: auto; }
    nav { display: flex; gap: 6px; flex-wrap: wrap; margin-block: 16px; }
    nav a { padding: 10px 12px; border-radius: 6px; border: 1px solid var(--divider-color, #ddd); min-height: 44px; text-decoration: none; }
    nav a[aria-current=page] { background: var(--secondary-background-color, #eee); font-weight: bold; }
    .stat { font-size: 28px; font-weight: bold; margin-block: 8px; }
    @media(max-width:600px) { main { padding: 12px; } nav a { font-size: 13px; padding: 8px; } }
  `];
  declare hass?: HomeAssistant;
  declare panel?: unknown;
  narrow = false;
  route: PanelRoute = { prefix: "/ha-cem", path: "" };
  private _catalog?: Catalog;
  private _drafts: DraftSummary[] = [];
  private _rules: RuleListing = { schema_version: 1, rules: [], recent: [] };
  private _library: LibraryItem[] = [];
  private _libraryEditing?: LibraryItem;
  private _replay?: ReplayResult;
  private _replayBusy = false;
  private _testEvent = "";
  private _pauseTarget?: { scope: string; id: string };
  private viewApi = <T extends { schema_version: 1 }>(path: string, method?: string, payload?: unknown) =>
    this.api<T>(path, method, payload);
  private _defaults?: Profile;
  private _settings?: Settings;
  private _settingsEdit?: Settings["values"];
  private _settingsDirty = false;
  private _profile?: Profile;
  private _draft?: Draft;
  private _baseline?: Profile;
  private _validation?: Validation;
  private _step = 1;
  private _dirty = false;
  private _busy = false;
  private _loading = true;
  private _message = "";
  private _error = "";
  private _query = "";
  private _limit = 50;
  private _cameraIds: string[] = [];
  private _externalRefs: EntityRef[] = [];
  private _sessionKey = "";
  private _connection?: HomeAssistant["connection"];
  private _unsubscribe?: () => void;
  private _refreshTimer?: ReturnType<typeof setTimeout>;
  private _requestId = 0;
  private _formEpoch = 0;
  private _editRevision = 0;
  private _lastPath = "";
  private _internalRoute = false;
  private _openingId = "";
  private _refreshing = false;
  private _manualRefresh = false;
  private _refreshFailed = false;
  private _lastRefresh = "";
  private ingressCleanup?: () => void;
  private onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (this._dirty || this._settingsDirty) { event.preventDefault(); event.returnValue = ""; }
  };

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("beforeunload", this.onBeforeUnload);
    if (this.dataset.ingress) this.ingressCleanup = mountIngress(this, this.dataset.ingress);
    void this.syncSession();
  }
  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("beforeunload", this.onBeforeUnload);
    this.ingressCleanup?.(); this.ingressCleanup = undefined;
    this._unsubscribe?.(); this._unsubscribe = undefined;
    if (this._refreshTimer) clearTimeout(this._refreshTimer);
    this._requestId++; this._formEpoch++; this._sessionKey = "";
  }
  protected updated(changed: PropertyValues): void {
    if (changed.has("hass")) void this.syncSession();
    const path = this.route.path.replace(/\/$/, "");
    if (changed.has("route") && path !== this._lastPath) {
      if (!this._internalRoute && (this._dirty || this._settingsDirty) && !window.confirm("Discard unsaved changes?")) {
        this.go(this._lastPath, true); return;
      }
      this._internalRoute = false;
      if (!path.startsWith("/wizard")) { this._dirty = false; this._profile = undefined; this._draft = undefined; this._formEpoch++; }
      this._lastPath = path; this._query = ""; this._limit = 50;
      void this.openRoute();
    }
  }
  private async syncSession() {
    if (!this.isConnected || !this.hass) return;
    const key = `${this.hass.user.id}:${this.hass.user.is_admin}`;
    if (key === this._sessionKey && this.hass.connection === this._connection) return;
    this._unsubscribe?.(); this._unsubscribe = undefined;
    this._sessionKey = key; this._connection = this.hass.connection;
    this._requestId++; this._formEpoch++;
    this._refreshing = false;
    this._manualRefresh = false; this._refreshFailed = false; this._lastRefresh = "";
    this._catalog = undefined; this._profile = undefined; this._drafts = []; this._dirty = false;
    this._draft = undefined; this._defaults = undefined; this._validation = undefined;
    this._rules = { schema_version: 1, rules: [], recent: [] }; this._library = [];
    this._libraryEditing = undefined; this._replay = undefined;
    this._testEvent = "";
    this._settings = undefined; this._settingsEdit = undefined; this._settingsDirty = false;
    this._externalRefs = []; this._cameraIds = [];
    if (!this.hass.user.is_admin) return;
    if (this._connection) {
      const connection = this._connection;
      try {
        const unsubscribe = await connection.subscribeEvents(() => {
          if (this._refreshTimer) clearTimeout(this._refreshTimer);
          this._refreshTimer = setTimeout(() => { if (this.isConnected) void this.refresh(); }, 500);
        }, "ha_cem_updated");
        if (this.isConnected && this._sessionKey === key && this._connection === connection) this._unsubscribe = unsubscribe;
        else unsubscribe();
      } catch { /* Manual refresh still works if HA's event connection is unavailable. */ }
    }
    if (this.isConnected && this._sessionKey === key) await this.refresh();
  }
  private async api<T extends { schema_version: 1 }>(path: string, method = "GET", payload?: unknown): Promise<T> {
    if (!this.hass?.user.is_admin) throw new Error("Administrator access required");
    const value = await this.hass.callApi(method, `ha_cem/${path}`, payload);
    if (!value || typeof value !== "object" || (value as Record<string, unknown>).schema_version !== 1) throw new Error("Unsupported API schema");
    return value as T;
  }
  showIngressError() {
    this._error = "The App could not load its Home Assistant session. Open Camera Event Manager again from Settings → Apps.";
  }
  async refresh(manual = false): Promise<void> {
    if (!this.hass?.user.is_admin) return;
    if (manual) this._manualRefresh = true;
    if (this._refreshing) return;
    this._refreshing = true;
    this._refreshFailed = false;
    const requestId = ++this._requestId;
    let failure = this.dataset.ingress
      ? "Camera Event Manager is waiting for Home Assistant. Check the App log or refresh discovery."
      : "Camera Event Manager did not respond. Check its setup in Settings → Devices & services, then refresh discovery.";
    try {
      const status = await this.hass.callApi("GET", "ha_cem/status");
      failure = "The integration returned an unsupported API response. If you just updated it, restart Home Assistant and reopen this panel.";
      if (!isFoundationStatus(status)) throw new Error("Unsupported status schema");
      failure = "Camera discovery data could not be loaded. Refresh discovery to retry.";
      const [catalog, listing, settings, rules, library] = await Promise.all([
        this.api<Catalog>("discovery?limit=200"), this.api<DraftListing>("drafts"), this.api<Settings>("settings"),
        this.api<RuleListing>("rules"), this.api<{ schema_version: 1; items: LibraryItem[] }>("library"),
      ]);
      while (catalog.next_offset !== null) {
        const page = await this.api<Catalog>(`discovery?snapshot_id=${encodeURIComponent(catalog.snapshot_id)}&offset=${catalog.next_offset}&limit=200`);
        if (page.snapshot_id !== catalog.snapshot_id || page.generation !== catalog.generation) throw new Error("Discovery changed");
        catalog.entities.push(...page.entities); catalog.next_offset = page.next_offset;
      }
      if (requestId !== this._requestId || !this.isConnected) return;
      this._catalog = catalog; this._drafts = listing.drafts; this._defaults = listing.defaults;
      this._rules = rules; this._library = library.items;
      if (!this._settingsDirty) { this._settings = settings; this._settingsEdit = structuredClone(settings.values); }
      this._error = ""; this._loading = false;
      if (this._manualRefresh) this._lastRefresh = new Date().toLocaleTimeString("en", { hour12: false });
      await this.openRoute();
    } catch {
      if (requestId === this._requestId && this.isConnected) {
        this._loading = false;
        this._refreshFailed = true;
        this._error = `${failure} Your unsaved edits are retained.`;
      }
    } finally {
      if (requestId === this._requestId) { this._refreshing = false; this._manualRefresh = false; }
    }
  }
  private navigate(event: MouseEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    if ((this._dirty || this._settingsDirty) && !window.confirm("Discard unsaved changes?")) return;
    this._dirty = false; this._settingsDirty = false;
    const target = event.currentTarget as HTMLAnchorElement;
    this.go(target.pathname.slice((this.dataset.ingress || "/ha-cem").length) + target.search);
  }
  private go(path: string, replace = false) {
    if (path === this.route.path.replace(/\/$/, "")) return;
    this._internalRoute = true;
    const state = replace ? history.state : { from: location.pathname + location.search + location.hash };
    history[replace ? "replaceState" : "pushState"](state, "", panelHref(path));
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace } }));
  }
  private goBack() {
    if ((this._dirty || this._settingsDirty) && !window.confirm("Discard unsaved changes?")) return;
    this._dirty = false;
    this._settingsDirty = false;
    // Home Assistant records a predecessor only for navigation inside its UI.
    const from: unknown = history.state?.from;
    if (typeof from === "string" && /^\/(?![\\/])/.test(from)) {
      history.back();
      return;
    }
    history.replaceState(null, "", this.dataset.ingress ? panelHref("") : "/");
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: true } }));
  }
  private async openRoute() {
    if (!this._defaults) return;
    const parts = this.route.path.split("/").filter(Boolean);
    if (parts[0] !== "wizard") return;
    const id = parts[1] ?? "";
    if (id && this._draft?.id !== id && this._openingId !== id) await this.openDraft(id);
    else if (!id && !this._profile) this.newDraft();
  }
  private newDraft(cameraIds: string[] = [], group = "") {
    if (!this._defaults || !this._catalog) return;
    if ((this._dirty || this._settingsDirty) && !window.confirm("Discard unsaved changes?")) return;
    this._settingsDirty = false;
    this._formEpoch++; this._editRevision++;
    this._profile = structuredClone(this._defaults); this._draft = undefined; this._baseline = undefined;
    this._libraryEditing = undefined; this._replay = undefined;
    this._testEvent = "";
    this._validation = undefined; this._step = 1; this._dirty = false; this._message = "";
    this._profile.group = group;
    this._profile.entities = structuredClone(this._externalRefs);
    this._profile.cameras = this._catalog.entities.filter((row) => cameraIds.includes(row.id) && row.domain === "camera").map((row) => ({
      ref: ref(row), capture: ref(row), live: ref(row), power: this._settings?.values.power ?? "unknown", connection: this._settings?.values.connection ?? "unknown", wake_allowed: false, frame_override: 0, request_budget: 0, request_warning_percent: 80, power_status: defaultPowerStatus(),
    }));
    this._profile.primary_camera_id = this._profile.cameras[0]?.ref.id ?? "";
    this.go("/wizard");
  }
  private async openDraft(id: string) {
    this._openingId = id;
    const epoch = ++this._formEpoch;
    try {
      const value = await this.api<DraftResponse>(`drafts/${encodeURIComponent(id)}`);
      if (epoch !== this._formEpoch || !this.isConnected) return;
      this._draft = value.draft; this._profile = structuredClone(value.draft.profile); this._baseline = structuredClone(value.draft.profile);
      this._libraryEditing = undefined; this._replay = undefined;
      this._validation = value.validation; this._step = value.draft.step; this._dirty = false; this._message = "Disabled draft reopened and references revalidated.";
    } catch { this._error = "Draft unavailable. Refresh the list; missing or changed drafts are not overwritten."; }
    finally { if (epoch === this._formEpoch) this._openingId = ""; }
  }
  private async save(asTemplate = false) {
    if (!this._profile || this._busy) return;
    this._busy = true;
    const revision = this._editRevision;
    const epoch = this._formEpoch;
    try {
      const value = await this.api<DraftResponse>("drafts", "POST", {
        ...(!asTemplate && this._draft ? { id: this._draft.id, revision: this._draft.revision } : { revision: 0 }),
        profile: this._profile, step: this._step, is_template: asTemplate || (this._draft?.is_template ?? false),
      });
      if (epoch !== this._formEpoch || !this.isConnected) return;
      this._draft = value.draft; this._baseline = structuredClone(value.draft.profile); this._validation = value.validation;
      if (revision === this._editRevision) { this._profile = structuredClone(value.draft.profile); this._dirty = false; }
      this._message = this._dirty ? "Saved the submitted revision. Your later edits are still unsaved." : `Saved ${value.draft.is_template ? "template" : "disabled draft"}, revision ${value.draft.revision}. Nothing activated.`;
      this._error = ""; this.go(`/wizard/${value.draft.id}`, true); await this.refresh();
    } catch {
      this._error = "Save failed. The draft may have changed in another session or contain invalid fields. Your edits are retained; reopen a saved revision before retrying a conflict.";
    } finally { this._busy = false; }
  }
  private async validate() {
    if (!this._profile) return;
    const profile = this._profile;
    try {
      const result = await this.api<Validation>("validate", "POST", { profile, id: this._draft?.id ?? "" });
      if (profile === this._profile) this._validation = result;
    } catch { this._error = "Validation failed. Check field values and refresh discovery; nothing was activated."; }
  }
  private async simulate(input: ReplayInput) {
    if (!this._profile || this._replayBusy) return;
    const profile = this._profile;
    const epoch = this._formEpoch;
    this._replayBusy = true; this._replay = undefined;
    try {
      const result = await this.api<ReplayResult>("simulate", "POST", { ...input, profile });
      if (epoch === this._formEpoch && profile === this._profile) {
        this._replay = result; this._error = "";
      }
    } catch {
      if (epoch === this._formEpoch) this._error = "Dry run failed. Check references, trigger settings, sample order and the time range.";
    } finally { this._replayBusy = false; }
  }
  private async changeRule(operation: "apply" | "mode" | "restore" | "delete", mode: RuleMode, row?: RuleSummary) {
    if (this._busy || (operation === "apply" && (!this._draft || this._dirty))) return;
    const id = row?.id ?? this._draft?.id;
    if (!id) return;
    const question = {
      apply: "Commit the saved draft as a new evaluation rule revision?",
      mode: mode === "evaluate" ? "Enable passive evaluation of this committed revision?"
        : mode === "operate" ? "Enable camera capture and notification delivery for this committed rule?"
          : `Set this rule to ${mode}?`,
      restore: "Restore the previous revision as disabled?",
      delete: "Delete this evaluation rule? The editable draft will remain.",
    }[operation];
    if (!window.confirm(question)) return;
    this._busy = true;
    try {
      await this.api("rules", "POST", {
        id, revision: row?.revision ?? 0, draft_revision: this._draft?.revision ?? 0,
        operation, mode, confirmed: true,
      });
      this._error = ""; this._message = "Evaluation rule updated.";
      await this.refresh();
    } catch {
      this._error = "Rule update failed. Check validation or refresh a changed revision. The previous rule is preserved.";
    } finally { this._busy = false; }
  }
  private async eventTest(kind: "snapshot" | "push" | "email", target = "") {
    if (!this._profile || this._busy) return;
    if (!window.confirm(kind === "snapshot" ? "Capture a test snapshot from the primary camera?"
      : `Submit a labeled test ${kind} notification to the selected destination?`)) return;
    this._busy = true;
    try {
      const response = await this.api<{ schema_version: 1; event_id: string; attempts?: { outcome: string }[] }>(
        "event_test", "POST", { kind, target, profile: this._profile, confirmed: true, ...(kind !== "snapshot" && this._testEvent ? { event_id: this._testEvent } : {}) },
      );
      if (kind === "snapshot") this._testEvent = response.event_id;
      const outcome = response.attempts?.at(-1)?.outcome.replaceAll("_", " ");
      this._message = kind === "snapshot" ? "Test capture queued. Open the test event for its result."
        : `Test ${kind}: ${outcome ?? "no attempt"}.`;
      this._error = "";
    } catch { this._error = "Test could not run. Check camera power, adapter, destination readiness and the saved test event."; }
    finally { this._busy = false; }
  }
  private openPauses(scope: string, id: string) {
    this._pauseTarget = { scope, id };
    this.go("/pauses");
  }
  private openLibraryItem(item?: LibraryItem, kind: LibraryItem["kind"] = "camera") {
    const epoch = this._formEpoch;
    this.newDraft();
    if (epoch === this._formEpoch || !this._profile) return;
    this._libraryEditing = item;
    const selected = item?.kind ?? kind;
    this._step = selected === "camera" ? 2 : 8;
    if (item?.kind === "camera") {
      this._profile.cameras = [structuredClone(item.value)];
      this._profile.primary_camera_id = item.value.ref.id;
    } else if (item?.kind === "recipient") this._profile.notifications = structuredClone(item.value);
  }
  private async saveLibrary(item: LibraryValue) {
    if (this._busy) return;
    const editing = this._libraryEditing;
    const epoch = this._formEpoch;
    this._busy = true;
    try {
      const result = await this.api<{ schema_version: 1; item: LibraryItem }>("library", "POST",
        { ...item, ...(editing ? { id: editing.id, revision: editing.revision } : {}) });
      if (epoch !== this._formEpoch) return;
      if (editing) { this._libraryEditing = result.item; this._dirty = false; }
      this._message = `Reusable ${item.kind} configuration saved.`; this._error = "";
      await this.refresh();
    } catch { this._error = "Configuration could not be saved. Check the fields and reload if another session updated it."; }
    finally { this._busy = false; }
  }
  private async deleteLibrary(item: LibraryItem) {
    if (!window.confirm(`Delete reusable configuration “${item.name}”?`)) return;
    try { await this.api("library", "DELETE", { id: item.id, revision: item.revision }); await this.refresh(); }
    catch { this._error = "Configuration could not be deleted. Refresh before retrying."; }
  }
  private rulesView() {
    return html`<h2>Rules</h2><p>Passive evaluation shows matches. Capture and delivery require separate confirmation.</p>
      <button class="primary" @click=${() => this.newDraft()}>${icon("playlist-plus")}Create Monitoring Profile</button>
      ${this._rules.rules.length ? this._rules.rules.map((row) => {
        const draft = this._drafts.find((draft) => draft.id === row.id);
        return html`<article class="card"><h3>${row.name}</h3>
          <p>Rule revision ${row.revision} · ${row.status.replaceAll("_", " ")} · from draft revision ${row.draft_revision}</p>
          ${draft && draft.revision !== row.draft_revision ? html`<p>Draft revision ${draft.revision} is staged.</p>` : ""}
          <div class="buttons"><a class="action" href=${panelHref(`/wizard/${row.id}`)} @click=${this.navigate}>${icon("pencil")}Edit staged draft</a>
          ${row.mode !== "evaluate" ? html`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "evaluate", row)}>${icon("play")}Enable evaluation</button>` : ""}
          ${row.mode !== "operate" ? html`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "operate", row)}>${icon("camera-plus")}Enable capture and delivery</button>` : ""}
          ${row.mode !== "disabled" ? html`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "disabled", row)}>${icon("stop")}Disable evaluation</button>` : ""}
          ${row.mode !== "maintenance" ? html`<button ?disabled=${this._busy} @click=${() => void this.changeRule("mode", "maintenance", row)}>${icon("wrench")}Enter maintenance</button>` : ""}
          <button @click=${() => this.openPauses("profile", row.id)}>${icon("pause")}Pause notifications</button>
          <a class="action" href=${panelHref(`/events/${row.id}`)}>${icon("archive-outline")}Open archive</a>
          <button ?disabled=${!row.can_restore || this._busy} @click=${() => void this.changeRule("restore", "disabled", row)}>${icon("restore")}Restore previous revision</button>
          <button ?disabled=${this._busy} @click=${() => void this.changeRule("delete", "disabled", row)}>${icon("delete-outline")}Delete rule</button></div>
        </article>`;
      }) : html`<p>No committed evaluation rules. Commit a saved draft in Wizard step 12.</p>`}
      <section><h3>Recent evaluation matches</h3><p>This list resets when Home Assistant reloads the integration.</p>
      ${this._rules.recent.length ? this._rules.recent.map((match) => html`<article><p>${this._rules.rules.find((row) => row.id === match.rule_id)?.name ?? "Rule"} · ${match.timestamp} · ${match.camera_ids?.length} camera(s)</p>
        <p>${match.sources?.map((row) => row.label).join(", ")}</p></article>`) : html`<p>No matches in this session.</p>`}</section>`;
  }
  private libraryView() {
    return html`<h2>Reusable Configurations</h2>
      <p>Reuse named camera settings and recipient plans in the Wizard. Imported values become part of the draft revision.</p>
      <div class="buttons"><button @click=${() => this.openLibraryItem(undefined, "camera")}>${icon("camera-plus")}New camera configuration</button><button @click=${() => this.openLibraryItem(undefined, "recipient")}>${icon("account-plus-outline")}New recipient configuration</button></div>
      ${this._library.length ? this._library.map((item) => html`<article class="card"><h3>${item.name}</h3><p>${item.kind} · revision ${item.revision}</p>
      <div class="buttons"><button @click=${() => this.openLibraryItem(item)}>${icon("pencil")}Edit configuration</button><button @click=${() => void this.deleteLibrary(item)}>${icon("delete-outline")}Delete configuration</button></div></article>`) : html`<p>No reusable configurations.</p>`}`;
  }
  private locationsView() {
    const sites = new Map<string, DraftSummary[]>();
    for (const draft of this._drafts) {
      if (!draft.site || draft.is_template) continue;
      const drafts = sites.get(draft.site) ?? [];
      drafts.push(draft);
      sites.set(draft.site, drafts);
    }
    return html`<h2>Locations</h2>${sites.size ? [...sites].sort(([a], [b]) => a.localeCompare(b)).map(([site, drafts]) => html`
      <section><h3>${site}</h3><div class="buttons">
        <a href=${panelHref(`/health?site=${encodeURIComponent(site)}`)}>Open site health</a>
        <a href=${panelHref(`/events?site=${encodeURIComponent(site)}`)}>Open site archive</a>
      </div><ul>${drafts.map((row) => html`<li><a href=${panelHref(`/wizard/${row.id}`)} @click=${this.navigate}>${row.name || "Untitled profile"}</a></li>`)}</ul></section>`)
      : html`<p>Assign a site to a monitoring profile in Wizard step 1.</p>`}`;
  }
  private async clone(row: DraftSummary, template = false) {
    try {
      const source = await this.api<DraftResponse>(`drafts/${row.id}`);
      const value = await this.api<DraftResponse>("drafts", "POST", { profile: { ...source.draft.profile, name: `${source.draft.profile.name} (copy)`.slice(0, 120), enabled: false }, step: 1, revision: 0, is_template: template });
      this._dirty = false; this._profile = undefined; this.go(`/wizard/${value.draft.id}`); await this.refresh();
    } catch { this._error = "Copy could not be saved. Refresh the source draft and retry."; }
  }
  private async removeDraft(row: DraftSummary) {
    if (!window.confirm(`Delete the disabled ${row.is_template ? "template" : "draft"} “${row.name || "Untitled"}”? No media or device is affected.`)) return;
    try { await this.api(`drafts/${row.id}`, "DELETE", { revision: row.revision }); await this.refresh(); }
    catch { this._error = "Deletion failed or the revision changed. Refresh before retrying."; }
  }
  private listDrafts(kind: "all" | "templates" = "all", group?: string) {
    const rows = this._drafts.filter((row) => (kind !== "templates" || row.is_template) && (group === undefined || row.group === group));
    return html`${rows.length ? rows.map((row) => html`<article class="card"><h3>${row.name || "Untitled draft"}</h3>
      <p>${row.is_template ? "Template" : "Disabled draft"} • ${row.camera_count} camera(s) • step ${row.step}/12 • revision ${row.revision}${row.group ? ` • group ${row.group}` : ""}</p>
      <div class="buttons"><a class="action" href=${panelHref(`/wizard/${row.id}`)} @click=${this.navigate}>${icon("folder-open-outline")}Open ${row.is_template ? "template" : "draft"}</a>
      <button @click=${() => void this.clone(row)}>${icon("content-copy")}Clone / use template</button><button @click=${() => void this.clone(row, true)}>${icon("content-duplicate")}Copy as template</button><button ?disabled=${this._rules.rules.some((rule) => rule.id === row.id)} @click=${() => void this.removeDraft(row)}>${icon("delete-outline")}Delete disabled draft</button></div></article>`) : html`<p>No saved ${kind === "templates" ? "templates" : "drafts"} yet.</p>`}`;
  }
  private entityCard(row: EntityRow, preview = false) {
    const device = this._catalog!.devices.find((device) => device.id === row.device_id);
    const area = this._catalog!.areas.find((area) => area.id === row.area_id);
    return html`<article class="card"><h3>${row.name}</h3><p>${row.entity_id} • ${row.state ?? "No state"} ${row.flags.map((flag) => html`<span class="badge">${flag}</span>`)}</p>
      <p>${device ? `${device.name} • ${device.manufacturer} ${device.model}` : "No registered device"} • ${row.integration} • ${area?.name ?? "No area"}</p>
      <p class="muted">Registry identity: ${row.id.startsWith("registry:") ? "Stable" : "State-only fallback; renames cannot be tracked"}. Metadata only; device/capture capabilities unverified.</p>
      ${preview ? html`<ha-cem-camera-preview .entity=${row} .api=${this.viewApi}></ha-cem-camera-preview>` : ""}
      ${row.domain === "camera" ? html`<div class="buttons"><button class="primary" @click=${() => this.newDraft([row.id])}>${icon("playlist-plus")}Create profile for ${row.name}</button><button @click=${() => { this._cameraIds = [row.id]; this.go("/related"); }}>${icon("link-variant")}Show related entities</button><button @click=${() => this.openPauses("camera", row.id)}>${icon("pause")}Pause notifications</button></div>` : ""}
      <details><summary>Metadata and registered actions</summary><p>${row.category || "No category"} • supported features ${row.supported_features}</p><pre>${JSON.stringify(row.attributes, null, 2)}</pre><p>${row.actions.join(", ") || "No registered domain actions"}. Not executable from this view.</p></details></article>`;
  }
  private camerasView() {
    const rows = this._catalog!.entities.filter((row) => row.domain === "camera" && `${row.name} ${row.entity_id} ${row.integration}`.toLowerCase().includes(this._query.toLowerCase()));
    return html`<h2>Cameras</h2><p>Separate streams and NVR channels appear as separate camera entities. Preview still requests one image on demand from a local, mains-powered camera.</p>${this.search()}
      ${rows.length ? repeat(rows.slice(0, this._limit), (row) => row.id, (row) => this.entityCard(row, true)) : html`<p>No matching cameras discovered. Configure camera providers through Home Assistant; this integration does not scan the network.</p>`}
      ${rows.length > this._limit ? html`<button @click=${() => this._limit += 50}>${icon("chevron-down")}Show more cameras (${rows.length} total matches)</button>` : ""}`;
  }
  private search() { return html`<label class="field">Search metadata<input type="search" .value=${this._query} @input=${(event: Event) => { this._query = (event.target as HTMLInputElement).value; this._limit = 50; }}></label>`; }
  private relatedView() {
    const catalog = this._catalog!;
    const selected = catalog.entities.filter((row) => this._cameraIds.includes(row.id));
    const related = relationships(catalog, this._cameraIds);
    return html`<h2>Related Entities</h2><p>Choose cameras to inspect every same-device domain and separately labeled suggestions. Checked sensor references are used only if you create and save a draft.</p>
      <ha-cem-entity-picker title="Cameras to inspect" .rows=${catalog.entities.filter((row) => row.domain === "camera")} .selected=${selected.map(ref)} @entity-toggle=${(event: CustomEvent<EntityRow>) => { const id = event.detail.id; this._cameraIds = this._cameraIds.includes(id) ? this._cameraIds.filter((value) => value !== id) : [...this._cameraIds, id]; }}></ha-cem-entity-picker>
      <section><h3>All same-device entities (${related.same.length})</h3>${related.same.map((row) => this.entityCard(row))}${!related.same.length ? html`<p>No same-device association for the selected references.</p>` : ""}</section>
      <section><h3>Related-device suggestions (${related.suggestions.length})</h3>${related.suggestions.map(({ entity, provenance }) => html`<div class="entity"><strong>${entity.name}</strong> — ${entity.entity_id}<p>${provenance.join("; ")} — suggestion, not same-device</p></div>`)}</section>
      <button class="primary" @click=${() => this.newDraft(this._cameraIds)}>${icon("playlist-plus")}Create profile from inspected cameras</button>`;
  }
  private recipientsView() {
    const catalog = this._catalog!;
    return html`<h2>Notification Recipients</h2><p>Registered Mobile App devices and usable action/entity destinations are separate. No phone platform, delivery or JPEG attachment support is inferred.</p>
      <section><h3>Mobile App device registrations</h3>${catalog.mobile_devices.map((row) => html`<p>${row.name} — ${row.manufacturer} ${row.model} • mapping to an action requires confirmation in the Wizard</p>`)}${!catalog.mobile_devices.length ? html`<p>No registered Mobile App devices.</p>` : ""}</section>
      <section><h3>Discovered destinations</h3>${catalog.recipients.map((row) => html`<div class="entity"><strong>${row.name}</strong><p>${row.kind} • ${row.usable ? "Registered destination" : "Unavailable"} • platform unknown • delivery/attachments unverified</p></div>`)}${!catalog.recipients.length ? html`<p>No notify destinations registered. Existing generic notify and SMTP destinations appear when available.</p>` : ""}</section>
      <button class="primary" @click=${() => this.newDraft()}>${icon("playlist-plus")}Create Monitoring Profile</button><p>Test notifications in the Wizard. <a href="/config/integrations">Manage notification integrations in Home Assistant</a></p>`;
  }
  private settingsView() {
    if (!this._settingsEdit) return html`<p>Loading defaults…</p>`;
    const set = (key: string, value: unknown) => { this._settingsEdit = { ...this._settingsEdit!, [key]: value }; this._settingsDirty = true; };
    return html`<h2>Settings</h2><p>Defaults apply only to new drafts. Existing drafts retain their explicit saved values. These settings do not enable monitoring.</p><section><div class="grid">
      ${([ ["pause_hours", "Default pause hours", 1, 24], ["retention_days", "New draft retention days", 1, 3650], ["offline_seconds", "Default offline threshold seconds", 30, 86400] ] as const).map(([key, label, min, max]) => html`<label class="field">${label}<input type="number" min=${min} max=${max} .value=${String(this._settingsEdit![key])} @change=${(event: Event) => { const input = event.target as HTMLInputElement; if (input.reportValidity()) set(key, Number(input.value)); }}></label>`)}
      ${([ ["power", ["unknown", "mains", "battery", "solar"]], ["connection", ["unknown", "local_direct", "local_hub", "cloud", "hybrid"]], ["mode", ["quick", "advanced"]] ] as const).map(([key, options]) => html`<label class="field">Default ${key}<select .value=${this._settingsEdit![key]} @change=${(event: Event) => set(key, (event.target as HTMLSelectElement).value)}>${options.map((value) => html`<option value=${value} .selected=${this._settingsEdit![key] === value}>${value.replaceAll("_", " ")}</option>`)}</select></label>`)}
      </div><button class="primary" @click=${() => void this.saveSettings()}>${icon("content-save-outline")}Save global defaults</button><p><a href=${panelHref("/storage")} @click=${this.navigate}>Manage archive retention and quota</a></p></section>`;
  }
  private async saveSettings() {
    if (!this._settings || !this._settingsEdit) return;
    const submitted = this._settingsEdit;
    try {
      this._settings = await this.api<Settings>("settings", "POST", { revision: this._settings.revision, values: submitted });
      if (this._settingsEdit === submitted) this._settingsDirty = false;
      this._message = this._settingsDirty ? "Submitted defaults saved; later edits remain unsaved." : "Global defaults saved for new disabled drafts.";
      this._error = ""; await this.refresh();
    } catch { this._error = "Settings could not be saved. Values may be invalid or another session changed the revision. Your edits remain here."; }
  }
  private body() {
    const view = this.route.path.split("/").filter(Boolean)[0] ?? "";
    if (!this._catalog) return html`<p role="status">${this._loading ? "Loading discovery…" : "Discovery is not available. Refresh to retry."}</p>`;
    switch (view) {
      case "cameras": return this.camerasView();
      case "related": return this.relatedView();
      case "sensors": return html`<h2>Sensors & external entities</h2><p>All domains are available, including arbitrary external helpers and controls. Selection only stages references for your next profile.</p>
        <ha-cem-entity-picker title="External entities" .rows=${this._catalog.entities} .selected=${this._externalRefs} @entity-toggle=${(event: CustomEvent<EntityRow>) => { const row = event.detail; this._externalRefs = this._externalRefs.some((item) => item.id === row.id) ? this._externalRefs.filter((item) => item.id !== row.id) : [...this._externalRefs, ref(row)]; }}></ha-cem-entity-picker>
        <button class="primary" @click=${() => this.newDraft()}>${icon("playlist-plus")}Create profile with selected references</button>`;
      case "recipients": return this.recipientsView();
      case "rules": return this.rulesView();
      case "event":
      case "events": {
        const key = this.route.path.split("/").filter(Boolean)[1] ?? "";
        return html`<ha-cem-event-view .api=${this.viewApi} .eventId=${view === "event" ? key : ""} .ruleId=${view === "events" ? key : ""} .generation=${this._catalog.generation}></ha-cem-event-view>`;
      }
      case "library": return this.libraryView();
      case "locations": return this.locationsView();
      case "health": return html`<ha-cem-health-view .api=${this.viewApi} .recipients=${this._catalog.recipients} .generation=${this._catalog.generation}></ha-cem-health-view>`;
      case "storage": return html`<ha-cem-storage-view .api=${this.viewApi} .discoveredCameras=${this._catalog.entities.filter((row) => row.domain === "camera")}></ha-cem-storage-view>`;
      case "settings": return this.settingsView();
      case "drafts": return html`<h2>Saved disabled drafts</h2>${this.listDrafts()}`;
      case "templates": return html`<h2>Reusable templates</h2><p>Templates store references and configuration only. Use a copy to create a disabled profile draft.</p>${this.listDrafts("templates")}`;
      case "groups": return html`<h2>Groups</h2><p>Named groups come from saved drafts, without combining NVR channels automatically.</p>${[...new Set(this._drafts.map((row) => row.group))].map((group) => html`<section><h3>${group || "Ungrouped"}</h3><button @click=${() => this.newDraft([], group)}>${icon("playlist-plus")}Create profile in group</button>${this.listDrafts("all", group)}</section>`)}${!this._drafts.length ? html`<p>No saved groups. Set a group name in the Wizard.</p>` : ""}`;
      case "pauses": return html`<ha-cem-pause-view .api=${this.viewApi} .catalog=${this._catalog} .target=${this._pauseTarget} .generation=${this._catalog.generation} .hours=${this._settings?.values.pause_hours ?? 4}></ha-cem-pause-view>`;
      case "wizard": return this._profile ? html`<ha-cem-wizard .profile=${this._profile} .catalog=${this._catalog} .step=${this._step} .validation=${this._validation} .baseline=${this._baseline} .busy=${this._busy} .isTemplate=${this._draft?.is_template ?? false} .cameraDefaults=${this._settings?.values}
        .library=${this._library} .libraryEditing=${this._libraryEditing} .replay=${this._replay} .replayBusy=${this._replayBusy} .canApply=${Boolean(this._draft && !this._draft.is_template && !this._dirty)} .api=${this.viewApi}
        .testEvent=${this._testEvent} @test-event=${(event: CustomEvent<{ kind: "snapshot" | "push" | "email"; target?: string }>) => void this.eventTest(event.detail.kind, event.detail.target)}
        @profile-change=${(event: CustomEvent<Profile>) => { this._profile = event.detail; this._editRevision++; this._dirty = true; this._validation = undefined; this._replay = undefined; }}
        @step-change=${(event: CustomEvent<number>) => { this._step = event.detail; if (this._step >= 11) void this.validate(); }}
        @simulate-rule=${(event: CustomEvent<ReplayInput>) => void this.simulate(event.detail)}
        @clear-replay=${() => { this._replay = undefined; }}
        @save-resource=${(event: CustomEvent<LibraryValue>) => void this.saveLibrary(event.detail)}
        @commit-rule=${() => { const current = this._rules.rules.find((row) => row.id === this._draft?.id); void this.changeRule("apply", current?.mode ?? "disabled", current); }}
        @save-draft=${(event: CustomEvent<{ asTemplate: boolean }>) => void this.save(event.detail.asTemplate)}
        @validate-draft=${() => void this.validate()}
        @cancel-wizard=${() => { if (!this._dirty || window.confirm("Discard unsaved changes?")) { this._dirty = false; this._profile = undefined; this.go("/drafts"); } }}></ha-cem-wizard>` : html`<p role="status">Loading draft…</p>`;
      case "": return html`<h2>Overview</h2><div class="grid">${[[this._catalog.entities.filter((row) => row.domain === "camera").length, "Cameras", "/cameras"], [this._catalog.entities.length, "Entities", "/sensors"], [this._catalog.recipients.length, "Destinations", "/recipients"], [this._drafts.length, "Disabled drafts / templates", "/drafts"]].map(([count, label, path]) => html`<article class="card"><div class="stat">${count}</div><a href=${panelHref(`${path}`)} @click=${this.navigate}>${label}</a></article>`)}</div>
        <section><h3>Discovery and evaluation rules</h3><p>Use the Wizard to create a draft, check its signals and commit a revision for passive evaluation.</p><button class="primary" @click=${() => this.newDraft()}>${icon("playlist-plus")}Create Monitoring Profile</button></section>${this.listDrafts()}`;
      default: return html`<h2>Page not available</h2><a href=${panelHref("")} @click=${this.navigate}>Back to Overview</a>`;
    }
  }
  protected render() {
    if (!this.hass) return html`<main role=${this._error ? "alert" : "status"}>${this._error || "Waiting for Home Assistant…"}</main>`;
    if (!this.hass.user.is_admin) return html`<main role="alert">Administrator access required.</main>`;
    const current = this.route.path.split("/").filter(Boolean)[0] ?? "";
    return html`<header>
      <button type="button" aria-label="Back to previous page" title="Back" @click=${this.goBack}>${icon("arrow-left")}</button>
      ${this.narrow ? html`<button type="button" aria-label="Open sidebar" @click=${() => this.dataset.ingress ? sendToHomeAssistant("home-assistant/toggle-menu") : this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }))}>${icon("menu")}</button>` : ""}
      <h1>Camera Event Manager</h1>
    </header>
      <main><p class="muted">Administrator access · Passive rule evaluation · Capture and delivery require explicit enablement</p>
        <div class="row"><button ?disabled=${this._manualRefresh} @click=${() => void this.refresh(true)}>${icon("refresh")}Refresh discovery</button><button class="primary" @click=${() => this.newDraft()}>${icon("playlist-plus")}Create Monitoring Profile</button><span role="status">${this._manualRefresh ? "Refreshing discovery…" : this._refreshFailed ? "Discovery refresh failed" : this._catalog ? "Discovery ready" : "Loading discovery…"}${this._lastRefresh && !this._manualRefresh && !this._refreshFailed ? ` • Refreshed at ${this._lastRefresh}` : ""}${this._dirty ? " • Unsaved draft changes" : ""}</span></div>
        ${this._error ? html`<p class="notice error" role="alert">${this._error}</p>` : ""}${this._message ? html`<p class="notice" role="status">${this._message}</p>` : ""}
        <nav aria-label="Camera Event Manager views">${NAVIGATION.map(([path, label, symbol]) => html`<a href=${panelHref(`${path ? `/${path}` : ""}`)} aria-current=${current === path ? "page" : "false"} @click=${this.navigate}>${icon(symbol)}${label}</a>`)}</nav>
        ${this.body()}
      </main>`;
  }
}
if (!customElements.get("ha-cem-panel")) customElements.define("ha-cem-panel", HaCemPanel);
