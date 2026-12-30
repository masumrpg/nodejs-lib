import type { ComponentType, ReactNode } from "react";

export type DevToolsTab =
  | "overview"
  | "components"
  | "network"
  | "timeline"
  | "storage"
  | "a11y"
  | "console"
  | "settings";

export type DevToolsLocale = "en" | "id";

export type DevToolsColorScheme = "light" | "dark" | "system";

export type DevToolsThemeMode = "auto" | "light" | "dark";

export interface DevToolsThemeColors {
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceHover: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  info: string;
  infoSoft: string;
  overlay: string;
  codeBackground: string;
}

export interface DevToolsThemeRadii {
  sm: number;
  md: number;
  lg: number;
  xl: number;
  full: number;
}

export interface DevToolsThemeSpacing {
  xxs: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
}

export interface DevToolsThemeTypography {
  fontFamily: string;
  monoFamily: string;
  fontSizeXs: number;
  fontSizeSm: number;
  fontSizeMd: number;
  fontSizeLg: number;
  fontSizeXl: number;
}

export interface DevToolsThemeShadows {
  panel: string;
  bubble: string;
}

export interface DevToolsTheme {
  colorScheme: "light" | "dark";
  colors: DevToolsThemeColors;
  radii: DevToolsThemeRadii;
  spacing: DevToolsThemeSpacing;
  typography: DevToolsThemeTypography;
  shadows: DevToolsThemeShadows;
}

export interface DevToolsThemeInput {
  colorScheme?: "light" | "dark";
  colors?: Partial<DevToolsThemeColors>;
  radii?: Partial<DevToolsThemeRadii>;
  spacing?: Partial<DevToolsThemeSpacing>;
  typography?: Partial<DevToolsThemeTypography>;
  shadows?: Partial<DevToolsThemeShadows>;
}

export type DevToolsThemeProp =
  | "auto"
  | DevToolsColorScheme
  | DevToolsThemeInput;

export interface DevToolsStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface BubblePosition {
  side: "left" | "right";
  top: number | null;
}

export interface PanelSize {
  width: number | null;
  height: number | null;
  maximized: boolean;
}

export interface CollectorToggles {
  vitals: boolean;
  components: boolean;
  console: boolean;
  network: boolean;
  resources: boolean;
  timeline: boolean;
  a11y: boolean;
  routes: boolean;
}

export interface DevToolsBudgets {
  minFps: number;
  maxInpMs: number;
  maxCls: number;
  maxRenderMs: number;
  maxSlowRequestMs: number;
  maxLongTaskMs: number;
  maxDomNodes: number;
}

export interface SessionBaseline {
  label: string;
  createdAt: number;
  score: number;
  fps: number;
  avgFrameMs: number;
  jankFrames: number;
  longTaskCount: number;
  totalRenders: number;
  totalWasted: number;
  networkCount: number;
  errorCount: number;
}

export type DeltaDirection = "improved" | "regressed" | "unchanged";

export interface MetricDelta {
  key: string;
  before: number;
  after: number;
  delta: number;
  direction: DeltaDirection;
}

export interface SessionDelta {
  baselineLabel: string;
  baselineCreatedAt: number;
  metrics: MetricDelta[];
}

export interface DevToolsSettings {
  version: 1;
  open: boolean;
  activeTab: DevToolsTab;
  paused: boolean;
  outlines: boolean;
  themeMode: DevToolsThemeMode;
  followHostTheme: boolean;
  collectors: CollectorToggles;
  bubble: BubblePosition;
  panelSize: PanelSize;
  budgets: DevToolsBudgets;
  consoleGroupRepeats: boolean;
  consolePreserveOnNav: boolean;
  a11yAutoScan: boolean;
  baseline: SessionBaseline | null;
}

