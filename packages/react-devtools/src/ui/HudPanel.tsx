import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type WheelEvent,
} from "react";
import type { DevToolsStrings } from "../core/i18n";
import type {
  BubblePosition,
  DevToolsApi,
  DevToolsSlots,
  DevToolsTab,
  DevToolsTheme,
} from "../types";
import { markScanIgnored } from "../utils/scan-ignore";
import { clampPanelDimensions } from "../utils/storage-cleaner";
import { AlertsDrawer } from "./AlertsDrawer";
import { CommandPalette } from "./CommandPalette";
import {
  IconA11y,
  IconBell,
  IconCheck,
  IconClose,
  IconCommand,
  IconCopy,
  IconDatabase,
  IconGauge,
  IconLayers,
  IconMaximize,
  IconMinimize,
  IconNetwork,
  IconPause,
  IconPlay,
  IconSettings,
  IconTerminal,
  IconTimeline,
} from "./icons";
import { IconButton } from "./primitives";
import { ResizeHandles, type ResizeRect } from "./ResizeHandles";
import { A11yTab } from "./tabs/A11yTab";
import { ComponentsTab } from "./tabs/ComponentsTab";
import { ConsoleTab } from "./tabs/ConsoleTab";
import { NetworkTab } from "./tabs/NetworkTab";
import { OverviewTab } from "./tabs/OverviewTab";
import { SettingsTab } from "./tabs/SettingsTab";
import { StorageTab } from "./tabs/StorageTab";
import { TimelineTab } from "./tabs/TimelineTab";

export interface HudPanelProps {
  api: DevToolsApi;
  theme: DevToolsTheme;
  strings: DevToolsStrings;
  tabs: readonly DevToolsTab[];
  defaultVertical: "top" | "bottom";
  shortcut: string | false;
  paletteShortcut: string | false;
  defaultBubble: BubblePosition;
  storageKey: string;
  resetSettings: () => void;
  slots?: DevToolsSlots;
}

