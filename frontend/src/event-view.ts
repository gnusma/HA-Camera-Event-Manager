import { html, LitElement, type PropertyValues } from "lit";
import { icon } from "./icons";
import { keyed } from "lit/directives/keyed.js";
import { repeat } from "lit/directives/repeat.js";
import { commonStyles } from "./styles";
import "./frame-thumb";

type Frame = { id: string; camera_id: string; sequence: number; captured_at: string };
type Metadata = { revision: number; reviewed: boolean; favorite: boolean; protected: boolean; notes: string; tags: string[]; retention_days: number };
type EventSummary = {
  id: string; name: string; label: string; rule_id: string; status: string; created_at: string; test: boolean;
  site: string; reviewed: boolean; favorite: boolean; protected: boolean; thumbnail_ids: string[];
};
type Choices = {
  schema_version: 1; count: number; unreviewed: number; protected: number;
  site: string[]; detection: string[]; cameras: { id: string; name: string; count: number }[];
};
type ExactEvent = EventSummary & {
  cameras: { id: string; name: string; live_entity: string; requested: number; errors: string[] }[];
  frames: Frame[]; primary_camera_id: string; image_policy: string;
  attempts: { at: string; channel: string; outcome: string }[];
  metadata: Metadata;
};
export type PanelApi = <T extends { schema_version: 1 }>(path: string, method?: string, payload?: unknown) => Promise<T>;

export class EventView extends LitElement {
  static properties = {
    api: { attribute: false }, eventId: {}, ruleId: {}, generation: { type: Number },
    _event: { state: true }, _rows: { state: true }, _selected: { state: true },
    _jpeg: { state: true }, _error: { state: true }, _next: { state: true },
    _choices: { state: true }, _saving: { state: true }, _saved: { state: true }, _loading: { state: true },
    _annotationKey: { state: true },
  };
  static styles = commonStyles;
  declare api: PanelApi;
  eventId = "";
  ruleId = "";
  generation = 0;
  private _event?: ExactEvent;
  private _rows?: EventSummary[];
  private _selected = "";
  private _jpeg = "";
  private _error = "";
  private _next: string[] | null = null;
  private _choices?: Choices;
  private _saving = false;
  private _saved = "";
  private _loading = false;
  private _annotationKey = 0;
  private filters = new URLSearchParams();
  private editRevision?: number;
  private loadSeq = 0;
  private frameSeq = 0;

  protected updated(changed: PropertyValues) {
    if (changed.has("eventId") || changed.has("ruleId")) {
      this._event = undefined; this._rows = undefined; this._next = null;
      this._selected = ""; this._jpeg = ""; this._error = "";
      this._saved = ""; this.editRevision = undefined;
      this.filters = new URLSearchParams();
      const site = new URLSearchParams(location.search).get("site");
      if (site && !this.eventId) this.filters.set("site", site);
      this.frameSeq++;
    }
    if (changed.has("eventId") || changed.has("ruleId") || changed.has("generation")) {
      if (this.eventId || !this._rows) void this.load();
    }
  }

  private async load(cursor?: string[]) {
    const request = ++this.loadSeq;
    this._loading = true;
    try {
      if (this.eventId) {
        const reply = await this.api<{ schema_version: 1; event: ExactEvent }>(`events/${encodeURIComponent(this.eventId)}`);
        if (request !== this.loadSeq || !this.isConnected) return;
        if (this.editRevision !== undefined && this._event) {
          reply.event.metadata = this._event.metadata;
        }
        this._event = reply.event;
        if (!this._selected && reply.event.frames.length) {
          const preferred = new URLSearchParams(location.search).get("frame");
          const primary = reply.event.frames.filter((frame) => frame.camera_id === reply.event.primary_camera_id);
          const choices = primary.length ? primary : reply.event.frames;
          const frame = reply.event.frames.find((row) => row.id === preferred) ??
            choices.at(reply.event.image_policy === "first_valid" ? 0 : -1)!;
          void this.choose(frame);
        }
      } else {
        const query = new URLSearchParams(this.filters);
        if (cursor) query.set("cursor", cursor.join("|"));
        if (this.ruleId) query.set("rule_id", this.ruleId);
        const [reply, choices] = await Promise.all([
          this.api<{ schema_version: 1; events: EventSummary[]; next_cursor: string[] | null }>(`events?${query}`),
          cursor ? Promise.resolve(this._choices) : this.api<Choices>("event_choices"),
        ]);
        if (request !== this.loadSeq || !this.isConnected) return;
        this._rows = cursor ? [...this._rows ?? [], ...reply.events] : reply.events;
        this._next = reply.next_cursor;
        this._choices = choices;
      }
      this._error = "";
    } catch {
      if (request === this.loadSeq) this._error = this.eventId ? "This event is unavailable." : "Event archive could not load. Check the filter dates and retry.";
    } finally {
      if (request === this.loadSeq) this._loading = false;
    }
  }

