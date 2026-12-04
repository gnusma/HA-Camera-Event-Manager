"""Measure the gallery query against a synthetic full archive index."""

import json
import platform
import sqlite3
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path
from statistics import median, quantiles
from tempfile import TemporaryDirectory
from time import perf_counter
from types import SimpleNamespace

from custom_components.ha_cem.archive_db import gallery
from custom_components.ha_cem.event_store import EventStore

EVENTS = 10000
ITERATIONS = 100


def fixture(conn: sqlite3.Connection) -> None:
    start = datetime(2026, 1, 1, tzinfo=UTC)
    for index in range(EVENTS):
        created = (start + timedelta(seconds=index)).isoformat()
        event_id = f"{index:032x}"
        camera_id = f"synthetic-camera-{index % 20}"
        conn.execute(
            "INSERT INTO events(id,created_at,rule_id,status,payload,site,detection) "
            "VALUES (?,?,?,?,?,?,?)",
            (
                event_id,
                created,
                "synthetic-rule",
                "completed",
                '{"name":"Synthetic benchmark"}',
                "Synthetic site",
                "Motion",
            ),
        )
        conn.execute(
            "INSERT INTO event_cameras VALUES(?,?,?)",
            (event_id, camera_id, camera_id),
        )
        conn.executemany(
            "INSERT INTO frames VALUES(?,?,?,?,?,?,?)",
            [
                (f"{index * 3 + n:032x}", event_id, camera_id, n, created, 0, "native")
                for n in range(1, 4)
            ],
        )


def benchmark(store: EventStore, query: dict) -> dict:
    samples = []
    for _ in range(ITERATIONS):
        start = perf_counter()
        result = store._execute(gallery, (query,))
        samples.append((perf_counter() - start) * 1000)
    assert len(result["events"]) == 25
    assert all(len(event["thumbnail_ids"]) == 3 for event in result["events"])
    return {
        "p50_ms": round(median(samples), 3),
        "p95_ms": round(quantiles(samples, n=20, method="inclusive")[18], 3),
    }


def main() -> None:
    with TemporaryDirectory() as path:
        store = EventStore(
            SimpleNamespace(config=SimpleNamespace(path=Path(path).joinpath))
        )
        store._initialize()
        with closing(store._connection()) as conn, conn:
            fixture(conn)
        first = store._execute(gallery, ({},))
        report = {
            "environment": {
                "system": platform.system(),
                "architecture": platform.machine(),
                "python": platform.python_version(),
                "sqlite": sqlite3.sqlite_version,
            },
            "events": EVENTS,
            "frames": EVENTS * 3,
            "database_bytes": store.database.stat().st_size,
            "iterations_per_query": ITERATIONS,
            "latest": benchmark(store, {}),
            "next_page": benchmark(store, {"cursor": first["next_cursor"]}),
            "camera_filter": benchmark(store, {"camera": "synthetic-camera-3"}),
        }
        print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
