# Development progress

Checkpoint 2026-12-04. **GitHub Release 0.9.2 is published under MIT and Marketplace shows it as available. Site acceptance remains pending.** Earlier entries are preserved as history.

| Milestone | Status | Evidence |
|---|---|---|
| M0 | OWNER APPROVED | Native panel, authenticated access, reload, removal and restart verified on both Core targets |
| M1 | OWNER APPROVED | Passive discovery, Quick and Advanced Wizard, disabled drafts and restart persistence verified on both disposable Core targets |
| M2 | OWNER APPROVED | Typed rules, replay, staged commit, evaluation modes, and actual browser/restart results on both targets |
| M3 | DISPOSABLE TESTS PASS / ANDROID GATE PENDING | Native and script capture, exact JPEG links, SMTP TLS MIME delivery and restart-safe pauses |
| M4 | DISPOSABLE TESTS PASS / OWNER APPROVED NEXT PHASE | Private archive migration, native gallery and Storage views, confirmed cleanup and restart recovery |
| M5 | DISPOSABLE TESTS PASS / OWNER APPROVED NEXT PHASE | Passive health, power telemetry, quiet hours, persistent request budgets and sites |
| M6 | 0.9.2 PUBLISHED / SITE ACCEPTANCE OPEN | Numbered release verified in Marketplace. ZIP, backup/restore and rollback verified on disposable Core. |

## Current task

Verify the published 0.9.2 package in a disposable Core and complete the
site acceptance checks when a separate test installation is available.
Post-v1 work remains deferred. The original M0 plan follows as history.

## Assumptions and implementation plan (2026-12-03)

- Proposed minimum HA Core 2026.10.4 and current stable target 2026.12.0, Python >=3.14.2, based on version-tagged official source and PyPI metadata. Runtime support is unverified until disposable tests pass.
- Single GUI config entry, native `panel_custom.async_register_panel`, route `/ha-cem`, admin-only status API. Isolate HA registration in a compatibility adapter. Serve only bundled non-sensitive JavaScript as static content.
- No discovery, cameras, media, SQLite, notifications, event engine, activation or device actions in M0. Wizard entry/navigation is a clearly labeled M0 scope preview, with no draft or runtime functionality.
- Build TypeScript/Lit locally; add pinned developer dependencies, CI, portable repository checks, HA fixture tests, disposable container configuration and browser acceptance instructions.
- Verify lint/format, manifest/translations, frontend type/build/component tests and asset reproducibility. HA tests must exercise setup/reload/unload, duplicate prevention, route collision and admin/anonymous denial. Browser evidence in actual HA remains mandatory.
- Host has Windows, Node 24 and bundled Python 3.12.14; Docker is absent and WSL is not installed. Do not install system virtualization or use production as a fallback. Record actual HA acceptance BLOCKED if no supported disposable runtime is available.
- License remains undecided. No Git init, commits, pushes, publication or production installation is part of this task.

## Evidence log template
Date / milestone / environment / commands and actual results / changed files / decisions / failures or blockers / rollback / next gate / review status.

## Implementation decisions — 2026-12-03 / M0

1. Read `AGENTS.md`, `README.md`, `CODEX_START.md`, the full specification and
   roadmap, architecture, API/security/test/install docs and the M0 work order.
   Preserve authoritative requirements and original handoff files. Compared the
   final documents against the original ZIP to enumerate modifications below.
2. Isolate HA panel compatibility in `panel.py`. Automatically register a real
   native custom panel at `/ha-cem` titled Camera Event Manager with `mdi:cctv`.
   Use no iframe, dashboard, external service, resource edits or extra server.
   The actual-HA gate is not claimed passed from this code.
3. Use a GUI-only singleton config flow, version 1/minor 1, stable unique ID
   `ha_cem`, `single_config_entry` and empty validated configuration. No storage
   selection, drafts, discovery or monitoring is implemented ahead of M1.
4. Require admin in panel metadata and independently in the authenticated
   `GET /api/ha_cem/status` view. The response is versioned and contains no entity,
   user, path, device or network information. No arbitrary commands, actions,
   filesystem input or HTTP destinations are accepted. Diagnostics use a fixed
   safe field allowlist and tolerate failed/unloaded setup.
5. Register one exact public static **JavaScript code file** and the protected
   view once per HTTP process. Supported route-unregister APIs were not found;
   no private router internals are changed. Entry unload removes the sidebar and
   makes the status view return 503 `not_loaded`. Static code remains available
   until process exit. Reload reuses HTTP routes, avoiding duplicates. Reject
   second entries and occupied routes; never overwrite another panel. Restart
   should reconstruct from HA's config entry, but actual restart is NOT RUN.
6. Use TypeScript/Lit with bundled runtime, HA theme variables, responsive layout,
   connection/loading/safe-error/refresh states, HA menu event, unknown-route
   messaging and `/ha-cem/wizard` navigation. All 12 Wizard steps are explicitly
   a scope preview; no Save/Activate actions or persistence claims exist.
7. Pin npm direct versions and lock transitive versions. Add ESLint, TypeScript,
   Vitest/Happy DOM, Vite and Playwright for the required lint/build/test harness.
   Lit is the sole runtime dependency. Generate third-party notices for the
   four bundled browser Lit packages; do not select a project license. The
   integration itself declares no pip dependencies. No empty future domain
   packages, SQLite/media stores, workers, tasks or listeners are introduced.
8. Use separate portable Python and HA test dependencies. Core's current schema
   library is `probatio`, not older `voluptuous` examples. The fixture package
   currently pins Core 2026.10.4 and cannot certify 2026.12.0. Do not force that
   conflicting dependency combination. Browser acceptance uses the official HA
   container independently. CI has portable and minimum-version fixture jobs;
   it is defined but not executed or published.
9. Prepare disposable config only under ignored `.ha-cem-dev/config`, refuse
   overwrite/reparse points, bind container traffic to loopback port 18123 and
   use an internal container network. No production path, host network, hardware
   mount, automatic network scanning, camera requests or notification action.
   No container could be started on this host. Do not install system
   virtualization or use production as a fallback.

See `docs/decisions/0001-m0-foundation.md` for rationale and tradeoffs.

## Home Assistant API compatibility check

**PASS — source inspection only. Runtime compatibility remains UNVERIFIED.**

- Official PyPI metadata and version-tagged `pyproject.toml` select Core
  2026.10.4 as proposed minimum and 2026.12.0 as current stable target; both
  require Python >=3.14.2. The production version is unknown and was not queried.
- Downloaded/read both tags' panel registrar, frontend panel lifecycle, HTTP
  server/decorators, view, registry and service-registry sources using PowerShell
  `Invoke-WebRequest` against `raw.githubusercontent.com/home-assistant/core`.
  Confirmed `async_register_panel`, its native-panel options,
  `async_panel_exists`, `async_remove_panel`, `async_register_static_paths`,
  `HomeAssistantView`, `require_admin`, registry access and `async_services`.
- Read official Config Flow, Custom Panels, WebSocket, registry, async-static-path
  migration and Companion attachment/action documentation. Native media auth
  headers and Companion routes remain design references, not tested HA-CEM
  features. M0 serves no media. Vendor/SMTP/phone/tunnel behavior is UNVERIFIED.
- Inspected the official frontend menu component's `hass-toggle-menu` event;
  actual target-browser menu operation remains pending.
- Exact source/documentation links and version limits are recorded in
  `docs/HA_COMPATIBILITY.md`. No support beyond inspected targets is claimed.

## Development environment established

- Workspace: `E:\_Code\HA Camera Event Manager`, Windows/PowerShell; Node
  24.22.3 and app-bundled Python 3.12.14.
- Created the ignored local `.venv` with the bundled Python executable at
  `C:\Users\ibkr\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe`.
  Installed only pinned portable development requirements there.
- No npm command was installed. Downloaded npm 12.2.3's public registry archive
  to `.tools/npm.tgz`, extracted to `.tools/npm`, and invoked its CLI with Node.
  Subsequent npm dependencies are local to `frontend/node_modules`. No system
  package manager, Python installation or PATH setting was changed permanently.
- Ran `scripts/prepare-dev.ps1`: generated only synthetic disposable YAML and a
  marker. Re-running correctly refused an existing config and left its SHA-256
  unchanged. No container was started and no HA credentials were created.
- Initial `git status --short` reported no Git repository. Git metadata later
  appeared in the workspace; final inspection has no commits or remotes and all
  source files are untracked. No `git init`, commit, remote, push or publication
  command was issued by this implementation. Original ZIP and `MANIFEST.json`
  remain unchanged; their checksums describe only the original handoff.

## Test results and exact commands

All commands below ran from the project root on 2026-12-03 unless marked NOT RUN.
`node .tools/npm/bin/npm-cli.js` is the session's local replacement for `npm`.

| Command/check | Actual output/result | Status |
| --- | --- | --- |
| `node .tools/npm/bin/npm-cli.js ci --prefix frontend --ignore-scripts` | Installed 147 packages from lockfile; audited 148, 0 vulnerabilities at execution | PASS |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` | ESLint clean; TypeScript clean; Vitest 1 file / **7 tests passed**; Vite 9 modules, 24.70 kB ES module (8.50 kB gzip); postbuild notices generated | PASS |
| `.venv/Scripts/python.exe -m pytest -q` | **4 passed**; distribution/translation/asset/notices, forbidden artifacts, source AST/compile, lockfile contracts | PASS — portable only |
| `.venv/Scripts/python.exe -m ruff check custom_components tests` | `All checks passed!` | PASS |
| `.venv/Scripts/python.exe -m ruff format --check custom_components tests` | `10 files already formatted` | PASS |
| `.venv/Scripts/python.exe -m compileall -q custom_components scripts tests` | Exit 0; no syntax errors | PASS on Python 3.12, not an HA import test |
| `.venv/Scripts/python.exe -m pip check` | `No broken requirements found.` | PASS — portable venv only |
| `node .tools/npm/bin/npm-cli.js audit --prefix frontend --json` | 0 known vulnerabilities at execution | PASS — not a general security guarantee |
| Rebuild with `node .tools/npm/bin/npm-cli.js run build --prefix frontend`; compare `Get-FileHash -Algorithm SHA256` before/after for bundle and notices | Both generated outputs byte-identical on this host | PASS — local reproducibility only |
| `node .tools/npm/bin/npm-cli.js exec --prefix frontend -- playwright test --config frontend/playwright.ha.config.ts --list` | Lists 1 actual-disposable-HA test | PASS — collection only, browser NOT RUN |
| `./scripts/prepare-dev.ps1` | `Prepared .ha-cem-dev/config. No container was started.` | PASS |
| Re-run prepare script inside expected-error assertion and compare `Get-FileHash` before/after | `PASS: existing disposable config refused`; `PASS: config hash unchanged` | PASS |
| `git check-ignore` for venv, npm bootstrap, disposable YAML, node_modules, test screenshots | All five paths are ignored | PASS |
| `rg -n` with private-key, API-key, JWT and credential-in-URL patterns over integration, frontend source/tests/scripts, Python tests, scripts, workflow and compose files | No matches; generated dependencies and original handoff archive not scanned | PASS — limited high-signal source check, no history claim |
| `.venv/Scripts/python.exe -m pytest tests/ha -q` | Collection error: `ModuleNotFoundError: No module named 'homeassistant'`; no HA tests ran | BLOCKED |
| `docker --version` | Command not recognized | BLOCKED |
| `wsl --list --verbose` / `wsl --list --quiet` | Windows Subsystem for Linux is not installed | BLOCKED |
| `docker compose config`, container boot, browser harness, actual restart/theme/sidebar/auth acceptance | No supported disposable HA runtime available | NOT RUN / BLOCKED |
| CI, HA OS, Android Companion, LAN/tunnel, SMTP, cameras, media and performance | No execution or support claim | NOT RUN |

The seven HA fixture tests cover native lifecycle, singleton flow, duplicate/route
collision prevention, admin/unloaded status, non-admin/anonymous denial and
server-side `get_panels` filtering. They are **unexecuted tests**, not evidence
of actual HA behavior. The browser harness requires real synthetic admin/reader
tokens, validates the reader is authenticated, uses a fixed loopback URL and
synthetic instance/version guards, and disables traces/videos. It creates/removes
only the disposable HA-CEM entry. It does not replace manual restart testing.

Final local reproducibility fingerprints (SHA-256):

- Bundle: `422efa738788af2eba3cf47570a9e279c933beed21010fb80ca1f04c5e50d2de`.
- Third-party notices: `18c3e2ae47f9ee4c5aa8bd3b104dfee9df618ad549fcb8b3e160c32cef227c2b`.

### Corrected issues encountered

- Initial `npm run check` assumed an npm executable on PATH. The check runner now
  uses the invoking npm CLI through Node, supporting the local Windows bootstrap.
- Strict TypeScript caught a synthetic mock return type mismatch; the frontend
  boundary now accepts `Promise<unknown>` and validates the response schema.
- Ruff caught an unused import and long test lines; corrected/formatted and rerun.
- The first disposable-preparation script had an invalid comment terminator;
  fixed before any config was written, then setup and refusal checks passed.
- The first third-party notice generator attempted a license file absent from
  the server-only SSR package. Restricted notices to the four actually bundled
  browser runtime packages; postbuild and package tests now pass.

## Modified and added files

Modified original handoff files (compared with the original ZIP): `.gitignore`,
`README.md`, `ARCHITECTURE.md`, `API_SPECIFICATION.md`, `SECURITY_DESIGN.md`,
`INSTALLATION.md`, `TEST_PLAN.md`, `CHANGELOG.md`, `tasks/M0_FOUNDATION.md`,
`PROGRESS.md`. `AGENTS.md`, `CODEX_START.md`, `PROJECT_SPECIFICATION.md`,
`DEVELOPMENT_ROADMAP.md` and M1–M6 task requirements remain unchanged.

Added integration files:

- `custom_components/ha_cem/__init__.py`
- `custom_components/ha_cem/const.py`
- `custom_components/ha_cem/models.py`
- `custom_components/ha_cem/panel.py`
- `custom_components/ha_cem/api.py`
- `custom_components/ha_cem/config_flow.py`
- `custom_components/ha_cem/diagnostics.py`
- `custom_components/ha_cem/manifest.json`
- `custom_components/ha_cem/strings.json`
- `custom_components/ha_cem/translations/en.json`
- `custom_components/ha_cem/services.yaml`
- `custom_components/ha_cem/frontend/ha-cem-panel.js` (generated, distributable)
- `custom_components/ha_cem/THIRD_PARTY_NOTICES.txt` (generated, distributable)

Added frontend/build/test files:

- `frontend/package.json`, `frontend/package-lock.json`, `frontend/tsconfig.json`
- `frontend/vite.config.ts`, `frontend/eslint.config.mjs`
- `frontend/src/types.ts`, `frontend/src/ha-cem-panel.ts`
- `frontend/scripts/check.mjs`, `frontend/scripts/licenses.mjs`
- `frontend/test/panel.test.ts`
- `frontend/playwright.ha.config.ts`, `frontend/ha-test/native-panel.spec.ts`
- `pyproject.toml`, `requirements-dev.txt`, `requirements-ha-test.txt`
- `tests/portable/test_distribution.py`
- `tests/ha/conftest.py`, `tests/ha/test_foundation.py`
- `.github/workflows/checks.yml`, `compose.yaml`, `scripts/prepare-dev.ps1`
- `docs/decisions/0001-m0-foundation.md`, `docs/HA_COMPATIBILITY.md`,
  `docs/M0_ACCEPTANCE.md`

Ignored local outputs: `.venv/`, `.tools/`, `frontend/node_modules/`,
`.ha-cem-dev/`, Python/pytest/Ruff caches. No actual media, credentials, phone
targets, installation entity IDs or production configuration were added.

## Blockers, limitations and next gate

**M0 acceptance remains BLOCKED, not passed.** The current host cannot run either
HA target: Python 3.12.14 is below the required >=3.14.2, Docker is absent and WSL
is not installed. No real native-sidebar screenshot, login test, permission test,
reload/unload or restart observation can be honestly reported yet. Complete the
two-version fixture/container/manual procedure in `docs/M0_ACCEPTANCE.md` and
record results here before acceptance. Fix any actual-HA failures within M0.

The panel registration API is isolated and source-checked, not a forward-version
compatibility guarantee. The manifest currently links to official panel docs
because no project documentation URL/remote is approved; replace it before any
release. Project licensing and production deployment type/version remain open.
Frontend narrow-viewport tests do not establish Android Companion compatibility.
No future feature is claimed supported from this foundation.

## Migration, rollback and review

No user configuration migration is needed: new config-entry schema 1/minor 1,
no database, media, profile, rule or secret data. Remove the integration entry in
the **disposable** HA Settings UI to unload it; the panel should disappear and
the protected status endpoint should return 503. Stop with `docker compose down`
without volume deletion. Restart without the integration files if removing the
process-lifetime static/view routes is required. Preserve ignored config for
inspection. No production or existing CAM16 change exists to roll back.

Next gate: execute real disposable HA acceptance on both declared targets, attach
redacted evidence, resolve blockers and obtain human M0 review. **Stop here; do
not implement M1 until that gate is satisfied and reviewed.**

## WSL installation continuation — 2026-12-03

The user explicitly authorized installing WSL on this system and continuing M0.
That authorization supersedes the earlier decision not to install system
virtualization. Production HA remains outside scope; M1 is still gated.

### Preflight and installation attempt

- Re-read repository instructions, M0 task, acceptance procedure and blockers.
  Windows build 26100 and a present hypervisor were detected. The current process
  has a filtered administrator token (medium integrity), so installation needs
  Windows UAC elevation. WSL package/service is not currently installed; neither
  standard reboot-required registry marker was present before the attempt.
- Consulted Microsoft's official WSL install and basic-command documentation:
  `https://learn.microsoft.com/en-us/windows/wsl/install` and
  `https://learn.microsoft.com/en-us/windows/wsl/basic-commands`.
