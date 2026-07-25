import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import {
  ButtonDef,
  DEFAULT_ICON_SCALE,
  MAX_IMAGE_BUTTON_WIDTH,
  MIN_IMAGE_BUTTON_WIDTH,
} from "../connection/types";
import { formatKeyLabel } from "./KeyPicker";
import { ALIGNMENT_THRESHOLD_PX, AlignableRect, AlignmentGuide } from "../layouts/alignment";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

const MIN_SIZE = 48;

const LONG_PRESS_MIN_DURATION_MS = 250;

interface Props {
  button: ButtonDef;
  selected: boolean;
  canvasWidth: number;
  canvasHeight: number;
  snapEnabled: boolean;
  snapSize: number;

  alignEnabled: boolean;

  otherButtons: AlignableRect[];

  onGuidesChange: (guides: AlignmentGuide[]) => void;
  onSelect: (id: string) => void;
  onEdit: (button: ButtonDef) => void;
  onDelete: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onResize: (id: string, width: number, height: number) => void;
}

function snap(value: number, snapEnabled: boolean, snapSize: number): number {
  if (!snapEnabled) return value;
  return Math.round(value / snapSize) * snapSize;
}

function edgesOfRect(rect: AlignableRect) {
  "worklet";
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  return {
    left: rect.x,
    right: rect.x + rect.width,
    centerX,
    top: rect.y,
    bottom: rect.y + rect.height,
    centerY,
  };
}

function computeAlignmentInline(
  draggedWidth: number,
  draggedHeight: number,
  candidateX: number,
  candidateY: number,
  others: AlignableRect[],
  threshold: number
): { x: number; y: number; guides: AlignmentGuide[] } {
  "worklet";

  const draggedLeft = candidateX;
  const draggedRight = candidateX + draggedWidth;
  const draggedCenterX = candidateX + draggedWidth / 2;
  const draggedTop = candidateY;
  const draggedBottom = candidateY + draggedHeight;
  const draggedCenterY = candidateY + draggedHeight / 2;

  let bestVerticalDelta = Infinity;
  let bestVertical: { snappedX: number; guide: AlignmentGuide } | null = null;
  let bestHorizontalDelta = Infinity;
  let bestHorizontal: { snappedY: number; guide: AlignmentGuide } | null = null;

  for (const other of others) {
    const o = edgesOfRect(other);

    const verticalPairs: [number, number, number][] = [
      [draggedLeft, o.left, draggedLeft - o.left],
      [draggedLeft, o.centerX, draggedLeft - o.centerX],
      [draggedLeft, o.right, draggedLeft - o.right],
      [draggedCenterX, o.left, draggedCenterX - o.left],
      [draggedCenterX, o.centerX, draggedCenterX - o.centerX],
      [draggedCenterX, o.right, draggedCenterX - o.right],
      [draggedRight, o.left, draggedRight - o.left],
      [draggedRight, o.centerX, draggedRight - o.centerX],
      [draggedRight, o.right, draggedRight - o.right],
    ];

    for (const [, otherEdge, delta] of verticalPairs) {
      const absDelta = Math.abs(delta);
      if (absDelta <= threshold && absDelta < bestVerticalDelta) {
        bestVerticalDelta = absDelta;
        const snappedX = candidateX - delta;
        const spanTop = Math.min(draggedTop, o.top);
        const spanBottom = Math.max(draggedBottom, o.bottom);
        bestVertical = {
          snappedX,
          guide: {
            orientation: "vertical",
            position: otherEdge,
            spanStart: spanTop,
            spanEnd: spanBottom,
          },
        };
      }
    }

    const horizontalPairs: [number, number, number][] = [
      [draggedTop, o.top, draggedTop - o.top],
      [draggedTop, o.centerY, draggedTop - o.centerY],
      [draggedTop, o.bottom, draggedTop - o.bottom],
      [draggedCenterY, o.top, draggedCenterY - o.top],
      [draggedCenterY, o.centerY, draggedCenterY - o.centerY],
      [draggedCenterY, o.bottom, draggedCenterY - o.bottom],
      [draggedBottom, o.top, draggedBottom - o.top],
      [draggedBottom, o.centerY, draggedBottom - o.centerY],
      [draggedBottom, o.bottom, draggedBottom - o.bottom],
    ];

    for (const [, otherEdge, delta] of horizontalPairs) {
      const absDelta = Math.abs(delta);
      if (absDelta <= threshold && absDelta < bestHorizontalDelta) {
        bestHorizontalDelta = absDelta;
        const snappedY = candidateY - delta;
        const spanLeft = Math.min(draggedLeft, o.left);
        const spanRight = Math.max(draggedRight, o.right);
        bestHorizontal = {
          snappedY,
          guide: {
            orientation: "horizontal",
            position: otherEdge,
            spanStart: spanLeft,
            spanEnd: spanRight,
          },
        };
      }
    }
  }

  const guides: AlignmentGuide[] = [];
  let resultX = candidateX;
  let resultY = candidateY;

  if (bestVertical) {
    resultX = bestVertical.snappedX;
    guides.push(bestVertical.guide);
  }
  if (bestHorizontal) {
    resultY = bestHorizontal.snappedY;
    guides.push(bestHorizontal.guide);
  }

  return { x: resultX, y: resultY, guides };
}

