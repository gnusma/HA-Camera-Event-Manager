"""Build deterministic integration, HAOS App, and App repository archives."""

import argparse
import json
import re
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo

from release_metadata import VERSION_PATTERN, app_release_version, release_version

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = Path("custom_components/ha_cem")
REQUIRED = {
    Path("__init__.py"),
    Path("manifest.json"),
    Path("strings.json"),
    Path("services.yaml"),
    Path("translations/en.json"),
    Path("LICENSE"),
    Path("THIRD_PARTY_NOTICES.txt"),
    Path("frontend/ha-cem-panel.js"),
    Path("brand/icon.png"),
}
MODULE = re.compile(r"[a-z_]+\.py\Z")


def write_checksum(archive: Path) -> None:
    digest = sha256(archive.read_bytes()).hexdigest()
    archive.with_suffix(".zip.sha256").write_text(
        f"{digest}  {archive.name}\n", encoding="ascii", newline="\n"
    )


def write_member(bundle: ZipFile, name: str, data: bytes) -> None:
    member = ZipInfo(name)
    member.create_system = 3
    member.external_attr = 0o100644 << 16
    bundle.writestr(member, data)


def build(root: Path, output: Path, tag: str | None = None) -> Path:
    version = release_version(root)
    if tag is not None and tag != version:
        raise ValueError(f"Expected release tag {version}")
    package = root / PACKAGE
    names = REQUIRED | {
        Path(entry.name) for entry in package.iterdir() if MODULE.fullmatch(entry.name)
    }
    files = []
    for name in sorted(names, key=lambda member: member.as_posix()):
        source = package / name
        if source.resolve() != source or not source.is_file():
            raise ValueError(f"Missing or linked package member {name.as_posix()}")
        files.append(((PACKAGE / name).as_posix(), source))
    output.mkdir(parents=True, exist_ok=True)
    archive = output / f"ha-cem-{version}.zip"
    with ZipFile(archive, "w") as bundle:
        for name, source in files:
            data = source.read_bytes()
            if source.suffix != ".png":
                # Git's Windows checkout settings must not affect release hashes.
                data = data.replace(b"\r\n", b"\n")
            write_member(bundle, name, data)
    write_checksum(archive)
    return archive


def build_haos_app(root: Path, integration: Path, output: Path, version: str) -> Path:
    """Stage a local Supervisor App with the same verified integration source."""
    integration_version = release_version(root)
    app = root / "haos_app"
    config = (app / "config.yaml.in").read_bytes().replace(b"\r\n", b"\n")
    config, changes = re.subn(
        rb"(?m)^version: [^\r\n]+$", f"version: {version}".encode(), config
    )
    if changes != 1:
        raise ValueError("Expected one App version in the manifest template")
    archive = output / f"ha-cem-haos-app-{version}.zip"
    with ZipFile(integration) as source, ZipFile(archive, "w") as bundle:
        for path in source.namelist():
            data = source.read(path)
            if version != integration_version:
                # The worker reports the App version. The bridge ZIP keeps its version.
                if path == f"{PACKAGE.as_posix()}/const.py":
                    line = f'VERSION = "{integration_version}"\n'.encode()
                    if line not in data:
                        raise ValueError("Expected the source version in const.py")
                    data = data.replace(line, f'VERSION = "{version}"\n'.encode(), 1)
                elif path == f"{PACKAGE.as_posix()}/manifest.json":
                    manifest = json.loads(data)
                    manifest["version"] = version
                    data = (json.dumps(manifest, indent=2) + "\n").encode()
            write_member(bundle, f"ha_cem/{path}", data)
        write_member(
            bundle,
            "ha_cem/icon.png",
            source.read("custom_components/ha_cem/brand/icon.png"),
        )
        write_member(bundle, "ha_cem/config.yaml", config)
        for name, path in {
            "Dockerfile": app / "Dockerfile",
            "translations/en.yaml": app / "translations/en.yaml",
            "worker/worker.py": app / "worker.py",
            "worker/gateway.py": app / "gateway.py",
            "worker/standalone.py": app / "standalone.py",
            "worker/smtp_delivery.py": app / "smtp_delivery.py",
            "scripts/archive_backup.py": root / "scripts/archive_backup.py",
        }.items():
            write_member(
                bundle, f"ha_cem/{name}", path.read_bytes().replace(b"\r\n", b"\n")
            )
    write_checksum(archive)
    return archive


def build_app_repository(root: Path, app: Path, output: Path, version: str) -> Path:
    """Produce a clean GitHub App repository tree from the tested App ZIP."""
    archive = output / f"ha-cem-app-repository-{version}.zip"
    with ZipFile(app) as source, ZipFile(archive, "w") as bundle:
        for name, path in {
            "README.md": root / "haos_app/STORE_README.md",
            "LICENSE": root / "LICENSE",
            "repository.yaml": root / "haos_app/repository.yaml.in",
            "ha_cem/CHANGELOG.md": root / "CHANGELOG.md",
            "ha_cem/DOCS.md": root / "haos_app/STORE_README.md",
        }.items():
            write_member(bundle, name, path.read_bytes().replace(b"\r\n", b"\n"))
        for name in source.namelist():
            write_member(bundle, name, source.read(name))
    write_checksum(archive)
    return archive


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / ".ha-cem-dev/artifacts")
    parser.add_argument("--tag", help="Require the exact intended GitHub release tag")
    parser.add_argument(
        "--haos-app",
        action="store_true",
        help="Also build the HAOS App and its Git repository ZIPs",
    )
    parser.add_argument("--app-version", help="Override only the App version")
    args = parser.parse_args()
    if args.app_version and (
        not args.haos_app or not VERSION_PATTERN.fullmatch(args.app_version)
    ):
        parser.error(
            "--app-version requires --haos-app and a numeric MAJOR.MINOR.PATCH version"
        )
    try:
        integration = build(ROOT, args.out, args.tag)
        print(integration)
        if args.haos_app:
            baseline = app_release_version(ROOT)
            version = args.app_version or baseline
            if tuple(map(int, version.split("."))) < tuple(
                map(int, baseline.split("."))
            ):
                raise ValueError(
                    f"This App source requires version {baseline} or newer"
                )
            app = build_haos_app(ROOT, integration, args.out, version)
            print(app)
            print(build_app_repository(ROOT, app, args.out, version))
    except (OSError, ValueError) as error:
        parser.exit(1, f"Could not build release: {error}\n")
