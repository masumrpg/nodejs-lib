import { describe, expect, it } from "bun:test";
import {
  applyThemeInput,
  resolveTheme,
  themeToCssVars,
} from "../src/theme/resolve";
import { darkTheme, getBaseTheme, lightTheme } from "../src/theme/tokens";

describe("theme", () => {
  it("exposes light and dark base themes", () => {
    expect(getBaseTheme("light")).toEqual(lightTheme);
    expect(getBaseTheme("dark")).toEqual(darkTheme);
    expect(getBaseTheme("light")).not.toBe(lightTheme);
    expect(lightTheme.colorScheme).toBe("light");
    expect(darkTheme.colors.background).not.toBe(lightTheme.colors.background);
  });

  it("resolves explicit color scheme and theme input over base presets", () => {
    const dark = resolveTheme({ theme: "dark", followHostTheme: false });
    expect(dark.colorScheme).toBe("dark");
    expect(dark.colors.background).toBe(darkTheme.colors.background);

    const custom = resolveTheme({
      theme: {
        colorScheme: "light",
        colors: { accent: "#ff0088" },
        radii: { md: 42 },
        typography: { fontFamily: "Inter" },
      },
      followHostTheme: false,
    });
    expect(custom.colorScheme).toBe("light");
    expect(custom.colors.accent).toBe("#ff0088");
    expect(custom.radii.md).toBe(42);
    expect(custom.typography.fontFamily).toBe("Inter");
    expect(custom.colors.background).toBe(lightTheme.colors.background);
  });

  it("prefers explicit theme over host tokens and theme mode", () => {
    const hostTokens = {
      colors: { accent: "#111111", background: "#222222" },
      radii: { md: 3 },
      typography: { fontFamily: "Host Sans" },
      scheme: "dark" as const,
    };
    const baked = resolveTheme({
      theme: "light",
      followHostTheme: true,
      colorSchemePreference: "dark",
      hostTokens,
    });
    expect(baked.colorScheme).toBe("light");
    expect(baked.colors.accent).toBe(lightTheme.colors.accent);
    expect(baked.radii.md).toBe(3);

    const overridden = resolveTheme({
      theme: { colorScheme: "light", colors: { accent: "#ff0088" } },
      followHostTheme: true,
      hostTokens,
    });
    expect(overridden.colors.accent).toBe("#ff0088");
    expect(overridden.colors.background).toBe(lightTheme.colors.background);
  });

  it("honors themeMode and followHostTheme flags", () => {
    const hostTokens = {
      colors: { accent: "#abcdef" },
      radii: {},
      typography: {},
      scheme: "dark" as const,
    };
    expect(
      resolveTheme({
        followHostTheme: true,
        colorSchemePreference: "auto",
        hostTokens,
      }).colors.accent,
    ).toBe("#abcdef");
    expect(
      resolveTheme({
        followHostTheme: true,
        colorSchemePreference: "light",
        hostTokens,
      }).colors.accent,
    ).toBe(lightTheme.colors.accent);
    expect(
      resolveTheme({
        followHostTheme: false,
        colorSchemePreference: "auto",
        hostTokens,
      }).colors.accent,
    ).toBe(lightTheme.colors.accent);
    expect(
      resolveTheme({
        followHostTheme: true,
        colorSchemePreference: "auto",
        hostTokens,
      }).colorScheme,
    ).toBe("dark");
    expect(
      resolveTheme({
        followHostTheme: true,
        colorSchemePreference: "light",
        hostTokens,
      }).colorScheme,
    ).toBe("light");
  });

  it("keeps forced schemes coherent when host colors belong to another scheme", () => {
    const hostTokens = {
      colors: { accent: "#00aa88", background: "#ffffff", text: "#111111" },
      radii: { md: 14 },
      typography: {},
      scheme: "light" as const,
    };
    const dark = resolveTheme({
      followHostTheme: true,
      colorSchemePreference: "dark",
      hostTokens,
    });
    expect(dark.colorScheme).toBe("dark");
    expect(dark.colors.background).toBe(darkTheme.colors.background);
    expect(dark.colors.accent).toBe(darkTheme.colors.accent);
    expect(dark.colors.text).toBe(darkTheme.colors.text);
    expect(dark.radii.md).toBe(14);
  });

  it("merges partial input and maps tokens to css variables", () => {
    const merged = applyThemeInput(lightTheme, {
      colors: { success: "#00ff00" },
    });
    expect(merged.colors.success).toBe("#00ff00");
    expect(merged.colors.danger).toBe(lightTheme.colors.danger);
    expect(applyThemeInput(lightTheme, undefined)).toBe(lightTheme);

    const vars = themeToCssVars(darkTheme);
    expect(vars["--dt-color-background"]).toBe(darkTheme.colors.background);
    expect(vars["--dt-radius-full"]).toBe(`${darkTheme.radii.full}px`);
    expect(vars["--dt-font-sans"]).toBe(darkTheme.typography.fontFamily);
    expect(vars["--dt-shadow-panel"]).toBe(darkTheme.shadows.panel);
  });
});
