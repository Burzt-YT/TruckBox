import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Application from "expo-application";

import { useAppSettings, SpeedSignUnit } from "../settings/AppSettingsContext";
import { useUpdateChecker } from "../updates/useUpdateChecker";
import { useTheme } from "../theme/ThemeContext";
import { THEME_LABELS, ThemeColors, ThemeName, ThemePreference } from "../theme/themes";

interface Props {
  onClose: () => void;
}

const PREFERENCE_ORDER: ThemePreference[] = ["current", "light", "oled", "system"];

function labelFor(preference: ThemePreference): string {
  if (preference === "system") return "System";
  return THEME_LABELS[preference];
}

const SPEED_SIGN_UNIT_ORDER: SpeedSignUnit[] = ["plain", "kmh", "mph"];

const SPEED_SIGN_UNIT_LABELS: Record<SpeedSignUnit, string> = {
  plain: "Plain (no unit text)",
  kmh: "km/h (Euro Truck Simulator 2)",
  mph: "mph (American Truck Simulator)",
};

export function SettingsScreen({ onClose }: Props) {
  const { colors, preference, resolvedThemeName, setPreference } = useTheme();
  const { vibrationEnabled, setVibrationEnabled, speedSignUnit, setSpeedSignUnit } = useAppSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { phase, result, downloadProgress, errorMessage, checkForUpdate, download, install, dismiss } =
    useUpdateChecker();

  const currentVersion = Application.nativeApplicationVersion ?? "unknown";

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose}>
          <Text style={styles.headerAction}>Done</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Theme</Text>
          {PREFERENCE_ORDER.map((option) => {
            const selected = preference === option;
            const isSystem = option === "system";
            return (
              <TouchableOpacity
                key={option}
                style={styles.themeRow}
                onPress={() => setPreference(option)}
                activeOpacity={0.7}
              >
                <View style={styles.themeRowText}>
                  <Text style={styles.themeRowLabel}>{labelFor(option)}</Text>
                  {isSystem && (
                    <Text style={styles.themeRowHint}>
                      Follows your device setting - currently {THEME_LABELS[resolvedThemeName]}
                    </Text>
                  )}
                </View>
                <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                  {selected && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Feedback</Text>
          <View style={styles.switchRow}>
            <View style={styles.switchRowText}>
              <Text style={styles.themeRowLabel}>Vibration</Text>
              <Text style={styles.themeRowHint}>Buzz briefly whenever you press a button</Text>
            </View>
            <Switch
              value={vibrationEnabled}
              onValueChange={setVibrationEnabled}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor={colors.inkOnAccent}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Speed limit sign</Text>
          {SPEED_SIGN_UNIT_ORDER.map((option) => {
            const selected = speedSignUnit === option;
            return (
              <TouchableOpacity
                key={option}
                style={styles.themeRow}
                onPress={() => setSpeedSignUnit(option)}
                activeOpacity={0.7}
              >
                <View style={styles.themeRowText}>
                  <Text style={styles.themeRowLabel}>{SPEED_SIGN_UNIT_LABELS[option]}</Text>
                </View>
                <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
                  {selected && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Updates</Text>
          <Text style={styles.versionLine}>Current version: {currentVersion}</Text>

          {phase === "checking" && (
            <View style={styles.statusRow}>
              <ActivityIndicator color={colors.accent} size="small" />
              <Text style={styles.statusText}>Checking for updates…</Text>
            </View>
          )}

          {phase === "idle" && result && (
            <Text style={styles.statusText}>You're up to date ({result.latestTag}).</Text>
          )}

          {phase === "error" && (
            <Text style={styles.errorText}>{errorMessage ?? "Couldn't check for updates."}</Text>
          )}

          {phase === "available" && result && (
            <>
              <Text style={styles.statusText}>Update available: {result.latestTag}</Text>
              {Platform.OS === "android" && result.apkDownloadUrl && (
                <TouchableOpacity style={styles.primaryButton} onPress={download}>
                  <Text style={styles.primaryButtonLabel}>Download</Text>
                </TouchableOpacity>
              )}
              {(Platform.OS === "ios" || !result.apkDownloadUrl) && (
                <TouchableOpacity style={styles.primaryButton} onPress={() => Linking.openURL(result.releaseUrl)}>
                  <Text style={styles.primaryButtonLabel}>View release on GitHub</Text>
                </TouchableOpacity>
              )}
            </>
          )}

          {phase === "downloading" && (
            <View style={styles.statusRow}>
              <ActivityIndicator color={colors.accent} size="small" />
              <Text style={styles.statusText}>Downloading… {Math.round((downloadProgress ?? 0) * 100)}%</Text>
            </View>
          )}

          {phase === "downloaded" && result && (
            <>
              <Text style={styles.statusText}>Update ready: {result.latestTag}</Text>
              <TouchableOpacity style={styles.primaryButton} onPress={install}>
                <Text style={styles.primaryButtonLabel}>Install</Text>
              </TouchableOpacity>
            </>
          )}

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={phase === "downloaded" || phase === "available" ? dismiss : checkForUpdate}
            disabled={phase === "checking" || phase === "downloading"}
          >
            <Text style={styles.secondaryButtonLabel}>
              {phase === "downloaded" || phase === "available" ? "Dismiss" : "Check for updates"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: 60,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      marginBottom: 16,
    },
    title: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
    },
    headerAction: {
      color: colors.accent,
      fontSize: 15,
      fontWeight: "600",
    },
    headerSpacer: {
      width: 44,
    },
    content: {
      paddingHorizontal: 16,
      paddingBottom: 32,
    },
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 14,
      marginBottom: 10,
    },
    sectionLabel: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: "700",
      textTransform: "uppercase",
      marginBottom: 8,
    },
    themeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    themeRowText: {
      flex: 1,
      paddingRight: 12,
    },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    switchRowText: {
      flex: 1,
      paddingRight: 12,
    },
    themeRowLabel: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "600",
    },
    themeRowHint: {
      color: colors.textFaint,
      fontSize: 12,
      marginTop: 2,
    },
    radioOuter: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    radioOuterSelected: {
      borderColor: colors.accent,
    },
    radioInner: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.accent,
    },
    versionLine: {
      color: colors.textMuted,
      fontSize: 13,
      marginBottom: 10,
    },
    statusRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 10,
    },
    statusText: {
      color: colors.text,
      fontSize: 14,
      marginBottom: 10,
    },
    errorText: {
      color: colors.danger,
      fontSize: 13,
      marginBottom: 10,
    },
    primaryButton: {
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
      marginBottom: 10,
    },
    primaryButtonLabel: {
      color: colors.inkOnAccent,
      fontWeight: "700",
      fontSize: 14,
    },
    secondaryButton: {
      paddingVertical: 10,
      alignItems: "center",
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    secondaryButtonLabel: {
      color: colors.textMuted,
      fontSize: 14,
      fontWeight: "600",
    },
  });
}
