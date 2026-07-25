import {
  ClientMessage,
  ConnectionStatus,
  PairingInfo,
  ServerMessage,
  TelemetryMessage,
} from "./types";

const HEARTBEAT_INTERVAL_MS = 5000;
const CONNECT_TIMEOUT_MS = 8000;
const DEVICE_NAME = "TruckBox Mobile";

type StatusListener = (status: ConnectionStatus, detail?: string) => void;
type TelemetryListener = (telemetry: TelemetryMessage) => void;

export class TruckBoxConnection {
  private ws: WebSocket | null = null;
  private status: ConnectionStatus = "disconnected";
  private statusListeners: Set<StatusListener> = new Set();
  private telemetryListeners: Set<TelemetryListener> = new Set();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private heldButtonIds: Set<string> = new Set();
  private heldButtonKeys: Map<string, string> = new Map();

  private lastTelemetry: TelemetryMessage | null = null;

  connect(pairing: PairingInfo): void {
    this.disconnect();

    this.setStatus("connecting");
    const url = `ws://${pairing.host}:${pairing.port}`;

    try {
      this.ws = new WebSocket(url);
    } catch (err) {
      this.setStatus("error", "Could not open connection");
      return;
    }

    this.connectTimeoutTimer = setTimeout(() => {
      if (this.status === "connecting") {
        this.setStatus(
          "error",
          "Could not reach the PC. Check that both devices are on the same WiFi network and that your PC's firewall allows TruckBox."
        );
        this.teardownSocket();
      }
    }, CONNECT_TIMEOUT_MS);

    this.ws.onopen = () => {
      this.send({ type: "hello", token: pairing.token, device: DEVICE_NAME });
    };

    this.ws.onmessage = (event) => {
      this.handleMessage(event.data);
    };

    this.ws.onerror = () => {
      this.setStatus("error", "Connection error - check the PC app is running and both devices are on the same WiFi network.");
    };

    this.ws.onclose = () => {
      this.releaseAllHeldKeys();
      this.stopHeartbeat();
      this.clearConnectTimeout();
      this.lastTelemetry = null;

      if (this.status !== "error") {
        this.setStatus("disconnected");
      }
    };
  }

  private teardownSocket(): void {
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutTimer) {
      clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }

  disconnect(): void {
    this.releaseAllHeldKeys();
    this.stopHeartbeat();
    this.clearConnectTimeout();
    this.teardownSocket();
    this.lastTelemetry = null;
    this.setStatus("disconnected");
  }

  private handleMessage(raw: string): void {
    let message: ServerMessage;
    try {
      message = JSON.parse(raw);
    } catch {
      return;
    }

    switch (message.type) {
      case "hello_ack":
        this.clearConnectTimeout();
        this.setStatus("connected");
        this.startHeartbeat();
        break;
      case "error":
        this.clearConnectTimeout();
        this.setStatus("error", message.message);
        break;
      case "pong":
        break;
      case "key_event_ack":
        break;
      case "telemetry":
        this.lastTelemetry = message;
        for (const listener of this.telemetryListeners) {
          listener(message);
        }
        break;
    }
  }

  pressDown(buttonId: string, key: string): void {
    this.heldButtonIds.add(buttonId);
    this.heldButtonKeys.set(buttonId, key);
    this.send({ type: "key_event", action: "down", key, button_id: buttonId });
  }

  pressUp(buttonId: string, key: string): void {
    this.heldButtonIds.delete(buttonId);
    this.heldButtonKeys.delete(buttonId);
    this.send({ type: "key_event", action: "up", key, button_id: buttonId });
  }

  releaseAllHeldKeys(): void {
    if (this.heldButtonIds.size === 0) return;
    for (const buttonId of this.heldButtonIds) {
      const key = this.heldButtonKeys.get(buttonId);
      if (key) {
        this.send({ type: "key_event", action: "up", key, button_id: buttonId });
      }
    }
    this.heldButtonIds.clear();
    this.heldButtonKeys.clear();
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      this.send({ type: "ping" });
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private send(message: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  onTelemetry(listener: TelemetryListener): () => void {
    this.telemetryListeners.add(listener);
    if (this.lastTelemetry) {
      listener(this.lastTelemetry);
    }
    return () => this.telemetryListeners.delete(listener);
  }

  private setStatus(status: ConnectionStatus, detail?: string): void {
    this.status = status;
    for (const listener of this.statusListeners) {
      listener(status, detail);
    }
  }

  getStatus(): ConnectionStatus {
    return this.status;
  }
}
