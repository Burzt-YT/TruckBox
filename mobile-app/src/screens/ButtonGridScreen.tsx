import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useKeepAwake } from "expo-keep-awake";

import { TruckBoxButton } from "../components/TruckBoxButton";
import { SpeedLimitSign } from "../components/SpeedLimitSign";
import { useLayout } from "../layouts/useLayout";
import { ConnectionStatus, PairingInfo, TelemetryMessage } from "../connection/types";
import { useUpdateChecker } from "../updates/useUpdateChecker";
import { UpdateBanner } from "../components/UpdateBanner";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  status: ConnectionStatus;
  lastPairing: PairingInfo | null;
  telemetry: TelemetryMessage | null;
  onPressDown: (buttonId: string, key: string) => void;
  onPressUp: (buttonId: string, key: string) => void;
  onOpenPairing: () => void;
  onReconnect: () => void;
  onOpenEditor: () => void;
  onOpenSettings: () => void;
}

export function ButtonGridScreen({
  status,
  lastPairing,
  telemetry,
  onPressDown,
  onPressUp,
  onOpenPairing,
  onReconnect,
  onOpenEditor,
  onOpenSettings,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  useKeepAwake();

  const { buttons, speedSign, loaded } = useLayout();
  const updateChecker = useUpdateChecker();

  const connected = status === "connected";

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>TruckBox</Text>
        <View style={styles.headerActions}>
          <StatusPill status={status} onPress={onOpenPairing} colors={colors} styles={styles} />
          <TouchableOpacity style={styles.editButton} onPress={onOpenEditor}>
            <Text style={styles.editButtonLabel}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.editButton} onPress={onOpenSettings}>
            <Text style={styles.editButtonLabel}>Settings</Text>
          </TouchableOpacity>
        </View>
      </View>

      <UpdateBanner
        phase={updateChecker.phase}
        result={updateChecker.result}
        downloadProgress={updateChecker.downloadProgress}
        localApkUri={updateChecker.localApkUri}
        errorMessage={updateChecker.errorMessage}
        onDownload={updateChecker.download}
        onInstall={updateChecker.install}
        onDismiss={updateChecker.dismiss}
      />

      {!connected && (
        <View style={styles.disconnectedBlock}>
          <Text style={styles.hint}>
            {status === "connecting"
              ? "Connecting…"
              : "Not connected - tap the status above to pair with your PC"}
          </Text>
          {lastPairing && status !== "connecting" && (
            <TouchableOpacity style={styles.reconnectButton} onPress={onReconnect}>
              <Text style={styles.reconnectButtonLabel}>Reconnect</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {loaded && (
        <View style={styles.canvas}>
          {buttons.map((button) => (
            <TruckBoxButton
              key={button.id}
              button={button}
              onPressDown={onPressDown}
              onPressUp={onPressUp}
              disabled={!connected}
            />
          ))}

          {speedSign && (
            <View
              style={[styles.hudLayer, { left: speedSign.x, top: speedSign.y }]}
              pointerEvents="none"
            >
              <SpeedLimitSign speedLimit={telemetry?.speedLimit} size={Math.min(speedSign.width, speedSign.height)} />
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function StatusPill({
  status,
  onPress,
  colors,
  styles,
}: {
  status: ConnectionStatus;
  onPress: () => void;
  colors: ThemeColors;
  styles: ReturnType<typeof createStyles>;
}) {
  const config: Record<ConnectionStatus, { label: string; color: string }> = {
    connected: { label: "Connected", color: colors.success },
    connecting: { label: "Connecting…", color: colors.accent },
    disconnected: { label: "Disconnected", color: colors.textFaint },
    error: { label: "Connection error", color: colors.danger },
  };
  const { label, color } = config[status];

  return (
    <TouchableOpacity
      style={[styles.pill, { borderColor: color }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={[styles.pillDot, { backgroundColor: color }]} />
      <Text style={[styles.pillLabel, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: 60,
      paddingHorizontal: 12,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
      paddingHorizontal: 8,
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    editButton: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 7,
    },
    editButtonLabel: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: "600",
    },
    title: {
      fontSize: 24,
      fontWeight: "700",
      color: colors.text,
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    pillDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginRight: 6,
    },
    pillLabel: {
      fontSize: 13,
      fontWeight: "600",
    },
    hint: {
      color: colors.textFaint,
      fontSize: 13,
      textAlign: "center",
      paddingHorizontal: 16,
    },
    disconnectedBlock: {
      alignItems: "center",
      marginBottom: 12,
      gap: 10,
    },
    reconnectButton: {
      backgroundColor: colors.accent,
      borderRadius: 20,
      paddingHorizontal: 20,
      paddingVertical: 8,
    },
    reconnectButtonLabel: {
      color: colors.inkOnAccent,
      fontSize: 14,
      fontWeight: "700",
    },
    canvas: {
      flex: 1,
    },
    hudLayer: {
      position: "absolute",
    },
  });
}
