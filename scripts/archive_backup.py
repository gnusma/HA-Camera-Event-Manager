"""Back up a stopped Camera Event Manager runtime or restore it into a new directory."""

import argparse
import json
import os
import re
import shutil
import sqlite3
import sys
from contextlib import closing
from hashlib import file_digest
from pathlib import Path

STORE = Path(".storage/ha_cem.configuration")
DATABASE = Path(".storage/ha_cem_events/events.sqlite3")
MEDIA = DATABASE.parent / "camera_events/ha_cem"
MANIFEST = Path("ha-cem-backup.json")
UUID = re.compile(r"[0-9a-f]{32}")


def regular(path: Path) -> Path:
    if path.resolve() != path or not path.is_file():
        raise ValueError(f"Missing, linked or non-regular file: {path.name}")
    return path


def database_at(root: Path) -> sqlite3.Connection:
    path = regular(root / DATABASE)
    for suffix in ("-wal", "-shm", "-journal"):
        companion = path.with_name(path.name + suffix)
        if companion.exists() or companion.is_symlink():
            regular(companion)
    connection = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)
    connection.execute("PRAGMA trusted_schema=OFF")
    return connection


def files(root: Path) -> list[Path]:
    with closing(database_at(root)) as conn:
        if conn.execute("PRAGMA user_version").fetchone()[0] != 3:
            raise ValueError("Expected archive schema 3")
        if conn.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise ValueError("Archive database failed its integrity check")
        if conn.execute("PRAGMA foreign_key_check").fetchone() is not None:
            raise ValueError("Archive contains invalid references")
        if conn.execute(
            "SELECT 1 FROM cleanup_items WHERE outcome='pending' LIMIT 1"
        ).fetchone():
            raise ValueError("Resume pending retention cleanup before backing up")
        paths = [DATABASE]
        configuration = root / STORE
        if configuration.exists() or configuration.is_symlink():
            regular(configuration)
            paths.append(STORE)
        for event_id, frame_id, size in conn.execute(
            "SELECT event_id,id,bytes FROM frames ORDER BY event_id,id"
        ):
            if not UUID.fullmatch(event_id) or not UUID.fullmatch(frame_id):
                raise ValueError("Archive contains an invalid frame reference")
            path = MEDIA / event_id / f"{frame_id}.jpg"
            if regular(root / path).stat().st_size != size:
                raise ValueError("An indexed frame has an unexpected size")
            paths.append(path)
    return paths


def checksum(path: Path) -> str:
    with regular(path).open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def copy(source: Path, destination: Path, relative: Path) -> None:
    target = destination / relative
    target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with regular(source / relative).open("rb") as old, target.open("xb") as new:
        shutil.copyfileobj(old, new)
    target.chmod(0o600)


def check_locations(source: Path, destination: Path) -> None:
    if (
        source.resolve() != source
        or destination.resolve() != destination
        or destination.is_relative_to(source)
        or source.is_relative_to(destination)
    ):
        raise ValueError("Use separate absolute paths without symbolic links")


def backup(source: Path, destination: Path) -> None:
    import fcntl

    check_locations(source, destination)
    regular(source / "configuration.yaml")
    with regular(source / ".ha_run.lock").open("rb") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError("Stop the Home Assistant Linux instance first") from None
        backup_files(source, destination)


def backup_app(source: Path, destination: Path) -> None:
    import fcntl

    check_locations(source, destination)
    with regular(source / "application.lock").open("rb") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise ValueError("Stop the Camera Event Manager App first") from None
        backup_files(source / "installation", destination)


def backup_files(source: Path, destination: Path) -> None:
    paths = files(source)
    destination.mkdir(mode=0o700)
    target = destination / DATABASE
    target.parent.mkdir(mode=0o700, parents=True)
    with closing(database_at(source)) as old, closing(sqlite3.connect(target)) as new:
        old.backup(new)
        new.execute("PRAGMA journal_mode=DELETE")
    target.chmod(0o600)
    for path in paths:
        if path != DATABASE:
            copy(source, destination, path)
    manifest = {
        "format": 1,
        "sha256": {path.as_posix(): checksum(destination / path) for path in paths},
    }
    with (destination / MANIFEST).open("x", encoding="utf-8") as stream:
        json.dump(manifest, stream, indent=2)
        stream.write("\n")
    (destination / MANIFEST).chmod(0o600)


def restore(source: Path, destination: Path) -> None:
    check_locations(source, destination)
    manifest = json.loads(regular(source / MANIFEST).read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or manifest.get("format") != 1:
        raise ValueError("Unsupported backup format")
    hashes = manifest.get("sha256")
    if not isinstance(hashes, dict) or hashes.get(DATABASE.as_posix()) != checksum(
        source / DATABASE
    ):
        raise ValueError("Archive database checksum mismatch")
    paths = files(source)
    if hashes != {path.as_posix(): checksum(source / path) for path in paths}:
        raise ValueError("Backup file list or checksum mismatch")
    destination.mkdir(mode=0o700)
    for path in paths:
        copy(source, destination, path)
    if hashes != {path.as_posix(): checksum(destination / path) for path in paths}:
        raise ValueError("Staged restore checksum mismatch")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    commands = {"backup": backup, "backup-app": backup_app, "restore": restore}
    parser.add_argument("operation", choices=commands)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    if sys.platform != "linux":
        parser.exit(1, "Run this tool on the Linux HA host or in Linux WSL.\n")
    os.umask(0o077)
    try:
        commands[args.operation](args.source, args.destination)
        print(f"HA-CEM {args.operation} verified: {args.destination}")
    except (OSError, sqlite3.Error, TypeError, ValueError) as error:
        parser.exit(1, f"HA-CEM {args.operation} failed: {error}\n")
