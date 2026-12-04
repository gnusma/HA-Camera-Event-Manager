"""Recurring local-time windows for explicitly configured policies."""

from datetime import datetime
from zoneinfo import ZoneInfo


def inside(window: dict, now: datetime, time_zone: str) -> bool:
    start, end = window["start"], window["end"]
    if not start or not end or start == end:
        return False
    local = now.astimezone(ZoneInfo(time_zone)).strftime("%H:%M")
    return start <= local < end if start < end else local >= start or local < end
