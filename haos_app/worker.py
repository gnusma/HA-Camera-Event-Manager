"""Serve the Camera Event Manager App through authenticated HAOS Ingress."""

import asyncio
import fcntl
import json
import logging
import os
import re
import signal
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

from aiohttp import ClientSession, web

from custom_components.ha_cem.api import API_VIEWS
from custom_components.ha_cem.app_transport import exchange
from custom_components.ha_cem.event_store import UUID
from custom_components.ha_cem.models import IntegrationState
from custom_components.ha_cem.schema import MAX_BODY
from scripts.archive_backup import restore

from .smtp_delivery import SmtpConfig
from .standalone import StandaloneGateway

_LOGGER = logging.getLogger(__name__)
ASSET = Path(__file__).parents[1] / "custom_components/ha_cem/frontend/ha-cem-panel.js"
SUPERVISOR_INGRESS_PEER = "172.30.32.2"
APP_SLUG = re.compile(r"(?:local|[0-9a-f]{8})_ha_cem\Z")
INGRESS_PATH = re.compile(r"/api/hassio_ingress/[A-Za-z0-9_-]{1,128}\Z")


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


def make_web_app(gateway: StandaloneGateway) -> web.Application:
    @web.middleware
    async def authorize(request, handler):
        # Supervisor strips caller-supplied identity headers before adding its own.
        # request.remote is the transport peer; forwarded addresses are ignored.
        if request.remote != SUPERVISOR_INGRESS_PEER:
            raise web.HTTPForbidden()
        actor = request.headers.get("X-Remote-User-Id", "")
        groups = request.headers.get("X-Remote-User-Groups", "").split(",")
        if not UUID.fullmatch(actor) or "system-admin" not in groups:
            raise web.HTTPForbidden(text="Home Assistant administrator access required")
        if request.method == "POST" and request.headers.get("X-HA-CEM-Request") != "1":
            raise web.HTTPForbidden()
        request["hass_user"] = SimpleNamespace(id=actor, is_admin=True)
        response = await handler(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    app = web.Application(middlewares=[authorize], client_max_size=MAX_BODY)

    async def asset(request):
        return web.FileResponse(ASSET, headers={"Cache-Control": "no-store"})

    async def shell(request):
        prefix = request.headers.get("X-Ingress-Path", "")
        if not INGRESS_PATH.fullmatch(prefix):
            raise web.HTTPBadRequest()
        return web.Response(
            content_type="text/html",
            headers={
                "Content-Security-Policy": (
                    "default-src 'none'; script-src 'self'; "
                    "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
                    "connect-src 'self'; frame-ancestors 'self'; "
                    "base-uri 'self'; form-action 'none'"
                )
            },
            text=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Camera Event Manager</title><base href="{prefix}/">
<style>
html,body{{height:100%;margin:0;font:14px system-ui,sans-serif}}
@media(prefers-color-scheme:dark){{body{{--primary-background-color:#151515;
--primary-text-color:#eee;--card-background-color:#202020;
--secondary-background-color:#292929;--divider-color:#454545}}}}
</style>
<script type="module" src="assets/ha-cem-panel.js"></script></head>
<body><ha-cem-panel data-ingress="{prefix}"></ha-cem-panel></body></html>''',
        )

    async def status(request):
        return web.json_response(
            {
                "id": request["hass_user"].id,
                "ready": gateway.runtime is not None,
                "revision": gateway.revision,
            }
        )

    app.router.add_get("/", shell)
    app.router.add_get("/assets/ha-cem-panel.js", asset)
    app.router.add_get("/session", status)
    app.router.add_get(r"/{view:[a-z][a-z-]*}", shell)
    app.router.add_get(r"/{view:[a-z][a-z-]*}/{item:[a-f0-9]{32}}", shell)
    state = IntegrationState(active_entry_id="haos_app")

    def handle(handler):
        async def route(request):
            state.runtime = gateway.runtime
            if state.runtime is None:
                return web.json_response({"code": "core_unavailable"}, status=503)
            return await handler(request, **request.match_info)

        return route

    for view_type in API_VIEWS:
        view = view_type(state)
        for method in ("GET", "POST"):
            if handler := getattr(view, method.lower(), None):
                app.router.add_route(method, view.url, handle(handler))
    return app


async def keep_connected(gateway: StandaloneGateway, stopping: asyncio.Event):
    failures = 0
    while not stopping.is_set():
        try:
            await gateway.run()
        except Exception as error:
            failures += 1
            if failures in {1, 5} or failures % 30 == 0:
                _LOGGER.warning(
                    "Waiting for the Home Assistant API (%s)", type(error).__name__
                )
        if not stopping.is_set():
            await asyncio.sleep(min(15, 2 + failures))


def load_options(data):
    try:
        options = json.loads((data / "options.json").read_text())
        if not isinstance(options, dict) or not isinstance(
            options.get("restore_archive", False), bool
        ):
            raise ValueError
    except (OSError, ValueError):
        raise SystemExit("The App options are unavailable or invalid") from None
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
        smtp = SmtpConfig.from_options(options)
    except (ValueError, TypeError):
        raise SystemExit("Check the App's TLS SMTP options") from None
    try:
        storage = await asyncio.to_thread(
            prepare_storage,
            data,
            config / "import",
            import_backup=options.get("restore_archive", False),
        )
    except (OSError, ValueError, TypeError):
        raise SystemExit(
            "Could not stage App data. Check the migration backup and App options"
        ) from None
    origin = os.environ.get("HA_CEM_CORE_ORIGIN", "http://supervisor/core").rstrip("/")
    socket_url = os.environ.get(
        "HA_CEM_CORE_WEBSOCKET", "ws://supervisor/core/websocket"
    )
    async with ClientSession() as session:
        status, _, info = await exchange(
            session,
            "GET",
            "http://supervisor/addons/self/info",
            {"Authorization": f"Bearer {token}"},
        )
        slug = json.loads(info).get("data", {}).get("slug", "")
        if status != 200 or not APP_SLUG.fullmatch(slug):
            raise SystemExit("Supervisor did not identify the Camera Event Manager App")
        gateway = StandaloneGateway(
            session, origin, socket_url, token, storage, slug, smtp
        )
        runner = web.AppRunner(make_web_app(gateway), access_log=None)
        await runner.setup()
        site = web.TCPSite(runner, os.environ.get("HA_CEM_APP_HOST", "0.0.0.0"), 8099)
        await site.start()
        _LOGGER.info("Camera Event Manager is available through Home Assistant Ingress")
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
