# M1 verification in disposable Home Assistant

This records the M1 workflow. For the current M2 branch and its extended
restart helper, use [M2 verification](M2_ACCEPTANCE.md).

Use the WSL setup from [M0 acceptance](M0_ACCEPTANCE.md). The two tested
versions are Core 2026.10.4 with frontend 20260930.5 and Core 2026.12.0 with
frontend 20261125.4. Both run on Python 3.14.4 in the dedicated `HA-CEM-M0`
Ubuntu distribution. Runtime configurations live on its Linux filesystem.
Only one Core can use the loopback test port 18123 at a time.

1. Build with `npm run check --prefix frontend`. Synchronize
   `custom_components/`, `tests/`, `scripts/` and `pyproject.toml` into
   the Linux worktree. Run `python -m pytest -q tests/ha` in the fixture venv.
2. With the target Core stopped, run `python scripts/install-m1-fixture.py VERSION`
   inside the Linux worktree. This copies the built integration and synthetic
   fixture only into the marked disposable configuration and preserves an M0
   code backup when one is available.
3. Use the matching venv to start `python -m homeassistant --config CONFIG`, with
   `CONFIG` set to the absolute Linux path of `.ha-cem-dev/core-VERSION`.
   Wait until loopback port 18123 accepts connections. Run
   `node frontend/scripts/prepare-m1-fixture.mjs VERSION` from Windows to refresh
   the existing disposable account sessions and install synthetic registry
   metadata. For a fresh instance, create sessions using the M0 setup first.
4. Run the browser tests from the Windows repository root. Read the throwaway
   session in the same process, keep its values out of the terminal, and point
   the tests to the named disposable instance only.

   ```powershell
   $privateSession = Get-Content ".ha-cem-dev/core-2026.12.0/session.json" -Raw | ConvertFrom-Json
   $env:HA_CEM_DISPOSABLE_TOKEN = $privateSession.admin.access_token
   $env:HA_CEM_DISPOSABLE_READER_TOKEN = $privateSession.reader.access_token
   try {
       npm run test:ha --prefix frontend
   } finally {
       Remove-Item Env:HA_CEM_DISPOSABLE_TOKEN,Env:HA_CEM_DISPOSABLE_READER_TOKEN -ErrorAction SilentlyContinue
   }
   ```

5. Preserve any synthetic screenshots from `frontend/test-results/` before
   another run. The browser suite removes the disposable HA-CEM config entry.
   Run `node frontend/scripts/restart-proof.mjs VERSION prepare` to re-add it
   and record the saved draft and entry privately. Stop using
   `python scripts/stop-ha-runtime.py VERSION` in Linux, wait for the process
   to exit, then start the same Core again.
6. Refresh the throwaway sessions, run
   `node frontend/scripts/restart-proof.mjs VERSION verify` and repeat the
   browser suite with `HA_CEM_RESUME_ONLY=1`. Clear this variable afterward.
   Stop the disposable process once evidence is saved.

The browser suite uses actual Core HTTP routes, registries, authentication,
storage, events and the native frontend. The camera, sensor and notify
providers are synthetic. The test checks that the fixture sees zero service
calls and Chromium makes zero camera-proxy or service requests.

The exact results and limits are in [PROGRESS.md](../PROGRESS.md). Evidence
screenshots are local and ignored by Git under `.ha-cem-dev/evidence/M1/`.
