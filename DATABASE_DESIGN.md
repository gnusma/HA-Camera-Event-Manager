# Storage, event model and data integrity

Derived from `PROJECT_SPECIFICATION.md` (source sections 7, 10). The full specification governs scope; implementation details below are proposed unless explicitly required.

## 7. Event gallery, storage and retention

Final sidebar navigation: Overview, Events, Cameras, Sensors, Devices/Recipients, Rules, Profiles, Locations, Health, Storage, Diagnostics, Settings. The initial functional sidebar views are required in v0.1, as specified in section 3; expand navigation incrementally with each milestone. Provide responsive desktop and mobile layouts, HA theme support, accessibility and pagination. Events view: newest-first timeline and date/camera/location/type filters, three images per incident, enlarged image, exact event link, live-view button, partial/failed indicators, reviewed/unreviewed, favorites, tags, notes, manual protect/unprotect and ZIP export (later). Store actual event metadata and provide per-camera/overall counters. Use authenticated image requests, lazy loading, capped page sizes and thumbnails; no embedded permanent tokens.

Default retention: 30 days, daily at 03:30 HA local time; configurable global/per-camera/per-event rules. Add preview/dry-run, protected events, storage quota and low-disk warning. Only delete files explicitly owned and indexed by HA-CEM under its managed root; validate canonical paths and reject traversal/symlinks. Never delete unrelated /media files. Use a consistent DB/files cleanup workflow with recovery for interrupted operations, audit count/bytes/errors, and retry. Import legacy files matching \<prefix\>_YYYYMMDD_HHMMSS_0\[123\].jpg in a read-only preview; group by camera prefix and timestamp, mark unknown detection type, handle missing frames and duplicate imports. Default import must not move or delete legacy originals. Destructive migration requires separate explicit confirmation and backup. Existing latest-snapshot camera may point at old files; do not break it.

## 10. Data model and API

Suggested tables: camera_profiles(id, registry_id, capture_config_ref, live_entity, location_id, enabled); rule_profiles(id, version, name, definition, enabled); events(id, created_at_utc, rule_id, type, priority, status, reviewed, protected, label_snapshot); event_triggers(event_id, entity_id, state_from, state_to, timestamp); event_frames(id, event_id, camera_id, sequence, captured_at, relative_path, thumbnail_path, bytes, status, error_code); notification_attempts(id, event_id, recipient_ref, tag, status, attempted_at, acknowledged_at); health_incidents(id, target_ref, check_type, started_at, ended_at, status); audit_entries(id, timestamp, actor_ref, action, result); schema_version. Use foreign keys, appropriate indexes on timestamp/camera/status and migrations. Keep secrets outside event metadata. Store only necessary state attributes. SQLite WAL where supported, bounded transactions and tested backup/checkpoint/recovery. Configuration export redacts secrets by default.

Design namespaced WebSocket commands for discovery/list, camera/rule/profile CRUD, events/list/get, frame access, test operations, health/status and retention/preview. Validate each payload with typed schema; return structured error codes; apply pagination, per-request permission checks and no unrestricted file paths. API endpoints must authorize access to underlying entities and event media. Admin-only configuration, cleanup, export and sensitive diagnostics initially; if HA permission primitives cannot safely enforce fine-grained viewing, keep panel/events admin-only and document that limitation. Do not claim custom RBAC is implemented until tested. No anonymous media endpoint; signed URLs, if needed, must be short-lived and scoped. Protect against XSS, CSRF where relevant, SSRF, DNS rebinding, credential leakage and path traversal. Restrict HTTP capture endpoints to explicit admin-configured destinations, disallow unsafe redirects and unexpected hosts; support authorized LAN/private camera addresses without opening access to arbitrary internal services.

## Proposed persistence additions
The specification table list is a starting point, not a fixed schema. Include `monitoring_profiles`, `wizard_drafts` with optimistic revisions, `storage_policies`, `notification_profiles`, `pause_records` (scope, channels, UTC expiry, actor, status), `capture_jobs` and `cleanup_journal` as needed. Maintain stable identifiers and foreign keys; immutable labels on historical events. Keep settings/credentials in appropriate HA-managed stores, not event metadata; reference secret configuration by ID. Serialize migrations, use explicit DB transactions, test crash reconciliation and atomic file writes. Store paths relative to approved roots. M3 requires minimal durable event identity and exact-event reads; M4 completes archive/retention. Never delete existing legacy files without separate explicit migration approval.

## Implemented M3 index

SQLite user version 1 stores events, frames, submission attempts and pauses.
The store lives under the private HA config directory. Paths are generated
from the event and frame UUIDs and the index enforces frame ownership.
Completed and partial events remain readable after restart. An interrupted
capture or ambiguous submission gets a separate state. The M3 event list
supports profile filtering and bounded pages. Retention and orphan cleanup
were deferred from M3. See [ADR 0004](docs/decisions/0004-m3-private-events-and-delivery.md).

## M4 index and cleanup journal

Schema 2 backfills site, detection and event camera associations without
rewriting frame paths. Event annotations use an independent revision and
the camera association table cascades on event removal. The gallery queries
indexed columns using parameter bindings and a timestamp/ID cursor.

`archive_policy` holds a revisioned configuration. `cleanup_runs` and
`cleanup_items` record the requested candidates and outcomes. Commit pending
items before unlink, sync the directory, then commit the event removal and
journal result together. Startup resumes committed pending work. Orphans
without index entries require separate review. See
[ADR 0005](docs/decisions/0005-m4-private-gallery-and-retention.md).

## M5 health and request accounting

Schema 3 adds `health_track`, `health_incident`, `health_battery` and
`capture_budget` in the same private SQLite store. Track keys combine a
committed profile, signal kind and stable HA reference. One pending or open
outage persists across reload and an incident row records its recovery.
Transitions and alert eligibility commit together. Battery history keeps
96 samples per tracked channel. Capture minute buckets age out when later
requests are admitted. Event, frame and pause identities continue through
the migration. The old schema remains in the pre-upgrade backup.
