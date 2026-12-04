"""Build a deterministic private-workspace copy of the manual-install ZIP."""

import argparse
import re
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo

from release_metadata import release_version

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
            member = ZipInfo(name)
            member.create_system = 3
            member.external_attr = 0o100644 << 16
            data = source.read_bytes()
            if source.suffix != ".png":
                # Git's Windows checkout settings must not affect release hashes.
                data = data.replace(b"\r\n", b"\n")
            bundle.writestr(member, data)
    with archive.open("rb") as stream:
        digest = sha256(stream.read()).hexdigest()
    archive.with_suffix(".zip.sha256").write_text(
        f"{digest}  {archive.name}\n", encoding="ascii", newline="\n"
    )
    return archive


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / ".ha-cem-dev/artifacts")
    parser.add_argument("--tag", help="Require the exact intended GitHub release tag")
    args = parser.parse_args()
    try:
        print(build(ROOT, args.out, args.tag))
    except (OSError, ValueError) as error:
        parser.exit(1, f"Could not build release: {error}\n")
