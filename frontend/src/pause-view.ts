import { html, LitElement, type PropertyValues } from "lit";
import { icon } from "./icons";
import { commonStyles } from "./styles";
import type { Catalog } from "./domain";
import type { PanelApi } from "./event-view";

type Option = { scope: string; id: string; label: string };
type Pause = { id: string; revision: number; scope: string; scope_id: string; channel: string; expires_at: string | null; reason: string };
type Result = { schema_version: 1; now: string; options: Option[]; pauses: Pause[] };
const presets = [15, 30, 60, 120, 240, 480, 720, 1440];

export class PauseView extends LitElement {
  static properties = {
    api: { attribute: false }, catalog: { attribute: false }, target: { attribute: false },
    hours: { type: Number }, generation: { type: Number }, _rows: { state: true }, _time: { state: true },
    _selected: { state: true }, _channel: { state: true }, _minutes: { state: true },
    _error: { state: true }, _busy: { state: true },
  };
  static styles = commonStyles;
  declare api: PanelApi;
  declare catalog: Catalog;
  declare target?: { scope: string; id: string };
  generation = 0;
  hours = 4;
  private _rows?: Result;
  private _time = Date.now();
  private _selected = "global:";
  private _channel = "both";
  private _minutes = 240;
  private _error = "";
  private _busy = false;
  private timer?: ReturnType<typeof setInterval>;
  private clockOffset = 0;
  private request = 0;
  private expiredRefresh = false;

  connectedCallback() {
    super.connectedCallback();
    this.timer = setInterval(() => {
      this._time = Date.now() + this.clockOffset;
      if (!this.expiredRefresh && this._rows?.pauses.some((row) => row.expires_at && Date.parse(row.expires_at) <= this._time)) {
        this.expiredRefresh = true;
        void this.load();
      }
    }, 1000);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    clearInterval(this.timer);
  }

  protected updated(changed: PropertyValues) {
    if (changed.has("hours")) this._minutes = this.hours * 60;
    if (changed.has("target")) this._selected = this.target ? `${this.target.scope}:${this.target.id}` : "global:";
    if (changed.has("generation") || !this._rows && changed.has("api")) void this.load();
  }

  private async load() {
    const current = ++this.request;
    try {
      const data = await this.api<Result>("pauses");
      if (current !== this.request || !this.isConnected) return;
      this._rows = data; this.clockOffset = Date.parse(data.now) - Date.now();
      this._time = Date.now() + this.clockOffset;
      this._error = "";
      if (!data.options.some((option) => `${option.scope}:${option.id}` === this._selected)) this._selected = "global:";
    } catch {
      if (current === this.request) this._error = "Pause state could not load. Refresh to retry.";
    } finally { this.expiredRefresh = false; }
  }

  private async change(operation: "pause" | "disable" | "extend" | "resume", row?: Pause) {
    const selected = this._rows?.options.find((option) => `${option.scope}:${option.id}` === this._selected);
    if (!selected || this._busy) return;
    if (operation !== "resume" && (!Number.isInteger(this._minutes) || this._minutes < 1 || this._minutes > 10080)) {
      this._error = "Duration must be between 1 and 10,080 minutes."; return;
    }
    const label = row ? this.label(row.scope, row.scope_id) : selected.label;
    const channel = row?.channel ?? this._channel;
    const description = channel === "capture" ? "event capture" : channel === "both" ? "push and email" : channel;
    if (!window.confirm(`${operation === "disable" ? "Disable indefinitely" : operation === "extend" ? "Change expiry from now" : operation === "resume" ? "Resume this pause" : "Pause"}: ${label} · ${description}?`)) return;
    this._busy = true;
    try {
      const id = row?.id ?? crypto.randomUUID().replaceAll("-", "");
      await this.api("pauses", "POST", {
        operation, id, revision: row?.revision ?? 0, scope: selected.scope, scope_id: selected.id,
        channel, minutes: this._minutes, confirmed: true,
      });
      await this.load();
    } catch {
      this._error = "Pause change failed. The scope or revision may have changed.";
    } finally { this._busy = false; }
  }

