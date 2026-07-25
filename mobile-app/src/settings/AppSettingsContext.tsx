import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const VIBRATION_ENABLED_KEY = "truckbox:vibration_enabled";
const SPEED_SIGN_UNIT_KEY = "truckbox:speed_sign_unit";

export type SpeedSignUnit = "plain" | "kmh" | "mph";

const VALID_SPEED_SIGN_UNITS: SpeedSignUnit[] = ["plain", "kmh", "mph"];

interface AppSettingsContextValue {
  vibrationEnabled: boolean;
  setVibrationEnabled: (enabled: boolean) => void;
  speedSignUnit: SpeedSignUnit;
  setSpeedSignUnit: (unit: SpeedSignUnit) => void;
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const [vibrationEnabled, setVibrationEnabledState] = useState(true);
  const [speedSignUnit, setSpeedSignUnitState] = useState<SpeedSignUnit>("plain");

  useEffect(() => {
    AsyncStorage.getItem(VIBRATION_ENABLED_KEY).then((stored) => {
      if (stored === "true" || stored === "false") {
        setVibrationEnabledState(stored === "true");
      }
    });
    AsyncStorage.getItem(SPEED_SIGN_UNIT_KEY).then((stored) => {
      if (stored && VALID_SPEED_SIGN_UNITS.includes(stored as SpeedSignUnit)) {
        setSpeedSignUnitState(stored as SpeedSignUnit);
      }
    });
  }, []);

  const setVibrationEnabled = useCallback((enabled: boolean) => {
    setVibrationEnabledState(enabled);
    AsyncStorage.setItem(VIBRATION_ENABLED_KEY, enabled ? "true" : "false").catch(() => {});
  }, []);

  const setSpeedSignUnit = useCallback((unit: SpeedSignUnit) => {
    setSpeedSignUnitState(unit);
    AsyncStorage.setItem(SPEED_SIGN_UNIT_KEY, unit).catch(() => {});
  }, []);

  const value = useMemo<AppSettingsContextValue>(
    () => ({ vibrationEnabled, setVibrationEnabled, speedSignUnit, setSpeedSignUnit }),
    [vibrationEnabled, setVibrationEnabled, speedSignUnit, setSpeedSignUnit]
  );

  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>;
}

export function useAppSettings(): AppSettingsContextValue {
  const ctx = useContext(AppSettingsContext);
  if (!ctx) {
    throw new Error(
      "useAppSettings() must be called within an AppSettingsProvider. Wrap your root component in <AppSettingsProvider>."
    );
  }
  return ctx;
}
