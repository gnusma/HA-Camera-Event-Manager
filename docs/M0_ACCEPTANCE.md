# M0 disposable development and acceptance

Status on 2026-12-03: actual M0 checks PASS on Core 2026.10.4 and 2026.12.0
in dedicated WSL development installs; human review is pending. See `M0_EVIDENCE.md`. No production installation is authorized. Use a fresh
disposable instance only. Stop for human review after M0.

## Portable build and checks

With development Python and Node 24/npm installed, from the project root:

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt
npm ci --prefix frontend --ignore-scripts
npm run check --prefix frontend
.venv/Scripts/python -m ruff check custom_components tests
.venv/Scripts/python -m ruff format --check custom_components tests
.venv/Scripts/python -m pytest -q
.venv/Scripts/python -m compileall -q custom_components scripts tests
npm audit --prefix frontend --audit-level=high
```

The portable venv supports Python 3.12+ and deliberately does not install HA.
The integration's target runtime is Python >=3.14.2. The distribution includes
`custom_components/ha_cem/frontend/ha-cem-panel.js`; rebuild after frontend edits.
Use the committed lockfile with `npm ci`; no global frontend resources or manual
dashboard setup is needed in HA. Happy DOM tests use a synthetic `hass` object
and do not prove native HA behavior.

This Windows host has Node but no npm command. For this session only, npm 12.2.3
was downloaded from `https://registry.npmjs.org/npm/-/npm-12.2.3.tgz` and extracted
under ignored `.tools/npm`. `node .tools/npm/bin/npm-cli.js` replaces `npm` in
the commands above. Python 3.12.14 from the app's bundled runtime created `.venv`.
Neither bootstrap directory is part of the integration distribution.

## HA fixture environment (Linux only)

Use a separate venv on Linux with Python >=3.14.2:

```sh
python3.14 -m venv .venv-ha
.venv-ha/bin/python -m pip install -r requirements-ha-test.txt
.venv-ha/bin/python -m pip check
.venv-ha/bin/python -m pytest tests/ha -q
```

This pins Core 2026.10.4 through the fixture package. It exercises real Core
registration, flow, auth middleware and lifecycle code with test fixtures. It does
not exercise a browser, a restarted HA process, physical cameras or a phone.
Do not install `requirements-dev.txt` into this venv: it has independent pytest
versions. All seven fixture tests now pass in WSL with the exact frontend asset
package included. CI is unexecuted; the local Git repository has no commits or remote.

## Tested WSL Core development workflow

Actual proof used the dedicated `HA-CEM-M0` WSL 2 distribution, Ubuntu 26.04.1
and Python 3.14.4. The user's WSL installation is complete. Do not reinstall an
existing distribution, use production config or downgrade an existing HA config.
The named distro's backing disk is under ignored `.tools/wsl/HA-CEM-M0`.

Inside this dedicated distro, root installed `python3-venv`, `build-essential`
and `python3-dev` using APT, then created the local development user `hacem`.
Those compiler/header packages build the libraries needed by Core's services
metadata imports; no voice pipeline or microphone/device is configured.

As `hacem`, use a Linux filesystem worktree and separate environments:

```sh
mkdir -p /home/hacem/ha-cem-m0/worktree
cd /home/hacem/ha-cem-m0
repo_source='/mnt/e/_Code/HA Camera Event Manager'
cp -a "$repo_source/custom_components" "$repo_source/tests" "$repo_source/scripts" worktree/
cp "$repo_source/pyproject.toml" "$repo_source/requirements-ha-test.txt" worktree/
python3 -m venv fixture-env
fixture-env/bin/python -m pip install -r worktree/requirements-ha-test.txt
python3 -m venv stable-env
stable-env/bin/python -m pip install homeassistant==2026.12.0
fixture-env/bin/python worktree/scripts/install-ha-ui-dependencies.py
stable-env/bin/python worktree/scripts/install-ha-ui-dependencies.py
cd worktree
/home/hacem/ha-cem-m0/fixture-env/bin/python -m pytest tests/ha -q
python3 scripts/prepare-ha-runtime.py 2026.10.4
python3 scripts/prepare-ha-runtime.py 2026.12.0
```

The prepare script refuses an existing config and a Windows-mounted worktree.
HA's atomic storage writes failed `os.fchmod` on this host's `/mnt/e` mount;
keep **live configs in Linux**, under the worktree's ignored `.ha-cem-dev/`.
Do not use the initial failed Windows-side Core configs for a live server.
Only one target may run at a time on port 18123. For example, start stable:

```sh
/home/hacem/ha-cem-m0/stable-env/bin/python -m homeassistant \
  --config /home/hacem/ha-cem-m0/worktree/.ha-cem-dev/core-2026.12.0
```

