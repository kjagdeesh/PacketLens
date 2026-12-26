import asyncio
import base64
import hashlib
import json
import struct
import threading
from datetime import datetime, timezone

from mitmproxy import http

clients = set()
event_loop = None


def websocket_frame(payload, opcode=1):
    length = len(payload)
    header = bytes([0x80 | opcode])
    if length < 126:
        return header + bytes([length]) + payload
    if length < 65536:
        return header + b"\x7e" + struct.pack("!H", length) + payload
    return header + b"\x7f" + struct.pack("!Q", length) + payload


async def websocket_handler(reader, writer):
    try:
        raw_headers = await reader.readuntil(b"\r\n\r\n")
        lines = raw_headers.decode("latin-1").split("\r\n")
        headers = {}
        for line in lines[1:]:
            if ":" in line:
                name, value = line.split(":", 1)
                headers[name.strip().lower()] = value.strip()
        key = headers.get("sec-websocket-key")
        connection = [part.strip().lower() for part in headers.get("connection", "").split(",")]
        if headers.get("upgrade", "").lower() != "websocket" or "upgrade" not in connection or not key:
            writer.write(b"HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n")
            await writer.drain()
            return
        accept = base64.b64encode(
            hashlib.sha1((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()
        ).decode()
        response = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
        )
        writer.write(response.encode("ascii"))
        await writer.drain()
        clients.add(writer)
        while True:
            first, second = await reader.readexactly(2)
            opcode = first & 0x0F
            length = second & 0x7F
            if length == 126:
                length = struct.unpack("!H", await reader.readexactly(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", await reader.readexactly(8))[0]
            if not second & 0x80 or length > 65536:
                break
            mask = await reader.readexactly(4)
            payload = await reader.readexactly(length)
            payload = bytes(byte ^ mask[index % 4] for index, byte in enumerate(payload))
            if opcode == 8:
                writer.write(websocket_frame(payload, 8))
                await writer.drain()
                break
            if opcode == 9:
                writer.write(websocket_frame(payload, 10))
                await writer.drain()
    except (asyncio.IncompleteReadError, asyncio.LimitOverrunError):
        pass
    finally:
        clients.discard(writer)
        writer.close()


async def start_websocket_server():
    server = await asyncio.start_server(websocket_handler, "0.0.0.0", 8765)
    print("PacketLens bridge listening on ws://0.0.0.0:8765")
    async with server:
        await server.serve_forever()


async def send_to_clients(message):
    frame = websocket_frame(message.encode("utf-8"))
    for writer in tuple(clients):
        try:
            writer.write(frame)
            await writer.drain()
        except ConnectionError as error:
            print(f"PacketLens WebSocket client disconnected: {error}")
            clients.discard(writer)
            writer.close()


def run_websocket_server():
    global event_loop
    event_loop = asyncio.new_event_loop()
    asyncio.set_event_loop(event_loop)
    event_loop.run_until_complete(start_websocket_server())


def broadcast(packet):
    if event_loop and event_loop.is_running():
        message = json.dumps(packet, ensure_ascii=False)
        asyncio.run_coroutine_threadsafe(send_to_clients(message), event_loop)


class PacketLensBridge:
    def load(self, loader):
        threading.Thread(target=run_websocket_server, daemon=True).start()

    def response(self, flow: http.HTTPFlow):
        request = flow.request
        response = flow.response
        if response is None:
            return
        peername = flow.client_conn.peername
        client_ip = peername[0] if isinstance(peername, tuple) and peername else "unknown"
        packet = {
            "id": flow.id,
            "timestamp": datetime.fromtimestamp(flow.request.timestamp_start, timezone.utc).isoformat(),
            "method": request.method,
            "url": request.pretty_url,
            "domain": request.pretty_host,
            "path": request.path,
            "status": response.status_code,
            "statusText": response.reason,
            "requestHeaders": dict(request.headers),
            "responseHeaders": dict(response.headers),
            "requestBody": request.get_text(strict=False) or "",
            "responseBody": response.get_text(strict=False) or "",
            "sizeBytes": len(response.raw_content or b""),
            "latencyMs": round((response.timestamp_end - request.timestamp_start) * 1000, 2),
            "clientIp": client_ip,
        }
        broadcast(packet)


addons = [PacketLensBridge()]
