import { useCallback, useEffect, useMemo, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { DEFAULT_SETTINGS } from "./core/settings";
import { getStrings } from "./core/i18n";
import { getDefaultStorage } from "./core/storage";
import { useDevToolsEngine } from "./hooks/useDevToolsEngine";
import { useResolvedTheme } from "./hooks/useResolvedTheme";
import { themeToCssVars } from "./theme/resolve";
import {
  DEFAULT_BUDGETS,
  type BubblePosition,
  type DevToolsProps,
  type DevToolsSettings,
  type DevToolsTab,
} from "./types";
import { HudBubble } from "./ui/HudBubble";
import { HudPanel } from "./ui/HudPanel";
import { DevToolsErrorBoundary } from "./ui/ErrorBoundary";
import { useShadowMount } from "./ui/useShadowMount";
import { matchesShortcut } from "./utils/misc";
import { markScanIgnored } from "./utils/scan-ignore";

const ALL_TABS: readonly DevToolsTab[] = [
  "overview",
  "components",
  "network",
  "timeline",
  "storage",
  "a11y",
  "console",
  "settings",
];

function initialBubbleFromPosition(
  position: DevToolsProps["position"],
): BubblePosition {
  return {
    side:
      position === "bottom-left" || position === "top-left" ? "left" : "right",
    top: null,
  };
}

export function DevTools(props: DevToolsProps) {
  markScanIgnored(props);
  const {
    enabled = true,
    position = "bottom-right",
    defaultOpen = false,
    defaultTab = "overview",
    tabs = ALL_TABS,
    shortcut = "Alt+Shift+D",
    paletteShortcut = "Alt+Shift+K",
    theme: themeProp,
    followHostTheme,
    zIndex = 2147483647,
    locale = "en",
    thresholds,
    budgets,
    adapters,
    routeProvider,
    storage: storageProp,
    storageKey,
    styleNonce,
    components: slots,
    render,
    onReady,
    onCopyReport,
  } = props;
  const storage = useMemo(
    () => storageProp ?? getDefaultStorage(),
    [storageProp],
  );
  const initialBubble = useMemo(
    () => initialBubbleFromPosition(position),
    [position],
  );
  const initialSettings = useMemo<Partial<DevToolsSettings>>(
    () => ({
      open: defaultOpen,
      activeTab: defaultTab,
      followHostTheme: followHostTheme ?? DEFAULT_SETTINGS.followHostTheme,
      collectors: { ...DEFAULT_SETTINGS.collectors },
      bubble: initialBubble,
      panelSize: { width: null, height: null, maximized: false },
      budgets: { ...DEFAULT_BUDGETS, ...budgets },
    }),
    [defaultOpen, defaultTab, followHostTheme, initialBubble, budgets],
  );

  const engine = useDevToolsEngine({
    enabled,
    locale,
    thresholds,
    budgets,
    adapters,
    routeProvider,
    storage,
    storageKey,
    onReady,
    onCopyReport,
    initialSettings,
  });
  const { api, settings, updateSettings } = engine;
  const theme = useResolvedTheme(
    themeProp,
    settings.followHostTheme,
    settings.themeMode,
  );
  const strings = useMemo(() => getStrings(locale), [locale]);
  const mount = useShadowMount(zIndex, styleNonce);

  const defaultVertical: "top" | "bottom" = position.startsWith("top")
    ? "top"
    : "bottom";
  const effectiveTabs = useMemo(() => {
    const requested = tabs ?? ALL_TABS;
    const filtered = requested.filter((tab) => ALL_TABS.includes(tab));
    return filtered.length > 0 ? filtered : ALL_TABS;
  }, [tabs]);

  const resetSettings = useCallback(() => {
    updateSettings({
      open: true,
      activeTab: "settings",
      paused: false,
      outlines: false,
      themeMode: "auto",
      followHostTheme: followHostTheme ?? DEFAULT_SETTINGS.followHostTheme,
      collectors: { ...DEFAULT_SETTINGS.collectors },
      bubble: initialBubble,
      panelSize: { width: null, height: null, maximized: false },
      budgets: { ...DEFAULT_BUDGETS, ...budgets },
      consoleGroupRepeats: true,
      consolePreserveOnNav: true,
      a11yAutoScan: false,
      baseline: null,
    });
  }, [updateSettings, followHostTheme, initialBubble, budgets]);

  const open = settings.open;
  const paletteOpen = api.paletteOpen;
  const toggleOpen = api.controls.toggleOpen;
  const close = api.controls.close;
  const togglePalette = api.controls.togglePalette;
  const setPaletteOpen = api.controls.setPaletteOpen;
  const openHud = api.controls.open;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") {
        if (paletteOpen) {
          setPaletteOpen(false);
          return;
        }
        if (open) {
          close();
          return;
        }
      }
      if (shortcut !== false && matchesShortcut(event, shortcut)) {
        event.preventDefault();
        toggleOpen();
        return;
      }
      if (
        paletteShortcut !== false &&
        matchesShortcut(event, paletteShortcut)
      ) {
        event.preventDefault();
        if (!open) openHud();
        togglePalette();
        return;
      }
      // Cmd/Ctrl+K only when focus is inside the HUD Shadow DOM
      if (
        open &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "k"
      ) {
        const host = mount?.host;
        const path =
          typeof event.composedPath === "function" ? event.composedPath() : [];
        if (host && (path.includes(host) || document.activeElement === host)) {
          event.preventDefault();
          togglePalette();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    shortcut,
    paletteShortcut,
    open,
    paletteOpen,
    close,
    toggleOpen,
    togglePalette,
    setPaletteOpen,
    openHud,
    mount,
  ]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return;
    const host = mount?.host;
    if (!host) return;
    const onPointerDown = (event: Event) => {
      const path =
        typeof event.composedPath === "function" ? event.composedPath() : [];
      if (path.includes(host)) return;
      if (event.target instanceof Node && host.contains(event.target)) return;
      close();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open, mount, close]);

  const cssVars = useMemo(
    () => themeToCssVars(theme) as CSSProperties,
    [theme],
  );

  if (!enabled || !mount) return null;

  const fallback = (error: Error, resetError: () => void) => (
    <div className="dt-error" role="alert">
      <strong>{strings.title} hit an error</strong>
      <span
        className="dt-mono"
        style={{ fontSize: 11, color: "var(--dt-color-danger)" }}
      >
        {error.message || "Unexpected error"}
      </span>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="dt-btn dt-btn-sm" onClick={resetError}>
          Retry HUD
        </button>
        <button
          type="button"
          className="dt-btn dt-btn-sm"
          onClick={() => {
            try {
              storage.removeItem(storageKey ?? "masumdev:react-devtools:v1");
            } catch {
              // ignore
            }
            resetError();
          }}
        >
          Reset settings
        </button>
      </div>
    </div>
  );

  const highlight = api.highlightRect;

  const content = (
    <div
      className="dt-root"
      style={{ ...cssVars, colorScheme: theme.colorScheme }}
    >
      {highlight ? (
        <div
          className="dt-a11y-highlight"
          aria-hidden="true"
          style={{
            top: highlight.top,
            left: highlight.left,
            width: highlight.width,
            height: highlight.height,
          }}
        />
      ) : null}
      <DevToolsErrorBoundary fallback={fallback}>
        {render ? (
          render(api)
        ) : (
          <>
            {slots?.Bubble ? (
              <slots.Bubble api={api} theme={theme} />
            ) : (
              <HudBubble
                api={api}
                theme={theme}
                strings={strings}
                defaultVertical={defaultVertical}
                onPositionChange={(bubble) => updateSettings({ bubble })}
              />
            )}
            {settings.open ? (
              <HudPanel
                api={api}
                theme={theme}
                strings={strings}
                tabs={effectiveTabs}
                defaultVertical={defaultVertical}
                shortcut={shortcut}
                paletteShortcut={paletteShortcut}
                defaultBubble={initialBubble}
                storageKey={storageKey ?? "masumdev:react-devtools:v1"}
                resetSettings={resetSettings}
                slots={slots}
              />
            ) : null}
          </>
        )}
      </DevToolsErrorBoundary>
    </div>
  );

  return createPortal(content, mount.container);
}
