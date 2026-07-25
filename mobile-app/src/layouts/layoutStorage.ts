import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  ButtonAppearance,
  ButtonDef,
  DEFAULT_SPEED_SIGN_SIZE,
  IconTextStyle,
  MAX_ICON_SCALE,
  MIN_ICON_SCALE,
  SpeedSignDef,
} from "../connection/types";
import { defaultLayout } from "./defaultLayout";

const LAYOUT_KEY = "truckbox:layout";
const LAYOUT_EXPORT_VERSION = 2;

const SPEED_SIGN_KEY = "truckbox:speedsign";

const MIGRATION_COLUMNS = 3;
const MIGRATION_BUTTON_WIDTH = 110;
const MIGRATION_BUTTON_HEIGHT = 88;
const MIGRATION_GAP = 12;
const MIGRATION_START_X = 12;
const MIGRATION_START_Y = 12;

interface LayoutExport {
  format: "truckbox-layout";
  version: number;
  buttons: ButtonDef[];
}

export class InvalidLayoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidLayoutError";
  }
}

export async function loadLayout(): Promise<ButtonDef[]> {
  const stored = await AsyncStorage.getItem(LAYOUT_KEY);
  if (!stored) return defaultLayout;

  try {
    const parsed = JSON.parse(stored);
    if (Array.isArray(parsed) && parsed.every(isLegacyOrCurrentButton)) {
      return migrateButtons(parsed);
    }
  } catch {

  }
  return defaultLayout;
}

export async function saveLayout(buttons: ButtonDef[]): Promise<void> {
  await AsyncStorage.setItem(LAYOUT_KEY, JSON.stringify(buttons));
}

export async function resetLayout(): Promise<ButtonDef[]> {
  await AsyncStorage.removeItem(LAYOUT_KEY);
  return defaultLayout;
}

export function exportLayout(buttons: ButtonDef[]): string {
  const payload: LayoutExport = {
    format: "truckbox-layout",
    version: LAYOUT_EXPORT_VERSION,
    buttons,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseImportedLayout(raw: string): ButtonDef[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new InvalidLayoutError("That file isn't valid JSON.");
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as Record<string, unknown>).format !== "truckbox-layout" ||
    !Array.isArray((parsed as Record<string, unknown>).buttons)
  ) {
    throw new InvalidLayoutError("That file isn't a TruckBox layout.");
  }

  const buttons = (parsed as LayoutExport).buttons;
  if (!buttons.every(isLegacyOrCurrentButton)) {
    throw new InvalidLayoutError("That layout file is malformed.");
  }
  if (buttons.length === 0) {
    throw new InvalidLayoutError("That layout has no buttons.");
  }

  return migrateButtons(buttons);
}

function migrateButtons(buttons: unknown[]): ButtonDef[] {
  let migratedIndex = 0;
  return buttons.map((raw) => {
    const b = raw as Partial<ButtonDef> & Record<string, unknown>;
    const hasPosition =
      typeof b.x === "number" &&
      typeof b.y === "number" &&
      typeof b.width === "number" &&
      typeof b.height === "number";

    if (hasPosition && typeof b.appearance === "string") {
      return b as ButtonDef;
    }

    const col = migratedIndex % MIGRATION_COLUMNS;
    const row = Math.floor(migratedIndex / MIGRATION_COLUMNS);
    migratedIndex += 1;

    return {
      id: b.id as string,
      label: b.label as string,
      key: b.key as string,
      holdable: b.holdable as boolean,
      x: hasPosition ? (b.x as number) : MIGRATION_START_X + col * (MIGRATION_BUTTON_WIDTH + MIGRATION_GAP),
      y: hasPosition ? (b.y as number) : MIGRATION_START_Y + row * (MIGRATION_BUTTON_HEIGHT + MIGRATION_GAP),
      width: hasPosition ? (b.width as number) : MIGRATION_BUTTON_WIDTH,
      height: hasPosition ? (b.height as number) : MIGRATION_BUTTON_HEIGHT,
      appearance: (typeof b.appearance === "string" ? b.appearance : "text") as ButtonAppearance,
      iconUri: typeof b.iconUri === "string" ? b.iconUri : undefined,
      iconScale: isValidIconScale(b.iconScale) ? b.iconScale : undefined,
      textStyle: isValidTextStyle(b.textStyle) ? b.textStyle : undefined,
    };
  });
}

function isLegacyOrCurrentButton(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const b = value as Record<string, unknown>;
  return (
    typeof b.id === "string" &&
    b.id.length > 0 &&
    typeof b.label === "string" &&
    typeof b.key === "string" &&
    b.key.length > 0 &&
    typeof b.holdable === "boolean"
  );
}

function isValidTextStyle(value: unknown): value is IconTextStyle {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.color === "string" &&
    typeof s.bold === "boolean" &&
    typeof s.letterSpacing === "number" &&
    typeof s.outline === "boolean" &&
    typeof s.outlineColor === "string"
  );
}

function isValidIconScale(value: unknown): value is number {
  return typeof value === "number" && value >= MIN_ICON_SCALE && value <= MAX_ICON_SCALE;
}

export function generateButtonId(): string {
  return `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function generateSpeedSignId(): string {
  return `speedsign_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function isValidSpeedSign(value: unknown): value is SpeedSignDef {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.id === "string" &&
    s.id.length > 0 &&
    typeof s.x === "number" &&
    typeof s.y === "number" &&
    typeof s.width === "number" &&
    typeof s.height === "number"
  );
}

export async function loadSpeedSign(): Promise<SpeedSignDef | null> {
  const stored = await AsyncStorage.getItem(SPEED_SIGN_KEY);
  if (!stored) return null;
  try {
    const parsed = JSON.parse(stored);
    if (isValidSpeedSign(parsed)) return parsed;
  } catch {

  }
  return null;
}

export async function saveSpeedSign(sign: SpeedSignDef | null): Promise<void> {
  if (sign === null) {
    await AsyncStorage.removeItem(SPEED_SIGN_KEY);
    return;
  }
  await AsyncStorage.setItem(SPEED_SIGN_KEY, JSON.stringify(sign));
}

export function makeDefaultSpeedSign(x: number, y: number): SpeedSignDef {
  return {
    id: generateSpeedSignId(),
    x,
    y,
    width: DEFAULT_SPEED_SIGN_SIZE,
    height: DEFAULT_SPEED_SIGN_SIZE,
  };
}
