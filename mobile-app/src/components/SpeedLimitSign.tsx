import React, { useMemo } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { useAppSettings } from "../settings/AppSettingsContext";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  speedLimit: number | null | undefined;

  size?: number;
}
const SPEED_SIGNS: Record<number, ReturnType<typeof require>> = {
  0: require("../assets/icons/speed_signs/0.png"),
  10: require("../assets/icons/speed_signs/10.png"),
  20: require("../assets/icons/speed_signs/20.png"),
  30: require("../assets/icons/speed_signs/30.png"),
  40: require("../assets/icons/speed_signs/40.png"),
  48: require("../assets/icons/speed_signs/48.png"),
  50: require("../assets/icons/speed_signs/50.png"),
  60: require("../assets/icons/speed_signs/60.png"),
  70: require("../assets/icons/speed_signs/70.png"),
  80: require("../assets/icons/speed_signs/80.png"),
  90: require("../assets/icons/speed_signs/90.png"),
  97: require("../assets/icons/speed_signs/97.png"),
};

const SPEED_SIGNS_KMH: Record<number, ReturnType<typeof require>> = {
  0: require("../assets/icons/speed_signs/0_kmh.png"),
  10: require("../assets/icons/speed_signs/10_kmh.png"),
  20: require("../assets/icons/speed_signs/20_kmh.png"),
  30: require("../assets/icons/speed_signs/30_kmh.png"),
  40: require("../assets/icons/speed_signs/40_kmh.png"),
  48: require("../assets/icons/speed_signs/48_kmh.png"),
  50: require("../assets/icons/speed_signs/50_kmh.png"),
  60: require("../assets/icons/speed_signs/60_kmh.png"),
  70: require("../assets/icons/speed_signs/70_kmh.png"),
  80: require("../assets/icons/speed_signs/80_kmh.png"),
  90: require("../assets/icons/speed_signs/90_kmh.png"),
  97: require("../assets/icons/speed_signs/97_kmh.png"),
};

function exactSignFor(speedLimit: number, unit: "plain" | "kmh" | "mph") {
  if (unit === "kmh") return SPEED_SIGNS_KMH[speedLimit];

  return SPEED_SIGNS[speedLimit];
}

const DEFAULT_SIGN_SIZE = 72;

export function SpeedLimitSign({ speedLimit, size }: Props) {
  const { colors } = useTheme();
  const { speedSignUnit } = useAppSettings();
  const resolvedSize = size ?? DEFAULT_SIGN_SIZE;
  const styles = useMemo(() => createStyles(colors, resolvedSize), [colors, resolvedSize]);

  const hasData = speedLimit != null && speedLimit > 0;
  const rounded = hasData ? Math.round(speedLimit) : null;
  const source = rounded != null ? exactSignFor(rounded, speedSignUnit) : undefined;

  if (source) {
    return (
      <View style={styles.container}>
        <Image source={source} style={styles.sign} resizeMode="contain" />
      </View>
    );
  }

  return (
    <View style={[styles.container, styles.fallback]}>
      <Text style={styles.fallbackNumber}>{rounded == null ? "–" : rounded}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors, signSize: number) {
  return StyleSheet.create({
    container: {
      width: signSize,
      height: signSize,
      alignItems: "center",
      justifyContent: "center",
    },
    sign: {
      width: "100%",
      height: "100%",
    },

    fallback: {
      borderRadius: signSize / 2,
      borderWidth: 6,
      borderColor: "#e05555",
      backgroundColor: "#ffffff",
    },
    fallbackNumber: {
      color: "#12161c",
      fontSize: 22,
      fontWeight: "800",
    },
  });
}