- `wsl --install --distribution Ubuntu --no-launch --web-download` and then
  `wsl --install` both exited 1 with "The Windows Subsystem for Linux is not
  installed" rather than starting installation in the filtered process.
- Prepared ignored `.tools/install-wsl.ps1`, which verifies administrator status,
  runs only `wsl.exe --install --no-distribution --web-download`, saves its output
  and result under `.tools/`, and never reboots Windows automatically.
- Launched that script with `Start-Process -Verb RunAs -WindowStyle Hidden`.
  Windows `consent.exe` is present and the launch is waiting for UAC approval.
  At this checkpoint no installer result or log exists, so installation has not
  been confirmed started or completed. User interaction with the Windows prompt
  is required; no privilege or consent bypass was attempted.

### Resume point

After UAC approval, inspect `.tools/wsl-install-result.json` and
`.tools/wsl-install.log`, then run `wsl --version`, `wsl --status` and
`wsl --list --verbose`. If Windows reports a reboot requirement, record it and
ask the user to restart at a suitable time; do not force a system restart.
Once WSL 2 works, install/initialize a disposable Linux distribution, establish
the required Python runtime and separate test environments, run the seven real
HA fixture tests, then continue actual native-sidebar acceptance. No current
HA runtime test status has changed yet. Production HA remains untouched.

### Final result of this attempt

The elevated launch subsequently failed: `Start-Process` reported **"The operation
was canceled by the user."** No elevated installer process ID, installation log
or result file was produced. The Windows consent process exited. WSL is **not
installed** by this attempt, and the HA tests remain BLOCKED. Do not retry UAC
automatically or bypass it. To unblock, the user must complete normal Windows
administrator elevation, for example by opening PowerShell as Administrator and
running `wsl --install --distribution Ubuntu --no-launch --web-download`, then
restarting if Windows requests it. Resume with WSL status/runtime checks and M0
only; production HA remains untouched.

## WSL available: M0 verification resumed — 2026-12-03

The user reported WSL installed. Live checks confirm WSL 3.0.5.0, kernel
6.18.58.1-1 and default WSL version 2. No Linux distribution was installed.
The WSL 1 warning is unrelated to the selected WSL 2 development environment;
WSL 1 was not enabled. No production environment was queried.

Inspected the installed `wsl --help` and Microsoft's command documentation.
The installed version supports named distributions and custom locations.
Started `wsl --install Ubuntu-26.04 --name HA-CEM-M0 --location
"E:\_Code\HA Camera Event Manager\.tools\wsl\HA-CEM-M0" --version 2
--no-launch --web-download` to create a dedicated disposable Linux environment.
Its backing files are under the ignored `.tools/` directory. Installation and
Linux runtime verification are in progress; no HA test status has changed yet.

### Linux environment and first real checks

- Named distribution installation succeeded: Ubuntu 26.04.1 LTS, Python 3.14.4,
  WSL 2. Installed `python3-venv` only inside this dedicated distro and created a
  synthetic local development user `hacem`. APT also updated the associated
  Python patch packages required by that dependency; no Windows/production
  configuration was changed.
- Created separate venvs under `/home/hacem/ha-cem-m0/fixture-env` (Core
  2026.10.4 through the pinned fixture package) and `stable-env` (Core 2026.12.0).
  Both `python -m pip check` commands returned `No broken requirements found.`
- Installed Playwright Chromium 159.0.8154.6 in the Windows development cache.
- The first fixture launch from the Windows-mounted workspace was interrupted
  during slow initial imports. Copied only integration/test source and pytest
  config into a Linux worktree at `/home/hacem/ha-cem-m0/worktree`.
- The first completed HA fixture run reported 7 failures because HA's fixture
  package does not install `hass_frontend`. Added the frontend manifest's exact
  requirement `home-assistant-frontend==20260930.5` to `requirements-ha-test.txt`.
  With it installed, the real Core fixture suite completed: **7 passed in 1.42s**.
  Command: `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest tests/ha -q
  --tb=short --show-capture=no` from the Linux worktree. This tests real Core
  lifecycle/auth code with fixtures, not a browser or physical devices.
- Started standalone Core 2026.12.0 with the minimal synthetic config on port
  18123. Created actual synthetic administrator/reader accounts through native
  onboarding/auth APIs; saved throwaway secrets only in ignored local
  `session.json`. The initial browser run reached authenticated config flow,
  API status 200, anonymous denial and reader denial, but failed while HA's shell
  remained Loading. It is not a native-panel acceptance pass.
- Actual runtime logs exposed two environment issues: Core's services metadata
  imports voice classes whose declared `pymicro-vad`/`pyspeex-noise` libraries are
  absent from a base pip install; and HA's storage `os.fchmod` fails on this
  Windows-mounted NTFS config. No application authorization was weakened.
- Stopped that synthetic process gracefully, preserved its config/logs, and
  prepared fresh version-separated configs on the WSL Linux filesystem. Added
  `scripts/prepare-ha-runtime.py` (Linux-filesystem guard),
  `scripts/install-ha-ui-dependencies.py` (uses the installed official frontend
  and Assist manifests), and `frontend/scripts/bootstrap-ha.mjs` (fixed loopback,
  disposable marker/version checks, actual synthetic auth, no secret output).
  Optional cloud/analytics onboarding steps are precompleted only in the
  disposable fixture to avoid automatic unrelated integrations. No camera
  integration, voice pipeline or discovery was enabled.
- Browser readiness expectations were raised to 20 seconds for the real HA
  shell, with an overall 180-second test bound. Browser verification continues;
  restart/theme/removal acceptance is not yet claimed.

## Final M0 verification — 2026-12-03

**Technical acceptance: PASS. Human review: pending. M1: NOT STARTED.**
The earlier missing-runtime blocker is resolved. Actual browser proof uses HA's
own frontend, native sidebar and real authentication, not a local mock page or
dashboard replacement. See `docs/M0_EVIDENCE.md` for the acceptance matrix and
the six local screenshot paths. Both synthetic HA processes are now stopped.

### Environment and compatibility

- WSL 3.0.5.0, WSL 2 kernel 6.18.58.1-1; dedicated `HA-CEM-M0` distribution,
  Ubuntu 26.04.1 LTS, CPython 3.14.4. No other distribution was reused.
- Core 2026.10.4 in `/home/hacem/ha-cem-m0/fixture-env`; Core 2026.12.0 in
  `/home/hacem/ha-cem-m0/stable-env`. Both Linux `pip check` results are clean.
- Actual runtime configs reside on Linux under
  `/home/hacem/ha-cem-m0/worktree/.ha-cem-dev/core-VERSION`. Source/test copies
  are in that Linux worktree. Windows-side `.ha-cem-dev/core-VERSION` files are
  ignored client metadata/secrets or preserved failed-attempt artifacts, not the
  live runtime configs. The `prepare-ha-runtime.py` helper now rejects `/mnt/`
  worktrees and non-Linux preparation to avoid repeating the persistence issue.
- Chromium 159.0.8154.6 / Playwright 1.65.2 / Windows Node 24.22.3 run the real
  browser harness across WSL's loopback forwarding, fixed port 18123.
- Core requires Python >=3.14.2; the actual tested interpreter is 3.14.4. Earlier
  or newer HA versions and HA OS/container deployment are not certified by this
  development-install evidence.

### Corrected environment and harness issues

- HA's real fixture package omitted frontend assets. Added the exact minimum
  Core frontend pin to `requirements-ha-test.txt`; seven fixture tests now pass.
- Both targets' services metadata imports require the official Assist manifest's
  `pymicro-vad==1.0.1` and `pyspeex-noise==1.0.2`. Their Python 3.14 native builds
  initially failed because `x86_64-linux-gnu-g++` was absent. Installed
  `build-essential` and `python3-dev` only in the dedicated distro; native wheels
  then built successfully and were reused in the second venv. The helper also
  installs each Core version's exact frontend manifest requirement. No voice
  pipeline, microphone, hardware control or camera provider was configured.
- HA storage failed `os.fchmod` on the initial Windows-mounted config. Stopped
  the synthetic process gracefully, preserved that failed config and created
  fresh version-separated Linux configs. Persistence and restart now pass.
- Stable HA rendered the actual panel but its native HTTP-settings confirmation
  dialog blocked the first navigation click. Stopped only the verified blocked
  Playwright worker and added explicit native confirmation for this synthetic
  loopback address/port. The rerun passed. No privilege, authentication, browser
  policy or consent check was bypassed.
- Added authenticated reader and anonymous browser contexts, actual login-route
  checks, inherited theme comparison, keyboard navigation, real narrow-screen
  sidebar interaction, and guarded process-restart proof. Fixed the new helper's
  ESLint expression style and formatted its Python tooling. Final checks pass.
- WSL occasionally reports a systemd user-session startup warning; CLI processes
  and tests ran successfully. No global WSL settings were changed to suppress it.
- Core emits optional missing-FFmpeg/libturbojpeg warnings from shared camera
  imports. These do not prevent M0 sidebar/status functions. Capture, snapshots,
  streams, vendor compatibility and media are not implemented or validated here.
- No HA-CEM backend behavior required repair after actual testing. The original
  native-panel/status lifecycle code and generated bundle are the code proven by
  these tests; changes in this continuation are environment/harness/docs work.

### Exact executed commands and results

All Windows commands ran from `E:\_Code\HA Camera Event Manager`. The npm command
used the ignored local CLI as `node .tools/npm/bin/npm-cli.js`. Throwaway tokens
were read from ignored `session.json` into process environment variables and
removed afterward; their values never appeared in tool arguments or reports.

