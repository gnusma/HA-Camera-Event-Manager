# M6 — Hardening and release

Status: LOCAL VERIFICATION PASS. Hold at the release and site acceptance gates.

## Prerequisites
M5 disposable evidence reviewed. The owner approved the next phase.
Android LAN/Cloudflare, vendor hardware and the archive layout decision
remain open for release acceptance.

## Work order
Security review, backup/restore, performance benchmark, manual install/upgrade/rollback, docs, CI and optional HACS validation; license approval before publishing.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
All applicable gates evidenced, blockers stated, no fabricated support, explicit approval before publication or deployment.

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
