import React, { useMemo, useState } from "react";
import { Alert, Dimensions, Share, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as Clipboard from "expo-clipboard";

import { ButtonDef, DEFAULT_SPEED_SIGN_SIZE } from "../connection/types";
import { useLayout } from "../layouts/useLayout";
import { ButtonEditSheet } from "../components/ButtonEditSheet";
import { CanvasButton } from "../components/CanvasButton";
import { CanvasSpeedSign } from "../components/CanvasSpeedSign";
import { generateButtonId } from "../layouts/layoutStorage";
import { AlignmentGuide } from "../layouts/alignment";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  onClose: () => void;
}

const SNAP_OPTIONS = [10, 20, 40];
const NEW_BUTTON_WIDTH = 110;
const NEW_BUTTON_HEIGHT = 88;
const NEW_BUTTON_GAP = 12;
const NEW_BUTTON_START_X = 12;
const NEW_BUTTON_START_Y = 12;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const CANVAS_TOP_OFFSET = 118;
const CANVAS_BOTTOM_OFFSET = 90;
const CANVAS_WIDTH = SCREEN_WIDTH;
const CANVAS_HEIGHT = SCREEN_HEIGHT - CANVAS_TOP_OFFSET - CANVAS_BOTTOM_OFFSET;

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

interface OccupiedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function findFreeSpot(
  existing: OccupiedRect[],
  width: number,
  height: number,
  canvasWidth: number
): { x: number; y: number } {
  const cols = Math.max(1, Math.floor((canvasWidth - NEW_BUTTON_START_X) / (width + NEW_BUTTON_GAP)));

  for (let row = 0; row < 100; row++) {
    for (let col = 0; col < cols; col++) {
      const x = NEW_BUTTON_START_X + col * (width + NEW_BUTTON_GAP);
      const y = NEW_BUTTON_START_Y + row * (height + NEW_BUTTON_GAP);
      const collides = existing.some((b) => rectsOverlap(x, y, width, height, b.x, b.y, b.width, b.height));
      if (!collides) {
        return { x, y };
      }
    }
  }

  const lowestBottom = existing.reduce((max, b) => Math.max(max, b.y + b.height), 0);
  return { x: NEW_BUTTON_START_X, y: lowestBottom + NEW_BUTTON_GAP };
}

