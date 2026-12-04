"""Serve the paired HAOS App runtime without starting a second HA server."""

import asyncio
import fcntl
import json
import logging
import os
import re
import signal
from hmac import compare_digest
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

from aiohttp import ClientSession, web

from custom_components.ha_cem.api import API_VIEWS
from custom_components.ha_cem.app_transport import ACTOR_HEADER, BRIDGE_KEY, KEY_HEADER
from custom_components.ha_cem.event_store import UUID, EventStore
from custom_components.ha_cem.models import IntegrationState
from custom_components.ha_cem.schema import MAX_BODY

from .archive_backup import restore
from .gateway import CoreGateway

_LOGGER = logging.getLogger(__name__)
ASSET = Path(__file__).parents[1] / "custom_components/ha_cem/frontend/ha-cem-panel.js"
ATTACHMENT_TOKEN = re.compile(r"[A-Za-z0-9_-]{32}\Z")


def prepare_storage(data_dir: Path, backup: Path, *, import_backup: bool) -> Path:
    installation = data_dir / "installation"
    if installation.is_dir() and not installation.is_symlink():
        return installation
    if installation.exists() or installation.is_symlink():
        raise ValueError("Invalid application data directory")
    if import_backup:
        with TemporaryDirectory(dir=data_dir) as temporary:
            staging = Path(temporary) / "installation"
            restore(backup, staging)
            staging.rename(installation)
    else:
        installation.mkdir(mode=0o700)
    return installation


def make_web_app(key: str, gateway: CoreGateway) -> web.Application:
    @web.middleware
    async def authorize(request, handler):
        supplied = request.headers.get(KEY_HEADER, "")
        if not BRIDGE_KEY.fullmatch(supplied) or not compare_digest(supplied, key):
            return web.json_response({"code": "bridge_unauthorized"}, status=401)
        if request.path.startswith("/api/ha_cem/"):
            actor = request.headers.get(ACTOR_HEADER, "")
            if not UUID.fullmatch(actor):
                return web.json_response({"code": "bridge_unauthorized"}, status=403)
            request["hass_user"] = SimpleNamespace(id=actor, is_admin=True)
        return await handler(request)

    app = web.Application(middlewares=[authorize], client_max_size=MAX_BODY)

    async def asset(request):
        return web.FileResponse(ASSET, headers={"Cache-Control": "no-store"})

    async def attachment(request):
        token = request.match_info["token"]
        runtime = gateway.runtime
        if not runtime or not ATTACHMENT_TOKEN.fullmatch(token):
            raise web.HTTPNotFound
        path = runtime.events.notifier.take_attachment(token)
        if path is None:
            raise web.HTTPNotFound
        data = await asyncio.to_thread(EventStore.read_file, path)
        return web.Response(
            body=data, content_type="image/jpeg", headers={"Cache-Control": "no-store"}
        )

    app.router.add_get("/_bridge/asset", asset, allow_head=False)
    app.router.add_get("/_bridge/attachment/{token}", attachment, allow_head=False)
    state = IntegrationState(active_entry_id="haos_app")

    def handle(handler):
        async def route(request):
            state.runtime = gateway.runtime
            if state.runtime is None:
                return web.json_response({"code": "bridge_unavailable"}, status=503)
            return await handler(request, **request.match_info)

        return route

    for view_type in API_VIEWS:
        view = view_type(state)
        for method in ("GET", "POST"):
            if handler := getattr(view, method.lower(), None):
                app.router.add_route(method, view.url, handle(handler))
    return app


async def keep_connected(gateway: CoreGateway, stopping: asyncio.Event):
    failures = 0
    while not stopping.is_set():
        try:
            await gateway.run()
        except Exception as error:
            failures += 1
            if failures in {1, 5} or failures % 30 == 0:
                _LOGGER.warning(
                    "Waiting for the paired Core bridge (%s)", type(error).__name__
                )
        if not stopping.is_set():
            await asyncio.sleep(min(15, 2 + failures))


def load_options(data):
    try:
        options = json.loads((data / "options.json").read_text())
        key = options["bridge_key"]
        if not BRIDGE_KEY.fullmatch(key):
            raise ValueError
    except (OSError, KeyError, ValueError, TypeError):
        raise SystemExit(
            "Configure the App with a 64-character hexadecimal pairing key"
        ) from None
    return options


def acquire_lock(data):
    lock = (data / "application.lock").open("a")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        lock.close()
        raise
    return lock


async def main(data, config):
    options = await asyncio.to_thread(load_options, data)
    token = os.environ.get("SUPERVISOR_TOKEN")
    if not token:
        raise SystemExit("The App requires a Supervisor token")
    try:
        storage = await asyncio.to_thread(
            prepare_storage,
            data,
            config / "import",
            import_backup=options.get("import_backup", True),
        )
    except (OSError, ValueError, TypeError):
        raise SystemExit(
            "Could not stage App data. Check the migration backup and App options"
        ) from None
    origin = os.environ.get("HA_CEM_CORE_ORIGIN", "http://supervisor/core").rstrip("/")
    socket_url = os.environ.get(
        "HA_CEM_CORE_WEBSOCKET", "ws://supervisor/core/websocket"
    )
    key = options["bridge_key"]
    async with ClientSession() as session:
        gateway = CoreGateway(session, origin, socket_url, token, key, storage)
        runner = web.AppRunner(make_web_app(key, gateway), access_log=None)
        await runner.setup()
        site = web.TCPSite(runner, os.environ.get("HA_CEM_APP_HOST", "0.0.0.0"), 8099)
        await site.start()
        _LOGGER.info(
            "Camera Event Manager App is waiting for its Home Assistant bridge"
        )
        await gateway.hass.async_start()
        stopping = asyncio.Event()
        work = asyncio.create_task(keep_connected(gateway, stopping))

        def stop():
            stopping.set()
            work.cancel()

        asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, stop)
        try:
            await work
        except asyncio.CancelledError:
            pass
        finally:
            await runner.cleanup()
            await gateway.hass.async_stop()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    data = Path(os.environ.get("HA_CEM_APP_DATA", "/data")).resolve()
    config = Path(os.environ.get("HA_CEM_APP_CONFIG", "/config")).resolve()
    with acquire_lock(data):
        asyncio.run(main(data, config))