The config contains a synthetic installation name, loopback-only listener,
no `default_config` or camera providers, and precompleted optional cloud/analytics
onboarding steps. Accounts are created through actual native HA APIs. On Windows,
create `.ha-cem-dev/core-VERSION/` as client metadata only and copy that target's
`DISPOSABLE_ONLY` marker from the Linux config (accessible via
`\\wsl.localhost\HA-CEM-M0\home\hacem\ha-cem-m0\worktree\.ha-cem-dev\`). Then run
`node frontend/scripts/bootstrap-ha.mjs VERSION` once against the fresh instance.
It generates synthetic administrator/reader accounts and saves throwaway secrets
only to the ignored Windows-side `session.json`; it never prints them. Read its
tokens into the two environment variables described below in the same process
that runs the browser tests. Do not put their values in command history.

For full process-restart proof, run
`node frontend/scripts/restart-proof.mjs VERSION prepare`, gracefully stop only
the verified synthetic HA process, start it again with the same Linux config,
then run `node frontend/scripts/restart-proof.mjs VERSION verify`. The helper
checks the same persisted entry ID, authenticated status and exactly one native
panel. Run the browser harness again afterward; it removes the synthetic entry.
Repeat with the other target's separate config/environment. Both targets have
passed this workflow. Optional FFmpeg/libturbojpeg warnings do not prevent M0;
no snapshot, capture or recording compatibility is inferred from this run.

## Start the isolated HA container

Optional alternative, NOT RUN: requires a supported Linux container runtime.
The actual proof used Core venvs in WSL as described below, not Docker. Never
mount or copy production config.

```powershell
./scripts/prepare-dev.ps1
docker compose config
docker compose up -d
```

`prepare-dev.ps1` refuses existing or linked config directories and creates only
`.ha-cem-dev/config/configuration.yaml`. It has already run in this workspace;
skip it when reusing that directory. The compose service mounts only this config
and the integration source (read-only), exposes `http://127.0.0.1:18123`, uses an
internal isolated network, no host networking, no hardware mounts and no restart
policy. It omits `default_config`, network discovery and camera integrations.
The image is pinned to 2026.12.0. Image pulling uses the Docker host's internet,
but the running container has no external network. If dependencies are missing,
record the blocker; do not enable discovery or substitute a production instance.

Open the loopback address, finish onboarding with synthetic local users, and
retain the name **HA-CEM Disposable M0**. Do not enable analytics. Create a second
non-admin synthetic user. Settings → Devices & services → Add integration →
Camera Event Manager opens the GUI-only confirmation. Do not add a dashboard.

For the minimum-version run, stop the container, preserve the current config,
and use a **fresh separate workspace/config** with
`$env:HA_CEM_HA_VERSION = '2026.10.4'` before `docker compose up -d`. Never downgrade
an existing HA config. Run the same checks against both target versions.

## Actual browser acceptance harness

Install Chromium for the development Playwright package:

```powershell
npm exec --prefix frontend -- playwright install chromium
```

In each disposable user's profile, create a temporary long-lived access token.
Supply the admin token as `HA_CEM_DISPOSABLE_TOKEN` and the non-admin token as
`HA_CEM_DISPOSABLE_READER_TOKEN` using the local shell's secure environment-input
mechanism. Do not paste tokens into chat, tracked files or command history. Run:

```powershell
npm run test:ha --prefix frontend
```

The harness is restricted to the fixed loopback port and verifies the synthetic
instance name and allowed Core version before mutations. It creates or reuses
only the HA-CEM entry, proves the real sidebar shell contains one entry, opens
the panel, checks authenticated API access, denies anonymous/non-admin access,
visits/reloads the Wizard preview, checks a narrow viewport, reloads the config
entry three times, then removes the synthetic HA-CEM entry and checks removal
and API 503. It writes desktop/narrow screenshots into ignored
`frontend/test-results/`. Auth traces and videos are disabled. It does not test
server restart or actual Android behavior. Failure may leave the disposable entry
installed for inspection; rerunning is safe in that same synthetic instance.
Revoke temporary tokens and clear the two environment variables after testing.

## Required manual evidence before acceptance

Record Core version, deployment/runtime version, browser/version, commands,
observed results and redacted screenshots in `PROGRESS.md`. Do not mark the gate
passed from a test inventory or mocked component results.

| Check | Expected actual observation | Current result |
| --- | --- | --- |
| Native Config Flow setup | One Camera Event Manager native sidebar item with CCTV icon after actual flow API completion; no dashboard edits | PASS on both targets |
| Authenticated opening | Real HA shell and custom panel render; status API connected | PASS on both targets |
| Wizard navigation | Create Monitoring Profile opens labeled 12-step preview; Back and direct-route reload work | PASS on both targets |
| Anonymous access | Direct panel URL requires HA login; API is 401; only non-sensitive JS code is public | PASS on both targets |
| Non-admin access | HA omits sidebar panel; direct API is denied; manually loading code grants no data access | PASS on both targets |
| Theme and narrow layout | Light/dark HA themes readable, keyboard focus visible, menu opens sidebar at 390px | PASS on both targets |
| Three entry reloads | Exactly one sidebar entry after each reload, status remains correct | PASS on both targets |
| HA process restart | Restart while configured; entry persists and exactly one panel returns | PASS on both targets |
| Removal and re-add | Sidebar disappears, API 503; adding again works without duplicate static routes | PASS on both targets |
| Scope/security | No camera requests, notification actions, media writes or automations | PASS in the synthetic M0 scope; no physical-device claim |

The browser harness removes the entry at the end. For the restart case, manually
re-add it, run `docker compose restart homeassistant`, wait for HA to return and
verify the panel; then remove/re-add it once more. Record both target versions.
Use `docker compose logs --tail 200 homeassistant` for local diagnosis; review
and redact output before sharing. Do not commit secret-bearing logs.

Android Companion, Cloudflare, HA OS, device integrations, SMTP and exact-event
links are NOT RUN and outside M0 implementation. Do not infer their compatibility
from a narrow desktop viewport. They remain later acceptance gates.

## Rollback and next gate

Remove the HA-CEM entry from the disposable instance, then `docker compose down`.
Keep the ignored config for inspection; no destructive cleanup is required.
Stop HA before removing integration files and restart without them if
process-lifetime routes must be removed. No event databases, media directories,
production changes or camera changes exist to undo.

Actual HA evidence is recorded and M0 technical checks pass. Human M0 review
is still required; M1 must not start automatically.