export function LayoutEditorScreen({ onClose }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const {
    buttons,
    speedSign,
    addButton,
    updateButton,
    removeButton,
    resetToDefaults,
    exportCurrentLayout,
    importLayout,
    addSpeedSign,
    moveSpeedSign,
    resizeSpeedSign,
    removeSpeedSign,
  } = useLayout();

  const [editingButton, setEditingButton] = useState<ButtonDef | null | undefined>(undefined);
  const [selected, setSelected] = useState<{ type: "button" | "speedSign"; id: string } | null>(null);
  const selectedId = selected?.type === "button" ? selected.id : null;
  const speedSignSelected = selected?.type === "speedSign";
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [snapSize, setSnapSize] = useState(20);
  const [alignEnabled, setAlignEnabled] = useState(true);
  const [activeGuides, setActiveGuides] = useState<AlignmentGuide[]>([]);

  const openAddSheet = () => {
    setSelected(null);
    setEditingButton(null);
  };
  const openEditSheet = (button: ButtonDef) => setEditingButton(button);
  const closeSheet = () => setEditingButton(undefined);

  const handleSave = (
    result:
      | { kind: "button"; data: Omit<ButtonDef, "id" | "x" | "y"> & { width?: number; height?: number } }
      | { kind: "speed_sign" }
  ) => {
    const obstacles = speedSign ? [...buttons, speedSign] : buttons;

    if (result.kind === "speed_sign") {
      const { x, y } = findFreeSpot(obstacles, DEFAULT_SPEED_SIGN_SIZE, DEFAULT_SPEED_SIGN_SIZE, CANVAS_WIDTH);
      addSpeedSign(x, y);
      closeSheet();
      return;
    }

    const { width, height, ...rest } = result.data;
    const resolvedWidth = width ?? NEW_BUTTON_WIDTH;
    const resolvedHeight = height ?? NEW_BUTTON_HEIGHT;

    if (editingButton) {
      updateButton(editingButton.id, width != null && height != null ? result.data : rest);
    } else {
      const { x, y } = findFreeSpot(obstacles, resolvedWidth, resolvedHeight, CANVAS_WIDTH);
      addButton({
        ...rest,
        x,
        y,
        width: resolvedWidth,
        height: resolvedHeight,
      });
    }
    closeSheet();
  };

  const handleDeleteFromSheet = () => {
    if (editingButton) removeButton(editingButton.id);
    closeSheet();
  };

  const handleDeleteFromCanvas = (id: string) => {
    removeButton(id);
    setSelected(null);
    setActiveGuides([]);
  };

  const handleMove = (id: string, x: number, y: number) => {
    updateButton(id, { x, y });
  };

  const handleResize = (id: string, width: number, height: number) => {
    updateButton(id, { width, height });
  };

  const handleDeleteSpeedSign = () => {
    removeSpeedSign();
    setSelected(null);
  };

  const handleReset = () => {
    Alert.alert(
      "Clear layout?",
      "This removes every button and the speed sign from your layout. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            resetToDefaults();
            setSelected(null);
            setActiveGuides([]);
          },
        },
      ]
    );
  };

  const handleExport = async () => {
    const json = exportCurrentLayout();
    try {
      await Share.share({ message: json });
    } catch {
      await Clipboard.setStringAsync(json);
      Alert.alert("Copied", "Sharing wasn't available, so the layout was copied to your clipboard instead.");
    }
  };

  const handleImport = async () => {
    const clipboardText = await Clipboard.getStringAsync();
    if (!clipboardText.trim()) {
      Alert.alert("Nothing to import", "Copy a TruckBox layout to your clipboard first, then try again.");
      return;
    }

    Alert.alert(
      "Replace current layout?",
      "Importing will replace all buttons in your current layout with the one from your clipboard. This can't be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Replace",
          style: "destructive",
          onPress: () => {
            try {
              importLayout(clipboardText);
              setSelected(null);
              setActiveGuides([]);
              Alert.alert("Layout imported", "Your clipboard layout has replaced the current one.");
            } catch (err) {
              const message = err instanceof Error ? err.message : "Couldn't import that layout.";
              Alert.alert("Import failed", message);
            }
          },
        },
      ]
    );
  };

  const cycleSnapSize = () => {
    const currentIndex = SNAP_OPTIONS.indexOf(snapSize);
    const nextIndex = (currentIndex + 1) % SNAP_OPTIONS.length;
    setSnapSize(SNAP_OPTIONS[nextIndex]);
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose}>
            <Text style={styles.headerAction}>Done</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Edit Layout</Text>
          <TouchableOpacity onPress={openAddSheet}>
            <Text style={styles.headerAction}>Add</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.hint}>
          {selected
            ? "Drag to move, drag the corner to resize. Tap empty space when you're done."
            : "Tap a button to edit its name, key, and icon. Press and hold to drag it."}
        </Text>

        <View style={styles.toolbar}>
          <TouchableOpacity
            style={[styles.toolbarChip, snapEnabled && styles.toolbarChipActive]}
            onPress={() => setSnapEnabled((s) => !s)}
          >
            <Text style={[styles.toolbarChipLabel, snapEnabled && styles.toolbarChipLabelActive]}>
              Snap to grid
            </Text>
          </TouchableOpacity>
          {snapEnabled && (
            <TouchableOpacity style={styles.toolbarChip} onPress={cycleSnapSize}>
              <Text style={styles.toolbarChipLabel}>{snapSize}px</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.toolbarChip, alignEnabled && styles.toolbarChipActive]}
            onPress={() =>
              setAlignEnabled((a) => {
                if (a) setActiveGuides([]);
                return !a;
              })
            }
          >
            <Text style={[styles.toolbarChipLabel, alignEnabled && styles.toolbarChipLabelActive]}>
              Auto align
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.canvas}
          activeOpacity={1}
          onPress={() => setSelected(null)}
        >
          {buttons.map((button) => (
            <CanvasButton
              key={button.id}
              button={button}
              selected={selectedId === button.id}
              canvasWidth={CANVAS_WIDTH}
              canvasHeight={CANVAS_HEIGHT}
              snapEnabled={snapEnabled}
              snapSize={snapSize}
              alignEnabled={alignEnabled}
              otherButtons={buttons.filter((b) => b.id !== button.id)}
              onGuidesChange={setActiveGuides}
              onSelect={(id) => setSelected({ type: "button", id })}
              onEdit={openEditSheet}
              onDelete={handleDeleteFromCanvas}
              onMove={handleMove}
              onResize={handleResize}
            />
          ))}

          {speedSign && (
            <CanvasSpeedSign
              sign={speedSign}
              selected={speedSignSelected}
              canvasWidth={CANVAS_WIDTH}
              canvasHeight={CANVAS_HEIGHT}
              snapEnabled={snapEnabled}
              snapSize={snapSize}
              onSelect={(id) => setSelected({ type: "speedSign", id })}
              onDeselect={() => setSelected(null)}
              onDelete={handleDeleteSpeedSign}
              onMove={moveSpeedSign}
              onResize={resizeSpeedSign}
            />
          )}

          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {activeGuides.map((guide, index) =>
              guide.orientation === "vertical" ? (
                <View
                  key={`v-${index}`}
                  style={[
                    styles.guideLineVertical,
                    {
                      left: guide.position,
                      top: guide.spanStart,
                      height: Math.max(1, guide.spanEnd - guide.spanStart),
                    },
                  ]}
                />
              ) : (
                <View
                  key={`h-${index}`}
                  style={[
                    styles.guideLineHorizontal,
                    {
                      top: guide.position,
                      left: guide.spanStart,
                      width: Math.max(1, guide.spanEnd - guide.spanStart),
                    },
                  ]}
                />
              )
            )}
          </View>
        </TouchableOpacity>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.footerButton} onPress={handleExport}>
            <Text style={styles.footerButtonLabel}>Export</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.footerButton} onPress={handleImport}>
            <Text style={styles.footerButtonLabel}>Import</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.footerButton} onPress={handleReset}>
            <Text style={[styles.footerButtonLabel, styles.footerButtonDanger]}>Clear</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ButtonEditSheet
        visible={editingButton !== undefined}
        editingButton={editingButton ?? null}
        hasSpeedSign={speedSign !== null}
        onSave={handleSave}
        onDelete={editingButton ? handleDeleteFromSheet : undefined}
        onClose={closeSheet}
      />
    </GestureHandlerRootView>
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
      marginBottom: 8,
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
    hint: {
      color: colors.textFaint,
      fontSize: 12,
      textAlign: "center",
      marginBottom: 10,
      paddingHorizontal: 16,
    },
    toolbar: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
      marginBottom: 8,
    },
    toolbarChip: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 6,
      backgroundColor: colors.surface,
    },
    toolbarChipActive: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    toolbarChipLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: "600",
    },
    toolbarChipLabelActive: {
      color: colors.inkOnAccent,
    },
    canvas: {
      flex: 1,
      marginHorizontal: 0,
      backgroundColor: colors.surfaceAlt,
      overflow: "hidden",
    },
    guideLineVertical: {
      position: "absolute",
      width: 1,
      backgroundColor: colors.alignmentGuide,
    },
    guideLineHorizontal: {
      position: "absolute",
      height: 1,
      backgroundColor: colors.alignmentGuide,
    },
    footer: {
      flexDirection: "row",
      gap: 10,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 28,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    footerButton: {
      flex: 1,
      paddingVertical: 12,
      alignItems: "center",
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    footerButtonLabel: {
      color: colors.textMuted,
      fontSize: 14,
      fontWeight: "600",
    },
    footerButtonDanger: {
      color: colors.danger,
    },
  });
}
