export type ThemeColorKey =
  | "text"
  | "background"
  | "surface"
  | "surfaceAlt"
  | "border"
  | "mutedText"
  | "primary"
  | "primaryText"
  | "link"
  | "icon"
  | "tabIconDefault"
  | "tabIconSelected"
  | "success"
  | "warning"
  | "danger"
  | "shadow"
  | "inputBackground"
  | "inputText"
  | "tint";

const shared = {
  primary: "#ff3f6c",
  primaryHighlight: "#ff6b8f",
  success: "#169c5f",
  warning: "#b86b00",
  danger: "#d94848",
  link: "#0a7ea4",
};

export const Colors = {
  light: {
    text: "#1e1e26",
    background: "#f5f6fa",
    surface: "#ffffff",
    surfaceAlt: "#f1f3f8",
    border: "#d7dde8",
    mutedText: "#5f6675",
    primary: shared.primary,
    primaryText: "#ffffff",
    link: shared.link,
    icon: "#5f6675",
    tabIconDefault: "#5f6675",
    tabIconSelected: shared.primary,
    success: shared.success,
    warning: shared.warning,
    danger: shared.danger,
    shadow: "rgba(15, 23, 42, 0.12)",
    inputBackground: "#eff2f6",
    inputText: "#1e1e26",
    tint: shared.primary,
  },
  dark: {
    text: "#f8fafc",
    background: "#0f172a",
    surface: "#111827",
    surfaceAlt: "#1f2937",
    border: "#334155",
    mutedText: "#cbd5e1",
    primary: shared.primaryHighlight,
    primaryText: "#0f172a",
    link: "#8dd8ff",
    icon: "#cbd5e1",
    tabIconDefault: "#94a3b8",
    tabIconSelected: shared.primaryHighlight,
    success: "#6ee7b7",
    warning: "#fcd34d",
    danger: "#fca5a5",
    shadow: "rgba(15, 23, 42, 0.55)",
    inputBackground: "#1f2937",
    inputText: "#f8fafc",
    tint: shared.primaryHighlight,
  },
} as const;
