# Test and acceptance plan

Derived from `PROJECT_SPECIFICATION.md` (source sections 13, 12). The full specification governs scope; implementation details below are proposed unless explicitly required.

## 13. Testing, performance and release requirements

Use pytest and appropriate Home Assistant integration test fixtures, async unit tests and frontend component tests. CI: Python lint/format (Ruff), typed checks where practical, TypeScript lint/build/test, dependency/security review, manifest/translation checks and HA integration tests. Mock external cameras and push services; do not require live devices in CI. Add manual HA OS/Companion/Cloudflare checklist. Test permissions (unauthorized media/config/export, callback abuse), malformed inputs, malicious filenames/URLs, restart/unload, network timeouts, disk full, DB errors, daylight-saving times, duplicate deliveries, recipient failures and migration rollback. Verify no real secrets or installation-specific URLs in git history or diagnostics.

Proposed engineering targets for benchmark, not guarantees: 20 configured cameras, 10 concurrent triggers, 10,000 indexed events, 3 frames/event and bounded in-flight capture workers; avoid full archive scans on each page. First page should render promptly with pagination; measure capture-to-notification latency from the first valid frame, HA event-loop responsiveness, memory and disk usage on a declared test machine. Document observed results rather than inventing performance numbers.

Deliver reproducible build commands, versioned release artifacts, installation/upgrade/rollback steps, screenshots, user manual, troubleshooting, supported HA versions and known limitations. Include a license decision (propose MIT, confirm before publishing), changelog, security reporting guidance and HACS metadata only when validated. Do not publish, push, deploy or modify production HA without explicit user instruction.

## 12. Milestones and acceptance gates

M0 — Repository and compatibility spike. Create AGENTS.md, README, architecture decision records, requirements traceability, skeleton, CI and test harness. Verify supported HA APIs for config flow, discovery, panel routing, authentication, media attachments, service discovery and Companion deep links. Implement and demonstrate a minimal actual native Sidebar Panel entry in a disposable HA environment, including authentication and clean reload/unload. A mockup or standalone card is insufficient. If the panel cannot be registered, report the blocker and resolve it before advancing to M1. Record concrete test evidence.

M1 (v0.1) — Mandatory functional Sidebar Panel, discovery and Monitoring Profile Wizard. Install/uninstall/reload cleanly in a disposable HA environment. After setup, the Camera Event Manager entry appears automatically in the native HA sidebar and opens an authenticated responsive application. Implement functional Overview, Cameras, Related Entities, Sensors, Notification Recipients and Settings views connected to real discovery/configuration APIs. Discover cameras, same-device entities across all domains, related devices, external sensors and available notification targets. Label unsupported and unavailable resources. Verify navigation, refresh, theme, mobile layout, denied unauthorized access, restart/reload, no duplicate sidebar entries and clean removal. Test LAN and Android Companion via Cloudflare before declaring compatibility with that environment. Configuration persists; no auto-activation; no new YAML for users after installation. No v0.1 release without the real functional Sidebar Panel and working single/group Wizard discovery and draft persistence. Include the Email and Pause Timer configuration fields and navigation, Camera Power Profile, connection mode and adapter capability discovery from v0.1; clearly mark runtime functionality as unavailable until its milestone.

M2 (v0.2–0.3) — Camera/recipient/rule management through the Wizard, including trigger-to-camera mapping and staged profile edits. Create/edit/delete profiles, select triggers and conditions, validate rules, dry-run, correlation and cooldown. Test state/event/numeric transitions, renamed/deleted entities and simultaneous events. No duplicate listener on reload.

M3 (v0.4) — End-to-end snapshot + push/email and persistent Security Pause Timers with functional Wizard capture/notification tests. Email attachment delivery and per-camera/sensor/group/profile/channel timed pause with automatic restart-safe resume are mandatory acceptance gates before production migration. Use CAM16-compatible script adapter and native capture; mains-powered three frames, generic battery-aware event capture, verified Imou/Reolink entity adapters, validation, partial success, recipient isolation, final-only CAM16 Classic notification by default, optional progressive update and event-specific deep link. Mandatory manual acceptance on Android: inline last valid JPEG, English title/message, Snapshot/Archive/Live View in order, notification tap, Security channel and high priority, archive and live navigation over LAN and Cloudflare. Test single and multi-camera profiles, missing frames, two successive events opening their own images, and optional original per-camera replacement behavior. Keep original automation as rollback.

