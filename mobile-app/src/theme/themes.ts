export type ThemeName = "current" | "light" | "oled";
export type ThemePreference = ThemeName | "system";

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  inkOnAccent: string;
  inkOnDanger: string;
  success: string;
  danger: string;
  link: string;
  backdrop: string;
  overlayScrim: string;
  alignmentGuide: string;
}

const current: ThemeColors = {
  background: "#12161c",
  surface: "#1e2530",
  surfaceRaised: "#1a1f28",
  surfaceAlt: "#0d1116",
  border: "#2e3846",
  text: "#f2f2f2",
  textMuted: "#8fa3bf",
  textFaint: "#666666",
  accent: "#e0a030",
  inkOnAccent: "#12161c",
  inkOnDanger: "#ffffff",
  success: "#3ecf6e",
  danger: "#e05555",
  link: "#5b9dd9",
  backdrop: "rgba(0, 0, 0, 0.6)",
  overlayScrim: "rgba(18, 22, 28, 0.92)",
  alignmentGuide: "#4ee0e0",
};

const oled: ThemeColors = {
  ...current,
  background: "#000000",
  surfaceAlt: "#000000",
  surface: "#0a0d12",
  surfaceRaised: "#08090d",
  border: "#23262e",
  inkOnAccent: "#000000",
  inkOnDanger: "#ffffff",
  backdrop: "rgba(0, 0, 0, 0.75)",
  overlayScrim: "rgba(0, 0, 0, 0.92)",
};

const light: ThemeColors = {
  background: "#f5f6f8",
  surface: "#ffffff",
  surfaceRaised: "#f7f8fa",
  surfaceAlt: "#eef0f3",
  border: "#dde1e6",
  text: "#1a1d21",
  textMuted: "#5c6773",
  textFaint: "#9aa1a9",
  accent: "#c8811a",
  inkOnAccent: "#1a1200",
  inkOnDanger: "#ffffff",
  success: "#1f9e4e",
  danger: "#c73e3e",
  link: "#3a7bc0",
  backdrop: "rgba(0, 0, 0, 0.4)",
  overlayScrim: "rgba(245, 246, 248, 0.92)",
  alignmentGuide: "#0a7373",
};

export const THEMES: Record<ThemeName, ThemeColors> = { current, oled, light };

export const THEME_LABELS: Record<ThemeName, string> = {
  current: "Current",
  light: "Light",
  oled: "OLED",
};
