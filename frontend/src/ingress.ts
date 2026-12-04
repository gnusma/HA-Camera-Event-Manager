import type { HaCemPanel } from "./ha-cem-panel";
import type { HomeAssistant } from "./types";

const INGRESS = /^\/api\/hassio_ingress\/[a-zA-Z0-9_-]+$/;
const VIEW = /^(?:\/[a-z][a-z-]*(?:\/[a-f0-9]{32})?\/?)?$/;

export function ingressPrefix(): string | undefined {
  const ingress = document.querySelector<HTMLElement>("ha-cem-panel[data-ingress]")?.dataset.ingress;
  return ingress && INGRESS.test(ingress) ? ingress : undefined;
}

export function panelHref(path: string): string {
  const ingress = ingressPrefix();
  return ingress ? `${ingress}${path || "/"}` : `/ha-cem${path}`;
}

export function sendToHomeAssistant(type: string): void {
  window.parent.postMessage({ type }, location.origin);
}

export function showLiveView(origin: HTMLElement, entityId: string): void {
  if (!/^camera\.[a-z0-9_]+$/.test(entityId)) return;
  const event = new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true });
  if (window.parent === window) origin.dispatchEvent(event);
  else window.parent.document.querySelector("home-assistant")?.dispatchEvent(event);
}

type Session = { id: string; ready: boolean; revision: number };

export function mountIngress(panel: HaCemPanel, prefix: string): () => void {
  if (!INGRESS.test(prefix)) return () => undefined;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let unsubscribe: (() => void) | undefined;
  let lastParentTarget: string | undefined;
  const fetchJson = async (path: string, method = "GET", parameters?: unknown) => {
    const response = await fetch(`${prefix}/${path}`, {
      method, signal: controller.signal, credentials: "same-origin", redirect: "error",
      headers: method === "POST" ? { "Content-Type": "application/json", "X-HA-CEM-Request": "1" } : {},
      body: method === "POST" ? JSON.stringify(parameters ?? {}) : undefined,
    });
    if (!response.ok) throw new Error(`Camera Event Manager returned HTTP ${response.status}`);
    return response.json();
  };
  const syncLocation = () => {
    const path = location.pathname.slice(prefix.length).replace(/\/$/, "");
    if (VIEW.test(path)) panel.route = { prefix, path };
  };
  window.addEventListener("popstate", syncLocation, options);
  window.addEventListener("location-changed", syncLocation, options);
  window.addEventListener("message", (event: MessageEvent) => {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.type !== "home-assistant/properties") return;
    panel.narrow = event.data.narrow === true;
    const route = event.data.route?.path;
    if (typeof route !== "string") return;
    const [path] = route.split("?", 1);
    if (!VIEW.test(path)) return;
    const target = `${prefix}${path || "/"}${window.parent.location.search}`;
    if (target === lastParentTarget) return;
    const initial = lastParentTarget === undefined;
    lastParentTarget = target;
    if (initial && (!path || path === "/")) return;
    if (target !== location.pathname + location.search) {
      history.replaceState(null, "", target);
      syncLocation();
    }
  }, options);
  syncLocation();
  if (window.parent !== window) sendToHomeAssistant("home-assistant/subscribe-properties");

  const start = async () => {
    const initial: Session = await fetchJson("session");
    const user = { id: initial.id, is_admin: true };
    const connection: NonNullable<HomeAssistant["connection"]> = {
      async subscribeEvents(callback) {
        let last = initial;
        let polling = false;
        const timer = window.setInterval(async () => {
          if (document.hidden || polling) return;
          polling = true;
          try {
            const current: Session = await fetchJson("session");
            if (current.ready !== last.ready || current.revision !== last.revision) callback(current);
            last = current;
          } catch { /* Refresh discovery remains available when the connection resumes. */ }
          finally { polling = false; }
        }, 6000);
        unsubscribe = () => clearInterval(timer);
        return unsubscribe;
      },
    };
    if (!controller.signal.aborted) panel.hass = {
      user, connection,
      callApi: (method, path, parameters) => fetchJson(`api/${path}`, method, parameters),
    };
  };
  void start().catch(() => {
    if (!controller.signal.aborted) panel.showIngressError();
  });
  return () => { controller.abort(); unsubscribe?.(); };
}
