"""Synthetic camera entities using the actual HA camera image contract."""

from io import BytesIO

from homeassistant.components.camera import Camera
from homeassistant.helpers.device_registry import DeviceInfo
from PIL import Image


def jpeg(index: int) -> bytes:
    output = BytesIO()
    with Image.new("RGB", (96, 64), (index % 256, (index * 17) % 256, 96)) as image:
        image.save(output, "JPEG")
    return output.getvalue()


async def async_setup_entry(hass, entry, async_add_entities):
    async_add_entities(
        [SyntheticCamera(key) for key in ("gate", "gate_substream", "yard")]
    )


class SyntheticCamera(Camera):
    _attr_should_poll = False

    def __init__(self, key: str) -> None:
        super().__init__()
        self._attr_unique_id = key
        self._attr_name = f"Synthetic {key.replace('_', ' ').title()}"
        self._attr_device_info = DeviceInfo(
            identifiers={("ha_cem_fixture", "hub" if key == "yard" else "camera")}
        )

    async def async_camera_image(self, width=None, height=None):
        state = self.hass.data["ha_cem_fixture"]
        counts = state["capture_calls"]
        index = counts.get(self.unique_id, 0) + 1
        counts[self.unique_id] = index
        return await self.hass.async_add_executor_job(
            jpeg, index + (90 if self.unique_id == "yard" else 0)
        )