M4 (v0.5–0.6) — Persistence and gallery, Wizard storage selection, validation and retention preview. SQLite migrations, pagination, event drill-down, read-only legacy preview, retention dry-run, 30-day cleanup, protect/quotas, restart recovery. Test expired/new/protected/unrelated/symlink files and failure between file/DB operations; no unauthorized deletes.

M5 (v0.7–0.8) — Health, profiles and locations, integrated into the Wizard. Offline/recovery with restart persistence, sensor and per-channel status, quiet hours, multi-recipient policies, multi-site filters, battery/solar trends, sleep-aware health and cloud/request budget diagnostics. No repeated alert storm during persistent outage.

M6 (v0.9–1.0) — Security/reliability hardening, backup/restore, performance, documentation, release packaging, optional HACS validation. Later: extended recordings/additional vendor adapters, HA actions, AI/semantic search and analytics. Imou and Reolink are initial framework targets under section 5.1, with capability-gated support and real-device validation. Advanced features are not MVP gates unless explicitly approved.

## Requirement-to-test matrix
| ID | Gate | Evidence |
|---|---|---|
| R01 Native sidebar lifecycle | M0/M1 | Actual HA setup, login, reload, restart, unload, no duplicate; desktop/mobile |
| R02 Discovery | M1 | Registry fixtures incl. disabled, orphan, same device all domains, parent/child, NVR channels, phone capability |
| R03 Wizard | M1/M2 | Single/group, external sensors, draft save/resume, backend validation, revision conflicts, disabled by default |
| R04 Rules | M2 | State/event/numeric, ANY/ALL mapping, cooldown, correlation, invalid inputs, no duplicate listeners |
| R05 Capture | M3 | 3 nominal frames on mains, partial failures, valid images, bounded retries, no battery idle wakes |
| R06 Notifications | M3 | Real Android buttons/tap and exact event, separate recipient failures, SMTP JPEG MIME/limits, Cloudflare and LAN |
| R07 Pause | M3 | 4-hour expiry, restart, extend/resume, overlap, manual disable, mixed group, retry suppression, no replay |
| R08 Storage | M3/M4 | Durable event link, authorized media, migration/cleanup dry run, protected/unrelated files, crash/disk-full |
| R09 Health | M5 | Offline/recovery, startup, sleep vs offline, stale battery, quota/rate limits, no alert storm |
| R10 Security | Every gate | Permission denials, traversal/SSRF, callback abuse, secrets redacted; review before release |
| R11 Release | M6 | Version agreement, reproducible ZIP, upgrade/rollback, backup restore, documented HA versions and benchmarks, manual tests |

Record each case as PASS/FAIL/BLOCKED/NOT RUN and include command, environment, actual result and evidence. All cases initially NOT RUN. Synthetic CI cannot establish actual vendor or phone behavior.

## M0 execution matrix — 2026-12-03

| Case | Requirement | Test/evidence | Actual result |
| --- | --- | --- | --- |
| P01 Distribution metadata, translation parity, bundled code | R01/R10 | `tests/portable/test_distribution.py` | PASS |
| P02 No media/secrets artifacts in integration package | R10 | Portable distribution checks and source inspection | PASS within the checked package; no historical scan claim |
| P03 Source syntax / forbidden dynamic execution | R10 | Portable AST/compile check, Ruff | PASS |
| P04 Lockfile exact direct versions / registry origins | R11 | Portable lockfile test, clean `npm ci` | PASS |
| F01 Auth client, explicit unavailable capabilities | R01/R10 | Synthetic Lit component | PASS |
| F02 Non-admin UI makes no API call | R10 | Synthetic Lit component; not server proof | PASS |
| F03 Safe error and retry | R01/R10 | Synthetic Lit component | PASS |
| F04 12-step preview, no Save/Activate | M0 navigation | Synthetic Lit component | PASS |
| F05 Unknown route and mobile menu event | R01 | Synthetic Lit component | PASS |
| F06 Stale response after user change | R10 | Synthetic Lit component | PASS |
| F07 Incompatible status schema | R10 | Synthetic Lit component | PASS |
| H01 Panel setup/reload/unload/re-add | R01 | HA fixture test | PASS (real Core 2026.10.4 fixtures) |
| H02 Second entry and route collision | R01 | HA fixture test | PASS (real Core 2026.10.4 fixtures) |
| H03 GUI singleton config flow | R01 | HA fixture test | PASS (real Core 2026.10.4 fixtures) |
| H04 Admin status and unloaded denial | R10 | HA HTTP fixture test | PASS (real Core 2026.10.4 fixtures) |
| H05 Non-admin status denial | R10 | HA HTTP fixture test | PASS (real Core 2026.10.4 fixtures) |
| H06 Anonymous status denial | R10 | HA HTTP fixture test | PASS (real Core 2026.10.4 fixtures) |
| H07 `get_panels` filters non-admin | R10 | HA WebSocket fixture test | PASS (real Core 2026.10.4 fixtures) |
| B01 Actual native shell, auth, navigation, reload, removal | R01/R10 | `frontend/ha-test/native-panel.spec.ts` | PASS (actual Core 2026.10.4 and 2026.12.0) |
| M01 Actual restart, themes, keyboard and menu opening | R01 | `docs/M0_ACCEPTANCE.md` manual matrix | PASS (actual Core 2026.10.4 and 2026.12.0) |

