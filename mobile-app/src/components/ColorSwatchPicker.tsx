import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  value: string;
  onChange: (color: string) => void;
}

const SWATCHES = [
  "#f2f2f2",
  "#e0a030",
  "#3ecf6e",
  "#e05555",
  "#5b9dd9",
  "#c774e8",
  "#f5d76e",
  "#12161c",
];

export function ColorSwatchPicker({ value, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={styles.row}>
      {SWATCHES.map((swatch) => {
        const selected = swatch.toLowerCase() === value.toLowerCase();
        return (
          <TouchableOpacity
            key={swatch}
            style={[styles.swatch, { backgroundColor: swatch }, selected && styles.swatchSelected]}
            onPress={() => onChange(swatch)}
          >
            {selected && <Text style={styles.check}>✓</Text>}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    row: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },
    swatch: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    swatchSelected: {
      borderWidth: 2,
      borderColor: colors.accent,
    },
    check: {

      color: "#12161c",
      fontSize: 14,
      fontWeight: "900",
    },
  });
}
