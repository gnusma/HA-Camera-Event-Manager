# ADR 0004 — Private event frames, scoped delivery and restart recovery

Status: implemented for M3. Android device acceptance remains open.

An M2 rule remains in its saved passive evaluation mode after upgrade.
Capture and notification delivery use a separate confirmed rule mode.
Each admission snapshots the matching rule revision, trigger, mapped
camera and time. A revision or mode change stops later work for that job.
Wizard tests use separate labeled events and require an explicit action.

Keep the small M3 SQLite index in the HA config directory under
`.storage/ha_cem_events`. Store owned JPEGs under its private
`camera_events/ha_cem` subdirectory. The default differs from the proposed
`/media/camera_events/ha_cem` path to retain administrator-only reads without
exposing files through HA's general media browser. The index never shares
the HA Recorder database. Executor jobs handle file and SQLite work.
Stage bounded, decoded JPEG input and publish it under a generated UUID.
Event and frame IDs are bound by the index. The exact event and frame API
checks the administrator on every request.

Use the native camera image API and one explicitly configured existing
script. The script receives a controlled output filename and an optional
camera entity field, with any vendor URL or credential kept in the script
configuration. Capture schedules use monotonic time. The default mains
offsets are +1, +3 and +6 seconds. Unknown power skips capture. Battery and
solar have no idle requests and default to no wake. An explicit opt-in allows
one event-time still image, with no retries or stream fallback. Missing
images yield an event and text status. No Imou or Reolink model-specific
claims follow from these adapters.

CAM16 Classic uses the event identity for the detail view, protected preview
and default tag. Snapshot and body open the exact event, Archive opens the
profile's event list, and Live View uses the explicit camera entity.
Rich Android data goes to a selected Mobile App action with a user-confirmed
Android mapping. SMTP uses the selected HA SMTP entity with verified TLS.
Use one-use, short-lived internal Media Source handles for attachments.
Those handles return a path to HA SMTP without generating a browser URL.
HA-CEM deliberately ignores generic notify attachment claims or legacy mail
actions that cannot validate TLS. Attempts record submission, suppression
or failure without claiming receipt.

Store pause scope, channel, UTC deadline, author and revision in SQLite.
Deadline checks are authoritative during dispatch. A distinct capture pause
can block capture without powering off anything. Overlapping pauses are
independent. Filter each channel and camera's trigger sources before
selecting preview or attachment bytes. Check again immediately before
service submission. An indefinite disable survives timer expiry.
Unloading cancels pending capture jobs and closes the store. Restart marks
incomplete capture and ambiguous submissions for review. It does not retry
them automatically or replay suppressed notifications.

SQLite caps the temporary M3 archive at 10,000 events and 5 GiB of indexed
frames. Automated retention, orphan reconciliation and managed import remain
M4 work. The two real Core environments exercise the documented contracts.
[Camera API](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/camera/__init__.py),
[SMTP action](https://www.home-assistant.io/integrations/smtp/),
[Companion attachments](https://companion.home-assistant.io/docs/notifications/notification-attachments/)
and [Companion URI actions](https://companion.home-assistant.io/docs/notifications/actionable-notifications/).
