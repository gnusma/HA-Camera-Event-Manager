import { html, LitElement } from "lit";
import { icon } from "./icons";
import { commonStyles } from "./styles";
import type { ReplayInput, ReplayResult, Trigger } from "./domain";

type Sample = { trigger: number; at: number; before: string; after: string };
const emptySample = (): Sample => ({ trigger: 1, at: 0, before: "", after: "" });

export class RuleReplay extends LitElement {
  static properties = {
    triggers: { attribute: false }, conditionRefs: { attribute: false }, result: { attribute: false },
    busy: { type: Boolean }, samples: { state: true }, overrides: { state: true },
  };
  static styles = commonStyles;
  declare triggers: Trigger[];
  declare conditionRefs: { id: string; entity_id: string }[];
  declare result?: ReplayResult;
  busy = false;
  private samples: Sample[] = [emptySample()];
  private overrides: Record<string, string> = {};

  private submit(event: SubmitEvent) {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const fields = new FormData(form);
    const input: ReplayInput = {
      start: String(fields.get("start") ?? ""), until: Number(fields.get("until")),
      conditions: Object.fromEntries(Object.entries(this.overrides).filter(([, value]) => value !== "")),
      signals: this.samples.map((sample) => {
        const trigger = this.triggers[sample.trigger - 1];
        const base = { trigger: sample.trigger, at: sample.at, before: sample.before || null, after: sample.after || null };
        if (trigger.kind === "event") {
          return { ...base, before: "previous event", after: "new event", after_attributes: { event_type: sample.after } };
        }
        if (trigger.kind === "attribute") {
          return { ...base, before: "active", after: "active", before_attributes: { [trigger.attribute]: sample.before }, after_attributes: { [trigger.attribute]: sample.after } };
        }
        return base;
      }),
    };
    this.dispatchEvent(new CustomEvent("simulate-rule", { detail: input, bubbles: true, composed: true }));
  }

  private set(index: number, patch: Partial<Sample>) {
    this.samples = this.samples.map((sample, position) => position === index ? { ...sample, ...patch } : sample);
    this.dispatchEvent(new CustomEvent("clear-replay", { bubbles: true, composed: true }));
  }

  protected render() {
    if (!this.triggers.length) return html`<p>Add a trigger to run a dry run.</p>`;
    return html`<h3>Dry-run Rule</h3>
      <p>Enter synthetic signals in time order. Conditions use current HA states unless you enter an override. The report lists any matching cameras and planned actions.</p>
      <form @submit=${this.submit}>
        <div class="grid"><label class="field">Start time (ISO 8601, optional)<input name="start" maxlength="40" placeholder="2026-12-03T18:00:00Z"></label>
        <label class="field">Run through second<input name="until" type="number" min="0" max="86400" value="60" required></label></div>
        ${this.samples.map((sample, i) => {
          const trigger = this.triggers[sample.trigger - 1];
          return html`<fieldset><legend>Signal ${i + 1}</legend><div class="grid">
            <label class="field">Source trigger<select @change=${(e: Event) => this.set(i, { trigger: Number((e.target as HTMLSelectElement).value) })}>
              ${this.triggers.map((item, index) => html`<option value=${index + 1} .selected=${sample.trigger === index + 1}>${index + 1}. ${item.label || item.ref?.entity_id || item.event_type || "Unconfigured"}</option>`)}</select></label>
            <label class="field">Offset seconds<input type="number" min="0" max="86400" .value=${String(sample.at)} required @change=${(e: Event) => this.set(i, { at: Number((e.target as HTMLInputElement).value) })}></label>
            ${trigger?.kind === "bus" ? "" : html`
              ${trigger?.kind === "event" ? "" : html`<label class="field">Before<input maxlength="255" .value=${sample.before} @change=${(e: Event) => this.set(i, { before: (e.target as HTMLInputElement).value })}></label>`}
              <label class="field">${trigger?.kind === "event" ? "Event value" : "After"}<input maxlength="255" .value=${sample.after} @change=${(e: Event) => this.set(i, { after: (e.target as HTMLInputElement).value })}></label>`}
            </div>${this.samples.length > 1 ? html`<button type="button" @click=${() => { this.samples = this.samples.filter((_, n) => n !== i); }}>${icon("minus-circle-outline")}Remove signal ${i + 1}</button>` : ""}</fieldset>`;
        })}
        ${this.conditionRefs.length ? html`<details><summary>Override condition states</summary>${this.conditionRefs.map((ref) => html`<label class="field">${ref.entity_id}<input maxlength="255" placeholder="Use current state" @change=${(e: Event) => { this.overrides = { ...this.overrides, [ref.id]: (e.target as HTMLInputElement).value }; }}></label>`)}</details>` : ""}
        <div class="buttons"><button type="button" ?disabled=${this.samples.length >= 16} @click=${() => { this.samples = [...this.samples, emptySample()]; }}>${icon("plus-circle-outline")}Add signal</button>
        <button class="primary" type="submit" ?disabled=${this.busy || this.samples.some((item) => item.trigger > this.triggers.length)}>${icon("play-circle-outline")}Run dry run</button></div>
      </form>
      ${this.result ? html`<section aria-label="Dry-run results"><h3>Simulated results</h3>${this.result.results.map((entry) => html`<article class="card">
        <p>+${entry.offset}s · <strong>${entry.status.replaceAll("_", " ")}</strong></p>
        ${entry.sources?.length ? html`<p>Signals: ${entry.sources.map((row) => row.label).join(", ")}</p>` : ""}
        ${entry.conditions?.length ? html`<ul>${entry.conditions.map((row) => html`<li>${row.input}: ${row.result}</li>`)}</ul>` : ""}
        ${entry.planned ? html`<p>Planned capture: ${entry.planned.capture} for ${entry.camera_ids?.length ?? 0} camera(s). Planned destinations: ${entry.planned.destinations.join(", ") || "None"}. Scripts: ${entry.planned.scripts.join(", ") || "None"}.</p>` : ""}
      </article>`)}</section>` : ""}`;
  }
}

if (!customElements.get("ha-cem-rule-replay")) customElements.define("ha-cem-rule-replay", RuleReplay);