The seven HA fixture tests target 2026.10.4 in a separate Linux/Python >=3.14.2
environment. Actual browser and full-process restart acceptance passed on both
2026.10.4 and 2026.12.0. The optional container recipe is NOT RUN. CI is defined but was not executed remotely. M1 and every device,
SMTP, Android, Cloudflare, media, archive or runtime-monitoring test remain NOT RUN.
Exact commands/results and blockers are in `PROGRESS.md`. M0 technical checks pass; human review is pending. See `docs/M0_EVIDENCE.md`.

## M1 execution matrix

| Check | Evidence | Result |
| --- | --- | --- |
| Distribution and frontend | Ruff, portable pytest, lint, type check, Vitest and build | PASS, 4 portable and 9 component tests |
| HA fixture suite | HA Core 2026.10.4, versioned data, authorization, conflicts, redaction and shutdown | PASS, 27 cases |
| Native GUI and discovery | Both Core versions with actual registries and native frontend | PASS, two browser tests per target |
| Quick and Advanced modes | Single and group draft, all 12 steps, template copy, stale revision, settings and narrow layout | PASS on both targets |
| Process restart and resume | Graceful stop, same configured entry and saved draft after start, native panel reload and removal | PASS, restart proof and two browser tests per target |
| Side effects | Zero synthetic service invocations and zero browser camera proxy or action requests | PASS in disposable tests |
| Android Companion, LAN and Cloudflare | Separate environment compatibility | NOT RUN |
| Physical cameras, SMTP, push delivery and battery behavior | Later runtime milestones | NOT RUN |
| Container and HA OS, remote CI | Separate install and infrastructure | NOT RUN |

See [M1 verification](docs/M1_ACCEPTANCE.md) and [PROGRESS.md](PROGRESS.md).

## M2 execution matrix

| Requirement | Evidence | Result |
| --- | --- | --- |
| R03 Typed configuration and revisions | Camera and recipient revision CRUD, draft persistence, stale edits, and failed commit preserving prior revision | PASS in Core fixture tests and native GUI workflow |
| R04 Typed transitions and evaluation | State, numeric, scalar attribute, event entity and bus inputs; simultaneous ALL correlation, mapping, duration, debounce, schedule, unavailable input and cooldown | PASS in fixtures |
| R04 Real event routing | Rename and removal, maintenance, listener cleanup, reload, and one result from one real synthetic bus event after restart | PASS in fixtures and both Core browser suites |
| R10 Admin and side effects | Reader denial on new APIs, replay service registry spy, fixture service counter and browser request checks | PASS in disposable tests |
| Native panel regressions | Discovery, Wizard, themes, narrow layout, authentication, three reloads and removal | PASS on both Core targets |
| Physical providers, Android/LAN/Cloudflare, HA OS/containers and remote CI | Separate environment gates | NOT RUN |

See [M2 verification](docs/M2_ACCEPTANCE.md) and [PROGRESS.md](PROGRESS.md).

## M3 execution matrix

