"""Update only the named, stopped Linux disposable HA development instance."""

import argparse
import shutil
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("version", choices=["2026.10.4", "2026.12.0"])
parser.add_argument("--milestone", choices=["M1", "M2", "M3", "M4", "M5"], default="M1")
args = parser.parse_args()
version = args.version
if sys.platform != "linux" or str(root).startswith("/mnt/"):
    raise SystemExit("Use the Linux filesystem worktree")
config = root / ".ha-cem-dev" / f"core-{version}"
if (
    config.is_symlink()
    or (config / "DISPOSABLE_ONLY").read_text().strip() != "HA-CEM Disposable M0"
):
    raise SystemExit("Disposable configuration marker mismatch")
for path in Path("/proc").glob("[0-9]*/cmdline"):
    try:
        command = path.read_bytes().split(b"\0")
    except (OSError, PermissionError):
        continue
    if b"homeassistant" in command and str(config).encode() in command:
        raise SystemExit("Stop the matching disposable HA process before updating code")
target = config / "custom_components" / "ha_cem"
if target.is_symlink():
    raise SystemExit("Refusing a linked integration directory")
previous = {"M1": "m0", "M2": "m1", "M3": "m2", "M4": "m3", "M5": "m4"}[args.milestone]
backup = root / ".ha-cem-dev" / f"{previous}-code-backup-{version}"
if target.exists() and not backup.exists():
    shutil.copytree(
        target, backup, ignore=shutil.ignore_patterns("__pycache__", "*.pyc")
    )
if args.milestone in {"M2", "M3", "M4", "M5"}:
    store = config / ".storage/ha_cem.configuration"
    previous_store = root / ".ha-cem-dev" / f"{previous}-store-backup-{version}"
    if store.is_file() and not previous_store.exists():
        shutil.copy2(store, previous_store)
if args.milestone in {"M4", "M5"}:
    source = config / ".storage/ha_cem_events"
    archive = root / ".ha-cem-dev" / f"{previous}-archive-backup-{version}"
    if source.is_dir() and not archive.exists():
        pending = archive.with_name(archive.name + ".pending")
        # Refuse an incomplete previous backup rather than publishing it.
        pending.mkdir(mode=0o700)
        database = source / "events.sqlite3"
        with (
            closing(sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)) as old,
            closing(sqlite3.connect(pending / database.name)) as saved,
        ):
            expected = 1 if args.milestone == "M4" else 2
            if old.execute("PRAGMA user_version").fetchone()[0] != expected:
                raise SystemExit(f"Expected schema {expected} before first upgrade")
            old.backup(saved)
        media = source / "camera_events"
        if media.exists():
            shutil.copytree(media, pending / media.name, symlinks=True)
        pending.rename(archive)
shutil.copytree(
    root / "custom_components/ha_cem",
    target,
    dirs_exist_ok=True,
    ignore=shutil.ignore_patterns("__pycache__", "*.pyc"),
)
shutil.copytree(
    root / "tests/fixtures/ha_cem_fixture",
    config / "custom_components/ha_cem_fixture",
    dirs_exist_ok=True,
    ignore=shutil.ignore_patterns("__pycache__", "*.pyc"),
)
print(
    f"Updated disposable Core {version} to {args.milestone} with the synthetic fixture"
)
