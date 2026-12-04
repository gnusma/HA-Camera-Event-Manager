# Changelog

## Standalone App 0.9.4 — Release candidate

- Uses Supervisor Ingress for **Open Web UI** and **Show in sidebar**, with
  Home Assistant admin access and no manually configured pairing key.
- Uses the Core REST and WebSocket APIs directly. Keeps App archive, drafts and
  pauses in the existing App data directory across a same-App upgrade.
- Supports optional certificate-verified TLS SMTP from the App and new
  authenticated Android event links. The first standalone upgrade is manual.

## 0.9.3 — HAOS App bridge and distribution

- Added separate GitHub App Store distribution with independent App versions
  and Supervisor-managed automatic App updates.

- Added an optional HAOS App deployment. The existing native integration
  keeps the sidebar and private event routes, while the App runs monitoring,
  rules, notification policy and archive storage in its own container.
- Added first-start import of a verified archive backup. Existing event and
  frame IDs, draft revisions and active pause deadlines are preserved.
- Compatible App updates use the Supervisor App lifecycle. Initial bridge
  installation and later bridge code updates require a Core restart.

## 0.9.2 — Controls and camera identification

- First numbered Marketplace release under the MIT License.

- Added native Home Assistant Material Design icons to panel actions,
  navigation and Wizard controls.
- Refresh discovery shows progress, completion time or failure.
- Added an on-demand still-image thumbnail for the exact camera entity in
  Cameras and the Wizard. Requires administrator confirmation of a local,
  mains-powered camera and native JPEG support.

## 0.9.1 — Panel navigation and discovery feedback

- Added a Back arrow in the native panel header, including the narrow layout.
  Returns to the previous Home Assistant page or opens the default dashboard
  for direct links.
- Validate the status response by API schema and distinguish an unavailable
  integration, an unsupported response and a discovery failure.

## 0.9.0 — M6 release candidate

- Aligned the integration, frontend, CI installation package and intended
  Marketplace release tag on the same numeric version.
- Added offline backup and verified staging restore for profiles, event
  metadata and indexed JPEGs.
- Rejected duplicate frame index entries before publishing a JPEG.
- Added reproducible installation packaging and a synthetic archive benchmark.

## M5 health, power and locations (0.7.0)

- Added passive camera, host and provider status, persistent outages and
  recovery, battery and solar telemetry, and technical health notification tests.
- Added per-camera capture request budgets, quiet hours with recipient
  exceptions, maintenance, a separate health pause channel and site navigation.
- Migrated the private archive to schema 3 while preserving historical media.

## M4 archive and retention (v0.5.0)

- Added native gallery filters, pagination, private thumbnails, exact event
  annotations and protection.
- Added the Wizard storage probe, disk usage, quotas, retention dry-run,
  confirmed deletion and restart-safe cleanup audit.
- Added bounded read-only CAM16 preview from approved local media roots.
- Migrated the M3 event index to schema 2 with stable event and frame IDs.

## M3 events, delivery and pauses (v0.4.0)

- Added explicit capture and delivery mode with native snapshots and existing scripts.
- Added private SQLite event and frame indexing with authenticated exact-event links.
- Added CAM16 Classic Android payloads, SMTP JPEG attachments and scoped pause timers.
- Recorded unfinished capture and ambiguous delivery at restart. Existing passive rules retain their modes.

## M2 profiles and passive evaluation (v0.2.0)

- Added committed rule revisions, explicit evaluation and maintenance modes,
  staged edits, and restoration of the previous revision as disabled.
- Added reusable camera and recipient configurations in the Wizard.
- Added typed transition, threshold, attribute, event entity and event-bus
  triggers with camera mapping, conditions, correlation and cooldowns.
- Added dry runs and a recent match view. Capture and delivery remain staged.

## M1 discovery and Wizard (v0.1.0)

- Added live registry and action metadata to the native HA panel, including
  all same-device entity domains and separately labeled suggestions.
- Added the 12-step Quick and Advanced Wizard, disabled drafts and templates,
  stable registry references, revision checks and new-draft defaults.
- Added staged camera power, transport, push, email and pause configuration.
  Monitoring, capture and notification delivery remain unavailable.
- Added synthetic Core fixtures and actual browser and process restart checks.

## M0 foundation (2026-12-03)
- Continued after WSL installation: actual native panel, authorization, navigation/theme/keyboard/menu, reload/removal and full-process restart checks pass on Core 2026.10.4 and 2026.12.0. Added reproducible WSL tooling and screenshot evidence; M0 awaits human review and M1 remains unstarted.
- Added GUI singleton config flow, admin-only native sidebar registration and a protected read-only status endpoint, with explicit unload availability and safe diagnostics.
- Added reproducible TypeScript/Lit bundle, connection/error states, narrow-screen menu event and a clearly labeled 12-step Wizard navigation preview.
- Added portable checks, synthetic component tests, Linux HA fixture suite, CI definition, isolated container configuration and actual-HA browser acceptance harness.
- Documented official API evidence, ADR, exact commands, limitations and rollback. The initial blocked runtime state was resolved by the WSL continuation above. No production changes or release.

## Unreleased — documentation handoff (2026-12-03)
- Exported and organized approved specification, including sidebar and wizard, CAM16 Classic push, email attachments, persistent pause timers, Imou/Reolink power profiles and archive/health requirements.
- Added milestone tasks, Codex instructions, proposed module boundaries, API/data design and test traceability.
- Replaced installation-specific entity IDs with synthetic examples in repository-facing copies.
- At handoff: no application code, release, or real tests had been created.
