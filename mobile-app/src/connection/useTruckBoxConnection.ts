import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, AppStateStatus } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { TruckBoxConnection } from "./TruckBoxConnection";
import { ConnectionStatus, PairingInfo, TelemetryMessage } from "./types";

const LAST_PAIRING_KEY = "truckbox:last_pairing";

const RECONNECT_EXPIRY_MS = 10 * 60 * 1000;

interface StoredPairing {
  pairing: PairingInfo;

  connectedAt: number;
}

function isFresh(stored: StoredPairing): boolean {
  return Date.now() - stored.connectedAt < RECONNECT_EXPIRY_MS;
}

export function useTruckBoxConnection() {
  const connectionRef = useRef<TruckBoxConnection | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>("disconnected");
  const [statusDetail, setStatusDetail] = useState<string | undefined>();
  const [lastPairing, setLastPairing] = useState<PairingInfo | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryMessage | null>(null);

  if (!connectionRef.current) {
    connectionRef.current = new TruckBoxConnection();
  }

  useEffect(() => {
    const connection = connectionRef.current!;
    const unsubscribe = connection.onStatusChange((newStatus, detail) => {
      setStatus(newStatus);
      setStatusDetail(detail);

      if (newStatus !== "connected") {
        setTelemetry(null);
      }

      if (newStatus === "connected") {
        AsyncStorage.getItem(LAST_PAIRING_KEY).then((stored) => {
          if (!stored) return;
          try {
            const parsed: StoredPairing = JSON.parse(stored);
            const refreshed: StoredPairing = { pairing: parsed.pairing, connectedAt: Date.now() };
            AsyncStorage.setItem(LAST_PAIRING_KEY, JSON.stringify(refreshed)).catch(() => {});
          } catch {

          }
        });
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const connection = connectionRef.current!;
    const unsubscribe = connection.onTelemetry((newTelemetry) => {
      setTelemetry(newTelemetry);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "background" || nextState === "inactive") {
          connectionRef.current?.releaseAllHeldKeys();
        }
      }
    );
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(LAST_PAIRING_KEY).then((stored) => {
      if (!stored) return;
      try {
        const parsed: StoredPairing = JSON.parse(stored);
        if (isFresh(parsed)) {
          setLastPairing(parsed.pairing);
        }

      } catch {

      }
    });
  }, []);

  useEffect(() => {
    if (!lastPairing) return;
    const interval = setInterval(() => {
      AsyncStorage.getItem(LAST_PAIRING_KEY).then((stored) => {
        if (!stored) return;
        try {
          const parsed: StoredPairing = JSON.parse(stored);
          if (!isFresh(parsed)) {
            setLastPairing(null);
          }
        } catch {

        }
      });
    }, 30 * 1000);
    return () => clearInterval(interval);
  }, [lastPairing]);

  const connect = useCallback((pairing: PairingInfo) => {
    connectionRef.current?.connect(pairing);
    setLastPairing(pairing);
    const stored: StoredPairing = { pairing, connectedAt: Date.now() };
    AsyncStorage.setItem(LAST_PAIRING_KEY, JSON.stringify(stored)).catch(() => {});
  }, []);

  const disconnect = useCallback(() => {
    connectionRef.current?.disconnect();
  }, []);

  const pressDown = useCallback((buttonId: string, key: string) => {
    connectionRef.current?.pressDown(buttonId, key);
  }, []);

  const pressUp = useCallback((buttonId: string, key: string) => {
    connectionRef.current?.pressUp(buttonId, key);
  }, []);

  return {
    status,
    statusDetail,
    lastPairing,
    telemetry,
    connect,
    disconnect,
    pressDown,
    pressUp,
  };
}