  private label(scope: string, id: string) {
    return this._rows?.options.find((option) => option.scope === scope && option.id === id)?.label ?? id;
  }

  private remaining(row: Pause) {
    if (!row.expires_at) return "Disabled indefinitely";
    const seconds = Math.max(0, Math.ceil((Date.parse(row.expires_at) - this._time) / 1000));
    const clock = [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
    return seconds ? `Paused · ${clock} remaining · resumes ${new Date(row.expires_at).toLocaleString("en")}` : "Expired";
  }

  protected render() {
    const option = this._rows?.options.find((row) => `${row.scope}:${row.id}` === this._selected);
    const entity = this.catalog?.entities.find((row) => row.id === option?.id);
    const related = entity?.device_id ? this.catalog.entities.filter((row) => row.device_id === entity.device_id) : [];
    const motion = related.find((row) => row.attributes.device_class === "motion");
    const battery = related.find((row) => row.attributes.device_class === "battery");
    return html`<h2>Security Pause Timers</h2>
      <p>Notification pauses keep detection, capture and event storage running. Each applicable pause is enforced independently.</p>
      ${this._error ? html`<p class="notice error" role="alert">${this._error}</p>` : ""}
      ${this._rows ? html`<section><div class="grid">
        <label class="field">Pause scope<select @change=${(e: Event) => { this._selected = (e.target as HTMLSelectElement).value; }}>
          ${this._rows.options.map((row) => html`<option value=${`${row.scope}:${row.id}`} .selected=${this._selected === `${row.scope}:${row.id}`}>${row.scope} · ${row.label}</option>`)}</select></label>
        <label class="field">Channels<select @change=${(e: Event) => { this._channel = (e.target as HTMLSelectElement).value; }}>
          ${[["both", "Push and email"], ["push", "Push only"], ["email", "Email only"], ["health", "Technical health alerts"], ["capture", "Advanced: pause event capture"]].map(([value, name]) => html`<option value=${value} .selected=${this._channel === value}>${name}</option>`)}</select></label>
        <label class="field">Duration preset<select @change=${(e: Event) => { if ((e.target as HTMLSelectElement).value) this._minutes = Number((e.target as HTMLSelectElement).value); }}>
          <option value="" .selected=${!presets.includes(this._minutes)}>Custom duration</option>
          ${presets.map((value) => html`<option value=${value} .selected=${this._minutes === value}>${value < 60 ? `${value} minutes` : `${value / 60} hours`}</option>`)}</select></label>
        <label class="field">Duration (minutes)<input type="number" min="1" max="10080" .value=${String(this._minutes)} @change=${(e: Event) => { this._minutes = Number((e.target as HTMLInputElement).value); }}></label>
        </div>${entity ? html`<p>State: ${entity.state ?? "Unavailable"} · Motion: ${motion?.state ?? "Not provided"} · Battery: ${battery?.state ?? "Not provided"}</p>` : ""}
        <div class="buttons"><button ?disabled=${this._busy} @click=${() => void this.change("pause")}>${icon("pause")}Pause</button>
          <button ?disabled=${this._busy} @click=${() => void this.change("disable")}>${icon("pause-octagon-outline")}Disable indefinitely</button></div>
      </section>
      <h3>Active pauses</h3>${this._rows.pauses.length ? this._rows.pauses.map((row) => html`<article class="card">
        <h4>${row.scope} · ${this.label(row.scope, row.scope_id)}</h4><p>${row.channel} · ${this.remaining(row)}</p>
        <div class="buttons"><button ?disabled=${this._busy || !row.expires_at} @click=${() => void this.change("extend", row)}>${icon("timer-edit-outline")}Change duration from now</button>
        <button ?disabled=${this._busy} @click=${() => void this.change("resume", row)}>${icon("play")}Resume now</button></div>
      </article>`) : html`<p>Notifications ON · No active pause</p>`}` : html`<p role="status">Loading pauses…</p>`}`;
  }
}

if (!customElements.get("ha-cem-pause-view")) customElements.define("ha-cem-pause-view", PauseView);