| Command / operation | Actual result | Status |
| --- | --- | --- |
| `wsl --version`; `wsl --status`; `wsl --list --verbose` | WSL installed, default version 2; initially no distro | PASS |
| `wsl --install Ubuntu-26.04 --name HA-CEM-M0 --location "E:\_Code\HA Camera Event Manager\.tools\wsl\HA-CEM-M0" --version 2 --no-launch --web-download` | Distribution successfully installed | PASS |
| In dedicated distro: `apt-get update -qq`; `apt-get install -y -qq python3-venv`; later `apt-get install -y -qq build-essential python3-dev` | Required Python/compile dependencies installed; associated APT dependencies updated in this distro only | PASS |
| `python3 -m venv /home/hacem/ha-cem-m0/fixture-env`; its `python -m pip install -r requirements-ha-test.txt` | Core 2026.10.4 and exact fixture dependencies installed | PASS |
| Separate `python3 -m venv /home/hacem/ha-cem-m0/stable-env`; its `python -m pip install homeassistant==2026.12.0` | Stable target installed independently | PASS |
| Each venv: `python scripts/install-ha-ui-dependencies.py` (copied into Linux worktree) | Exact frontend and Assist library requirements installed; first native-build failure corrected by build tools | PASS on retry |
| `node .tools/npm/bin/npm-cli.js exec --prefix frontend -- playwright install chromium` | Chromium plus Playwright support binaries installed in development cache | PASS |
| In Linux worktree: `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest tests/ha -q --tb=short --show-capture=no` | **7 passed in 1.42s** | PASS — real-Core fixtures |
| In Linux worktree: `python3 scripts/prepare-ha-runtime.py 2026.10.4` and `2026.12.0` | Fresh, separate synthetic configs prepared; no server started by helper | PASS |
| Target venv: `python -m homeassistant --config /home/hacem/ha-cem-m0/worktree/.ha-cem-dev/core-VERSION` | Actual HA Core frontend/API on loopback 18123 | PASS on both targets |
| `node frontend/scripts/bootstrap-ha.mjs VERSION` | Actual synthetic owner/reader created via native HA auth APIs; secrets only in ignored local session file | PASS on both targets |
| With synthetic process environment: `node .tools/npm/bin/npm-cli.js run test:ha --prefix frontend` | Final minimum: **1 passed (5.7s)**; final stable: **1 passed (4.9s)** | PASS — actual browser, one suite per target |
| `node .tools/restart-proof.mjs VERSION prepare` (initial local helper, then promoted to `frontend/scripts/restart-proof.mjs`) | Created one entry and recorded its synthetic ID | PASS on both targets |
| Verify exact Linux runtime command, `kill -TERM` only that PID, await exit 0, then launch same target/config again | Stable process 395 → 691; minimum 766 → 1085; graceful real process restarts | PASS |
| `node .tools/restart-proof.mjs 2026.12.0 verify`; promoted helper `node frontend/scripts/restart-proof.mjs 2026.10.4 verify` | Same durable entry ID, authenticated M0 status, exactly one native custom panel after restart | PASS on both targets |
| Browser suite again after those restarts | Authentication/navigation/reload/removal still pass | PASS on both targets |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` | ESLint, TypeScript, **7 Vitest tests**, build and third-party notice generation pass | PASS |
| `.venv/Scripts/python.exe -m ruff check custom_components tests scripts` | `All checks passed!` | PASS |
| `.venv/Scripts/python.exe -m ruff format --check custom_components tests scripts` | `12 files already formatted` | PASS |
| `.venv/Scripts/python.exe -m pytest -q` | **4 passed** | PASS — portable checks |
| `.venv/Scripts/python.exe -m compileall -q custom_components tests scripts` | Exit 0 | PASS |
| Each Linux venv: `python -m pip check` | `No broken requirements found.` twice | PASS |
| `Get-FileHash` on bundle/notices after final build | Same SHA-256 values recorded earlier: `422efa...50d2de`, `18c3e2...227c2b` | PASS |
| Final verified synthetic Core process stops | Exit 0; final stable process 1167 stopped; loopback port no longer listening | PASS |
| Final high-signal `rg` secret scan over implementation source, `git check-ignore` for throwaway sessions/screenshots/distro backing disk, and `Get-NetTCPConnection -LocalPort 18123 -State Listen` | No secret-pattern matches; all three private paths ignored; no listener | PASS — scoped source scan, not a history/security guarantee |

The browser suite proves native sidebar rendering/icon, status authorization,
anonymous redirect to HA login, authenticated non-admin denial/no sidebar/direct
panel, 12-step preview via keyboard, direct-route reload, inherited light/dark
theme, 390px layout/menu opening, three integration reloads without duplicates,
entry removal/sidebar disappearance/API 503, and re-add. The restart helper proves
the same durable entry and one native panel across an actual process boundary;
the browser suite was then rerun, not substituted with a mock.

### Evidence artifacts and current local state

- Desktop, dark and narrow screenshots for both versions are under ignored
  `.ha-cem-dev/evidence/2026.10.4/` and `2026.12.0/`; exact paths are in
  `docs/M0_EVIDENCE.md`. The stable desktop image was visually inspected.
- Runtime logs and resolved dependency snapshots are in the dedicated Linux
  `/home/hacem/ha-cem-m0/` directory, including `stable-runtime.log`,
  `stable-restart.log`, `stable-final.log`, `minimum-runtime.log`,
  `minimum-restart.log`, `stable-resolved-requirements.txt` and
  `minimum-resolved-requirements.txt`. They are local development evidence, not
  published logs. Windows-side failed-attempt logs remain under ignored `.tools/`.
- Synthetic entry removal completed in the final browser runs. Both HA processes
  are stopped. WSL, its dedicated distro, environments, source copies and ignored
  configs remain installed for reuse. No recursive deletion, unregister,
  production migration, push or publication occurred.

### Files changed in this continuation

- Updated `requirements-ha-test.txt` with minimum Core's exact frontend pin.
- Added `scripts/prepare-ha-runtime.py` and `scripts/install-ha-ui-dependencies.py`.
- Added `frontend/scripts/bootstrap-ha.mjs` and `frontend/scripts/restart-proof.mjs`.
- Updated `frontend/ha-test/native-panel.spec.ts`,
  `frontend/playwright.ha.config.ts`, `frontend/eslint.config.mjs`,
  `frontend/package.json` and `.github/workflows/checks.yml` for actual tests and
  lint coverage of the new helper scripts. Direct npm dependency versions did not
  change; the lockfile remains consistent.
- Added `docs/M0_EVIDENCE.md`; updated `README.md`, `ARCHITECTURE.md`,
  `API_SPECIFICATION.md`, `SECURITY_DESIGN.md`, `INSTALLATION.md`, `TEST_PLAN.md`,
  `CHANGELOG.md`, `tasks/M0_FOUNDATION.md`, `docs/HA_COMPATIBILITY.md`,
  `docs/M0_ACCEPTANCE.md`, `docs/decisions/0001-m0-foundation.md` and this file.
- Ignored local installer/restart/doc helpers, distro backing files, test configs,
  logs, throwaway account secrets and screenshot artifacts were also created.
  No production credentials, entity IDs, phone destinations or actual media were
  copied into source. `PROJECT_SPECIFICATION.md`, `AGENTS.md`, `CODEX_START.md`,
  `DEVELOPMENT_ROADMAP.md` and M1–M6 task requirements remain unchanged.

### Remaining limits, rollback and next gate

No technical M0 blocker remains in the declared WSL/Core test environment. Human
M0 review is pending. HA OS/container, Android/Cloudflare, SMTP, physical cameras,
vendor adapters and all M1+ features remain NOT RUN or unimplemented. Optional
codec warnings, project licensing and a real project documentation/repository
URL remain future-release limitations, not invented passed features.

No data migration is needed. The disposable entries and processes are already
removed/stopped; retain the ignored configs for evidence. Recreate an entry via
the native config flow after starting only its declared test environment if
repeat verification is needed. Unregistering the distro or deleting its config
would be destructive and was not done. Production CAM16/HA has nothing to roll
back because it was never accessed or changed.

**Stop at M0 for human review. Do not start M1 automatically.**

## M1 authorization, assumptions and plan — 2026-12-03

The owner instructed "Go to next phase" after reviewing the M0 result. Treat
that as M0 approval and authorization for M1 only. Stop for review before M2.

- Read the authoritative specification, roadmap, M1 task, Wizard/API/security
  contracts, architecture, existing code and tests. Preserve unrelated work.
- Implement passive entity/device/area/label/service discovery, including every
  same-device domain and separately labeled relationship suggestions. Never read
  config-entry secrets, camera URLs, push tokens or scan devices. Redact and bound
  returned metadata; paginate complete snapshots rather than silently omit rows.
- Use stable registry IDs plus explicit state-only fallbacks. Separate registered
  Mobile App devices from actual notify actions; do not infer phone platform or
  successful delivery. Generic notify/SMTP capabilities remain unverified.
- Build functional Overview, Cameras, Related Entities, Sensors, Recipients,
  Settings, draft/group/template lists, Pause Timers capability view, and one
  12-step Quick/Advanced Wizard. Persist supported/staged fields, including
  battery/transport, Email and Pause defaults; no activation, capture, push,
  deletion of media, monitoring or physical side effects.
- Store versioned disabled drafts/templates and global defaults through HA Store.
  Server validation, bounded bodies/collections, optimistic revision conflicts,
  stable references, safe persistence failures and clean listener/timer shutdown
  are required. No settings/database migration of production or M0 data.
- Verify registry/Store/event APIs in installed Core and official source/docs.
  Add synthetic registry fixtures, persistence/authorization/concurrency tests,
  component tests and real WSL HA browser/restart evidence on both declared targets.
  Physical Android/LAN/Cloudflare/vendor/SMTP acceptance remains NOT RUN unless
  actually performed; no production installation is authorized.

## M1 implementation and verification — 2026-12-03

The owner instructed "Resume" during M1 verification. Completed the technical
gate on disposable Core 2026.10.4 and 2026.12.0. Integration version is 0.1.0.
M2 remains gated on owner review.

### Decisions and implementation

- Join the live HA state machine and full entity registry. Keep disabled,
  unavailable, orphaned and state-only entries visible. Device membership
  supplies exact matches. Parent and child devices, a shared config entry,
  area and labels supply separate labeled suggestions. Keep NVR channels and
  camera streams distinct. Registered domain actions are descriptive metadata.
- Use registry UUIDs as stable references. Keep current entity IDs as display
  fallbacks and update them on save when a UUID resolves to a renamed entity.
  State-only references fall back to the entity ID and cannot track renames.
  Keep missing selections editable. Review detects missing inputs and overlap.
- Read config-entry domains and registered service names. Mobile App
  registrations and action or entity destinations are separate. A user can
  confirm mappings and plan generic notify or email use. Platform, delivery,
  JPEG attachment support, transport and wake behavior are unverified.
- Use admin HTTP routes plus a counter-only HA event. Coalesce invalidations
  on the server and refresh the browser without replacing unsaved edits.
  Paginate up to 200 rows per request using two cached 120-second snapshots.
  Explicitly reject metadata above 16 MiB. Bound and redact entity attributes.
  No camera proxy calls, vendor contact or automatic network discovery.
- Store drafts, templates and global defaults in private HA Store
  `ha_cem.configuration`. Version 1 schema validates inputs and persisted data.
  Save atomically before revealing the new revision. Reject conflicts, active
  profiles, invalid store data and unknown payload fields. JSON bodies are
  capped at 64 KiB with a 10-second read timeout. The store holds up to 200
  drafts/templates. Revisions and UUIDs are generated server-side.
- Use one Wizard and schema for Quick and Advanced Setup. Quick groups optional
  condition and capture fields. Advanced shows them directly. New drafts copy
  global defaults. Camera overrides and per-profile settings are explicit.
  Store configuration for later phases, including battery/solar event-time
  policy, mains frame offsets, capture/live references, storage estimates,
  email attachment format, pause duration/channel/scope and health plans.
- Keep all profile saves disabled. Reference checks and overlap warnings work.
  Trigger evaluation, rule simulation, activation, capture, email/push
  delivery, pause execution, health execution and archive storage are gated.
  No SQLite event database or event media is created in this phase.
- Reuse the native panel adapter and enforce administrator access on every
  route. Unload removes listeners and timer, clears snapshots, closes storage,
  removes the panel, and makes process routes inert. Retain the saved store
  across remove/re-add by design. Diagnostics carry counts and status only.

See [ADR 0002](docs/decisions/0002-m1-discovery-and-drafts.md),
[API contracts](API_SPECIFICATION.md) and
[Core API compatibility](docs/HA_COMPATIBILITY.md).

### Verification

Actual HA ran under WSL 2 in the dedicated `HA-CEM-M0` Ubuntu distro with
Python 3.14.4. The fixture venv used Core 2026.10.4 / frontend 20260930.5.
The stable venv used Core 2026.12.0 / frontend 20261125.4. Windows ran Node
24.22.3 and Playwright Chromium 159.0.8154.6. Browser and restart commands are
reproducible from [M1 verification](docs/M1_ACCEPTANCE.md).

| Command or procedure | Observed result |
| --- | --- |
| `.venv/Scripts/python.exe -m ruff format custom_components tests scripts` and `.venv/Scripts/python.exe -m ruff check custom_components tests scripts` | Formatted and lint passed. Ruff keeps source parseable for Python 3.12 portable checks. Runtime uses Python 3.14.4. |
| `.venv/Scripts/python.exe -m pytest -q` | 4 passed in 0.04 s. |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` | ESLint, TypeScript, 9 component tests, production bundle (77.19 kB, 22.88 kB gzip) and license notices passed. |
| `node .tools/npm/bin/npm-cli.js audit --prefix frontend --omit=dev --audit-level=high` | Reported 0 vulnerabilities in runtime dependencies. |
| Sync Linux worktree, `python3 scripts/install-m1-fixture.py VERSION` for both versions, then `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest -q tests/ha` | Both installs passed. 27 HA fixture cases passed in 2.77 s. Includes persistence, atomic save failure, invalid store, pagination, mobile device/action distinction, redaction, admin and anonymous denial, concurrency and unload. |
| `node frontend/scripts/prepare-m1-fixture.mjs VERSION`, then `node .tools/npm/bin/npm-cli.js run test:ha --prefix frontend` with that instance's synthetic sessions | Core 2026.10.4: 2 passed in 10.4 s. Core 2026.12.0: 2 passed in 9.4 s. Native discovery, registry rename, group and single draft save/resume, template, stale revision, settings, themes, keyboard, 390 px layout and sidebar, unauthorized access, three reloads and removal. No capture/service HTTP requests and zero calls to fixture services. |
| `node frontend/scripts/restart-proof.mjs VERSION prepare`, `python3 scripts/stop-ha-runtime.py VERSION`, restart matching Core with same config, refresh sessions, `node frontend/scripts/restart-proof.mjs VERSION verify` | Both versions passed. Same configured entry, one native sidebar, identical saved group draft and disabled flag after process restart. |
| Same browser command with `HA_CEM_RESUME_ONLY=1` | Core 2026.10.4: 2 passed in 4.5 s. Core 2026.12.0: 2 passed in 4.8 s. Reopened saved draft in the actual panel and repeated native lifecycle checks. |
| Source search for JWT and private-key signatures | No matches in scanned integration, frontend, tests or scripts. Ignored sessions and logs stayed local. |

Preserved screenshots in `.ha-cem-dev/evidence/M1/2026.10.4/` and
`.ha-cem-dev/evidence/M1/2026.12.0/`. Inspected the stable desktop overview and
minimum Core's 390 px Wizard. Fixture state and notifications are synthetic.
No actual Companion registration or delivery is claimed from those providers.

### Issues resolved and remaining limits

- Both installed Core versions support direct device registry iteration and
  `config_entry_id`. Replaced deprecated mapping access and multi-entry
  properties after Core reported warnings on the first live run. Final runtime
  logs showed no matching HA-CEM setup errors or deprecation warnings.
- Use public `hass.bus.async_listen` for typed and string events. An earlier
  listener attempt failed setup with an unsupported method and was corrected.
- The first stable browser run timed out on a select locator. The native
  accessibility tree showed the expected combobox. Switched to the role-based
  locator and bounded per-action waits. Startup may temporarily refuse
  loopback connections while Core initializes. Wait for readiness before tests.
- Optional FFmpeg and libturbojpeg warnings do not block passive discovery.
  Android Companion, LAN, Cloudflare, HA OS/container, actual Mobile App
  registration, SMTP, push delivery, vendor hardware and power behavior are
  NOT RUN. The tested Chromium width establishes responsive layout only.
  Remote CI and production installation are NOT RUN.

### Modified files

- Integration changes: `custom_components/ha_cem/__init__.py`, `api.py`,
  `const.py`, `diagnostics.py`, `manifest.json`, `models.py`, `strings.json`,
  `translations/en.json` and generated `frontend/ha-cem-panel.js` in that
  directory. Added `discovery.py`, `repository.py`, `runtime.py`, `schema.py`.
- Frontend changes: `frontend/src/ha-cem-panel.ts`, `types.ts`, and new
  `domain.ts`, `entity-picker.ts`, `styles.ts`, `wizard.ts` in that source
  directory. Updated `frontend/package.json`, `frontend/package-lock.json`,
  `frontend/tsconfig.json`, `frontend/eslint.config.mjs`,
  `frontend/playwright.ha.config.ts` and `frontend/test/panel.test.ts`.
- Tests and tooling: updated `pyproject.toml`, `tests/ha/test_foundation.py`,
  `frontend/ha-test/native-panel.spec.ts` and `frontend/scripts/restart-proof.mjs`.
  Added `tests/__init__.py`, `tests/fixtures/__init__.py`,
  `tests/fixtures/profile.json`, `tests/fixtures/ha_cem_fixture/{__init__.py,config_flow.py,manifest.json}`,
  `tests/ha/test_m1.py`, `frontend/ha-test/discovery-wizard.spec.ts`,
  `frontend/scripts/prepare-m1-fixture.mjs`, `scripts/install-m1-fixture.py`
  and `scripts/stop-ha-runtime.py`. No new runtime dependencies.
- Docs: `README.md`, `API_SPECIFICATION.md`, `ARCHITECTURE.md`,
  `SECURITY_DESIGN.md`, `UI_WIZARD_DESIGN.md`, `CHANGELOG.md`, `INSTALLATION.md`,
  `TEST_PLAN.md`, `docs/HA_COMPATIBILITY.md`, `tasks/M1_DISCOVERY_WIZARD.md`
  and this file. Added `docs/M1_ACCEPTANCE.md` and
  `docs/decisions/0002-m1-discovery-and-drafts.md`.

### Rollback and review gate

The browser suite removed both disposable HA-CEM entries. Both Core processes
then stopped cleanly. The distro, fixture entries, ignored configuration and
evidence remain available. No schema migration from M0 is needed. To return to
M0 in the lab, stop the selected disposable Core, keep a separate M1 store
backup and restore that version's integration directory from
`.ha-cem-dev/m0-code-backup-VERSION` on Linux. The M0 code does not read the M1
store. Add the M0 entry through the native config flow after restart. A failed
M1 store validation requires inspection or restoration, never an automatic
reset. Production HA and existing CAM16 have no changes to roll back.

**M1 awaits owner review. M2 has not started.**

## M2 authorization and plan

The owner's "Go to m2" instruction approves M1 and authorizes M2. Implement
camera and recipient configuration, rule revisions, explicit evaluation and
maintenance modes, and side-effect-free replay in the existing native panel.
Use one evaluator for live observation and replay. Capture, service dispatch,
notifications, pause execution and durable event history belong to later phases.
Verify state and event-bus listeners in the two disposable Core targets. Cover
literal values, threshold crossings, event/attribute changes, mapping,
correlation, conditions, debounce and cooldown with synthetic tests. Check
reload/unload, failed commits and renamed/removed entities. Stop before M3.

## M2 implementation and verification — 2026-12-03 to 2026-12-04

Implemented version 0.2.0. The native Rules view and existing Wizard cover
passive evaluation, with separately versioned staged drafts and committed
rules. Profile commits, mode changes, deletion and restoration check the
current revision and require explicit confirmation. Validation or persistence
failure preserves the previous rule. The first Wizard commit is disabled.
Restoration creates a disabled revision and keeps the editor draft.

### Decisions and limits

- The private version 1 Store remains the sole configuration store.
  Additive rule and library collections initialize empty on loading M1 data.
  Reusable camera and recipient configurations have stable IDs and versions.
  Import copies a revision and records its source, so later edits do not
  mutate drafts or committed rules. No added runtime dependency.
- One evaluator handles literal states, finite numeric crossings, scalar
  attributes, event entities and explicitly named HA bus events. Mapping
  supports all cameras, exact same-device membership and explicit subsets.
  Registry UUIDs follow renames. Missing trigger or camera references
  suspend evaluation. Validation warns about overlap in drafts and in
  committed snapshots even if their drafts have changed.
- A duration requires a continuous target state. Debounce suppresses repeat
  qualifications. ANY evaluates on a qualifying signal and ALL joins the
  latest qualifying signals inside the selected window. Schedule and state
  conditions are evaluated at qualification. Cooldowns are kept per rule and
  per camera within that rule. Unavailable inputs follow the configured policy.
- A single entry listener routes state events. Each distinct configured bus
  event name gets one subscription. Bus payloads are ignored. One timer
  handles duration checks. Caps are 32 evaluating rules, 64 active bus
  types, 64 replay signals per request and 100 recent live matches in memory.
  Live observation starts fresh after reload or process restart. The committed
  configuration and evaluation mode persist. No durable event or audit history.
