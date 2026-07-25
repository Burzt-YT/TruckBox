import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  ButtonAppearance,
  ButtonDef,
  DEFAULT_ICON_SCALE,
  DEFAULT_ICON_TEXT_STYLE,
  DEFAULT_IMAGE_BUTTON_WIDTH,
  IconTextStyle,
  MAX_ICON_SCALE,
  MIN_ICON_SCALE,
} from "../connection/types";
import { formatKeyLabel, KeyPicker } from "./KeyPicker";
import { IconPickerSheet } from "./IconPickerSheet";
import { ColorSwatchPicker } from "./ColorSwatchPicker";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  visible: boolean;

  editingButton: ButtonDef | null;

  hasSpeedSign: boolean;

  onSave: (
    result:
      | { kind: "button"; data: Omit<ButtonDef, "id" | "x" | "y"> & { width?: number; height?: number } }
      | { kind: "speed_sign" }
  ) => void;
  onDelete?: () => void;
  onClose: () => void;
}

const APPEARANCE_OPTIONS: { value: ButtonAppearance; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "icon", label: "Icon" },
  { value: "icon_text", label: "Icon + Text" },
  { value: "image_fill", label: "Image" },
];

type SheetSelection = ButtonAppearance | "speed_sign";

export function ButtonEditSheet({ visible, editingButton, hasSpeedSign, onSave, onDelete, onClose }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [holdable, setHoldable] = useState(false);
  const [appearance, setAppearance] = useState<SheetSelection>("text");
  const [iconUri, setIconUri] = useState<string | undefined>(undefined);
  const [iconScale, setIconScale] = useState<number>(DEFAULT_ICON_SCALE);
  const [textStyle, setTextStyle] = useState<IconTextStyle>(DEFAULT_ICON_TEXT_STYLE);

  const [imageAspectRatio, setImageAspectRatio] = useState<number | undefined>(undefined);

  const [keyPickerVisible, setKeyPickerVisible] = useState(false);
  const [iconPickerVisible, setIconPickerVisible] = useState(false);

  useEffect(() => {
    if (visible) {
      setLabel(editingButton?.label ?? "");
      setKey(editingButton?.key ?? "");
      setHoldable(editingButton?.holdable ?? false);
      setAppearance(editingButton?.appearance ?? "text");
      setIconUri(editingButton?.iconUri);
      setIconScale(editingButton?.iconScale ?? DEFAULT_ICON_SCALE);
      setTextStyle(editingButton?.textStyle ?? DEFAULT_ICON_TEXT_STYLE);
      setImageAspectRatio(editingButton?.imageAspectRatio);
    }
  }, [visible, editingButton]);

  const isEditing = editingButton !== null;

  const handleSave = () => {

    if (appearance === "speed_sign") {
      onSave({ kind: "speed_sign" });
      return;
    }

    const trimmedLabel = label.trim();
    if (!trimmedLabel) {
      Alert.alert("Missing label", "Give the button a name.");
      return;
    }
    if (!key) {
      Alert.alert("Missing key", "Choose a key for this button.");
      return;
    }
    if ((appearance === "icon" || appearance === "icon_text" || appearance === "image_fill") && !iconUri) {
      Alert.alert(
        appearance === "image_fill" ? "Missing image" : "Missing icon",
        appearance === "image_fill" ? "Choose an image for this button." : "Choose an icon for this button."
      );
      return;
    }

    const isImageFill = appearance === "image_fill";

    const needsStartingSize = isImageFill && !isEditing;
    const startingWidth = needsStartingSize ? DEFAULT_IMAGE_BUTTON_WIDTH : undefined;
    const startingHeight =
      needsStartingSize && imageAspectRatio
        ? Math.round(DEFAULT_IMAGE_BUTTON_WIDTH / imageAspectRatio)
        : undefined;

    onSave({
      kind: "button",
      data: {
        label: trimmedLabel,
        key,
        holdable,
        appearance,
        iconUri: appearance === "text" ? undefined : iconUri,

        iconScale: appearance === "icon" || appearance === "icon_text" ? iconScale : undefined,
        textStyle: appearance === "icon_text" ? textStyle : undefined,
        imageAspectRatio: isImageFill ? imageAspectRatio : undefined,
        width: startingWidth,
        height: startingHeight,
      },
    });
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete button?",
      `"${editingButton?.label}" will be removed from your layout.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: onDelete },
      ]
    );
  };

  const isSpeedSign = appearance === "speed_sign";

  const showButtonFields = !isSpeedSign;
  const showImagePicker = appearance === "icon" || appearance === "icon_text" || appearance === "image_fill";

  const showIconScaleField = appearance === "icon" || appearance === "icon_text";
  const showTextStyleFields = appearance === "icon_text";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>{isEditing ? "Edit button" : "Add button"}</Text>

            <Text style={styles.fieldLabel}>Button type</Text>
            <View style={styles.appearanceRow}>
              {APPEARANCE_OPTIONS.map((option) => {
                const active = appearance === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.appearanceChip, active && styles.appearanceChipActive]}
                    onPress={() => setAppearance(option.value)}
                  >
                    <Text style={[styles.appearanceLabel, active && styles.appearanceLabelActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {

}
              {!isEditing && !hasSpeedSign && (
                <TouchableOpacity
                  key="speed_sign"
                  style={[styles.appearanceChip, isSpeedSign && styles.appearanceChipActive]}
                  onPress={() => setAppearance("speed_sign")}
                >
                  <Text style={[styles.appearanceLabel, isSpeedSign && styles.appearanceLabelActive]}>
                    Speed sign
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {isSpeedSign && (
              <Text style={styles.holdableHint}>
                Shows the current speed limit as a road sign on the button grid. Only one can be added -
                drag it and resize it on the canvas after adding.
              </Text>
            )}

            {showButtonFields && (
              <>
                <Text style={styles.fieldLabel}>Label</Text>
                <TextInput
                  style={styles.input}
                  placeholder="e.g. Horn"
                  placeholderTextColor={colors.textFaint}
                  value={label}
                  onChangeText={setLabel}
                  maxLength={24}
                />

                {showImagePicker && (
                  <>
                    <Text style={styles.fieldLabel}>{appearance === "image_fill" ? "Image" : "Icon"}</Text>
                    <TouchableOpacity
                      style={[styles.iconField, appearance === "image_fill" && styles.imageFillField]}
                      onPress={() => setIconPickerVisible(true)}
                    >
                      {iconUri ? (
                        <Image
                          source={{ uri: iconUri }}
                          style={appearance === "image_fill" ? styles.imageFillPreview : styles.iconPreview}
                          resizeMode="contain"
                        />
                      ) : (
                        <Text style={styles.iconFieldPlaceholder}>
                          {appearance === "image_fill" ? "Choose an image…" : "Choose an icon…"}
                        </Text>
                      )}
                    </TouchableOpacity>
                    {appearance === "image_fill" && (
                      <Text style={styles.holdableHint}>
                        The button takes the shape of the image, so nothing gets cropped. Drag the resize
                        handle on the canvas to change its size.
                      </Text>
                    )}

                    {showIconScaleField && (
                      <>
                        <Text style={styles.fieldLabel}>Icon size: {Math.round(iconScale * 100)}%</Text>
                        <View style={styles.stepperRow}>
                          <TouchableOpacity
                            style={styles.stepperButton}
                            onPress={() =>
                              setIconScale((s) => Math.max(MIN_ICON_SCALE, Math.round((s - 0.1) * 10) / 10))
                            }
                          >
                            <Text style={styles.stepperButtonLabel}>−</Text>
                          </TouchableOpacity>
                          <View style={styles.stepperTrack}>
                            <View
                              style={[
                                styles.stepperFill,
                                {
                                  width: `${Math.min(
                                    100,
                                    ((iconScale - MIN_ICON_SCALE) / (MAX_ICON_SCALE - MIN_ICON_SCALE)) * 100
                                  )}%`,
                                },
                              ]}
                            />
                          </View>
                          <TouchableOpacity
                            style={styles.stepperButton}
                            onPress={() =>
                              setIconScale((s) => Math.min(MAX_ICON_SCALE, Math.round((s + 0.1) * 10) / 10))
                            }
                          >
                            <Text style={styles.stepperButtonLabel}>+</Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </>
                )}

                {showTextStyleFields && (
                  <>
                    <Text style={styles.fieldLabel}>Text color</Text>
                    <View style={styles.styleBlock}>
                      <ColorSwatchPicker
                        value={textStyle.color}
                        onChange={(color) => setTextStyle((s) => ({ ...s, color }))}
                      />
                    </View>

                    <View style={styles.toggleRow}>
                      <Text style={styles.toggleLabel}>Bold</Text>
                      <Switch
                        value={textStyle.bold}
                        onValueChange={(bold) => setTextStyle((s) => ({ ...s, bold }))}
                        trackColor={{ false: colors.border, true: colors.accent }}
                        thumbColor={colors.text}
                      />
                    </View>

                    <Text style={styles.fieldLabel}>
                      Letter spacing: {textStyle.letterSpacing.toFixed(1)}px
                    </Text>
                    <View style={styles.stepperRow}>
                      <TouchableOpacity
                        style={styles.stepperButton}
                        onPress={() =>
                          setTextStyle((s) => ({ ...s, letterSpacing: Math.max(0, s.letterSpacing - 0.5) }))
                        }
                      >
                        <Text style={styles.stepperButtonLabel}>−</Text>
                      </TouchableOpacity>
                      <View style={styles.stepperTrack}>
                        <View
                          style={[
                            styles.stepperFill,
                            { width: `${Math.min(100, (textStyle.letterSpacing / 6) * 100)}%` },
                          ]}
                        />
                      </View>
                      <TouchableOpacity
                        style={styles.stepperButton}
                        onPress={() =>
                          setTextStyle((s) => ({ ...s, letterSpacing: Math.min(6, s.letterSpacing + 0.5) }))
                        }
                      >
                        <Text style={styles.stepperButtonLabel}>+</Text>
                      </TouchableOpacity>
                    </View>

                    <View style={styles.toggleRow}>
                      <Text style={styles.toggleLabel}>Text outline</Text>
                      <Switch
                        value={textStyle.outline}
                        onValueChange={(outline) => setTextStyle((s) => ({ ...s, outline }))}
                        trackColor={{ false: colors.border, true: colors.accent }}
                        thumbColor={colors.text}
                      />
                    </View>

                    {textStyle.outline && (
                      <>
                        <Text style={styles.fieldLabel}>Outline color</Text>
                        <View style={styles.styleBlock}>
                          <ColorSwatchPicker
                            value={textStyle.outlineColor}
                            onChange={(outlineColor) => setTextStyle((s) => ({ ...s, outlineColor }))}
                          />
                        </View>
                      </>
                    )}
                  </>
                )}

                <Text style={styles.fieldLabel}>Key</Text>
                <TouchableOpacity style={styles.keyField} onPress={() => setKeyPickerVisible(true)}>
                  <Text style={key ? styles.keyFieldText : styles.keyFieldPlaceholder}>
                    {key ? formatKeyLabel(key) : "Choose a key…"}
                  </Text>
                </TouchableOpacity>

                <View style={styles.holdableRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Hold to activate</Text>
                    <Text style={styles.holdableHint}>
                      On: key stays down while you hold the button. Off: a tap sends the key immediately.
                    </Text>
                  </View>
                  <Switch
                    value={holdable}
                    onValueChange={setHoldable}
                    trackColor={{ false: colors.border, true: colors.accent }}
                    thumbColor={colors.text}
                  />
                </View>
              </>
            )}

            <View style={styles.actions}>
              <TouchableOpacity style={styles.secondaryButton} onPress={onClose}>
                <Text style={styles.secondaryButtonLabel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.primaryButton} onPress={handleSave}>
                <Text style={styles.primaryButtonLabel}>Save</Text>
              </TouchableOpacity>
            </View>

            {isEditing && onDelete && (
              <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
                <Text style={styles.deleteButtonLabel}>Delete button</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>

      <KeyPicker
        visible={keyPickerVisible}
        initialKey={key}
        onConfirm={(newKey) => {
          setKey(newKey);
          setKeyPickerVisible(false);
        }}
        onCancel={() => setKeyPickerVisible(false)}
      />

      <IconPickerSheet
        visible={iconPickerVisible}
        onSelect={(uri, dimensions) => {
          setIconUri(uri);

          if (dimensions.height > 0) {
            setImageAspectRatio(dimensions.width / dimensions.height);
          }
          setIconPickerVisible(false);
        }}
        onCancel={() => setIconPickerVisible(false)}
      />
    </Modal>
  );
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
      maxHeight: "88%",
    },
    title: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 16,
    },
    fieldLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      marginBottom: 6,
    },
    input: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      color: colors.text,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 16,
      fontSize: 15,
    },
    appearanceRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 16,
    },
    appearanceChip: {
      flex: 1,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingVertical: 10,
      alignItems: "center",
      backgroundColor: colors.background,
    },
    appearanceChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    appearanceLabel: {
      color: colors.textMuted,
      fontWeight: "600",
      fontSize: 12,
      textAlign: "center",
    },
    appearanceLabelActive: {

      color: colors.inkOnAccent,
    },
    iconField: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 16,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 64,
    },
    iconPreview: {
      width: 44,
      height: 44,
    },

    imageFillField: {
      padding: 8,
      height: 84,
    },
    imageFillPreview: {
      width: "100%",
      height: "100%",
    },
    iconFieldPlaceholder: {
      color: colors.textFaint,
      fontSize: 15,
    },
    styleBlock: {
      marginBottom: 16,
    },
    toggleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 16,
    },
    toggleLabel: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "600",
    },
    stepperRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 16,
    },
    stepperButton: {
      width: 40,
      height: 40,
      borderRadius: 10,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    stepperButtonLabel: {
      color: colors.accent,
      fontSize: 20,
      fontWeight: "700",
    },
    stepperTrack: {
      flex: 1,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.border,
      overflow: "hidden",
    },
    stepperFill: {
      height: "100%",
      backgroundColor: colors.accent,
      borderRadius: 3,
    },
    keyField: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 16,
    },
    keyFieldText: {
      color: colors.accent,
      fontSize: 15,
      fontWeight: "700",
    },
    keyFieldPlaceholder: {
      color: colors.textFaint,
      fontSize: 15,
    },
    holdableRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 20,
      gap: 12,
    },
    holdableHint: {
      color: colors.textFaint,
      fontSize: 12,
      marginTop: 4,
    },
    actions: {
      flexDirection: "row",
      gap: 10,
    },
    secondaryButton: {
      flex: 1,
      paddingVertical: 12,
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
    primaryButton: {
      flex: 1,
      backgroundColor: colors.accent,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
    },
    primaryButtonLabel: {

      color: colors.inkOnAccent,
      fontWeight: "700",
      fontSize: 14,
    },
    deleteButton: {
      marginTop: 12,
      paddingVertical: 10,
      alignItems: "center",
    },
    deleteButtonLabel: {
      color: colors.danger,
      fontSize: 14,
      fontWeight: "600",
    },
  });
}
