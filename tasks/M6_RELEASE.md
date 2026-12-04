# M6 — Hardening and release

Status: 0.9.2 PUBLISHED. Site acceptance toward 1.0 is open.

## Prerequisites
M5 disposable evidence reviewed. The owner approved the next phase.
The Marketplace reports the published release as available. An isolated
test installation with approved test devices is required for the remaining
Android LAN/Cloudflare, vendor hardware and archive layout checks.

## Work order
Security review, backup/restore, performance benchmark, manual install/upgrade/rollback, docs, CI and optional HACS validation; license approval before publishing.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
All applicable gates evidenced, blockers stated, no fabricated support, explicit approval before publication or deployment.

Use the [site acceptance procedure](../docs/M6_ACCEPTANCE.md#manual-site-acceptance)
to record the real-installation results. A published pilot release and synthetic
Core tests provide separate evidence. The 1.0 gate also requires the applicable
site checks and owner review.

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
