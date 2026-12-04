import { html, LitElement } from "lit";
import { icon } from "./icons";
import { repeat } from "lit/directives/repeat.js";
import { commonStyles } from "./styles";
import type { Catalog, EntityRef, EntityRow } from "./domain";
import type { PanelApi } from "./event-view";
import "./camera-preview";

export class EntityPicker extends LitElement {
  static properties = { rows: { attribute: false }, selected: { attribute: false }, catalog: { attribute: false }, groupByDevice: { type: Boolean }, title: {}, previewApi: { attribute: false }, previewBlocked: { attribute: false }, _query: { state: true }, _limit: { state: true } };
  static styles = commonStyles;
  rows: EntityRow[] = [];
  selected: EntityRef[] = [];
  declare catalog?: Catalog;
  declare previewApi?: PanelApi;
  previewBlocked: string[] = [];
  groupByDevice = false;
  title = "Select entities";
  private _query = "";
  private _limit = 50;
  render() {
    const matches = this.rows.filter((row) => `${row.name} ${row.entity_id} ${row.domain} ${row.integration}`.toLowerCase().includes(this._query.toLowerCase()));
    const devices = new Map(this.catalog?.devices.map((row) => [row.id, row.name]));
    const areas = new Map(this.catalog?.areas.map((row) => [row.id, row.name]));
    const group = (row: EntityRow) => `${devices.get(row.device_id) ?? "Unregistered device"} · ${row.domain}`;
    if (this.groupByDevice) matches.sort((a, b) => group(a).localeCompare(group(b)));
    return html`<label class="field">Search ${this.title.toLowerCase()}
      <input type="search" .value=${this._query} @input=${(event: Event) => { this._query = (event.target as HTMLInputElement).value; this._limit = 50; }}>
    </label><p class="muted">${matches.length} matches • ${this.selected.length} selected</p>
    ${matches.length ? repeat(matches.slice(0, this._limit), (row) => row.id, (row, index) => html`
      ${this.groupByDevice && (!index || group(row) !== group(matches[index - 1])) ? html`<h4>${group(row)}</h4>` : ""}
      <div class="entity">
      <label class="check"><input type="checkbox" .checked=${this.selected.some((ref) => ref.id === row.id)}
        aria-label=${`Select ${row.entity_id}`} @change=${() => this.dispatchEvent(new CustomEvent("entity-toggle", { detail: row, bubbles: true, composed: true }))}>
        <span><strong>${row.name}</strong><br><small>${row.entity_id} • ${row.state ?? "No state"} • ${row.integration}</small>
          ${row.domain === "camera" && this.catalog ? html`<small>${devices.get(row.device_id) ?? "No registered device"} • ${areas.get(row.area_id) ?? "No area"} • Capture capability unverified</small>` : ""}
          ${row.flags.map((flag) => html`<span class="badge">${flag}</span>`)}
          ${row.actionable ? html`<small>Control reference only — selecting it performs no action.</small>` : ""}
        </span></label>
      ${row.domain === "camera" && this.previewApi ? html`<ha-cem-camera-preview .entity=${row} .api=${this.previewApi} .blocked=${this.previewBlocked.includes(row.id)}></ha-cem-camera-preview>` : ""}
      <details><summary>Entity details</summary><p>${row.category || "No category"} • features ${row.supported_features} • ${row.last_updated ?? "No state timestamp"}</p>
        <pre>${JSON.stringify(row.attributes, null, 2)}</pre>
        <p class="muted">Registered domain actions (not executed or device-verified): ${row.actions.join(", ") || "None"}</p>
      </details></div>`) : html`<p>No matching entities. Registry-only and disabled entries appear when registered; they are never enabled automatically.</p>`}
    ${matches.length > this._limit ? html`<p>Showing ${this._limit} of ${matches.length} matches.</p><button @click=${() => this._limit += 50}>${icon("chevron-down")}Show more entities</button>` : ""}`;
  }
}
if (!customElements.get("ha-cem-entity-picker")) customElements.define("ha-cem-entity-picker", EntityPicker);
