# HA Camera Event Manager — Codex handoff

HA Camera Event Manager provides discovery, a Monitoring Profile Wizard, rule evaluation, event capture, a private archive, notification controls and passive health in the native Home Assistant sidebar. Administrators can review events, check retention and request budgets, and inspect camera, host and provider status by site. Version 0.9.3 adds the optional HAOS App bridge. See the [HAOS App installation and migration guide](docs/HAOS_APP_MIGRATION.md) for automatic App updates through the App Store. Start with `AGENTS.md`, `CODEX_START.md` and `PROGRESS.md`.

Standalone HAOS App version `0.9.4` is a local release candidate. It uses
Home Assistant Ingress for **Open Web UI** and **Show in sidebar**. See the
[standalone install and migration steps](docs/HAOS_APP_MIGRATION.md#standalone-app-094-or-later).

## Source of truth
`PROJECT_SPECIFICATION.md` is the latest Google Docs specification exported and normalized into Markdown. Real installation-specific entity IDs were replaced with synthetic examples for repository use. The original source stays in Google Drive. Module documents preserve relevant source sections plus clearly identified proposed engineering details; they are not claims of implemented functionality. User-approved feature requirements prevail. Full specification and roadmap are authoritative; for M3 exact event links require a minimal persistent event/frame index before M4 completes the gallery, a sequencing clarification. Verify the exact HA version, official APIs and actual device capabilities in M0. Do not assume compatibility based on the spec's vendor model examples or dated references.

## Start here
- `AGENTS.md` — repository-level Codex instructions
- `CODEX_START.md` — initial paste-ready prompt
- `PROJECT_SPECIFICATION.md` — complete requirements
- `DEVELOPMENT_ROADMAP.md`, `tasks/` — milestone work orders with stop gates
- `ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, `UI_WIZARD_DESIGN.md`, `NOTIFICATION_ENGINE.md`, `CAMERA_ADAPTERS.md`, `SECURITY_DESIGN.md`, `TEST_PLAN.md`, `INSTALLATION.md` — detailed design and acceptance
- `PROGRESS.md`, `CHANGELOG.md` — development tracking

The GUI config flow adds the admin-only panel automatically. Discovery includes every same-device entity domain, related-device suggestions, external entities and registered notification destinations. M3 adds a private event index, exact frame links, explicit native and script capture, CAM16 Classic payloads, HA SMTP attachments and persistent pauses. The project is distributed under the [MIT License](LICENSE). The original `MANIFEST.json` and ZIP describe the documentation handoff.

## M0 build and evidence

See [`docs/M0_ACCEPTANCE.md`](docs/M0_ACCEPTANCE.md) for portable build commands, isolated HA fixture setup, the tested WSL Core development workflow, optional container configuration, browser/restart checks and rollback. [`docs/HA_COMPATIBILITY.md`](docs/HA_COMPATIBILITY.md) records source evidence and the tested HA 2026.10.4 minimum / 2026.12.0 stable target (HA requires Python >=3.14.2; tested with 3.14.4). [`docs/M0_EVIDENCE.md`](docs/M0_EVIDENCE.md) summarizes actual results and screenshot locations. [`docs/decisions/0001-m0-foundation.md`](docs/decisions/0001-m0-foundation.md) explains lifecycle, authorization and dependency decisions.

With Node 24/npm and a development Python installed: `npm ci --prefix frontend --ignore-scripts`, `npm run check --prefix frontend`, then install `requirements-dev.txt` into a venv and run `python -m pytest -q` plus Ruff. HA fixture dependencies belong in a separate Linux/Python 3.14 venv. The static route serves code only; no event media is public. Production is untouched.

## Current gate

The [M6 release runbook](docs/M6_ACCEPTANCE.md) covers the numbered package, private archive backup and disposable verification. Read [PROGRESS.md](PROGRESS.md) for verified results. Android Companion over LAN and Cloudflare and real-device checks remain open.
