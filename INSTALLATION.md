# Installation and migration plan

For installation and automatic App-only updates on HAOS, see the
[HAOS App migration and distribution guide](docs/HAOS_APP_MIGRATION.md).

## Install from Home Assistant Marketplace

On Home Assistant 2026.11 or later, open **Settings → Marketplace → Add
from link** and enter `gnusma/HA-Camera-Event-Manager`. Connect GitHub if
prompted, choose **Integration** if asked, then open the repository entry
and install it. Complete setup under **Settings → Devices & services →
Add integration → Camera Event Manager**. Use an administrator account to
open the panel from the sidebar.

The integration's minimum Core version is 2026.10.4. The standard
`custom_components/ha_cem` package also supports manual installation.
[Marketplace installation guide](https://www.home-assistant.io/integrations/marketplace/#custom-repositories)

Marketplace displays a numbered version from a published GitHub Release. The
declared version and the release tag for the M6 candidate are both `0.9.2`.
Commit-based installations show a Git commit hash until Marketplace sees a
published release. Refresh the repository entry after publication and install
the numbered release to update the installed version.
[Marketplace release guide](https://contributors.home-assistant.io/marketplace/guides/releases/#publish-github-releases)

### Applying a Marketplace update

If Home Assistant has already loaded Camera Event Manager, use **Restart Home
Assistant** in the Marketplace repair to apply the update. This restarts Core.
The host operating system stays running. The integration's **Reload** action
reinitializes its config entry with the version already loaded by Core. Profile
changes and notification pause controls in the panel take effect during normal
operation. A saved pause keeps its original expiry across a Core restart.
[Marketplace updates](https://www.home-assistant.io/integrations/marketplace/#keeping-installations-up-to-date)
[Home Assistant restart controls](https://www.home-assistant.io/common-tasks/general/restarting/)

## Manual install, upgrade and rollback

1. Verify the SHA-256 of `ha-cem-0.9.2.zip` against its checksum file.
   The ZIP contains `custom_components/ha_cem` and its bundled UI.
2. Before an upgrade, stop Core and make a Home Assistant backup that includes
   the configuration and previous integration code. Optionally add an offline
   [HA-CEM archive backup](docs/M6_ACCEPTANCE.md#backup-and-staged-restore).
3. Extract the package into the HA configuration directory. For an existing
   integration, place the previous code directory outside `custom_components`
   before installing the new directory. Restart Core and complete the config
   flow if this is a fresh installation.
4. Open **Camera Event Manager** in the sidebar with an administrator account.
   Confirm the version, a known draft, an existing event and its exact snapshot
   link. Install initially on an isolated HA and verify the site-specific
   checklist before enabling production rules.
5. To roll back, stop Core and restore the previous code and matching data
   backup together. Use the complete HA backup if the config entry or related
   Home Assistant state must be recovered. Verify the same exact event and
   snapshot after restart. Both M5 and 0.9.2 use archive schema 3.

The panel's **Back** arrow returns to the preceding Home Assistant page.
Opening `/ha-cem` directly and pressing **Back** opens the default dashboard.
The arrow stays available if discovery fails. If the integration is
unavailable, check **Settings → Devices & services** and use **Refresh
discovery** once the entry is loaded.

**Refresh discovery** reports progress, completion time or failure beside the
button. To identify a stream or NVR channel, open **Cameras** or the Wizard's
**Cameras** step and select **Preview still** on the exact entity. Confirm that
the camera is locally connected and mains-powered. The preview requests one
native JPEG still and stays in the panel. Cameras configured for battery,
solar, cloud or hybrid operation and cameras that require the HA stream
pipeline for stills are ineligible. Opening the list or refreshing discovery
performs no snapshot requests.

Derived from `PROJECT_SPECIFICATION.md` (source sections 11). The full specification governs scope; implementation details below are proposed unless explicitly required.

## 11. Compatibility and migration: CAM16 reference

User-confirmed working baseline: Dahua CAM16, three trigger types (relay, line crossing, field/intrusion), three HTTP JPEG files, Android Motorola Edge 60 Fusion, protected local media, Cloudflare Tunnel, Snapshot/Archive/Live View buttons. Example entity IDs below are synthetic replacements for installation-specific fixture data, not production defaults. Keep any real hostname/IP/credentials in private local configuration; never commit them to a public repository.

Live camera: camera.example_cam16_live

Latest snapshot: camera.example_cam16_last_snapshot

Relay: binary_sensor.example_cam16_relay → on

Line: sensor.example_cam16_line: false → true

Intrusion: binary_sensor.example_cam16_intrusion → on

Capture action: script.example_http_snapshot (filename, url)

Notification action: notify.mobile_app_example_phone

Legacy filename: example_cam16_YYYYMMDD_HHMMSS_01.jpg through _03.jpg

Legacy archive: /media/camera_events/; URL attachments: /media/local/camera_events/...

Capture offsets: 1, 3, 6 seconds; cooldown: 60 seconds.

Run read-only discovery first. Create a test profile, test capture and test push without replacing existing automation. Verify Cloudflare and local LAN access, including exact event deep links. Disable the old automation only with user approval, enable new rule and verify real events. Rollback by disabling new rule and re-enabling original. Never import or clean the existing archive automatically. Retain the ability to reuse existing scripts and integrations.

## M0 development setup
1. Read `AGENTS.md` and `PROJECT_SPECIFICATION.md`. Inspect existing repository before creating files.
2. Determine target HA versions and Python runtime from official source; document pinned test dependencies and exact reproducible commands in README.
3. Use a disposable Home Assistant environment, never production; install the built integration under `custom_components/ha_cem`, including bundled frontend assets. Configure through HA Settings → Devices & services after implementation. No manual dashboard creation should be needed.
4. Verify actual sidebar and discovery first; do not activate any rule until the M3 acceptance gates and user approval.
5. Back up production before eventual installation/upgrade. Verify setup, notification tests, archive behavior, rollback and health. Keep the old CAM16 automation enabled until explicit migration approval, then avoid running duplicate triggers. If migration fails, disable new profile and restore old automation.

The native sidebar and disabled-draft Wizard are available in the disposable
Core setup. Start with [M0 setup](docs/M0_ACCEPTANCE.md) for the WSL environment,
then follow [M1 verification](docs/M1_ACCEPTANCE.md). The synthetic fixture is
for development only. Production installation and CAM16 migration require
separate approval and later acceptance checks.
