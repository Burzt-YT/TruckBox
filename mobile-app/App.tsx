import React, { useState } from "react";
import { StatusBar } from "expo-status-bar";

import { ButtonGridScreen } from "./src/screens/ButtonGridScreen";
import { PairingScreen } from "./src/screens/PairingScreen";
import { LayoutEditorScreen } from "./src/screens/LayoutEditorScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { useTruckBoxConnection } from "./src/connection/useTruckBoxConnection";
import { PairingInfo } from "./src/connection/types";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import { AppSettingsProvider } from "./src/settings/AppSettingsContext";

type Screen = "grid" | "pairing" | "editor" | "settings";

function AppContent() {
  const [screen, setScreen] = useState<Screen>("grid");
  const { status, statusDetail, lastPairing, telemetry, connect, pressDown, pressUp } = useTruckBoxConnection();
  const { resolvedThemeName } = useTheme();

  const handlePair = (pairing: PairingInfo) => {
    connect(pairing);
  };

  const handleReconnect = () => {
    if (lastPairing) {
      connect(lastPairing);
    }
  };

  if (screen === "pairing") {
    return (
      <>
        <PairingScreen
          onPair={handlePair}
          onCancel={() => setScreen("grid")}
          status={status}
          statusDetail={statusDetail}
          onConnected={() => setScreen("grid")}
        />
        <StatusBar style={resolvedThemeName === "light" ? "dark" : "light"} />
      </>
    );
  }

  if (screen === "editor") {
    return (
      <>
        <LayoutEditorScreen onClose={() => setScreen("grid")} />
        <StatusBar style={resolvedThemeName === "light" ? "dark" : "light"} />
      </>
    );
  }

  if (screen === "settings") {
    return (
      <>
        <SettingsScreen onClose={() => setScreen("grid")} />
        <StatusBar style={resolvedThemeName === "light" ? "dark" : "light"} />
      </>
    );
  }

  return (
    <>
      <ButtonGridScreen
        status={status}
        lastPairing={lastPairing}
        telemetry={telemetry}
        onPressDown={pressDown}
        onPressUp={pressUp}
        onOpenPairing={() => setScreen("pairing")}
        onReconnect={handleReconnect}
        onOpenEditor={() => setScreen("editor")}
        onOpenSettings={() => setScreen("settings")}
      />
      <StatusBar style={resolvedThemeName === "light" ? "dark" : "light"} />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppSettingsProvider>
        <AppContent />
      </AppSettingsProvider>
    </ThemeProvider>
  );
}