- Dry runs use the same evaluator with separate state. The browser reports
  predicates, results and planned capture, destinations and scripts. The
  API supplies camera IDs. No evaluator or replay calls device services,
  writes JPGs, sends notifications or changes other HA entities. M3 capture,
  delivery, durable event lookup and pause execution remain unavailable.

See [ADR 0003](docs/decisions/0003-m2-passive-rule-evaluation.md),
[API contracts](API_SPECIFICATION.md), [HA compatibility](docs/HA_COMPATIBILITY.md)
and [M2 verification](docs/M2_ACCEPTANCE.md).

### Commands and evidence

Used the existing Windows Node 24.22.3 and Playwright Chromium 159.0.8154.6
with the dedicated WSL Linux/Python 3.14.4 Core environments.

| Command or procedure | Observed result |
| --- | --- |
| `.venv/Scripts/python.exe -m ruff format --check custom_components tests scripts` and `.venv/Scripts/python.exe -m ruff check custom_components tests scripts` | Lint and format passed. |
| `.venv/Scripts/python.exe -m pytest -q` | 4 portable tests passed. |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` and final lint/type check | ESLint, TypeScript, 9 component tests, bundle 92.79 kB (26.68 kB gzip) and third-party notices passed. |
| Linux worktree sync and `python3 scripts/install-m1-fixture.py VERSION --milestone M2` | Installs on both marked targets passed. Preserved original M1 code and private store backups. |
| `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest -q tests/ha --tb=short` | Final pass, 38 cases in 3.61 s. Includes exact same-device and explicit mapping, committed overlap despite staged edits, simultaneous correlation, duration, debounce, cooldown, startup/recovery, rename/removal, authorization, conflicts, failed writes, and unload. |
| `node frontend/scripts/prepare-m1-fixture.mjs VERSION`, then `node .tools/npm/bin/npm-cli.js run test:ha --prefix frontend` with that instance's synthetic sessions | Core 2026.10.4: 3 passed in 10.3 s. Core 2026.12.0: 3 passed in 12.1 s. Actual native panel tests cover M1 discovery, M2 dry run and live fixture event, a reusable camera, revisions and maintenance, and M0 auth/theme/reload/removal. |
| `node frontend/scripts/restart-proof.mjs VERSION prepare`, stop Core with `python3 scripts/stop-ha-runtime.py VERSION`, restart, refresh sessions, run helper with `verify` | Same HA config entry, disabled M1 draft, M2 committed evaluation rule and one native panel on both targets. |
| Run same browser command with `HA_CEM_RESUME_ONLY=1` | Core 2026.10.4: 3 passed in 5.5 s. Core 2026.12.0: 3 passed in 5.6 s. Exact persisted rule mode, one emitted fixture event produced one match after restart. |
| Full browser suite repeated after committed overlap validation change | Core 2026.10.4: 3 passed in 12.1 s. Core 2026.12.0: 3 passed in 13.1 s. Both disposable processes exited cleanly after SIGTERM. |
| Scoped JWT and private-key signature scan over code, tests and scripts | No matches. Session and screenshot paths are ignored by Git. |

Both browser suites observed zero fixture service calls and zero camera proxy
or service requests during the M2 workflow. Screenshots are in
`.ha-cem-dev/evidence/M2/2026.10.4/` and
`.ha-cem-dev/evidence/M2/2026.12.0/`. Inspected the stable Rules screenshot.

### Issues resolved

- Corrected a test's synthetic event entity key and moved the service call
  spy to the class because HA's service registry instance is read-only.
- On the first minimal Core startup, the HA HTTP port accepted requests before
  the synthetic fixture view registered. The preparation helper now waits for
  that route. WSL can log a user-session startup warning during a cold launch.
- The first M2 browser run verified replay but its rule-card locator was
  scoped twice. It now targets the committed draft's exact edit link.
- Compatible runtime logs were checked for integration errors and deprecated
  calls. The optional camera codec warnings from the existing setup remain
  unrelated to evaluation.

### Modified files

- Integration under `custom_components/ha_cem/`: added `rules.py` and
  `observation.py`. Updated `api.py`, `const.py`, `diagnostics.py`,
  `manifest.json`, `repository.py`, `runtime.py`, `schema.py`, `strings.json`,
  `translations/en.json` and the generated `frontend/ha-cem-panel.js`.
- Frontend: updated `frontend/src/domain.ts`, `types.ts`, `ha-cem-panel.ts`
  and `wizard.ts`. Added `frontend/src/rule-replay.ts`. Updated
  `frontend/package.json` and `frontend/package-lock.json`.
- Tests and tooling: added `tests/ha/test_m2.py` and
  `frontend/ha-test/m2-rules.spec.ts`. Updated `tests/ha/test_foundation.py`,
  `tests/fixtures/ha_cem_fixture/__init__.py`, `frontend/test/panel.test.ts`,
  `frontend/ha-test/discovery-wizard.spec.ts`,
  `frontend/scripts/prepare-m1-fixture.mjs`,
  `frontend/scripts/restart-proof.mjs` and `scripts/install-m1-fixture.py`.
- Docs: updated `README.md`, `CHANGELOG.md`, `ARCHITECTURE.md`,
  `API_SPECIFICATION.md`, `SECURITY_DESIGN.md`, `TEST_PLAN.md`,
  `UI_WIZARD_DESIGN.md`, `docs/M1_ACCEPTANCE.md`, `docs/HA_COMPATIBILITY.md`,
  `tasks/M2_RULE_ENGINE.md` and this file. Added
  `docs/M2_ACCEPTANCE.md` and `docs/decisions/0003-m2-passive-rule-evaluation.md`.

### Rollback and review gate

Keep the M2 data before any rollback. With the chosen disposable Core stopped,
restore both the matching M1 code directory and the private M1 store backup
following [M2 verification](docs/M2_ACCEPTANCE.md). Using matching backups
avoids older schema validation rejecting new fields. No production config,
device, install or CAM16 changes were made. Android Companion, LAN, Cloudflare,
HA OS and containers, physical devices, notification delivery and remote CI
remain NOT RUN.

**M2 awaits owner review. M3 has not started.**

## M3 authorization and plan — 2026-12-04

The owner's "Go next" instruction approves M2 and authorizes M3. Preserve
existing passive evaluation rules on upgrade. Require a separate confirmed
mode for capture and notification delivery. Implement the durable event and
frame index before building notification links. Use official camera,
SMTP and Companion contracts and verify the installed Core versions.
Use synthetic accounts and providers only. Record actual Android LAN/tunnel,
SMTP and real vendor tests as NOT RUN or BLOCKED unless performed.

## M3 implementation and verification — 2026-12-04

Implemented version 0.4.0. Existing M2 rules retain passive evaluation.
The Rules view requires a separate confirmation to enable capture and
delivery. Test Snapshot and test push/email are explicit Wizard actions.
No M4 code or production installation was started.

### Decisions and limits

- Use a private SQLite index under `.storage/ha_cem_events` and an owned
  `camera_events/ha_cem` subdirectory. This differs from the proposed
  `/media/camera_events/ha_cem` default so HA's general media browser cannot
  expose frames to other users. Event UUID, frame UUID and ownership are
  checked together. Serving files requires administrator authorization.
  JPEGs are bounded to 8 MiB / 16 million decoded pixels and published
  atomically. Index and filesystem work run on the HA executor. M3 stores
  at most 10,000 events and 5 GiB of indexed frames. Archive retention,
  orphan reconciliation and managed import remain M4.
- Native capture uses `camera.async_get_image`. The existing-script adapter
  uses a selected, currently registered script with a generated output
  filename and optional camera entity variable. It does not collect passwords
  or pass arbitrary URLs. The script must be dedicated to capture. Jobs use a
  monotonic schedule, up to 8 concurrent events and 4 capture workers with
  serialized capture for each camera. The initial limits are 16 cameras and
  64 planned frames per event.
- Mains starts with +1/+3/+6 s. Missing or invalid frames leave a partial
  event and an honest delivery count. Unknown power skips capture. Battery
  and solar default to zero capture calls. A wake opt-in permits one
  event-time still image without retries or stream fallback. Budget limits
  are local to HA-CEM and in memory. Provider-specific alarm-image ingestion
  and actual wake behavior are unverified.
- CAM16 Classic uses the last valid eligible image by default, the actual
  saved count, and Snapshot, Archive and Live View in order. Snapshot and
  body use the exact event route, Archive filters by profile and Live View
  uses the selected HA camera. Android payloads require a confirmed platform
  mapping. Progressive push is opt-in. The default tag separates incidents.
  Typed email targets use registered `smtp.send_message` on a configured
  SMTP entity with certificate verification and TLS/STARTTLS. Generated
  one-use media handles are internal to that action and have no browser URL.
  Attachment size controls support deterministic reduction and a text notice.
  Attempts track handoff to HA, failure or suppression, not phone receipt.
- Pause entries store UTC times, revision, scope, channel and actor.
  Notification scopes apply independently before attachment selection and
  again before submission. Already submitted messages cannot be revoked.
  Camera and sensor scopes filter group delivery without stopping capture.
  An explicit capture pause is separate. A timer never resumes an indefinite
  disable. A restart marks incomplete captures and unknown submissions
  without retransmitting them. No paused notifications are queued for replay.

See [ADR 0004](docs/decisions/0004-m3-private-events-and-delivery.md),
[API contracts](API_SPECIFICATION.md), [HA compatibility](docs/HA_COMPATIBILITY.md)
and [M3 verification](docs/M3_ACCEPTANCE.md).

### Commands and evidence

Used the dedicated WSL Linux/Python 3.14.4 Core environments and the
existing Windows Node 24.22.3 and Playwright Chromium 159.0.8154.6. Installed
the version required by both stock SMTP manifests, `aiosmtplib==5.1.3`,
in the two lab venvs only. Created a disposable loopback TLS certificate and
set the trust file only in the two disposable Core processes. The mailbox
accepted the synthetic addresses and issued no outbound relay calls.

| Command or procedure | Observed result |
| --- | --- |
| `.venv/Scripts/python.exe -m ruff format --check custom_components tests scripts` and `.venv/Scripts/python.exe -m ruff check custom_components tests scripts` | Lint and format passed. |
| `.venv/Scripts/python.exe -m pytest -q` | 4 portable tests passed. |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` | ESLint, TypeScript, 9 component tests, production bundle (108.14 kB, 30.73 kB gzip) and third-party notices passed. |
| `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest -q tests/ha --tb=short` | 46 passed in 8.21 s on final code. Includes private frame and reader/anonymous denial, cross-event UUID rejection, partial capture, scoped mixed-camera suppression, script capture, battery no-wake, overlap and clock/reload pause tests. |
| Sync Linux source and `python3 scripts/install-m1-fixture.py VERSION --milestone M3` | Passed on both marked targets, with matching M2 code and settings backups. |
| `python3 scripts/synthetic-smtp.py`, Core with fixture-only `REQUESTS_CA_BUNDLE`, `HA_CEM_M3_TLS=1 node frontend/scripts/prepare-m1-fixture.mjs VERSION`, then browser suite `npm run test:ha --prefix frontend` with private synthetic sessions | Core 2026.12.0: 4 passed in 39.6 s. Core 2026.10.4: 4 passed in 36.9 s. Real native fixture camera snapshots, two exact event link payloads, protected/denied JPEG retrieval, mixed mains/solar, push-only partial pause with SMTP continuing, script capture and native/sidebar regressions. |
| `node frontend/scripts/restart-proof.mjs VERSION prepare`, stop exact disposable Core, start same Core, then helper `verify` | Both versions restored the same config entry, rule and event metadata, the exact JPEG digest and indefinite pause. Both retained the short pause before expiry. |
| Browser resume suite with `HA_CEM_RESUME_ONLY=1` | Core 2026.12.0: 4 passed in 45.0 s. Core 2026.10.4: 4 passed in 47.3 s. The timed pause expired after actual process restart while the indefinite record remained. |
| `python3 scripts/inspect-m3-mail.py VERSION` | Core 2026.12.0: 6 TLS messages and 18 byte-identical MIME JPEGs. Core 2026.10.4: 3 TLS messages and 9 byte-identical MIME JPEGs. The stable count includes the initial successful M3 workflow before regression fixes. |

Screenshots are under `.ha-cem-dev/evidence/M3/2026.10.4/` and
`.ha-cem-dev/evidence/M3/2026.12.0/`. The stable exact-event screenshot was
inspected. Push is a synthetic registered action sink. SMTP is an actual
verified TLS transmission to a private fixture mailbox. No actual provider,
Android phone, production script or hardware was used.

### Issues resolved

- Updated historical milestone assertions for the new capability response.
- Assigned each HA fixture test its own temporary config directory so a
  durable pause from one case cannot suppress another case's notification.
- The native camera fixture initially collided with manually seeded states
  and then changed registry names/associations. It now seeds only registry
  identity before native registration and sets synthetic aliases and
  device linkage explicitly.
- HA can return to Overview during an async unload/reload. The browser
  regression waits for the entry and reopens its native route after reload.
- Added the bounded internal attachment connector because HA SMTP expects a
  media-source attachment and the image API must stay administrator-only.
  The generated TLS certificate was used per process, with no global changes.

### Modified files

- Added integration modules `capture.py`, `event_store.py`, `events.py`,
  `media_source.py`, `notify.py` and `pauses.py` in
  `custom_components/ha_cem/`. Updated `api.py`, `const.py`,
  `diagnostics.py`, `discovery.py`, `manifest.json`, `observation.py`,
  `repository.py`, `rules.py`, `runtime.py`, `schema.py`, `services.yaml`,
  `strings.json`, `translations/en.json` and generated `frontend/ha-cem-panel.js`.
- Added `frontend/src/event-view.ts` and `frontend/src/pause-view.ts`.
  Updated `frontend/src/domain.ts`, `ha-cem-panel.ts`, `types.ts`, `wizard.ts`,
  `frontend/package.json` and `frontend/package-lock.json`.
- Added `tests/fixtures/ha_cem_fixture/camera.py`, `tests/ha/test_m3.py`,
  `frontend/ha-test/m3-events.spec.ts`, `scripts/synthetic-smtp.py` and
  `scripts/inspect-m3-mail.py`. Updated fixture `__init__.py` and `manifest.json`,
  `tests/ha/conftest.py`, `test_foundation.py`, `test_m1.py`,
  `tests/portable/test_distribution.py`, `frontend/test/panel.test.ts`,
  `frontend/ha-test/native-panel.spec.ts`, `frontend/scripts/prepare-m1-fixture.mjs`,
  `frontend/scripts/restart-proof.mjs` and `scripts/install-m1-fixture.py`.
- Added `docs/M3_ACCEPTANCE.md` and
  `docs/decisions/0004-m3-private-events-and-delivery.md`. Updated
  `README.md`, `ARCHITECTURE.md`, `CHANGELOG.md`, `API_SPECIFICATION.md`,
  `CAMERA_ADAPTERS.md`, `DATABASE_DESIGN.md`, `NOTIFICATION_ENGINE.md`,
  `SECURITY_DESIGN.md`, `TEST_PLAN.md`, `UI_WIZARD_DESIGN.md`,
  `docs/HA_COMPATIBILITY.md`, `docs/M2_ACCEPTANCE.md`,
  `tasks/M3_CAPTURE_NOTIFY_PAUSE.md` and this file.

### Rollback and remaining gate

Both disposable Core processes and the loopback SMTP sink were stopped after
the tests. No production service was started or modified.

Disable an individual operating rule from Rules to stop new capture and
delivery. To roll back the lab build, stop the selected Core and preserve
the private M3 event data, then restore its matching M2 code and configuration
backups. M2 does not open the M3 SQLite index. Keep the fixture TLS key,
mailbox and session files local and ignored. Production requires no rollback.

Actual Android Companion receipt, inline image, Snapshot/body navigation,
Archive and Live View over LAN and Cloudflare are **NOT RUN**. The disposable
Windows/WSL setup has no designated Android Companion target or test tunnel.
Imou/Reolink hardware, original CAM16 script behavior, provider receipt,
HA OS and remote CI are **NOT RUN**. M3 is implemented and verified in the
lab, with the device acceptance gate pending. **M4 has not started.**

## M4 authorization and test plan — 2026-12-04

The owner instructed “Go next” after being told that disposable M3 tests
passed and the Android LAN/Cloudflare release gate remained open. Treat
that as permission to begin local M4 development. The Android gate remains
NOT RUN and continues to block production acceptance.