  private filter(event: SubmitEvent) {
    event.preventDefault();
    this.filters = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget as HTMLFormElement)) {
      if (value) this.filters.set(key, String(value));
    }
    this._rows = undefined;
    this._next = null;
    void this.load();
  }

  private async save(event: SubmitEvent) {
    event.preventDefault();
    if (!this._event || this._saving) return;
    const key = this.eventId;
    const form = new FormData(event.currentTarget as HTMLFormElement);
    this._saving = true;
    this._saved = "";
    this._error = "";
    try {
      const { metadata } = await this.api<{ schema_version: 1; metadata: Metadata }>(
        `events/${key}`, "POST", {
          revision: this.editRevision ?? this._event.metadata.revision,
          reviewed: form.has("reviewed"), favorite: form.has("favorite"), protected: form.has("protected"),
          tags: String(form.get("tags")).split(",").map((tag) => tag.trim()).filter(Boolean),
          notes: String(form.get("notes")), retention_days: Number(form.get("retention_days")),
        },
      );
      if (this.eventId !== key || !this.isConnected || !this._event) return;
      this.loadSeq++;
      this._loading = false;
      this.editRevision = undefined;
      this._event = { ...this._event, metadata };
      this._saved = "Event details saved.";
    } catch {
      if (this.eventId === key) this._error = "Changes could not be saved. Check the tag and note limits or reload the latest event details.";
    } finally {
      this._saving = false;
    }
  }

  private filtersView() {
    const choices = this._choices;
    const select = (name: string, label: string, rows: [string, string][]) => html`
      <label class="field">${label}<select name=${name}><option value="">All</option>
        ${rows.map(([value, label]) => html`<option value=${value} ?selected=${this.filters.get(name) === value}>${label}</option>`)}
      </select></label>`;
    const yesNo: [string, string][] = [["true", "Yes"], ["false", "No"]];
    return html`<form @submit=${this.filter}>
      <div class="grid">
        <label class="field">From date<input name="from" type="date"></label>
        <label class="field">Before date<input name="before" type="date"></label>
        ${select("camera", "Camera", choices?.cameras.map((camera) => [camera.id, `${camera.name} (${camera.count})`]) ?? [])}
        ${select("site", "Site", choices?.site.map((name) => [name, name]) ?? [])}
        ${select("detection", "Detection type", choices?.detection.map((name) => [name, name]) ?? [])}
        ${select("status", "Status", ["completed", "partial", "failed", "interrupted", "capturing", "test_notification"].map((name) => [name, name.replaceAll("_", " ")]))}
        ${select("reviewed", "Reviewed", yesNo)}${select("protected", "Protected", yesNo)}${select("favorite", "Favorite", yesNo)}
      </div>
      <button type="submit" ?disabled=${this._loading}>${icon("filter-outline")}Apply filters</button>
    </form>`;
  }

  private annotationForm(metadata: Metadata) {
    return html`<form @submit=${this.save} @input=${() => { this.editRevision ??= metadata.revision; }}>
      <h3>Event details</h3>
      <fieldset ?disabled=${this._saving}>
        <label class="check"><input name="reviewed" type="checkbox" .checked=${metadata.reviewed}>Reviewed</label>
        <label class="check"><input name="favorite" type="checkbox" .checked=${metadata.favorite}>Favorite</label>
        <label class="check"><input name="protected" type="checkbox" .checked=${metadata.protected}>Protect from retention cleanup</label>
        <label class="field">Tags (comma-separated, up to 12 of 32 characters)<input name="tags" maxlength="396" .value=${metadata.tags.join(", ")}></label>
        <label class="field">Notes<textarea name="notes" maxlength="2000" .value=${metadata.notes}></textarea></label>
        <label class="field">Retention override in days (0 inherits)<input name="retention_days" type="number" min="0" max="3650" required .value=${String(metadata.retention_days)}></label>
        <button type="submit">${icon("content-save-outline")}Save event details</button>
        <button type="button" @click=${() => { this.editRevision = undefined; this._saved = ""; this._annotationKey++; void this.load(); }}>${icon("refresh")}Reload event details</button>
      </fieldset>
      ${this._saved ? html`<p role="status">${this._saved}</p>` : ""}
    </form>`;
  }

  private async choose(frame: Frame) {
    const sequence = ++this.frameSeq;
    this._selected = frame.id; this._jpeg = ""; this._error = "";
    try {
      const data = await this.api<{ schema_version: 1; jpeg: string }>(
        `events/${encodeURIComponent(this.eventId)}/frames/${encodeURIComponent(frame.id)}?format=json`,
      );
      if (sequence === this.frameSeq && this.isConnected) this._jpeg = `data:image/jpeg;base64,${data.jpeg}`;
    } catch {
      if (sequence === this.frameSeq) this._error = "This saved frame is unavailable.";
    }
  }

  protected render() {
    const error = this._error ? html`<p class="notice error" role="alert">${this._error}</p>` : "";
    if (!this.eventId) return html`<h2>Events</h2>${this.ruleId ? html`<p>Showing this profile's events. <a href="/ha-cem/events">View all events</a></p>` : ""}
      ${this._choices ? html`<p>${this._choices.count} events · ${this._choices.unreviewed} unreviewed · ${this._choices.protected} protected</p>` : ""}
      ${this.filtersView()}
      ${error}${this._rows ? this._rows.length ? repeat(this._rows, (event) => event.id, (event) => html`<article class="card">
        <h3><a href=${`/ha-cem/event/${event.id}`}>${event.label}</a></h3>
        <p>${event.name}${event.site ? ` · ${event.site}` : ""} · ${new Date(event.created_at).toLocaleString("en")} · ${event.status.replaceAll("_", " ")}${event.test ? " · Test" : ""}</p>
        <p>${event.reviewed ? "Reviewed" : "Unreviewed"}${event.favorite ? " · Favorite" : ""}${event.protected ? " · Protected" : ""}</p>
        ${event.thumbnail_ids.length ? html`<a aria-label=${`Open ${event.label} frames`} href=${`/ha-cem/event/${event.id}`} style="display:flex;gap:4px">
          ${event.thumbnail_ids.map((id) => html`<ha-cem-frame-thumb .api=${this.api} .path=${`events/${event.id}/frames/${id}?thumb=1&format=json`}></ha-cem-frame-thumb>`)}
        </a>` : ""}
      </article>`) : html`<p>No events in this view.</p>` : this._error ? "" : html`<p role="status">Loading events…</p>`}
      ${this._next ? html`<button ?disabled=${this._loading} @click=${() => void this.load(this._next!)}>${icon("chevron-down")}Show more events</button>` : ""}`;
    const event = this._event;
    if (!event) return html`<h2>Event details</h2>${error}${this._error ? "" : html`<p role="status">Loading event…</p>`}`;
    const selected = event.frames.find((frame) => frame.id === this._selected);
    return html`<h2>${event.label}</h2><p>${event.name} · ${new Date(event.created_at).toLocaleString("en")} · ${event.status.replaceAll("_", " ")}${event.test ? " · Test" : ""}</p>
      <a href=${event.rule_id ? `/ha-cem/events/${event.rule_id}` : "/ha-cem/events"}>Open event archive</a>
      ${error}${this._jpeg && selected ? html`<img style="display:block;max-width:100%;max-height:70vh;margin-block:16px" src=${this._jpeg} alt=${`Saved frame ${selected.sequence}`}> ` : event.status === "capturing" ? html`<p role="status">Capturing event frames…</p>` : !event.frames.length ? html`<p>No verified frames were saved.</p>` : ""}
      <div class="buttons">${event.frames.map((frame) => html`<button aria-pressed=${String(frame.id === this._selected)} @click=${() => void this.choose(frame)}>${icon("image-outline")}
        ${event.cameras.find((cam) => cam.id === frame.camera_id)?.name ?? "Camera"} · Frame ${frame.sequence}</button>`)}</div>
      ${event.cameras.map((camera) => html`<article class="card"><h3>${camera.name}</h3>
        <p>${event.frames.filter((frame) => frame.camera_id === camera.id).length} / ${camera.requested} planned frames saved.</p>
        ${camera.errors.length ? html`<p>${camera.errors.map((code) => code.replaceAll("_", " ")).join(", ")}</p>` : ""}
        <button @click=${() => this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: camera.live_entity }, bubbles: true, composed: true }))}>${icon("video-outline")}Open Live View</button>
      </article>`)}
      ${keyed(`${event.id}:${event.metadata.revision}:${this._annotationKey}`, this.annotationForm(event.metadata))}
      <h3>Notification attempts</h3>${event.attempts.length ? html`<ul>${event.attempts.map((row) => html`<li>${row.channel} · ${row.outcome.replaceAll("_", " ")}</li>`)}</ul>` : html`<p>No delivery attempts recorded.</p>`}`;
  }
}

if (!customElements.get("ha-cem-event-view")) customElements.define("ha-cem-event-view", EventView);
