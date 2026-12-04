"""Loopback TLS mailbox for disposable HA fixtures. Never relays email."""

import asyncio
import ssl
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1] / ".ha-cem-dev" / "m3-smtp"
LIMIT = 28 * 1024 * 1024


async def handle(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    async def reply(data: bytes) -> None:
        writer.write(data + b"\r\n")
        await writer.drain()

    mail = recipient = False
    try:
        await reply(b"220 localhost synthetic mail")
        async with asyncio.timeout(30):
            while line := await reader.readline():
                command = line.strip().upper()
                if command.startswith((b"EHLO ", b"HELO ")):
                    await reply(b"250-localhost\r\n250 SIZE 29360128")
                elif command == b"NOOP":
                    await reply(b"250 OK")
                elif command == b"RSET":
                    mail = recipient = False
                    await reply(b"250 OK")
                elif command.startswith(b"MAIL FROM:<FIXTURE@EXAMPLE.INVALID>"):
                    mail, recipient = True, False
                    await reply(b"250 OK")
                elif command == b"RCPT TO:<SINK@EXAMPLE.INVALID>" and mail:
                    recipient = True
                    await reply(b"250 OK")
                elif command == b"DATA" and recipient:
                    await reply(b"354 End with a period")
                    payload = bytearray()
                    while (part := await reader.readline()) not in {
                        b".\r\n",
                        b".\n",
                        b"",
                    }:
                        payload.extend(part[1:] if part.startswith(b"..") else part)
                        if len(payload) > LIMIT:
                            await reply(b"552 Too large")
                            return
                    if not part:
                        return
                    target = ROOT / f"{uuid4().hex}.eml"
                    await asyncio.to_thread(target.write_bytes, payload)
                    mail = recipient = False
                    await reply(b"250 Stored in synthetic mailbox")
                elif command == b"QUIT":
                    await reply(b"221 Bye")
                    return
                else:
                    await reply(b"550 Unsupported synthetic command or recipient")
    except (TimeoutError, ConnectionError, OSError, ValueError):
        pass
    finally:
        writer.close()


async def main() -> None:
    if str(ROOT).startswith("/mnt/") or ROOT.is_symlink() or not ROOT.is_dir():
        raise SystemExit("Use the disposable Linux worktree")
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.minimum_version = ssl.TLSVersion.TLSv1_2
    context.load_cert_chain(ROOT / "cert.pem", ROOT / "key.pem")
    server = await asyncio.start_server(handle, "127.0.0.1", 2525, ssl=context)
    print("Synthetic TLS mailbox on loopback port 2525", flush=True)
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
