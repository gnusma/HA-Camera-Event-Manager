import { css, html, LitElement } from "lit";
import type { PanelApi } from "./event-view";

class FrameThumb extends LitElement {
  static properties = { api: { attribute: false }, path: {}, _src: { state: true } };
  static styles = css`
    :host { display: block; width: min(120px, 30%); aspect-ratio: 3 / 2; }
    img { display: block; width: 100%; height: 100%; object-fit: contain; }
  `;
  declare api: PanelApi;
  path = "";
  private _src = "";
  private observer?: IntersectionObserver;

  connectedCallback() {
    super.connectedCallback();
    this.observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      this.observer?.disconnect();
      void this.load();
    });
    this.observer.observe(this);
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    super.disconnectedCallback();
  }

  private async load() {
    const path = this.path;
    try {
      const { jpeg } = await this.api<{ schema_version: 1; jpeg: string }>(path);
      if (this.isConnected && this.path === path) this._src = `data:image/jpeg;base64,${jpeg}`;
    } catch {
      // Event details report unavailable frames when opened.
    }
  }

  protected render() {
    return this._src ? html`<img src=${this._src} alt="Event thumbnail">` : "";
  }
}

if (!customElements.get("ha-cem-frame-thumb")) customElements.define("ha-cem-frame-thumb", FrameThumb);
