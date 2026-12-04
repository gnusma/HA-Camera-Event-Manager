"""Persist passive health transitions and capture-request accounting."""

import json
from datetime import datetime

from .repository import RequestError

HEALTH_MIGRATION = """
CREATE TABLE health_track (
    key TEXT PRIMARY KEY, payload TEXT NOT NULL, bad_since REAL,
    incident INTEGER, last_good TEXT, battery_level TEXT NOT NULL
);
CREATE TABLE health_incident (
    id INTEGER PRIMARY KEY AUTOINCREMENT, track TEXT NOT NULL,
    opened_at TEXT NOT NULL, recovered_at TEXT, alert_eligible INTEGER NOT NULL
);
CREATE INDEX health_incident_track ON health_incident(track,id DESC);
CREATE TABLE health_battery (
    track TEXT NOT NULL, stamp REAL NOT NULL, percent REAL NOT NULL,
    PRIMARY KEY(track,stamp)
);
CREATE TABLE capture_budget (
    camera TEXT NOT NULL, minute INTEGER NOT NULL, requests INTEGER NOT NULL,
    PRIMARY KEY(camera,minute)
);
CREATE INDEX capture_budget_minute ON capture_budget(minute);
"""


def budget_counts(conn, minute: int) -> dict[str, int]:
    return dict(
        conn.execute(
            "SELECT camera,SUM(requests) FROM capture_budget "
            "WHERE minute>? GROUP BY camera",
            (minute - 60,),
        ).fetchall()
    )


def take_request(conn, key: str, minute: int, limit: int) -> None:
    conn.execute("DELETE FROM capture_budget WHERE minute<=?", (minute - 60,))
    used = conn.execute(
        "SELECT COALESCE(SUM(requests),0) FROM capture_budget WHERE camera=?",
        (key,),
    ).fetchone()[0]
    if limit and used >= limit:
        raise RequestError("request_budget", 409)
    if (
        not used
        and conn.execute(
            "SELECT COUNT(DISTINCT camera) FROM capture_budget"
        ).fetchone()[0]
        >= 2048
    ):
        raise RequestError("request_budget", 409)
    conn.execute(
        "INSERT INTO capture_budget VALUES(?,?,1) ON CONFLICT(camera,minute) "
        "DO UPDATE SET requests=requests+1",
        (key, minute),
    )


def battery_history(conn, row: dict, now: float) -> None:
    sample = row.get("battery")
    if not sample or sample["stale"]:
        return
    key = row["key"]
    stamp = datetime.fromisoformat(sample["reported_at"]).timestamp()
    latest = conn.execute(
        "SELECT stamp FROM health_battery WHERE track=? ORDER BY stamp DESC LIMIT 1",
        (key,),
    ).fetchone()
    if latest is None or stamp - latest[0] >= 1800:
        conn.execute(
            "INSERT INTO health_battery VALUES(?,?,?)",
            (key, stamp, sample["value"]),
        )
        conn.execute(
            "DELETE FROM health_battery WHERE track=? AND stamp NOT IN "
            "(SELECT stamp FROM health_battery WHERE track=? "
            "ORDER BY stamp DESC LIMIT 96)",
            (key, key),
        )
    samples = conn.execute(
        "SELECT stamp,percent FROM health_battery WHERE track=? AND stamp>=? "
        "ORDER BY stamp",
        (key, now - 7 * 86400),
    ).fetchall()
    row["battery_samples"] = len(samples)
    row["battery_history"] = [
        {"at": stamp, "percent": percent} for stamp, percent in samples[-8:]
    ]
    if len(samples) >= 3 and samples[-1][0] - samples[0][0] >= 6 * 3600:
        factor = 86400 / (samples[-1][0] - samples[0][0])
        row["battery_change_per_day"] = round(
            (samples[-1][1] - samples[0][1]) * factor, 1
        )
        gains = sum(
            max(0, b[1] - a[1]) for a, b in zip(samples, samples[1:], strict=False)
        )
        row["battery_gain_per_day"] = round(gains * factor, 1)


