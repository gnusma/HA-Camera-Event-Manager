"""Bounded HTTP transport shared by the Core bridge and HAOS worker."""

import re

from aiohttp import ClientError, ClientSession, ClientTimeout

from .repository import RequestError

KEY_HEADER = "X-HA-CEM-Bridge-Key"
ACTOR_HEADER = "X-HA-CEM-Actor"
BRIDGE_KEY = re.compile(r"[0-9a-f]{64}\Z")
PROTOCOL = 1
MAX_RESPONSE = 24 * 1024 * 1024
SAFE_HEADERS = {"Content-Type", "Content-Disposition", "Cache-Control"}


async def exchange(
    session: ClientSession, method: str, url: str, headers, *, deadline=35, **options
):
    """Return a bounded response without redirects or forwarded credentials."""
    try:
        async with session.request(
            method,
            url,
            headers=headers,
            allow_redirects=False,
            timeout=ClientTimeout(total=deadline, connect=5),
            **options,
        ) as response:
            payload = bytearray()
            async for chunk in response.content.iter_chunked(64 * 1024):
                payload.extend(chunk)
                if len(payload) > MAX_RESPONSE:
                    raise RequestError("bridge_response_too_large", 502)
            return (
                response.status,
                {
                    key: value
                    for key in SAFE_HEADERS
                    if (value := response.headers.get(key))
                },
                bytes(payload),
            )
    except TimeoutError:
        raise
    except ClientError:
        raise RequestError("bridge_unavailable", 503) from None
