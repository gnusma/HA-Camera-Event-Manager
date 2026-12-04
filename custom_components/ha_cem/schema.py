"""Versioned declarative draft schemas. M1 never admits active profiles."""

from typing import Any

import probatio as vol

SCHEMA_VERSION = 1
MAX_DRAFTS = 200
MAX_BODY = 65_536


def text(limit: int = 120):
    """Bound every user-controlled string; no executable expressions."""
    return vol.All(str, vol.Length(max=limit))


def number(low: int, high: int):
    """Accept only integers within a documented range."""

    def integer(value):
        if type(value) is not int:
            raise vol.Invalid("Expected an integer")
        return value

    return vol.All(integer, vol.Range(min=low, max=high))


REF = vol.Schema(
    {
        vol.Required("id"): vol.All(text(160), vol.Match(r"^(registry:|state:).+")),
        vol.Required("entity_id"): vol.All(
            text(255), vol.Match(r"^[a-z0-9_]+\.[a-z0-9_]+$")
        ),
    }
)
REFS = vol.All([REF], vol.Length(max=200))
IDS = vol.All([text(255)], vol.Length(max=100))
POWER = vol.In(["unknown", "mains", "battery", "solar"])
CONNECTION = vol.In(["unknown", "local_direct", "local_hub", "cloud", "hybrid"])
PRESETS = [
    "Custom",
    "Single Camera Security",
    "Entrance/Doorbell",
    "Perimeter Group",
    "Garage Security",
    "Technical Monitoring",
]
RECORD_ID = vol.All(str, vol.Match(r"^[a-f0-9]{32}$"))
REVISION = number(0, 2**31 - 1)
RULE_MODE = vol.In(["disabled", "evaluate", "maintenance", "operate"])
LIBRARY_REF = vol.Schema(
    {
        vol.Required("id"): RECORD_ID,
        vol.Required("revision"): number(1, 2**31 - 1),
    }
)
TIME = vol.All(str, vol.Match(r"^(?:|(?:[01][0-9]|2[0-3]):[0-5][0-9])\Z"))
WINDOW = vol.Schema(
    {
        vol.Optional("start", default=""): TIME,
        vol.Optional("end", default=""): TIME,
    }
)
ONE_REF = vol.All([REF], vol.Length(max=1))
POWER_STATUS = vol.Schema(
    {
        vol.Optional("sleep", default=list): ONE_REF,
        vol.Optional("battery", default=list): ONE_REF,
        vol.Optional("charging", default=list): ONE_REF,
        vol.Optional("solar", default=list): ONE_REF,
        vol.Optional("stale_seconds", default=86400): number(60, 604800),
        vol.Optional("warning", default=30): number(1, 100),
        vol.Optional("critical", default=15): number(0, 99),
    }
)
CAMERA = vol.Schema(
    {
        vol.Required("ref"): REF,
        vol.Required("capture"): REF,
        vol.Required("live"): REF,
        vol.Optional("power", default="unknown"): POWER,
        vol.Optional("connection", default="unknown"): CONNECTION,
        vol.Optional("wake_allowed", default=False): bool,
        vol.Optional("frame_override", default=0): number(0, 10),
        vol.Optional("request_budget", default=0): number(0, 120),
        vol.Optional("request_warning_percent", default=80): number(1, 100),
        vol.Optional("power_status", default=dict): POWER_STATUS,
        vol.Optional("source_config"): LIBRARY_REF,
    }
)
TRIGGER = vol.Schema(
    {
        vol.Optional("ref"): REF,
        vol.Optional("kind", default="state"): vol.In(
            ["state", "numeric", "attribute", "event", "bus"]
        ),
        vol.Optional("label", default=""): text(),
        vol.Optional("event_type", default=""): vol.Any(
            "", vol.All(text(64), vol.Match(r"^[a-z][a-z0-9_]*$"))
        ),
        vol.Optional("from_value", default=""): text(255),
        vol.Optional("to_value", default=""): text(255),
        vol.Optional("attribute", default=""): text(120),
        vol.Optional("duration", default=0): number(0, 86400),
        vol.Optional("threshold", default=""): vol.Any(
            "", vol.All(text(32), vol.Match(r"^-?\d+(\.\d+)?$"))
        ),
        vol.Optional("comparison", default="above"): vol.In(["above", "below"]),
        vol.Optional("camera_ids", default=list): IDS,
    }
)
MAPPING = vol.Schema(
    {
        vol.Required("destination_id"): text(255),
        vol.Required("device_id"): text(160),
        vol.Optional("platform", default="unknown"): vol.In(
            ["unknown", "android", "ios", "other"]
        ),
    }
)
PROFILE = vol.Schema(
    {
        vol.Optional("schema_version", default=1): number(1, 1),
        vol.Optional("enabled", default=False): vol.All(bool, vol.In([False])),
        vol.Optional("name", default=""): text(),
        vol.Optional("description", default=""): text(2000),
        vol.Optional("site", default=""): text(),
        vol.Optional("area_id", default=""): text(160),
        vol.Optional("group", default=""): text(),
        vol.Optional("preset", default="Custom"): vol.In(PRESETS),
        vol.Optional("mode", default="quick"): vol.In(["quick", "advanced"]),
        vol.Optional("cameras", default=list): vol.All([CAMERA], vol.Length(max=64)),
        vol.Optional("primary_camera_id", default=""): text(160),
        vol.Optional("recipient_plan"): LIBRARY_REF,
        vol.Optional("entities", default=list): REFS,
        vol.Optional("triggers", default=dict): vol.Schema(
            {
                vol.Optional("mode", default="ANY"): vol.In(["ANY", "ALL"]),
                vol.Optional("mapping", default="all"): vol.In(
                    ["all", "related", "explicit"]
                ),
                vol.Optional("window", default=30): number(1, 3600),
                vol.Optional("items", default=list): vol.All(
                    [TRIGGER], vol.Length(max=100)
                ),
            }
        ),
        vol.Optional("conditions", default=dict): vol.Schema(
            {
                vol.Optional("operator", default="AND"): vol.In(["AND", "OR"]),
                vol.Optional("start", default=""): vol.Any(
                    "", vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$")
                ),
                vol.Optional("end", default=""): vol.Any(
                    "", vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$")
                ),
                vol.Optional("days", default=list): vol.All(
                    [number(0, 6)], vol.Length(max=7)
                ),
                vol.Optional("entities", default=list): REFS,
                vol.Optional("state", default=""): text(255),
                vol.Optional("states", default=dict): vol.All(
                    {text(160): text(255)}, vol.Length(max=200)
                ),
                vol.Optional("debounce", default=2): number(0, 3600),
                vol.Optional("cooldown", default=60): number(0, 86400),
                vol.Optional("camera_cooldown", default=60): number(0, 86400),
                vol.Optional("unavailable", default="block"): vol.In(["block", "warn"]),
            }
        ),
        vol.Optional("capture", default=dict): vol.Schema(
            {
                vol.Optional("method", default="native"): vol.In(
                    ["native", "existing_script", "unsupported"]
                ),
                vol.Optional("script", default=list): vol.All([REF], vol.Length(max=1)),
                vol.Optional("script_filename_field", default="filename"): vol.All(
                    text(40), vol.Match(r"^[a-z][a-z0-9_]*$")
                ),
                vol.Optional("script_camera_field", default=""): vol.Any(
                    "", vol.All(text(40), vol.Match(r"^[a-z][a-z0-9_]*$"))
                ),
                vol.Optional("frames", default=3): number(1, 10),
                vol.Optional("offsets", default=lambda: [1, 3, 6]): vol.All(
                    [number(0, 300)], vol.Length(min=1, max=10)
                ),
                vol.Optional("timeout", default=10): number(1, 120),
                vol.Optional("retries", default=1): number(0, 3),
                vol.Optional("parallel", default=True): bool,
                vol.Optional("image", default="last_valid"): vol.In(
                    ["last_valid", "first_valid"]
                ),
            }
        ),
        vol.Optional("storage", default=dict): vol.Schema(
            {
                vol.Optional("root_id", default="managed_default"): "managed_default",
                vol.Optional("retention_days", default=30): number(0, 3650),
                vol.Optional("average_jpeg_kb", default=250): number(1, 20000),
                vol.Optional("events_per_day", default=20): number(0, 100000),
                vol.Optional("quota_mb", default=0): number(0, 10_000_000),
            }
        ),
        vol.Optional("notifications", default=dict): vol.Schema(
            {
                vol.Optional("mode", default="push"): vol.In(
                    ["push", "email", "both", "archive"]
                ),
                vol.Optional("recipients", default=list): IDS,
                vol.Optional("email_recipients", default=list): IDS,
                vol.Optional("manual_targets", default=list): vol.All(
                    [vol.All(text(255), vol.Match(r"^notify\.[a-z0-9_]+$"))],
                    vol.Length(max=20),
                ),
                vol.Optional("mappings", default=list): vol.All(
                    [MAPPING], vol.Length(max=100)
                ),
                vol.Optional("template", default="cam16_classic"): "cam16_classic",
                vol.Optional("title", default="{camera_name} - {event_name}"): text(
                    255
                ),
                vol.Optional(
                    "message",
                    default=(
                        "{event_name} | {actual_saved_count} snapshots saved "
                        "| {local_time}"
                    ),
                ): text(1000),
                vol.Optional("progressive", default=False): bool,
                vol.Optional("quiet", default=dict): WINDOW,
                vol.Optional("quiet_exempt", default=list): IDS,
                vol.Optional("tag_mode", default="event"): vol.In(["event", "camera"]),
                vol.Optional("delivery", default="group"): vol.In(
                    ["group", "per_camera"]
                ),
                vol.Optional("email_attachments", default="all"): vol.In(
                    ["all", "last", "inline", "links"]
                ),
                vol.Optional("email_limit_mb", default=10): number(1, 25),
                vol.Optional("pause_hours", default=4): number(1, 24),
                vol.Optional("pause_channel", default="both"): vol.In(
                    ["both", "push", "email"]
                ),
                vol.Optional("pause_scope", default="profile"): vol.In(
                    ["profile", "camera", "sensor", "group", "site", "global"]
                ),
            }
        ),
        vol.Optional("health", default=dict): vol.Schema(
            {
                vol.Optional("enabled", default=False): bool,
                vol.Optional("entities", default=list): REFS,
                vol.Optional("hosts", default=list): vol.All([REF], vol.Length(max=16)),
                vol.Optional("providers", default=list): vol.All(
                    [REF], vol.Length(max=16)
                ),
                vol.Optional("offline_seconds", default=120): number(30, 86400),
                vol.Optional("recovery", default=True): bool,
                vol.Optional("alerts", default=False): bool,
                vol.Optional("battery_alerts", default=False): bool,
                vol.Optional("quiet", default=dict): WINDOW,
                vol.Optional("maintenance", default=dict): WINDOW,
                vol.Optional("recipients", default=list): IDS,
            }
        ),
        vol.Optional("actions", default=list): vol.All([REF], vol.Length(max=20)),
    }
)
SETTINGS = vol.Schema(
    {
        vol.Optional("pause_hours", default=4): number(1, 24),
        vol.Optional("retention_days", default=30): number(1, 3650),
        vol.Optional("offline_seconds", default=120): number(30, 86400),
        vol.Optional("power", default="unknown"): POWER,
        vol.Optional("connection", default="unknown"): CONNECTION,
        vol.Optional("mode", default="quick"): vol.In(["quick", "advanced"]),
    }
)
LIBRARY_ITEM = vol.Schema(
    {
        vol.Optional("id"): RECORD_ID,
        vol.Optional("revision", default=0): REVISION,
        vol.Required("kind"): vol.In(["camera", "recipient"]),
        vol.Required("name"): vol.All(text(), vol.Length(min=1)),
        vol.Required("value"): dict,
    }
)


