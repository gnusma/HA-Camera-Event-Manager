"""Pure rule compiler and evaluator shared by observation and explicit replay."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime
from math import isfinite
from typing import Any
from uuid import uuid4

UNAVAILABLE = {None, "unknown", "unavailable"}
RESERVED_EVENTS = {"state_changed", "state_reported", "ha_cem_updated"}
UNUSABLE_FLAGS = {"disabled", "orphaned", "registry_only"}


@dataclass(frozen=True)
class Signal:
    """One typed state change or explicitly selected bus event."""

    source: str
    before: str | None = None
    after: str | None = None
    old_attributes: Mapping[str, Any] = field(default_factory=dict)
    new_attributes: Mapping[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Trigger:
    source: str
    ref_id: str
    kind: str
    label: str
    before: str
    after: str
    attribute: str
    threshold: str
    comparison: str
    duration: int
    cameras: tuple[str, ...]

    def target(self, value: str | None) -> bool:
        if value in UNAVAILABLE:
            return False
        if self.kind != "numeric":
            return not self.after or value == self.after
        try:
            number, limit = float(value), float(self.threshold)
        except (ValueError, TypeError):
            return False
        if not isfinite(number):
            return False
        return number > limit if self.comparison == "above" else number < limit

    def value(self, state: str | None, attrs: Mapping[str, Any]) -> str | None:
        if state in UNAVAILABLE:
            return None
        if self.kind not in {"attribute", "event"}:
            return state
        raw = attrs.get("event_type" if self.kind == "event" else self.attribute)
        if isinstance(raw, bool):
            return str(raw).lower()
        return str(raw) if isinstance(raw, (str, int, float)) else None

    def matches(self, signal: Signal) -> bool:
        if self.kind == "bus":
            return True
        # Ignore entity startup, removal and recovery. Later changes are eligible.
        if signal.before in UNAVAILABLE or signal.after in UNAVAILABLE:
            return False
        if self.kind == "event":
            return signal.before != signal.after and self.target(
                self.value(signal.after, signal.new_attributes)
            )
        before = self.value(signal.before, signal.old_attributes)
        after = self.value(signal.after, signal.new_attributes)
        if before is None or before == after or not self.target(after):
            return False
        if self.kind == "numeric":
            try:
                return isfinite(float(before)) and not self.target(before)
            except ValueError:
                return False
        return not self.before or self.before == before


@dataclass(frozen=True)
class Rule:
    triggers: tuple[Trigger, ...]
    mode: str
    window: int
    conditions: dict[str, Any]
    destinations: tuple[str, ...]
    capture_method: str
    scripts: tuple[str, ...]


def compile_rule(
    profile: dict, entities: dict[str, dict]
) -> tuple[Rule, list[str], list[str]]:
    """Resolve stable IDs and exact device mappings before evaluation."""
    plan = profile["triggers"]
    cameras = {camera["ref"]["id"] for camera in profile["cameras"]}
    errors = []
    warnings = []
    compiled = []
    signatures = set()
    if not plan["items"]:
        errors.append("Add at least one trigger.")
    for index, item in enumerate(plan["items"], 1):
        prefix = f"Trigger {index}: "
        kind = item["kind"]
        row = entities.get(item.get("ref", {}).get("id"))
        if kind == "bus":
            event_type = item["event_type"]
            if not event_type or event_type in RESERVED_EVENTS or item["duration"]:
                errors.append(prefix + "Choose an exact event type and zero duration.")
                continue
            source = f"bus:{event_type}"
        elif not row or UNUSABLE_FLAGS.intersection(row["flags"]):
            errors.append(prefix + "Select an existing, enabled entity.")
            continue
        else:
            source = row["entity_id"]
        if kind == "numeric" and not item["threshold"]:
            errors.append(prefix + "Enter a numeric threshold.")
        if kind == "attribute" and not item["attribute"]:
            errors.append(prefix + "Enter the attribute name.")
        if kind == "event" and (row["domain"] != "event" or item["duration"]):
            errors.append(prefix + "Choose an event entity and zero duration.")
        targets = cameras
        if plan["mapping"] == "explicit":
            targets = set(item["camera_ids"])
            if targets - cameras:
                errors.append(prefix + "Mapped cameras must belong to this profile.")
        elif plan["mapping"] == "related":
            device_id = row["device_id"] if row and kind != "bus" else ""
            targets = {
                camera
                for camera in cameras
                if device_id and entities.get(camera, {}).get("device_id") == device_id
            }
        if not targets:
            errors.append(prefix + "Map this trigger to at least one camera.")
        signature = (
            source,
            kind,
            item["from_value"],
            item["to_value"],
            item["attribute"],
            item["comparison"],
            item["threshold"],
        )
        if signature in signatures:
            warnings.append(prefix + "Duplicates an earlier trigger.")
            if plan["mode"] == "ALL":
                errors.append(prefix + "ALL requires distinct trigger definitions.")
        signatures.add(signature)
        compiled.append(
            Trigger(
                source,
                item.get("ref", {}).get("id", source) if kind != "bus" else source,
                kind,
                item["label"] or source,
                item["from_value"],
                item["to_value"],
                item["attribute"],
                item["threshold"],
                item["comparison"],
                item["duration"],
                tuple(sorted(targets)),
            )
        )
    conditions = dict(profile["conditions"])
    conditions["sources"] = tuple(
        (
            entities.get(ref["id"], {}).get("entity_id", ""),
            conditions["states"].get(ref["id"], conditions["state"]),
        )
        for ref in conditions["entities"]
    )
    if any(not expected for _, expected in conditions["sources"]):
        errors.append("Enter the expected state for the selected condition entities.")
    if bool(conditions["start"]) != bool(conditions["end"]):
        errors.append("Specify both ends of the time window.")
    notification = profile["notifications"]
    destinations = []
    if notification["mode"] in {"push", "both"}:
        destinations.extend(notification["recipients"] + notification["manual_targets"])
    if notification["mode"] in {"email", "both"}:
        destinations.extend(notification["email_recipients"])
    return (
        Rule(
            tuple(compiled),
            plan["mode"],
            plan["window"],
            conditions,
            tuple(dict.fromkeys(destinations)),
            profile["capture"]["method"],
            tuple(
                ref["entity_id"]
                for ref in profile["actions"] + profile["capture"]["script"]
            ),
        ),
        errors,
        warnings,
    )


def check_conditions(
    config: dict, local: datetime, state: Callable[[str], str | None]
) -> tuple[bool, list[dict]]:
    """Apply schedule and the selected AND/OR state predicates."""
    time = local.strftime("%H:%M")
    start, end = config["start"], config["end"]
    overnight = bool(start and end and start > end)
    day = (local.weekday() - int(overnight and time < end)) % 7
    within = (
        not start
        or start == end
        or (time >= start or time < end if overnight else start <= time < end)
    )
    scheduled = within and (not config["days"] or day in config["days"])
    checks = [{"input": "schedule", "result": "pass" if scheduled else "fail"}]
    answers = []
    unavailable = False
    for source, expected in config["sources"]:
        value = state(source) if source else None
        if value in UNAVAILABLE:
            unavailable = True
            result = "unavailable"
        else:
            answers.append(value == expected)
            result = "pass" if answers[-1] else "fail"
        checks.append({"input": source or "missing entity", "result": result})
    if unavailable and (config["unavailable"] == "block" or not answers):
        return False, checks
    matched = all(answers) if config["operator"] == "AND" else any(answers)
    return scheduled and (matched or not config["sources"]), checks


class Evaluator:
    """Bounded temporal state for one revision. No HA or I/O dependencies."""

    def __init__(self, rule: Rule) -> None:
        self.rule = rule
        self.by_source: dict[str, list[int]] = {}
        for index, trigger in enumerate(rule.triggers):
            self.by_source.setdefault(trigger.source, []).append(index)
        self.pending: dict[int, tuple[float, dict]] = {}
        self.correlated: dict[int, tuple[float, dict]] = {}
        self.last_trigger: dict[int, float] = {}
        self.last_camera: dict[str, float] = {}
        self.last_rule = float("-inf")

    def signal(self, signal: Signal, tick: float, when: datetime, state) -> list[dict]:
        findings = []
        matched = []
        for index in self.by_source.get(signal.source, ()):
            trigger = self.rule.triggers[index]
            value = trigger.value(signal.after, signal.new_attributes)
            if index in self.pending and not trigger.target(value):
                del self.pending[index]
                findings.append({"status": "duration_cancelled", "trigger": index + 1})
            if not trigger.matches(signal):
                continue
            source = {
                "trigger": index + 1,
                "source": trigger.source,
                "ref_id": trigger.ref_id,
                "cameras": trigger.cameras,
                "label": trigger.label,
                "timestamp": when.astimezone(UTC).isoformat(),
            }
            if trigger.duration:
                if index not in self.pending:
                    self.pending[index] = (tick + trigger.duration, source)
                    findings.append(
                        {"status": "duration_pending", "trigger": index + 1}
                    )
            else:
                matched.append((index, source))
        return findings + self._admit(matched, tick, when, state)

    def advance(self, tick: float, when: datetime, state) -> list[dict]:
        due = [
            (index, source)
            for index, (at, source) in self.pending.items()
            if at <= tick
        ]
        for index, _ in due:
            del self.pending[index]
        return self._admit(due, tick, when, state)

    def next_due(self) -> float | None:
        return min((time for time, _ in self.pending.values()), default=None)

    def _admit(self, matched, tick: float, when: datetime, state) -> list[dict]:
        if not matched:
            return []
        rule = self.rule
        results = []
        eligible = {}
        for index, source in matched:
            last = self.last_trigger.get(index, float("-inf"))
            if tick - last <= 0 or tick - last < rule.conditions["debounce"]:
                results.append({"status": "debounced", "trigger": index + 1})
            else:
                self.last_trigger[index] = tick
                eligible[index] = source
        if not eligible:
            return results
        if rule.mode == "ALL":
            self.correlated = {
                index: (at, source)
                for index, (at, source) in self.correlated.items()
                if tick - at <= rule.window
            }
            self.correlated.update(
                {index: (tick, source) for index, source in eligible.items()}
            )
            if len(self.correlated) < len(rule.triggers):
                return [
                    *results,
                    {"status": "awaiting_correlation", "matched": len(self.correlated)},
                ]
            eligible = {index: source for index, (_, source) in self.correlated.items()}
            self.correlated.clear()
        outcome = {"sources": list(eligible.values())}
        passed, checks = check_conditions(rule.conditions, when, state)
        outcome["conditions"] = checks
        if not passed:
            return [*results, outcome | {"status": "conditions_blocked"}]
        if tick - self.last_rule < rule.conditions["cooldown"]:
            return [*results, outcome | {"status": "rule_cooldown"}]
        cameras = sorted(
            {camera for index in eligible for camera in rule.triggers[index].cameras}
        )
        available = [
            camera
            for camera in cameras
            if tick - self.last_camera.get(camera, float("-inf"))
            >= rule.conditions["camera_cooldown"]
        ]
        if not available:
            return [*results, outcome | {"status": "camera_cooldown"}]
        self.last_rule = tick
        self.last_camera.update(dict.fromkeys(available, tick))
        return [
            *results,
            outcome
            | {
                "status": "matched",
                "id": uuid4().hex,
                "timestamp": when.astimezone(UTC).isoformat(),
                "local_timestamp": when.isoformat(),
                "camera_ids": available,
                "suppressed_camera_ids": sorted(set(cameras) - set(available)),
                "planned": {
                    "capture": rule.capture_method,
                    "destinations": rule.destinations,
                    "scripts": rule.scripts,
                },
            },
        ]
