import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { THEMES, ThemeColors, ThemeName, ThemePreference } from "./themes";

const THEME_PREFERENCE_KEY = "truckbox:theme_preference";

interface ThemeContextValue {
  preference: ThemePreference;
  colors: ThemeColors;
  resolvedThemeName: ThemeName;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystemPreference(osScheme: "light" | "dark" | null | undefined): ThemeName {
  return osScheme === "light" ? "light" : "current";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const osScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_PREFERENCE_KEY).then((stored) => {
      if (stored === "current" || stored === "light" || stored === "oled" || stored === "system") {
        setPreferenceState(stored);
      }
      setLoaded(true);
    });
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    AsyncStorage.setItem(THEME_PREFERENCE_KEY, next).catch(() => {});
  }, []);

  const resolvedThemeName: ThemeName = preference === "system" ? resolveSystemPreference(osScheme) : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      colors: THEMES[resolvedThemeName],
      resolvedThemeName,
      setPreference,
    }),
    [preference, resolvedThemeName, setPreference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme() must be called within a ThemeProvider. Wrap your root component in <ThemeProvider>.");
  }
  return ctx;
}
