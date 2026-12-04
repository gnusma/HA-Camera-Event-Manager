# Security and privacy design

## Standalone HAOS App ingress

The App listens on its internal Supervisor network, with no mapped host port.
Browser traffic must originate from the Supervisor ingress peer. The App
accepts only a valid Supervisor user ID with the `system-admin` group.
Supervisor strips caller-supplied identity headers before inserting trusted
values. Browser writes require a custom request header and JSON. Archived media
uses the same admin check and no-store response policy as configuration.

The App uses Supervisor's server-side credential to reach Core. It exposes
neither the credential nor a browser-controlled service proxy. Capture and
notifications dispatch only through the existing validated profiles and target
checks. A selected script writes into a private, random temporary directory
under `/share/ha_cem_capture`. App capture reads refuse symlinks, non-regular
files and oversized responses. The App has read-only access to the default
legacy media root. Its managed archive remains in the App's private data mount.

Optional SMTP uses certificate-verified TLS, configured sender and recipient,
and the existing size-bounded frame selection. Archived JPEGs go into MIME
messages without a public URL. App Ingress links require the Home Assistant
session, so standalone mobile push omits background inline images.

[Supervisor Ingress](https://contributors.home-assistant.io/apps/guides/ingress/),
[identity header handling in Supervisor 2026.12.0](https://github.com/home-assistant/supervisor/blob/2026.12.0/supervisor/api/ingress.py),
[Core proxy access](https://contributors.home-assistant.io/apps/guides/communication/#home-assistant-core).

## Camera identification preview

The native integration's admin-only preview accepts a current camera entity reference and explicit
local-mains confirmation. It checks saved camera power and connection
policies, rejects stream-backed stills, honors global and camera capture
pauses, and shares the camera locks and request budgets with event capture.
The response contains one bounded JPEG thumbnail with private no-store
headers. The operation creates no event or notification and retains the
thumbnail only in the current browser view.

## M6 release and backup boundary

The manual-install ZIP uses a fixed package root and an allowlist for assets.
Build checks keep the runtime version, HA manifest, frontend and release tag
aligned. The optional Linux backup uses the Core instance lock, copies only
the HA-CEM Store, SQLite snapshot and indexed JPEGs, and validates SHA-256
before staging a restore. Backups contain sensitive data. Store them in
private protected storage with access equivalent to the Home Assistant config.

## M5 health boundary

Health reads only explicitly linked HA states. The administrator API
returns the relevant observations and safe labels. A health test needs
explicit confirmation and a configured destination in a committed
profile. The notifier reuses the approved service resolution used by
security events. Automatic alerts require separate opt-in and an
operating rule. The SQLite request ledger contains stable camera
references and time-bucket counts. It carries no credentials or provider
response bodies. See [ADR 0006](docs/decisions/0006-m5-passive-health.md).

## M4 archive boundary

Gallery, archive writes, thumbnails and legacy previews require HA
administrator authorization on each request. Responses carrying media and
archive data use no-store caching. Cleanup requires a short-lived,
administrator-bound preview plus explicit confirmation, or explicit opt-in
to the daily policy. The journal tracks previously confirmed work and
revalidates eligibility at the point of removal. The worker refuses linked
files and directories, paths outside the managed archive, unindexed names
and unexpected file types or sizes. Legacy previews retain only temporary
frame references and preserve originals. See
[ADR 0005](docs/decisions/0005-m4-private-gallery-and-retention.md).

## M3 capture and delivery boundary

Allow only current configured camera entities, existing script references,
registered Mobile App actions and compatible notify entities. The script
adapter controls output paths and never accepts a vendor URL. Event and JPEG
UUIDs are checked in the private SQLite index. The only frontend frame
endpoint requires administrator authorization. SMTP rejects insecure transport
settings and uses expiring one-use internal attachment handles. The event
body avoids Companion command keywords. Pause records apply immediately
before dispatch, and restarts never replay an ambiguous submission.
See [ADR 0004](docs/decisions/0004-m3-private-events-and-delivery.md).

## M2 evaluation boundary

Rule commits and mode changes require administrator authentication, an explicit
confirmation flag, current revisions and server-side validation. The observer
uses the selected entity transitions or exact HA event names. It ignores bus
payloads, and recent matches remain visible through the admin-only API.
Synthetic replay accepts bounded scalar inputs and uses isolated evaluator
state. The evaluator and observer have no service dispatch or media writer.
See [ADR 0003](docs/decisions/0003-m2-passive-rule-evaluation.md).

## M1 implemented security boundary

Each discovery, draft, validation and settings request requires HA
authentication and server-side administrator access. The discovery event carries
only a generation counter. Config-entry data and options, serial numbers from
device identifiers, connection details and known secret fields are excluded.
State and attributes are bounded and redacted. Device names, entity IDs and
descriptive metadata are administrator-visible. Third-party entity attributes
may contain installer-defined text, so treat discovery output as private.

Draft and settings writes validate typed, bounded JSON and require the current
revision. HA Store persists disabled configuration in a private file.
Diagnostics report counts and status only. The API accepts no file paths,
credential fields or arbitrary executable actions. References to scripts and
notify destinations remain configuration.
See [ADR 0002](docs/decisions/0002-m1-discovery-and-drafts.md).

## M0 implemented security boundary (historical)

The native sidebar metadata requires administrator access. The read-only status endpoint independently requires HA authentication and `@require_admin`; frontend visibility is not the security boundary. Its response contains only version, milestone and an unavailable-monitoring flag. The only public integration resource is one exact non-sensitive bundled JavaScript file. No media, filesystem input, device/service dispatch, credentials, background scanning or notifications exist in M0. Config flow stores no input values. Diagnostics use a fixed safe field allowlist, including when setup failed. The disposable container binds only loopback, mounts no production paths or hardware and uses an internal network. Source checks, fixture tests and actual Core 2026.10.4/2026.12.0 browser authorization/lifecycle/restart checks have passed. The tested WSL Core instances bind loopback; the container recipe remains untested. Throwaway synthetic account secrets remain only in ignored local test files. Production credentials and configuration were not used. See `docs/decisions/0001-m0-foundation.md` and `docs/M0_ACCEPTANCE.md`.

Derived from `PROJECT_SPECIFICATION.md` (source sections 10, 13). The full specification governs scope; implementation details below are proposed unless explicitly required.

## 10. Data model and API

Suggested tables: camera_profiles(id, registry_id, capture_config_ref, live_entity, location_id, enabled); rule_profiles(id, version, name, definition, enabled); events(id, created_at_utc, rule_id, type, priority, status, reviewed, protected, label_snapshot); event_triggers(event_id, entity_id, state_from, state_to, timestamp); event_frames(id, event_id, camera_id, sequence, captured_at, relative_path, thumbnail_path, bytes, status, error_code); notification_attempts(id, event_id, recipient_ref, tag, status, attempted_at, acknowledged_at); health_incidents(id, target_ref, check_type, started_at, ended_at, status); audit_entries(id, timestamp, actor_ref, action, result); schema_version. Use foreign keys, appropriate indexes on timestamp/camera/status and migrations. Keep secrets outside event metadata. Store only necessary state attributes. SQLite WAL where supported, bounded transactions and tested backup/checkpoint/recovery. Configuration export redacts secrets by default.

Design namespaced WebSocket commands for discovery/list, camera/rule/profile CRUD, events/list/get, frame access, test operations, health/status and retention/preview. Validate each payload with typed schema; return structured error codes; apply pagination, per-request permission checks and no unrestricted file paths. API endpoints must authorize access to underlying entities and event media. Admin-only configuration, cleanup, export and sensitive diagnostics initially; if HA permission primitives cannot safely enforce fine-grained viewing, keep panel/events admin-only and document that limitation. Do not claim custom RBAC is implemented until tested. No anonymous media endpoint; signed URLs, if needed, must be short-lived and scoped. Protect against XSS, CSRF where relevant, SSRF, DNS rebinding, credential leakage and path traversal. Restrict HTTP capture endpoints to explicit admin-configured destinations, disallow unsafe redirects and unexpected hosts; support authorized LAN/private camera addresses without opening access to arbitrary internal services.

## 13. Testing, performance and release requirements

Use pytest and appropriate Home Assistant integration test fixtures, async unit tests and frontend component tests. CI: Python lint/format (Ruff), typed checks where practical, TypeScript lint/build/test, dependency/security review, manifest/translation checks and HA integration tests. Mock external cameras and push services; do not require live devices in CI. Add manual HA OS/Companion/Cloudflare checklist. Test permissions (unauthorized media/config/export, callback abuse), malformed inputs, malicious filenames/URLs, restart/unload, network timeouts, disk full, DB errors, daylight-saving times, duplicate deliveries, recipient failures and migration rollback. Verify no real secrets or installation-specific URLs in git history or diagnostics.

Proposed engineering targets for benchmark, not guarantees: 20 configured cameras, 10 concurrent triggers, 10,000 indexed events, 3 frames/event and bounded in-flight capture workers; avoid full archive scans on each page. First page should render promptly with pagination; measure capture-to-notification latency from the first valid frame, HA event-loop responsiveness, memory and disk usage on a declared test machine. Document observed results rather than inventing performance numbers.

Deliver reproducible build commands, versioned release artifacts, installation/upgrade/rollback steps, screenshots, user manual, troubleshooting, supported HA versions and known limitations. Include a license decision (propose MIT, confirm before publishing), changelog, security reporting guidance and HACS metadata only when validated. Do not publish, push, deploy or modify production HA without explicit user instruction.

## Threat checklist
- Authentication/authorization: initially admin-only if granular HA authorization cannot be verified; test denial across every route/action.
- SSRF: allow explicit authorized camera endpoints, verify host/redirect policy, timeouts and size limits; do not permit generic internal URL fetch.
- Media: managed roots, reject traversal/symlinks, no public `/www` images, no signed URLs or credentials in logs, short-lived scoped links if necessary.
- Notification callbacks: verify event, recipient binding and permissions where supported; no destructive actions from untrusted callback.
- Email: explicit recipients, TLS, prevent header injection, escaped HTML, limits, acknowledge copies leave HA control.
- Runtime: no automatic production changes; draft-first, explicit activation, retention preview, protect old automation, no secret data in Git.
- Battery: passive-first, no automatic wake/stream preload, no hidden quota spending.
- AI: off by default, explicit consent for external image transfer, untrusted output, never delays or suppresses primary alert.
