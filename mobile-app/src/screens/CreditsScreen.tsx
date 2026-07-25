import React, { useMemo } from "react";
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { getCreditedPacks, PackCredit } from "../assets/builtInIcons";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  onClose: () => void;
}

export function CreditsScreen({ onClose }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const creditedPacks = getCreditedPacks();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onClose}>
          <Text style={styles.headerAction}>Done</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Credits</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          TruckBox's built-in icon packs. Thanks to everyone below for making their work available.
        </Text>

        {creditedPacks.map((pack) => (
          <View key={pack.id} style={styles.card}>
            <Text style={styles.packLabel}>{pack.label} pack</Text>
            <CreditDetails credit={pack.credit!} styles={styles} />
          </View>
        ))}

        {creditedPacks.length === 0 && (
          <Text style={styles.emptyHint}>No third-party icon packs are in use right now.</Text>
        )}
      </ScrollView>
    </View>
  );
}

function CreditDetails({ credit, styles }: { credit: PackCredit; styles: ReturnType<typeof createStyles> }) {
  return (
    <View>
      <Text style={styles.detailLine}>{credit.author}</Text>
      {credit.source && <Text style={styles.detailLineMuted}>via {credit.source}</Text>}
      {credit.license && <Text style={styles.detailLineMuted}>{credit.license}</Text>}
      {credit.url && (
        <TouchableOpacity onPress={() => Linking.openURL(credit.url!)}>
          <Text style={styles.link}>{credit.url}</Text>
        </TouchableOpacity>
      )}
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
    intro: {
      color: colors.textMuted,
      fontSize: 13,
      marginBottom: 20,
      lineHeight: 18,
    },
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 14,
      marginBottom: 10,
    },
    packLabel: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: "700",
      textTransform: "uppercase",
      marginBottom: 8,
    },
    detailLine: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "600",
      marginBottom: 2,
    },
    detailLineMuted: {
      color: colors.textMuted,
      fontSize: 13,
      marginBottom: 2,
    },
    link: {
      color: colors.link,
      fontSize: 13,
      textDecorationLine: "underline",
      marginTop: 4,
    },
    emptyHint: {
      color: colors.textFaint,
      fontSize: 13,
      textAlign: "center",
      marginTop: 20,
    },
  });
}
