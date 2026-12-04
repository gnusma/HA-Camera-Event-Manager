import { html } from "lit";

export const icon = (name: string) => html`<ha-icon icon=${`mdi:${name}`} aria-hidden="true"></ha-icon>`;
