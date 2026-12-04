import { panelHref } from "./ingress";
import { html, LitElement, type PropertyValues } from "lit";
import { icon } from "./icons";
import { commonStyles } from "./styles";
import type { PanelApi } from "./event-view";

type Policy = { retention_days: number; quota_mb: number; min_free_mb: number; automatic: boolean; camera_days: Record<string, number> };
type Run = { id: string; created_at: string; finished_at: string | null; outcomes: Record<string, { events: number; files: number; bytes: number }> };
type Status = { schema_version: 1; revision: number; values: Policy; events: number; frames: number; used_bytes: number; free_bytes: number; total_bytes: number; low_space: boolean; quota_reached: boolean; runs: Run[] };
type Preview = { schema_version: 1; token: string; more: boolean; candidates: { id: string; label: string; created_at: string; bytes: number; files: number }[] };
type Legacy = { schema_version: 1; token: string; truncated: boolean; groups: { name: string; local_timestamp: string; duplicates: number; frames: { sequence: number; id: string }[] }[] };
type Camera = { id: string; name: string };
function size(bytes: number) {
  const units = [[1024 ** 3, "GiB"], [1024 ** 2, "MiB"], [1024, "KiB"], [1, "B"]] as const;
  const [divisor, unit] = units.find(([divisor]) => bytes >= divisor) ?? units[3];
  return `${(bytes / divisor).toLocaleString("en", { maximumFractionDigits: 2 })} ${unit}`;
}

export class StorageView extends LitElement {
  static properties = {
    api: { attribute: false }, _status: { state: true }, _preview: { state: true },
    _legacy: { state: true }, _image: { state: true }, _busy: { state: true },
    _error: { state: true }, _message: { state: true }, _cameras: { state: true },
    discoveredCameras: { attribute: false },
  };
  static styles = commonStyles;
  declare api: PanelApi;
  discoveredCameras: Camera[] = [];
  private _status?: Status;
  private _preview?: Preview;
  private _legacy?: Legacy;
  private _image = "";
  private _busy = false;
  private _error = "";
  private _message = "";
  private _cameras: Camera[] = [];

  private get cameras() {
    const cameras = new Map(this._cameras.map((camera) => [camera.id, camera]));
    for (const camera of this.discoveredCameras) cameras.set(camera.id, camera);
    return Array.from(cameras.values()).sort((a, b) => a.name.localeCompare(b.name, "en"));
  }

  protected updated(changed: PropertyValues) {
    if (changed.has("api")) void this.refresh();
  }

  private async refresh() {
    await this.perform(async () => {
      const [status, choices] = await Promise.all([
        this.api<Status>("archive"),
        this.api<{ schema_version: 1; cameras: Camera[] }>("event_choices"),
      ]);
      this._status = status;
      this._cameras = choices.cameras;
    });
  }

  private async perform(task: () => Promise<void>) {
    if (this._busy) return;
    this._busy = true;
    this._error = "";
    this._message = "";
    try { await task(); }
    catch { this._error = "The archive request failed. Refresh storage or create a fresh preview and retry."; }
    finally { this._busy = false; }
  }

  private save(event: SubmitEvent) {
    event.preventDefault();
    const current = this._status;
    if (!current) return;
    const form = new FormData(event.target as HTMLFormElement);
    const automatic = form.has("automatic");
    const confirmed = automatic ? window.confirm("Enable daily deletion of eligible managed events at 03:30 Home Assistant time? Protected events and original legacy files are excluded.") : false;
    if (automatic && !confirmed) return;
    const cameraDays = { ...current.values.camera_days };
    for (const camera of this.cameras) {
      const days = Number(form.get(`camera_${camera.id}`));
      if (days) cameraDays[camera.id] = days;
      else delete cameraDays[camera.id];
    }
    void this.perform(async () => {
      this._status = await this.api<Status>("archive", "POST", {
        revision: current.revision, confirmed, values: {
          retention_days: Number(form.get("retention_days")), quota_mb: Number(form.get("quota_mb")),
          min_free_mb: Number(form.get("min_free_mb")), automatic, camera_days: cameraDays,
        },
      });
      this._preview = undefined;
      this._message = "Archive policy saved.";
    });
  }

  private cleanup(operation: "preview" | "execute" | "retry") {
    const token = this._preview?.token;
    if (operation === "execute" && (!token || !window.confirm("Permanently remove eligible indexed events and their managed JPEGs from this preview?"))) return;
    if (operation === "retry" && !window.confirm("Retry the previously confirmed cleanup journal?")) return;
    void this.perform(async () => {
      if (operation === "preview") {
        this._preview = await this.api<Preview>("retention", "POST", { operation });
      } else {
        const reply = await this.api<{ schema_version: 1; run?: Run }>("retention", "POST", {
          operation, confirmed: true, ...(operation === "execute" ? { token } : {}),
        });
        this._preview = undefined;
        this._status = await this.api<Status>("archive");
        const count = reply.run?.outcomes.removed?.events ?? 0;
        this._message = operation === "execute" ? `Cleanup removed ${count} event(s). See the audit below.` : "Recovery checked the existing journal.";
      }
    });
  }

  private legacy(event: SubmitEvent) {
    event.preventDefault();
    const root = new FormData(event.target as HTMLFormElement).get("root");
    void this.perform(async () => {
      this._image = "";
      this._legacy = await this.api<Legacy>(`legacy?root=${encodeURIComponent(String(root))}`);
    });
  }

