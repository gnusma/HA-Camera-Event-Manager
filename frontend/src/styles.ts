import { css } from "lit";

export const commonStyles = css`
  :host { font-family: var(--paper-font-body1_-_font-family, Arial, sans-serif); color: var(--primary-text-color, #212121); }
  * { box-sizing: border-box; }
  h1, h2, h3 { font-family: inherit; } h2 { font-size: 21px; } h3 { font-size: 17px; }
  p, li { line-height: 1.5; } a { color: var(--primary-color, #007fa8); }
  button, input, select, textarea { font: inherit; color: inherit; }
  button, .action { cursor: pointer; min-height: 44px; padding: 10px 14px; border: 1px solid var(--divider-color, #bbb); border-radius: 6px; background: var(--card-background-color, white); }
  button:disabled { opacity: .6; cursor: not-allowed; }
  button :is(ha-icon,.app-icon), .action :is(ha-icon,.app-icon), nav a :is(ha-icon,.app-icon) { --mdc-icon-size: 18px; vertical-align: middle; margin-inline-end: 6px; }
  .app-icon { width: var(--mdc-icon-size, 18px); height: var(--mdc-icon-size, 18px); }
  button.primary, .action { color: var(--primary-color, #007fa8); }
  button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 3px solid var(--primary-color, #007fa8); outline-offset: 3px; }
  label.field { display: flex; flex-direction: column; gap: 7px; margin-block: 14px; min-width: 0; }
  label.check { display: flex; gap: 10px; align-items: flex-start; margin-block: 10px; min-height: 30px; }
  label.check input { margin-top: 5px; }
  input:not([type=checkbox]), select, textarea { width: 100%; padding: 10px; background: var(--card-background-color, white); border: 1px solid var(--divider-color, #bbb); border-radius: 5px; min-height: 44px; }
  textarea { min-height: 85px; resize: vertical; }
  section, article.card, fieldset { background: var(--card-background-color, white); border: 1px solid var(--divider-color, #ddd); border-radius: var(--ha-card-border-radius, 12px); padding: 20px; margin-block: 16px; min-width: 0; }
  fieldset legend { font-weight: bold; padding-inline: 8px; }
  .muted, small { color: var(--secondary-text-color, #666); }
  .notice { padding: 12px 16px; background: var(--secondary-background-color, #eee); border-left: 4px solid var(--primary-color, #03a9f4); border-radius: 4px; }
  .error { border-left-color: var(--error-color, #db4437); }
  .badge { display: inline-block; padding: 3px 8px; margin: 3px; border: 1px solid var(--divider-color, #bbb); border-radius: 16px; font-size: 13px; }
  .row, .buttons { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); gap: 12px; }
  .entity { border-bottom: 1px solid var(--divider-color, #ddd); padding-block: 10px; overflow-wrap: anywhere; }
  .entity:last-child { border-bottom: 0; }
  pre { font-size: 12px; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 250px; overflow: auto; }
  summary { cursor: pointer; min-height: 32px; } dl { display: grid; grid-template-columns: minmax(100px, 1fr) 2fr; gap: 10px; } dd { margin: 0; overflow-wrap: anywhere; }
  @media(max-width:600px) { section, article.card, fieldset { padding: 14px; } dl { grid-template-columns: 1fr; } }
`;