Extend the private M3 index in place. Preserve exact event links while
introducing filters, lazy thumbnails, annotations, protection and quotas.
Preview legacy originals read-only and allow permanent cleanup only for
eligible indexed frames. Journal confirmed cleanup and test restart between
file and database operations. Automatic cleanup requires an explicit policy
choice. Use synthetic media in both disposable Core instances.

### M4 implementation checkpoint

- Migrate the private SQLite index in place and preserve exact M3 image
  paths. Use stable timestamp and event ID pagination, typed filters,
  authenticated thumbnails and revisioned annotations.
- Keep the private managed directory from M3. The Wizard checks that root
  and reads filesystem space. An additional managed mount and the
  specification's `/media/camera_events/ha_cem` layout need review before
  changing the existing admin-only media boundary.
- Confirm each manual cleanup from a bounded preview and journal it before
  touching disk. Revalidate expiry, status, protection, revision and path
  ownership. Retry pending work from the journal on startup. Schedule new
  daily plans at 03:30 HA local time only after the administrator enables
  them. Preserve protected events and legacy originals.
- Use 30-day fallback, optional profile/camera/event overrides, 5,120 MiB
  indexed global quota and a 128 MiB filesystem reserve. Stop admitting
  images when a limit would be exceeded. Use cleanup rules to reclaim space.
- Add bounded CAM16 preview from HA's approved local media roots.

Changed backend files include `api.py`, `archive_db.py`, `const.py`,
`diagnostics.py`, `event_store.py`, `events.py`, `legacy.py`,
`manifest.json`, `retention.py`, `runtime.py` and `schema.py` in
`custom_components/ha_cem`. The built panel lives in its `frontend/`
directory. UI sources include `frontend/src/event-view.ts`, `frame-thumb.ts`,
`ha-cem-panel.ts`, `storage-view.ts`, `types.ts` and `wizard.ts`.
Frontend package metadata is v0.5.0. Tests and lab tools changed in
`tests/ha/test_foundation.py`, `tests/ha/test_m4.py`,
`tests/fixtures/ha_cem_fixture/__init__.py`, `frontend/test/panel.test.ts`,
`frontend/ha-test/m3-events.spec.ts`, `frontend/ha-test/m4-archive.spec.ts`,
`frontend/scripts/restart-proof.mjs` and `scripts/install-m1-fixture.py`.

The initial minimum-Core fixture run returned 51 passed and one
date-filter test failure. The test now uses HA's awaited
`async_set_time_zone` method. Slow Linux VHD reads delayed WSL starts and
initial imports. The installation helper installed M4 into both marked
disposable configs after saving separate M3 backups.

### M4 verification — 2026-12-04

| Command or workflow | Result |
| --- | --- |
| `.venv/Scripts/python.exe -m ruff check custom_components tests scripts` and `.venv/Scripts/python.exe -m ruff format --check custom_components tests scripts` | Lint and format passed. |
| `.venv/Scripts/python.exe -m pytest -q` | 4 portable tests passed. |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` | Lint, TypeScript, 9 component tests and bundle build passed. |
| `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest -q tests/ha --tb=short` | 52 passed in 6.66 s. Includes both quotas, low space, injected ENOSPC, v1→v2 migration, same-timestamp paging, authorization, read-only legacy preview, stale edits, symlink rejection and recovery after an injected SQLite rollback following JPEG unlink. |
| `python3 scripts/install-m1-fixture.py VERSION --milestone M4`, followed by `python3 scripts/inspect-m4-upgrade.py` | Both versions migrated schema 1→2. Core 2026.10.4 retained 4 original event IDs and 10 byte-identical JPEGs. Core 2026.12.0 retained 8 original event IDs and 20 byte-identical JPEGs. SQLite integrity checks returned `ok`. |
| On each named Core, `node frontend/scripts/prepare-m1-fixture.mjs VERSION` with `HA_CEM_M3_TLS=1`, then `node .tools/npm/bin/npm-cli.js run test:ha --prefix frontend` with private synthetic sessions | Core 2026.10.4 passed 5 in 41.3 s. Core 2026.12.0 passed 5 in 41.2 s. Includes Wizard read/write check, authenticated lazy thumbnails, exact event links, protection, dry run and canceled and confirmed cleanup of only aged fixture events, legacy preview, and prior milestone regressions. |
| `python3 scripts/inspect-m3-mail.py VERSION` | Stored loopback mail evidence matched 6 messages and 18 decoded JPEGs for minimum Core and 9 messages and 27 decoded JPEGs for stable Core, including earlier disposable regression runs. |
| `node frontend/scripts/restart-proof.mjs VERSION prepare`, `python3 scripts/stop-ha-runtime.py VERSION`, same-Core restart, refreshed sessions and `node frontend/scripts/restart-proof.mjs VERSION verify` | Both passed. Same entry and native panel, draft/rule, exact JPEG digest, indefinite pause, protected annotation and cleanup audit persisted. |
| Repeat the browser command with `HA_CEM_RESUME_ONLY=1` | Core 2026.10.4 passed 5 in 7.6 s after restart and 5 in 8.9 s with the rebuilt panel. Core 2026.12.0 passed 5 in 10.6 s after restart with the rebuilt panel. Both rebuilt-panel runs verified the audit's byte-size display. |

Screenshots are in the ignored `.ha-cem-dev/evidence/M4/VERSION` folders
as `m4-retention-preview.png` and `m4-storage-narrow.png`. The latter was
reviewed at 412 px. Small-file sizes were refined after the initial screenshots.
Only fixture media or use of the local test marker appears in the browser runs.

The initial Core browser readiness failed after launching Core from the
source worktree. Its Python namespace shadowed the installed synthetic
fixture. Starting Core with the marked config directory as the working
directory resolved it. WSL logged optional FFmpeg and TurboJPEG startup
warnings. The image and SMTP workflows used the native fixture without these
libraries. The stable venv has no pytest. The repository fixture package is
pinned to Core 2026.10.4, and stable compatibility was checked with the
actual browser and restart tests. The minimum Core's final display rerun
recreated the entry after the previous native lifecycle test removed it.

### M4 documentation, rollback and review

Added `docs/M4_ACCEPTANCE.md`,
`docs/decisions/0005-m4-private-gallery-and-retention.md` and the read-only
`scripts/inspect-m4-upgrade.py` migration checker. Updated `README.md`,
`CHANGELOG.md`, `ARCHITECTURE.md`, `DATABASE_DESIGN.md`,
`API_SPECIFICATION.md`, `SECURITY_DESIGN.md`, `TEST_PLAN.md`,
`UI_WIZARD_DESIGN.md`, `docs/HA_COMPATIBILITY.md`, the M4 task and this log.
The build regenerated the packaged JS and third-party notices.

To roll back the lab build, stop the selected disposable Core, keep a copy
of its current private SQLite archive and media, and restore the matching
M3 code, private settings and pre-migration archive backups together.
See [M4 verification and rollback](docs/M4_ACCEPTANCE.md).

Android Companion over LAN and Cloudflare remains **NOT RUN** and blocks
production acceptance. HA OS, hardware, provider receipt, external
managed mounts and remote CI remain **NOT RUN**. The managed root stayed
private under the HA config directory; changing to the specified
`/media/camera_events/ha_cem` layout is open for review. Legacy preview
uses the allowed local media mapping and does not migrate files. Stop at
the M4 review gate. M5 and any production installation require separate
authorization.

Both marked Core processes and the loopback SMTP sink were stopped after
the checks. Production configuration and services were outside the test
environment.

## M5 authorization and work plan — 2026-12-04

The owner instructed us to begin the next phase after the M4 review summary.
Develop M5 in disposable Home Assistant while retaining the Android
LAN/Cloudflare release gate and the M4 managed-root review item.

Use HA's existing entity states and registry identities for channel, host
and provider observations. Add bounded persisted incidents, sleep and
battery telemetry, technical alert suppression and integration-initiated
capture budgets. Extend the existing Wizard and native panel. Verify the
minimum Core fixture suite and both native browser targets using synthetic
availability, power and notification states. Vendor and physical-device
checks remain separate.

### M5 implementation decisions

- Monitor existing HA camera availability, host and provider connectivity,
  and configured sleep/charging/battery/solar signals. Keep their status
  independent. Cap active observations at 256. The 30-second fallback
  reads HA memory for freshness and outage deadlines.
- Migrate SQLite to schema 3 in one transaction. Preserve M4 event media
  and pauses. Persist one incident per profile signal until recovery and
  write the alert decision before attempting a send. No automatic replay.
- Opt into health and its technical alerts separately. Commit a profile
  before observation begins. Require operating mode for automatic sends.
  Apply technical quiet hours, maintenance and the scoped health pause.
  Security quiet hours support explicit recipient exceptions.
- Count only HA-CEM capture adapter invocations under each stable capture
  reference. Enforce the strictest active limit before dispatch and preserve
  minute buckets across restart. Display a configurable budget warning.
- Extend the existing Wizard and add Health and Locations. Use explicitly
  mapped sensors and show unavailable or stale telemetry without synthetic
  estimates of provider requests or camera hardware capability.

Changed backend files in `custom_components/ha_cem` include `api.py`,
`capture.py`, `const.py`, `diagnostics.py`, `event_store.py`,
`health.py`, `health_db.py`, `manifest.json`, `notify.py`, `pauses.py`,
`repository.py`, `runtime.py`, `schedule.py`, `schema.py` and
`services.yaml`. The build regenerated `frontend/ha-cem-panel.js` and
`THIRD_PARTY_NOTICES.txt`.

Changed frontend source in `frontend/src` includes `domain.ts`,
`event-view.ts`, `ha-cem-panel.ts`, `health-view.ts`, `pause-view.ts`,
`types.ts` and `wizard.ts`. Updated the frontend package and lock versions.
Verification changes include `tests/fixtures/profile.json`,
`tests/fixtures/ha_cem_fixture/__init__.py`, `tests/ha/test_foundation.py`,
`tests/ha/test_m4.py`, `tests/ha/test_m5.py`, `frontend/test/panel.test.ts`,
`frontend/ha-test/discovery-wizard.spec.ts`, `m3-events.spec.ts`,
`m4-archive.spec.ts`, `m5-health.spec.ts` in the same browser test folder,
`frontend/scripts/restart-proof.mjs`, `scripts/install-m1-fixture.py`
and `scripts/inspect-m4-upgrade.py`.

Added [ADR 0006](docs/decisions/0006-m5-passive-health.md) and
[M5 acceptance and rollback](docs/M5_ACCEPTANCE.md). Updated README,
changelog, API, architecture, database, security, Wizard and compatibility
documentation, the M5 task and test matrix.

### M5 verification — 2026-12-04

| Command or workflow | Result |
| --- | --- |
| `.venv/Scripts/python.exe -m ruff check custom_components tests scripts` and `.venv/Scripts/python.exe -m ruff format --check custom_components tests scripts` | Lint and format passed. |
| `.venv/Scripts/python.exe -m pytest -q` | 4 portable tests passed. |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` | ESLint, TypeScript, 9 component tests and bundle build passed. |
| `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest -q tests/ha --tb=short` | 59 passed in 12.20 s including separate health mute, one incident per outage, recovery, sleep, stale or invalid readings, hysteresis, trend, shared budget persisted over reload, and quiet-hours recipient exception. |
| `python3 scripts/install-m1-fixture.py VERSION --milestone M5`, then `python3 scripts/inspect-m4-upgrade.py --milestone M5` | SQLite 2 to 3 confirmed. Core 2026.10.4 retained 10 original events and 22 byte-identical JPEGs. Core 2026.12.0 retained 14 original events and 32 byte-identical JPEGs. Both integrity checks passed. |
| `node frontend/scripts/prepare-m1-fixture.mjs VERSION` with `HA_CEM_M3_TLS=1`, then `node .tools/npm/bin/npm-cli.js run test:ha --prefix frontend` with private synthetic sessions | Core 2026.10.4 passed all 6 in 1.5 min. Core 2026.12.0 passed all 6 in 1.2 min. Both exercised Wizard configuration, site selection, independent host and sleep status, budget inputs, a synthetic health notification, unchanged capture-call counters and a single sustained incident for the test profile. |
| `node frontend/scripts/restart-proof.mjs VERSION prepare`, then exact-process stop/restart, refreshed sessions and `verify` | Both versions preserved the same open incident, native entry, exact JPEG digest, pause and cleanup audit. |
| Repeat browser test with `HA_CEM_RESUME_ONLY=1` | Core 2026.10.4 passed all 6 in 8.9 s. Core 2026.12.0 passed all 6 in 8.4 s. |
| `python3 scripts/inspect-m3-mail.py VERSION` | Cumulative loopback TLS evidence contained 15 messages and 45 byte-identical MIME JPEGs on minimum Core and 12 messages and 36 byte-identical JPEGs on stable Core. |

Two preliminary minimum-Core browser runs exposed an initial Health view
refresh delay and a fixture assertion that could select another run's
profile. The view now follows the native panel's update generation.
The test waits for the exact committed rule's rows before verifying its
status and alert target. The successful full run used both fixes.

Health screenshots are in the ignored
`.ha-cem-dev/evidence/M5/VERSION/m5-health.png` files. M5 used the
minimum-Core pytest fixture venv and actual native browser runs on both
versions. Optional FFmpeg and TurboJPEG remained absent in the WSL
fixture environment. Both disposable Core processes and the loopback TLS
sink stopped and their listener ports were confirmed closed.

### M5 review and rollback

The documented Home Assistant state-report API works on the two disposable
targets. Physical sleep and wake behavior, Imou/Reolink models and firmware,
provider-reported account quotas, production installs, HA OS and Android
Companion LAN/Cloudflare navigation are **NOT RUN**. The private archive
layout review remains open. Production was outside the test environment.

