# ADR 0002 — Passive discovery and disabled draft storage

Status: implemented for M1, pending owner review.

Discovery joins the current Home Assistant state machine with all entity registry
entries. Device membership supplies exact matches. Parent and child devices,
shared config entries, areas and labels supply separately named suggestions.
Every entity domain remains visible. Registry UUIDs are authoritative across
renames. State-only selections use their current entity ID as a fallback.

Use the entity, device, area and label registries, the service registry and the
public event bus. Device iteration and the single config-entry reference avoid
the deprecated mapping and multi-entry APIs on both Core targets. Read config
entry domains only. The catalog redacts known sensitive values and bounds
attributes. A generation-only HA event coalesces updates. Admin HTTP reads
return consistent pages of 1–200 entities from up to two snapshots retained
for at most 120 seconds. An oversized catalog fails explicitly at 16 MiB.

Keep configuration in a private HA Store named `ha_cem.configuration`. The store,
profile and draft have schema version 1. Save through the HA atomic writer under
one async lock. Publish the new in-memory revision only after the write succeeds.
Reject conflicting revisions and invalid stored data. Keep drafts when the
entry is removed so an administrator can reopen them after re-adding it.

Use one schema for Quick and Advanced Setup. Defaults are copied into new
drafts. Per-camera values and explicit profile settings take precedence. Saved
drafts keep their values until edited. Allow incomplete selections in disabled
drafts and report findings when reviewing or reopening. Templates use the same
schema and are copied into separately identified drafts. M1 has no active
profiles or executable action endpoints.

Treat Mobile App registrations and registered notify destinations as separate
facts. A user can record a mapping. Platform, delivery and attachment support
remain unverified. Power, transport, capture, email, pause and health fields
store configuration for later phases. The reference checks do not run rules,
request images or dispatch actions.

Keep the M0 native panel and server authorization. Unload removes listeners,
cancels the refresh timer, drains storage writes, clears snapshot data and
removes the panel. Process routes return `not_loaded` until the entry returns.

Compatibility and verification are tracked in [HA_COMPATIBILITY.md](../HA_COMPATIBILITY.md)
and [PROGRESS.md](../../PROGRESS.md).
