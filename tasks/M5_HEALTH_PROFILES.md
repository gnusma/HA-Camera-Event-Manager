# M5 — Health, multi-site and power management

Status: Disposable checks passed. Owner review and real-provider acceptance pending.

## Prerequisites
The owner approved proceeding from the M4 disposable review. The M4
managed-root decision and Android LAN/Cloudflare release check remain open.

## Work order
Passive-first health, offline/recovery restart persistence, per-host/channel, battery/solar stale status/trends, quota budgets, schedules/quiet hours and multi-site filtering.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
No repeated outage storms, sleep not offline, bounded probes, no unsupported metrics, mixed-group and real-provider validation.

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
