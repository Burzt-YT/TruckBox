import React, { useMemo } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { MAX_SPEED_SIGN_SIZE, MIN_SPEED_SIGN_SIZE, SpeedSignDef } from "../connection/types";
import { SpeedLimitSign } from "./SpeedLimitSign";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

const LONG_PRESS_MIN_DURATION_MS = 250;

interface Props {
  sign: SpeedSignDef;
  selected: boolean;
  canvasWidth: number;
  canvasHeight: number;
  snapEnabled: boolean;
  snapSize: number;
  onSelect: (id: string) => void;
  onDeselect: () => void;
  onDelete: () => void;
  onMove: (x: number, y: number) => void;
  onResize: (width: number, height: number) => void;
}

function snap(value: number, snapEnabled: boolean, snapSize: number): number {
  if (!snapEnabled) return value;
  return Math.round(value / snapSize) * snapSize;
}

export function CanvasSpeedSign({
  sign,
  selected,
  canvasWidth,
  canvasHeight,
  snapEnabled,
  snapSize,
  onSelect,
  onDeselect,
  onDelete,
  onMove,
  onResize,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const width = useSharedValue(sign.width);
  const height = useSharedValue(sign.height);

  const startX = useSharedValue(sign.x);
  const startY = useSharedValue(sign.y);
  const startWidth = useSharedValue(sign.width);
  const startHeight = useSharedValue(sign.height);

  React.useEffect(() => {
    startX.value = sign.x;
    startY.value = sign.y;
    width.value = sign.width;
    height.value = sign.height;
    translateX.value = 0;
    translateY.value = 0;
  }, [sign.x, sign.y, sign.width, sign.height]);

  const liveX = useSharedValue(sign.x);
  const liveY = useSharedValue(sign.y);

  const endedNormally = useSharedValue(false);

  const commitMove = () => {
    onMove(snap(liveX.value, snapEnabled, snapSize), snap(liveY.value, snapEnabled, snapSize));
  };

  const commitResize = (dw: number, dh: number) => {
    const rawWidth = Math.max(MIN_SPEED_SIGN_SIZE, startWidth.value + dw);
    const rawHeight = Math.max(MIN_SPEED_SIGN_SIZE, startHeight.value + dh);
    const clampedWidth = Math.min(MAX_SPEED_SIGN_SIZE, canvasWidth - startX.value, rawWidth);
    const clampedHeight = Math.min(MAX_SPEED_SIGN_SIZE, canvasHeight - startY.value, rawHeight);
    onResize(snap(clampedWidth, snapEnabled, snapSize), snap(clampedHeight, snapEnabled, snapSize));
  };

  const moveGesture = Gesture.Pan()
    .onStart(() => {
      startX.value = sign.x;
      startY.value = sign.y;
      liveX.value = sign.x;
      liveY.value = sign.y;
    })
    .onUpdate((e) => {
      const rawX = startX.value + e.translationX;
      const rawY = startY.value + e.translationY;
      const clampedX = Math.max(0, Math.min(canvasWidth - width.value, rawX));
      const clampedY = Math.max(0, Math.min(canvasHeight - height.value, rawY));
      liveX.value = clampedX;
      liveY.value = clampedY;
      translateX.value = clampedX - sign.x;
      translateY.value = clampedY - sign.y;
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
    });

  const longPressGesture = Gesture.LongPress()
    .minDuration(LONG_PRESS_MIN_DURATION_MS)
    .onStart(() => {
      runOnJS(onSelect)(sign.id);
    });

  const dragGesture = Gesture.Simultaneous(longPressGesture, moveGesture);

  const resizeGesture = Gesture.Pan()
    .enabled(selected)
    .onStart(() => {
      startWidth.value = sign.width;
      startHeight.value = sign.height;
      startX.value = sign.x;
      startY.value = sign.y;
    })
    .onUpdate((e) => {
      width.value = Math.max(MIN_SPEED_SIGN_SIZE, Math.min(MAX_SPEED_SIGN_SIZE, startWidth.value + e.translationX));
      height.value = Math.max(MIN_SPEED_SIGN_SIZE, Math.min(MAX_SPEED_SIGN_SIZE, startHeight.value + e.translationY));
    })
    .onEnd((e) => {
      runOnJS(commitResize)(e.translationX, e.translationY);
    });

  const tapGesture = Gesture.Tap().onEnd(() => {
    runOnJS(selected ? onDeselect : onSelect)(sign.id);
  });

  const composedGesture = Gesture.Exclusive(dragGesture, tapGesture);

  const containerStyle = useAnimatedStyle(() => ({
    left: sign.x,
    top: sign.y,
    width: width.value,
    height: height.value,
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[styles.container, containerStyle]}>
      <GestureDetector gesture={composedGesture}>
        <View style={[styles.box, selected && styles.boxSelected]}>
          {

}
          <SpeedLimitSign speedLimit={50} size={Math.min(sign.width, sign.height)} />
        </View>
      </GestureDetector>

      {selected && (
        <>
          <TouchableOpacity style={styles.deleteBadge} onPress={onDelete}>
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
    box: {
      flex: 1,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    boxSelected: {
      borderColor: colors.accent,
      borderWidth: 2,
      borderRadius: 12,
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
