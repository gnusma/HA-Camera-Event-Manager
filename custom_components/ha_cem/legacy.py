"""Read-only CAM16 previews from fixed roots under HA's local media."""

import os
import re
import stat
from datetime import datetime
from pathlib import Path
from time import monotonic
from uuid import uuid4

from homeassistant.core import HomeAssistant

from .const import APP_GATEWAY
from .event_store import MAX_FRAME, jpeg_thumbnail
from .repository import RequestError

NAME = re.compile(
    r"(?P<prefix>[a-zA-Z0-9][a-zA-Z0-9_-]{0,80})_(?P<date>[0-9]{8})_"
    r"(?P<time>[0-9]{6})_0(?P<frame>[123])\.jpg\Z",
    re.IGNORECASE,
)
ROOTS = {"local": "", "camera_events": "camera_events"}
LIMIT = 2000


class LegacyPreview:
    def __init__(self, hass: HomeAssistant, *, use_gateway: bool = True) -> None:
        self.hass = hass
        self.use_gateway = use_gateway
        self.snapshots: dict[str, tuple[float, str, Path, dict]] = {}

    def _location(self, root_id: str) -> Path:
        root = self.hass.config.media_dirs.get("local")
        if not root or root_id not in ROOTS:
            raise RequestError("legacy_root_unavailable", 404)
        path = Path(root) / ROOTS[root_id]
        if not path.is_absolute():
            raise RequestError("legacy_root_unavailable", 404)
        return path

    @staticmethod
    def _scan(path: Path) -> tuple[list[dict], dict, bool]:
        if path.resolve() != path or not path.is_dir():
            raise RequestError("legacy_root_unavailable", 404)
        groups: dict[tuple[str, str], dict] = {}
        files: dict[str, tuple] = {}
        truncated = False
        with os.scandir(path) as iterator:
            for count, item in enumerate(iterator):
                if count >= LIMIT:
                    truncated = True
                    break
                match = NAME.fullmatch(item.name)
                if not match or not item.is_file(follow_symlinks=False):
                    continue
                try:
                    stamp = datetime.strptime(
                        match["date"] + match["time"], "%Y%m%d%H%M%S"
                    ).isoformat()
                    info = item.stat(follow_symlinks=False)
                except (ValueError, FileNotFoundError):
                    continue
                if not stat.S_ISREG(info.st_mode) or info.st_size > MAX_FRAME:
                    continue
                key = (match["prefix"].casefold(), stamp)
                group = groups.setdefault(
                    key,
                    {
                        "name": match["prefix"],
                        "local_timestamp": stamp,
                        "duplicates": 0,
                        "frames": {},
                    },
                )
                sequence = int(match["frame"])
                if sequence in group["frames"]:
                    group["duplicates"] += 1
                    continue
                preview = uuid4().hex
                group["frames"][sequence] = preview
                files[preview] = (
                    item.name,
                    info.st_ino,
                    info.st_dev,
                    info.st_size,
                    info.st_mtime_ns,
                )
        ordered = sorted(
            groups.values(), key=lambda row: row["local_timestamp"], reverse=True
        )
        for group in ordered:
            group["frames"] = [
                {"sequence": key, "id": entity}
                for key, entity in sorted(group["frames"].items())
            ]
        return ordered, files, truncated

    async def scan(self, root: str, actor: str) -> dict:
        if self.use_gateway and (gateway := self.hass.data.get(APP_GATEWAY)):
            return await gateway.scan(root, actor)
        path = self._location(root)
        try:
            groups, files, truncated = await self.hass.async_add_executor_job(
                self._scan, path
            )
        except OSError:
            raise RequestError("legacy_root_unavailable", 404) from None
        token = uuid4().hex
        self.snapshots = {
            key: value
            for key, value in self.snapshots.items()
            if value[0] > monotonic()
        }
        if len(self.snapshots) >= 4:
            del self.snapshots[next(iter(self.snapshots))]
        self.snapshots[token] = (monotonic() + 300, actor, path, files)
        return {
            "schema_version": 1,
            "token": token,
            "groups": groups[:100],
            "truncated": truncated or len(groups) > 100,
        }

    @staticmethod
    def _image(path: Path, entry: tuple) -> bytes:
        if path.resolve() != path:
            raise RequestError("legacy_frame_unavailable", 404)
        name, inode, device, size, mtime = entry
        folder = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        try:
            descriptor = os.open(
                name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=folder
            )
            with os.fdopen(descriptor, "rb") as stream:
                info = os.fstat(stream.fileno())
                if not stat.S_ISREG(info.st_mode) or (
                    info.st_ino,
                    info.st_dev,
                    info.st_size,
                    info.st_mtime_ns,
                ) != (inode, device, size, mtime):
                    raise RequestError("legacy_frame_unavailable", 404)
                return jpeg_thumbnail(stream.read(MAX_FRAME + 1))
        finally:
            os.close(folder)

    async def image(self, token: str, key: str, actor: str) -> bytes:
        if self.use_gateway and (gateway := self.hass.data.get(APP_GATEWAY)):
            return await gateway.image(token, key, actor)
        source = self.snapshots.get(token)
        if (
            not source
            or source[0] <= monotonic()
            or source[1] != actor
            or key not in source[3]
        ):
            raise RequestError("legacy_frame_unavailable", 404)
        try:
            return await self.hass.async_add_executor_job(
                self._image, source[2], source[3][key]
            )
        except OSError:
            raise RequestError("legacy_frame_unavailable", 404) from None
