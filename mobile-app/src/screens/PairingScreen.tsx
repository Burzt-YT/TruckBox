import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";

import { ConnectionStatus, PairingInfo } from "../connection/types";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  onPair: (pairing: PairingInfo) => void;
  onCancel: () => void;
  status: ConnectionStatus;
  statusDetail?: string;
  onConnected: () => void;
}

function parsePairingUri(uri: string): PairingInfo | null {
  const match = uri.match(/^truckbox:\/\/([^:]+):(\d+)\?token=([A-Za-z0-9]+)$/);
  if (!match) return null;
  const [, host, portStr, token] = match;
  return { host, port: parseInt(portStr, 10), token };
}

export function PairingScreen({ onPair, onCancel, status, statusDetail, onConnected }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [manualHost, setManualHost] = useState("");
  const [manualPort, setManualPort] = useState("8765");
  const [manualToken, setManualToken] = useState("");
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!attempted) return;
    if (status === "connected") {
      onConnected();
    } else if (status === "error") {
      Alert.alert(
        "Couldn't connect",
        statusDetail ??
          "Check that your phone and PC are on the same WiFi network, and that the pairing code hasn't changed.",
        [{ text: "Try again", onPress: () => { setAttempted(false); setScanned(false); } }]
      );
    }
  }, [status, attempted, statusDetail, onConnected]);

  const attemptPair = (pairing: PairingInfo) => {
    setAttempted(true);
    onPair(pairing);
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);

    const pairing = parsePairingUri(data);
    if (!pairing) {
      Alert.alert(
        "Invalid code",
        "That QR code isn't a TruckBox pairing code. Make sure you're scanning the code shown in the TruckBox PC app.",
        [{ text: "Try again", onPress: () => setScanned(false) }]
      );
      return;
    }
    attemptPair(pairing);
  };

  const handleManualSubmit = () => {
    const host = manualHost.trim();
    const port = parseInt(manualPort.trim(), 10);
    const token = manualToken.trim().toUpperCase();
    if (!host || isNaN(port) || !token) {
      Alert.alert("Missing info", "Enter the IP address, port, and pairing code shown on your PC.");
      return;
    }
    attemptPair({ host, port, token });
  };

  const connecting = status === "connecting";

  if (manualMode) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Text style={styles.title}>Manual pairing</Text>
        <Text style={styles.hint}>Enter the details shown in the TruckBox PC app</Text>

        <TextInput
          style={styles.input}
          placeholder="PC IP address (e.g. 192.168.1.42)"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!connecting}
          value={manualHost}
          onChangeText={setManualHost}
        />
        <TextInput
          style={styles.input}
          placeholder="Port"
          placeholderTextColor={colors.textFaint}
          keyboardType="number-pad"
          editable={!connecting}
          value={manualPort}
          onChangeText={setManualPort}
        />
        <TextInput
          style={styles.input}
          placeholder="Pairing code"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!connecting}
          value={manualToken}
          onChangeText={setManualToken}
        />

        <TouchableOpacity
          style={[styles.primaryButton, connecting && styles.buttonDisabled]}
          onPress={handleManualSubmit}
          disabled={connecting}
        >
          {connecting ? (
            <ActivityIndicator color={colors.inkOnAccent} />
          ) : (
            <Text style={styles.primaryButtonLabel}>Connect</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => setManualMode(false)} disabled={connecting}>
          <Text style={styles.secondaryButtonLabel}>Scan QR code instead</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={onCancel} disabled={connecting}>
          <Text style={styles.secondaryButtonLabel}>Cancel</Text>
        </TouchableOpacity>
      </KeyboardAvoidingView>
    );
  }

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Camera access needed</Text>
        <Text style={styles.hint}>
          TruckBox needs the camera to scan the pairing QR code shown in the PC app.
        </Text>
        <TouchableOpacity style={styles.primaryButton} onPress={requestPermission}>
          <Text style={styles.primaryButtonLabel}>Grant camera access</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => setManualMode(true)}>
          <Text style={styles.secondaryButtonLabel}>Enter details manually instead</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
      />
      <View style={styles.overlay}>
        {connecting ? (
          <>
            <ActivityIndicator color={colors.accent} size="large" style={{ marginBottom: 12 }} />
            <Text style={styles.title}>Connecting…</Text>
          </>
        ) : (
          <>
            <Text style={styles.title}>Scan pairing code</Text>
            <Text style={styles.hint}>Point your camera at the QR code shown in the TruckBox PC app</Text>
          </>
        )}
        <TouchableOpacity style={styles.secondaryButton} onPress={() => setManualMode(true)} disabled={connecting}>
          <Text style={styles.secondaryButtonLabel}>Enter details manually instead</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={onCancel} disabled={connecting}>
          <Text style={styles.secondaryButtonLabel}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      padding: 24,
      justifyContent: "center",
    },
    camera: {
      flex: 1,
    },
    overlay: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: colors.overlayScrim,
      padding: 24,
      paddingBottom: 48,
    },
    title: {
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 8,
      textAlign: "center",
    },
    hint: {
      fontSize: 13,
      color: colors.textMuted,
      textAlign: "center",
      marginBottom: 20,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      color: colors.text,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 12,
      fontSize: 15,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 8,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    primaryButtonLabel: {
      color: colors.inkOnAccent,
      fontWeight: "700",
      fontSize: 15,
    },
    secondaryButton: {
      paddingVertical: 12,
      alignItems: "center",
    },
    secondaryButtonLabel: {
      color: colors.textMuted,
      fontSize: 14,
    },
  });
}
