import {
  DEFAULT_BUDGETS,
  type BubblePosition,
  type CollectorToggles,
  type DevToolsBudgets,
  type DevToolsSettings,
  type DevToolsStorage,
  type DevToolsTab,
  type DevToolsThemeMode,
  type PanelSize,
  type SessionBaseline,
} from "../types";

const TABS: readonly DevToolsTab[] = [
  "overview",
  "components",
  "network",
  "timeline",
  "storage",
  "a11y",
  "console",
  "settings",
];

export const DEFAULT_SETTINGS: DevToolsSettings = {
  version: 1,
  open: false,
  activeTab: "overview",
  paused: false,
  outlines: false,
  themeMode: "auto",
  followHostTheme: true,
  collectors: {
    vitals: true,
    components: true,
    console: true,
    network: true,
    resources: true,
    timeline: true,
    a11y: false,
    routes: true,
  },
  bubble: {
    side: "right",
    top: null,
  },
  panelSize: {
    width: null,
    height: null,
    maximized: false,
  },
  budgets: { ...DEFAULT_BUDGETS },
  consoleGroupRepeats: true,
  consolePreserveOnNav: true,
  a11yAutoScan: false,
  baseline: null,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTab(value: unknown): value is DevToolsTab {
  return typeof value === "string" && TABS.includes(value as DevToolsTab);
}

function readThemeMode(
  value: unknown,
  fallback: DevToolsThemeMode,
): DevToolsThemeMode {
  if (value === "system") return "auto";
  if (value === "auto" || value === "light" || value === "dark") return value;
  return fallback;
}

function readBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function readPositiveNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : fallback;
}

function readCollectors(
  value: unknown,
  fallback: CollectorToggles,
): CollectorToggles {
  if (!isRecord(value)) return { ...fallback };
  return {
    vitals: readBool(value.vitals, fallback.vitals),
    components: readBool(value.components, fallback.components),
    console: readBool(value.console, fallback.console),
    network: readBool(value.network, fallback.network),
    resources: readBool(value.resources, fallback.resources),
    timeline: readBool(value.timeline, fallback.timeline),
    a11y: readBool(value.a11y, fallback.a11y),
    routes: readBool(value.routes, fallback.routes),
  };
}

function readBudgets(
  value: unknown,
  fallback: DevToolsBudgets,
): DevToolsBudgets {
  if (!isRecord(value)) return { ...fallback };
  return {
    minFps: readPositiveNumber(value.minFps, fallback.minFps),
    maxInpMs: readPositiveNumber(value.maxInpMs, fallback.maxInpMs),
    maxCls: readPositiveNumber(value.maxCls, fallback.maxCls),
    maxRenderMs: readPositiveNumber(value.maxRenderMs, fallback.maxRenderMs),
    maxSlowRequestMs: readPositiveNumber(
      value.maxSlowRequestMs,
      fallback.maxSlowRequestMs,
    ),
    maxLongTaskMs: readPositiveNumber(
      value.maxLongTaskMs,
      fallback.maxLongTaskMs,
    ),
    maxDomNodes: readPositiveNumber(value.maxDomNodes, fallback.maxDomNodes),
  };
}

function readBubble(value: unknown, fallback: BubblePosition): BubblePosition {
  if (!isRecord(value)) return { ...fallback };
  const side =
    value.side === "left" || value.side === "right"
      ? value.side
      : fallback.side;
  const top =
    typeof value.top === "number" && Number.isFinite(value.top)
      ? value.top
      : fallback.top;
  return { side, top };
}

function readPanelSize(value: unknown, fallback: PanelSize): PanelSize {
  if (!isRecord(value)) return { ...fallback };
  const dim = (raw: unknown, fb: number | null): number | null => {
    if (raw === null) return null;
    return typeof raw === "number" && Number.isFinite(raw) && raw > 0
      ? Math.round(raw)
      : fb;
  };
  return {
    width: dim(value.width, fallback.width),
    height: dim(value.height, fallback.height),
    maximized: readBool(value.maximized, fallback.maximized),
  };
}

function readBaseline(
  value: unknown,
  fallback: SessionBaseline | null,
): SessionBaseline | null {
  if (value === null) return null;
  if (!isRecord(value)) return fallback;
  if (
    typeof value.label !== "string" ||
    typeof value.createdAt !== "number" ||
    typeof value.score !== "number" ||
    typeof value.fps !== "number"
  ) {
    return fallback;
  }
  const num = (v: unknown, def = 0): number =>
    typeof v === "number" && Number.isFinite(v) ? v : def;
  return {
    label: value.label,
    createdAt: num(value.createdAt),
    score: num(value.score),
    fps: num(value.fps),
    avgFrameMs: num(value.avgFrameMs),
    jankFrames: num(value.jankFrames),
    longTaskCount: num(value.longTaskCount),
    totalRenders: num(value.totalRenders),
    totalWasted: num(value.totalWasted),
    networkCount: num(value.networkCount),
    errorCount: num(value.errorCount),
  };
}

export function sanitizeSettings(
  value: unknown,
  fallback: DevToolsSettings,
): DevToolsSettings {
  if (!isRecord(value)) return { ...fallback };
  return {
    version: 1,
    open: readBool(value.open, fallback.open),
    activeTab: isTab(value.activeTab) ? value.activeTab : fallback.activeTab,
    paused: readBool(value.paused, fallback.paused),
    outlines: readBool(value.outlines, fallback.outlines),
    themeMode: readThemeMode(value.themeMode, fallback.themeMode),
    followHostTheme: readBool(value.followHostTheme, fallback.followHostTheme),
    collectors: readCollectors(value.collectors, fallback.collectors),
    bubble: readBubble(value.bubble, fallback.bubble),
    panelSize: readPanelSize(value.panelSize, fallback.panelSize),
    budgets: readBudgets(value.budgets, fallback.budgets),
    consoleGroupRepeats: readBool(
      value.consoleGroupRepeats,
      fallback.consoleGroupRepeats,
    ),
    consolePreserveOnNav: readBool(
      value.consolePreserveOnNav,
      fallback.consolePreserveOnNav,
    ),
    a11yAutoScan: readBool(value.a11yAutoScan, fallback.a11yAutoScan),
    baseline: readBaseline(value.baseline, fallback.baseline),
  };
}

export function loadSettings(
  storage: DevToolsStorage,
  key: string,
  fallback: DevToolsSettings = DEFAULT_SETTINGS,
): DevToolsSettings {
  try {
    const raw = storage.getItem(key);
    if (!raw) return { ...fallback };
    const parsed: unknown = JSON.parse(raw);
    return sanitizeSettings(parsed, fallback);
  } catch {
    return { ...fallback };
  }
}

export function saveSettings(
  storage: DevToolsStorage,
  key: string,
  settings: DevToolsSettings,
): void {
  try {
    storage.setItem(key, JSON.stringify(settings));
  } catch {
    // Storage quota or privacy mode failures must never break the app.
  }
}
