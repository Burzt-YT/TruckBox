import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BUILT_IN_ICON_PACKS, PackCredit } from "../assets/builtInIcons";
import {
  ImageDimensions,
  pickIconFromCamera,
  pickIconFromLibrary,
  resolveBuiltInIconUri,
} from "../layouts/iconStorage";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  visible: boolean;

  onSelect: (uri: string, dimensions: ImageDimensions) => void;
  onCancel: () => void;
}

export function IconPickerSheet({ visible, onSelect, onCancel }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [resolvingIconId, setResolvingIconId] = useState<string | null>(null);

  const handleLibraryPick = async () => {
    try {
      const picked = await pickIconFromLibrary();
      if (picked) onSelect(picked.uri, picked.dimensions);
    } catch {
      Alert.alert("Couldn't load image", "Something went wrong picking that image. Try a different one.");
    }
  };

  const handleCameraPick = async () => {
    try {
      const picked = await pickIconFromCamera();
      if (picked) onSelect(picked.uri, picked.dimensions);
    } catch {
      Alert.alert("Couldn't use camera", "Something went wrong capturing that photo. Try again.");
    }
  };

  const handleBuiltInPick = async (iconId: string, moduleId: number) => {
    if (resolvingIconId) return;
    setResolvingIconId(iconId);
    try {
      const picked = await resolveBuiltInIconUri(moduleId);
      onSelect(picked.uri, picked.dimensions);
    } catch {
      Alert.alert("Couldn't load icon", "Something went wrong loading that icon. Try a different one.");
    } finally {
      setResolvingIconId(null);
    }
  };

  const packsWithIcons = BUILT_IN_ICON_PACKS.filter((pack) => pack.icons.length > 0);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Choose an icon</Text>

          <View style={styles.deviceRow}>
            <TouchableOpacity style={styles.deviceButton} onPress={handleLibraryPick}>
              <Text style={styles.deviceButtonLabel}>Choose from photos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deviceButton} onPress={handleCameraPick}>
              <Text style={styles.deviceButtonLabel}>Take a photo</Text>
            </TouchableOpacity>
          </View>

          {packsWithIcons.length > 0 && (
            <ScrollView style={styles.packScroll} contentContainerStyle={styles.packScrollContent}>
              {packsWithIcons.map((pack) => (
                <View key={pack.id} style={styles.packSection}>
                  <Text style={styles.sectionLabel}>{pack.label}</Text>
                  {pack.credit && <PackCreditLine credit={pack.credit} styles={styles} />}
                  <View style={styles.gridRow}>
                    {pack.icons.map((icon) => {
                      const resolving = resolvingIconId === icon.id;
                      return (
                        <TouchableOpacity
                          key={icon.id}
                          style={styles.iconTile}
                          onPress={() => handleBuiltInPick(icon.id, icon.source)}
                          disabled={resolving}
                        >
                          {resolving ? (
                            <ActivityIndicator color={colors.accent} style={styles.iconImage} />
                          ) : (
                            <Image source={icon.source} style={styles.iconImage} resizeMode="contain" />
                          )}
                          <Text style={styles.iconLabel} numberOfLines={3} ellipsizeMode="tail">
                            {icon.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
          )}

          {packsWithIcons.length === 0 && (
            <Text style={styles.emptyHint}>No built-in icons yet - pick one from your photos above.</Text>
          )}

          <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
            <Text style={styles.cancelButtonLabel}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function PackCreditLine({ credit, styles }: { credit: PackCredit; styles: ReturnType<typeof createStyles> }) {
  const parts = [credit.author];
  if (credit.source) parts.push(`via ${credit.source}`);
  if (credit.license) parts.push(credit.license);
  const text = `Icons by ${parts.join(" · ")}`;

  if (credit.url) {
    return (
      <TouchableOpacity onPress={() => Linking.openURL(credit.url!)}>
        <Text style={[styles.creditText, styles.creditTextLink]}>{text}</Text>
      </TouchableOpacity>
    );
  }

  return <Text style={styles.creditText}>{text}</Text>;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: "center",
      padding: 20,
    },
    card: {
      backgroundColor: colors.surfaceRaised,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 20,
      maxHeight: "80%",
    },
    title: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 16,
    },
    deviceRow: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 16,
    },
    deviceButton: {
      flex: 1,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
    },
    deviceButtonLabel: {
      color: colors.accent,
      fontSize: 13,
      fontWeight: "700",
      textAlign: "center",
    },
    packScroll: {
      maxHeight: 280,
    },
    packScrollContent: {
      paddingBottom: 8,
    },
    packSection: {
      marginBottom: 16,
    },
    sectionLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      marginBottom: 4,
    },
    creditText: {
      color: colors.textFaint,
      fontSize: 11,
      marginBottom: 10,
    },
    creditTextLink: {
      color: colors.link,
      textDecorationLine: "underline",
    },
    gridRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
    },
    iconTile: {
      width: 72,
      alignItems: "center",
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingVertical: 10,
    },
    iconImage: {
      width: 36,
      height: 36,
      marginBottom: 6,
    },
    iconLabel: {

      width: "100%",
      color: colors.textMuted,
      fontSize: 10,
      lineHeight: 13,
      textAlign: "center",
    },
    emptyHint: {
      color: colors.textFaint,
      fontSize: 12,
      textAlign: "center",
      marginBottom: 8,
    },
    cancelButton: {
      marginTop: 12,
      paddingVertical: 10,
      alignItems: "center",
    },
    cancelButtonLabel: {
      color: colors.textMuted,
      fontSize: 14,
      fontWeight: "600",
    },
  });
}
