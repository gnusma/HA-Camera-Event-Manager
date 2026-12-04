# Camera Event Manager as a HAOS App

## Standalone App 0.9.4 or later

The standalone App uses the Home Assistant login and the Supervisor's built-in
Ingress panel. Its installation has no integration or pairing-key step. Use
Home Assistant OS with Core 2026.12.0 and Supervisor 2026.12.0 or newer, on
`amd64` or `aarch64`. The App is admin-only and has no mapped host port.

### Install and open

1. In a disposable HAOS instance, extract the candidate App ZIP into
   `/local_apps` with its `ha_cem/` folder intact. Install **Camera Event
   Manager** from **Settings → Apps → Install app → Local apps**. Once a
   standalone version is published, the same App is available from the GitHub
   repository instead. Use just one running App instance for each set of rules.
2. Select **Start**, then **Open Web UI**. Turn on **Show in sidebar** and
   **Auto update** as desired. A fresh archive starts automatically. Monitor
   status under the App's **Log** tab while Supervisor builds the image.
3. Use the existing Wizard to create a disabled draft, run explicit tests and
   enable an eligible profile after review. Cameras, archived JPEGs and profile
   settings load in the Ingress page using the existing Home Assistant session.

### Upgrade an installation that uses the 0.9.3 bridge

1. Back up the App and its archive. Stop the old runtime before cutover. If the
   old App contains the archive, choose **Update** on the same App installation.
   Supervisor retains that App's data mount and the upgrade opens the existing
   SQLite and profile data. The first standalone version is marked as a
   breaking update so that an automatic update cannot perform this cutover.
