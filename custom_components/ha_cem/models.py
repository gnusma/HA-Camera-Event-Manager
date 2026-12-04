"""Small process-local state; durable configuration belongs to config entries."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, TypedDict

if TYPE_CHECKING:
    from .app_bridge import AppLink
    from .runtime import Runtime


@dataclass(slots=True)
class IntegrationState:
    """Track ownership without retaining devices, users or credentials."""

    active_entry_id: str | None = None
    runtime: Runtime | None = None
    app: AppLink | None = None


class FoundationStatus(TypedDict):
    """Versioned read-only response; no installation-specific information."""

    schema_version: int
    integration_version: str
    milestone: str
    monitoring_available: bool