function guidesEqualInline(a: AlignmentGuide[], b: AlignmentGuide[]): boolean {
  "worklet";
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].orientation !== b[i].orientation ||
      a[i].position !== b[i].position ||
      a[i].spanStart !== b[i].spanStart ||
      a[i].spanEnd !== b[i].spanEnd
    ) {
      return false;
    }
  }
  return true;
}

interface RatioLockedSize {
  width: number;
  height: number;
}

function resolveImageFillResize(
  dw: number,
  dh: number,
  startWidth: number,
  startHeight: number,
  ratio: number,
  minWidth: number,
  maxWidth: number,
  minHeight: number,
  maxHeight: number
): RatioLockedSize {
  "worklet";

  const diagonalLength = Math.sqrt(ratio * ratio + 1);
  const unitW = ratio / diagonalLength;
  const unitH = 1 / diagonalLength;

  const distanceAlongDiagonal = dw * unitW + dh * unitH;

  const dWidth = distanceAlongDiagonal * unitW;

  const minWidthForHeightFloor = minHeight * ratio;
  const maxWidthFromHeightCeiling = maxHeight * ratio;
  const rawWidth = Math.max(minWidth, minWidthForHeightFloor, startWidth + dWidth);
  const width = Math.min(rawWidth, maxWidth, maxWidthFromHeightCeiling);
  const height = width / ratio;

  return { width, height };
}