2. For a different App identity, or an archive still stored by the native
   integration, use the [verified backup and staged restore procedure](M6_ACCEPTANCE.md#backup-and-staged-restore).
   For a stopped App archive, use `scripts/archive_backup.py backup-app`.
   Put the verified backup directory at `import` below the new App's configuration
   directory. Enable **Restore archive backup** before the new App's first start.
3. Open the App and confirm the archive, drafts, rules and active pause
   deadlines. When the old integration is no longer needed, disable its entry
   from **Settings → Devices & services** to remove its old sidebar panel.
   Restore the Supervisor backup to roll back to the paired App. Keep the
   original archive until the new deployment passes the site checks.

The App can send selected archived JPEGs using its optional **SMTP** settings.
Configure the approved mail host, TLS or STARTTLS, sender and recipient in the
App's **Configuration** tab. Select **Camera Event Manager SMTP** in each
profile that should use it. Remap profiles whose previous email destination was
a Core SMTP entity. Native snapshots use Core's camera proxy for mains-powered
cameras. For an existing script adapter, use its configured filename field to
write the temporary JPEG supplied by the App under `/share/ha_cem_capture`.
Use a script approved for the device's power policy. Native battery/solar
camera proxy capture is unavailable until Core exposes a reliable still-only
capability.

New Android Snapshot and Archive buttons open the authenticated Ingress page
for the exact event or rule. Live View opens the selected Home Assistant camera.
Background inline JPEGs require a separate authenticated delivery mechanism and
are unavailable in standalone mode. Notifications sent by the previous
deployment still point to its native `/ha-cem` routes. Android behavior on the
site network and site SMTP delivery require separate acceptance.

Build the local App and the source bundle for the GitHub App repository using
`python scripts/build-release.py --tag 0.9.3 --haos-app --out .ha-cem-dev/artifacts/standalone-0.9.4`.
The App version comes from its own manifest template. The build also produces
a development integration ZIP. Distribute only the App repository bundle for
this release. Published integration release `0.9.3` keeps its own tag and ZIP.

## Legacy 0.9.3 paired App

The remaining sections describe the paired `0.9.3` release and its rollback path.

## Architecture

The optional HAOS App runs the same rule engine, capture orchestration,
notification policy and archive used by the native integration. Its data is
private under `/data/installation`. The `ha_cem` integration can run in either
native mode or App mode. In App mode it keeps the native sidebar entry,
`/ha-cem` history links, administrator-only JPEG endpoints and `ha_cem.*`
actions. The App serves its UI bundle and data through that bridge.

Supervisor supplies the App with Core REST and WebSocket access. The bridge
uses the Supervisor DNS name for the selected App source and a matching private
pairing key. The allowed names are `local-ha-cem` for the local App and
`cf7ccc1f-ha-cem` for the GitHub App.
Core still performs camera and approved script capture and submits approved
notification targets. SMTP resolves each archived JPEG once via Core's
existing private media-source connector. App mode preserves the rules and UI
without publishing camera media or opening a host port. Core requires an
authenticated administrator for the data API it relays to the App.

Install the matching bridge once with a Core restart. Subsequent compatible
App builds replace the App container, leaving Core and its other integrations
running. Browser refresh loads the updated bundle. If the bridge protocol or
bridge code changes, update the integration too and restart Core. Security
events during a disconnected App interval are not replayed from Home
Assistant's event bus.

[HAOS App lifecycle](https://contributors.home-assistant.io/apps/how-apps-work/#updating)
[App access to Core](https://contributors.home-assistant.io/apps/guides/communication/#home-assistant-core)

## Install from GitHub with automatic App updates

This procedure requires the Camera Event Manager bridge release `0.9.3` and the
separate App repository to be available on GitHub. Start in disposable HAOS with
Core 2026.12.0 on `amd64` or `aarch64`.

If the Store reports `could not read Username for 'https://github.com'` for
the exact App URL below, check that it opens while signed out of GitHub. This
installation path requires public access. A GitHub `404` and a failed anonymous
Git clone mean the App repository is unavailable to Supervisor. Retry after
publication using the same URL.

1. Install or update **Camera Event Manager** to `0.9.3` from the existing
   [Marketplace repository](https://github.com/gnusma/HA-Camera-Event-Manager).
   Restart Core once to load the bridge files. Add the integration if this is
   its first installation.
2. In **Settings → Apps → Install app → Repositories**, add the exact URL
   `https://github.com/gnusma/HA-Camera-Event-Manager-Apps`. The URL determines
   the App's identity. Install **Camera Event Manager** from that repository and
   leave it stopped while setting the options. Supervisor builds its image from
   the repository on the HAOS host. [App repository guide](https://contributors.home-assistant.io/apps/guides/repository/)
3. Generate a private key with `python -c "import secrets; print(secrets.token_hex(32))"`.
   Set **Bridge key** in the App's configuration and in the integration's
   **Configure** dialog. Select **Run in the HAOS App** and **GitHub App Store
   repository** in that dialog. For an empty installation, turn off **Import
   backup** in the App. To import data, follow the archive instructions below
   before the first App start.
4. Start the App and verify the sidebar opens and shows the expected data. On
   the App's information page, turn on **Auto update**. On a new compatible App
   release, Supervisor updates and restarts the App independently. A bridge
   integration update still requires a Core restart.

### Preserve an existing archive

For a native integration archive, follow the offline [archive backup procedure](M6_ACCEPTANCE.md#backup-and-staged-restore).
For an existing local App installation, stop that App and take a Supervisor
backup first. The GitHub App and local App have separate private data directories.
From a host with access to the stopped local App's private `/data` and the source
checkout, run `python scripts/archive_backup.py backup-app <app-data-directory> <new-backup-directory>`.
On the HAOS host, the local App data directory is typically
`/mnt/data/supervisor/apps/data/local_ha_cem`. The export includes archive media,
metadata and rules, and excludes the App options and pairing key.

Place the verified backup directory at `/app_configs/cf7ccc1f_ha_cem/import`
and leave **Import backup** enabled for the GitHub App's first start. Confirm
that the expected drafts, images and pause deadlines are present. Keep the old
installation stopped and available for rollback. To return to the local App,
stop the GitHub App and select **Local apps folder** in the integration before
restarting the old App. Its data resumes from the point of cutover.

## Install in a disposable HAOS instance

Use an `amd64` or `aarch64` HAOS installation with Core 2026.12.0. Use the
locally built pair `ha-cem-0.9.3.zip` and `ha-cem-haos-app-0.9.3.zip`.
Verify each ZIP against its accompanying `.sha256` file.

1. Back up the test Home Assistant. For a migration, leave the old rule and
   notification configuration available for rollback. Use the offline
   [archive backup procedure](M6_ACCEPTANCE.md#backup-and-staged-restore) to
   create a checksummed backup of the stopped Camera Event Manager archive.
   An archive copied from any other HA instance may need its entity
   references mapped again. Individually verify its rules before enabling
   capture and notifications. Use approved test endpoints only.
2. With test Core stopped, install the integration ZIP using the
   [manual installation procedure](../INSTALLATION.md#manual-install-upgrade-and-rollback).
   Start test Core and add Camera Event Manager if it was never configured.
3. Extract the App ZIP into HAOS's local App repository, placing its
   `ha_cem` directory below `/local_apps` (`/addons` on older installations).
   Reload the App store and install the
   **Camera Event Manager** entry under **Local apps**. Keep the App stopped
   until the pairing and data options are set. [Local App installation](https://contributors.home-assistant.io/apps/first-app/#1-get-access-to-the-local-apps-folder)
4. For a migration, place the verified backup directory at `import` below the
   App configuration directory, typically `/app_configs/local_ha_cem/import`.
   Keep **Import backup** enabled. On first startup the App verifies the file
   list and hashes and stages the data atomically. It does this once. For a
   fresh test, turn **Import backup** off to start with an empty archive.
5. Generate a private key with `python -c "import secrets; print(secrets.token_hex(32))"`.
   Enter it in the App's **Bridge key** option and in the integration's
   **Configure** dialog. Select **Run in the HAOS App** and **Local apps
   folder**, then save. This
   reloads the config entry, closing the native runtime before enabling the
   bridge. Start the App and open **Camera Event Manager** in the sidebar.
   Use the same HA instance to test the Android Companion connection.

The archive copy in Core is retained at cutover. Save a separate App backup
before changing modes again. To roll back, stop the App and clear **Run in the
HAOS App** in the integration. The retained Core archive resumes from
its cutover state. Events created by the App stay in its App backup. Avoid
running two copies of a profile against the same physical endpoints.

## Build and update the App

For the paired App, check out the `0.9.3` tag before running
`python scripts/build-release.py --tag 0.9.3 --haos-app` after building the
frontend. The default output is
`.ha-cem-dev/artifacts`. The `ha-cem-app-repository-0.9.3.zip` bundle is the
source tree for the separate GitHub repository. To prepare an App-only release,
pass the next App version with `--app-version`. The integration ZIP keeps the
bridge version. Publish the contents of the new repository bundle to its default
branch for Supervisor to discover the update. For a local App update, replace
the contents of the
same local App folder with the new App ZIP, select **Check for updates**
in the App store, then update the same App. Keep the slug `ha_cem` so the
Supervisor continues to mount the same private data directory.

## Acceptance

- Confirm the native panel and Wizard load from the App data store for an
  administrator. Verify the direct JPEG URL rejects anonymous and non-admin
  requests. Keep the original Home Assistant instance address for old links.
- Compare an imported event's identifier, exact JPEG and profile revisions
  before and after the switch. Check an existing timed pause's original
  deadline before and after an App restart. Verify suppression and delivery
  resumption with fresh events.
- Restart the App and then upgrade it using the Supervisor. Keep a second
  Home Assistant tab open and verify Core's uptime does not reset.
- Apply the [manual camera, Android and SMTP acceptance cases](M6_ACCEPTANCE.md#manual-site-acceptance)
  with dedicated endpoints. Inspect the received JPEG bytes and tap all three
  Android buttons over LAN. Repeat over Cloudflare if used on site.
