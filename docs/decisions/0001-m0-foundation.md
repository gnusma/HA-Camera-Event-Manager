# ADR 0001: M0 native panel and compatibility boundary

Date: 2026-12-03. Status: implemented; actual M0 checks pass on both declared targets; human review pending.

## Decision

Use the native `panel_custom.async_register_panel` API, not an external app,
dashboard card or iframe. One GUI config entry registers `/ha-cem` with the
Camera Event Manager title and `mdi:cctv` icon. The custom element receives HA's
`hass`, `narrow`, `route` and `panel` properties. It bundles its own Lit runtime
and uses the native authenticated `hass.callApi` client. Wizard navigation at
`/ha-cem/wizard` is a scope preview only, satisfying the M0 navigation spike
without implementing M1 discovery or drafts.

The proposed minimum is HA Core 2026.10.4; the current stable acceptance target
is 2026.12.0. Both require Python >=3.14.2. These are source-checked targets,
not a blanket compatibility promise. Actual M0 browser and restart tests now pass
on both targets. See [compatibility evidence](../HA_COMPATIBILITY.md).
The available fixture package pins 2026.10.4. Keep that environment separate
from stable-container acceptance; do not force incompatible dependency pins.

## Lifecycle and authorization

- `async_setup` registers exactly one public **code file** and one authenticated
  admin-only status view for the HTTP application's lifetime. HA has no supported
  unregister API for those routes. Neither route contains user data. No private
  router mutation is used. Static code remains fetchable after entry removal.
- `async_setup_entry` rejects an occupied route or second active entry, registers
  the panel and only then marks availability. Repeated setup of the same active
  entry is idempotent. It never replaces another integration's panel.
- `async_unload_entry` clears availability and removes the owned sidebar panel.
  The status endpoint returns 503 `not_loaded` after unload. Reload reuses the
  existing HTTP routes and registers the panel once. Restart creates a new HTTP
  app and reloads the durable HA config entry.
- The panel uses `require_admin=True`. This filters panel metadata in HA's
  `get_panels`, but is not sufficient authorization on its own. The status view
  separately sets `requires_auth=True` and uses HA's `@require_admin` decorator.
  The frontend hides content for non-admins as a UX measure only.
- There are no custom WebSocket commands, listeners, timers, workers, actions or
  device probes in M0. No user-data routes need fine-grained RBAC yet.

## Persistence, dependencies and rollback

Config flow version 1/minor 1 stores no options, secrets, paths or profiles.
HA owns config-entry persistence. No existing data migrations are needed. Do not
introduce empty domain packages, SQLite or media stores until their milestone;
M3 must implement durable event/frame identity before notification deep links.
Blocking asset existence checks run in HA's executor; static registration uses
the async API. The integration declares no pip requirements.

Lit is the only frontend runtime dependency. Vite produces one bundled ES module;
TypeScript, ESLint, Vitest/Happy DOM and Playwright provide development checks and
the real-HA browser harness. Pin direct versions and commit the npm lockfile.
Portable pytest/Ruff checks run without HA; HA fixtures require Linux/Python 3.14.
The generated JavaScript and third-party notices are included in the installable
folder and checked for reproducible output in CI. The postbuild script copies
the pinned Lit dependency licenses. No license for this project is selected or implied.

Rollback in the disposable instance: remove the HA-CEM config entry in Settings,
confirm the sidebar disappears and the API returns 503, then stop the container
with `docker compose down` (no volume deletion). To remove process-lifetime routes,
restart without the integration files. There is no event, media or Recorder data
to migrate. Production installation and migration require separate approval.

## Alternatives and limits

Serving a non-sensitive bundle through an exact static path is preferable to
private HTTP router manipulation or token-bearing module URLs. The authenticated
status response is deliberately tiny, so no entity permissions are inferred.
The Python panel APIs are HA integration APIs, not a separately versioned public
package contract; keep them isolated in `panel.py` and recheck each HA upgrade.
Actual browser, restart and permission tests passed in the isolated WSL development
instances. See [test evidence](../M0_EVIDENCE.md). M1 still requires human M0 review.
