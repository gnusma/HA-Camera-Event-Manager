# M4 archive verification

Use the named, loopback-only WSL Core instances in
[the foundation runbook](M0_ACCEPTANCE.md) and the existing synthetic TLS
sink in [the delivery runbook](M3_ACCEPTANCE.md). Work with the Linux
filesystem config and one Core process at a time.

1. Run `npm run check --prefix frontend`, Ruff and the portable tests.
   Copy `custom_components`, `tests` and `scripts` into the Linux worktree.
   Run `python -m pytest -q tests/ha --tb=short` in the minimum-Core
   fixture venv. The fixtures pin Core 2026.10.4 and use temporary HA
   configs. The separate stable venv is for native browser and restart tests.
2. With the named Core stopped, run
   `python3 scripts/install-m1-fixture.py VERSION --milestone M4`.
   The helper keeps pre-upgrade code, configuration and a SQLite backup
   with its media tree in private, ignored directories. It refuses to open
   an unexpected pre-upgrade SQLite schema.
3. Start the selected Core with the matching venv and config. Use the config
   directory as the process working directory so the source tree's
   `custom_components` namespace cannot shadow the installed fixture. Refresh its
   local throwaway sessions using `node frontend/scripts/prepare-m1-fixture.mjs VERSION`.
   Run the native browser suite as in M3 with the fixed TLS sink enabled.
   Use viewer credentials only via the private session environment variables.
4. The M4 browser test creates its own aged, protected and recent samples,
   tests the Wizard storage probe, loads gallery thumbnails and annotates the
   protected event. It checks read-only retention preview, cancellation and
   confirmed deletion of generated M4 samples, then opens legacy frames.
   The test refuses to confirm a preview containing a label outside its
   synthetic cleanup cohort.
5. Preserve screenshots. Run `node frontend/scripts/restart-proof.mjs VERSION prepare`.
   Stop the matching process with `python3 scripts/stop-ha-runtime.py VERSION`.
   Restart it with the same config, refresh the private sessions, run the
   helper with `verify`, then rerun the browser suite with
   `HA_CEM_RESUME_ONLY=1`. Verify the protected annotation and cleanup audit.
6. Repeat for the other Core version. Run `python3 scripts/inspect-m4-upgrade.py`
   to compare SQLite schema versions, original event IDs and SHA-256 digests
   of the original JPEGs against the backups. Stop the disposable processes and
   review the per-case evidence in [PROGRESS.md](../PROGRESS.md).

## Rollback

Turn off automatic cleanup in Storage to stop new daily cleanup plans.
A confirmed journal can recover on startup until finished. For a version
rollback, stop the selected disposable Core. Keep its current private
archive as a separate backup. Restore the matching M3 code,
`.storage/ha_cem.configuration`, and the entire pre-upgrade archive
together using the backups under the Linux worktree's `.ha-cem-dev`.
The M3 code expects SQLite schema 1. A rollback to a pre-upgrade backup
returns the archive to its state at backup time. Review later data
separately before proceeding.
