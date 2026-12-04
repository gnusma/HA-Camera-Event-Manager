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

## Marketplace release procedure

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

The 0.9.2 package is a published pilot. Set up a separate test HA with an
approved camera and a dedicated Companion server connection. Add it using
**Settings → Companion app → Add Server**. Use that server's internal
connection for the LAN check and its own external HTTPS connection for the
Cloudflare check. Keep the existing production connection configured.
[Adding another Companion server](https://companion.home-assistant.io/docs/getting_started/#adding-additional-servers)

| Check | Procedure and expected result |
| --- | --- |
| HA OS and Marketplace | Install from Marketplace in the disposable HA OS instance. Confirm Installed version 0.9.2, complete config flow, and open the native sidebar. Use a matching HA backup to rehearse rollback. |
| One camera | Save a disabled profile. Confirm the selected still belongs to the intended channel. Run a confirmed test snapshot with the selected native adapter, then validate the configured script adapter separately if used on site. |
| Multiple cameras | In a dedicated test rule, verify captured frames and live targets match the selected cameras. Verify that a missing frame produces an accurate partial result. |
| Android on LAN | On the test server, validate English title and message, inline last valid JPEG, Security channel, high priority and action order. With two separate events, tap the older notification after receiving the newer one. **Snapshot** and the notification body open the older event. **Archive** opens the rule's filtered gallery. Select the older entry and verify its original image. **Live View** opens the selected camera. |
| Android through Cloudflare | Disable Wi-Fi and confirm the app is using the test server's external HTTPS address. Repeat the LAN action and historical-image checks. |
| Permissions | In the test HA, verify that a non-admin account cannot read the event JPEG, including via its direct URL. |
| Site SMTP | Send a test notification only to the approved mailbox. Open the received message, confirm its exact event link and compare each decoded JPEG attachment with that event's saved frame. Record receipt separately from SMTP submission. |
| Pause across restart | Confirm baseline delivery for a single-camera test profile. Pause both notification channels with a deadline long enough to restart the test Core. Trigger a new event after Core starts. Verify that capture and archive continue, the original deadline remains, and both channels are suppressed. Trigger a fresh event after expiry. Verify delivery resumes and the suppressed event was never sent. |
| Camera power and archive | Verify the intended Imou or Reolink model, firmware, access mode and reported capabilities before provider-specific approval. Verify no idle capture requests on battery cameras and review storage ownership and retention before enabling test rules. |

Keep the existing CAM16 automation until production migration is separately
approved. Set the test rule back to disabled when the scenario ends.
The Android actions depend on Companion's URI routing and the connections
configured for the originating server.
[Companion notification navigation](https://companion.home-assistant.io/docs/notifications/notifications-basic/#opening-a-url)

For the LAN scenario, set the test server's **Internal URL** and select the
test Wi-Fi network in Companion. Enable **Persistent Connection** for the test
server if testing Android Local Push. Record which transport was used. Keep
the test endpoint on the approved LAN and use its own test account.
[Android Local Push configuration](https://companion.home-assistant.io/docs/notifications/notification-local/#configuration)

For a compatible LAN camera, configure the still image and live stream in
the test HA's native camera integration. A camera with separate snapshot
and stream URLs can use Generic Camera. Configure the approved sender and
test mailbox in the test HA's SMTP integration and select its recipient in
the Wizard. Enter credentials in the native setup forms.
[Generic Camera setup](https://www.home-assistant.io/integrations/generic/#configuration)
[SMTP setup](https://www.home-assistant.io/integrations/smtp/#configuration)

Record the Core and Companion versions, network path, action results and
camera model or capability in the test report. Record PASS, FAIL or BLOCKED
for each check, and attach sanitized evidence or the blocking reason. Use
synthetic labels and omit credentials, camera URLs, addresses, notification
targets and actual images from the repository.
