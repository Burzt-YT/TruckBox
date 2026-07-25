import asyncio
import json
import logging
import secrets
import time
import uuid

import websockets
from websockets.server import WebSocketServerProtocol

from input_handler import InputHandler
from telemetry_reader import TelemetryReader

logger = logging.getLogger("truckbox.server")

PROTOCOL_VERSION = 1
HEARTBEAT_TIMEOUT_SECONDS = 10

TELEMETRY_POLL_INTERVAL_SECONDS = 0.1

class TruckBoxServer:
    def __init__(self, host: str = "0.0.0.0", port: int = 8765, on_client_change=None):
        self.host = host
        self.port = port
        self.token = self._generate_token()
        self.input_handler = InputHandler()
        self.telemetry_reader = TelemetryReader()
        self.on_client_change = on_client_change

        self._server = None
        self._loop = None
        self._connected_devices: dict[str, str] = {}
        self._paired_sockets: dict[str, WebSocketServerProtocol] = {}
        self._telemetry_task: asyncio.Task | None = None

    @staticmethod
    def _generate_token() -> str:
        return secrets.token_hex(3).upper()

    def regenerate_token(self) -> str:
        self.token = self._generate_token()
        return self.token

    async def start(self):
        self._loop = asyncio.get_event_loop()
        self._server = await websockets.serve(self._handle_connection, self.host, self.port)
        self._telemetry_task = self._loop.create_task(self._telemetry_loop())
        logger.info("TruckBox server listening on %s:%s", self.host, self.port)

    async def stop(self):
        if self._telemetry_task:
            self._telemetry_task.cancel()
            try:
                await self._telemetry_task
            except asyncio.CancelledError:
                pass
        self.telemetry_reader.close()
        if self._server:
            self._server.close()
            await self._server.wait_closed()

    async def _telemetry_loop(self):
        was_connected = False
        while True:
            await asyncio.sleep(TELEMETRY_POLL_INTERVAL_SECONDS)

            if not self._paired_sockets:
                continue

            data = self.telemetry_reader.read()
            if data is None:
                if was_connected:
                    logger.info("Game telemetry unavailable (game closed or SDK plugin inactive)")
                was_connected = False
                continue
            was_connected = True

            message = json.dumps({"type": "telemetry", **data})
            await self._broadcast(message)

    async def _broadcast(self, message: str) -> None:
        stale_ids = []
        for connection_id, socket in self._paired_sockets.items():
            try:
                await socket.send(message)
            except websockets.exceptions.ConnectionClosed:
                stale_ids.append(connection_id)
        for connection_id in stale_ids:
            self._paired_sockets.pop(connection_id, None)

    async def _handle_connection(self, websocket: WebSocketServerProtocol):
        connection_id = str(uuid.uuid4())
        last_heartbeat = time.monotonic()
        paired = False
        device_name = "Unknown device"

        try:
            async for raw_message in self._recv_with_timeout(websocket):
                if raw_message is None:
                    if time.monotonic() - last_heartbeat > HEARTBEAT_TIMEOUT_SECONDS:
                        logger.warning("Connection %s timed out, closing", connection_id)
                        break
                    continue

                try:
                    message = json.loads(raw_message)
                except json.JSONDecodeError:
                    logger.warning("Malformed JSON from %s, ignoring", connection_id)
                    continue

                msg_type = message.get("type")

                if msg_type == "hello":
                    if message.get("token") != self.token:
                        await websocket.send(json.dumps({"type": "error", "message": "invalid token"}))
                        await websocket.close()
                        return
                    paired = True
                    device_name = message.get("device", "Unknown device")
                    self._connected_devices[connection_id] = device_name
                    self._paired_sockets[connection_id] = websocket
                    if self.on_client_change:
                        self.on_client_change(True, device_name)
                    await websocket.send(json.dumps({
                        "type": "hello_ack",
                        "server_name": "TruckBox PC",
                        "protocol_version": PROTOCOL_VERSION,
                    }))
                    last_heartbeat = time.monotonic()

                elif msg_type == "ping":
                    last_heartbeat = time.monotonic()
                    await websocket.send(json.dumps({"type": "pong"}))

                elif msg_type == "key_event":
                    if not paired:
                        continue
                    self.input_handler.handle_key_event(
                        connection_id=connection_id,
                        button_id=message.get("button_id", ""),
                        key_string=message.get("key", ""),
                        action=message.get("action", ""),
                    )
                    last_heartbeat = time.monotonic()

                else:
                    logger.debug("Unhandled message type: %s", msg_type)

        except websockets.exceptions.ConnectionClosed:
            pass
        finally:
            self.input_handler.release_all_for_connection(connection_id)
            self._paired_sockets.pop(connection_id, None)
            if connection_id in self._connected_devices:
                del self._connected_devices[connection_id]
                if self.on_client_change:
                    self.on_client_change(False, device_name)
            logger.info("Connection %s closed, all held keys released", connection_id)

    async def _recv_with_timeout(self, websocket: WebSocketServerProtocol):
        while True:
            try:
                message = await asyncio.wait_for(websocket.recv(), timeout=2.0)
                yield message
            except asyncio.TimeoutError:
                yield None
            except websockets.exceptions.ConnectionClosed:
                return

    @property
    def connected_count(self) -> int:
        return len(self._connected_devices)
