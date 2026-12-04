"""Passive Home Assistant adapter for M2 evaluation and bounded replay."""

import asyncio
from collections import defaultdict, deque
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from homeassistant.core import Event, HomeAssistant, callback

from .repository import RequestError
from .rules import Evaluator, Rule, Signal, compile_rule

MAX_EVALUATING = 32
MAX_BUS_TYPES = 64


class Observation:
    """Keep the live evaluator separate from anything that could perform actions."""

    def __init__(self, hass: HomeAssistant, on_match: Callable[[dict], None]) -> None:
        self.hass = hass
        self.on_match = on_match
        self.evaluators: dict[str, tuple[int, Evaluator]] = {}
        self.routes: dict[str, list[str]] = {}
        self.subscriptions: dict[str, Any] = {}
        self.recent: deque[dict] = deque(maxlen=100)
        self.timer: asyncio.TimerHandle | None = None
        self.status: dict[str, str] = {}

    def _local(self, when: datetime) -> datetime:
        return when.astimezone(ZoneInfo(self.hass.config.time_zone))

    def _state(self, source: str) -> str | None:
        state = self.hass.states.get(source)
        return state.state if state else None

    @callback
    def configure(self, records: list[dict], entities: dict[str, dict]) -> None:
        evaluators: dict[str, tuple[int, Evaluator]] = {}
        routes = defaultdict(list)
        status = {}
        bus_types: set[str] = set()
        for record in records:
            if record["mode"] not in {"evaluate", "operate"}:
                continue
            key = record["id"]
            rule, errors, _ = compile_rule(record["profile"], entities)
            cameras = record["profile"]["cameras"]
            sources = {trigger.source for trigger in rule.triggers}
            new_bus = {
                source.removeprefix("bus:")
                for source in sources
                if source.startswith("bus:")
            }
            if (
                errors
                or not cameras
                or any(camera["ref"]["id"] not in entities for camera in cameras)
            ):
                status[key] = "references_unavailable"
                continue
            if (
                len(evaluators) >= MAX_EVALUATING
                or len(bus_types | new_bus) > MAX_BUS_TYPES
            ):
                status[key] = "evaluation_limit"
                continue
            bus_types.update(new_bus)
            old = self.evaluators.get(key)
            revision = record["revision"]
            evaluator = (
                old[1]
                if old and old[0] == revision and old[1].rule == rule
                else Evaluator(rule)
            )
            evaluators[key] = (revision, evaluator)
            status[key] = "operating" if record["mode"] == "operate" else "evaluating"
            for source in sources:
                routes[source].append(key)
        self.evaluators, self.routes, self.status = evaluators, dict(routes), status
        self.recent = deque(
            (row for row in self.recent if row["rule_id"] in status), maxlen=100
        )
        for event_type in self.subscriptions.keys() - bus_types:
            self.subscriptions.pop(event_type)()
        for event_type in bus_types - self.subscriptions.keys():
            self.subscriptions[event_type] = self.hass.bus.async_listen(
                event_type, self.bus_event
            )
        self._schedule()

    @callback
    def state_event(self, event: Event) -> None:
        data = event.data
        entity_id = data["entity_id"]
        if entity_id not in self.routes:
            return
        old, new = data["old_state"], data["new_state"]
        self._observe(
            Signal(
                entity_id,
                old.state if old else None,
                new.state if new else None,
                old.attributes if old else {},
                new.attributes if new else {},
            )
        )

    @callback
    def bus_event(self, event: Event) -> None:
        # Bus payload data is deliberately ignored.
        self._observe(Signal(f"bus:{event.event_type}"))

    @callback
    def _observe(self, signal: Signal) -> None:
        if not self.hass.is_running:
            return
        tick = self.hass.loop.time()
        when = self._local(datetime.now(UTC))
        for key in self.routes.get(signal.source, ()):
            revision, evaluator = self.evaluators[key]
            self._record(
                key, revision, evaluator.signal(signal, tick, when, self._state)
            )
        self._schedule()

    @callback
    def _record(self, key: str, revision: int, results: list[dict]) -> None:
        for result in results:
            if result["status"] == "matched":
                match = {"rule_id": key, "revision": revision, **result}
                self.recent.appendleft(match)
                self.on_match(match)

    @callback
    def _schedule(self) -> None:
        due = [
            next_due
            for _, evaluator in self.evaluators.values()
            if (next_due := evaluator.next_due()) is not None
        ]
        next_time = min(due, default=None)
        if self.timer and self.timer.when() == next_time:
            return
        if self.timer:
            self.timer.cancel()
        self.timer = (
            self.hass.loop.call_at(next_time, self._advance)
            if next_time is not None
            else None
        )

    @callback
    def _advance(self) -> None:
        self.timer = None
        tick, when = self.hass.loop.time(), self._local(datetime.now(UTC))
        for key, (revision, evaluator) in self.evaluators.items():
            self._record(key, revision, evaluator.advance(tick, when, self._state))
        self._schedule()

    @callback
    def close(self) -> None:
        self.configure([], {})
        self.recent.clear()

    def replay(
        self, rule: Rule, payload: dict, condition_ids: dict[str, str]
    ) -> list[dict]:
        """Use an isolated evaluator and synthetic samples, with no bus writes."""
        try:
            start = (
                datetime.fromisoformat(payload["start"])
                if payload["start"]
                else datetime.now(UTC)
            )
            if start.utcoffset() is None:
                raise ValueError
            start = start.astimezone(UTC)
            start + timedelta(seconds=payload["until"])
        except (ValueError, OverflowError):
            raise RequestError("invalid_replay_time") from None
        evaluator = Evaluator(rule)
        samples = payload["signals"]
        offsets = [sample["at"] for sample in samples]
        if offsets != sorted(offsets) or offsets[-1] > payload["until"]:
            raise RequestError("invalid_sample_order")
        allowed = {source for source, _ in rule.conditions["sources"]}
        if any(condition_ids.get(key) not in allowed for key in payload["conditions"]):
            raise RequestError("invalid_condition_override")
        states = {source: self._state(source) for source in allowed}
        states.update(
            {condition_ids[key]: value for key, value in payload["conditions"].items()}
        )
        results = []

        def finish_durations(limit: int) -> None:
            while (due := evaluator.next_due()) is not None and due <= limit:
                local = self._local(start + timedelta(seconds=due))
                results.extend(
                    dict(offset=due, **finding)
                    for finding in evaluator.advance(due, local, states.get)
                )

        for sample in samples:
            index, offset = sample["trigger"] - 1, sample["at"]
            if index >= len(rule.triggers):
                raise RequestError("invalid_trigger_index")
            source = rule.triggers[index].source
            finish_durations(offset)
            if source in states:
                states[source] = sample["after"]
            findings = evaluator.signal(
                Signal(
                    source,
                    sample["before"],
                    sample["after"],
                    sample["before_attributes"],
                    sample["after_attributes"],
                ),
                offset,
                self._local(start + timedelta(seconds=offset)),
                states.get,
            )
            results.extend(dict(offset=offset, **finding) for finding in findings)
            if not findings:
                results.append(
                    {"offset": offset, "status": "no_transition", "trigger": index + 1}
                )
        finish_durations(payload["until"])
        return results