export function CanvasButton({
  button,
  selected,
  canvasWidth,
  canvasHeight,
  snapEnabled,
  snapSize,
  alignEnabled,
  otherButtons,
  onGuidesChange,
  onSelect,
  onEdit,
  onDelete,
  onMove,
  onResize,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const width = useSharedValue(button.width);
  const height = useSharedValue(button.height);

  const otherButtonsShared = useSharedValue<AlignableRect[]>(otherButtons);

  const alignEnabledShared = useSharedValue(alignEnabled);

  const isImageFillShared = useSharedValue(button.appearance === "image_fill" && !!button.imageAspectRatio);
  const imageAspectRatioShared = useSharedValue(button.imageAspectRatio ?? 0);

  const lastReportedGuides = useSharedValue<AlignmentGuide[]>([]);

  const endedNormally = useSharedValue(false);

  React.useEffect(() => {
    otherButtonsShared.value = otherButtons;
  }, [otherButtons]);

  React.useEffect(() => {
    alignEnabledShared.value = alignEnabled;
  }, [alignEnabled]);

  React.useEffect(() => {
    isImageFillShared.value = button.appearance === "image_fill" && !!button.imageAspectRatio;
    imageAspectRatioShared.value = button.imageAspectRatio ?? 0;
  }, [button.appearance, button.imageAspectRatio]);

  const startX = useSharedValue(button.x);
  const startY = useSharedValue(button.y);
  const startWidth = useSharedValue(button.width);
  const startHeight = useSharedValue(button.height);

  React.useEffect(() => {
    startX.value = button.x;
    startY.value = button.y;
    width.value = button.width;
    height.value = button.height;
    translateX.value = 0;
    translateY.value = 0;
  }, [button.x, button.y, button.width, button.height]);

  const liveX = useSharedValue(button.x);
  const liveY = useSharedValue(button.y);

  const commitMove = () => {
    onMove(button.id, snap(liveX.value, snapEnabled, snapSize), snap(liveY.value, snapEnabled, snapSize));
  };

  const commitResize = (dw: number, dh: number) => {
    const isImageFillResize = button.appearance === "image_fill" && !!button.imageAspectRatio;

    if (isImageFillResize) {
      const ratio = button.imageAspectRatio!;
      const widthCeiling = Math.min(MAX_IMAGE_BUTTON_WIDTH, canvasWidth - startX.value);
      const heightCeiling = canvasHeight - startY.value;

      const resolved = resolveImageFillResize(
        dw,
        dh,
        startWidth.value,
        startHeight.value,
        ratio,
        MIN_IMAGE_BUTTON_WIDTH,
        widthCeiling,
        MIN_SIZE,
        heightCeiling
      );

      const snappedWidth = snap(resolved.width, snapEnabled, snapSize);
      const derivedHeight = snappedWidth / ratio;

      onResize(button.id, Math.round(snappedWidth), Math.round(derivedHeight));
      return;
    }

    const rawWidth = Math.max(MIN_SIZE, startWidth.value + dw);
    const rawHeight = Math.max(MIN_SIZE, startHeight.value + dh);
    const clampedWidth = Math.min(canvasWidth - startX.value, rawWidth);
    const clampedHeight = Math.min(canvasHeight - startY.value, rawHeight);
    onResize(button.id, snap(clampedWidth, snapEnabled, snapSize), snap(clampedHeight, snapEnabled, snapSize));
  };

  const reportGuides = (guides: AlignmentGuide[]) => {
    onGuidesChange(guides);
  };

  const moveGesture = Gesture.Pan()
    .onStart(() => {
      startX.value = button.x;
      startY.value = button.y;
      liveX.value = button.x;
      liveY.value = button.y;
    })
    .onUpdate((e) => {

      const rawX = startX.value + e.translationX;
      const rawY = startY.value + e.translationY;
      const clampedX = Math.max(0, Math.min(canvasWidth - width.value, rawX));
      const clampedY = Math.max(0, Math.min(canvasHeight - height.value, rawY));

      if (!alignEnabledShared.value) {

        liveX.value = clampedX;
        liveY.value = clampedY;
        translateX.value = clampedX - button.x;
        translateY.value = clampedY - button.y;
        if (lastReportedGuides.value.length > 0) {
          lastReportedGuides.value = [];
          runOnJS(reportGuides)([]);
        }
        return;
      }

      const result = computeAlignmentInline(
        width.value,
        height.value,
        clampedX,
        clampedY,
        otherButtonsShared.value,
        ALIGNMENT_THRESHOLD_PX
      );

      liveX.value = result.x;
      liveY.value = result.y;

      translateX.value = result.x - button.x;
      translateY.value = result.y - button.y;

      if (!guidesEqualInline(result.guides, lastReportedGuides.value)) {
        lastReportedGuides.value = result.guides;
        runOnJS(reportGuides)(result.guides);
      }
    })
    .onEnd(() => {

      endedNormally.value = true;
      runOnJS(commitMove)();
    })
    .onFinalize(() => {

      if (!endedNormally.value) {
        translateX.value = 0;
        translateY.value = 0;
      }
      endedNormally.value = false;
      if (lastReportedGuides.value.length > 0) {
        lastReportedGuides.value = [];
        runOnJS(reportGuides)([]);
      }
    });

  const longPressGesture = Gesture.LongPress()
    .minDuration(LONG_PRESS_MIN_DURATION_MS)
    .onStart(() => {
      runOnJS(onSelect)(button.id);
    });

  const dragGesture = Gesture.Simultaneous(longPressGesture, moveGesture);

  const resizeGesture = Gesture.Pan()
    .enabled(selected)
    .onStart(() => {
      startWidth.value = button.width;
      startHeight.value = button.height;
      startX.value = button.x;
    })
    .onUpdate((e) => {
      if (isImageFillShared.value && imageAspectRatioShared.value > 0) {
        const widthCeiling = Math.min(MAX_IMAGE_BUTTON_WIDTH, canvasWidth - startX.value);
        const heightCeiling = canvasHeight - startY.value;
        const resolved = resolveImageFillResize(
          e.translationX,
          e.translationY,
          startWidth.value,
          startHeight.value,
          imageAspectRatioShared.value,
          MIN_IMAGE_BUTTON_WIDTH,
          widthCeiling,
          MIN_SIZE,
          heightCeiling
        );
        width.value = resolved.width;
        height.value = resolved.height;
        return;
      }
      width.value = Math.max(MIN_SIZE, startWidth.value + e.translationX);
      height.value = Math.max(MIN_SIZE, startHeight.value + e.translationY);
    })
    .onEnd((e) => {
      runOnJS(commitResize)(e.translationX, e.translationY);
    });

  const tapGesture = Gesture.Tap().onEnd(() => {
    runOnJS(onEdit)(button);
  });

  const composedGesture = Gesture.Exclusive(dragGesture, tapGesture);

  const containerStyle = useAnimatedStyle(() => ({
    left: button.x,
    top: button.y,
    width: width.value,
    height: height.value,
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
  }));

  const isImageFill = button.appearance === "image_fill";
  const showIcon = button.appearance === "icon" || button.appearance === "icon_text";
  const showLabel = button.appearance === "text" || button.appearance === "icon_text";
  const textStyle = button.textStyle;

  const baseIconPercent = button.appearance === "icon" ? 78 : 50;
  const iconScale = button.iconScale ?? DEFAULT_ICON_SCALE;
  const iconSizePercent = `${Math.min(100, baseIconPercent * iconScale)}%`;

  return (
    <Animated.View style={[styles.container, containerStyle]}>
      <GestureDetector gesture={composedGesture}>
        <View style={[styles.button, isImageFill && styles.buttonImageFill, selected && styles.buttonSelected]}>
          {isImageFill && button.iconUri && (
            <Animated.Image
              source={{ uri: button.iconUri }}
              style={[styles.imageFill, { width: button.width, height: button.height }]}
              resizeMode="contain"
            />
          )}
          {showIcon && button.iconUri && (
            <Animated.Image
              source={{ uri: button.iconUri }}
              style={[
                styles.icon,
                { width: iconSizePercent, height: iconSizePercent },
                button.appearance === "icon" && styles.iconStandalone,
              ]}
              resizeMode="contain"
            />
          )}
          {showLabel && (
            <Text
              style={[
                styles.label,
                textStyle && {
                  color: textStyle.color,
                  fontWeight: textStyle.bold ? "800" : "500",
                  letterSpacing: textStyle.letterSpacing,
                  ...(textStyle.outline
                    ? {
                        textShadowColor: textStyle.outlineColor,
                        textShadowOffset: { width: 1, height: 1 },
                        textShadowRadius: 1,
                      }
                    : {}),
                },
              ]}
              numberOfLines={2}
            >
              {button.label}
            </Text>
          )}
        </View>
      </GestureDetector>

      {selected && (
        <>
          <TouchableOpacity style={styles.deleteBadge} onPress={() => onDelete(button.id)}>
            <Text style={styles.deleteBadgeLabel}>×</Text>
          </TouchableOpacity>

          <GestureDetector gesture={resizeGesture}>
            <View style={styles.resizeHandle}>
              <View style={styles.resizeHandleDot} />
            </View>
          </GestureDetector>
        </>
      )}
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      position: "absolute",
    },
    button: {
      flex: 1,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 6,
    },
    buttonSelected: {
      borderColor: colors.accent,
      borderWidth: 2,
    },

    buttonImageFill: {
      paddingHorizontal: 0,
      overflow: "hidden",
    },
    imageFill: {
      position: "absolute",
      top: 0,
      left: 0,
      borderRadius: 12,
    },
    icon: {
      marginBottom: 2,
    },
    iconStandalone: {
      marginBottom: 0,
    },
    label: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "600",
      textAlign: "center",
    },
    deleteBadge: {
      position: "absolute",
      top: -10,
      left: -10,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.danger,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    },
    deleteBadgeLabel: {
      color: colors.inkOnDanger,
      fontSize: 16,
      fontWeight: "700",
      lineHeight: 18,
    },
    resizeHandle: {
      position: "absolute",
      bottom: -14,
      right: -14,
      width: 28,
      height: 28,
      alignItems: "center",
      justifyContent: "center",
      zIndex: 10,
    },
    resizeHandleDot: {
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: colors.accent,
      borderWidth: 2,
      borderColor: colors.background,
    },
  });
}
