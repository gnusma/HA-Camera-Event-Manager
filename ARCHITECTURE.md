# Architecture and integration boundaries

Derived from `PROJECT_SPECIFICATION.md` (source sections 1, 2, 3, 4, 9). The full specification governs scope; implementation details below are proposed unless explicitly required.

## 1. Mission and scope

Build a local-first Home Assistant custom integration and native-looking sidebar panel for camera-triggered security events, using existing camera hardware detection, Home Assistant entities and Companion App notifications. This is an event manager, not a replacement NVR. It must not require continuous video decoding, a new Android app, a cloud account, HACS, MQTT, or a separate server for its core functionality. All code, UI labels, comments, documentation and messages must be in English. Configuration must be GUI-first: after installation, no routine YAML or source edits are required. A real, integrated Home Assistant Sidebar Panel is a mandatory release gate for the first usable version (v0.1); it is not an optional or later feature.

The existing CAM16 automation is a proven baseline. Preserve its operation until a replacement is explicitly validated; do not activate duplicate rules or migrate automatically. Build reusable camera and rule definitions rather than duplicating YAML. Provide a limited optional Blueprint or HA actions for users who prefer existing automations.

## 2. Mandatory discovery and capability model

Discover all camera entities and their registered devices, including standalone cameras, multiple streams, NVR/XVR channels and Local File cameras. List active entities and separately flag disabled, unavailable, orphaned and registry-only entries. Obtain friendly name, entity ID, stable registry identifiers, integration, device ID, manufacturer/model if available, area, labels, state, features and diagnostics. Group by physical device and stream, but never assume that every channel of an NVR is the same camera. Let users explicitly select the capture and live-view entities.

Related Entity Discovery is a release-critical requirement. For every selected camera, enumerate ALL registered entities with the same device_id, not just camera entities or known sensor classes. Include binary_sensor, sensor, event, image, switch, button, select, number, light, siren, update and other domains. Display entity category, enabled status, state, attributes and available actions where supported. Also offer parent/child device relationships (via_device_id), related integration entries and area/label matches as separate suggestions with their provenance; do not incorrectly classify these as same-device entities. Allow selection of arbitrary external entities (Zigbee, ESPHome, alarm, door, motion, presence, helpers, etc.) regardless of device or area. Never enable disabled entities, turn on controls or create rules without confirmation.

Discover registered Mobile App devices and all available notify.mobile_app_\* actions; discover notify entities and other supported notification destinations separately. Distinguish phone/tablet registration from an actual usable notification target, and rich Companion notifications from generic notify.send_message. Do not infer platform or payload support if unknown. Permit user-confirmed mapping, multi-select recipients, test notification and manual target fallback. Reconcile registry and service changes dynamically; gracefully handle renamed, removed, disabled and unavailable entities. Refresh on relevant registry/service events and provide manual refresh. Do not discover secrets, assume camera IP/RTSP URLs or scan the network by default.

## 3. Architecture and implementation contracts

Use custom_components/ha_cem/ with manifest.json, __init__.py, config_flow.py, const.py, strings.json, translations/en.json, services.yaml, diagnostics.py and modular packages for discovery, rules, capture, notifications, events, storage, retention, health, API and frontend assets. Implement a TypeScript/Lit frontend under frontend/ with a reproducible build and bundled static assets. Register a HA sidebar panel using a supported mechanism verified against the target HA version; use authenticated WebSocket/HTTP APIs. If a custom panel registration API is unstable, document and isolate the compatibility adapter. Any fallback must still provide a dedicated entry in the native Home Assistant sidebar and an embedded application view; a standalone dashboard card, external website, iframe to an unauthenticated service, or Config Flow alone does not satisfy this requirement. Prove panel registration in M0 and ship the functional panel in M1. Store small configuration through HA config entries/Store; keep event metadata in a dedicated SQLite database under the HA config directory; JPEGs in an approved /media/camera_events/ha_cem/ namespace. Never write into the HA Recorder database. Use HA-supported async APIs, executor jobs for blocking disk/SQLite work, bounded queues and cancellation on unload. No blocking network calls or CPU-intensive video processing on the HA event loop.

