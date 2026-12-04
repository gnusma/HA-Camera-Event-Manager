# Authenticated API contract

## Implemented configuration API

Every route below uses HA bearer authentication and requires an administrator on
the server. Successful responses use `schema_version: 1`. After unload they
return HTTP 503 with `code: not_loaded`. The process retains the routes and the
exact bundled JavaScript asset at `/ha_cem_static/ha-cem-panel.js`.

| Method and path under `/api/ha_cem` | Contract |
| --- | --- |
| GET `/status` | Version, current milestone, discovery generation and available capabilities. Rule mode determines whether capture and notifications are enabled for a profile. |
| GET `/discovery` | Page size 1–200 via `limit`. The first page carries registry and destination metadata. Pass `snapshot_id` and `next_offset` as `offset` for subsequent pages. Restart pagination after HTTP 409. |
| GET `/drafts` | Disabled draft and template summaries with defaults for a new profile. |
| POST `/drafts` | Accepts `profile`, `step`, `is_template`, and `revision`. Use revision 0 for creation. Include `id` and current revision for updates. Returns the saved draft and reference validation. |
| GET `/drafts/{id}` | Saved draft and current reference validation. |
| DELETE `/drafts/{id}` | Delete only the named disabled draft or template with a JSON body containing its current `revision`. |
| POST `/validate` | Accepts `profile` and optional draft `id`. Returns reference and rule validation. `activation_allowed` means the draft is eligible for a passive evaluation commit. |
| GET, POST `/settings` | Read current global defaults. POST accepts `revision` and `values`. |
| POST `/simulate` | Accepts `profile`, up to 64 ordered `signals`, optional ISO 8601 `start` with offset, `until` seconds, and optional condition overrides by stable entity ID. Signal `trigger` is a one-based index. Each signal accepts `at`, `before`, `after` and optional scalar attribute maps. Returns findings, conditions, camera IDs and planned effects. |
| GET, POST `/rules` | GET lists committed revisions and recent in-memory matches. POST accepts the current `revision`, `operation`, `confirmed`, and as applicable `draft_revision` and `mode`. M3 adds `operate` for explicitly enabled capture and delivery. |
| GET, POST, DELETE `/library` | List reusable configurations. POST accepts optional `id`, `revision`, `name`, `kind` (camera, recipient), and typed `value`. DELETE requires `id` and current `revision` in the JSON body. |
| GET `/events` | Pages of 25. Filter by `rule_id`, `camera`, `site`, `detection`, `status`, `reviewed`, `favorite`, `protected`, inclusive `from` and exclusive `before` HA local dates. Join the returned `next_cursor` tuple with a pipe for the next page. Older clients may use `offset`. |
| GET `/event_choices` | Bounded site, detection and camera options with per-camera and overall counts. |
| GET, POST `/events/{id}` | GET returns exact capture metadata, frames, attempt outcomes and annotations. POST accepts the current `revision` and optional review, favorite, protection, tags, notes and retention settings. Zero retention removes the override. |
| GET `/events/{id}/frames/{frame_id}` | Authorized JPEG bound to the exact event. Add `thumb=1` for the bounded thumbnail and `format=json` for the native panel's authenticated payload. |
| POST `/camera_preview` | Accepts a current camera reference as `camera` and explicit `confirmed_local_mains: true`. Returns one bounded native still as base64 `jpeg` with private no-store headers. The call observes the capture budget and applicable pause, and creates no event. |
| GET, POST `/archive` | Status, indexed bytes, filesystem space, policy and recent cleanup runs. POST accepts `revision` and typed `values`. Enabling daily cleanup requires `confirmed: true`. |
| POST `/archive/verify` | Requires `root: managed_default`; verifies temporary read/write and returns current space and limits. |
| POST `/retention` | `operation: preview` returns the eligible batch and short-lived token; `execute` requires that token and `confirmed: true`. Confirmed `retry` processes the previously journaled work. |
| GET `/legacy`, `/legacy/{token}/{frame}` | Supply `root=local` or `root=camera_events` for a read-only scan. The frame route requires the administrator's temporary scan token. |
| POST `/event_test` | Requires `kind` (snapshot, push, email), `profile` and explicit `confirmed`. A notification test requires a selected `target` and can use a completed `event_id` from Test Snapshot. |
| GET, POST `/pauses` | GET returns active records, options and server UTC. POST accepts a confirmed pause, disable, extend or resume with scope, channel, minutes and current revision as applicable. |
| GET, POST `/health` | GET accepts an optional `site` filter and returns passive observations, incident history, budget counters and approved test choices. POST accepts `rule_id`, configured `recipient` and `confirmed: true` for one labeled technical notification test. |

