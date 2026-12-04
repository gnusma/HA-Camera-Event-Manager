# M6 release runbook

The candidate is `0.9.2`. Core `2026.10.4` is the minimum and Core
`2026.12.0` is the stable disposable test target. The integration keeps
archive schema 3 and the existing Store format from M5.

## Reproducible installation package

From the repository root with Node 24, npm and Python 3.14:

```sh
npm ci --prefix frontend --ignore-scripts
npm run check --prefix frontend
python -m pip install -r requirements-dev.txt
python -m ruff check custom_components tests scripts
python -m ruff format --check custom_components tests scripts
python -m pytest -q
npm audit --prefix frontend --omit=dev --audit-level=high
python scripts/build-release.py --tag 0.9.2
```

The ZIP and SHA-256 file are in `.ha-cem-dev/artifacts/`. CI builds the same
pair and checks the exact tag on tag runs. Use the separate Linux fixture
environment from [M0 setup](M0_ACCEPTANCE.md) for
`python -m pytest -q tests/ha` and the marked runtime browser suite. The
[installation guide](../INSTALLATION.md) covers install, upgrade and rollback.

## Backup and staged restore

Use the Linux HA host or Linux WSL with the configuration on a native Linux
filesystem. Stop the configuration's HA Core cleanly. The tool requires its
real `.ha_run.lock` file and takes the same exclusive lock as Core. Use private
storage and existing parent directories. The two destination directories
below must be new and outside their source tree.

```sh
python scripts/archive_backup.py backup /path/to/ha-config /path/to/backups/ha-cem
python scripts/archive_backup.py restore /path/to/backups/ha-cem /path/to/restore/ha-cem
```

The backup includes the SQLite schema 3 database, its indexed JPEG files
and `.storage/ha_cem.configuration` when present. The tool copies a
SQLite snapshot, checks database integrity, and writes the backup manifest
and checksums after the copy. A failed operation may leave an incomplete
destination. Use a new directory for the next attempt.

The restore directory contains the verified HA-CEM paths. To validate a
recovery, install the matching code in an isolated HA and place those paths
in its stopped configuration with the correct ownership and permissions.
Verify a known draft, event ID and frame ID before using the recovery.
Keep a native Home Assistant backup for the config entry, HA registries,
credentials, automation and other installation data.

Resolve a pending retention journal and investigate missing indexed media
before taking this backup. Keep legacy media and unindexed JPEG files under
their own backup policy. HA-CEM never serves these backups through its API.
[Core runner lock implementation](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/runner.py)

## Archive benchmark

Run `python -m scripts.benchmark_archive` in the Linux HA fixture venv. It
tests the actual archive queries over a SQLite index with 20 synthetic
cameras, 10,000 events and 30,000 indexed frames. Each timing includes
opening and closing a database connection and assembling a page of 25.

WSL x86-64, Python 3.14.4, SQLite 3.46.1, 100 queries per case, database
19,369,984 bytes:

| Query | p50 | p95 |
| --- | ---: | ---: |
| Latest | 0.604 ms | 0.676 ms |
| Cursor-based next page | 0.616 ms | 0.654 ms |
| Filter by one camera | 0.839 ms | 0.900 ms |

Run `python -m pytest -q -s tests/ha/test_m6.py` in the same fixture venv
for a bounded capture burst. The scenario configures 20 synthetic cameras
and submits 10 capture jobs. Eight jobs were admitted, two returned
`capture_busy`, and the peak was four concurrent snapshot requests.
The eight completed events saved 48 JPEGs (34,752 bytes). Latency from the
first frame to the local HA notification service was 2,053.8 ms median and
2,111.0 ms maximum with capture offsets of 0, 1 and 2 seconds. A 10 ms loop
sleep overshot by 12.7 ms at most. Peak RSS for the entire pytest process
was 223,400 KiB. Snapshot requests used a synthetic 25 ms delay and the
notification service was local. These measurements cover the archive and
the fixture pipeline. Real camera networks and delivery to a phone require
site testing.

## Before the first numbered Marketplace release

1. Review the [changelog](../CHANGELOG.md) and confirm which verified commit
   to publish. The repository and installation package include the approved
   [MIT License](../LICENSE).
2. After publication is authorized, publish a GitHub Release titled
   **Camera Event Manager 0.9.2**, with tag `0.9.2` on that commit. Attach
   the ZIP and SHA-256 file for manual installs.
3. Check Marketplace in a disposable HA 2026.11+ installation. Verify
   **Latest version** shows `0.9.2`, then install it and verify **Installed
   version** shows `0.9.2`. Save an update screenshot without installation
   identifiers. If the repository follows the default branch by explicit
   selection, select the numbered release in the repository's version menu.
   Allow for the documented update interval of custom repositories added
   from a link and verify the GitHub connection before diagnosing a stale
   update entity. Record any side effects on the previously installed commit.

A published release is what changes Marketplace's version selection from
commit-based tracking to the release tag. Keep the tag, HA manifest, runtime
and frontend version equal for future releases.
[Official Marketplace release guidance](https://contributors.home-assistant.io/marketplace/guides/releases/#publish-github-releases)

## Manual site acceptance

- On a disposable HA OS instance, verify installation, Marketplace update,
  configuration, native sidebar and rollback.
- On the Android Companion app, verify **Snapshot**, **Archive** and **Live
  View** over LAN and Cloudflare against an isolated HA. Check the English
  notification title and message, inline last valid JPEG, action order,
  Security channel, and the notification tap. Generate two distinct events
  and open the older notification after the newer one. Verify that Snapshot
  and Archive still open the older event and that Live View opens its selected
  camera. Repeat with Wi-Fi off for the Cloudflare path. Check that a
  non-admin account cannot read the JPEGs.
- In an approved test environment, test one selected camera, one configured
  script adapter, one authenticated SMTP destination and a pause across
  restart. Keep the existing CAM16 automation in place until migration is
  explicitly approved.
- Confirm each Imou or Reolink model's capabilities before allowing verified
  vendor controls or cloud requests. Check deployment storage and retention
  policy before activating rules.

Record the Core and Companion versions, network path, action results and
camera capability in the test report. Use synthetic labels and omit
credentials, camera URLs, addresses, notification targets and actual images
from the repository.
