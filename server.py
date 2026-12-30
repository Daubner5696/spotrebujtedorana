"""Lokálny server hry: posiela stránky a prepája TV s mobilmi.

Pravidlá hry tu zámerne nie sú (tie má TV stránka), aby sa tento malý
server dal neskôr jednoducho nahradiť kódom vnútri Android TV aplikácie.
Nepotrebuje žiadne ďalšie balíčky.
"""
import asyncio
import base64
import hashlib
import json
import os
import socket
import sys
from urllib.parse import parse_qs, urlsplit

from updater import SAFE_PATH, Updater

PORT = int(os.environ.get("PORT", "8123"))
MAX_MESSAGE = 64 * 1024
MAX_PHONES = 24
PAGES = {"/": "phone.html", "/tv": "tv.html"}
TYPES = {"html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
         "css": "text/css; charset=utf-8", "json": "application/json; charset=utf-8",
         "svg": "image/svg+xml", "png": "image/png", "webp": "image/webp", "mp3": "audio/mpeg"}

updater = Updater()
installing = asyncio.Lock()
tv = None
phones = {}


def lan_ip():
    """Adresa v domácej sieti (UDP connect nič neodosiela)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


class Socket:
    def __init__(self, reader, writer):
        self.reader, self.writer = reader, writer

    def frame(self, opcode, data):
        n = len(data)
        if n < 126:
            head = bytes([0x80 | opcode, n])
        elif n < 65536:
            head = bytes([0x80 | opcode, 126]) + n.to_bytes(2, "big")
        else:
            head = bytes([0x80 | opcode, 127]) + n.to_bytes(8, "big")
        if not self.writer.is_closing():
            self.writer.write(head + data)

    def send(self, obj):
        self.frame(1, json.dumps(obj, ensure_ascii=False).encode())

    def close(self, code=1000):
        self.frame(8, code.to_bytes(2, "big"))
        self.writer.close()

    async def messages(self):
        while True:
            a, b = await self.reader.readexactly(2)
            n = b & 127
            if n == 126:
                n = int.from_bytes(await self.reader.readexactly(2), "big")
            elif n == 127:
                n = int.from_bytes(await self.reader.readexactly(8), "big")
            if n > MAX_MESSAGE or not b & 128:
                return
            mask = await self.reader.readexactly(4)
            data = bytes(c ^ mask[i % 4] for i, c in enumerate(await self.reader.readexactly(n)))
            opcode = a & 15
            if opcode == 8:
                return
            if opcode == 9:
                self.frame(10, data)
            elif opcode == 1:
                try:
                    msg = json.loads(data)
                except ValueError:
                    continue
                if isinstance(msg, dict):
                    yield msg


async def run_tv(ws):
    global tv
    if tv:
        tv.close(4000)  # hru prevzala iná obrazovka
    tv = ws
    updater.confirm()
    for phone in phones.values():
        phone.send({"v": "hello", "ver": updater.version})
    try:
        async for msg in ws.messages():
            phone = phones.get(msg.get("to"))
            if phone and tv is ws:
                phone.send(msg.get("data"))
    finally:
        if tv is ws:
            tv = None
            for phone in phones.values():
                phone.send({"v": "notv"})


async def run_phone(ws, pid):
    if not pid or len(pid) > 40 or (pid not in phones and len(phones) >= MAX_PHONES):
        ws.close(4001)
        return
    if pid in phones:
        phones[pid].close(4000)
    phones[pid] = ws
    ws.send({"v": "hello" if tv else "notv", "ver": updater.version})
    try:
        async for msg in ws.messages():
            if tv and phones.get(pid) is ws:
                tv.send({"from": pid, "data": msg})
    finally:
        if phones.get(pid) is ws:
            del phones[pid]
            if tv:
                tv.send({"from": pid, "data": {"t": "leave"}})


def respond(writer, status, kind, body):
    writer.write(
        f"HTTP/1.1 {status}\r\nContent-Type: {kind}\r\n"
        f"Content-Length: {len(body)}\r\nCache-Control: no-store\r\n"
        "Connection: close\r\n\r\n".encode() + body
    )


async def update(writer, method, action, headers):
    """Kontrola a inštalácia novej verzie; smie to iba samotná TV."""
    local = writer.get_extra_info("peername")[0] == "127.0.0.1"
    same = urlsplit(headers.get("origin", "")).netloc == headers.get("host")
    status, result = "200 OK", {}
    try:
        if action == "check" and method == "GET" and local:
            result = await asyncio.to_thread(updater.check)
        elif action == "install" and method == "POST" and local and same:
            async with installing:
                result = {"version": await asyncio.to_thread(updater.install)}
        else:
            status, result = "403 Forbidden", {"error": "Aktualizovať sa dá iba na TV"}
    except (OSError, ValueError, KeyError, TypeError) as e:
        print("Aktualizácia zlyhala:", e, flush=True)
        status, result = "502 Bad Gateway", {"error": "Aktualizácia sa nepodarila"}
    respond(writer, status, TYPES["json"], json.dumps(result).encode())


async def handle(reader, writer):
    try:
        raw = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 10)
        lines = raw.decode("latin-1").split("\r\n")
        method, target, _ = lines[0].split(" ", 2)
        headers = {k.lower(): v.strip() for k, _, v in (l.partition(":") for l in lines[1:] if l)}
        url = urlsplit(target)
        if url.path == "/ws" and "sec-websocket-key" in headers:
            # Cudzia webová stránka sa nesmie pripojiť do hry.
            if urlsplit(headers.get("origin", "")).netloc != headers.get("host"):
                respond(writer, "403 Forbidden", "text/plain", b"")
                return
            key = headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
            accept = base64.b64encode(hashlib.sha1(key.encode()).digest()).decode()
            writer.write(
                "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n"
                f"Connection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n".encode()
            )
            query = parse_qs(url.query)
            ws = Socket(reader, writer)
            if query.get("role") == ["tv"]:
                await run_tv(ws)
            else:
                await run_phone(ws, query.get("id", [""])[0])
        elif method == "GET" and url.path == "/info":
            respond(writer, "200 OK", TYPES["json"],
                    json.dumps({"url": f"http://{lan_ip()}:{PORT}"}).encode())
        elif url.path.startswith("/update/"):
            await update(writer, method, url.path[8:], headers)
        else:
            name = PAGES.get(url.path, url.path[1:])
            full = os.path.join(updater.dir, *name.split("/"))
            if method == "GET" and SAFE_PATH.fullmatch(name) and os.path.isfile(full):
                with open(full, "rb") as f:
                    respond(writer, "200 OK", TYPES[name.rsplit(".", 1)[1]], f.read())
            else:
                respond(writer, "404 Not Found", "text/plain", b"404")
    except (asyncio.IncompleteReadError, asyncio.LimitOverrunError, asyncio.TimeoutError,
            ConnectionError, ValueError):
        pass
    finally:
        try:
            await writer.drain()
            writer.close()
        except (ConnectionError, RuntimeError):
            pass


async def main():
    server = await asyncio.start_server(handle, "0.0.0.0", PORT)
    print(f"TV obrazovka:  http://localhost:{PORT}/tv")
    print(f"Mobily:        http://{lan_ip()}:{PORT}", flush=True)
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
