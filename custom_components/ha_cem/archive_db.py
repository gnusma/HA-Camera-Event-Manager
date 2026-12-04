"""M4 SQLite migration and the gallery query model."""

import json
from typing import Any

from .repository import RequestError

MIGRATION = """
ALTER TABLE events ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN reviewed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN protected INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE events ADD COLUMN retention_days INTEGER NOT NULL DEFAULT 0;
ALTER TABLE events ADD COLUMN site TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN detection TEXT NOT NULL DEFAULT '';
ALTER TABLE events ADD COLUMN test INTEGER NOT NULL DEFAULT 0;
UPDATE events SET
    site=COALESCE(json_extract(payload,'$.site'),''),
    detection=COALESCE(json_extract(payload,'$.label'),''),
    test=COALESCE(json_extract(payload,'$.test'),0);
CREATE INDEX events_site_recent ON events(site,created_at DESC,id);
CREATE INDEX events_detection_recent ON events(detection,created_at DESC,id);
CREATE TABLE event_cameras (
    event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    camera_id TEXT NOT NULL,
    name TEXT NOT NULL,
    PRIMARY KEY (event_id,camera_id)
);
INSERT OR IGNORE INTO event_cameras
    SELECT events.id,json_extract(camera.value,'$.id'),
        COALESCE(json_extract(camera.value,'$.name'),'Camera')
    FROM events,json_each(events.payload,'$.cameras') AS camera
    WHERE json_type(camera.value,'$.id')='text';
CREATE INDEX event_cameras_camera ON event_cameras(camera_id,event_id);
CREATE TABLE archive_policy (
    singleton INTEGER PRIMARY KEY CHECK(singleton=1),
    revision INTEGER NOT NULL,
    value TEXT NOT NULL
);
CREATE TABLE cleanup_runs (
    id TEXT PRIMARY KEY, created_at TEXT NOT NULL, finished_at TEXT,
    actor TEXT NOT NULL
);
CREATE TABLE cleanup_items (
    run_id TEXT NOT NULL REFERENCES cleanup_runs(id),
    event_id TEXT NOT NULL, revision INTEGER NOT NULL,
    outcome TEXT NOT NULL, files INTEGER NOT NULL, bytes INTEGER NOT NULL,
    PRIMARY KEY(run_id,event_id)
);
CREATE INDEX cleanup_pending ON cleanup_items(outcome,run_id);
"""

META = ("reviewed", "favorite", "protected", "tags", "notes", "retention_days")


def event_metadata(row: Any) -> dict:
    return {
        "revision": row["revision"],
        "reviewed": bool(row["reviewed"]),
        "favorite": bool(row["favorite"]),
        "protected": bool(row["protected"]),
        "tags": json.loads(row["tags"]),
        "notes": row["notes"],
        "retention_days": row["retention_days"],
    }


def event_cameras(conn: Any, event: dict) -> None:
    conn.executemany(
        "INSERT INTO event_cameras VALUES(?,?,?)",
        [(event["id"], camera["id"], camera["name"]) for camera in event["cameras"]],
    )


def annotate(conn: Any, event_id: str, values: dict) -> dict:
    row = conn.execute("SELECT * FROM events WHERE id=?", (event_id,)).fetchone()
    if not row:
        raise RequestError("not_found", 404)
    if row["revision"] != values["revision"]:
        raise RequestError("revision_conflict", 409)
    metadata = event_metadata(row)
    metadata.update({key: values[key] for key in META if key in values})
    metadata["tags"] = list(
        dict.fromkeys(tag.strip() for tag in metadata["tags"] if tag.strip())
    )
    metadata["revision"] += 1
    conn.execute(
        "UPDATE events SET reviewed=?,favorite=?,protected=?,tags=?,notes=?,"
        "retention_days=?,revision=? WHERE id=?",
        (
            metadata["reviewed"],
            metadata["favorite"],
            metadata["protected"],
            json.dumps(metadata["tags"]),
            metadata["notes"],
            metadata["retention_days"],
            metadata["revision"],
            event_id,
        ),
    )
    return metadata


def gallery(conn: Any, query: dict) -> dict:
    terms = []
    values = []
    for key in ("rule_id", "site", "detection", "status"):
        if query.get(key):
            terms.append(f"e.{key}=?")
            values.append(query[key])
    for key in ("reviewed", "protected", "favorite"):
        if query.get(key) is not None:
            terms.append(f"e.{key}=?")
            values.append(query[key])
    if query.get("from"):
        terms.append("e.created_at>=?")
        values.append(query["from"])
    if query.get("before"):
        terms.append("e.created_at<?")
        values.append(query["before"])
    if query.get("camera"):
        terms.append(
            "EXISTS (SELECT 1 FROM event_cameras c "
            "WHERE c.event_id=e.id AND c.camera_id=?)"
        )
        values.append(query["camera"])
    if query.get("cursor"):
        terms.append("(e.created_at,e.id)<(?,?)")
        values.extend(query["cursor"])
    where = (" WHERE " + " AND ".join(terms)) if terms else ""
    offset = query.get("offset", 0)
    rows = conn.execute(
        "SELECT e.* FROM events e"
        + where
        + " ORDER BY e.created_at DESC,e.id DESC LIMIT 26 OFFSET ?",
        (*values, offset),
    ).fetchall()
    previews = {}
    if rows:
        ids = tuple(row["id"] for row in rows[:25])
        marks = ",".join("?" for _ in ids)
        for frame in conn.execute(
            "SELECT id,event_id FROM frames WHERE event_id IN (" + marks + ") "
            "ORDER BY captured_at DESC,sequence DESC",
            ids,
        ):
            preview = previews.setdefault(frame["event_id"], [])
            if len(preview) < 3:
                preview.append(frame["id"])
    events = []
    for row in rows[:25]:
        data = json.loads(row["payload"])
        events.append(
            {
                "id": row["id"],
                "created_at": row["created_at"],
                "rule_id": row["rule_id"],
                "name": data["name"],
                "label": row["detection"],
                "site": row["site"],
                "status": row["status"],
                "test": bool(row["test"]),
                "reviewed": bool(row["reviewed"]),
                "favorite": bool(row["favorite"]),
                "protected": bool(row["protected"]),
                "thumbnail_ids": previews.get(row["id"], []),
            }
        )
    return {
        "schema_version": 1,
        "events": events,
        "next_offset": offset + 25
        if len(rows) > 25 and not query.get("cursor")
        else None,
        "next_cursor": [rows[24]["created_at"], rows[24]["id"]]
        if len(rows) > 25
        else None,
    }


def gallery_choices(conn: Any) -> dict:
    counts = conn.execute(
        "SELECT COUNT(*),COALESCE(SUM(reviewed=0),0),COALESCE(SUM(protected),0) "
        "FROM events"
    ).fetchone()
    return {
        "schema_version": 1,
        "count": counts[0],
        "unreviewed": counts[1],
        "protected": counts[2],
        "site": [
            row[0]
            for row in conn.execute(
                "SELECT DISTINCT site FROM events WHERE site<>'' "
                "ORDER BY site LIMIT 100"
            )
        ],
        "detection": [
            row[0]
            for row in conn.execute(
                "SELECT DISTINCT detection FROM events WHERE detection<>'' "
                "ORDER BY detection LIMIT 100"
            )
        ],
        "cameras": [
            {"id": row[0], "name": row[1], "count": row[2]}
            for row in conn.execute(
                "SELECT camera_id,MAX(name),COUNT(*) FROM event_cameras "
                "GROUP BY camera_id ORDER BY MAX(name) LIMIT 256"
            )
        ],
    }
