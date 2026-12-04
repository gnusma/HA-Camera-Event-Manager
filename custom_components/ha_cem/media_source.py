"""Private, one-use connector from HA SMTP to an indexed event JPEG."""

from pathlib import Path

from homeassistant.components.media_source import (
    MediaSource,
    MediaSourceError,
    MediaSourceItem,
    PlayMedia,
    Unresolvable,
)
from homeassistant.core import HomeAssistant

from .const import DOMAIN


async def async_get_media_source(hass: HomeAssistant) -> MediaSource:
    return AttachmentSource(hass)


class AttachmentSource(MediaSource):
    name = "Camera Event Manager mail attachments"

    def __init__(self, hass: HomeAssistant) -> None:
        super().__init__(DOMAIN)
        self.hass = hass

    async def async_browse_media(self, item: MediaSourceItem):
        raise MediaSourceError("Private mail attachments are not browsable")

    async def async_resolve_media(self, item: MediaSourceItem) -> PlayMedia:
        state = self.hass.data.get(DOMAIN)
        if state and state.active_entry_id and state.app:
            path = state.app.attachments.pop(item.identifier, None)
            if path is None or item.target_media_player is not None:
                raise Unresolvable("Attachment unavailable")
            return PlayMedia("", "image/jpeg", path=path)
        runtime = state.runtime if state and state.active_entry_id else None
        if not runtime or not runtime.active or item.target_media_player is not None:
            raise Unresolvable("Attachment unavailable")
        path: Path | None = runtime.events.notifier.take_attachment(item.identifier)
        if path is None:
            raise Unresolvable("Attachment unavailable")
        # SMTP consumes the filesystem path internally. No URL can play it.
        return PlayMedia("", "image/jpeg", path=path)
