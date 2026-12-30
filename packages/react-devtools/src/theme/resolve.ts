import type {
  DevToolsTheme,
  DevToolsThemeColors,
  DevToolsThemeInput,
  DevToolsThemeProp,
  DevToolsThemeRadii,
  DevToolsThemeShadows,
  DevToolsThemeSpacing,
  DevToolsThemeTypography,
} from "../types";
import { getBaseTheme } from "./tokens";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isThemeInput(value: unknown): value is DevToolsThemeInput {
  return isRecord(value);
}

function detectSystemScheme(): "light" | "dark" {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function")
    return "light";
  try {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function mergePartial<T extends object>(
  base: T,
  patch: Partial<T> | undefined,
): T {
  if (!patch) return { ...base };
  const result = { ...base };
  for (const key of Object.keys(patch) as Array<keyof T>) {
    const value = patch[key];
    if (value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

export function applyThemeInput(
  theme: DevToolsTheme,
  input: DevToolsThemeInput | undefined,
): DevToolsTheme {
  if (!input) return theme;
  return {
    colorScheme: input.colorScheme ?? theme.colorScheme,
    colors: mergePartial<DevToolsThemeColors>(theme.colors, input.colors),
    radii: mergePartial<DevToolsThemeRadii>(theme.radii, input.radii),
    spacing: mergePartial<DevToolsThemeSpacing>(theme.spacing, input.spacing),
    typography: mergePartial<DevToolsThemeTypography>(
      theme.typography,
      input.typography,
    ),
    shadows: mergePartial<DevToolsThemeShadows>(theme.shadows, input.shadows),
  };
}

function detectHostScheme(): "light" | "dark" | null {
  if (typeof document === "undefined") return null;
  try {
    const html = document.documentElement;
    const body = document.body;
    const dataTheme =
      html.getAttribute("data-theme") ?? body?.getAttribute("data-theme");
    if (dataTheme === "dark" || dataTheme === "light") return dataTheme;
    if (html.classList.contains("dark") || body?.classList.contains("dark"))
      return "dark";
    if (html.classList.contains("light") || body?.classList.contains("light"))
      return "light";
    const colorScheme = getComputedStyle(html).colorScheme;
    if (colorScheme.includes("dark") && !colorScheme.includes("light"))
      return "dark";
    if (colorScheme.includes("light") && !colorScheme.includes("dark"))
      return "light";
  } catch {
    return null;
  }
  return null;
}

const HOST_COLOR_VARS: Record<keyof DevToolsThemeColors, readonly string[]> = {
  background: ["--dt-color-background", "--background"],
  surface: ["--dt-color-surface", "--card", "--surface"],
  surfaceRaised: ["--dt-color-surface-raised", "--popover", "--card"],
  surfaceHover: ["--dt-color-surface-hover", "--muted", "--accent"],
  text: ["--dt-color-text", "--foreground"],
  textMuted: ["--dt-color-text-muted", "--muted-foreground"],
  textSubtle: ["--dt-color-text-subtle", "--muted-foreground"],
  border: ["--dt-color-border", "--border"],
  borderStrong: ["--dt-color-border-strong", "--input", "--border"],
  accent: ["--dt-color-accent", "--primary"],
  accentText: ["--dt-color-accent-text", "--primary-foreground"],
  accentSoft: ["--dt-color-accent-soft"],
  success: ["--dt-color-success", "--success"],
  successSoft: ["--dt-color-success-soft"],
  warning: ["--dt-color-warning", "--warning"],
  warningSoft: ["--dt-color-warning-soft"],
  danger: ["--dt-color-danger", "--destructive"],
  dangerSoft: ["--dt-color-danger-soft"],
  info: ["--dt-color-info", "--info"],
  infoSoft: ["--dt-color-info-soft"],
  overlay: ["--dt-color-overlay"],
  codeBackground: ["--dt-color-code-background", "--muted"],
};

function normalizeColorValue(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (
    value.startsWith("#") ||
    value.startsWith("rgb") ||
    value.startsWith("hsl") ||
    value.startsWith("oklch") ||
    value.startsWith("oklab") ||
    value.startsWith("color(") ||
    value.startsWith("var(") ||
    /^[a-z]+$/i.test(value)
  ) {
    return value;
  }
  const numeric = value.replace(/\//g, " ").replace(/\s+/g, " ").trim();
  if (/^-?\d+(\.\d+)?(%|\s+deg)?(\s+-?\d+(\.\d+)?%){0,2}$/.test(numeric)) {
    return `hsl(${numeric})`;
  }
  return null;
}

function parseRadius(raw: string): number | null {
  const value = raw.trim();
  if (!value) return null;
  const num = Number.parseFloat(value);
  if (!Number.isFinite(num)) return null;
  if (value.endsWith("rem") || value.endsWith("em"))
    return Math.round(num * 16);
  if (value.endsWith("px")) return Math.round(num);
  if (/^\d+(\.\d+)?$/.test(value)) return num;
  return null;
}

export function readHostThemeTokens(): {
  colors: Partial<DevToolsThemeColors>;
  radii: Partial<DevToolsThemeRadii>;
  typography: Partial<DevToolsThemeTypography>;
  scheme: "light" | "dark" | null;
} {
  const colors: Partial<DevToolsThemeColors> = {};
  const radii: Partial<DevToolsThemeRadii> = {};
  const typography: Partial<DevToolsThemeTypography> = {};
  if (typeof document === "undefined")
    return { colors, radii, typography, scheme: null };
  try {
    const root = document.documentElement;
    const styles = getComputedStyle(root);
    for (const key of Object.keys(HOST_COLOR_VARS) as Array<
      keyof DevToolsThemeColors
    >) {
      const candidates = HOST_COLOR_VARS[key];
      for (const candidate of candidates) {
        const raw = styles.getPropertyValue(candidate);
        const normalized = normalizeColorValue(raw);
        if (normalized) {
          colors[key] = normalized;
          break;
        }
      }
    }
    const radiusRaw =
      styles.getPropertyValue("--dt-radius-md") ||
      styles.getPropertyValue("--radius");
    const radius = parseRadius(radiusRaw);
    if (radius !== null) {
      radii.sm = Math.max(0, radius - 4);
      radii.md = radius;
      radii.lg = radius + 4;
      radii.xl = radius + 10;
    }
    const fontFamily =
      styles.getPropertyValue("--dt-font-sans") ||
      styles.getPropertyValue("--font-sans");
    if (fontFamily.trim()) typography.fontFamily = fontFamily.trim();
    const monoFamily =
      styles.getPropertyValue("--dt-font-mono") ||
      styles.getPropertyValue("--font-mono");
    if (monoFamily.trim()) typography.monoFamily = monoFamily.trim();
  } catch {
    // Ignore computed style failures (cross-origin / detached documents).
  }
  return { colors, radii, typography, scheme: detectHostScheme() };
}

export function resolveTheme(options: {
  theme?: DevToolsThemeProp;
  followHostTheme?: boolean;
  colorSchemePreference?: "auto" | "light" | "dark" | "system";
  hostTokens?: ReturnType<typeof readHostThemeTokens>;
}): DevToolsTheme {
  const {
    theme,
    followHostTheme = true,
    colorSchemePreference = "auto",
  } = options;
  const hostTokens = options.hostTokens ?? readHostThemeTokens();

  let explicitInput: DevToolsThemeInput | undefined;
  let explicitScheme: "light" | "dark" | null = null;

  if (theme !== undefined && theme !== "auto") {
    if (typeof theme === "string") {
      if (theme === "light" || theme === "dark") {
        explicitScheme = theme;
      } else if (theme === "system") {
        explicitScheme = detectSystemScheme();
      }
    } else if (isThemeInput(theme)) {
      explicitInput = theme;
      if (theme.colorScheme) explicitScheme = theme.colorScheme;
    }
  } else if (
    colorSchemePreference === "light" ||
    colorSchemePreference === "dark"
  ) {
    explicitScheme = colorSchemePreference;
  } else if (colorSchemePreference === "system") {
    explicitScheme = detectSystemScheme();
  }

  const scheme: "light" | "dark" =
    explicitScheme ??
    (followHostTheme ? hostTokens.scheme : null) ??
    detectSystemScheme();

  let resolved = getBaseTheme(scheme);

  if (followHostTheme) {
    // Host color variables are authored for the host's own color scheme.
    // Mixing them into an explicitly different scheme produces broken
    // half-light/half-dark palettes, so only colors are gated by scheme.
    const hostSchemeMatches =
      hostTokens.scheme === null || hostTokens.scheme === scheme;
    resolved = {
      ...resolved,
      colors: mergePartial(
        resolved.colors,
        hostSchemeMatches ? hostTokens.colors : {},
      ),
      radii: mergePartial(resolved.radii, hostTokens.radii),
      typography: mergePartial(resolved.typography, hostTokens.typography),
    };
  }

  resolved = applyThemeInput(resolved, explicitInput);
  return resolved;
}

export function themeToCssVars(theme: DevToolsTheme): Record<string, string> {
  const { colors, radii, spacing, typography, shadows } = theme;
  const vars: Record<string, string> = {
    "--dt-color-background": colors.background,
    "--dt-color-surface": colors.surface,
    "--dt-color-surface-raised": colors.surfaceRaised,
    "--dt-color-surface-hover": colors.surfaceHover,
    "--dt-color-text": colors.text,
    "--dt-color-text-muted": colors.textMuted,
    "--dt-color-text-subtle": colors.textSubtle,
    "--dt-color-border": colors.border,
    "--dt-color-border-strong": colors.borderStrong,
    "--dt-color-accent": colors.accent,
    "--dt-color-accent-text": colors.accentText,
    "--dt-color-accent-soft": colors.accentSoft,
    "--dt-color-success": colors.success,
    "--dt-color-success-soft": colors.successSoft,
    "--dt-color-warning": colors.warning,
    "--dt-color-warning-soft": colors.warningSoft,
    "--dt-color-danger": colors.danger,
    "--dt-color-danger-soft": colors.dangerSoft,
    "--dt-color-info": colors.info,
    "--dt-color-info-soft": colors.infoSoft,
    "--dt-color-overlay": colors.overlay,
    "--dt-color-code-background": colors.codeBackground,
    "--dt-radius-sm": `${radii.sm}px`,
    "--dt-radius-md": `${radii.md}px`,
    "--dt-radius-lg": `${radii.lg}px`,
    "--dt-radius-xl": `${radii.xl}px`,
    "--dt-radius-full": `${radii.full}px`,
    "--dt-space-xxs": `${spacing.xxs}px`,
    "--dt-space-xs": `${spacing.xs}px`,
    "--dt-space-sm": `${spacing.sm}px`,
    "--dt-space-md": `${spacing.md}px`,
    "--dt-space-lg": `${spacing.lg}px`,
    "--dt-space-xl": `${spacing.xl}px`,
    "--dt-font-sans": typography.fontFamily,
    "--dt-font-mono": typography.monoFamily,
    "--dt-text-xs": `${typography.fontSizeXs}px`,
    "--dt-text-sm": `${typography.fontSizeSm}px`,
    "--dt-text-md": `${typography.fontSizeMd}px`,
    "--dt-text-lg": `${typography.fontSizeLg}px`,
    "--dt-text-xl": `${typography.fontSizeXl}px`,
    "--dt-shadow-panel": shadows.panel,
    "--dt-shadow-bubble": shadows.bubble,
  };
  return vars;
}