def battery_level(sample: dict | None, old: str) -> str:
    if not sample or sample["stale"]:
        return old
    value, warning, critical = (sample[key] for key in ("value", "warning", "critical"))
    if value <= critical or (old == "critical" and value < min(100, critical + 5)):
        return "critical"
    if value <= warning or (
        old in {"warning", "critical"} and value < min(100, warning + 5)
    ):
        return "warning"
    return "normal"


def reconcile(conn, observations: list[dict], now: datetime) -> tuple[list[dict], dict]:
    """Commit each transition before it can produce a notification."""
    now_text, tick = now.isoformat(), now.timestamp()
    alerts = {}
    rows = []
    counts = budget_counts(conn, int(tick // 60))
    for row in observations:
        key = row["key"]
        previous = conn.execute(
            "SELECT * FROM health_track WHERE key=?", (key,)
        ).fetchone()
        since, incident, last_good, old_level = (
            (
                previous["bad_since"],
                previous["incident"],
                previous["last_good"],
                previous["battery_level"],
            )
            if previous
            else (None, None, None, "unknown")
        )
        signal = row.pop("signal")
        allowed = row.pop("allow_alerts")
        recover = row.pop("recovery")
        warn_battery = row.pop("battery_alerts")
        threshold = row.pop("threshold")
        message = None
        if signal == "offline":
            since = since if since is not None else tick
            row["status"] = (
                "degraded" if tick - since < threshold and not incident else "offline"
            )
            if not incident and row["status"] == "offline":
                incident = conn.execute(
                    "INSERT INTO health_incident(track,opened_at,alert_eligible) "
                    "VALUES(?,?,?)",
                    (key, now_text, allowed),
                ).lastrowid
                if allowed:
                    message = "Offline"
        else:
            since = None
            row["status"] = signal
            if signal == "online":
                last_good = row["reported_at"] or last_good
                if incident:
                    notified = conn.execute(
                        "SELECT alert_eligible FROM health_incident WHERE id=?",
                        (incident,),
                    ).fetchone()[0]
                    conn.execute(
                        "UPDATE health_incident SET recovered_at=? WHERE id=?",
                        (now_text, incident),
                    )
                    incident = None
                    if notified and allowed and recover:
                        message = "Recovered"
        if row.pop("maintenance"):
            row["status"] = "maintenance"
        if row.get("capture_key"):
            row["requests"] = counts.get(row["capture_key"], 0)
        if previous and row.get("battery_ref") and not row.get("battery"):
            old_row = json.loads(previous["payload"])
            if old_row.get("battery_ref") == row["battery_ref"] and old_row.get(
                "battery"
            ):
                row["battery"] = old_row["battery"] | {"stale": True}
        battery_history(conn, row, tick)
        level = battery_level(row.get("battery"), old_level)
        if row.get("battery"):
            row["battery"]["level"] = level
        if (
            level != old_level
            and level in {"warning", "critical"}
            and allowed
            and warn_battery
        ):
            alerts.setdefault(row["rule_id"], []).append(
                f"{row['name']}: {level} battery"
            )
        if message:
            alerts.setdefault(row["rule_id"], []).append(f"{row['name']}: {message}")
        row.update(incident=incident, last_good=last_good, offline_since=since)
        payload = json.dumps(row, allow_nan=False)
        if not previous or (payload, since, incident, last_good, level) != (
            previous["payload"],
            previous["bad_since"],
            previous["incident"],
            previous["last_good"],
            previous["battery_level"],
        ):
            conn.execute(
                "INSERT INTO health_track VALUES(?,?,?,?,?,?) ON CONFLICT(key) "
                "DO UPDATE SET payload=excluded.payload,bad_since=excluded.bad_since,"
                "incident=excluded.incident,last_good=excluded.last_good,"
                "battery_level=excluded.battery_level",
                (key, payload, since, incident, last_good, level),
            )
        rows.append(row)
    return rows, alerts


def incident_history(conn, keys: list[str]) -> list[dict]:
    if not keys:
        return []
    marks = ",".join("?" for _ in keys)
    return [
        dict(row)
        for row in conn.execute(
            f"SELECT * FROM health_incident WHERE track IN ({marks}) "
            "ORDER BY id DESC LIMIT 50",
            keys,
        )
    ]
