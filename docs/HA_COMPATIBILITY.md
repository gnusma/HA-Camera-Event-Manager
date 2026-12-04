# Home Assistant compatibility investigation

Checked 2026-12-03 against official version-tagged Core source and official
documentation. Source/API presence does not establish a working installation.
Production version, deployment type and device capabilities were not inspected.

## Version targets

| Target | Reason | Python | Actual runtime result |
| --- | --- | --- | --- |
| Core 2026.10.4, tested minimum | Available `pytest-homeassistant-custom-component==0.13.375` pins this exact Core release | >=3.14.2; tested 3.14.4 | PASS: 7 fixture tests, actual browser and process restart |
| Core 2026.12.0, stable target | Current stable version from PyPI, cross-checked against official release notes | >=3.14.2; tested 3.14.4 | PASS: actual browser and process restart |
| Earlier or newer versions | No compatibility promise | Not assessed | NOT RUN |

Official metadata: [minimum Core pyproject](https://github.com/home-assistant/core/blob/2026.10.4/pyproject.toml),
[stable Core pyproject](https://github.com/home-assistant/core/blob/2026.12.0/pyproject.toml),
[2026.12 release](https://www.home-assistant.io/blog/2026/12/02/release-202612/),
[HA PyPI metadata](https://pypi.org/pypi/homeassistant/json),
[fixture package metadata](https://pypi.org/pypi/pytest-homeassistant-custom-component/0.13.375/json).
Do not install that fixture package together with a forced 2026.12.0 pin: its
dependency declaration is incompatible. Stable browser acceptance uses a
separate WSL Core environment and does not import pytest fixtures.

## Implemented M0 API checks

| API | Verified contract and use | Evidence |
| --- | --- | --- |
| Config flow / config entry | GUI `ConfigFlow`, version/minor, unique ID, `single_config_entry`; async setup/unload | [Config flow docs](https://developers.home-assistant.io/docs/config_entries_config_flow_handler/), [2026.12 config entries](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/config_entries.py) |
| Native panel | Await `panel_custom.async_register_panel`; `frontend_url_path`, `webcomponent_name`, `module_url`, title/icon, `require_admin`, `config_panel_domain`, `embed_iframe=False` exist in both tags | [Minimum registrar](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/components/panel_custom/__init__.py), [stable registrar](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/panel_custom/__init__.py), [custom panel docs](https://contributors.home-assistant.io/frontend/custom-ui/panel/) |
| Panel lifecycle | Callback `frontend.async_panel_exists` / `async_remove_panel`; `get_panels` filters non-admin users | [Minimum frontend](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/components/frontend/__init__.py), [stable frontend](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/frontend/__init__.py) |
| Static asset | Await `hass.http.async_register_static_paths([StaticPathConfig(...)])`; exact file only, not a media directory | [Migration docs](https://developers.home-assistant.io/blog/2024/06/18/async_register_static_paths/), [minimum server](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/components/http/server.py), [stable server](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/http/server.py) |
| HTTP auth | `HomeAssistantView`, default HA auth, explicit `requires_auth=True`; `@require_admin` checks authenticated user's admin flag | [Minimum decorator](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/components/http/decorators.py), [stable decorator](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/http/decorators.py), [view implementation](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/http.py) |
| Schema library | Target Core uses `probatio` rather than older `voluptuous` examples; empty GUI form uses Core's current library | [Minimum config flow source](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/config_entries.py), [stable config flow source](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/config_entries.py) |

The asset route and read-only view are process-scoped because no supported route
unregister API was found in the inspected server/view interfaces. No private
registration dictionaries are modified. Entry unload removes the sidebar and
deactivates the status API; restart removes all old process routes.

## M0 investigation of APIs for later milestones

- Passive discovery: `entity_registry.async_get(hass)` and
  `async_entries_for_device(..., include_disabled_entities=True)` plus
  `device_registry.async_get(hass)` are present in both tags. Include every
  same-device domain and label relationship suggestions separately in M1.
  [Entity registry source](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/entity_registry.py),
  [device registry source](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/device_registry.py),
  [registry docs](https://developers.home-assistant.io/docs/device_registry_index/).
- Service discovery: `hass.services.async_services()` is present in both tags.
  It enumerates registered actions without invoking them. It cannot certify
  phone platform, delivery or JPEG attachment support.
  [Core service registry](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/core.py).
- WebSocket: HA authenticates the connection; custom commands still need explicit
  authorization and schema validation. M0 uses HTTP only, so no custom command
  registration/unregistration is needed.
  [Official command guide](https://developers.home-assistant.io/docs/frontend/extending/websocket-api/).
- Media attachments: official Companion docs recommend protected
  `/media/local/...` resources, using authentication headers supplied by the app.
  This is not a guarantee of HA-CEM event-level authorization or exact-event
  navigation. M0 serves no JPEGs, signed links or media endpoint.
  [Attachment docs](https://companion.home-assistant.io/docs/notifications/notification-attachments/).
- Deep links: the custom panel contract supplies `route.prefix` / `route.path`;
  M0 routes only the foundation and Wizard preview. Companion URI actions and
  `entityId:` navigation require actual Android/LAN/tunnel tests in M3.
  [Actionable notifications](https://companion.home-assistant.io/docs/notifications/actionable-notifications/).
- Mobile sidebar toggle: the native menu component emits `hass-toggle-menu`;
  the M0 narrow-screen button uses the same bubbling/composed event.
  [Official frontend component](https://github.com/home-assistant/frontend/blob/dev/src/components/ha-menu-button.ts)
  (development-branch source inspection, followed by passing browser checks on both targets).
- SMTP, Imou, Reolink, Android, Cloudflare and physical camera behavior are
  **UNVERIFIED**. No support is inferred from docs, schema checks or mock objects.

## Local environment result

The host is Windows. The initial bundled Python 3.12.14 was insufficient and WSL
was absent. After the user's explicit WSL authorization and installation, live
checks found WSL 3.0.5.0 / kernel 6.18.58.1-1. A dedicated `HA-CEM-M0` Ubuntu
26.04.1 distribution supplies Python 3.14.4. Separate venvs and actual Core
development instances now pass M0 tests. Docker/container and HA OS remain
untested. Store live Core configs on the WSL Linux filesystem: this host's
Windows-mounted config failed HA's `os.fchmod` persistence calls. Node 24.22.3
and Chromium 159.0.8154.6 run the frontend/browser checks. Native build tools and
the exact frontend/Assist metadata libraries were installed in the dedicated
distro. FFmpeg and libturbojpeg remain unavailable; Core emits optional camera
warnings and no capture/media compatibility is claimed. No production service
or hardware was modified. Both disposable HA processes were stopped after tests.
See [disposable procedure](M0_ACCEPTANCE.md) and [progress](../PROGRESS.md).

## M1 API and runtime verification

| Contract | Implementation and evidence |
| --- | --- |
| Entity and device registry | Enumerate all entity entries and states. Iterate `registry.devices` directly and use `DeviceEntry.config_entry_id`. Resolve entity registry IDs through `async_get`. Verified in both installed releases and in the native browser tests. [Minimum device registry](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/helpers/device_registry.py), [stable device registry](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/device_registry.py), [stable entity registry](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/entity_registry.py). |
| Areas, labels and registered actions | Read the registry collections and HA service names. Mobile App registration and notify action discovery establish different facts. [Area registry](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/area_registry.py), [label registry](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/label_registry.py), [Core service registry](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/core.py). |
| Change events | Use `hass.bus.async_listen` for registry, service and state changes. Native panel subscribes through the authenticated HA connection. A synthetic registry rename refreshed the open panel and preserved the selected UUID. [HA event bus](https://contributors.home-assistant.io/core/internals/events/). |
| Private storage | Use `Store(..., private=True)` with awaited load and save. Both actual Core processes reopened the same configured entry and returned identical saved draft data after restart. [Minimum Store](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/helpers/storage.py), [stable Store](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/storage.py). |
| Native panel and auth | Reused the M0 native panel registrar and admin HTTP decorators. Both versions passed the full M1 GUI and reload/removal, then the restart and resume checks. |

These results cover the two WSL Core versions and their bundled frontends.
Android Companion, LAN, Cloudflare, HA OS, containers and real device or
notification providers remain NOT RUN. See [M1 verification](M1_ACCEPTANCE.md).

## M2 event and storage compatibility

Core 2026.10.4 and 2026.12.0 passed the native Wizard replay, passive evaluation
of an actual synthetic HA bus event, maintenance and restart checks. One
`EVENT_STATE_CHANGED` callback handles old and new state snapshots. Exact
bus event subscriptions use `hass.bus.async_listen` and its unsubscribe
callback. The fixture suite exercises state and event-entity semantics using
synthetic states. The persisted evaluation rule and mode use the same HA
Store helper as M1. No actual provider behavior is inferred.
[Minimum Core event bus](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/core.py),
[stable Core event bus](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/core.py),
[HA event bus documentation](https://contributors.home-assistant.io/core/internals/events/).

## M3 camera, SMTP and Companion interfaces

| Interface | Verified contract and limit |
| --- | --- |
| Native snapshots | Both Core targets use `camera.async_get_image(hass, entity_id, timeout=...)` and return image bytes. Synthetic native entities accepted event-time requests and produced validated JPEGs. [Stable Core camera source](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/camera/__init__.py). |
| Existing scripts | A selected script is invoked as its exact registered HA script action with an owned output filename. The fixture action writes a generated JPEG. The original CAM16 script and vendor endpoints were not accessed. |
| SMTP | `smtp.send_message` targets a configured `notify` entity and resolves `attachments[].media_source`. Both installed versions expose `PlayMedia.path` for local reads. An isolated certificate-verified TLS mailbox receives and checks the actual MIME output. [Minimum media models](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/components/media_source/models.py), [SMTP docs](https://www.home-assistant.io/integrations/smtp/). |
| Companion | Android URI actions and same-instance authenticated image requests have source evidence. Browser tests open both exact event links and inspect the captured CAM16 payload. Physical Android receipt, image rendering, LAN and Cloudflare app navigation are NOT RUN. [Companion URI actions](https://companion.home-assistant.io/docs/notifications/actionable-notifications/), [Android implementation](https://github.com/home-assistant/android/blob/main/app/src/main/kotlin/io/homeassistant/companion/android/notifications/MessagingManager.kt). |

Imou and Reolink device access, event-associated alarm media, firmware behavior
and actual wake counts remain unverified. The current lab exercises the
generic power policy with synthetic devices only.

## M4 archive interfaces

| Interface | Contract |
| --- | --- |
| Daily retention | `async_track_time_change` invokes a local-time callback with a datetime and returns an unsubscribe. The runtime removes the callback on unload. [Minimum](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/helpers/event.py), [stable](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/helpers/event.py). |
| Local legacy roots | Read `hass.config.media_dirs["local"]`, the same mapping HA's local media source uses. Request fields identify fixed approved roots. [Minimum](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/components/media_source/local_source.py), [stable](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/components/media_source/local_source.py). |
| Private file operations | Keep WAL SQLite work and image I/O on HA's executor. Cleanup uses Unix descriptor-relative `os.open`, `os.stat` and `os.unlink`. Test with Linux-local HA configs. [Python filesystem APIs](https://docs.python.org/3/library/os.html). |

## M5 passive health interfaces

Reuse registered entity references and `hass.states.get`. Data age uses
`State.last_reported`, including unchanged reports. The fallback rereads
configured in-memory states without a global `state_reported` listener.
HA handles notify and camera services through the selected existing
integrations. Real device, battery and provider behavior remains
environment-specific. [HA state report API](https://contributors.home-assistant.io/blog/2024/03/20/state_reported_timestamp/),
[minimum Core state implementation](https://github.com/home-assistant/core/blob/2026.10.4/homeassistant/core.py),
[stable Core state implementation](https://github.com/home-assistant/core/blob/2026.12.0/homeassistant/core.py).
