# ADR 0006 — Passive health, telemetry and request budgets

Status accepted for M5 development and disposable verification.

## Health reads

The existing runtime observes changes for configured entity IDs and reads
their in-memory HA states on a 30-second fallback when monitors are active.
The timer tracks freshness and deadlines. Unchanged HA reports refresh
`State.last_reported` without requiring a global `state_reported` listener.
Health has no network probe, stream or camera-service path.

A committed profile can monitor selected camera channels, existing
host/provider binary sensors and additional entity availability. Host
and provider connectivity signals remain separate from per-channel HA
availability. The optional sleep sensor reports sleeping when On.
Unavailable battery/solar channels with missing or stale sleep evidence
report Unknown. A configured availability signal does not establish video
or event-channel integrity.

Store one open incident per profile and signal. Confirm sustained
unavailability after the configured threshold. Known availability
recovers an incident. Unknown state and sleep leave an existing incident
unresolved until reliable availability returns. Persist the incident
transition before any alert submission so an interrupted request cannot
be replayed on startup. The first 30 seconds after setup suppress
technical sends. Keep overlapping signals visible as distinct rows, and
group their simultaneous alert transitions by profile.

## Configuration and delivery

Health observation requires the Wizard setting and a committed profile.
Automatic technical alert submission requires the separate alert opt-in
and an operating rule. Existing saved profiles acquire safe defaults.
Maintenance and technical quiet hours suppress health alerts. A
technical pause uses its own channel and scope. Security pauses and
recurring security quiet hours retain their existing purpose. Each
selected security recipient can explicitly bypass that quiet window.
Both windows use Home Assistant local time, including midnight crossings.
The Health view provides a separately confirmed, text-only test.

Bound active health rows to 256, automatic submission to four concurrent
approved calls and 15 seconds per batch, and each individual submission
to five seconds. The explicit test reports how many HA service requests
returned successfully. A missed or ambiguous automatic alert is not replayed.

## Power and budgets

Only explicitly selected battery, sleep, charging and solar sensors
supply telemetry. Battery accepts percentages, with default 30%/15%
warning/critical and a five-point recovery margin. Keep up to 96 samples
per monitored profile/channel, at least 30 minutes apart. Trend and
estimated daily recharge require at least three fresh-enough samples
spanning at least six hours. Show recent sampled values and report times.

SQLite schema 3 adds health tracks, incident history, battery samples
and capture request buckets. Reserve one request against the camera's
stable capture entity before a native or existing-script invocation, even
if the call fails. Count the last 60 one-minute buckets. Keep the
strictest active profile limit when profiles share a capture entity.
Default to 3 per hour for battery/solar, 12 for cloud/hybrid or unknown
transport, and an unset local mains limit. Maintain the existing event
and worker bounds. Use a configurable warning percentage, defaulting to 80%.
Limits cover only capture attempts initiated by
HA-CEM. Account quotas and other integration activity require provider
evidence. The milestone adds no direct provider requests or paid usage.

## Compatibility

Home Assistant documents `State.last_reported` as the time of each
reported entity state. The API contract is available in both target Core
versions. [HA developer notes](https://contributors.home-assistant.io/blog/2024/03/20/state_reported_timestamp/),
[Core 2026.10.4](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/core.py),
[Core 2026.12.0](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/core.py).
