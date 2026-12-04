import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const version = process.argv[2];
if (!["2026.10.4", "2026.12.0"].includes(version)) throw new Error("Specify a declared Core target version");
const root = new URL(`../../.ha-cem-dev/core-${version}/`, import.meta.url);
if ((await readFile(new URL("DISPOSABLE_ONLY", root), "utf8")).trim() !== "HA-CEM Disposable M0") {
  throw new Error("Disposable configuration marker missing");
}
const origin = "http://127.0.0.1:18123";
const clientId = `${origin}/`;
const password = () => randomBytes(32).toString("base64url");

async function json(path, data, token) {
  const response = await fetch(`${origin}${path}`, {
    method: data === undefined ? "GET" : "POST", redirect: "error",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  if (!response.ok) throw new Error(`Disposable API ${path}: HTTP ${response.status}`);
  return response.json();
}

async function exchange(code) {
  const response = await fetch(`${origin}/auth/token`, {
    method: "POST", redirect: "error",
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId }),
  });
  if (!response.ok) throw new Error(`Disposable token exchange: HTTP ${response.status}`);
  return response.json();
}

async function command(token, payload) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`${origin.replace("http", "ws")}/api/websocket`);
    const timer = setTimeout(() => { socket.close(); reject(new Error("Disposable WebSocket timeout")); }, 15_000);
    socket.addEventListener("error", () => { clearTimeout(timer); reject(new Error("Disposable WebSocket failed")); });
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.type === "auth_required") socket.send(JSON.stringify({ type: "auth", access_token: token }));
      if (message.type === "auth_ok") socket.send(JSON.stringify({ id: 1, ...payload }));
      if (message.type === "auth_invalid" || message.id === 1) {
        clearTimeout(timer); socket.close();
        if (message.success === true) resolve(message.result);
        else reject(new Error(`Disposable WebSocket command failed: ${payload.type}`));
      }
    });
  });
}

const onboarding = await json("/api/onboarding");
if (!Array.isArray(onboarding) || !onboarding.some((step) => step.step === "user" && !step.done)) {
  throw new Error("Refusing bootstrap: expected a fresh disposable instance with no owner");
}
const adminPassword = password();
const owner = await json("/api/onboarding/users", {
  name: "Synthetic administrator", username: "synthetic_admin", password: adminPassword,
  client_id: clientId, language: "en",
});
const admin = await exchange(owner.auth_code);
const config = await json("/api/config", undefined, admin.access_token);
if (config.location_name !== "HA-CEM Disposable M0" || config.version !== version) {
  throw new Error("Disposable instance identity/version mismatch");
}
const reader = await command(admin.access_token, {
  type: "config/auth/create", name: "Synthetic reader", group_ids: ["system-read-only"],
});
const readerPassword = password();
await command(admin.access_token, {
  type: "config/auth_provider/homeassistant/create", user_id: reader.user.id,
  username: "synthetic_reader", password: readerPassword,
});
const login = await json("/auth/login_flow", {
  client_id: clientId, handler: ["homeassistant", null], redirect_uri: `${origin}/?auth_callback=1`,
});
const result = await json(`/auth/login_flow/${login.flow_id}`, {
  client_id: clientId, username: "synthetic_reader", password: readerPassword,
});
if (result.type !== "create_entry") throw new Error("Synthetic reader login failed");
const readerAuth = await exchange(result.result);
await writeFile(new URL("session.json", root), JSON.stringify({
  admin, reader: readerAuth, adminPassword, readerPassword,
}), { mode: 0o600 });
console.log(`Created synthetic accounts in disposable Core ${version}; secrets saved only in ignored local session.json`);