Config flow: install once, select configuration/storage policy, then manage multiple cameras and rules in the sidebar. On successful setup, automatically register a single sidebar entry titled Camera Event Manager with an mdi:cctv icon and a stable namespaced route (proposed /ha-cem, subject to compatibility verification). No manual Lovelace resource or dashboard creation shall be required. The panel shall use the existing HA login, respect the configured authorization policy, support desktop browsers and Android Companion navigation, inherit HA themes, and provide responsive layout, loading/error/empty states, refresh and internal navigation. In v0.1 provide functional Overview, Cameras, Related Entities, Sensors, Notification Recipients, Settings and the mandatory Camera & Security Rule Wizard with single/group selection and persistent drafts (section 4.1); future Events, Rules, Health and Storage views may be explicitly marked as not implemented. Do not present placeholders as working features. Verify reload/restart without duplicate menu entries and clean removal on unload/uninstall. Register/unregister listeners, jobs, services and panel correctly on setup, reload and unload. Use versioned migrations for settings and database; validate backwards compatibility. Document chosen minimum HA version based on actual APIs and test against that version plus current stable. Avoid private APIs where possible and isolate unavoidable ones. Do not add a dependency without a documented reason. Prefer HA built-in integrations before vendor adapters.

## 4. Event and rule engine

Provide GUI rule CRUD, enable/disable, duplicate, test, maintenance mode and reusable presets. Support state transitions (including literal strings false/true), numeric thresholds, attribute changes, event entities and explicitly selected event-bus triggers; handle unknown/unavailable and startup transitions deliberately. Support AND/OR conditions, time, presence, alarm mode and selected helper states. Rules may target one or multiple cameras and notification profiles. Use declarative typed configuration; no arbitrary Python, shell or eval from the GUI. Provide dry-run simulation that shows matched conditions and intended actions without physical side effects.

Implement configurable debounce, duplicate suppression, per-rule/per-camera cooldown, event correlation window and bounded concurrency. Multiple signals for the same incident can be merged while retaining every trigger's source and timestamp. Use UUID event IDs and UTC timestamps, display HA local time. Each event must retain an immutable rule/camera reference and human-readable snapshot of labels; historical events must survive device rename/deletion. Store event lifecycle (pending, capturing, completed, partial, failed), capture errors, notification attempts and acknowledgment. Persist or reconcile pending work after restart; never promise exactly-once push delivery. Use idempotent internal operations and document retry semantics.

### 4.1 Camera & Security Rule Wizard — mandatory from v0.1

Product requirement: the Wizard is the primary GUI workflow, not an optional add-on. Expose a prominent Create Monitoring Profile button in the native Sidebar Panel and entry points from Cameras, Groups and Rules. A Monitoring Profile is a reusable configuration for one camera, multiple cameras or a camera/sensor group. It references camera profiles, an explicit trigger-to-camera mapping, conditions, capture settings, storage policy, recipient profiles, health checks and additional actions. Permit the same camera or sensor in multiple profiles without duplicating its device configuration. Maintain stable profile and rule IDs; warn about overlapping profiles and duplicate notifications.

Offer Quick Setup with safe defaults, and Advanced Setup with all supported settings. Both use the same schema and backend validation. Support a single camera, camera group, external sensor-driven monitoring and multi-site groups. Allow named presets such as Single Camera Security, Entrance/Doorbell, Perimeter Group, Garage Security and Technical Monitoring. The user can reopen any saved profile in the same Wizard, clone it, save a reusable template or edit selected steps. Never auto-enable a profile.