export function HudPanel(props: HudPanelProps) {
  markScanIgnored(props);
  const {
    api,
    theme,
    strings,
    tabs,
    defaultVertical,
    shortcut,
    paletteShortcut,
    defaultBubble,
    storageKey,
    resetSettings,
    slots,
  } = props;
  const [copied, setCopied] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [dragRect, setDragRect] = useState<ResizeRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1280,
    h: typeof window !== "undefined" ? window.innerHeight : 800,
  }));
  const panelRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Partial<Record<DevToolsTab, HTMLButtonElement | null>>>(
    {},
  );
  const tabbarRef = useRef<HTMLDivElement | null>(null);
  const { settings, controls } = api;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const visibleTabs = tabs.length > 0 ? tabs : (["overview"] as const);
  const activeTab = visibleTabs.includes(settings.activeTab)
    ? settings.activeTab
    : visibleTabs[0];

  useEffect(() => {
    const activeEl = tabRefs.current[activeTab];
    activeEl?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [activeTab]);

  const handleTabbarWheel = (event: WheelEvent<HTMLDivElement>) => {
    const bar = tabbarRef.current;
    if (!bar || bar.scrollWidth <= bar.clientWidth) return;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      bar.scrollLeft += event.deltaY;
    }
  };

  const tabMeta: Record<DevToolsTab, { label: string; icon: React.ReactNode }> = {
    overview: { label: strings.tabs.overview, icon: <IconGauge size={14} /> },
    components: {
      label: strings.tabs.components,
      icon: <IconLayers size={14} />,
    },
    network: { label: strings.tabs.network, icon: <IconNetwork size={14} /> },
    timeline: {
      label: strings.tabs.timeline,
      icon: <IconTimeline size={14} />,
    },
    storage: {
      label: strings.tabs.storage,
      icon: <IconDatabase size={14} />,
    },
    a11y: { label: strings.tabs.a11y, icon: <IconA11y size={14} /> },
    console: { label: strings.tabs.console, icon: <IconTerminal size={14} /> },
    settings: {
      label: strings.tabs.settings,
      icon: <IconSettings size={14} />,
    },
  };

  const needsOpt = api.components.filter(
    (record) => record.status === "needs_optimization",
  ).length;
  const errorCount = api.logs.filter((entry) => entry.level === "error").length;
  const netErrorCount = api.network.filter(
    (entry) => !entry.ok || entry.status >= 400 || Boolean(entry.error),
  ).length;
  const a11yCount = api.a11yIssues.length;
  const unreadAlerts = api.alerts.filter((alert) => !alert.acknowledged).length;

  const badgeFor = (
    tab: DevToolsTab,
  ): { count: number; tone: "danger" | "warning" } | null => {
    if (tab === "components" && needsOpt > 0)
      return { count: needsOpt, tone: "danger" };
    if (tab === "network" && netErrorCount > 0)
      return { count: netErrorCount, tone: "danger" };
    if (tab === "a11y" && a11yCount > 0)
      return { count: a11yCount, tone: "warning" };
    if (tab === "console" && errorCount > 0)
      return { count: errorCount, tone: "danger" };
    return null;
  };

  const slotProps = { api, theme };
  const defaultTabProps = {
    ...slotProps,
    strings,
    shortcut,
    paletteShortcut,
    defaultBubble,
    storageKey,
    resetSettings,
  };

  let tabContent: React.ReactNode;
  if (activeTab === "overview") {
    tabContent = slots?.OverviewTab ? (
      <slots.OverviewTab {...slotProps} />
    ) : (
      <OverviewTab {...defaultTabProps} />
    );
  } else if (activeTab === "components") {
    tabContent = slots?.ComponentsTab ? (
      <slots.ComponentsTab {...slotProps} />
    ) : (
      <ComponentsTab {...defaultTabProps} />
    );
  } else if (activeTab === "network") {
    tabContent = slots?.NetworkTab ? (
      <slots.NetworkTab {...slotProps} />
    ) : (
      <NetworkTab {...defaultTabProps} />
    );
  } else if (activeTab === "timeline") {
    tabContent = slots?.TimelineTab ? (
      <slots.TimelineTab {...slotProps} />
    ) : (
      <TimelineTab {...defaultTabProps} />
    );
  } else if (activeTab === "storage") {
    tabContent = slots?.StorageTab ? (
      <slots.StorageTab {...slotProps} />
    ) : (
      <StorageTab {...defaultTabProps} />
    );
  } else if (activeTab === "a11y") {
    tabContent = slots?.A11yTab ? (
      <slots.A11yTab {...slotProps} />
    ) : (
      <A11yTab {...defaultTabProps} />
    );
  } else if (activeTab === "console") {
    tabContent = slots?.ConsoleTab ? (
      <slots.ConsoleTab {...slotProps} />
    ) : (
      <ConsoleTab {...defaultTabProps} />
    );
  } else {
    tabContent = slots?.SettingsTab ? (
      <slots.SettingsTab {...slotProps} />
    ) : (
      <SettingsTab {...defaultTabProps} />
    );
  }

  const isMobile = viewport.w <= 640;
  const panelStyle: CSSProperties = {};

  if (isMobile) {
    panelStyle.left = 12;
    panelStyle.right = 12;
    panelStyle.width = "auto";
    panelStyle.maxHeight = "calc(100dvh - 104px)";
    if (defaultVertical === "top") {
      panelStyle.top = 76;
      panelStyle.bottom = "auto";
    } else {
      panelStyle.bottom = 76;
      panelStyle.top = "auto";
    }
  } else if (dragRect) {
    panelStyle.left = dragRect.left;
    panelStyle.top = dragRect.top;
    panelStyle.right = "auto";
    panelStyle.bottom = "auto";
    panelStyle.width = dragRect.width;
    panelStyle.height = dragRect.height;
    panelStyle.maxHeight = "none";
  } else if (settings.panelSize.maximized) {
    panelStyle.left = 16;
    panelStyle.right = 16;
    panelStyle.width = "auto";
    panelStyle.height = Math.max(360, viewport.h - 104);
    panelStyle.maxHeight = "none";
    if (defaultVertical === "top") {
      panelStyle.top = 76;
      panelStyle.bottom = "auto";
    } else {
      panelStyle.bottom = 76;
      panelStyle.top = "auto";
    }
  } else {
    if (settings.bubble.side === "left") {
      panelStyle.left = 16;
      panelStyle.right = "auto";
    } else {
      panelStyle.right = 16;
      panelStyle.left = "auto";
    }
    if (defaultVertical === "top") {
      panelStyle.top = 76;
      panelStyle.bottom = "auto";
    } else {
      panelStyle.bottom = 76;
      panelStyle.top = "auto";
    }
    if (
      settings.panelSize.width !== null ||
      settings.panelSize.height !== null
    ) {
      const clamped = clampPanelDimensions(
        settings.panelSize.width ?? 440,
        settings.panelSize.height ?? 680,
        viewport.w,
        viewport.h,
      );
      panelStyle.width = clamped.width;
      panelStyle.height = clamped.height;
      panelStyle.maxHeight = "none";
    }
  }

  const toggleMaximize = () => {
    controls.updateSettings({
      panelSize: {
        ...settings.panelSize,
        maximized: !settings.panelSize.maximized,
      },
    });
  };

  const resetPanelSize = () => {
    setDragRect(null);
    controls.updateSettings({
      panelSize: { width: null, height: null, maximized: false },
    });
  };

  const handleCopyReport = () => {
    void controls.copyReport().then((ok) => {
      if (!ok) return;
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <section
      ref={panelRef}
      part="panel"
      className="dt-panel"
      data-resizing={dragRect ? "true" : undefined}
      style={panelStyle}
      role="dialog"
      aria-label={strings.title}
      aria-modal="false"
    >
      {!isMobile ? (
        <ResizeHandles
          panelRef={panelRef}
          resetLabel={strings.actions.resetSize}
          onResizeStart={(rect) => setDragRect(rect)}
          onResizeMove={(rect) => setDragRect(rect)}
          onResizeEnd={(rect) => {
            setDragRect(null);
            controls.updateSettings({
              panelSize: {
                width: rect.width,
                height: rect.height,
                maximized: false,
              },
            });
          }}
          onResetSize={resetPanelSize}
        />
      ) : null}

      <header className="dt-panel-header">
        <div className="dt-brand">
          <div className="dt-brand-mark" aria-hidden="true">
            <IconGauge size={15} />
          </div>
          <div className="dt-title-wrap">
            <div className="dt-title">{strings.title}</div>
            <div className="dt-subtitle">
              {api.vitals.fps} FPS · {api.vitals.avgFrameMs.toFixed(1)}ms ·{" "}
              {theme.colorScheme}
            </div>
          </div>
        </div>
        <div className="dt-header-right">
          <span className="dt-live-pill" data-paused={settings.paused}>
            <span className="dt-dot" data-paused={settings.paused} />
            {settings.paused ? strings.status.paused : strings.status.live}
          </span>
          <IconButton
            label={strings.actions.commandPalette}
            active={api.paletteOpen}
            onClick={controls.togglePalette}
          >
            <IconCommand size={14} />
          </IconButton>
          <span className="dt-bell-wrap">
            <IconButton
              label={strings.actions.alerts}
              active={alertsOpen}
              onClick={() => setAlertsOpen((cur) => !cur)}
            >
              <IconBell size={14} />
            </IconButton>
            {unreadAlerts > 0 ? (
              <span className="dt-bell-badge">{unreadAlerts}</span>
            ) : null}
          </span>
          {!isMobile ? (
            <IconButton
              label={
                settings.panelSize.maximized
                  ? strings.actions.restore
                  : strings.actions.maximize
              }
              active={settings.panelSize.maximized}
              onClick={toggleMaximize}
            >
              {settings.panelSize.maximized ? (
                <IconMinimize size={14} />
              ) : (
                <IconMaximize size={14} />
              )}
            </IconButton>
          ) : null}
          <IconButton
            label={
              settings.paused ? strings.actions.resume : strings.actions.pause
            }
            active={settings.paused}
            onClick={controls.togglePaused}
          >
            {settings.paused ? <IconPlay size={14} /> : <IconPause size={14} />}
          </IconButton>
          <IconButton
            label={copied ? strings.actions.copied : strings.actions.copyReport}
            copied={copied}
            onClick={handleCopyReport}
          >
            {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
          </IconButton>
          <IconButton label={strings.actions.close} onClick={controls.close}>
            <IconClose size={15} />
          </IconButton>
        </div>
      </header>

      {api.importedSession ? (
        <div className="dt-snapshot-banner" role="status">
          <span>{strings.snapshot.banner}</span>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={controls.clearImportedSession}
          >
            {strings.actions.exitSnapshot}
          </button>
        </div>
      ) : null}

      <div
        ref={tabbarRef}
        className="dt-tabbar"
        role="tablist"
        aria-label={strings.title}
        onWheel={handleTabbarWheel}
      >
        {visibleTabs.map((tab) => {
          const meta = tabMeta[tab];
          const badge = badgeFor(tab);
          const selected = activeTab === tab;
          return (
            <button
              key={tab}
              ref={(el) => {
                tabRefs.current[tab] = el;
              }}
              type="button"
              role="tab"
              part="tab"
              className="dt-tab"
              aria-selected={selected}
              onClick={() => controls.setTab(tab)}
            >
              {meta.icon}
              <span>{meta.label}</span>
              {badge ? (
                <span className="dt-tab-badge" data-tone={badge.tone}>
                  {badge.count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div
        className="dt-panel-body"
        role="tabpanel"
        aria-label={tabMeta[activeTab].label}
      >
        {tabContent}
      </div>

      {alertsOpen ? (
        <AlertsDrawer
          api={api}
          strings={strings}
          onClose={() => setAlertsOpen(false)}
        />
      ) : null}
      {api.paletteOpen ? (
        <CommandPalette
          api={api}
          strings={strings}
          tabs={visibleTabs}
          onOpenAlerts={() => setAlertsOpen(true)}
          onClose={() => controls.setPaletteOpen(false)}
        />
      ) : null}
    </section>
  );
}
