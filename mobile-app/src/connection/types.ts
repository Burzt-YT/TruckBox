export type KeyAction = "down" | "up";

export type ButtonAppearance = "text" | "icon" | "icon_text" | "image_fill";

export interface IconTextStyle {
  color: string;
  bold: boolean;
  letterSpacing: number;
  outline: boolean;
  outlineColor: string;
}

export const DEFAULT_ICON_TEXT_STYLE: IconTextStyle = {
  color: "#f2f2f2",
  bold: true,
  letterSpacing: 0,
  outline: false,
  outlineColor: "#000000",
};

export const MIN_ICON_SCALE = 0.5;
export const MAX_ICON_SCALE = 1.5;
export const DEFAULT_ICON_SCALE = 1.0;

export const MIN_IMAGE_BUTTON_WIDTH = 60;
export const MAX_IMAGE_BUTTON_WIDTH = 320;
export const DEFAULT_IMAGE_BUTTON_WIDTH = 110;

export interface ButtonDef {
  id: string;
  label: string;
  key: string;
  holdable: boolean;

  x: number;
  y: number;
  width: number;
  height: number;

  appearance: ButtonAppearance;

  iconUri?: string;

  iconScale?: number;

  textStyle?: IconTextStyle;

  imageAspectRatio?: number;
}

export interface SpeedSignDef {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export const DEFAULT_SPEED_SIGN_SIZE = 72;
export const MIN_SPEED_SIGN_SIZE = 40;
export const MAX_SPEED_SIGN_SIZE = 160;

export interface HelloMessage {
  type: "hello";
  token: string;
  device: string;
}

export interface KeyEventMessage {
  type: "key_event";
  action: KeyAction;
  key: string;
  button_id: string;
}

export interface PingMessage {
  type: "ping";
}

export type ClientMessage = HelloMessage | KeyEventMessage | PingMessage;

export interface HelloAckMessage {
  type: "hello_ack";
  server_name: string;
  protocol_version: number;
}

export interface KeyEventAckMessage {
  type: "key_event_ack";
  button_id: string;
  action: KeyAction;
}

export interface ErrorMessage {
  type: "error";
  message: string;
}

export interface PongMessage {
  type: "pong";
}

export interface TelemetryMessage {
  type: "telemetry";
  speed: number | null;
  speedLimit: number | null;
  gear: number | null;
  gearDashboard: number | null;
  engineRpm: number | null;
  engineRpmMax: number | null;
  cruiseControl: boolean | null;
  cruiseControlSpeed: number | null;
  fuel: number | null;
  fuelCapacity: number | null;
  fuelWarning: boolean | null;
  parkBrake: boolean | null;
  motorBrake: boolean | null;
  blinkerLeftOn: boolean | null;
  blinkerRightOn: boolean | null;
  lightsHazards: boolean | null;
  lightsBeamLow: boolean | null;
  lightsBeamHigh: boolean | null;
  paused: boolean | null;
}

export type ServerMessage =
  | HelloAckMessage
  | KeyEventAckMessage
  | ErrorMessage
  | PongMessage
  | TelemetryMessage;

export interface PairingInfo {
  host: string;
  port: number;
  token: string;
}

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "error";
