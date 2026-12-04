# M1 — v0.1 discovery and Wizard

Status: TECHNICAL PASS on both disposable Core targets. Owner review pending.

## Prerequisites
M0 accepted by owner.

## Work order
Implement live registry/service discovery including ALL same-device entities, separately labeled related devices, external sensors and usable phone targets. Functional native sidebar overview and wizard; single/group selection, draft persistence, review and capability-gated future steps. Include email, pause and battery/solar fields.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
Real HA GUI discovery, saved/reopened disabled drafts, mobile layout, auth, reload/restart/unload. No active rules or automatic side effects. Stop before M2.

The actual browser and process restart checks passed on Core 2026.10.4 and
2026.12.0. Chromium narrow layout passed at 390 px. Android Companion, LAN and
Cloudflare remain NOT RUN. See [M1 verification](../docs/M1_ACCEPTANCE.md)
and [PROGRESS.md](../PROGRESS.md).

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
