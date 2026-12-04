# ADR 0005 — Private gallery and recoverable retention

Status accepted for disposable M4 development. Production acceptance is open.

## Context

M3 links and SMTP attachments rely on immutable event and frame identifiers.
The archive must keep those identifiers through upgrade and must never treat
legacy files as managed cleanup candidates. A single transaction cannot
commit both filesystem deletion and a SQLite update.

## Decision

- Migrate SQLite from schema 1 to 2 in a transaction. Extract historical
  site, detection and camera associations from event payloads. Leave event
  and frame IDs, JPEG filenames and pause rows intact.
- Keep the M3 private managed root under
  `.storage/ha_cem_events/camera_events/ha_cem`. One directory per event
  keeps grouped camera frames and old links stable. The Wizard uses this
  root and verifies a temporary write/read on explicit request. An
  additional managed mount requires separate authorization design and review.
- Page newest first by timestamp and event ID. The first page carries up to
  25 events and three frame references per event. Fetch small JPEGs on
  intersection using Home Assistant authentication. Keep the full exact JPEG
  on its existing route.
- Persist reviewed, favorite, protection, tags, notes and retention override
  with optimistic revision checks. Protect removes an event from eligible
  cleanup regardless of other policy. The event override otherwise wins,
  followed by camera policy, the capture-time profile setting, or the global
  fallback. A grouped event uses the longest resolved camera period. Zero
  inherits at the event and profile levels. Existing profile day counts
  keep their meaning.
- Apply global and per-profile indexed byte quotas and a filesystem free-space
  reserve before saving a frame. Report limits while preserving saved frames.
  Quota pressure cannot authorize early eviction.
- Preview is read-only and returns at most 100 candidates with a
  five-minute, single-use, administrator-bound token. Confirmation commits an
  itemized journal before file changes. The worker rechecks revision, policy,
  protection and delivery state. It opens directories by descriptor and
  refuses links, non-regular files and mismatched sizes. It unlinks only
  indexed UUID JPEGs and leaves even empty directories in place. Durably
  sync the directory before committing the event and frame removal.
- Retry confirmed pending work after reload or process restart. An already
  missing indexed JPEG can be completed in the journal. Keep unsafe and
  skipped results in the audit. Cleanup at 03:30 Home Assistant local time
  has a daily batch guard and requires explicit opt-in.
- Show read-only CAM16 previews under the configured HA local media root or
  its fixed `camera_events` child. Bound enumeration and image size.
  If a preview file's identity changes, require another scan. Never copy,
  move, import into the managed index or delete legacy originals.

## Compatibility and operational limits

The archive folder stays outside `/media` to preserve the admin-only
authorization established in M3. The specification's proposed default
`/media/camera_events/ha_cem` layout and external managed mounts are open
for review. Legacy preview uses the existing HA media root mapping without
changing it. The fixture uses an in-memory mapping to generated samples.
The directory protections assume administrators restrict direct write access
to the private config directory. Non-indexed files never enter cleanup.
Backup the database and JPEGs together while the disposable instance is
stopped. Restoring M3 also requires restoring its pre-migration database.
