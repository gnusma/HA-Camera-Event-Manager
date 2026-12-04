# M0 actual Home Assistant evidence — 2026-12-03

**Technical acceptance: PASS. Human M0 review: pending. M1: not started.**

The panel was loaded in actual Home Assistant, not a local mock page, dashboard
card or external application. No production installation or device was used.

## Environment and results

| Check | Core 2026.10.4 | Core 2026.12.0 |
| --- | --- | --- |
| Dedicated WSL 2 / Ubuntu 26.04.1 / Python 3.14.4 development install | PASS | PASS |
| Real-Core pytest fixtures | 7 passed in 1.42s | Not forced into incompatible fixture pin |
| Native sidebar entry / CCTV icon / bundled custom element | PASS | PASS |
| Authenticated administrator status / actual panel rendering | PASS | PASS |
| Anonymous API denied and direct route requests native HA login | PASS | PASS |
| Valid reader API denied, sidebar entry absent, direct panel not rendered | PASS | PASS |
| 12-step preview via keyboard, direct-route reload | PASS | PASS |
| Light/dark HA theme inheritance, 390px layout and actual sidebar menu | PASS | PASS |
| Three config-entry reloads, one sidebar item each time | PASS | PASS |
| Entry removal, API 503, sidebar removal, re-add | PASS | PASS |
| Graceful Core process stop/start; same durable entry ID, one native panel | PASS | PASS |
| Actual browser checks repeated after process restart | PASS | PASS |

The final Playwright runs passed in 5.7 seconds (minimum) and 4.9 seconds
(stable). These are observed local test durations, not performance guarantees.
Chromium was Chrome for Testing 159.0.8154.6 via Playwright 1.65.2. The browser
crosses HA's actual shadow DOM and tests real authentication; the separate seven
Vitest component cases use synthetic `hass` objects and are not this proof.

Four portable pytest checks, seven Vitest tests, ESLint, TypeScript, Ruff,
frontend build and both Linux venv dependency checks pass. Generated bundle and
third-party notice SHA-256 values match the original successful local build.
CI is defined but was not executed remotely.

## Screenshot artifacts

Screenshots contain only the synthetic installation/user and the M0 panel.
They remain ignored local test evidence, not camera/media assets:

- `.ha-cem-dev/evidence/2026.10.4/ha-native-panel-desktop.png`
- `.ha-cem-dev/evidence/2026.10.4/ha-native-panel-dark.png`
- `.ha-cem-dev/evidence/2026.10.4/ha-native-panel-narrow.png`
- `.ha-cem-dev/evidence/2026.12.0/ha-native-panel-desktop.png`
- `.ha-cem-dev/evidence/2026.12.0/ha-native-panel-dark.png`
- `.ha-cem-dev/evidence/2026.12.0/ha-native-panel-narrow.png`

The stable desktop screenshot was visually inspected: the actual Home Assistant
sidebar shows one Camera Event Manager entry with CCTV icon, the authenticated
connection result, unavailable-monitoring label and Wizard preview link.

## Corrections required by actual testing

1. Add Core 2026.10.4's exact frontend asset package to the HA test requirements.
   Before this, all seven fixture cases failed during Core frontend setup.
2. Keep live Core config/storage on Linux's filesystem, not this host's `/mnt/e`
   mount: `os.fchmod` failed there, preventing safe persistence. Preserve the
   initial failed config for evidence; do not reuse it for acceptance.
3. Base Core pip installs need the exact libraries declared by the frontend and
   Assist pipeline manifests for the services metadata imports. The native
   libraries required `build-essential` and `python3-dev` inside the dedicated
   distro. This installs libraries; no voice pipeline/device is enabled.
4. Handle HA's native HTTP-settings confirmation dialog for the disposable
   loopback address/port. One blocked browser run was interrupted, corrected,
   then rerun successfully. No approval or authorization check was bypassed.
5. Add actual reader/anonymous browser sessions, theme comparison, keyboard and
   menu interaction to the browser harness. Add a version/marker-guarded restart
   proof helper. No HA-CEM backend behavior required repair after actual tests.

## Limits and stop gate

These are Core development installs in a dedicated WSL distro. HA OS, the
container recipe, Android Companion, Cloudflare, SMTP, physical cameras,
discovery, profiles, snapshots, media, event links and monitoring are NOT RUN
or not implemented at M0. Core's optional FFmpeg/libturbojpeg warnings remain;
they do not prevent the tested sidebar/status functions and do not establish
capture compatibility. This is not a production release.

The harness removed its synthetic HA-CEM entries. Both Core processes were
stopped after tests; WSL, its dedicated distro, environments, ignored configs
and logs remain available for repeat testing. No destructive cleanup occurred.
Follow `M0_ACCEPTANCE.md` for reproduction and `../PROGRESS.md` for exact commands,
failures, modified files and rollback. Stop for human M0 review before M1.
