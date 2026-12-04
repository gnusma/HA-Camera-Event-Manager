"""Gracefully stop only the exact, marked WSL development Core process."""

import argparse
import os
import signal
import sys
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("version", choices=["2026.10.4", "2026.12.0"])
version = parser.parse_args().version
root = Path(__file__).resolve().parents[1]
config = root / ".ha-cem-dev" / f"core-{version}"
if (
    sys.platform != "linux"
    or str(root).startswith("/mnt/")
    or config.is_symlink()
    or (config / "DISPOSABLE_ONLY").read_text().strip() != "HA-CEM Disposable M0"
):
    raise SystemExit("Use the marked Linux disposable worktree only")
matched = []
for path in Path("/proc").glob("[0-9]*/cmdline"):
    try:
        args = path.read_bytes().split(b"\0")
    except (OSError, PermissionError):
        continue
    if b"homeassistant" in args and str(config).encode() in args:
        matched.append(int(path.parent.name))
if len(matched) > 1:
    raise SystemExit("Unexpected duplicate Core processes; inspect before stopping")
for pid in matched:
    os.kill(pid, signal.SIGTERM)
print(f"Disposable Core {version}: SIGTERM sent to {len(matched)} exact process(es)")
