# M2 — Profiles and rule evaluation

Status: TECHNICAL PASS on both disposable Core targets. Owner review pending.

## Prerequisites
M1 accepted.

## Work order
Typed camera/profile/recipient CRUD, trigger-to-camera mapping, state/numeric/event triggers, ANY/ALL, conditions, debounce/correlation/cooldown, dry-run, staged edit and rollback.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
Synthetic and integration tests for renamed/removed entities, mapping, overlap, concurrent events, no duplicate listeners or physical actions in simulation.

The fixture suite and actual native browser flow passed. Both disposable Core
versions resumed evaluation of the same committed rule after restart. See
[M2 verification](../docs/M2_ACCEPTANCE.md) and [PROGRESS.md](../PROGRESS.md).

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