Step 1 — General: profile name, description, area/site, optional group and template, enabled schedule/mode. Step 2 — Cameras: searchable multi-select from all discovered cameras; show device, streams, area, availability and capabilities; choose capture and live-view entities separately, select primary camera and optional per-camera overrides. Step 3 — Related Entities: enumerate ALL same-device entities for selected cameras, group by domain and device, show current state/disabled status, suggest related parent/child devices separately, and allow arbitrary external sensors. Deduplicate selected entities by stable registry identity; distinguish read-only sensors from actionable controls.

Step 4 — Triggers: choose selected sensor/entity, supported transition or event, from/to value, numeric threshold, attribute, duration and event label; support ANY (OR), ALL within a configurable correlation window (AND), and configurable trigger-to-camera mapping (all group cameras, only related camera, or explicitly selected cameras). Explain the semantics of AND/OR and distinguish event-time correlation from simultaneous state conditions. Preview duplicate triggers, missing entities, disabled sensors and overlap with other profiles. Step 5 — Conditions: time/day, alarm mode, presence, helper state, AND/OR groups, debounce, cooldown and correlation; display readable rule summary and indicate unavailable input behavior.

Step 6 — Capture: choose HA native snapshot, existing HA script or supported HTTP adapter per camera; capability-gate unsupported methods. Select frame count and offsets from event start (default 3 frames at +1/+3/+6 seconds for mains-powered cameras; battery/solar policy in section 5.1), capture timeout, retry, primary notification image (last valid frame by default), parallel or sequential group capture subject to concurrency limits. Preview requested frames and estimated duration; optionally configure thumbnails, contact sheet and clips only when implemented. Test capture must be explicitly requested; use a temporary managed test namespace, do not trigger rules or send notifications automatically.

Step 7 — Storage: select a backend-approved writable managed storage root from a safe list, with optional admin-configured root and validation; never permit unrestricted filesystem browsing or arbitrary deletion. Default /media/camera_events/ha_cem/ with per-profile/camera/date organization; show total/free space, estimated storage from configurable average JPEG size and events/day, retention (30 days default), quotas, low-space warning, protection and cleanup preview. Inherited global policy can be overridden per profile. External storage is selectable only if already mounted and accessible to HA; verify read/write access before enabling. Existing archives are preview/import-only by default; do not copy, move or delete files automatically.

Step 8 — Notifications: select discovered usable phones/tablets and other compatible targets, or a reusable notification profile; display capabilities, platform and test status. Preselect the mandatory CAM16 Classic notification template (section 6): final valid JPEG preview, English camera/event title, actual saved frame count and local date/time, Security channel, high priority, TTL 0 and exactly three default Android buttons: Snapshot, Archive, Live View. Show an accurate illustrative preview and permit per-profile/recipient overrides of approved message variables, timing, image selection, grouping, quiet hours, schedules and platform-supported buttons. Progressive notification updates and Acknowledge/Snooze are optional, not default. Provide a Reset to CAM16 Defaults action. Group events should offer a CAM16-style summary with the primary or best valid image and open the exact multi-camera event. Default to one notification per correlated group event, with an optional per-camera mode; display successful camera count and saved frame count. Preserve the three default button labels. Add Push only, Email only, Push + Email and archive-only choices, email recipient discovery/selection, attachment options, preview and Test Email (section 6.1). Add default Pause Duration (4 hours), channel scope and access to Security Pause Timers (section 6.2). Test push/email requires explicit action, labeled test, selected recipients, and does not activate the profile.

Step 9 — Health: optionally link existing Ping sensors and camera entity availability per device/channel, configure offline threshold (120 seconds default), recovery notifications, health recipients and maintenance periods; additional probes only when supported and explicitly enabled. Step 10 — Additional Actions: optionally select approved HA actions/scripts for lighting, PTZ, siren, TTS, etc., with sequencing, conditions and explicit permission/confirmation; no arbitrary shell, Python or unrestricted service execution; do not run physical actions in simulation. Step 11 — Test & Validation: check entity existence/capability, trigger mapping, recipients, storage permission/free space, schema and duplicate/overlap warnings. Offer separate Test Snapshot, Test Notification and Dry-run Rule buttons. Clearly distinguish simulated results, actual tests and not-yet-tested checks. Disabled or future features are explicitly labeled, not faked.

