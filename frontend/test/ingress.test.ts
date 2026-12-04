import { afterEach, expect, it } from "vitest";
import { panelHref } from "../src/ingress";

afterEach(() => document.querySelector("ha-cem-panel[data-ingress]")?.remove());

it("keeps exact history paths inside the active ingress session", () => {
  const event = "/event/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa?frame=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
  expect(panelHref(event)).toBe(`/ha-cem${event}`);
  const panel = document.createElement("ha-cem-panel");
  panel.dataset.ingress = "/api/hassio_ingress/disposable-session";
  document.body.append(panel);
  expect(panelHref(event)).toBe(`/api/hassio_ingress/disposable-session${event}`);
  expect(panelHref("")).toBe("/api/hassio_ingress/disposable-session/");
  panel.dataset.ingress = "//example.invalid/";
  expect(panelHref(event)).toBe(`/ha-cem${event}`);
});