  private showLegacy(id: string) {
    const token = this._legacy?.token;
    if (!token) return;
    void this.perform(async () => {
      const reply = await this.api<{ schema_version: 1; jpeg: string }>(`legacy/${token}/${id}?format=json`);
      this._image = `data:image/jpeg;base64,${reply.jpeg}`;
    });
  }

  protected render() {
    const status = this._status;
    const policy = status?.values;
    const busy = this._busy;
    const cameras = this.cameras;
    return html`<h2>Storage and Retention</h2>
      <button ?disabled=${busy} @click=${() => void this.refresh()}>${icon("refresh")}Refresh storage</button>
      ${this._error ? html`<p class="notice error" role="alert">${this._error}</p>` : ""}
      ${this._message ? html`<p class="notice" role="status">${this._message}</p>` : ""}
      ${status && policy ? html`<section><h3>Private managed archive</h3>
        <p>${status.events} events · ${status.frames} frames · ${size(status.used_bytes)} indexed · ${size(status.free_bytes)} free of ${size(status.total_bytes)}</p>
        ${status.low_space || status.quota_reached ? html`<p role="alert">New frames may be blocked by the space reserve or quota.</p>` : ""}
        <form @submit=${this.save}>
          <div class="grid">
            <label class="field">Fallback retention days<input name="retention_days" type="number" min="1" max="3650" required .value=${String(policy.retention_days)}></label>
            <label class="field">Global quota (MiB)<input name="quota_mb" type="number" min="1" max="1000000" required .value=${String(policy.quota_mb)}></label>
            <label class="field">Minimum free space (MiB)<input name="min_free_mb" type="number" min="0" max="100000" required .value=${String(policy.min_free_mb)}></label>
          </div>
          <label class="check"><input name="automatic" type="checkbox" .checked=${policy.automatic}>Run eligible cleanup daily at 03:30</label>
          ${cameras.length ? html`<details><summary>Per-camera retention</summary>
            <p>Zero inherits the profile or fallback. A grouped event uses the longest camera period unless it has an event override.</p>
            ${cameras.map((camera) => html`<label class="field">${camera.name} retention days
              <input name=${`camera_${camera.id}`} type="number" min="0" max="3650" .value=${String(policy.camera_days[camera.id] ?? 0)}></label>`)}
          </details>` : ""}
          <button ?disabled=${busy} type="submit">${icon("content-save-outline")}Save archive policy</button>
        </form></section>` : ""}
      <section><h3>Retention preview</h3><button ?disabled=${busy} @click=${() => this.cleanup("preview")}>${icon("eye-outline")}Preview cleanup</button>
        ${this._preview ? html`<p role="status">${this._preview.candidates.length} eligible event(s) · ${size(this._preview.candidates.reduce((sum, item) => sum + item.bytes, 0))}</p>
          ${this._preview.more ? html`<p>This batch shows the first 100 eligible events.</p>` : ""}
          <ul>${this._preview.candidates.map((item) => html`<li><a href=${panelHref(`/event/${item.id}`)}>${item.label}</a> · ${new Date(item.created_at).toLocaleString("en")} · ${item.files} frames</li>`)}</ul>
          <button ?disabled=${busy || !this._preview.candidates.length} @click=${() => this.cleanup("execute")}>${icon("delete-sweep-outline")}Clean up previewed events</button>` : ""}
        ${status?.runs.some((row) => !row.finished_at) ? html`<button ?disabled=${busy} @click=${() => this.cleanup("retry")}>${icon("restart")}Retry pending cleanup</button>` : ""}
        ${status?.runs.length ? html`<h4>Recent cleanup runs</h4>
          <ul>${status.runs.map((run) => html`<li>${new Date(run.created_at).toLocaleString("en")} · ${Object.entries(run.outcomes).map(([outcome, count]) => `${outcome.replaceAll("_", " ")}: ${count.events} events, ${count.files} frames, ${size(count.bytes)}`).join(" · ") || "No eligible events"}</li>`)}</ul>` : ""}
      </section>
      <section><h3>Read-only legacy preview</h3><p>Preview CAM16 filenames from the Home Assistant local media area. Files remain in place.</p>
        <form class="row" @submit=${this.legacy}><label class="field">Legacy root<select name="root"><option value="local">Local media</option><option value="camera_events">Local media / camera_events</option></select></label>
          <button ?disabled=${busy} type="submit">${icon("folder-image")}Preview legacy files</button></form>
        ${this._image ? html`<img src=${this._image} alt="Read-only legacy frame" style="max-width:100%">` : ""}
        ${this._legacy ? html`${this._legacy.truncated ? html`<p>Preview limit reached.</p>` : ""}
          ${this._legacy.groups.length ? this._legacy.groups.map((group) => html`<article class="card"><h4>${group.name}</h4>
            <p>${group.local_timestamp.replace("T", " ")} · Unknown detection · ${group.frames.length}/3 frames${group.duplicates ? ` · ${group.duplicates} duplicates skipped` : ""}</p>
            <div class="buttons">${group.frames.map((frame) => html`<button ?disabled=${busy} @click=${() => this.showLegacy(frame.id)}>${icon("image-outline")}Preview frame ${frame.sequence}</button>`)}</div></article>`) : html`<p>No matching legacy files.</p>`}` : ""}
      </section>`;
  }
}

if (!customElements.get("ha-cem-storage-view")) customElements.define("ha-cem-storage-view", StorageView);