Step 12 — Review & Activate: readable summary of camera-to-trigger mapping, conditions, expected frame count, storage estimate, retention and recipients; show errors, warnings, inherited settings and diff versus saved profile. Save as disabled draft by default; require explicit Enable/Activate confirmation and successful mandatory validation. Failed validation blocks activation, not draft save. Support Back/Next, step indicators, optional skip, save/resume drafts, cancel without changes, unsaved-change protection, keyboard/accessibility, mobile layout and field-level errors. Revalidate on resume and before activation; use versioned drafts with conflict detection. Store credentials through approved secret-handling mechanism, never in exported profiles. Editing an active rule must use staged changes and atomic commit or rollback; preserve the previous active configuration if validation fails.

Data/API contract: introduce versioned MonitoringProfile and WizardDraft schemas; store references to reusable camera, sensor, storage and notification configurations; define inherited values and explicit overrides with deterministic precedence. Provide authenticated wizard draft CRUD, validation, capability discovery, simulation, test actions, commit and activation endpoints with backend permission checks. Client validation is for UX only, server validation is authoritative. Record audit events, cleanup canceled test assets, protect against stale registry references and concurrent changes. Document how overlapping profiles share capture resources or deduplicate events; do not silently suppress unrelated events.

Release gates: M0 verifies actual Sidebar Panel and Wizard entry/navigation; M1 (v0.1) ships a functional Wizard with live discovery, single/group camera selection, all related entities, arbitrary sensors, draft save/resume and editable review. Include the complete step structure and persisted supported configuration fields; mark later runtime features as unavailable/not implemented, with no activation claim. M2 implements trigger/condition mapping, profile CRUD, validation, simulation and rule logic; M3 enables actual capture, push and email attachments, persistent Pause Timers and associated tests; M4 enables managed storage/retention/gallery and storage tests; M5 enables health and advanced profiles. At each milestone extend the same Wizard, never create a second disconnected configuration UI. Final acceptance: from a clean installation create a single-camera and multi-camera profile entirely through GUI, test selected resources, save/reopen/clone, explicitly activate supported profiles, prove correct mapping and exact event navigation, verify permissions and rollback, and require no manual YAML.

## 9. Integrations and optional features

Expose HA sensors for configured cameras, online/offline count, events today, unreviewed events, archive size, free disk space, failed captures and last event. Expose appropriate binary sensors, global enable/notification switches, test/discover/cleanup buttons and a security mode select. Include configured camera/profile notification switches, pause duration controls, effective pause status, remaining duration and resume time, plus pause/resume actions (section 6.2). Publish documented HA event bus events and validated actions such as ha_cem.capture_snapshot, create_event, test_camera, acknowledge_event, snooze_camera, cleanup_archive and export_event. Use HA action schemas and permission checks; side effects must be explicit. Allow selected existing HA scripts/actions for light, siren, PTZ, TTS, TV, MQTT and webhooks as later rule actions (email with images is a core notification channel in M3), with no arbitrary shell execution. Require confirmation for disruptive controls.

Optional AI is post-v1: local/external image analysis of selected snapshots only, classification (person/vehicle/animal), best frame, scene description, false-alarm labeling and semantic search. Default off. Do not block or suppress the original security alert on an AI response. Treat model output as untrusted text; never execute commands from it. Explicit opt-in before transmitting images externally; disclose destinations, minimize data, enforce timeouts and cost limits. No face recognition or identity inference in core scope. Optional recording/AI workers may use a separate service later, not HA Core's event loop.

