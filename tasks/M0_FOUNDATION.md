# M0 — Foundation and native panel proof

Status: TECHNICAL ACCEPTANCE PASS / HUMAN REVIEW PENDING (2026-12-03)

Actual native-sidebar proof passed in disposable Core 2026.10.4 and 2026.12.0
under WSL 2 / Ubuntu 26.04.1 / Python 3.14.4. Seven HA fixture tests pass;
real browser authentication, navigation, themes, keyboard/menu, three reloads,
removal/re-add and process restart checks pass. See `../PROGRESS.md`,
`../docs/M0_EVIDENCE.md`, `../docs/HA_COMPATIBILITY.md` and
`../docs/M0_ACCEPTANCE.md`. Stop for human M0 review; do not advance to M1.

## Prerequisites
No prerequisites beyond specification.

## Work order
Inspect existing repository; choose target HA/Python versions from official source; document panel API, auth, config flow, discovery and media compatibility; create minimal integration and frontend build/test skeleton, CI and ADRs. Register actual sidebar with auth and clean reload/unload.

Read the corresponding milestone and module requirements in `../PROJECT_SPECIFICATION.md`, `../DEVELOPMENT_ROADMAP.md` and `../TEST_PLAN.md`. Scope is limited to this milestone; preserve all previous gates.

## Acceptance
Real disposable HA proof, no duplicate panel, unauthorized denied, build/test commands recorded; report blocked if no HA. Stop before M1.

## Deliverables
Implementation and tests, relevant ADRs/documentation, exact commands and evidence, changed files, limitations and rollback instructions in `../PROGRESS.md`. Mark unexecuted tests NOT RUN or BLOCKED. Stop at gate for human review.
