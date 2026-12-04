"""Prepare a synthetic Core development instance only inside this workspace."""

import argparse
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    """Never accept arbitrary config roots or copy installation data."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", choices=["2026.10.4", "2026.12.0"])
    args = parser.parse_args()
    if sys.platform != "linux" or str(ROOT).startswith("/mnt/"):
        raise SystemExit("Prepare Core runtime configs in a Linux filesystem worktree")
    managed = ROOT / ".ha-cem-dev"
    config = managed / f"core-{args.version}"
    if managed.is_symlink() or config.is_symlink():
        raise SystemExit("Refusing a linked disposable configuration root")
    if config.exists():
        raise SystemExit("Disposable configuration already exists; nothing overwritten")
    config.mkdir(parents=True)
    (config / "DISPOSABLE_ONLY").write_text("HA-CEM Disposable M0\n")
    (config / "configuration.yaml").write_text(
        "# Synthetic development instance; no default_config or discovery.\n"
        "homeassistant:\n"
        "  name: HA-CEM Disposable M0\n"
        "  latitude: 0\n  longitude: 0\n  elevation: 0\n"
        "  time_zone: UTC\n  unit_system: metric\n  country: US\n"
        "http:\n  server_host: 127.0.0.1\n  server_port: 18123\n"
        "frontend:\nconfig:\napi:\nlogger:\n  default: warning\n"
    )
    storage = config / ".storage"
    storage.mkdir()
    # Test-environment fixture only. Skip Core's optional cloud integrations and
    # analytics onboarding; create the actual owner via HA's native user API.
    (storage / "onboarding").write_text(
        json.dumps(
            {
                "version": 4,
                "minor_version": 1,
                "key": "onboarding",
                "data": {"done": ["core_config", "integration", "analytics"]},
            }
        )
    )
    shutil.copytree(
        ROOT / "custom_components" / "ha_cem",
        config / "custom_components" / "ha_cem",
        ignore=shutil.ignore_patterns("__pycache__", "*.pyc"),
    )
    print(f"Prepared synthetic Core {args.version} configuration; no server started")


if __name__ == "__main__":
    main()