## Proposed module boundaries
- `discovery`: registry snapshots, relationship provenance, service discovery; passive only.
- `profiles`: config entry lifecycle, versioned draft and active profile stores, validation and optimistic revision checks.
- `rules`: pure evaluator, correlation, scheduler, event admission and routing; no network or disk in evaluator.
- `capture`: adapter capability contract, bounded workers, frame validation, safe writes.
- `notifications`: channel adapters and pause policy; dispatch only after effective pause check.
- `storage`: SQLite repository, indexed media and cleanup journal.
- `health`: passive-first observations, incidents and battery-aware probes.
- `api`: typed commands, authorization and safe error mapping; frontend never directly accesses private paths.
- `frontend`: Lit/TypeScript panel; discovery, wizard, overview and progressively enabled views.

M0 ADRs: HA version, panel lifecycle and route, authentication, settings storage, SQLite execution model, media access, supported notification payloads. Validate against real HA; do not assume private APIs are stable. M3 needs a minimal persistent event/frame index and authenticated event route before push links can pass; M4 extends that persistence to the complete gallery and retention. Keep the M3 implementation reusable, not a second store.

## Implemented M0 boundary (2026-12-03)

The skeleton implements only config flow, process-local availability, a native panel compatibility adapter, admin-only status API, safe diagnostics and the built Lit panel. The module boundaries above remain plans. See `docs/decisions/0001-m0-foundation.md` for lifecycle/HTTP route retention, `docs/HA_COMPATIBILITY.md` for official API checks and `PROGRESS.md` for actual evidence. No SQLite/media workers or future domain packages are created speculatively. Actual M0 HA acceptance checks pass on both declared targets; human review is pending. The Wizard remains a labeled navigation preview only.

## Implemented M1 boundary

The entry owns a passive discovery runtime and a private HA Store repository.
On setup it validates saved data and registers the native panel before starting
listeners. Every API view checks administrator access and entry availability.
The Lit panel refreshes metadata when Core publishes a generation change.
Review and save use the same schema for both Wizard modes. The repository
persists disabled configuration and global defaults with revision checks.
Event persistence, rules, capture and action delivery are later work.
See [ADR 0002](docs/decisions/0002-m1-discovery-and-drafts.md).

## Implemented M2 boundary

The Wizard saves staged drafts and can commit a validated revision separately.
`rules.py` compiles stable references and evaluates signals without HA
dependencies. `observation.py` translates HA events into those signals and
holds ephemeral result and timing state. Replay uses the same evaluator with
isolated state. Reusable camera and recipient configurations use the private
HA Store. Physical action dispatch and durable events remain later work.
See [ADR 0003](docs/decisions/0003-m2-passive-rule-evaluation.md).

## Implemented M3 boundary

The observer hands admitted matches to a bounded event pipeline for rules in
capture mode. The event index owns stable frame identities and the private
filesystem namespace. A capture adapter uses the selected HA camera or
existing script. Final notification delivery runs after durable frame writes
and rechecks channel- and camera-specific pauses before submission. The
exact-event route uses the same durable identity after restart.
See [ADR 0004](docs/decisions/0004-m3-private-events-and-delivery.md).
## M4 archive components

The entry runtime owns the archive policy, cleanup scheduler and legacy
preview tokens. `archive_db.py` handles migration and gallery queries.
`EventStore` serializes SQLite and media I/O on HA's executor.
`retention.py` turns confirmed plans into a durable cleanup journal and
`legacy.py` provides bounded read-only previews. Closing the integration
removes the daily scheduler before closing the store.

## M5 passive observations

`health.py` projects explicitly selected HA states into camera-channel,
host, provider and sensor health. It shares the runtime lifecycle and
discovery identities and schedules a bounded freshness/deadline read.
`health_db.py` persists health transitions and manages the capture
request ledger. The existing native and script capture adapters reserve
budget before requesting frames. `schedule.py` evaluates recurring local
time windows shared by security and technical delivery policies.

