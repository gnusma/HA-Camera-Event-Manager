"""Check the standalone App boundary and authenticated SMTP message assembly."""

from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from aiohttp import web
from aiohttp.test_utils import make_mocked_request

from haos_app.smtp_delivery import SmtpConfig
from haos_app.worker import load_options, make_web_app, prepare_storage


@pytest.mark.parametrize(
    ("peer", "group", "method", "marker", "allowed"),
    [
        ("172.30.32.2", "system-admin", "GET", False, True),
        ("172.30.32.2", "system-admin", "POST", True, True),
        ("172.30.32.2", "system-admin", "POST", False, False),
        ("172.30.32.2", "system-users", "GET", False, False),
        ("172.30.32.2", "", "GET", False, False),
        ("127.0.0.1", "system-admin", "GET", False, False),
    ],
)
async def test_ingress_checks_actual_peer_admin_group_and_write_header(
    peer, group, method, marker, allowed
):
    app = make_web_app(SimpleNamespace(runtime=None, revision=0))
    user_id = "a" * 32
    headers = {
        "X-Remote-User-Id": user_id,
        "X-Remote-User-Groups": group,
        "X-Forwarded-For": "172.30.32.2",
    }
    if marker:
        headers["X-HA-CEM-Request"] = "1"
    request = make_mocked_request(
        method,
        "/session",
        headers=headers,
        app=app,
        transport=Mock(get_extra_info=Mock(return_value=(peer, 1))),
    )

    async def authorized(verified):
        assert verified["hass_user"].id == user_id
        return web.json_response({"ok": True})

    if allowed:
        response = await app.middlewares[0](request, authorized)
        assert (
            response.status == 200 and response.headers["Cache-Control"] == "no-store"
        )
    else:
        with pytest.raises(web.HTTPForbidden):
            await app.middlewares[0](request, authorized)


def test_fresh_upgrade_ignores_the_previous_import_default(tmp_path):
    (tmp_path / "options.json").write_text('{"import_backup": true}', encoding="utf-8")
    options = load_options(tmp_path)
    backup = tmp_path / "missing"
    archive = prepare_storage(
        tmp_path, backup, import_backup=options.get("restore_archive", False)
    )
    assert archive.is_dir()
    report = archive / "keep-me"
    report.write_text("existing App data", encoding="utf-8")
    assert prepare_storage(tmp_path, backup, import_backup=True) == archive
    assert report.read_text(encoding="utf-8") == "existing App data"


def test_smtp_verifies_tls_before_sending_exact_jpeg(monkeypatch):
    connection = Mock()
    connection.__enter__ = Mock(return_value=connection)
    connection.__exit__ = Mock(return_value=False)
    constructor = Mock(return_value=connection)
    monkeypatch.setattr("haos_app.smtp_delivery.smtplib.SMTP", constructor)
    smtp = SmtpConfig.from_options(
        {
            "smtp_host": "smtp.example.invalid",
            "smtp_sender": "sender@example.invalid",
            "smtp_recipient": "receiver@example.invalid",
        }
    )
    jpeg = b"\xff\xd8synthetic JPEG\xff\xd9"
    smtp.send(
        {"title": "Test", "message": "Fixture"}, [({"filename": "test.jpg"}, jpeg)]
    )
    calls = [call[0] for call in connection.mock_calls if not call[0].startswith("__")]
    assert calls == ["starttls", "send_message"]
    context = connection.starttls.call_args.kwargs["context"]
    assert context.check_hostname
    message = connection.send_message.call_args.args[0]
    (attachment,) = message.iter_attachments()
    assert attachment.get_content() == jpeg
