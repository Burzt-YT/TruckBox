import React, { useMemo } from "react";
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { UpdateState } from "../updates/useUpdateChecker";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props extends UpdateState {
  onDownload: () => void;
  onInstall: () => void;
  onDismiss: () => void;
}

export function UpdateBanner(props: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { phase, result, downloadProgress, onDownload, onInstall, onDismiss } = props;

  if (phase === "idle" || phase === "checking" || phase === "error") {
    return null;
  }
  if (!result) {
    return null;
  }

  if (Platform.OS === "ios") {
    return (
      <View style={styles.banner}>
        <View style={styles.textBlock}>
          <Text style={styles.title}>Update available - {result.latestTag}</Text>
          <Text style={styles.subtitle}>View the release on GitHub to install it manually.</Text>
        </View>
        <View style={styles.actions}>
          <TouchableOpacity onPress={() => Linking.openURL(result.releaseUrl)}>
            <Text style={styles.actionLabel}>View</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onDismiss}>
            <Text style={styles.dismissLabel}>Dismiss</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (phase === "available") {
    const hasApk = !!result.apkDownloadUrl;
    return (
      <View style={styles.banner}>
        <View style={styles.textBlock}>
          <Text style={styles.title}>Update available - {result.latestTag}</Text>
          <Text style={styles.subtitle}>
            {hasApk
              ? "Download and install the update."
              : "No APK is attached to this release yet - view it on GitHub instead."}
          </Text>
        </View>
        <View style={styles.actions}>
          {hasApk ? (
            <TouchableOpacity onPress={onDownload}>
              <Text style={styles.actionLabel}>Download</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => Linking.openURL(result.releaseUrl)}>
              <Text style={styles.actionLabel}>View</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={onDismiss}>
            <Text style={styles.dismissLabel}>Dismiss</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (phase === "downloading") {
    const percent = Math.round((downloadProgress ?? 0) * 100);
    return (
      <View style={styles.banner}>
        <View style={styles.textBlock}>
          <Text style={styles.title}>Downloading update…</Text>
          <Text style={styles.subtitle}>{percent}%</Text>
        </View>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.banner}>
      <View style={styles.textBlock}>
        <Text style={styles.title}>Update ready - {result.latestTag}</Text>
        <Text style={styles.subtitle}>Tap install, then choose Package Installer.</Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity onPress={onInstall}>
          <Text style={styles.actionLabel}>Install</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onDismiss}>
          <Text style={styles.dismissLabel}>Dismiss</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    banner: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginBottom: 12,
      gap: 10,
    },
    textBlock: {
      flex: 1,
    },
    title: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "700",
    },
    subtitle: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    actions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    actionLabel: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: "700",
    },
    dismissLabel: {
      color: colors.textFaint,
      fontSize: 13,
      fontWeight: "600",
    },
  });
}
