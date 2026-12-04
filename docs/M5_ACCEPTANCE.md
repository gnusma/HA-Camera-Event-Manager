# M5 health verification

Use the marked WSL instances and synthetic TLS sink from
[M4 archive verification](M4_ACCEPTANCE.md). The native M5 tests use
generated states and the existing synthetic notification service.

1. Run `npm run check --prefix frontend`, Ruff and portable pytest.
   Sync source, tests and scripts to the Linux worktree. Run
   `python -m pytest -q tests/ha --tb=short` in the minimum-Core fixture venv.
2. With the named Core stopped, run
   `python3 scripts/install-m1-fixture.py VERSION --milestone M5`.
   The helper keeps the matching M4 code, settings and a private SQLite 2
   backup with its JPEG tree.
3. Start the selected Core with the marked config as working directory and
   the TLS sink as in M4. Refresh the synthetic sessions and run the native
   browser suite using the M4 workflow. M5 saves Health settings from the
   Wizard, commits evaluation, uses Locations to open site health, reads
   sleep and battery status, submits a confirmed synthetic notification,
   observes one sustained host outage and checks that no camera call
   was issued by those operations.
4. Preserve screenshots. Run the existing restart proof helper with
   `prepare`, restart the same Core, then run `verify` and the browser suite
   with `HA_CEM_RESUME_ONLY=1`. The open health incident should retain
   its ID, timestamps and state.
5. Repeat for the other Core version. From the Linux worktree run
   `python3 scripts/inspect-m4-upgrade.py --milestone M5` to compare schema
   2 and schema 3 archives. Stop the marked Core processes and test sink.

## Open hardware checks

Use isolated authorized HA and device fixtures to verify the actual
Imou/Reolink model and firmware, reports while asleep, local and Cloud
connectivity, battery freshness, primary alerts when capture is limited,
and separate real device and provider quota counters where available.
Android LAN and Cloudflare acceptance remains tracked in M3.

## Rollback

For health-only changes, turn off health or technical alerts on a staged
profile and commit its new revision. For version rollback, stop the
matching disposable Core and preserve its current M5 archive and settings.
Restore its paired M4 code, settings and pre-upgrade SQLite 2 archive and
media backups. Reusing the SQLite 3 file with the M4 code is unsupported.
