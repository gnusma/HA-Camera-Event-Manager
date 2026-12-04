"""Verify disposable TLS mailbox JPEG attachments against exact indexed events."""

import argparse
import re
import sqlite3
from contextlib import closing
from email import policy
from email.parser import BytesParser
from pathlib import Path

root = Path(__file__).resolve().parents[1] / ".ha-cem-dev"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("version", choices=["2026.10.4", "2026.12.0"])
version = parser.parse_args().version
config = root / f"core-{version}"
if (config / "DISPOSABLE_ONLY").read_text().strip() != "HA-CEM Disposable M0":
    raise SystemExit("Disposable instance marker required")
store = config / ".storage" / "ha_cem_events"
matches = 0
attachments = 0
with closing(
    sqlite3.connect(f"{(store / 'events.sqlite3').as_uri()}?mode=ro", uri=True)
) as db:
    for path in (root / "m3-smtp").glob("*.eml"):
        mail = BytesParser(policy=policy.default).parsebytes(path.read_bytes())
        body = mail.get_body(preferencelist=("plain",))
        if not body:
            continue
        match = re.search(r"/ha-cem/event/([a-f0-9]{32})", body.get_content())
        if not match:
            continue
        event_id = match.group(1)
        indexed = {
            frame_id: size
            for frame_id, size in db.execute(
                "SELECT id,bytes FROM frames WHERE event_id=?", (event_id,)
            )
        }
        if not indexed:
            continue
        images = [
            part for part in mail.walk() if part.get_content_type() == "image/jpeg"
        ]
        if len(images) != len(indexed):
            raise SystemExit(
                "Message attachment count does not match the fixture event"
            )
        for part in images:
            frame_id = Path(part.get_filename() or "").stem
            if frame_id not in indexed:
                raise SystemExit("Unexpected attachment identity")
            jpeg = (
                store / "camera_events" / "ha_cem" / event_id / f"{frame_id}.jpg"
            ).read_bytes()
            if len(jpeg) != indexed[frame_id] or part.get_payload(decode=True) != jpeg:
                raise SystemExit("Decoded MIME image differs from the indexed JPEG")
        matches += 1
        attachments += len(images)
if matches < 3:
    raise SystemExit("Insufficient delivered fixture messages")
print(
    f"Core {version}: {matches} TLS messages and "
    f"{attachments} byte-identical MIME JPEGs"
)
