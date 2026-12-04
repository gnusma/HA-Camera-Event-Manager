# M4 — Archive, persistence and retention

Status: Disposable checks passed. Owner review pending.

## Prerequisites
The owner approved advancing development after review of the disposable M3
report. The Android LAN/Cloudflare release check remains open.

## Work order
Extend event index into complete SQLite gallery, filtered/paginated timeline, safe media, legacy read-only import, quotas, protected events, 30-day retention preview and cleanup.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
Tests for safe path, new/old/protected/unrelated files, symlinks, crash/DB failure, disk full and restart; no deletion of unmanaged files.

See the completed disposable results and storage layout decision in
[PROGRESS.md](../PROGRESS.md).

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
