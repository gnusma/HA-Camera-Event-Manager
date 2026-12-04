import { panelHref } from "./ingress";
import { html, LitElement, type PropertyValues } from "lit";
import { icon } from "./icons";
import { commonStyles } from "./styles";
import type { PanelApi } from "./event-view";
import type { Recipient } from "./domain";

type Reading = { value: number | boolean; unit: string | null; reported_at: string; stale: boolean };
type HealthRow = {
  key: string; name: string; kind: string; profile: string; site: string; entity_id: string;
  status: string; reported_at: string | null; last_good: string | null; offline_since: number | null;
  reason: string;
  requests?: number; limit?: number; power?: string; connection?: string;
  request_warning_percent?: number;
  muted: boolean; quiet: boolean; incident: number | null;
  sleep?: Reading; battery?: Reading & { level: string }; charging?: Reading; solar?: Reading;
  battery_samples?: number; battery_change_per_day?: number;
  battery_gain_per_day?: number; battery_history?: { at: number; percent: number }[];
};
type HealthStatus = {
  schema_version: 1; rows: HealthRow[]; sites: string[]; limited: boolean;
  incidents: { id: number; track: string; opened_at: string; recovered_at: string | null }[];
  targets: { id: string; name: string; recipients: string[] }[];
};
const local = (value: string | null) => value ? new Date(value).toLocaleString("en") : "No report";

class HealthView extends LitElement {
  static properties = {
    api: { attribute: false }, recipients: { attribute: false }, generation: { type: Number },
    _data: { state: true }, _site: { state: true }, _error: { state: true },
    _message: { state: true }, _busy: { state: true },
  };
  static styles = commonStyles;
  declare api: PanelApi;
  recipients: Recipient[] = [];
  generation = 0;
  private _data?: HealthStatus;
  private _site = new URLSearchParams(location.search).get("site") ?? "";
  private _error = "";
  private _message = "";
  private _busy = false;
  private timer?: ReturnType<typeof setInterval>;
  private loadSequence = 0;

  connectedCallback() {
    super.connectedCallback();
    this.timer = setInterval(() => void this.load(), 30_000);
  }

  disconnectedCallback() {
    clearInterval(this.timer);
    super.disconnectedCallback();
  }

  protected updated(changed: PropertyValues) {
    if (changed.has("api") || changed.has("_site") || changed.has("generation")) void this.load();
  }

  private async load() {
    const site = this._site;
    const sequence = ++this.loadSequence;
    try {
      const state = await this.api<HealthStatus>(`health?site=${encodeURIComponent(site)}`);
      if (!this.isConnected || sequence !== this.loadSequence) return;
      this._data = state;
      this._error = "";
    } catch {
      if (this.isConnected && sequence === this.loadSequence) this._error = "Health status could not load.";
    }
  }

  private async test(event: SubmitEvent, ruleId: string) {
    event.preventDefault();
    if (this._busy || !window.confirm("Send a technical health test to the selected destination?")) return;
    const recipient = new FormData(event.currentTarget as HTMLFormElement).get("recipient");
    this._busy = true;
    this._message = "";
    try {
      const result = await this.api<{ schema_version: 1; submitted: number }>(
        "health", "POST", { rule_id: ruleId, recipient, confirmed: true },
      );
      this._message = result.submitted ? "Home Assistant accepted the test request." : "No health test was submitted.";
    } catch {
      this._message = "The health test could not be submitted.";
    } finally {
      this._busy = false;
    }
  }

  private telemetry(reading: Reading | undefined, values?: [string, string]) {
    if (!reading) return "No report";
    return html`${values ? values[reading.value ? 1 : 0] : `${reading.value}${reading.unit ? ` ${reading.unit}` : ""}`}
      · ${local(reading.reported_at)}${reading.stale ? " · Stale" : ""}`;
  }

