# M2 verification in disposable Home Assistant

This records the M2 workflow. For the current M3 branch and its extended
restart helper, use [M3 verification](M3_ACCEPTANCE.md).

Use the WSL setup and synthetic sessions described in
[M1 verification](M1_ACCEPTANCE.md). The runtime remains confined to the two
named disposable Core configurations on loopback. Start one Core at a time.

1. Run `npm run check --prefix frontend`, Ruff and the portable pytest suite.
   Synchronize the built integration, tests and scripts into the Linux
   worktree. Run `python -m pytest -q tests/ha` in the fixture environment.
2. With the matching Core stopped, run
   `python scripts/install-m1-fixture.py VERSION --milestone M2` in the Linux
   worktree. On the first M2 update, this preserves
   `m1-code-backup-VERSION` and the private `m1-store-backup-VERSION` in the
   worktree's ignored `.ha-cem-dev` directory.
3. Start the selected Core with its matching Linux venv and config. From
   Windows, run `node frontend/scripts/prepare-m1-fixture.mjs VERSION`, then
   `npm run test:ha --prefix frontend` with that instance's throwaway
   administrator and reader sessions loaded as in the M1 procedure.
4. The three browser tests cover M1 discovery and Wizard behavior, the M2
   rule workflow, and the M0 native panel lifecycle. M2 creates a synthetic
   rule with an explicit fixture bus event, previews a dry run, commits a
   revision, enables evaluation, checks maintenance, and restores a previous
   revision while retaining its staged edit. The fixture action counter and
   browser request checks detect unintended service or camera requests.
5. Save screenshots before the next browser run. Run
   `node frontend/scripts/restart-proof.mjs VERSION prepare`, stop the Core
   via `python scripts/stop-ha-runtime.py VERSION`, then start it again with
   the same config. Refresh the throwaway sessions, run the proof helper
   with `verify`, and repeat the browser suite with `HA_CEM_RESUME_ONLY=1`.
   The resume run emits one synthetic bus event and checks for one match.
6. Stop the disposable process once evidence is saved. To test rollback,
   keep a private copy of the M2 store and current code, restore the M1 code
   and its matching private store backup with Core stopped, and re-add the
   disposable integration through its native config flow.

The release log and limitations are in [PROGRESS.md](../PROGRESS.md). Evidence
is ignored by Git under `.ha-cem-dev/evidence/M2/`.