JSON writes are limited to 64 KiB with a 10-second read timeout. The server
rejects unknown schema fields and active profiles. Revision conflicts return
409 and preserve saved data. `ha_cem_updated` carries a generation counter on
the HA event bus. Rule commit and replay return 422 if the profile fails
validation. Frame responses are private and marked no-store. Pause service
actions also authenticate the HA administrator context.

Derived from `PROJECT_SPECIFICATION.md` (source sections 10). The full specification governs scope; implementation details below are proposed unless explicitly required.

## 10. Data model and API

Suggested tables: camera_profiles(id, registry_id, capture_config_ref, live_entity, location_id, enabled); rule_profiles(id, version, name, definition, enabled); events(id, created_at_utc, rule_id, type, priority, status, reviewed, protected, label_snapshot); event_triggers(event_id, entity_id, state_from, state_to, timestamp); event_frames(id, event_id, camera_id, sequence, captured_at, relative_path, thumbnail_path, bytes, status, error_code); notification_attempts(id, event_id, recipient_ref, tag, status, attempted_at, acknowledged_at); health_incidents(id, target_ref, check_type, started_at, ended_at, status); audit_entries(id, timestamp, actor_ref, action, result); schema_version. Use foreign keys, appropriate indexes on timestamp/camera/status and migrations. Keep secrets outside event metadata. Store only necessary state attributes. SQLite WAL where supported, bounded transactions and tested backup/checkpoint/recovery. Configuration export redacts secrets by default.

Design namespaced WebSocket commands for discovery/list, camera/rule/profile CRUD, events/list/get, frame access, test operations, health/status and retention/preview. Validate each payload with typed schema; return structured error codes; apply pagination, per-request permission checks and no unrestricted file paths. API endpoints must authorize access to underlying entities and event media. Admin-only configuration, cleanup, export and sensitive diagnostics initially; if HA permission primitives cannot safely enforce fine-grained viewing, keep panel/events admin-only and document that limitation. Do not claim custom RBAC is implemented until tested. No anonymous media endpoint; signed URLs, if needed, must be short-lived and scoped. Protect against XSS, CSRF where relevant, SSRF, DNS rebinding, credential leakage and path traversal. Restrict HTTP capture endpoints to explicit admin-configured destinations, disallow unsafe redirects and unexpected hosts; support authorized LAN/private camera addresses without opening access to arbitrary internal services.

## Proposed command families (names provisional until M0)
`ha_cem/discovery/list`, `ha_cem/profiles/list|get|save|validate|activate`, `ha_cem/drafts/list|get|save|delete`, `ha_cem/test/snapshot|notification|email|storage|simulate`, `ha_cem/events/list|get`, `ha_cem/health/status`, `ha_cem/pauses/list|create|extend|resume`, `ha_cem/retention/preview|execute`. Version payloads; use typed validation, bounded pagination, stable IDs, optimistic revision, structured safe errors. Reject unauthorized requests server-side. Never accept arbitrary filesystem paths or arbitrary services. Media requires authenticated authorized access; the browser is not an authorization boundary. Test APIs by phase and gate unsupported commands. These names are proposed, not existing HA services.