export interface DevToolsThresholds {
  slowRenderMs: number;
  watchRenderMs: number;
  unnecessaryNeedsOptimization: number;
  unnecessaryWatch: number;
  burstNeedsOptimization: number;
  burstWatch: number;
  maxTrackedComponents: number;
  flushIntervalMs: number;
  burstWindowMs: number;
  consoleLimit: number;
  networkLimit: number;
  resourceLimit: number;
  timelineLimit: number;
  alertLimit: number;
  componentTimelineLimit: number;
}

export interface PerfVitalsSnapshot {
  fps: number;
  avgFrameMs: number;
  worstFrameMs: number;
  jankFrames: number;
  severeDrops: number;
  fpsHistory: number[];
  longTaskCount: number;
  maxLongTaskMs: number;
  lcpMs: number | null;
  clsScore: number | null;
  inpMs: number | null;
  heapUsedMb: number | null;
  heapLimitMb: number | null;
  domNodeCount: number;
}

export type ComponentPerfStatus = "needs_optimization" | "watch" | "optimal";

export interface ComponentRenderEvent {
  componentName: string;
  timeMs: number;
  unnecessary: boolean;
  phase: "mount" | "update";
  changeReasons: string[];
  timestamp?: number;
}

export interface ComponentRenderSample {
  id: number;
  componentName: string;
  timestamp: number;
  durationMs: number;
  phase: "mount" | "update";
  unnecessary: boolean;
  changeReasons: string[];
  interactionLabel?: string;
}

export interface ComponentPerfRecord {
  componentName: string;
  renderCount: number;
  unnecessaryCount: number;
  totalTimeMs: number;
  avgTimeMs: number;
  maxTimeMs: number;
  lastTimeMs: number;
  lastPhase: "mount" | "update";
  lastChangeReasons: string[];
  recentRenderTimestamps: number[];
  lastRenderedAt: number;
  status: ComponentPerfStatus;
  recommendations: string[];
}

export type ConsoleLevel = "log" | "info" | "warn" | "error" | "debug";

export interface SerializedArg {
  kind: string;
  preview: string;
  detail: string;
}

export interface ConsoleEntry {
  id: number;
  level: ConsoleLevel;
  timestamp: number;
  args: SerializedArg[];
  text: string;
  stack?: string;
  source: "console" | "error" | "rejection";
  route?: string;
  sourceName?: string;
  count?: number;
}

export type NetworkInitiator = "fetch" | "xhr";

export interface NetworkEntry {
  id: number;
  method: string;
  url: string;
  status: number;
  ok: boolean;
  durationMs: number;
  sizeBytes: number | null;
  contentType: string | null;
  initiator: NetworkInitiator;
  headers: Record<string, string>;
  error?: string;
  timestamp: number;
  slow: boolean;
  route: string;
}

export interface NetworkSummary {
  total: number;
  errors: number;
  slow: number;
  avgDurationMs: number;
  totalBytes: number;
}

export interface ResourceTimingEntry {
  id: number;
  name: string;
  initiatorType: string;
  durationMs: number;
  transferSize: number;
  encodedBodySize: number;
  startTime: number;
  slow: boolean;
}

export type TimelineEventKind =
  | "longtask"
  | "fps_drop"
  | "slow_render"
  | "console_error"
  | "network_error"
  | "network_slow"
  | "navigation"
  | "interaction"
  | "alert";

export type AlertSeverity = "warning" | "danger" | "info";

export interface TimelineEvent {
  id: number;
  kind: TimelineEventKind;
  title: string;
  detail: string;
  durationMs?: number;
  timestamp: number;
  severity: AlertSeverity;
  route?: string;
}

export interface DevToolsAlert {
  id: number;
  metric: string;
  severity: Exclude<AlertSeverity, "info">;
  message: string;
  value: number;
  threshold: number;
  timestamp: number;
  route: string;
  acknowledged: boolean;
}