  private camera(row: HealthRow) {
    const limit = row.limit ?? 0;
    const used = row.requests ?? 0;
    const warning = Math.ceil(limit * (row.request_warning_percent ?? 80) / 100);
    return html`<dl>
      <dt>Power and connection</dt><dd>${row.power} · ${row.connection?.replaceAll("_", " ")}</dd>
      <dt>Sleep signal</dt><dd>${this.telemetry(row.sleep, ["Awake", "Sleeping"])}</dd>
      <dt>Battery</dt><dd>${this.telemetry(row.battery)}${row.battery?.level && !row.battery.stale ? ` · ${row.battery.level}` : ""}</dd>
      ${row.battery_change_per_day !== undefined ? html`<dt>Battery trend</dt><dd>${row.battery_change_per_day} percentage points/day across ${row.battery_samples} samples</dd>` : ""}
      ${row.battery_gain_per_day !== undefined ? html`<dt>Estimated daily recharge</dt><dd>${row.battery_gain_per_day} percentage points/day from observed increases</dd>` : ""}
      <dt>Charging</dt><dd>${this.telemetry(row.charging, ["Discharging or idle", "Charging"])}</dd>
      <dt>Solar</dt><dd>${this.telemetry(row.solar)}</dd>
      <dt>HA-CEM capture requests in the past hour</dt><dd>${used}${limit ? ` / ${limit}` : " · No configured limit"}
        ${limit && used >= limit ? " · Budget exhausted" : limit && used >= warning ? " · Near budget" : ""}</dd>
    </dl>${row.battery_history?.length ? html`<details><summary>Recent battery reports</summary><ul>${row.battery_history.map(
      (sample) => html`<li>${new Date(sample.at * 1000).toLocaleString("en")} · ${sample.percent}%</li>`
    )}</ul></details>` : ""}`;
  }

  protected render() {
    const state = this._data;
    return html`<h2>Health</h2>
      <p>Channel status uses HA availability. Host and provider sensors report their own connectivity.</p>
      <div class="row"><label class="field">Site<select @change=${(event: Event) => { this._site = (event.target as HTMLSelectElement).value; }}>
        <option value="">All sites</option>
        ${[...new Set([...(state?.sites ?? []), this._site])].filter(Boolean).map((site) => html`<option value=${site} .selected=${site === this._site}>${site}</option>`)}
      </select></label><button @click=${() => void this.load()}>${icon("refresh")}Refresh health</button><a href=${panelHref("/pauses")}>Mute health alerts in Pause Timers</a></div>
      ${this._error ? html`<p role="alert">${this._error}</p>` : !state ? html`<p role="status">Loading health…</p>` : ""}
      ${this._message ? html`<p role="status">${this._message}</p>` : ""}
      ${state?.limited ? html`<p role="alert">The configured monitoring limit has been reached.</p>` : ""}
      ${state?.rows.length === 0 ? html`<p>No monitored entities for this selection. Enable passive health in a committed profile.</p>` : ""}
      ${state?.rows.map((row) => html`<article class="card">
        <h3>${row.name}</h3>
        <p>${row.kind} · <strong>${row.status}</strong> · ${row.profile}${row.site ? ` · ${row.site}` : ""}
          ${row.muted ? " · Alerts muted" : row.quiet ? " · Quiet hours" : ""}</p>
        <p>Last HA report ${local(row.reported_at)} · Last available ${local(row.last_good)}</p>
        <p>${row.reason}</p>
        ${row.offline_since !== null ? html`<p>Unavailable since ${new Date(row.offline_since * 1000).toLocaleString("en")}</p>` : ""}
        ${row.kind === "channel" ? this.camera(row) : ""}
      </article>`)}
      ${state?.incidents.length ? html`<section><h3>Recent incidents</h3><ul>${state.incidents.map((incident) => html`<li>
        ${state.rows.find((row) => row.key === incident.track)?.name} · ${local(incident.opened_at)}
        · ${incident.recovered_at ? `Recovered ${local(incident.recovered_at)}` : "Open"}
      </li>`)}</ul></section>` : ""}
      ${state?.targets.length ? html`<section><h3>Test a health notification</h3>${state.targets.map((target) => html`
        <form class="row" @submit=${(event: SubmitEvent) => void this.test(event, target.id)}>
          <label class="field">${target.name}<select name="recipient" required>
            ${target.recipients.map((id) => html`<option value=${id}>${this.recipients.find((row) => row.id === id)?.name ?? "Configured destination"}</option>`)}
          </select></label><button type="submit" ?disabled=${this._busy}>${icon("send-outline")}Send health test</button>
        </form>`)}</section>` : ""}`;
  }
}

if (!customElements.get("ha-cem-health-view")) customElements.define("ha-cem-health-view", HealthView);
