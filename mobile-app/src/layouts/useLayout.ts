import { useCallback, useEffect, useState } from "react";

import { ButtonDef, SpeedSignDef } from "../connection/types";
import { defaultLayout } from "./defaultLayout";
import {
  exportLayout,
  generateButtonId,
  loadLayout,
  loadSpeedSign,
  makeDefaultSpeedSign,
  parseImportedLayout,
  resetLayout,
  saveLayout,
  saveSpeedSign,
} from "./layoutStorage";

export function useLayout() {
  const [buttons, setButtons] = useState<ButtonDef[]>(defaultLayout);
  const [speedSign, setSpeedSign] = useState<SpeedSignDef | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.all([loadLayout(), loadSpeedSign()]).then(([loadedButtons, loadedSpeedSign]) => {
      setButtons(loadedButtons);
      setSpeedSign(loadedSpeedSign);
      setLoaded(true);
    });
  }, []);

  const persist = useCallback((next: ButtonDef[]) => {
    setButtons(next);
    saveLayout(next).catch(() => {});
  }, []);

  const addButton = useCallback(
    (button: Omit<ButtonDef, "id">) => {
      const newButton: ButtonDef = { ...button, id: generateButtonId() };
      setButtons((current) => {
        const next = [...current, newButton];
        saveLayout(next).catch(() => {});
        return next;
      });
    },
    []
  );

  const updateButton = useCallback((id: string, patch: Partial<Omit<ButtonDef, "id">>) => {
    setButtons((current) => {
      const next = current.map((b) => (b.id === id ? { ...b, ...patch } : b));
      saveLayout(next).catch(() => {});
      return next;
    });
  }, []);

  const removeButton = useCallback((id: string) => {
    setButtons((current) => {
      const next = current.filter((b) => b.id !== id);
      saveLayout(next).catch(() => {});
      return next;
    });
  }, []);

  const reorderButtons = useCallback((next: ButtonDef[]) => {
    persist(next);
  }, [persist]);

  const resetToDefaults = useCallback(async () => {
    const defaults = await resetLayout();
    setButtons(defaults);
    setSpeedSign(null);
    saveSpeedSign(null).catch(() => {});
  }, []);

  const addSpeedSign = useCallback(
    (x: number, y: number) => {
      setSpeedSign((current) => {
        if (current) return current;
        const next = makeDefaultSpeedSign(x, y);
        saveSpeedSign(next).catch(() => {});
        return next;
      });
    },
    []
  );

  const moveSpeedSign = useCallback((x: number, y: number) => {
    setSpeedSign((current) => {
      if (!current) return current;
      const next = { ...current, x, y };
      saveSpeedSign(next).catch(() => {});
      return next;
    });
  }, []);

  const resizeSpeedSign = useCallback((width: number, height: number) => {
    setSpeedSign((current) => {
      if (!current) return current;
      const next = { ...current, width, height };
      saveSpeedSign(next).catch(() => {});
      return next;
    });
  }, []);

  const removeSpeedSign = useCallback(() => {
    setSpeedSign(null);
    saveSpeedSign(null).catch(() => {});
  }, []);

  const exportCurrentLayout = useCallback(() => {
    return exportLayout(buttons);
  }, [buttons]);

  const importLayout = useCallback((raw: string) => {
    const imported = parseImportedLayout(raw);
    persist(imported);
    return imported;
  }, [persist]);

  return {
    buttons,
    speedSign,
    loaded,
    addButton,
    updateButton,
    removeButton,
    reorderButtons,
    resetToDefaults,
    exportCurrentLayout,
    importLayout,
    addSpeedSign,
    moveSpeedSign,
    resizeSpeedSign,
    removeSpeedSign,
  };
}