export interface EnvironmentSnapshot {
  reactVersion: string;
  userAgent: string;
  browser: string;
  platform: string;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
  online: boolean;
  route: string;
  routerHint: string;
  domNodeCount: number;
  heapUsedMb: number | null;
  heapLimitMb: number | null;
  timestamp: number;
}

export interface StoreSnapshot {
  name: string;
  preview: string;
  detail: string;
  updatedAt: number;
}

export interface RouteStateSnapshot {
  route: string;
  routerHint: string;
  stores: StoreSnapshot[];
  lastNavigationAt: number;
}

export interface DevToolsAdapter {
  kind: "router" | "store";
  name: string;
  getValue: () => unknown;
  subscribe?: (listener: () => void) => () => void;
}

export type FiberNodeKind =
  | "function"
  | "class"
  | "memo"
  | "forwardRef"
  | "context"
  | "host"
  | "other";

export interface FiberFieldEntry {
  key: string;
  kind: string;
  preview: string;
  detail: string;
}

export interface FiberTreeNode {
  id: string;
  name: string;
  kind: FiberNodeKind;
  depth: number;
  key: string | null;
  props: FiberFieldEntry[];
  hooks: FiberFieldEntry[];
  contexts: FiberFieldEntry[];
  children: FiberTreeNode[];
}

export interface FiberTreeSnapshot {
  nodes: FiberTreeNode[];
  totalNodes: number;
  truncated: boolean;
  capturedAt: number;
}

export type A11yRuleId =
  | "button-name"
  | "link-name"
  | "img-alt"
  | "input-label"
  | "duplicate-id"
  | "contrast";

export interface A11yRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface A11yIssue {
  id: number;
  rule: A11yRuleId;
  severity: "warning" | "danger";
  selector: string;
  snippet: string;
  message: string;
  contrastRatio?: number;
  requiredRatio?: number;
  rect?: A11yRect;
}

export interface DevToolsDiagnosticsBundle {
  schemaVersion: 1;
  exportedAt: string;
  environment: EnvironmentSnapshot;
  vitals: PerfVitalsSnapshot;
  health: DevToolsHealth;
  components: readonly ComponentPerfRecord[];
  componentTimeline: readonly ComponentRenderSample[];
  network: readonly NetworkEntry[];
  resources: readonly ResourceTimingEntry[];
  timeline: readonly TimelineEvent[];
  logs: readonly ConsoleEntry[];
  alerts: readonly DevToolsAlert[];
  a11yIssues: readonly A11yIssue[];
  routeState: RouteStateSnapshot;
  budgets: DevToolsBudgets;
  baseline: SessionBaseline | null;
}

export interface DevToolsControls {
  open: () => void;
  close: () => void;
  toggleOpen: () => void;
  setTab: (tab: DevToolsTab) => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  reset: () => void;
  setOutlines: (enabled: boolean) => void;
  toggleOutlines: () => void;
  updateSettings: (patch: Partial<Omit<DevToolsSettings, "version">>) => void;
  copyReport: () => Promise<boolean>;
  copyAiReport: () => Promise<boolean>;
  exportDiagnostics: () => string;
  importDiagnostics: (raw: string) => { ok: boolean; error?: string };
  clearImportedSession: () => void;
  saveBaseline: (label?: string) => void;
  clearBaseline: () => void;
  acknowledgeAlerts: () => void;
  clearAlerts: () => void;
  scanA11y: () => A11yIssue[];
  highlightElement: (rect: A11yRect | null) => void;
  refreshFiberTree: () => FiberTreeSnapshot;
  selectFiberNode: (nodeId: string | null) => void;
  togglePalette: () => void;
  setPaletteOpen: (open: boolean) => void;
}

export interface DevToolsHealth {
  score: number;
  status: ComponentPerfStatus;
  recommendations: readonly string[];
}