| Requirement | Evidence | Result |
| --- | --- | --- |
| R05 Native and script capture | Two disposable Core versions with actual camera API and registered synthetic script. Partial and invalid input cases exercised in fixtures. | PASS |
| R05 Power policy | Synthetic mixed mains/solar browser event, no solar request without opt-in, explicit single battery still in fixtures. | PASS in disposable tests |
| R06 CAM16 payload and exact links | Fixture push action receives three labels, high priority and protected preview. Chromium opens two successive distinct events. Anonymous and reader frame access denied. | PASS in disposable tests |
| R06 Attachment delivery | Stock SMTP integration transmits to a certificate-verified loopback TLS mailbox on both targets. Decoded MIME JPEG bytes match indexed frames. | PASS |
| R07 Scoped pauses | Partial group, separate push/email, overlap, extension and resume tests. Expiry after actual restart leaves an indefinite disable intact on both targets. | PASS |
| R08 Durable exact events | Restart proof confirms event metadata, owned JPEG hash and private reads. Interrupted work and unknown submissions reconcile in fixtures. | PASS |
| R06 Android LAN and Cloudflare | Device receipt, inline preview, exact Snapshot/body, Archive and Live View navigation. | NOT RUN |
| R05 Imou/Reolink and production CAM16 | Physical hardware and installed adapter behavior. | NOT RUN |

See [M3 verification](docs/M3_ACCEPTANCE.md) and [PROGRESS.md](PROGRESS.md).

## M4 execution matrix

| Requirement | Evidence | Result |
| --- | --- | --- |
| R08 SQLite migration and exact media | Schema 1 fixture plus real upgrade of both disposable M3 archives. Original event IDs and JPEG hashes match pre-upgrade backups. | PASS |
| R08 Gallery and annotations | Stable keyset pages under insertion, HA local dates, exact thumbnails, protected review state, legacy grouping and stale write rejection. | PASS in HA fixtures and both browser targets |
| R08 Retention and quotas | Preview, confirmation, protected and fresh exclusions, unindexed file preservation, symlink rejection, global/profile quota and space reserve. Simulated disk-full and SQLite rollback after unlink. | PASS in HA fixtures |
| R08 Restart | Recover a journal after simulated failure, preserve annotations and audit after a full Core restart. | PASS in HA fixtures and both Core targets |
| R10 Admin authorization | Anonymous and reader gallery, archive status and thumbnail requests denied. Reader cleanup preview denied. Legacy frame tokens bound to their administrator. | PASS in disposable tests |
| Android Companion and real installations | Device, LAN/tunnel, production media roots, external mount and HA OS behavior. | NOT RUN |

See [M4 verification](docs/M4_ACCEPTANCE.md) and [PROGRESS.md](PROGRESS.md).

## M5 execution matrix

| Requirement | Evidence |
| --- | --- |
| R09 Channel, host and provider health | Separate HA availability and linked connectivity states, confirmed threshold and recovery, persistent incident identity, and admin-only view. |
| R09 No idle wake | Native browser observes synthetic sleep plus a host outage with unchanged camera-call counters. The fixture suite asserts zero capture calls from passive health. |
| R09 Power readings | Synthetic percentage samples cover stale values, unsupported units, warning/critical hysteresis, trend and estimated recharge. |
| R09 Capture budget | Original request, reload, stricter shared-profile limit and rejection before a second capture. |
| R06 Delivery policy | Separate technical mute, recovery and availability feedback, midnight window boundary, continued capture in security quiet hours and recipient exception. |
| R08 Migration and restart | SQLite 2 to 3, JPEG integrity comparison with M4 archive, synthetic health incident before and after restart, prior exact-link and cleanup regressions. |
| Real provider and production acceptance | NOT RUN for physical sleep/wake, device alerts, provider quotas and Android over LAN/Cloudflare. |

See [M5 verification](docs/M5_ACCEPTANCE.md) and the executed results in
[PROGRESS.md](PROGRESS.md).

## M6 execution matrix

