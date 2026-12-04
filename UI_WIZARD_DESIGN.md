# Sidebar and monitoring profile wizard

Derived from `PROJECT_SPECIFICATION.md` (source sections 4). The full specification governs scope; implementation details below are proposed unless explicitly required.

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

## UI acceptance sketch
Native sidebar: Camera Event Manager (mdi:cctv). Proposed route `/ha-cem` pending M0 verification. M1 views must be real and connected to discovery APIs. Wizard has General → Cameras → Related Entities → Triggers → Conditions → Capture → Storage → Notifications → Health Monitoring → Additional Actions → Test & Validation → Review & Activate. Quick Setup and Advanced Setup share one schema. Later features appear as unavailable until implemented. Drafts remain disabled. Related sensor suggestions and explicit mappings must be editable; never auto-enable a discovered device.

Add Email and Pause Timer fields in Notifications; add Power Source and Connection Mode in Cameras/Capture. At activation validate capabilities, report unsupported features and show a diff. The active profile is not mutated while editing a draft.

## Implemented in M1

The panel adds Overview, Cameras, Related Entities, Sensors, Notification
Recipients, Settings, Drafts, Groups, Templates and Pause Timers. Create a
profile from Overview, a camera or a group. Quick Setup groups optional
condition and capture settings behind expandable sections. Advanced Setup
shows those fields directly. Both persist the same 12-step schema. Preset names
classify drafts for later use. The camera picker identifies device, area and
availability, and the same-device picker groups entries by device and domain.

The Wizard can save incomplete drafts and reopen them for editing and reference
validation. Select power and transport per camera, separate capture and live
entities, notification and email references, and a pause duration, channel and
scope. Test and activation controls remain disabled until their runtime phase.

## Implemented in M2

Step 4 configures typed triggers, exact bus events and camera mapping. Step 5
configures schedules, state predicates, duration policy and cooldowns. Step 11
runs a synthetic timeline and displays condition outcomes and planned effects.
Step 12 commits a saved revision. The Rules view lets an administrator enable
passive evaluation, enter maintenance, disable evaluation, restore a previous
revision as disabled, or delete the committed rule while retaining its draft.
Camera and notification steps can save, edit or reuse named configurations.

## Implemented in M3

Capture and notification steps provide individually confirmed tests. Use
Test Snapshot to create a private test event and optionally attach its JPEGs
to a test notification. The Rules view adds a separate capture and delivery
switch and a quick link to pause that profile. Cameras expose a scoped pause
shortcut. Events open exact authenticated frames, with explicit Live View.
Pause Timers supports timed and indefinite state, channel selection, revision
safe extension and resume.

## Implemented in M4

Step 7 selects the approved private archive and allows a temporary
read/write check. It displays the profile estimate and current disk space.
Retention can inherit the archive policy or use a profile value. The
Storage link opens policy, dry-run, audit and legacy previews without
navigating away from the draft. The Events gallery has filters, pages,
lazy thumbnails and exact event annotation and protection controls.

## Implemented in M5

Step 8 adds security quiet hours and recipient exceptions. Step 9 maps
existing HA availability, host and provider sensors and per-camera power
telemetry. It configures request budgets, technical recipients, recovery,
maintenance and quiet hours. Alerts have a separate opt-in and require an
operating rule. Health shows the resulting states and allows a confirmed
test. The Locations view links saved profiles to their site archive and
health filters.
