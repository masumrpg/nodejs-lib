import type { DevToolsTheme, DevToolsThemeColors } from "../types";

const lightColors: DevToolsThemeColors = {
  background: "#f4f4f6",
  surface: "#ffffff",
  surfaceRaised: "#ffffff",
  surfaceHover: "#e9e9ed",
  text: "#18181b",
  textMuted: "#52525b",
  textSubtle: "#71717a",
  border: "rgba(24, 24, 27, 0.08)",
  borderStrong: "rgba(24, 24, 27, 0.14)",
  accent: "#18181b",
  accentText: "#fafafa",
  accentSoft: "rgba(24, 24, 27, 0.07)",
  success: "#15803d",
  successSoft: "rgba(21, 128, 61, 0.1)",
  warning: "#b45309",
  warningSoft: "rgba(180, 83, 9, 0.1)",
  danger: "#dc2626",
  dangerSoft: "rgba(220, 38, 38, 0.09)",
  info: "#2563eb",
  infoSoft: "rgba(37, 99, 235, 0.09)",
  overlay: "rgba(10, 10, 12, 0.28)",
  codeBackground: "#f1f1f3",
};

const darkColors: DevToolsThemeColors = {
  background: "#0d0d0f",
  surface: "#17171a",
  surfaceRaised: "#1f1f23",
  surfaceHover: "#232327",
  text: "#fafafa",
  textMuted: "#a1a1aa",
  textSubtle: "#8b8b95",
  border: "rgba(255, 255, 255, 0.08)",
  borderStrong: "rgba(255, 255, 255, 0.14)",
  accent: "#fafafa",
  accentText: "#0d0d0f",
  accentSoft: "rgba(250, 250, 250, 0.09)",
  success: "#4ade80",
  successSoft: "rgba(74, 222, 128, 0.12)",
  warning: "#fbbf24",
  warningSoft: "rgba(251, 191, 36, 0.12)",
  danger: "#f87171",
  dangerSoft: "rgba(248, 113, 113, 0.12)",
  info: "#60a5fa",
  infoSoft: "rgba(96, 165, 250, 0.12)",
  overlay: "rgba(0, 0, 0, 0.55)",
  codeBackground: "#121214",
};

const sharedTypography = {
  fontFamily:
    'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  monoFamily:
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace',
  fontSizeXs: 10,
  fontSizeSm: 12,
  fontSizeMd: 13,
  fontSizeLg: 14,
  fontSizeXl: 19,
};

const sharedRadii = { sm: 10, md: 12, lg: 16, xl: 22, full: 9999 };
const sharedSpacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20 };

export const lightTheme: DevToolsTheme = {
  colorScheme: "light",
  colors: lightColors,
  radii: sharedRadii,
  spacing: sharedSpacing,
  typography: sharedTypography,
  shadows: {
    panel:
      "0 24px 64px rgba(15, 15, 20, 0.16), 0 4px 16px rgba(15, 15, 20, 0.06)",
    bubble:
      "0 8px 24px rgba(15, 15, 20, 0.14), 0 2px 6px rgba(15, 15, 20, 0.06)",
  },
};

export const darkTheme: DevToolsTheme = {
  colorScheme: "dark",
  colors: darkColors,
  radii: sharedRadii,
  spacing: sharedSpacing,
  typography: sharedTypography,
  shadows: {
    panel: "0 28px 72px rgba(0, 0, 0, 0.62), 0 4px 16px rgba(0, 0, 0, 0.35)",
    bubble: "0 10px 28px rgba(0, 0, 0, 0.5), 0 2px 6px rgba(0, 0, 0, 0.3)",
  },
};

export function getBaseTheme(scheme: "light" | "dark"): DevToolsTheme {
  const base = scheme === "dark" ? darkTheme : lightTheme;
  return {
    ...base,
    colors: { ...base.colors },
    radii: { ...base.radii },
    spacing: { ...base.spacing },
    typography: { ...base.typography },
    shadows: { ...base.shadows },
  };
}
