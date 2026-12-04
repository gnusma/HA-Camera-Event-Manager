# Installation and migration plan

## Install from Home Assistant Marketplace

On Home Assistant 2026.11 or later, open **Settings → Marketplace → Add
from link** and enter `gnusma/HA-Camera-Event-Manager`. Connect GitHub if
prompted, choose **Integration** if asked, then open the repository entry
and install it. Complete setup under **Settings → Devices & services →
Add integration → Camera Event Manager**. Use an administrator account to
open the panel from the sidebar. Follow Home Assistant's restart prompt
if it appears during an update.

The integration's minimum Core version is 2026.10.4. The standard
`custom_components/ha_cem` package also supports manual installation.
[Marketplace installation guide](https://www.home-assistant.io/integrations/marketplace/#custom-repositories)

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
