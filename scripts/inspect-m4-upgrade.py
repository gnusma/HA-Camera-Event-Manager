"""Compare the stopped-instance M3 backups with migrated disposable archives."""

import argparse
import re
import sqlite3
import sys
from contextlib import closing
from hashlib import sha256
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--milestone", choices=["M4", "M5"], default="M4")
stage = parser.parse_args().milestone
previous, before_schema = ("m3", 1) if stage == "M4" else ("m4", 2)
after_schema = before_schema + 1
root = Path(__file__).resolve().parents[1] / ".ha-cem-dev"
if sys.platform != "linux" or str(root).startswith("/mnt/"):
    raise SystemExit("Use the Linux disposable worktree only")

for version in ("2026.10.4", "2026.12.0"):
    config = root / f"core-{version}"
    if (config / "DISPOSABLE_ONLY").read_text().strip() != "HA-CEM Disposable M0":
        raise SystemExit("Disposable configuration marker mismatch")
    old = root / f"{previous}-archive-backup-{version}"
    current = config / ".storage/ha_cem_events"
    with (
        closing(
            sqlite3.connect((old / "events.sqlite3").as_uri() + "?mode=ro", uri=True)
        ) as prior,
        closing(
            sqlite3.connect(
                (current / "events.sqlite3").as_uri() + "?mode=ro", uri=True
            )
        ) as after,
    ):
        assert prior.execute("PRAGMA user_version").fetchone()[0] == before_schema
        assert after.execute("PRAGMA user_version").fetchone()[0] == after_schema
        event_count = 0
        frame_count = 0
        for key, stamp, status in prior.execute(
            "SELECT id,created_at,status FROM events"
        ):
            expected = "interrupted" if status in {"pending", "capturing"} else status
            actual = after.execute(
                "SELECT created_at,status FROM events WHERE id=?", (key,)
            ).fetchone()
            assert actual == (stamp, expected)
            event_count += 1
        for event, frame, size in prior.execute("SELECT event_id,id,bytes FROM frames"):
            actual = after.execute(
                "SELECT event_id,bytes FROM frames WHERE id=?", (frame,)
            ).fetchone()
            assert actual == (event, size)
            assert all(re.fullmatch(r"[a-f0-9]{32}", key) for key in (event, frame))
            relative = Path("camera_events", "ha_cem", event, frame + ".jpg")
            for path in (old / relative, current / relative):
                assert path.resolve() == path
            before = sha256((old / relative).read_bytes()).digest()
            assert before == sha256((current / relative).read_bytes()).digest()
            frame_count += 1
        assert after.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        print(
            f"Core {version}: SQLite {before_schema} to {after_schema}, "
            f"{event_count} original events and "
            f"{frame_count} original JPEG digests verified"
        )
