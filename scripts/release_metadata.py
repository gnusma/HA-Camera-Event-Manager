"""Version agreement checks shared by local packaging and portable CI tests."""

import ast
import json
import re
from pathlib import Path

VERSION_PATTERN = re.compile(r"(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)")


def app_release_version(root: Path) -> str:
    config = (root / "haos_app/config.yaml.in").read_text(encoding="utf-8")
    versions = re.findall(r"(?m)^version: (\S+)$", config)
    if len(versions) != 1 or not VERSION_PATTERN.fullmatch(versions[0]):
        raise ValueError(
            "The App manifest requires one numeric MAJOR.MINOR.PATCH version"
        )
    return versions[0]


def release_version(root: Path) -> str:
    component = root / "custom_components/ha_cem"
    manifest = json.loads((component / "manifest.json").read_text(encoding="utf-8"))
    package = json.loads((root / "frontend/package.json").read_text(encoding="utf-8"))
    lock = json.loads((root / "frontend/package-lock.json").read_text(encoding="utf-8"))
    constants = {
        node.targets[0].id: node.value.value
        for node in ast.parse((component / "const.py").read_text(encoding="utf-8")).body
        if isinstance(node, ast.Assign)
        and len(node.targets) == 1
        and isinstance(node.targets[0], ast.Name)
        and isinstance(node.value, ast.Constant)
    }
    version = manifest["version"]
    if not isinstance(version, str) or not VERSION_PATTERN.fullmatch(version):
        raise ValueError(
            "The manifest must contain a numeric MAJOR.MINOR.PATCH version"
        )
    if any(
        candidate != version
        for candidate in (
            constants.get("VERSION"),
            package["version"],
            lock["version"],
            lock["packages"][""]["version"],
        )
    ):
        raise ValueError("Runtime, manifest and frontend versions must match")
    marketplace = json.loads((root / "hacs.json").read_text(encoding="utf-8"))
    if marketplace["homeassistant"] != constants.get("MIN_HA_VERSION"):
        raise ValueError("Marketplace and runtime Home Assistant minimums must match")
    return version
