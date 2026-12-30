import {
  DEFAULT_BUDGETS,
  type DevToolsAdapter,
  type DevToolsApi,
  type DevToolsProps,
  type DevToolsSettings,
  type FiberTreeSnapshot,
  type UseDevToolsOptions,
} from "./types";

const noop = (): void => {};

const EMPTY_FIBER_TREE: FiberTreeSnapshot = {
  nodes: [],
  totalNodes: 0,
  truncated: false,
  capturedAt: 0,
};

const INERT_SETTINGS: DevToolsSettings = {
  version: 1,
  open: false,
  activeTab: "overview",
  paused: true,
  outlines: false,
  themeMode: "auto",
  followHostTheme: true,
  collectors: {
    vitals: false,
    components: false,
    console: false,
    network: false,
    resources: false,
    timeline: false,
    a11y: false,
    routes: false,
  },
  bubble: { side: "right", top: null },
  panelSize: { width: null, height: null, maximized: false },
  budgets: { ...DEFAULT_BUDGETS },
  consoleGroupRepeats: true,
  consolePreserveOnNav: true,
  a11yAutoScan: false,
  baseline: null,
};

const INERT_API: DevToolsApi = {
  vitals: {
    fps: 0,
    avgFrameMs: 0,
    worstFrameMs: 0,
    jankFrames: 0,
    severeDrops: 0,
    fpsHistory: [],
    longTaskCount: 0,
    maxLongTaskMs: 0,
    lcpMs: null,
    clsScore: null,
    inpMs: null,
    heapUsedMb: null,
    heapLimitMb: null,
    domNodeCount: 0,
  },
  components: [],
  componentTimeline: [],
  logs: [],
  network: [],
  resources: [],
  timeline: [],
  environment: {
    reactVersion: "",
    userAgent: "",
    browser: "",
    platform: "",
    viewportWidth: 0,
    viewportHeight: 0,
    dpr: 1,
    online: true,
    route: "/",
    routerHint: "",
    domNodeCount: 0,
    heapUsedMb: null,
    heapLimitMb: null,
    timestamp: 0,
  },
  alerts: [],
  budgets: { ...DEFAULT_BUDGETS },
  baseline: null,
  sessionDelta: null,
  fiberTree: EMPTY_FIBER_TREE,
  selectedFiber: null,
  a11yIssues: [],
  routeState: {
    route: "/",
    routerHint: "",
    stores: [],
    lastNavigationAt: 0,
  },
  importedSession: null,
  paletteOpen: false,
  highlightRect: null,
  settings: INERT_SETTINGS,
  health: { score: 100, status: "optimal", recommendations: [] },
  controls: {
    open: noop,
    close: noop,
    toggleOpen: noop,
    setTab: noop,
    setPaused: noop,
    togglePaused: noop,
    reset: noop,
    setOutlines: noop,
    toggleOutlines: noop,
    updateSettings: noop,
    copyReport: () => Promise.resolve(false),
    copyAiReport: () => Promise.resolve(false),
    exportDiagnostics: () => "{}",
    importDiagnostics: () => ({ ok: false, error: "disabled" }),
    clearImportedSession: noop,
    saveBaseline: noop,
    clearBaseline: noop,
    acknowledgeAlerts: noop,
    clearAlerts: noop,
    scanA11y: () => [],
    highlightElement: noop,
    refreshFiberTree: () => EMPTY_FIBER_TREE,
    selectFiberNode: noop,
    togglePalette: noop,
    setPaletteOpen: noop,
  },
};

export function DevTools(_props: DevToolsProps): null {
  return null;
}

export function useDevTools(_options?: UseDevToolsOptions): DevToolsApi {
  return INERT_API;
}

export function createStoreAdapter(config: {
  name: string;
  getState: () => unknown;
  subscribe?: (listener: () => void) => () => void;
}): DevToolsAdapter {
  return {
    kind: "store",
    name: config.name,
    getValue: () => undefined,
  };
}

export function createRouterAdapter(config: {
  name: string;
  getRoute: () => string;
  subscribe?: (listener: () => void) => () => void;
}): DevToolsAdapter {
  return {
    kind: "router",
    name: config.name,
    getValue: () => "/",
  };
}

export { DEFAULT_BUDGETS, DEFAULT_THRESHOLDS } from "./types";
export type * from "./types";
