import React, { useMemo, useRef } from "react";
import { Animated, GestureResponderEvent, Image, Pressable, StyleSheet, Text } from "react-native";
import * as Haptics from "expo-haptics";

import { ButtonDef, DEFAULT_ICON_SCALE } from "../connection/types";
import { useAppSettings } from "../settings/AppSettingsContext";
import { useTheme } from "../theme/ThemeContext";
import { ThemeColors } from "../theme/themes";

interface Props {
  button: ButtonDef;
  onPressDown: (buttonId: string, key: string) => void;
  onPressUp: (buttonId: string, key: string) => void;
  disabled?: boolean;
}

const PRESS_SCALE = 0.95;
const PRESS_ANIMATION_MS = 80;

export function TruckBoxButton({ button, onPressDown, onPressUp, disabled }: Props) {
  const { colors } = useTheme();
  const { vibrationEnabled } = useAppSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const isPressed = useRef(false);

  const scale = useRef(new Animated.Value(1)).current;

  const animateScale = (toValue: number) => {
    Animated.timing(scale, {
      toValue,
      duration: PRESS_ANIMATION_MS,
      useNativeDriver: true,
    }).start();
  };

  const handlePressIn = (_event: GestureResponderEvent) => {
    if (disabled || isPressed.current) return;
    isPressed.current = true;
    animateScale(PRESS_SCALE);

    if (vibrationEnabled) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    onPressDown(button.id, button.key);
  };

  const handlePressOut = (_event: GestureResponderEvent) => {
    if (!isPressed.current) return;
    isPressed.current = false;
    animateScale(1);
    onPressUp(button.id, button.key);
  };

  const isImageFill = button.appearance === "image_fill";
  const showIcon = button.appearance === "icon" || button.appearance === "icon_text";
  const showLabel = button.appearance === "text" || button.appearance === "icon_text";
  const textStyle = button.textStyle;

  const iconScale = button.iconScale ?? DEFAULT_ICON_SCALE;
  const iconSizePercent = `${Math.min(100, 50 * iconScale)}%`;

  return (
    <Animated.View
      style={[
        styles.positioner,
        { left: button.x, top: button.y, width: button.width, height: button.height },
        { transform: [{ scale }] },
      ]}
    >
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled}
        style={({ pressed }) => [
          styles.button,

          isImageFill && styles.buttonImageFill,
          pressed && styles.buttonPressed,
          disabled && styles.buttonDisabled,
        ]}
      >
        {isImageFill && button.iconUri && (
          <Image
            source={{ uri: button.iconUri }}
            style={[styles.imageFill, { width: button.width, height: button.height }]}
            resizeMode="cover"
          />
        )}
        {showIcon && button.iconUri && (
          <Image
            source={{ uri: button.iconUri }}
            style={[styles.icon, { width: iconSizePercent, height: iconSizePercent }]}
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
      </Pressable>
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({

    positioner: {
      position: "absolute",
    },
    button: {
      width: "100%",
      height: "100%",
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
    },
    buttonPressed: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
    },
    buttonDisabled: {
      opacity: 0.4,
    },

    buttonImageFill: {
      borderWidth: 0,
      padding: 0,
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
    label: {

      color: colors.text,
      fontSize: 14,
      fontWeight: "600",
      textAlign: "center",
    },
  });
}
