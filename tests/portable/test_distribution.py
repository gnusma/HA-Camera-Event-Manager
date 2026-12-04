"""Distribution checks only; these tests do not simulate Home Assistant."""

import ast
import json
import struct
import subprocess
import sys
from hashlib import file_digest
from pathlib import Path
from zipfile import ZipFile

from scripts.release_metadata import app_release_version, release_version

ROOT = Path(__file__).resolve().parents[2]
INTEGRATION = ROOT / "custom_components" / "ha_cem"
BRAND_ICON = INTEGRATION / "brand" / "icon.png"


def test_installable_distribution_metadata_and_english_translations():
    """Prevent a package with missing flow labels or bundled assets."""
    manifest = json.loads((INTEGRATION / "manifest.json").read_text())
    marketplace = json.loads((ROOT / "hacs.json").read_text())
    assert release_version(ROOT) == manifest["version"]
    strings = json.loads((INTEGRATION / "strings.json").read_text())
    english = json.loads((INTEGRATION / "translations/en.json").read_text())
    assert manifest["domain"] == INTEGRATION.name
    assert manifest["config_flow"] is True
    assert manifest["single_config_entry"] is True
    assert {"frontend", "http", "panel_custom"} <= set(manifest["dependencies"])
    assert manifest["requirements"] == []
    assert manifest["issue_tracker"].endswith("/issues")
    assert marketplace["name"] == manifest["name"]
    assert not marketplace.get("content_in_root", False)
    assert not marketplace.get("zip_release", False)
    assert not BRAND_ICON.is_symlink()
    icon = BRAND_ICON.read_bytes()
    assert icon[:8] == b"\x89PNG\r\n\x1a\n" and icon[12:16] == b"IHDR"
    assert struct.unpack_from("!II", icon, 16) == (256, 256)
    assert strings == english
    assert strings["config"]["step"]["user"]["description"]
    asset = INTEGRATION / "frontend/ha-cem-panel.js"
    assert asset.is_file(), "Build frontend before packaging or running this check"
    assert asset.stat().st_size > 1000
    assert b"ha-cem-panel" in asset.read_bytes()
    notices = (INTEGRATION / "THIRD_PARTY_NOTICES.txt").read_text()
    assert "BSD 3-Clause License" in notices
    assert "Google LLC" in notices


def test_distribution_has_no_generated_secrets_or_media():
    """Keep captured media and generated data out of the installable folder."""
    forbidden = {".jpg", ".jpeg", ".png", ".db", ".sqlite", ".sqlite3", ".log"}
    for path in INTEGRATION.rglob("*"):
        assert path == BRAND_ICON or path.suffix.lower() not in forbidden, str(path)
        assert path.name not in {"secrets.yaml", ".env", ".storage"}


def test_python_sources_parse_and_never_introduce_dynamic_code_execution():
    """Keep dynamic execution out and SQLite confined to the event store."""
    for path in INTEGRATION.rglob("*.py"):
        source = path.read_text(encoding="utf-8")
        tree = ast.parse(source, filename=str(path))
        compile(tree, str(path), "exec")
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
                assert node.func.id not in {"eval", "exec", "__import__"}, str(path)
            if isinstance(node, ast.Import):
                assert not any(n.name == "subprocess" for n in node.names)
                if any(n.name == "sqlite3" for n in node.names):
                    assert path.name == "event_store.py"


def test_lockfile_matches_declared_frontend_dependencies():
    """Require exact direct versions and portable public registry URLs."""
    package = json.loads((ROOT / "frontend/package.json").read_text())
    lock = json.loads((ROOT / "frontend/package-lock.json").read_text())
    for section in ("dependencies", "devDependencies"):
        assert lock["packages"][""][section] == package[section]
        for name, version in package[section].items():
            assert lock["packages"][f"node_modules/{name}"]["version"] == version
    for item in lock["packages"].values():
        if "resolved" in item:
            assert item["resolved"].startswith("https://registry.npmjs.org/")


