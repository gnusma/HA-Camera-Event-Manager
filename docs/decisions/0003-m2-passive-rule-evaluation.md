# ADR 0003 — Passive rule evaluation and staged revisions

Status: implemented for M2, pending owner review.

The Wizard remains the editor for rules, camera configurations and recipient
plans. Reusable configurations have stable IDs and revisions. The Wizard
records the source revision when importing a configuration and copies its
values into the draft. Changing or deleting a reusable configuration leaves
existing drafts and committed rules intact.

Store committed rule records alongside version 1 drafts in the private HA
Store. Older stores acquire empty rule and library collections on load.
A rule uses its draft's ID, with its own revision, mode and validated profile
snapshot. A staged draft and the committed snapshot can have different revisions.
Commit, mode changes, deletion and restoration require a confirmed action and
the current revision. First commits start disabled through the Wizard. Atomic
save preserves the previous committed state on validation or storage failure.
Restore copies the previous committed snapshot as a new disabled revision.

Resolve stable registry IDs at compilation. All-camera mapping uses the full
profile. Same-device mapping uses actual device membership. Explicit mapping
uses the chosen subset. Removed trigger and camera references suspend
evaluation until resolved. A rename recompiles routes from current registry
identity. Overlapping camera selections produce a review warning. Cooldowns
are scoped to the individual rule and its mapped cameras.

Both replay and live observation use the same evaluator. It accepts known-state
transitions, finite threshold crossings, changed scalar attributes, event
entity timestamp changes and explicitly named HA bus events. The observer
ignores bus payloads. State startup, removal and recovery from unknown or
unavailable states do not qualify. A duration is a continuous target hold.
Debounce suppresses repeats of one trigger. ANY evaluates qualifying signals
on arrival. ALL collects the latest qualification for each trigger in the
window, emits the union of mapped cameras, and consumes the correlated signals.
Time and day constraints gate the state predicates. Overnight schedules use
the starting day. With the warn policy, unavailable predicates are skipped
only when another predicate has a known state.

Route state events through one entry callback and subscribe once per distinct
named bus event. One timer handles duration deadlines. The cap is 32 evaluating
rules and 64 distinct bus types. Observation records up to 100 matches in
memory. It returns planned camera, capture, recipient and script references
without performing them. Reload or restart rebuilds subscriptions and starts
with empty pending durations, correlation, cooldowns and match history.
Persisted rule mode survives. Durable event history belongs to later work.

All configuration, replay and match reads stay behind HA administrator
authorization. Replays use isolated evaluator state and bounded synthetic
inputs. They neither emit HA events nor share the live evaluator's deadlines
or cooldowns. Approval for M3 is separate.