export interface DevToolsApi {
  vitals: PerfVitalsSnapshot;
  components: readonly ComponentPerfRecord[];
  componentTimeline: readonly ComponentRenderSample[];
  logs: readonly ConsoleEntry[];
  network: readonly NetworkEntry[];
  resources: readonly ResourceTimingEntry[];
  timeline: readonly TimelineEvent[];
  environment: EnvironmentSnapshot;
  alerts: readonly DevToolsAlert[];
  budgets: DevToolsBudgets;
  baseline: SessionBaseline | null;
  sessionDelta: SessionDelta | null;
  fiberTree: FiberTreeSnapshot;
  selectedFiber: FiberTreeNode | null;
  a11yIssues: readonly A11yIssue[];
  routeState: RouteStateSnapshot;
  importedSession: DevToolsDiagnosticsBundle | null;
  paletteOpen: boolean;
  highlightRect: A11yRect | null;
  settings: DevToolsSettings;
  health: DevToolsHealth;
  controls: DevToolsControls;
}

export interface DevToolsSlotProps {
  api: DevToolsApi;
  theme: DevToolsTheme;
}

export interface DevToolsSlots {
  Bubble?: ComponentType<DevToolsSlotProps>;
  OverviewTab?: ComponentType<DevToolsSlotProps>;
  ComponentsTab?: ComponentType<DevToolsSlotProps>;
  NetworkTab?: ComponentType<DevToolsSlotProps>;
  TimelineTab?: ComponentType<DevToolsSlotProps>;
  StorageTab?: ComponentType<DevToolsSlotProps>;
  A11yTab?: ComponentType<DevToolsSlotProps>;
  ConsoleTab?: ComponentType<DevToolsSlotProps>;
  SettingsTab?: ComponentType<DevToolsSlotProps>;
}

export interface DevToolsProps {
  enabled?: boolean;
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
  defaultOpen?: boolean;
  defaultTab?: DevToolsTab;
  tabs?: readonly DevToolsTab[];
  shortcut?: string | false;
  paletteShortcut?: string | false;
  theme?: DevToolsThemeProp;
  followHostTheme?: boolean;
  zIndex?: number;
  locale?: DevToolsLocale;
  thresholds?: Partial<DevToolsThresholds>;
  budgets?: Partial<DevToolsBudgets>;
  adapters?: readonly DevToolsAdapter[];
  routeProvider?: () => string;
  storage?: DevToolsStorage;
  storageKey?: string;
  styleNonce?: string;
  components?: DevToolsSlots;
  render?: (api: DevToolsApi) => ReactNode;
  onReady?: (api: DevToolsApi) => void;
  onCopyReport?: (report: string) => void;
}

export interface UseDevToolsOptions {
  enabled?: boolean;
  locale?: DevToolsLocale;
  thresholds?: Partial<DevToolsThresholds>;
  budgets?: Partial<DevToolsBudgets>;
  adapters?: readonly DevToolsAdapter[];
  routeProvider?: () => string;
  storage?: DevToolsStorage;
  storageKey?: string;
  onCopyReport?: (report: string) => void;
  onReady?: (api: DevToolsApi) => void;
}

export const DEFAULT_BUDGETS: DevToolsBudgets = {
  minFps: 45,
  maxInpMs: 200,
  maxCls: 0.1,
  maxRenderMs: 16,
  maxSlowRequestMs: 800,
  maxLongTaskMs: 100,
  maxDomNodes: 3000,
};

export const DEFAULT_THRESHOLDS: DevToolsThresholds = {
  slowRenderMs: 16,
  watchRenderMs: 10,
  unnecessaryNeedsOptimization: 5,
  unnecessaryWatch: 2,
  burstNeedsOptimization: 20,
  burstWatch: 12,
  maxTrackedComponents: 250,
  flushIntervalMs: 500,
  burstWindowMs: 10_000,
  consoleLimit: 500,
  networkLimit: 200,
  resourceLimit: 150,
  timelineLimit: 300,
  alertLimit: 100,
  componentTimelineLimit: 400,
};