| Requirement | Evidence | Result |
| --- | --- | --- |
| R11 Numbered release package | Exact tag and metadata agreement, ZIP integrity, stable Windows/Linux output, valid icon bytes. | PASS locally |
| R08 Backup and recovery | Core lock, corruption and overwrite rejection. Restored a real disposable archive and opened the original exact JPEG. | PASS |
| R08 Frame reliability | SQLite duplicate-sequence rejection preserves the original and produces no additional JPEG. Existing simulated disk-full case rolls back the insert. | PASS |
| R10 Admin authorization | Anonymous and non-admin access denied. Private exact links and loopback TLS attachment delivery exercised on both disposable Core versions. | PASS |
| R11 Upgrade and rollback | Installed the ZIP on stable Core, staged the archive with M5 code, then reapplied the ZIP. Verified exact JPEG and persisted state at each version. | PASS |
| R11 Performance | Real archive queries over a synthetic 10,000-event index. Local ten-job burst with measured admission, worker cap, delivery and loop timing. | PASS in synthetic fixtures |
| R11 Published Marketplace version | Read-only Marketplace inspection showed the installed commit and 0.9.2 available. | PASS for availability |
| R11 Published installation ZIP | Downloaded the exact public asset, verified SHA-256, installed in disposable Core 2026.12.0. All six browser scenarios passed before and after restart, with the original JPEG hash preserved. | PASS in disposable Core |
| R11 CI dependency reproduction | Installed only the local test requirements in a clean Linux venv. Core 2026.10.4 with PyTurboJPEG 1.8.3 passed all 63 fixtures. | PASS locally |
| R11 Notification action routing and SMTP attachments | Verify the three Android targets and the original event JPEG in the published 0.9.2 package. Compare decoded JPEG attachments in the local TLS mailbox with the archived bytes. | PASS in disposable Core |
| R11 Timed notification pause across restart | Keep the same deadline across a Core restart. Capture and archive a new event while push and email are suppressed. Verify a fresh event is delivered after expiry and the suppressed event is not replayed. | PASS with synthetic destinations in disposable Core |
| R11 Local HAOS App migration | Import the paired bundle's checksummed archive, compare exact JPEG bytes and draft identities, and verify that the native panel and private API work in App mode. | PASS in a disposable Core and separate App process |
| R11 Local App-only restart | Stop the paired process while Core remains responsive. Restore the same pause deadline and verify suppression and resumption. | PASS with synthetic endpoints |
| R11 Supervisor App-only update | Update local App 0.9.3 to a test-only 0.9.4 in HAOS. Compare Core container identity and start time, the imported JPEG, a saved draft, and the original pause expiry. | PASS on disposable HAOS 18.4 amd64 with Core and Supervisor 2026.12.0 |
| R11 GitHub App repository | Verify its package and source-specific bridge routing. After publishing, install from the Store in disposable HAOS and let an App-only release update automatically. Verify archive bytes, draft, pause deadline and Core uptime. | Packaging, anonymous clone and public release downloads PASS. Published App install, paired Core status and panel bundle, and Auto update setting PASS on disposable HAOS 18.4 amd64. Automatic version transition NOT RUN. |
| R12 Standalone Ingress App | Upgrade the App in disposable HAOS, disable the old bridge entry, open the authenticated sidebar and validate drafts, discovery, archive images, restart and private request handling. Check the three Android actions, approved script capture and TLS email on dedicated endpoints. | Disposable HAOS upgrade, exact Ingress event link, Wizard, admin camera preview, archive bytes, drafts, denied unauthenticated access and pause across an App-only restart PASS. Preview timeouts occurred in earlier VM attempts. Standalone script capture, real handset, site mail and automatic public update acceptance remain pending. |
| R11 Android on LAN | Register the physical Companion device on the disposable Core. Validate the notification image and all three actions on the handset. | BLOCKED pending connection and handset verification |
| R11 Site camera and SMTP | Capture from an approved physical camera and receive JPEG attachments at the approved SMTP mailbox. | BLOCKED pending test endpoints |
| R11 Site acceptance toward 1.0 | Install and rollback from Marketplace on disposable HA OS, Android over LAN/Cloudflare, and approved physical camera/provider checks. | BLOCKED pending a dedicated site test setup |
| R01 Native Back arrow | Back to the preceding HA page, fallback to the default dashboard on a direct link, Back from the Wizard, desktop and narrow layouts, cancelled departure with unsaved edits. | PASS on both Core targets and in component tests |
| R10 Panel status handling | Unavailable status still leaves Back available. Compatible API schemas accept earlier milestone labels. Unsupported status has separate retry guidance. | PASS in component tests |
| R01 Native controls and refresh feedback | Home Assistant icons render in the native shell. Manual discovery shows progress, completion time or failure. | PASS on both Core targets and in component tests |
| R03 Camera identification | The Wizard requests no still when opened and one only after confirmation for the selected synthetic substream. Check authorization, saved battery policy, capture pause, and stream-backed rejection. | PASS on both Core targets and in HA fixtures |

See the [M6 runbook](docs/M6_ACCEPTANCE.md) and [PROGRESS.md](PROGRESS.md).
