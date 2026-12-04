"""Versioned configuration with serialized atomic HA Store writes."""

import asyncio
from collections.abc import Callable
from copy import deepcopy
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

import probatio as vol
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .schema import (
    MAX_DRAFTS,
    PROFILE,
    RULE_CONTENT,
    SAVE_DRAFT,
    SETTINGS,
    STORED_RULE,
    library_item,
    number,
)


class RequestError(Exception):
    """Safe structured errors, with no user input or secrets in messages."""

    def __init__(self, code: str, status: int = 400) -> None:
        self.code, self.status = code, status


class DraftRepository:
    """Keep editable drafts separate from committed evaluation profiles."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.store = Store(hass, 1, "ha_cem.configuration", private=True)
        self.lock = asyncio.Lock()
        self.closed = False
        self.data: dict[str, Any] = {
            "schema_version": 1,
            "drafts": {},
            "rules": {},
            "library": {},
            "settings": {"revision": 0, "values": SETTINGS({})},
        }

    async def async_load(self) -> None:
        data = await self.store.async_load()
        if data is not None:
            if (
                not isinstance(data, dict)
                or type(data.get("schema_version")) is not int
                or data["schema_version"] != 1
            ):
                raise RequestError("unsupported_store_version", 503)
            try:
                if (
                    not isinstance(data["drafts"], dict)
                    or len(data["drafts"]) > MAX_DRAFTS
                ):
                    raise ValueError
                for key, draft in data["drafts"].items():
                    if (
                        not isinstance(draft, dict)
                        or type(draft.get("schema_version")) is not int
                        or draft["schema_version"] != 1
                    ):
                        raise ValueError
                    validated = SAVE_DRAFT(
                        {
                            name: draft[name]
                            for name in (
                                "id",
                                "revision",
                                "step",
                                "is_template",
                                "profile",
                            )
                        }
                    )
                    if key != validated["id"] or validated["revision"] < 1:
                        raise ValueError
                    for field in ("created_at", "updated_at"):
                        if datetime.fromisoformat(draft[field]).tzinfo is None:
                            raise ValueError
                    draft.update(validated)
                number(0, 2**31 - 1)(data["settings"]["revision"])
                data["settings"]["values"] = SETTINGS(data["settings"]["values"])
                rules = data.setdefault("rules", {})
                library = data.setdefault("library", {})
                if not isinstance(rules, dict) or not isinstance(library, dict):
                    raise ValueError
                if len(rules) > MAX_DRAFTS or len(library) > MAX_DRAFTS:
                    raise ValueError
                for key, rule in rules.items():
                    rules[key] = STORED_RULE(rule)
                    if key != rule["id"] or key not in data["drafts"]:
                        raise ValueError
                for key, item in library.items():
                    library[key] = library_item(item)
                    if key != item["id"] or item["revision"] < 1:
                        raise ValueError
            except (KeyError, AttributeError, TypeError, ValueError, vol.Invalid):
                raise RequestError("invalid_store", 503) from None
            self.data = data

    def ensure_open(self) -> None:
        if self.closed:
            raise RequestError("not_loaded", 503)

    def listing(self) -> dict[str, Any]:
        self.ensure_open()
        return {
            "schema_version": 1,
            "drafts": [
                {
                    key: deepcopy(draft[key])
                    for key in (
                        "id",
                        "revision",
                        "step",
                        "is_template",
                        "created_at",
                        "updated_at",
                    )
                }
                | {
                    "name": draft["profile"]["name"],
                    "group": draft["profile"]["group"],
                    "site": draft["profile"]["site"],
                    "enabled": False,
                    "camera_count": len(draft["profile"]["cameras"]),
                }
                for draft in sorted(
                    self.data["drafts"].values(),
                    key=lambda row: row["updated_at"],
                    reverse=True,
                )
            ],
        }

    def get(self, draft_id: str) -> dict[str, Any]:
        self.ensure_open()
        if draft_id not in self.data["drafts"]:
            raise RequestError("not_found", 404)
        return deepcopy(self.data["drafts"][draft_id])

    async def _commit(self, data: dict[str, Any]) -> None:
        try:
            await self.store.async_save(data)
        except Exception:
            raise RequestError("storage_failed", 503) from None
        self.data = data

    async def save(self, payload: dict[str, Any]) -> dict[str, Any]:
        payload = SAVE_DRAFT(payload)
        async with self.lock:
            self.ensure_open()
            draft_id = payload.get("id")
            if draft_id:
                old = self.get(draft_id)
                if payload["revision"] != old["revision"]:
                    raise RequestError("revision_conflict", 409)
            else:
                if payload["revision"] != 0:
                    raise RequestError("revision_conflict", 409)
                if len(self.data["drafts"]) >= MAX_DRAFTS:
                    raise RequestError("draft_limit", 409)
                old = None
                draft_id = uuid4().hex
            now = datetime.now(UTC).isoformat()
            profile = payload["profile"]
            # Deduplicate selected identities, never enable a registry entity.
            profile["entities"] = list(
                {ref["id"]: ref for ref in profile["entities"]}.values()
            )
            if len({camera["ref"]["id"] for camera in profile["cameras"]}) != len(
                profile["cameras"]
            ):
                raise RequestError("duplicate_camera")
            draft = {
                **payload,
                "schema_version": 1,
                "id": draft_id,
                "revision": old["revision"] + 1 if old else 1,
                "created_at": old["created_at"] if old else now,
                "updated_at": now,
            }
            data = deepcopy(self.data)
            data["drafts"][draft_id] = draft
            await self._commit(data)
            return deepcopy(draft)

    async def delete(self, draft_id: str, revision: int) -> None:
        async with self.lock:
            self.ensure_open()
            if self.get(draft_id)["revision"] != revision:
                raise RequestError("revision_conflict", 409)
            if draft_id in self.data["rules"]:
                raise RequestError("rule_exists", 409)
            data = deepcopy(self.data)
            del data["drafts"][draft_id]
            await self._commit(data)

    def records(self, kind: str) -> list[dict]:
        self.ensure_open()
        return deepcopy(list(self.data[kind].values()))

    async def commit_rule(
        self,
        draft_id: str,
        revision: int,
        draft_revision: int,
        mode: str,
        operation: str,
        validate: Callable[[dict], None],
    ) -> dict:
        async with self.lock:
            self.ensure_open()
            draft = self.get(draft_id)
            old = self.data["rules"].get(draft_id)
            if revision != (old["revision"] if old else 0):
                raise RequestError("revision_conflict", 409)
            if operation == "apply":
                if draft["revision"] != draft_revision:
                    raise RequestError("revision_conflict", 409)
                if draft["is_template"]:
                    raise RequestError("template_cannot_be_a_rule", 409)
                content = {
                    "profile": draft["profile"],
                    "draft_revision": draft_revision,
                    "mode": mode,
                }
            else:
                if not old:
                    raise RequestError("not_found", 404)
                base = old["previous"] if operation == "restore" else old
                if not base:
                    raise RequestError("no_previous_revision", 409)
                content = {key: base[key] for key in ("profile", "draft_revision")}
                content["mode"] = "disabled" if operation == "restore" else mode
            if operation == "apply" or content["mode"] in {"evaluate", "operate"}:
                validate(content["profile"])
            previous = old["previous"] if old else None
            if old and operation in {"apply", "restore"}:
                previous = RULE_CONTENT(
                    {key: old[key] for key in ("profile", "draft_revision", "mode")}
                )
            rule = STORED_RULE(
                {
                    **content,
                    "id": draft_id,
                    "revision": revision + 1,
                    "updated_at": datetime.now(UTC).isoformat(),
                    "previous": previous,
                }
            )
            data = deepcopy(self.data)
            data["rules"][draft_id] = rule
            await self._commit(data)
            return deepcopy(rule)

    async def delete_record(self, kind: str, key: str, revision: int) -> None:
        async with self.lock:
            self.ensure_open()
            current = self.data[kind].get(key)
            if not current:
                raise RequestError("not_found", 404)
            if current["revision"] != revision:
                raise RequestError("revision_conflict", 409)
            data = deepcopy(self.data)
            del data[kind][key]
            await self._commit(data)

    async def save_library(self, item: dict) -> dict:
        value = library_item(item)
        async with self.lock:
            self.ensure_open()
            key = value.get("id")
            current = self.data["library"].get(key)
            if key and not current:
                raise RequestError("not_found", 404)
            if current and value["kind"] != current["kind"]:
                raise RequestError("immutable_resource_kind", 409)
            if value["revision"] != (current["revision"] if current else 0):
                raise RequestError("revision_conflict", 409)
            if not current and len(self.data["library"]) >= MAX_DRAFTS:
                raise RequestError("library_limit", 409)
            value.update(id=key or uuid4().hex, revision=value["revision"] + 1)
            data = deepcopy(self.data)
            data["library"][value["id"]] = value
            await self._commit(data)
            return deepcopy(value)

    async def settings(self, revision: int, values: dict[str, Any]) -> dict[str, Any]:
        values = SETTINGS(values)
        async with self.lock:
            self.ensure_open()
            if revision != self.data["settings"]["revision"]:
                raise RequestError("revision_conflict", 409)
            data = deepcopy(self.data)
            data["settings"] = {"revision": revision + 1, "values": values}
            await self._commit(data)
            return deepcopy(data["settings"])

    def defaults(self) -> dict[str, Any]:
        values = self.data["settings"]["values"]
        return PROFILE(
            {
                "mode": values["mode"],
                "storage": {"retention_days": values["retention_days"]},
                "notifications": {"pause_hours": values["pause_hours"]},
                "health": {"offline_seconds": values["offline_seconds"]},
            }
        )

    async def close(self) -> None:
        async with self.lock:
            self.closed = True