For version rollback, retain the M5 SQLite 3 archive and settings as a
separate copy and restore the paired M4 code, settings, SQLite 2 archive
and JPEG tree from the marked lab backups. For policy-only rollback,
disable technical alerts or passive health in a staged profile and commit
the new revision. See [M5 rollback](docs/M5_ACCEPTANCE.md#rollback).
Stop at owner review. M6 is not started.

## Marketplace metadata correction — 2026-12-04

The owner reported that Home Assistant Marketplace rejected the custom
repository because `hacs.json` was missing at the root. This work covers
the requested installation metadata and brand asset.

- Added root `hacs.json` with the integration name and Core minimum from
  `custom_components/ha_cem/const.py`. The package uses the default
  `custom_components/ha_cem` layout and committed frontend bundle.
- Updated `custom_components/ha_cem/manifest.json` to point to this
  project's installation documentation and the enabled GitHub issue
  tracker. Added an original 256 × 256 camera icon at
  `custom_components/ha_cem/brand/icon.png`.
- Added the native Marketplace install path to `INSTALLATION.md` and
  extended `tests/portable/test_distribution.py` to verify the two
  manifests agree and allow only the shipped icon alongside the existing
  captured-media exclusion. See the [Marketplace metadata reference](https://contributors.home-assistant.io/marketplace/reference/hacs-json/)
  and [custom integration branding](https://contributors.home-assistant.io/core/integrations/brands/#brand-images-for-custom-integrations).

Local checks passed with `.venv/Scripts/python.exe -m pytest -q`
(4 passed), `.venv/Scripts/python.exe -m ruff check custom_components tests scripts`,
`.venv/Scripts/python.exe -m ruff format --check custom_components tests scripts`
and `git diff --check`. The PNG also passed a decoded size, format and
corner-alpha check and was inspected visually. An inline Python check run
with `/home/hacem/ha-cem-m0/stable-env/bin/python -` in the disposable
WSL environment passed the new metadata through Core 2026.12.0's
`REPOSITORY_MANIFEST_VALUES`, `INTEGRATION_MANIFEST_VALUES`,
`VALID_DOMAIN` and `valid_version` Marketplace validators. The earlier portable
failure came from the blanket PNG exclusion and was fixed with an
exact-path exception.

The repository is public on GitHub. At verification time its default
branch still pointed to `0cd7dd0` and remote `hacs.json` returned HTTP 404.
Installation from the updated GitHub branch is **NOT RUN** and requires
the local changes to reach `main`. Production HA was outside this work.

## Marketplace brand icon refinement — 2026-12-04

The owner confirmed that the Marketplace installation succeeded and
requested the camera icon with a lightning bolt. Updated
`custom_components/ha_cem/brand/icon.png` with a small gold bolt.
Used built-in ImageGen with the existing PNG as the edit reference,
then sized the result to the standard 256 × 256 PNG. The image was
decoded and checked for transparent corners, and the final icon was
inspected visually.

ImageGen prompt: Edit the supplied existing 256px Home Assistant custom
integration icon. Preserve the exact square framing, dark navy
rounded-square tile with transparent outside corners, camera position and
size, cool white body, navy lens ring with turquoise center, navy
indicator dot, and turquoise rear wedge. Add exactly one small flat
golden-yellow lightning bolt in the empty upper-right part of the navy
tile, entirely above the camera and fully inside the tile, approximately
11% of the tile height, as a simple crisp zigzag silhouette readable at
tiny UI sizes. All other elements, placements, shapes and original colors
should stay as close to pixel-for-pixel as possible. Keep the original
framing and tile filling the square. No text, gradients, shading, shadows,
additional marks or decoration. Output square PNG with genuinely
transparent exterior corners.

Both installed integration brand views look up the same packaged icon.
The Marketplace's pre-install image is supplied through the Home
Assistant Brands catalog. The public catalog URL for `ha_cem/icon.png`
returned HTTP 404 while the repository's existing icon returned HTTP 200.
See the [Core brand handlers](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/brands/__init__.py)
and [Marketplace brand image delivery](https://github.com/home-assistant/brands#marketplace-icons).

Local checks passed with `.venv/Scripts/python.exe -m pytest -q`
(4 passed) and `git diff --check`. An inline probe run with
`/home/hacem/ha-cem-m0/stable-env/bin/python -` in the disposable WSL
environment copied the package to a temporary HA configuration and called
the Core 2026.12.0 Brands views over loopback. Both the Integration and
Marketplace views returned HTTP 200 and bytes identical to the new PNG
for `icon.png` and the `dark_icon@2x.png` fallback. The update is in the
local working copy.
The owner's installed instance and the public catalog were outside the
test environment.

## M6 authorization and plan — 2026-12-04

The owner asked to advance the roadmap and replace the commit hashes shown
in Home Assistant Marketplace with readable versions. The screenshot is
evidence of the update screen. An unauthenticated GitHub API read confirmed
that the repository had zero tags and zero published releases.

Prepare `0.9.0` within the M6 scope and keep the manifest, runtime, frontend
package and release identity synchronized. Build a deterministic local
manual-install artifact. Exercise an offline backup and staged restore,
harden file/index ordering, and benchmark gallery queries on synthetic
data. Run the existing suite and both disposable Core targets. The
Marketplace selects a published release's tag, so end-to-end remote
version display remains a publication test. The license decision and
Android, hardware and production gates remain open.
[Marketplace version selection](https://contributors.home-assistant.io/marketplace/guides/releases/#publish-github-releases)

## M6 implementation and verification — 2026-12-04

### Decisions and compatibility

- Selected `0.9.0` from the M6 roadmap range. Use exact tag `0.9.0` and a
  published GitHub Release for Marketplace. CI validates tag and metadata
  agreement and builds a manual-install artifact. There is no publish step.
- The candidate retains archive schema 3 and the M5 HA Store format. The
  backup tool uses the Linux Core `.ha_run.lock` protocol, which was checked
  in the pinned 2026.10.4 runtime and the 2026.12.0 source. Require an offline
  source, a new destination, checked fixed paths and integrity verification.
  Keep the private backup outside the config tree. HA's own backup covers
  its registries, config entry, auth and other general configuration.
- Reject SQLite foreign key and sequence conflicts before publishing a
  frame file. A disk write failure rolls back the pending row. Abrupt
  interruption at the filesystem/SQLite commit boundary can still leave
  an unindexed file. The backup only selects indexed JPEGs and leaves the
  source files untouched.
- Reviewed the HTTP admin checks, authenticated event and frame access,
  exact private paths and one-use SMTP attachment handshake. Kept the
  existing native panel module URL version query and HA 2026.10.4 minimum.
  The Git credential-signature scan reported zero matches across the three
  reachable commits. The tracked runtime-media/credential path scan
  reported zero matches. These were targeted checks.

### Executed checks

| Command or operation | Result |
| --- | --- |
| `.venv/Scripts/python.exe -m ruff check custom_components tests scripts` and `.venv/Scripts/python.exe -m ruff format --check custom_components tests scripts` | PASS, 50 files formatted |
| `.venv/Scripts/python.exe -m pytest -q` | 5 passed, including version agreement, ZIP repeatability and rejection of the commit hash as a tag |
| `node .tools/npm/bin/npm-cli.js run check --prefix frontend` | ESLint, TypeScript, 9 tests, build and license notice generation passed |
| `node .tools/npm/bin/npm-cli.js audit --omit=dev --audit-level=high --prefix frontend` | 0 vulnerabilities reported for production dependencies |
| `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest -q tests/ha tests/portable` | 67 passed on Linux, including 62 HA fixtures |
| `python -m pip check` in both Core venvs | No broken requirements |
| `python scripts/build-release.py --tag 0.9.0` in Windows and Linux | Byte-identical 429,914-byte ZIP, SHA-256 `c6110947590bbddd219e7eea04d0be1f0a18470cd5a2167d383da4397de7cfa1` |
| `python scripts/build-release.py --tag 24db242` | Expected exit 1, the tag must equal `0.9.0` |
| `python -m scripts.benchmark_archive`, `python -m pytest -q -s tests/ha/test_m6.py` | Measured archive pagination and capture burst under synthetic load. Results and method in [M6 runbook](docs/M6_ACCEPTANCE.md). |
| `git diff --check` | PASS |

Installed with `python3 scripts/install-m1-fixture.py VERSION --milestone
M6` for `2026.10.4` and `2026.12.0`. Core ran from each marked
configuration on loopback with the synthetic SMTP TLS CA. For each version,
ran `node frontend/scripts/prepare-m1-fixture.mjs VERSION`,
`node .tools/npm/bin/npm-cli.js run test:ha --prefix frontend` and
`node frontend/scripts/restart-proof.mjs VERSION prepare`. Both versions
passed all six real browser scenarios. Screenshots are under
`.ha-cem-dev/evidence/M6/VERSION`. Tokens were used only inside the
disposable sessions.

- Minimum Core 2026.10.4 used the staged output of
  `python3 scripts/archive_backup.py backup SOURCE BACKUP` and
  `python3 scripts/archive_backup.py restore BACKUP STAGING` inside the
  stopped disposable config. The proof invoked the same CLI functions in
  the local migration harness and preserved the original archive and
  Store paths. After startup, `node frontend/scripts/restart-proof.mjs
  2026.10.4 verify` verified the same config entry, draft, rule, exact JPEG,
  archive audit, pause and health incident. All six resume-mode checks
  passed.
- Stable Core 2026.12.0 ran the verified ZIP as a manual upgrade on schema
  3 and passed all six browser scenarios. Tested rollback using the
  preserved M5 code and a verified staged archive. `node
  frontend/scripts/restart-proof.mjs 2026.12.0 verify 0.7.0` confirmed
  the same entry and data under M5. Reapplied the same 0.9.0 ZIP code,
  restarted Core, and repeated the proof and all six resume-mode checks
  successfully. Kept the original disposable archive and old code
  snapshots to allow reversal.
- Corrected the first backup test's layout so the synthetic HA source and
  destination were siblings. Corrected ZIP ordering and line endings so
  Windows and Linux produced identical bytes. Both cases were rechecked.
- Stopped both Core targets with `scripts/stop-ha-runtime.py`, stopped
  the exact synthetic SMTP helper, and confirmed loopback ports 18123 and
  2525 closed.
- The standalone `python3 scripts/archive_backup.py backup SOURCE BACKUP`
  and `python3 scripts/archive_backup.py restore BACKUP STAGING` commands
  also passed against the stopped stable Core. `cmp` confirmed matching
  SQLite and Store bytes between backup and staged restore. WSL emitted a
  cold-start systemd user-session warning and the command exited 0.

### Modified files and local artifacts

- Runtime and distribution: `custom_components/ha_cem/const.py`,
  `manifest.json`, `api.py`, `diagnostics.py`, `event_store.py`,
  and `frontend/ha-cem-panel.js` in the component.
- Frontend and browser proof: `frontend/package.json`,
  `frontend/package-lock.json`, `frontend/src/types.ts`,
  `frontend/test/panel.test.ts`, `frontend/ha-test/m3-events.spec.ts`,
  `frontend/ha-test/m4-archive.spec.ts`, `frontend/ha-test/m5-health.spec.ts`,
  and `frontend/scripts/restart-proof.mjs`.
- Tools and CI: `scripts/archive_backup.py`,
  `scripts/benchmark_archive.py`, `scripts/build-release.py`,
  `scripts/release_metadata.py`, `scripts/install-m1-fixture.py`
  and `.github/workflows/checks.yml`.
- Python tests: `tests/ha/test_foundation.py`, `tests/ha/test_m4.py`,
  `tests/ha/test_m6.py` and `tests/portable/test_distribution.py`.
- Documentation: `README.md`, `CHANGELOG.md`, `INSTALLATION.md`,
  `SECURITY.md`, `SECURITY_DESIGN.md`, `TEST_PLAN.md`,
  `docs/M6_ACCEPTANCE.md`, `tasks/M6_RELEASE.md` and `PROGRESS.md`.
- Generated `.ha-cem-dev/artifacts/ha-cem-0.9.0.zip` and its
  `.zip.sha256`. Evidence, synthetic input and runtime files are ignored.

### Release gate

- NOT RUN: GitHub CI execution and installation of a published numbered
  release from HA Marketplace. The owner previously reported successful
  Marketplace installation at a commit. Official Marketplace guides explain
  how a published release's tag becomes the available version. Publish
  only after explicit authorization and a license decision, then verify both
  displayed versions in a disposable HA OS installation.
- NOT RUN: Android Companion over LAN and Cloudflare and actual camera,
  provider and external SMTP validation. WSL lacks FFmpeg and libturbojpeg.
  Fixture snapshots, loopback TLS SMTP and private archive flows passed.
- OPEN: license approval and site archive layout. Production Home
  Assistant, remote branches and GitHub Releases were left unchanged.
  Stop at the M6 review gate before publication or post-v1 work.

## M6 Marketplace continuation — 2026-12-04

- Read the public GitHub repository, tags and releases endpoints for
  `gnusma/HA-Camera-Event-Manager` with PowerShell `Invoke-RestMethod`
  and `Invoke-WebRequest`. The repository was public on `main` and had zero
  tags and zero releases.
- Ran `.venv/Scripts/python.exe -m pytest -q`. All five tests passed.
  `Get-FileHash .ha-cem-dev/artifacts/ha-cem-0.9.0.zip` matched the expected
  SHA-256 `c6110947590bbddd219e7eea04d0be1f0a18470cd5a2167d383da4397de7cfa1`.
- Ran the ignored development probe in the installed Core 2026.12.0 venv:

  ```powershell
  wsl.exe -d HA-CEM-M0 -u hacem --cd /home/hacem/ha-cem-m0/worktree --exec /home/hacem/ha-cem-m0/stable-env/bin/python '/mnt/e/_Code/HA Camera Event Manager/.ha-cem-dev/m6-marketplace-version-probe.py'
  ```

  PASS. The actual Marketplace repository and update entity classes showed
  `fc2f56e` and `24db242` for the installed and available commit, ignored
  draft and opt-in beta releases in normal mode, and reported `0.9.0` as
  latest and then installed after the issued version selection. The GitHub
  response and disk write were substituted locally. Live GitHub download and
  the on-screen Marketplace update remain NOT RUN.
- Updated `docs/M6_ACCEPTANCE.md` and `PROGRESS.md` with the numbered version,
  repository update interval and Android evidence steps.
- Awaiting explicit license and public release approval. Android over LAN
  and Cloudflare, real camera/provider tests and external SMTP remain NOT
  RUN. A separate Android-accessible HA installation and supported test
  devices are still needed. Production HA and the public repository were
  untouched.

## M6 panel patch 0.9.1 — 2026-12-04

The user's screenshots showed a native panel header without a return
control, and the generic discovery failure banner. The screenshot does
not identify the failed API request or the live installation's state.

- Added a keyboard-accessible **Back** arrow on desktop and narrow layouts.
  Follow Home Assistant's same-app history marker to return to the
  preceding page. A directly opened link takes the user to the default
  dashboard. The existing unsaved-changes confirmation guards the arrow.
  Preserve the history marker for navigation between views and the Wizard.
  [Home Assistant routing and panels](https://contributors.home-assistant.io/frontend/architecture/routing-and-panels/)
- Validate status by API schema and accept a compatible response with an
  earlier milestone label. Distinguish an unavailable API, an unsupported
  status response and unavailable discovery data. The Back arrow can be
  used with discovery unavailable. No API or authorization changes.
- Bumped the candidate to `0.9.1` to differentiate the patch in package
  metadata and the versioned panel asset URL. Archive schema remains 3.
  `python scripts/build-release.py --tag 0.9.1` generated
  `.ha-cem-dev/artifacts/ha-cem-0.9.1.zip` and checksum
  `8f2563801a08ee6ac6b10148a7591aa9b2524a8aa06e46f3123f9095fa41fcb4`.
- Changed `frontend/src/ha-cem-panel.ts`, `frontend/src/types.ts`,
  `frontend/test/panel.test.ts`, `frontend/ha-test/native-panel.spec.ts`,
  `frontend/ha-test/m2-rules.spec.ts` and `frontend/scripts/restart-proof.mjs`.
  Version metadata is in
  `frontend/package.json`, `frontend/package-lock.json`,
  `custom_components/ha_cem/const.py` and `custom_components/ha_cem/manifest.json`.
  Rebuilt `custom_components/ha_cem/frontend/ha-cem-panel.js` and updated
  `README.md`, `CHANGELOG.md`, `INSTALLATION.md`, `docs/M6_ACCEPTANCE.md`,
  `TEST_PLAN.md` and `PROGRESS.md`.
- `node .tools/npm/bin/npm-cli.js run check --prefix frontend` passed
  lint, type checking, 11 component tests and the build.
  `.venv/Scripts/python.exe -m pytest -q` passed all five portable tests.
  `.venv/Scripts/python.exe -m ruff check custom_components tests scripts`
  and `git diff --check` passed.
- `npm run test:ha -- native-panel.spec.ts` passed on disposable Core
  `2026.12.0` for direct-link fallback, Back from a dashboard and the
  Wizard, narrow sidebar access, auth, reload and unload. The initial test
  waited for the short dashboard URL before its router canonicalized it.
  The new assertion waits for the dashboard UI. Screenshots are under
  `.ha-cem-dev/evidence/0.9.1/2026.12.0`.
- `python -m pytest -q tests/ha` passed all 62 Linux HA fixture tests.
  `npm run test:ha` on Core `2026.10.4` passed the native navigation
  scenario and the M1, M3, M4 and M5 scenarios. It exposed a race in the M2 assertion:
  the maintenance button's label matched the check before its request
  completed. The test now waits for the rendered maintenance status
  before firing the synthetic signal. The isolated rerun with
  `npm run test:ha -- m2-rules.spec.ts` passed.
  Screenshots are under `.ha-cem-dev/evidence/0.9.1/2026.10.4`.
- Stopped both disposable Core instances and the synthetic TLS SMTP
  helper. Confirmed loopback ports 18123 and 2525 are closed.
- Live installation, on-device Android acceptance and publication are
  pending. The patch can be rolled back with the previous package and its
  matching backup if needed, as described in [Installation](INSTALLATION.md).

## M6 panel patch 0.9.2 — 2026-12-04

### Decisions

- Add Home Assistant's built-in `ha-icon` with MDI names to action buttons,
  panel navigation and Wizard steps. Keep visible labels and screen-reader
  names. There is no new icon dependency.
  [Home Assistant icon component](https://github.com/home-assistant/frontend/blob/dev/src/components/ha-icon.ts)
- Manual discovery refresh reports progress, completion time or failure.
  A click during an existing refresh observes that same request. Background
  refreshes retain the latest successful manual refresh timestamp.
- Add **Preview still** per camera entity in Cameras and Wizard step 2.
  Identify the exact registered stream or channel by its stable HA
  reference. Confirm local mains power before requesting one native
  JPEG. Reject configured battery, solar, cloud and hybrid entities,
  disabled or unavailable entities, stream-backed still sources and
  global or camera capture pauses. Do not fetch any image on page render
  or discovery. Use HA's native still method, shared capture workers and
  request budgets, and resize the result in the executor. The response is
  private and creates no event or notification. Archive schema remains 3.
  [Core camera image contract](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/camera/__init__.py)

### Files

- UI: `frontend/src/icons.ts`, `camera-preview.ts`, `entity-picker.ts`,
  `ha-cem-panel.ts`, `styles.ts`, `wizard.ts`, `event-view.ts`,
  `health-view.ts`, `pause-view.ts`, `rule-replay.ts` and `storage-view.ts`.
- Backend: `custom_components/ha_cem/api.py` and `capture.py`.
- Version and build: `custom_components/ha_cem/const.py`,
  `manifest.json`, bundled `frontend/ha-cem-panel.js`, and frontend
  `package.json` and `package-lock.json`.
- Verification: `frontend/test/panel.test.ts`,
  `frontend/ha-test/native-panel.spec.ts`, and `tests/ha/test_m6.py`.
- Documentation: `API_SPECIFICATION.md`, `CHANGELOG.md`, `INSTALLATION.md`, `README.md`,
  `SECURITY_DESIGN.md`, `TEST_PLAN.md`, `docs/M6_ACCEPTANCE.md`
  and `PROGRESS.md`.

### Checks and remaining gates

- `node .tools/npm/bin/npm-cli.js run check --prefix frontend` passed lint,
  type checking, 12 component tests and the build. Portable pytest passed
  all 5 tests. Ruff and `git diff --check` passed. Source audit covered
  all 62 lines declaring buttons. The named icons use the built-in HA icon
  element, and the synthetic browser test verifies a rendered preview icon.
  The upstream MDI names check found 59 distinct valid names.
- `python -m pytest -q tests/ha --tb=short --show-capture=no` passed all
  63 tests in the minimum Core environment. The first new test referenced
  a camera counter initialized only by the disposable browser fixture.
  The fixture test now substitutes the native camera method and proves
  the endpoint never calls it for anonymous, reader, unconfirmed,
  stream-backed, paused or configured battery requests.
- `npm run test:ha -- native-panel.spec.ts` passed on the disposable
  Core 2026.10.4 and 2026.12.0. It verified that entering the Wizard made zero camera
  requests and that the one confirmed request went to the exact synthetic
  substream. An initial assertion used a non-relative Playwright locator.
  The corrected locator passed. Evidence is under
  `.ha-cem-dev/evidence/0.9.2/`. The minimum Core readiness wait initially
  timed out during the WSL cold start. The rerun passed after Core booted.
  Stopped both disposable instances and confirmed loopback ports 18123 and
  2525 are closed.
- `python scripts/build-release.py --tag 0.9.2` generated
  `.ha-cem-dev/artifacts/ha-cem-0.9.2.zip` and its SHA-256 file. Expected
  SHA-256: `e88898d0b41fdb0a8d28b38d6e75dd683a3dbfd576c02dafbb064c0a0d836981`.
- Physical cameras, Android over LAN and Cloudflare and public Marketplace
  remain NOT RUN. Vendor-specific JPEG behavior must be checked on the
  chosen test devices. Rollback uses matching code and a backup as described
  in [Installation](INSTALLATION.md). Publication still requires approval.

## M6 first numbered release authorization — 2026-12-04

The public GitHub API returned no tags or releases. Remote `main` was
`d54dff5` and that commit already declared `0.9.2` in its manifest. This
explains the installed and available commit hashes reported by Marketplace.
The owner approved the MIT license and publication of GitHub Release
`0.9.2`. Site acceptance remains separate.

- Set the copyright notice to the repository owner's public handle, Gnusma.
- Added `LICENSE` at the root and under `custom_components/ha_cem` for the
  Marketplace installation. Included the component copy in the manual ZIP
  through `scripts/build-release.py`. Added a package test requiring both
  copies to match. Updated `README.md`, `CHANGELOG.md` and
  `docs/M6_ACCEPTANCE.md`.
- `.venv/Scripts/python.exe -m pytest -q` passed all five portable tests.
  Ruff lint and format checks and `git diff --check` passed. The CLI
  `python scripts/build-release.py --tag 0.9.2` produced ZIP SHA-256
  `162bd0305c0c00d8934a2d040172d2dd016a173c72439d1832965226ec450c5e`.
  The new ZIP contains the license and the existing verified runtime.

## M6 first numbered release published — 2026-12-04

- Pushed `a7ce083bcd3be088d4e943a5b67503a3d8768b90` to `main`
  and published [GitHub Release 0.9.2](https://github.com/gnusma/HA-Camera-Event-Manager/releases/tag/0.9.2)
  at 2026-12-04 12:45:20 UTC. The public GitHub API and `git ls-remote`
  confirmed the exact tag and commit, matching tagged manifest version,
  MIT license and a regular, non-draft release.
- Published the ZIP and SHA-256 file as release assets. The browser file
  chooser lacked extension file access. Uploaded the prepared artifacts
  through the official GitHub Releases Assets API and verified the public
  asset digests. The ZIP is 442,135 bytes and its digest is
  `162bd0305c0c00d8934a2d040172d2dd016a173c72439d1832965226ec450c5e`.
- Read-only inspection of the owner's Marketplace tab showed
  `Version d54dff5 installed, 0.9.2 available`. The update and restart
  controls were left untouched. Production installation and device
  acceptance remain outside this check.
- Both [release CI runs](https://github.com/gnusma/HA-Camera-Event-Manager/actions/runs/47337192423)
  passed the portable checks and failed HA fixture collection because the
  raw fixture venv lacked `turbojpeg`. Added the Core camera manifest's
  `PyTurboJPEG==1.8.3` pin to the local test-only requirements.
  `python -m pip install -r requirements-ha-test.txt` and
  `python -m pip check` passed in the existing Linux fixture venv.
  `python -m pytest -q tests/ha --tb=short --show-capture=no` passed
  all 63 fixtures. The requirements follow-up and this verification
  entry are local. Hosted CI for that follow-up is NOT RUN.
  [Core 2026.10.4 camera manifest](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/components/camera/manifest.json)

## M6 site acceptance continuation — 2026-12-04

The owner asked to continue after publishing 0.9.2 and confirmed that only
the working Home Assistant installation is available. The next roadmap
gate is site acceptance toward 1.0. Post-v1 development remains outside
the approved phase. Available verification uses the marked loopback WSL
fixture and synthetic cameras.

- Downloaded both assets from the published
  [Release 0.9.2](https://github.com/gnusma/HA-Camera-Event-Manager/releases/tag/0.9.2).
  PowerShell `Invoke-WebRequest` and `Get-FileHash` confirmed that the
  release ZIP matched its SHA-256 file and the published digest
  `162bd0305c0c00d8934a2d040172d2dd016a173c72439d1832965226ec450c5e`.
  Extracted exactly that ZIP into marked, stopped disposable Core
  2026.12.0. The staging probe checked the archive root, regular files,
  manifest version, MIT license and instance lock, then preserved the
  prior integration code before replacing the disposable package.
- `node .tools/npm/bin/npm-cli.js run test:ha --prefix frontend` passed
  all 6 native browser scenarios against that exact public ZIP. The
  synthetic camera, exact private event links, loopback TLS SMTP, retention,
  health and native panel checks passed. Before and after a Core restart,
  `node frontend/scripts/restart-proof.mjs 2026.12.0 prepare` and
  `node frontend/scripts/restart-proof.mjs 2026.12.0 verify` confirmed
  the same entry, draft and rule, exact JPEG, archive audit, pause and
  health incident. All 6 resume-mode browser scenarios passed afterward.
  Evidence is in `.ha-cem-dev/evidence/site-release-0.9.2/2026.12.0`.
- Created a separate clean Linux venv with Python 3.14 and installed only
  `requirements-ha-test.txt`, including the existing local PyTurboJPEG
  pin. `python -m pip check` passed. The installed versions were Core
  2026.10.4 and PyTurboJPEG 1.8.3. In that clean venv,
  `python -m pytest -q tests/ha --show-capture=no --tb=short` passed
  63 tests. The local CI dependency correction has independent clean-venv
  evidence. The hosted workflow for the correction remains NOT RUN.
- Portable `.venv/Scripts/python.exe -m pytest -q` passed all five tests.
  Stopped disposable Core and the synthetic TLS SMTP service after testing.
  Confirmed both loopback ports were closed.
- Updated `tasks/M6_RELEASE.md`, `docs/M6_ACCEPTANCE.md`, `TEST_PLAN.md`
  and `PROGRESS.md` with the published-state evidence and the remaining
  site procedure. The notification check distinguishes the exact event
  opened by Snapshot and the notification tap from the filtered gallery
  opened by Archive.
- Android Companion over LAN and Cloudflare, HA OS Marketplace install
  and rollback, real camera/provider tests, site SMTP and archive layout
  are BLOCKED or NOT RUN. The available production instance is outside
  the authorized test setup.

## M6 LAN and restart verification — 2026-12-04

- The owner approved using a separate WSL Home Assistant for the LAN
  acceptance. Staged the verified public 0.9.2 ZIP in a fresh disposable
  Core 2026.12.0 config named `HA-CEM Disposable Companion LAN`, with
  `mobile_app` enabled and HTTP on loopback port 18124. Verified HTTP 200
  and confirmed onboarding is pending. Core reverted the initial YAML
  HTTP setup when the confirmation window expired. Seeded the confirmed
  loopback listener in the marked test config and verified that it starts
  on the intended port. Installed `ffmpeg` and
  `libturbojpeg0` in the disposable WSL distribution for camera tests.
  The local relay probe forwarded onboarding from its allowed loopback
  peer and rejected a second source. The LAN relay stays off pending the
  approved handset's local address. No Windows firewall changes or
  production changes were made.
- The synthetic M3 browser scenario passed against the public ZIP.
  A local two-minute test in `check-pause-restart.ps1` sent baseline
  notifications to synthetic targets, stopped the exact marked WSL
  Core, and started a new Core process. Both channels were suppressed for
  a fresh event while the original deadline remained active. That event
  still produced archived JPEGs. After expiry a new event submitted both
  channels, preserved the baseline JPEG bytes and did not replay the
  suppressed event. Verified the exact Snapshot URI, archive rule URI,
  Live View entity URI and authenticated last-frame JPEG in the push payload.
- `python3 scripts/inspect-m3-mail.py 2026.12.0` matched 69 byte-identical
  MIME JPEGs in 23 received messages in the local TLS mailbox, including
  the two timed-pause baseline and post-expiry messages. The mailbox
  does not relay to external recipients. `.venv/Scripts/python.exe -m
  pytest -q` passed 5 tests.
- The six-test browser rerun passed five scenarios and timed out during
  M4 fixture seeding. An interrupted synthetic event then appeared in
  the cleanup preview. Preserved that archive, let Core create a fresh
  fixture archive, and waited for the packaged integration to load.
  The targeted `test:ha -- m4-archive.spec.ts` rerun passed with one case.
  Restored the original synthetic archive and kept the retry archive.
  Stopped the verification Core and synthetic SMTP and confirmed ports
  18123 and 2525 are closed. The separate Companion lab remains on
  loopback port 18124, with the LAN relay closed.
- [HA's Marketplace integration guide](https://contributors.home-assistant.io/marketplace/guides/integrations/#restarts)
  requires a Core restart to apply updates to already-loaded integrations.
  Documented the restart and config entry Reload behavior in
  `INSTALLATION.md`. Preserved the native package and schema. Updated
  `docs/M6_ACCEPTANCE.md` and `TEST_PLAN.md` for the different test
  evidence and manual continuation steps. Disposable probes live in
  `.ha-cem-dev/site-acceptance/` and are excluded from source control.
- Handset delivery and the three taps on Android over Wi-Fi are BLOCKED
  pending the phone connection and observation. Native camera capture,
  site SMTP receipt with JPEG and the pause scenario with those physical
  endpoints are BLOCKED pending approved endpoints and configuration in
  the test instance. The synthetic and real-device gates remain separate.

## HAOS App packaging assessment — 2026-12-04

- The owner's Coral Event Detector screen shows a Supervisor-managed
  Home Assistant App with Ingress and per-app lifecycle controls. A running
  app can restart independently of Core. Ingress provides an authenticated
  web interface with a sidebar entry. The current Camera Event Manager
  package loads directly in Core and follows the Marketplace restart policy.
  [Ingress guide](https://contributors.home-assistant.io/apps/guides/ingress/)
  [App restart action](https://www.home-assistant.io/actions/hassio.app_restart/)
  [Marketplace integration restart policy](https://contributors.home-assistant.io/marketplace/guides/integrations/#restarts)
- A separate HAOS App prototype would need to exercise Core API adapters,
  administrator authorization, stable Companion event routes, and access
  to the exact JPEG after an app-only update. An archive migration must
  preserve event and frame IDs, saved profiles, and active pauses. A hybrid
  deployment can retain a small native integration for the existing HA
  routes and lifecycle hooks, with Core restart still required when that
  integration updates. The current WSL Core fixture cannot validate the
  Supervisor lifecycle. Architecture changes require a scope decision and
  acceptance on disposable HAOS. No runtime tests were run for this assessment.

## M6 HAOS App migration candidate 0.9.3 — 2026-12-04

- The owner approved the migration. App mode is optional and selected via the
  existing integration's options form. It runs the existing rule, archive,
  health and pause implementation in the App. The Core entry keeps the native
  sidebar, exact event and image URLs, permission checks, existing camera
  adapters, notification targets and `ha_cem.*` actions. Switching modes closes
  the old runtime. Compatible App updates use the Supervisor lifecycle.
- The App connects through the authorized Supervisor Core REST and WebSocket
  proxies. The Core bridge accepts only its named operations with both a HA
  administrator and a 64-digit private pairing key. The App does not map a host
  port. SMTP resolves a one-use copy of the exact archived JPEG and removes its
  temporary file. The App atomically imports a verified archive backup into
  private persistent storage. The existing Core archive remains available for
  rollback.
- Added `custom_components/ha_cem/app_bridge.py`, `app_transport.py` and the
  `haos_app/` worker, manifest template, translations and Dockerfile. Updated
  integration setup, the API, capture, config flow, discovery, health, legacy
  previews, media source, notifications, panel, runtime, metadata and English
  translations. Updated frontend package versions and the paired ZIP builder.
  Added App authorization and packaging coverage in `tests/ha/test_foundation.py`
  and `tests/portable/test_distribution.py`. Installation and rollback are in
  `docs/HAOS_APP_MIGRATION.md`, linked from `README.md` and `INSTALLATION.md`.
- The first split-process tests exposed a missing `action:` normalization for
  push, a shutdown cleanup issue and the difference between the direct Core
  and Supervisor WebSocket paths. The actual HAOS test then showed that the
  Supervisor proxy strips the custom pairing header. The worker now passes
  the pairing key in its bounded JSON envelope. The Core-to-App HTTP connection
  retains its private header.
- The WSL Core/App tests imported a checksummed fixture backup, enabled App mode
  through the real config-entry flow and served the same JPEG, drafts and pauses.
  The targeted `test:ha -- m3-events.spec.ts` browser case passed with synthetic
  native and script capture, private links, Android payloads and local TLS SMTP.
  The two-minute pause proof stopped and restarted the App process with the
  same Core PID, confirmed both channels were suppressed while capture continued,
  and confirmed delivery resumed on a fresh event without replay.
- The TLS mailbox inspection matched 21 byte-identical archived JPEG files
  in 7 App-created messages, excluding the original imported events.
  `node .tools/npm/bin/npm-cli.js run check --prefix frontend` passed lint,
  type checks, 12 component tests and the frontend build. The Windows
  portable `python -m pytest -q` check passed all 5 tests.
- `python scripts/build-release.py --tag 0.9.3 --haos-app` created both
  checksummed local candidates. The integration ZIP SHA-256 is
  `e8e10dbd7a7d0cfa7a0b538d1b81e2a487377efc1da87d54c6be3687010272ab`.
  The local App ZIP SHA-256 is
  `0d4dc08d41ba399cde65241816bc3ca0fff96c4b4a69fb0e27b5b5b6c4d64ef4`.
- Preserved the native capture timeout range of 1–120 seconds. The paired
  worker and bridge use a separate bounded deadline for capture calls.
- Booted a loopback-only HAOS 18.4 amd64 VM from the checksum-verified official
  appliance. Its actual Supervisor and Core ran 2026.12.0. Installed and built
  local App 0.9.3 from the ZIP. After rebuilding with the Supervisor-compatible
  envelope, the actual App served the migrated JPEG byte for byte and stored
  a new draft and timed pause. The separately versioned update test uses the
  same App source with a local test-only 0.9.4 version.
- `ha apps update local_ha_cem` completed successfully in the disposable VM.
  The updated App returned 0.9.4. The Core container ID and start time stayed
  identical. The imported JPEG SHA-256, new draft ID and complete active
  pause record matched across the update. The 0.9.4 build was an isolated
  lifecycle test. The delivered 0.9.3 bundles also include the capture timeout
  compatibility correction recorded above.
- `python -m pytest -q tests/ha --tb=short --show-capture=no` passed 64 HA
  fixture tests on Core 2026.10.4. Ruff and `git diff --check` passed. The
  actual Supervisor build and update covered amd64. Android handset behavior,
  physical camera capture and receipt at a site SMTP mailbox remain NOT RUN.
  Installation and restart actions were limited to disposable environments.
  The final bridge revision passed all 8 foundation and authorization cases.
  Requested a clean shutdown of the HAOS VM and stopped the WSL pipeline
  fixtures after verification. Retained their private test data for the next
  acceptance session.

## M6 GitHub App distribution and automatic updates — 2026-12-04

- Kept the Core bridge in the existing Marketplace repository. Prepared a separate
  source-build Supervisor repository at the canonical URL
  `https://github.com/gnusma/HA-Camera-Event-Manager-Apps`. Marketplace rejects
  repositories identified as App stores. Supervisor derives the GitHub App identity
  `cf7ccc1f_ha_cem` from the exact URL. Updating it preserves that App's data under
  the same identity and replaces its container independently of Core. References:
  [Marketplace repository behavior](https://contributors.home-assistant.io/marketplace/how-it-works/),
  [App repository configuration](https://contributors.home-assistant.io/apps/guides/repository/),
  [Supervisor update behavior](https://contributors.home-assistant.io/apps/how-apps-work/#updating),
  [Core restart behavior](https://contributors.home-assistant.io/marketplace/guides/integrations/#restarts).
- Added **App source** to the integration's options with fixed Supervisor origins.
  Previously paired local entries continue to work, and the fresh configuration
  form defaults to GitHub. Both paths use the existing private key and authenticated
  administrator boundary. The published bridge is still the separate Core update
  channel. App releases can increment their own version using `--app-version`.
- Documented the first install, Auto update toggle and cutover from the old native
  integration or the local App. Each App identity has its own private data mount.
  The new `backup-app` command locks the stopped App and exports only validated
  configuration, indexed archive media and SQLite metadata for verified import.
  Keeping the old installation stopped retains a rollback point.
- Modified `custom_components/ha_cem/__init__.py`, `app_bridge.py`,
  `config_flow.py`, `const.py`, `strings.json`, `translations/en.json`,
  `haos_app/repository.yaml.in`, `haos_app/STORE_README.md`,
  `scripts/archive_backup.py`, `scripts/build-release.py`,
  `scripts/release_metadata.py`, `.github/workflows/checks.yml`,
  `tests/ha/test_foundation.py`, `tests/portable/test_distribution.py`,
  `README.md`, `INSTALLATION.md`, `CHANGELOG.md`, `TEST_PLAN.md`,
  `docs/HAOS_APP_MIGRATION.md` and this log.
- `python -m pytest -q tests/ha` in the WSL Home Assistant fixture environment:
  65 passed. `.venv/Scripts/python.exe -m pytest -q tests/portable`: 6 passed,
  including deterministic archives and an App-only version bump with a byte-identical
  bridge archive. `.venv/Scripts/python.exe -m ruff check custom_components haos_app
  scripts tests` and `ruff format --check` with the same paths: passed, 55 files.
  `python3 scripts/archive_backup.py backup-app <disposable App data> <new export>`
  and `python3 scripts/archive_backup.py restore <export> <staging>`: passed in WSL.
  The manifest contained 116 JPEGs, configuration and the database. Holding
  `application.lock` caused the export to refuse the operation without creating
  the destination.
- `node .tools/npm/bin/npm-cli.js run check --prefix frontend`: passed lint,
  TypeScript, 12 frontend tests, bundle and license notice generation. `git diff
  --check` passed. The committed frontend bundle and license notices reproduced
  byte for byte. `node .tools/npm/bin/npm-cli.js audit --omit=dev --audit-level=high
  --prefix frontend` reported zero production dependency vulnerabilities.
- `.venv/Scripts/python.exe scripts/build-release.py --tag 0.9.3 --haos-app`
  produced these SHA-256 verified archives in `.ha-cem-dev/artifacts`.
  - `ha-cem-0.9.3.zip`: `478ed71e329f3499f1c831a63815c3491209ff154f92730e81b2b02cf7682df9`
  - `ha-cem-haos-app-0.9.3.zip`: `63ba8a30dafdc905f7437fb65139ecf05d6a170e51d25bb59bac7e98a9934d00`
  - `ha-cem-app-repository-0.9.3.zip`: `decb0ef93276bbccd7c0ba6f1da31d0dc5db83fe4d9830ede93adc692abb3708`
- GitHub release `0.9.3` and the separate public App repository are pending explicit
  publication approval. Public Store installation and automatic Supervisor updates
  are NOT RUN. The previous manual Supervisor upgrade was on a local App. The M6
  real Android, physical camera and site SMTP gates remain open. No production
  HA installation or configuration was changed.

### Public App repository access check

- Reproduced the reported Git username error using `GIT_TERMINAL_PROMPT=0`
  and `git -c credential.helper= ls-remote --exit-code <App repository> HEAD`
  without GitHub credentials. The App URL returned exit code 128 and its
  unauthenticated GitHub repository API returned HTTP 404. The Supervisor
  repository ID in the report matched the expected `cf7ccc1f`.
- The existing integration repository passed the same anonymous Git check and
  identified public commit `5cc5c65`, whose integration manifest reports `0.9.3`.
  GitHub still reports `0.9.2` as its latest numbered release.
- Added the anonymous access check to `docs/HAOS_APP_MIGRATION.md`. The App
  Store installation is blocked until the separate repository is publicly
  accessible. The numbered bridge release still needs publication approval.
  No GitHub or production Home Assistant changes were made.

## M6 public GitHub distribution 0.9.3 — 2026-12-04

- The user approved creating the public App Store repository and publishing the
  numbered Core bridge release. Used the current public, CI-verified source
  commit `5cc5c65658b70c4fde5dc2c637bda627ab73282b` for the bridge tag. Both
  GitHub `portable` and `ha-fixtures` checks concluded success on that commit.
  The local packaging check `python -m pytest -q tests/portable` passed 6 tests.
- Published [Camera Event Manager Apps](https://github.com/gnusma/HA-Camera-Event-Manager-Apps)
  at commit `8093fa84d0cbf38e01ba8dd1eb565191f8a1c607` with default branch
  `main`. The payload came from the curated checksummed App repository ZIP.
  `git -c credential.helper= clone -v --recursive --depth=1 --shallow-submodules --
  https://github.com/gnusma/HA-Camera-Event-Manager-Apps <verification directory>`
  with `GIT_TERMINAL_PROMPT=0` passed. The checkout contains `repository.yaml`
  and `ha_cem/config.yaml` with version `0.9.3` and slug `ha_cem`. All 47 Git
  blobs in the public clone matched the checksummed App bundle byte for byte.
- Published [Release 0.9.3](https://github.com/gnusma/HA-Camera-Event-Manager/releases/tag/0.9.3)
  and verified the public latest-release response, exact tag target and both
  downloadable assets. The public integration ZIP SHA-256 matched
  `478ed71e329f3499f1c831a63815c3491209ff154f92730e81b2b02cf7682df9`.
- The disposable HAOS 18.4 amd64 VM with Supervisor 2026.12.0 added the public
  URL through the Supervisor Store API (`POST /store/repositories`). Supervisor
  cloned `cf7ccc1f`, advertised `0.9.3`, built and installed
  `cf7ccc1f_ha_cem`, and returned `auto_update: true` after it was enabled via
  `POST /addons/cf7ccc1f_ha_cem/options`. No second public App version was
  published, so an automatic version transition remains NOT RUN.
- The disposable Core used the downloaded bridge archive. The initial Core
  restart loaded the new code. The shipped options flow paired the GitHub App
  at `cf7ccc1f-ha-cem`, and authenticated `/api/ha_cem/status` returned App mode
  and version `0.9.3`. The Home Assistant panel JavaScript loaded at
  `/ha_cem_app_assets/ha-cem-panel.js?v=0.9.3`. The Core container ID and
  start timestamp matched before and after the final pairing verification.
  The VM speed required a longer worker startup wait before rechecking.
- This operation modified GitHub release metadata and the separate App Store
  repository. The local verification and test status are recorded in
  `docs/HAOS_APP_MIGRATION.md`, `TEST_PLAN.md` and this log. Production Home
  Assistant was not modified.

### App Store install feedback — 2026-12-04

- The user reported no visible response after clicking Install. Read the public
  App manifest and Dockerfile directly from GitHub. They are reachable and still
  specify App `0.9.3`, Core `2026.12.0` or newer, and `amd64` and `aarch64`.
  The published source App is built by Supervisor during installation. The public
  GHCR base image `2026.12.0` had about 693 MB of compressed layers for `amd64`
  and 678 MB for `aarch64` before host cache reuse. A cold pull may take several
  minutes, while the previous disposable installation recorded a successful
  `Starting build` and installation for `cf7ccc1f_ha_cem`.
- The user's Supervisor logs and installed Core version were unavailable. The
  cause on that installation remains unverified. Check Settings → System → Logs
  → Supervisor for `cf7ccc1f_ha_cem` after a single click, and distinguish build
  activity, an install error and a click that never starts a Supervisor job.
  No code, publication or production HA changes were made.
- The user's follow-up from the Core Supervisor WebSocket logger reported
  `App Camera Event Manager is already installed` for `cf7ccc1f_ha_cem`.
  Supervisor recognizes the GitHub App as installed. Continue from the installed
  App page to pair, start and enable automatic updates. Running state and
  pairing on the user's installation are still unverified.

## M6 standalone HAOS App candidate 0.9.4 — 2026-12-04

- The user approved an HAOS App with Open Web UI, Show in sidebar and no
  manually configured bridge. The existing Marketplace integration remains a
  separate supported deployment. The new App keeps the same Supervisor slug
  and storage location. Its first bridge-to-Ingress upgrade is an explicit
  breaking-version transition. Later compatible App-only updates use Supervisor.
- The App uses Supervisor Ingress for browser authentication. It verifies the
  request transport peer, Supervisor's user ID and the `system-admin` group.
  Supervisor 2026.12.0 strips client-provided remote-user headers. State-changing
  requests additionally require the App browser's JSON request header. The
  Supervisor token stays server-side for Core API calls.
- Direct Core WebSocket registry discovery and subscriptions reuse the shared
  catalog, rule engine, Wizard, archive, pause and retention logic. The App uses
  the Core camera proxy for explicit mains-camera stills. An approved script may
  write a temporary JPEG under `/share/ha_cem_capture`, which the App reads with
  the existing bounded file checks. Legacy previews use a read-only `/media`
  mount. Direct native battery/solar capture is capability-gated because Core's
  proxy does not expose a no-stream guarantee.
- App-owned SMTP optionally sends MIME JPEGs over verified TLS or STARTTLS. An
  existing Core SMTP configuration is not read. Push uses an authenticated App
  link for the exact event and frame. Existing `/ha-cem` links from older alerts
  require their original integration. Background inline JPEGs are unavailable in
  standalone mode because they lack the Ingress session. Real Android and site
  SMTP acceptance remain pending.
- Verification plan: lint and build, native regression tests, portable package
  and Ingress authorization tests, then upgrade the disposable HAOS App, open
  the real Ingress page without the Core integration, check archived bytes,
  capture and refresh, and compare Core uptime. No public release or production
  Home Assistant changes are part of this candidate.

### Standalone verification — 2026-12-05

- The disposable HAOS 18.4 amd64 VM ran Core and Supervisor 2026.12.0.
  Supervisor built the standalone code as a test-only `0.9.5` App to upgrade
  the prior local fixture version. The CLI client timed out while the VM was
  completing container replacement. Supervisor subsequently logged successful
  completion and the installed App reported `0.9.5` with Ingress enabled.
- Disabled the old Camera Event Manager integration in the disposable VM. Its
  native `/ha-cem` panel was absent. The App **Show in sidebar** option and
  authenticated Ingress session worked. Chromium followed the exact App event
  URL, displayed its JPEG and opened the Monitoring Profile Wizard. The final
  Ingress frontend bundle also passed the browser check with Material Design
  icons rendered inside the iframe.
- An authenticated Ingress API client discovered registered cameras and a
  synthetic Mobile App destination, fetched a real synthetic JPEG through the
  Core camera proxy, saved a new disabled draft, and found the pre-upgrade
  draft and byte-identical archived JPEG. Anonymous archive access and a write
  without the browser request marker were refused. Earlier preview requests
  intermittently hit the bounded timeout on the emulated VM. Direct Core API
  checks and the final Ingress preview passed.
- A Supervisor-only restart of the standalone App preserved the exact active
  pause record. Its Core container ID and start timestamp were identical before
  and after the operation. The original process start also predated the App
  update. Existing App storage remained mounted under the same identity.
- Final code uses an explicit **Restore archive backup** option. A fixture
  confirms a never-started old installation can start with empty storage even
  when its previous options had `import_backup: true`. It also confirms an
  existing App archive takes precedence over import options.
- Verification commands: `.venv/Scripts/python.exe -m ruff check custom_components
  haos_app scripts tests`, `ruff format --check` with the same arguments, and
  `git diff --check` passed. `node .tools/npm/bin/npm-cli.js run check --prefix
  frontend` passed lint, type checking, 13 component tests and the release
  asset build. Production npm audit reported zero known vulnerabilities.
  `/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest -q tests/ha tests/portable`
  passed 79 tests. SMTP tests verify certificate-check settings and the exact
  MIME JPEG bytes with a test transport. Standalone existing-script capture,
  site SMTP, the Android handset buttons and automatic public App transitions
  still require acceptance.
- Modified `haos_app/{Dockerfile,STORE_README.md,config.yaml.in,gateway.py,
  smtp_delivery.py,standalone.py,worker.py,translations/en.yaml}`, the shared
  `custom_components/ha_cem/{discovery,legacy,notify,runtime}.py`, the Lit panel
  and related views, new `frontend/src/ingress.ts`, icon dependency and notices,
  release scripts, distribution and Ingress tests, and `README.md`,
  `CHANGELOG.md`, `SECURITY_DESIGN.md`, `TEST_PLAN.md`,
  `docs/HAOS_APP_MIGRATION.md` and this log.
- The `0.9.4` standalone candidate has not been published. The public GitHub
  App remains `0.9.3`. No changes were made to production Home Assistant.
- `.venv/Scripts/python.exe scripts/build-release.py --tag 0.9.3 --haos-app
  --out .ha-cem-dev/artifacts/standalone-0.9.4` generated the standalone App ZIP
  (`b1506a2061b3b6f4285374b0ac34d5cc5efe55bd590d7115f843514cbbf9fd29`) and the
  App Store repository ZIP
  (`311d5f365abc681c849fe6010965745d84ab3b66ae9ec90b34f10de2aa44eea9`).
  The published `0.9.3` integration asset and checksum were restored to the
  regular local artifact folder from their previously verified public downloads.

## Standalone App 0.9.4 published — 2026-12-05

- The user confirmed they want a fresh GitHub install and explicitly approved
  publication to the existing public App Store repository. Published the
  checksummed `0.9.4` source bundle to its `main` branch at
  `33c4c44c99fe9a26b319c9dc23e6044b07d7008b`, as a fast-forward from the public
  `0.9.3` commit. The App keeps its existing slug and repository URL.
- The local portable checks passed six tests. A fresh public clone using
  `git -c credential.helper= clone --recursive --depth=1 --shallow-submodules`
  without credential prompts passed. All public Git blobs matched the staged
  release ZIP. Checked the public manifest for version `0.9.4`, Ingress, no
  Bridge key field and a disabled default archive restore. The linked standalone
  guide on the public source repository returned HTTP 200.
- The clean user flow is App Store **Install → Start → Open Web UI** with
  archive restore off. **Show in sidebar** and **Auto update** are available on
  the App page. The disposable App test and outstanding site acceptance checks
  are listed above. The release was published to the App repository only.
  No production Home Assistant changes were made.
