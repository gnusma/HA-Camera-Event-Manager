import { css, html, LitElement, type PropertyValues } from "lit";
import { ref, type EntityRow } from "./domain";
import type { PanelApi } from "./event-view";
import { icon } from "./icons";
import { commonStyles } from "./styles";

class CameraPreview extends LitElement {
  static properties = {
    entity: { attribute: false }, api: { attribute: false }, blocked: { type: Boolean },
    _jpeg: { state: true }, _loading: { state: true }, _message: { state: true },
  };
  static styles = [commonStyles, css`
    :host { display: block; margin-block: 4px 10px; }
    img { display: block; width: 144px; height: 96px; object-fit: contain; margin-block: 8px; border-radius: 6px; background: var(--secondary-background-color, #eee); }
  `];
  declare entity: EntityRow;
  declare api?: PanelApi;
  blocked = false;
  private _jpeg = "";
  private _message = "";
  private _loading = false;
  private _request = 0;

  protected willUpdate(changed: PropertyValues): void {
    const previous = changed.get("entity") as EntityRow | undefined;
    if (changed.has("entity") && (previous?.id !== this.entity.id || previous?.entity_id !== this.entity.entity_id)) {
      this.reset();
    }
  }
  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.reset();
  }
  private reset() {
    this._request++;
    this._jpeg = "";
    this._message = "";
    this._loading = false;
  }
  private get unavailable() {
    return this.blocked || Boolean(this.entity.disabled) || !this.entity.state ||
      ["off", "unavailable", "unknown"].includes(this.entity.state);
  }
  private async load() {
    if (!this.api || this.unavailable || this._loading) return;
    if (!window.confirm(`Confirm that ${this.entity.name} is mains-powered and locally connected. Request one still image from ${this.entity.entity_id}?`)) return;
    const request = ++this._request;
    this._loading = true;
    this._message = "Loading still…";
    try {
      const { jpeg } = await this.api<{ schema_version: 1; jpeg: string }>("camera_preview", "POST", {
        camera: ref(this.entity), confirmed_local_mains: true,
      });
      if (request === this._request) {
        this._jpeg = jpeg;
        this._message = `Still captured at ${new Date().toLocaleTimeString("en", { hour12: false })}.`;
      }
    } catch {
      if (request === this._request) this._message = "Still unavailable. Preview requires a local, mains-powered camera with native still support.";
    } finally {
      if (request === this._request) this._loading = false;
    }
  }
  protected render() {
    if (!this.api) return "";
    return html`<button type="button" ?disabled=${this.unavailable || this._loading} @click=${() => void this.load()}>${icon("image-outline")}Preview still</button>
      ${this._jpeg ? html`<img width="144" height="96" src=${`data:image/jpeg;base64,${this._jpeg}`} alt=${`Preview of ${this.entity.name} (${this.entity.entity_id})`}>` : ""}
      ${this._message ? html`<small role="status">${this._message}</small>` : ""}`;
  }
}
if (!customElements.get("ha-cem-camera-preview")) customElements.define("ha-cem-camera-preview", CameraPreview);
