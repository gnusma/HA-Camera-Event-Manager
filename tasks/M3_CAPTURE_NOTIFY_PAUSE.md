# M3 — Capture, push, email and pause

Status: IMPLEMENTED. Disposable Core and TLS attachment checks passed. Android LAN/Cloudflare acceptance remains pending.

## Prerequisites
M2 accepted.

## Work order
Native and existing-script capture, validated atomic media, power-aware adapter contracts, minimal persistent event/frame index and authenticated exact-event route. CAM16 Classic push and email attachments; durable pause records, scopes, channels, restart reconciliation and UI.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
Actual Android LAN/Cloudflare navigation and SMTP attachments; two successive event links; pause expiry/restart/overlap/partial groups; no idle battery wake initiated by HA-CEM. Imou/Reolink real compatibility marked unverified if unavailable. No production migration without approval.

Both Core targets passed protected exact-event navigation in Chromium, TLS
SMTP attachment comparison, capture modes and pause expiry after restart.
The Companion device tests require a disposable Android target and test
tunnel. See [M3 verification](../docs/M3_ACCEPTANCE.md).

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
