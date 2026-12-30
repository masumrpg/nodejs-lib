import { useEffect, useMemo, useState } from "react";
import type {
  DevToolsTheme,
  DevToolsThemeMode,
  DevToolsThemeProp,
} from "../types";
import { readHostThemeTokens, resolveTheme } from "../theme/resolve";

type HostTokens = ReturnType<typeof readHostThemeTokens>;

const EMPTY_TOKENS: HostTokens = {
  colors: {},
  radii: {},
  typography: {},
  scheme: null,
};

export function useResolvedTheme(
  theme: DevToolsThemeProp | undefined,
  followHostTheme: boolean,
  themeMode: DevToolsThemeMode,
): DevToolsTheme {
  const [hostTokens, setHostTokens] = useState<HostTokens>(() =>
    typeof window === "undefined" ? EMPTY_TOKENS : readHostThemeTokens(),
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    let frame: number | null = null;
    const refresh = () => {
      frame = null;
      setHostTokens(readHostThemeTokens());
    };
    const schedule = () => {
      if (frame !== null) return;
      frame = window.requestAnimationFrame(refresh);
    };
    schedule();

    const observer = new MutationObserver(schedule);
    try {
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["class", "style", "data-theme"],
      });
      if (document.body) {
        observer.observe(document.body, {
          attributes: true,
          attributeFilter: ["class", "style", "data-theme"],
        });
      }
    } catch {
      // Ignore observer setup failures.
    }

    let media: MediaQueryList | null = null;
    const onMediaChange = () => schedule();
    try {
      media = window.matchMedia("(prefers-color-scheme: dark)");
      if (typeof media.addEventListener === "function") {
        media.addEventListener("change", onMediaChange);
      } else if (typeof media.addListener === "function") {
        media.addListener(onMediaChange);
      }
    } catch {
      media = null;
    }

    return () => {
      observer.disconnect();
      if (frame !== null) window.cancelAnimationFrame(frame);
      try {
        if (media) {
          if (typeof media.removeEventListener === "function") {
            media.removeEventListener("change", onMediaChange);
          } else if (typeof media.removeListener === "function") {
            media.removeListener(onMediaChange);
          }
        }
      } catch {
        // Ignore cleanup failures.
      }
    };
  }, []);

  return useMemo(
    () =>
      resolveTheme({
        theme,
        followHostTheme,
        colorSchemePreference: themeMode,
        hostTokens,
      }),
    [theme, followHostTheme, themeMode, hostTokens],
  );
}
