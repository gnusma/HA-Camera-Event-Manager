# AGENTS.md — HA Camera Event Manager

## Scope and priorities
Read `PROJECT_SPECIFICATION.md` before changing anything. It is the authoritative approved requirement set, adapted from the current Google Docs specification with synthetic fixture identifiers. Focus on the current milestone in `DEVELOPMENT_ROADMAP.md` and `tasks/`. This is a local-first Home Assistant custom integration, not an NVR. Python backend, TypeScript/Lit frontend, SQLite event metadata; verify actual HA APIs and version compatibility. All source, comments, UI, notifications and documentation in English.

## Non-negotiable gates
- M0: real native Sidebar Panel entry in disposable HA. No dashboard-only or external web substitute. Resolve panel blockers before M1.
- M1/v0.1: functional sidebar and 12-step Monitoring Profile Wizard, live discovery of ALL same-device entities and separately labeled related-device suggestions, external sensors, mobile notification destinations, single/multi-camera selection, persisted disabled drafts. Capability-gate later functions honestly. No activation or auto notifications.
- M3: CAM16 Classic default (Snapshot, Archive, Live View), exact historical event links, email with JPEG attachments, persistent scoped pause timers with restart-safe expiry. Mains default 1/3/6 s; battery/solar event-driven no idle wake-ups. Use native and existing-script adapters; Imou/Reolink support only when verified. Build durable event/frame identity before notification deep links.
- M4: managed archive and 30-day retention with dry-run and safe cleanup; M5: passive-first health and battery/cloud budget monitoring. AI optional after v1.

## Operating rules
Inspect the repository and existing instructions first. Do not overwrite unrelated work. If empty, initialize the smallest runnable milestone skeleton. Keep each milestone reviewable, avoid speculative dependencies, document ADRs and verify supported APIs against target HA. Use typed validated config, async HA patterns, executor for blocking I/O, bounded workers, stable IDs and safe shutdown. No arbitrary eval, shell or service dispatch from UI. Use synthetic fixtures only; never commit real IPs, hostnames, tokens, credentials, phone targets or installation entity IDs. No public media, secrets in logs or automatic device scanning. Respect HA authorization server-side; initially admin-only if necessary. No production installation, deployment, pushes, publication, destructive cleanup, paid overage or hardware actions without explicit approval.

## Workflow and evidence
1. Read the specification and current task; inspect repo and existing tests; record assumptions, proposed changes, compatibility evidence and test plan.
2. Implement only current milestone; keep code modular and user configuration GUI-first. Add tests alongside changes. If API is uncertain, consult official docs/source; don't invent features or claim support from mock tests.
3. Run available checks; record exact commands, outputs/status, modified files, compatibility/limitations, migration/rollback and next gate in `PROGRESS.md`. Mark real-device or environment tests NOT RUN/BLOCKED until performed. Never call mocked tests proof of actual HA/Android/SMTP/Imou/Reolink behavior.
4. Stop at each milestone boundary for human review, particularly M0 before M1. If blocked, deliver useful partial work and a reproducible test plan, not a fake success. Do not advance to M2 without M1 approval.

## Reading order
`README.md`, `PROJECT_SPECIFICATION.md`, `ARCHITECTURE.md`, `DEVELOPMENT_ROADMAP.md`, relevant module docs, `TEST_PLAN.md`, `SECURITY_DESIGN.md`, then current `tasks/` file. Source sections govern conflicts; handoff clarifications are noted in `README.md`. Update docs and test matrix with code changes. Do not silently relax requirements.