def library_item(value: dict[str, Any]) -> dict[str, Any]:
    result = LIBRARY_ITEM(value)
    if not result["name"].strip():
        raise vol.Invalid("Name required")
    if result["kind"] == "camera":
        result["value"] = CAMERA(result["value"])
    else:
        result["value"] = PROFILE({"notifications": result["value"]})["notifications"]
    return result


RULE_CONTENT = vol.Schema(
    {
        vol.Required("profile"): PROFILE,
        vol.Required("draft_revision"): number(1, 2**31 - 1),
        vol.Required("mode"): RULE_MODE,
    }
)
STORED_RULE = RULE_CONTENT.extend(
    {
        vol.Required("id"): RECORD_ID,
        vol.Required("revision"): number(1, 2**31 - 1),
        vol.Required("updated_at"): text(40),
        vol.Required("previous"): vol.Any(None, RULE_CONTENT),
    }
)


def sample_value(value):
    """Keep replay literals simple and finite."""
    if value is None or type(value) in (str, bool, int, float):
        if len(str(value)) <= 255:
            return value
    raise vol.Invalid("Expected a bounded scalar")


ATTRIBUTES = vol.All({text(120): sample_value}, vol.Length(max=16))
REPLAY = vol.Schema(
    {
        vol.Required("profile"): PROFILE,
        vol.Optional("start", default=""): text(40),
        vol.Optional("until", default=60): number(0, 86400),
        vol.Optional("conditions", default=dict): vol.All(
            {text(160): vol.Any(None, text(255))}, vol.Length(max=200)
        ),
        vol.Required("signals"): vol.All(
            [
                {
                    vol.Required("trigger"): number(1, 100),
                    vol.Optional("at", default=0): number(0, 86400),
                    vol.Optional("before", default=None): vol.Any(None, text(255)),
                    vol.Optional("after", default=None): vol.Any(None, text(255)),
                    vol.Optional("before_attributes", default=dict): ATTRIBUTES,
                    vol.Optional("after_attributes", default=dict): ATTRIBUTES,
                }
            ],
            vol.Length(min=1, max=64),
        ),
    }
)
SAVE_DRAFT = vol.Schema(
    {
        vol.Optional("id"): vol.All(str, vol.Match(r"^[a-f0-9]{32}$")),
        vol.Optional("revision", default=0): number(0, 2**31 - 1),
        vol.Optional("step", default=1): number(1, 12),
        vol.Optional("is_template", default=False): bool,
        vol.Required("profile"): PROFILE,
    }
)


def references(profile: dict[str, Any]) -> list[dict[str, str]]:
    """Gather entity references for validation without evaluating a rule."""
    return (
        [
            ref
            for camera in profile["cameras"]
            for ref in (camera["ref"], camera["capture"], camera["live"])
        ]
        + profile["entities"]
        + [
            trigger["ref"]
            for trigger in profile["triggers"]["items"]
            if "ref" in trigger
        ]
        + profile["conditions"]["entities"]
        + profile["capture"]["script"]
        + profile["health"]["entities"]
        + profile["health"]["hosts"]
        + profile["health"]["providers"]
        + [
            ref
            for camera in profile["cameras"]
            for role in ("sleep", "battery", "charging", "solar")
            for ref in camera["power_status"][role]
        ]
        + profile["actions"]
    )