def test_release_package_is_numbered_and_repeatable(tmp_path):
    version = release_version(ROOT)
    app_version = app_release_version(ROOT)
    command = [sys.executable, str(ROOT / "scripts/build-release.py")]
    first, second = tmp_path / "first", tmp_path / "second"
    for output in (first, second):
        subprocess.run(
            [*command, "--out", str(output), "--tag", version, "--haos-app"],
            check=True,
            capture_output=True,
        )
    name = f"ha-cem-{version}.zip"
    archive = first / name
    assert archive.read_bytes() == (second / name).read_bytes()
    with archive.open("rb") as stream:
        digest = file_digest(stream, "sha256").hexdigest()
    assert (first / f"{name}.sha256").read_text() == f"{digest}  {name}\n"
    with ZipFile(archive) as bundle:
        paths = bundle.namelist()
        assert paths == sorted(paths)
        assert bundle.testzip() is None
        assert all(path.startswith("custom_components/ha_cem/") for path in paths)
        assert (
            json.loads(bundle.read("custom_components/ha_cem/manifest.json"))["version"]
            == version
        )
        assert bundle.read("custom_components/ha_cem/brand/icon.png") == (
            BRAND_ICON.read_bytes()
        )
        license_text = (ROOT / "LICENSE").read_text(encoding="utf-8")
        assert (INTEGRATION / "LICENSE").read_text(encoding="utf-8") == license_text
        assert bundle.read("custom_components/ha_cem/LICENSE").decode() == license_text
        app_name = f"ha-cem-haos-app-{app_version}.zip"
        app_archive = first / app_name
        assert app_archive.read_bytes() == (second / app_name).read_bytes()
        with app_archive.open("rb") as stream:
            app_digest = file_digest(stream, "sha256").hexdigest()
        assert (
            first / f"{app_name}.sha256"
        ).read_text() == f"{app_digest}  {app_name}\n"
        with ZipFile(app_archive) as app:
            assert app.testzip() is None
            assert all(member.startswith("ha_cem/") for member in app.namelist())
            config = app.read("ha_cem/config.yaml").decode()
            assert f"version: {app_version}\n" in config
            assert "ports:" not in config and "bridge_key:" not in config
            assert "ingress: true" in config and "panel_admin: true" in config
            assert "restore_archive: false" in config and "import_backup:" not in config
            assert "ha_cem/worker/worker.py" in app.namelist()
            assert "ha_cem/worker/standalone.py" in app.namelist()
            assert "ha_cem/scripts/archive_backup.py" in app.namelist()
            for path in paths:
                if path.endswith(("/const.py", "/manifest.json")):
                    continue
                assert app.read(f"ha_cem/{path}") == bundle.read(path)
    repository_name = f"ha-cem-app-repository-{app_version}.zip"
    repository = first / repository_name
    assert repository.read_bytes() == (second / repository_name).read_bytes()
    with repository.open("rb") as stream:
        repository_digest = file_digest(stream, "sha256").hexdigest()
    assert (first / f"{repository_name}.sha256").read_text() == (
        f"{repository_digest}  {repository_name}\n"
    )
    with ZipFile(repository) as store, ZipFile(first / app_name) as app:
        assert store.testzip() is None
        assert b"https://github.com/gnusma/HA-Camera-Event-Manager-Apps" in store.read(
            "repository.yaml"
        )
        assert {"README.md", "LICENSE", "ha_cem/DOCS.md"} <= set(store.namelist())
        for path in app.namelist():
            assert store.read(path) == app.read(path)
    rejected = subprocess.run(
        [*command, "--out", str(tmp_path / "bad"), "--tag", "24db242"],
        check=False,
        capture_output=True,
    )
    assert rejected.returncode == 1
    assert not (tmp_path / "bad").exists()


def test_app_only_update_keeps_the_bridge_archive(tmp_path):
    bridge_version = release_version(ROOT)
    major, minor, patch = (int(part) for part in app_release_version(ROOT).split("."))
    app_version = f"{major}.{minor}.{patch + 1}"
    command = [sys.executable, str(ROOT / "scripts/build-release.py")]
    original, update = tmp_path / "original", tmp_path / "update"
    subprocess.run([*command, "--out", str(original)], check=True, capture_output=True)
    subprocess.run(
        [
            *command,
            "--out",
            str(update),
            "--tag",
            bridge_version,
            "--haos-app",
            "--app-version",
            app_version,
        ],
        check=True,
        capture_output=True,
    )
    bridge_name = f"ha-cem-{bridge_version}.zip"
    assert (original / bridge_name).read_bytes() == (update / bridge_name).read_bytes()
    with ZipFile(update / f"ha-cem-app-repository-{app_version}.zip") as app:
        assert f"version: {app_version}\n" in app.read("ha_cem/config.yaml").decode()
        package = "ha_cem/custom_components/ha_cem"
        constants = app.read(f"{package}/const.py").decode()
        manifest = json.loads(app.read(f"{package}/manifest.json"))
        assert f'VERSION = "{app_version}"\n' in constants
        assert manifest["version"] == app_version
