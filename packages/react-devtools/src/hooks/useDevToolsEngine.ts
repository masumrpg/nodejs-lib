import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ComponentAdvisorStore,
  computeHealth,
  shouldIgnoreComponent,
} from "../advisor/advisor";
import { runA11yAudit } from "../collectors/a11y-collector";
import { ConsoleCollector } from "../collectors/console-collector";
import {
  captureFiberTree,
  findFiberNodeById,
} from "../collectors/fiber-inspector";
import { NetworkCollector } from "../collectors/network-collector";
import {
  createRenderBridge,
  type RenderBridgeController,
} from "../collectors/render-bridge";
import { ResourceCollector } from "../collectors/resource-collector";
import { RouteStateCollector } from "../collectors/route-state-collector";
import { TimelineCollector } from "../collectors/timeline-collector";
import { VitalsCollector } from "../collectors/vitals-collector";
import { AlertStore, evaluateVitalsBudgets } from "../core/budgets";
import {
  downloadDiagnosticsFile,
  exportDiagnosticsJson,
  parseDiagnosticsJson,
} from "../core/diagnostics-io";
import { buildEnvironmentSnapshot } from "../core/environment";
import { getStrings } from "../core/i18n";
import {
  computeSessionDelta,
  createBaselineSnapshot,
} from "../core/session-compare";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "../core/settings";
import { DEFAULT_STORAGE_KEY, getDefaultStorage } from "../core/storage";
import {
  DEFAULT_BUDGETS,
  DEFAULT_THRESHOLDS,
  type A11yIssue,
  type A11yRect,
  type DevToolsApi,
  type DevToolsDiagnosticsBundle,
  type DevToolsSettings,
  type FiberTreeSnapshot,
  type UseDevToolsOptions,
} from "../types";
import { useLatest } from "../utils/misc";
import { buildAiReport, buildReport, copyText } from "../utils/report";

export interface DevToolsEngineOptions extends UseDevToolsOptions {
  initialSettings?: Partial<DevToolsSettings>;
}

export interface DevToolsEngineResult {
  api: DevToolsApi;
  settings: DevToolsSettings;
  updateSettings: (patch: Partial<Omit<DevToolsSettings, "version">>) => void;
}

const EMPTY_FIBER_TREE: FiberTreeSnapshot = {
  nodes: [],
  totalNodes: 0,
  truncated: false,
  capturedAt: 0,
};

export function useDevToolsEngine(
  options: DevToolsEngineOptions,
): DevToolsEngineResult {
  const enabled = options.enabled ?? true;
  const locale = options.locale ?? "en";
  const thresholds = useMemo(
    () => ({ ...DEFAULT_THRESHOLDS, ...options.thresholds }),
    [options.thresholds],
  );
  const storage = useMemo(
    () => options.storage ?? getDefaultStorage(),
    [options.storage],
  );
  const storageKey = options.storageKey ?? DEFAULT_STORAGE_KEY;

  const defaultSettings = useMemo<DevToolsSettings>(
    () => ({
      ...DEFAULT_SETTINGS,
      open: options.initialSettings?.open ?? DEFAULT_SETTINGS.open,
      activeTab:
        options.initialSettings?.activeTab ?? DEFAULT_SETTINGS.activeTab,
      followHostTheme:
        options.initialSettings?.followHostTheme ??
        DEFAULT_SETTINGS.followHostTheme,
      collectors: {
        ...DEFAULT_SETTINGS.collectors,
        ...options.initialSettings?.collectors,
      },
      bubble: {
        ...DEFAULT_SETTINGS.bubble,
        ...options.initialSettings?.bubble,
      },
      budgets: {
        ...DEFAULT_BUDGETS,
        ...options.budgets,
        ...options.initialSettings?.budgets,
      },
    }),
    [options.initialSettings, options.budgets],
  );

  const [vitals] = useState(() => new VitalsCollector());
  const [consoleCollector] = useState(
    () => new ConsoleCollector(thresholds.consoleLimit),
  );
  const [networkCollector] = useState(
    () =>
      new NetworkCollector({
        limit: thresholds.networkLimit,
        slowRequestMs: defaultSettings.budgets.maxSlowRequestMs,
      }),
  );
  const [resourceCollector] = useState(
    () => new ResourceCollector({ limit: thresholds.resourceLimit }),
  );
  const [timelineCollector] = useState(
    () =>
      new TimelineCollector({
        timelineLimit: thresholds.timelineLimit,
        componentTimelineLimit: thresholds.componentTimelineLimit,
      }),
  );
  const [routeCollector] = useState(
    () =>
      new RouteStateCollector({
        adapters: options.adapters,
        routeProvider: options.routeProvider,
      }),
  );
  const [alertStore] = useState(
    () => new AlertStore({ limit: thresholds.alertLimit }),
  );
  const [advisor] = useState(() => new ComponentAdvisorStore(thresholds));

  const [settings, setSettings] = useState<DevToolsSettings>(defaultSettings);
  const [hydrated, setHydrated] = useState(false);
  const [a11yIssues, setA11yIssues] = useState<A11yIssue[]>([]);
  const [fiberTree, setFiberTree] =
    useState<FiberTreeSnapshot>(EMPTY_FIBER_TREE);
  const [selectedFiberId, setSelectedFiberId] = useState<string | null>(null);
  const [importedSession, setImportedSession] =
    useState<DevToolsDiagnosticsBundle | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [highlightRect, setHighlightRect] = useState<A11yRect | null>(null);

  const bridgeRef = useRef<RenderBridgeController | null>(null);
  const strings = getStrings(locale);

  useEffect(() => {
    const loaded = loadSettings(storage, storageKey, defaultSettings);
    setSettings(loaded);
    setHydrated(true);
  }, [storage, storageKey, defaultSettings]);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      saveSettings(storage, storageKey, settings);
    }, 120);
    return () => clearTimeout(timer);
  }, [hydrated, settings, storage, storageKey]);

  useEffect(() => {
    advisor.setThresholds(thresholds);
  }, [advisor, thresholds]);

  const effectivePaused = settings.paused || !enabled;
  const pausedRef = useLatest(effectivePaused);
  const outlinesRef = useLatest(settings.outlines);
  const budgetsRef = useLatest(settings.budgets);
  const preserveLogsRef = useLatest(settings.consolePreserveOnNav);
  const timelineEnabledRef = useLatest(settings.collectors.timeline);

  // Route getter shared by collectors
  const getRoute = useCallback(
    () => routeCollector.getSnapshot().route,
    [routeCollector],
  );

  // Wire cross-collector hooks once
  useEffect(() => {
    alertStore.setOnAlert((alert) => {
      if (!timelineEnabledRef.current) return;
      timelineCollector.recordEvent({
        kind: "alert",
        title: `Budget alert: ${alert.metric}`,
        detail: alert.message,
        severity: alert.severity,
        route: alert.route,
        timestamp: alert.timestamp,
      });
    });

    consoleCollector.setRouteGetter(getRoute);
    consoleCollector.setOnErrorEntry((entry) => {
      if (!timelineEnabledRef.current) return;
      timelineCollector.recordEvent({
        kind: "console_error",
        title: entry.text.slice(0, 120),
        detail: entry.sourceName ?? entry.source,
        severity: "danger",
        route: entry.route,
        timestamp: entry.timestamp,
      });
    });

    networkCollector.setRouteGetter(getRoute);
    networkCollector.setOnEntry((entry) => {
      if (entry.slow) {
        alertStore.record({
          metric: `network_slow:${entry.url.slice(0, 48)}`,
          severity: "warning",
          message: `${entry.method} ${entry.url} took ${Math.round(entry.durationMs)}ms (budget <= ${budgetsRef.current.maxSlowRequestMs}ms).`,
          value: entry.durationMs,
          threshold: budgetsRef.current.maxSlowRequestMs,
          route: entry.route,
          timestamp: entry.timestamp,
        });
      }
      if (!timelineEnabledRef.current) return;
      if (!entry.ok || entry.status >= 400 || entry.error) {
        timelineCollector.recordEvent({
          kind: "network_error",
          title: `${entry.method} ${entry.status || "ERR"}`,
          detail: entry.error ?? entry.url,
          durationMs: entry.durationMs,
          severity: "danger",
          route: entry.route,
          timestamp: entry.timestamp,
        });
      } else if (entry.slow) {
        timelineCollector.recordEvent({
          kind: "network_slow",
          title: `Slow ${entry.method} (${Math.round(entry.durationMs)}ms)`,
          detail: entry.url,
          durationMs: entry.durationMs,
          severity: "warning",
          route: entry.route,
          timestamp: entry.timestamp,
        });
      }
    });

    vitals.setCallbacks({
      onLongTask: (durationMs) => {
        const route = getRoute();
        if (timelineEnabledRef.current) {
          timelineCollector.recordEvent({
            kind: "longtask",
            title: `Long task (${Math.round(durationMs)}ms)`,
            detail: "Main thread blocked >50ms",
            durationMs,
            severity: durationMs >= 200 ? "danger" : "warning",
            route,
          });
        }
        if (durationMs > budgetsRef.current.maxLongTaskMs) {
          alertStore.record({
            metric: "longtask",
            severity:
              durationMs > budgetsRef.current.maxLongTaskMs * 2
                ? "danger"
                : "warning",
            message: `Long task hit ${Math.round(durationMs)}ms (budget <= ${budgetsRef.current.maxLongTaskMs}ms).`,
            value: durationMs,
            threshold: budgetsRef.current.maxLongTaskMs,
            route,
          });
        }
      },
      onFpsSample: (snapshot) => {
        const route = getRoute();
        if (
          timelineEnabledRef.current &&
          snapshot.fps > 0 &&
          snapshot.fps < budgetsRef.current.minFps
        ) {
          timelineCollector.recordEvent({
            kind: "fps_drop",
            title: `FPS drop (${snapshot.fps} FPS)`,
            detail: `Avg frame ${snapshot.avgFrameMs}ms`,
            severity: snapshot.fps < 30 ? "danger" : "warning",
            route,
          });
        }
        const breaches = evaluateVitalsBudgets(snapshot, budgetsRef.current);
        for (const breach of breaches) {
          // `longtask` breaches are emitted directly inside `onLongTask` when a new
          // long task occurs, avoiding repeat alerts on historical maxLongTaskMs.
          if (breach.metric === "longtask") continue;
          alertStore.record({ ...breach, route });
        }
      },
      onInteraction: (label, durationMs) => {
        if (!timelineEnabledRef.current) return;
        timelineCollector.recordInteraction(label, durationMs);
      },
    });
  }, [
    alertStore,
    budgetsRef,
    consoleCollector,
    getRoute,
    networkCollector,
    timelineCollector,
    timelineEnabledRef,
    vitals,
  ]);

  // Configure route/state adapters
  useEffect(() => {
    routeCollector.configure({
      adapters: options.adapters,
      routeProvider: options.routeProvider,
      onNavigate: (nextRoute, prevRoute) => {
        if (!preserveLogsRef.current) {
          consoleCollector.reset();
        }
        if (timelineEnabledRef.current) {
          timelineCollector.recordEvent({
            kind: "navigation",
            title: `Navigate -> ${nextRoute}`,
            detail: `From ${prevRoute}`,
            severity: "info",
            route: nextRoute,
          });
        }
      },
    });
  }, [
    consoleCollector,
    options.adapters,
    options.routeProvider,
    preserveLogsRef,
    routeCollector,
    timelineCollector,
    timelineEnabledRef,
  ]);

  useEffect(() => {
    networkCollector.setSlowThreshold(settings.budgets.maxSlowRequestMs);
  }, [networkCollector, settings.budgets.maxSlowRequestMs]);

  useEffect(() => {
    if (!enabled || !settings.collectors.vitals) return;
    vitals.start();
    return () => vitals.stop();
  }, [enabled, settings.collectors.vitals, vitals]);

  useEffect(() => {
    if (!enabled || !settings.collectors.console) return;
    consoleCollector.start();
    return () => consoleCollector.stop();
  }, [enabled, settings.collectors.console, consoleCollector]);

  useEffect(() => {
    if (!enabled || !settings.collectors.network) return;
    networkCollector.start();
    return () => networkCollector.stop();
  }, [enabled, settings.collectors.network, networkCollector]);

  useEffect(() => {
    if (!enabled || !settings.collectors.resources) return;
    resourceCollector.start();
    return () => resourceCollector.stop();
  }, [enabled, settings.collectors.resources, resourceCollector]);

  useEffect(() => {
    if (!enabled || !settings.collectors.routes) return;
    routeCollector.start();
    return () => routeCollector.stop();
  }, [enabled, settings.collectors.routes, routeCollector]);

  useEffect(() => {
    vitals.setPaused(effectivePaused);
    consoleCollector.setPaused(effectivePaused);
    networkCollector.setPaused(effectivePaused);
    resourceCollector.setPaused(effectivePaused);
    timelineCollector.setPaused(effectivePaused || !settings.collectors.timeline);
    routeCollector.setPaused(effectivePaused);
    advisor.setPaused(effectivePaused);
    bridgeRef.current?.setPaused(effectivePaused);
  }, [
    advisor,
    consoleCollector,
    effectivePaused,
    networkCollector,
    resourceCollector,
    routeCollector,
    settings.collectors.timeline,
    timelineCollector,
    vitals,
  ]);

  useEffect(() => {
    bridgeRef.current?.setOutlinesEnabled(settings.outlines);
  }, [settings.outlines]);

  useEffect(() => {
    if (!enabled || !settings.collectors.components) return;
    const bridge = createRenderBridge({
      advisor,
      outlinesEnabled: outlinesRef.current,
      paused: pausedRef.current,
      onRenderEvent: (event) => {
        if (!timelineEnabledRef.current) return;
        if (shouldIgnoreComponent(event.componentName)) return;
        timelineCollector.recordComponentRender(
          event,
          budgetsRef.current.maxRenderMs,
          getRoute(),
        );
      },
    });
    bridgeRef.current = bridge;
    bridge.start();
    return () => {
      bridge.dispose();
      if (bridgeRef.current === bridge) bridgeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, settings.collectors.components, advisor]);

  // Optional throttled A11y auto-scan (off by default)
  useEffect(() => {
    if (
      !enabled ||
      effectivePaused ||
      !(settings.a11yAutoScan || settings.collectors.a11y)
    ) {
      return;
    }
    const run = () => {
      setA11yIssues(runA11yAudit());
    };
    run();
    const id = window.setInterval(run, 5000);
    return () => window.clearInterval(id);
  }, [enabled, effectivePaused, settings.a11yAutoScan, settings.collectors.a11y]);

  const vitalsSnapshot = useSyncExternalStore(
    vitals.subscribe,
    vitals.getSnapshot,
    vitals.getSnapshot,
  );
  const componentSnapshot = useSyncExternalStore(
    advisor.subscribe,
    advisor.getSnapshot,
    advisor.getSnapshot,
  );
  const logsSnapshot = useSyncExternalStore(
    consoleCollector.subscribe,
    consoleCollector.getSnapshot,
    consoleCollector.getSnapshot,
  );
  const networkSnapshot = useSyncExternalStore(
    networkCollector.subscribe,
    networkCollector.getSnapshot,
    networkCollector.getSnapshot,
  );
  const resourceSnapshot = useSyncExternalStore(
    resourceCollector.subscribe,
    resourceCollector.getSnapshot,
    resourceCollector.getSnapshot,
  );
  const timelineSnapshot = useSyncExternalStore(
    timelineCollector.subscribe,
    timelineCollector.getEventsSnapshot,
    timelineCollector.getEventsSnapshot,
  );
  const componentTimelineSnapshot = useSyncExternalStore(
    timelineCollector.subscribe,
    timelineCollector.getComponentSamplesSnapshot,
    timelineCollector.getComponentSamplesSnapshot,
  );
  const routeSnapshot = useSyncExternalStore(
    routeCollector.subscribe,
    routeCollector.getSnapshot,
    routeCollector.getSnapshot,
  );
  const alertsSnapshot = useSyncExternalStore(
    alertStore.subscribe,
    alertStore.getSnapshot,
    alertStore.getSnapshot,
  );

  // Switch transparently to imported read-only snapshot when active
  const activeVitals = importedSession?.vitals ?? vitalsSnapshot;
  const activeComponents = importedSession?.components ?? componentSnapshot;
  const activeComponentTimeline =
    importedSession?.componentTimeline ?? componentTimelineSnapshot;
  const activeLogs = importedSession?.logs ?? logsSnapshot;
  const activeNetwork = importedSession?.network ?? networkSnapshot;
  const activeResources = importedSession?.resources ?? resourceSnapshot;
  const activeTimeline = importedSession?.timeline ?? timelineSnapshot;
  const activeAlerts = importedSession?.alerts ?? alertsSnapshot;
  const activeA11y = importedSession?.a11yIssues ?? a11yIssues;
  const activeRouteState = importedSession?.routeState ?? routeSnapshot;
  const activeBudgets = importedSession?.budgets ?? settings.budgets;
  const activeBaseline = importedSession?.baseline ?? settings.baseline;

  const health = useMemo(
    () =>
      importedSession?.health ??
      computeHealth(activeVitals, activeComponents),
    [activeComponents, activeVitals, importedSession],
  );

  const environment = useMemo(
    () =>
      importedSession?.environment ??
      buildEnvironmentSnapshot(activeVitals, activeRouteState),
    [activeRouteState, activeVitals, importedSession],
  );

  const sessionDelta = useMemo(() => {
    if (!activeBaseline) return null;
    return computeSessionDelta(activeBaseline, {
      vitals: activeVitals,
      health,
      components: activeComponents,
      network: activeNetwork,
      logs: activeLogs,
    });
  }, [
    activeBaseline,
    activeComponents,
    activeLogs,
    activeNetwork,
    activeVitals,
    health,
  ]);

  const selectedFiber = useMemo(
    () => findFiberNodeById(fiberTree.nodes, selectedFiberId),
    [fiberTree, selectedFiberId],
  );

  const updateSettings = useCallback(
    (patch: Partial<Omit<DevToolsSettings, "version">>) => {
      setSettings((previous) => ({ ...previous, ...patch, version: 1 }));
    },
    [],
  );

  const reset = useCallback(() => {
    vitals.reset();
    advisor.reset();
    consoleCollector.reset();
    networkCollector.reset();
    resourceCollector.reset();
    timelineCollector.reset();
    alertStore.clear();
    setA11yIssues([]);
    setHighlightRect(null);
    setFiberTree(EMPTY_FIBER_TREE);
    setSelectedFiberId(null);
  }, [
    advisor,
    alertStore,
    consoleCollector,
    networkCollector,
    resourceCollector,
    timelineCollector,
    vitals,
  ]);

  const dataRef = useLatest({
    vitals: activeVitals,
    components: activeComponents,
    componentTimeline: activeComponentTimeline,
    logs: activeLogs,
    network: activeNetwork,
    resources: activeResources,
    timeline: activeTimeline,
    alerts: activeAlerts,
    a11yIssues: activeA11y,
    routeState: activeRouteState,
    environment,
    health,
    budgets: activeBudgets,
    baseline: activeBaseline,
  });

  const buildBundle = useCallback((): DevToolsDiagnosticsBundle => {
    const cur = dataRef.current;
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      environment: cur.environment,
      vitals: cur.vitals,
      health: cur.health,
      components: cur.components,
      componentTimeline: cur.componentTimeline,
      network: cur.network,
      resources: cur.resources,
      timeline: cur.timeline,
      logs: cur.logs,
      alerts: cur.alerts,
      a11yIssues: cur.a11yIssues,
      routeState: cur.routeState,
      budgets: cur.budgets,
      baseline: cur.baseline,
    };
  }, [dataRef]);

  const copyReport = useCallback(async (): Promise<boolean> => {
    const cur = dataRef.current;
    const report = buildReport({
      vitals: cur.vitals,
      components: cur.components,
      logs: cur.logs,
      health: cur.health,
      strings: getStrings(locale),
      locale,
      environment: cur.environment,
      network: cur.network,
      resources: cur.resources,
      alerts: cur.alerts,
      a11yIssues: cur.a11yIssues,
      timeline: cur.timeline,
    });
    const ok = await copyText(report);
    if (ok) options.onCopyReport?.(report);
    return ok;
  }, [dataRef, locale, options]);

  const copyAiReport = useCallback(async (): Promise<boolean> => {
    const cur = dataRef.current;
    const report = buildAiReport({
      vitals: cur.vitals,
      components: cur.components,
      logs: cur.logs,
      health: cur.health,
      strings: getStrings(locale),
      locale,
      environment: cur.environment,
      network: cur.network,
      resources: cur.resources,
      alerts: cur.alerts,
      a11yIssues: cur.a11yIssues,
      timeline: cur.timeline,
    });
    const ok = await copyText(report);
    if (ok) options.onCopyReport?.(report);
    return ok;
  }, [dataRef, locale, options]);

  const exportDiagnostics = useCallback((): string => {
    const json = exportDiagnosticsJson(buildBundle());
    downloadDiagnosticsFile(json);
    return json;
  }, [buildBundle]);

  const importDiagnostics = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      const parsed = parseDiagnosticsJson(raw);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      setImportedSession(parsed.bundle);
      setHighlightRect(null);
      return { ok: true };
    },
    [],
  );

  const clearImportedSession = useCallback(() => {
    setImportedSession(null);
  }, []);

  const saveBaseline = useCallback(
    (label?: string) => {
      const cur = dataRef.current;
      const baseline = createBaselineSnapshot({
        label,
        vitals: cur.vitals,
        health: cur.health,
        components: cur.components,
        network: cur.network,
        logs: cur.logs,
      });
      updateSettings({ baseline });
    },
    [dataRef, updateSettings],
  );

  const clearBaseline = useCallback(() => {
    updateSettings({ baseline: null });
  }, [updateSettings]);

  const acknowledgeAlerts = useCallback(() => {
    alertStore.acknowledgeAll();
  }, [alertStore]);

  const clearAlerts = useCallback(() => {
    alertStore.clear();
  }, [alertStore]);

  const scanA11y = useCallback((): A11yIssue[] => {
    const found = runA11yAudit();
    setA11yIssues(found);
    return found;
  }, []);

  const highlightElement = useCallback((rect: A11yRect | null) => {
    setHighlightRect(rect);
  }, []);

  const refreshFiberTree = useCallback((): FiberTreeSnapshot => {
    const snapshot = captureFiberTree();
    setFiberTree(snapshot);
    setSelectedFiberId((prev) =>
      prev && findFiberNodeById(snapshot.nodes, prev)
        ? prev
        : (snapshot.nodes[0]?.id ?? null),
    );
    return snapshot;
  }, []);

  const selectFiberNode = useCallback((nodeId: string | null) => {
    setSelectedFiberId(nodeId);
  }, []);

  const togglePalette = useCallback(() => {
    setPaletteOpen((prev) => !prev);
  }, []);

  const controls = useMemo(
    () => ({
      open: () => updateSettings({ open: true }),
      close: () => {
        setPaletteOpen(false);
        setHighlightRect(null);
        updateSettings({ open: false });
      },
      toggleOpen: () =>
        setSettings((previous) => {
          const nextOpen = !previous.open;
          if (!nextOpen) {
            setPaletteOpen(false);
            setHighlightRect(null);
          }
          return { ...previous, open: nextOpen, version: 1 };
        }),
      setTab: (tab: DevToolsSettings["activeTab"]) =>
        updateSettings({ activeTab: tab }),
      setPaused: (paused: boolean) => updateSettings({ paused }),
      togglePaused: () =>
        setSettings((previous) => ({
          ...previous,
          paused: !previous.paused,
          version: 1,
        })),
      reset,
      setOutlines: (outlines: boolean) => updateSettings({ outlines }),
      toggleOutlines: () =>
        setSettings((previous) => ({
          ...previous,
          outlines: !previous.outlines,
          version: 1,
        })),
      updateSettings,
      copyReport,
      copyAiReport,
      exportDiagnostics,
      importDiagnostics,
      clearImportedSession,
      saveBaseline,
      clearBaseline,
      acknowledgeAlerts,
      clearAlerts,
      scanA11y,
      highlightElement,
      refreshFiberTree,
      selectFiberNode,
      togglePalette,
      setPaletteOpen,
    }),
    [
      acknowledgeAlerts,
      clearAlerts,
      clearBaseline,
      clearImportedSession,
      copyAiReport,
      copyReport,
      exportDiagnostics,
      highlightElement,
      importDiagnostics,
      refreshFiberTree,
      reset,
      saveBaseline,
      scanA11y,
      selectFiberNode,
      togglePalette,
      updateSettings,
    ],
  );

  const api = useMemo<DevToolsApi>(
    () => ({
      vitals: activeVitals,
      components: activeComponents,
      componentTimeline: activeComponentTimeline,
      logs: activeLogs,
      network: activeNetwork,
      resources: activeResources,
      timeline: activeTimeline,
      environment,
      alerts: activeAlerts,
      budgets: activeBudgets,
      baseline: activeBaseline,
      sessionDelta,
      fiberTree,
      selectedFiber,
      a11yIssues: activeA11y,
      routeState: activeRouteState,
      importedSession,
      paletteOpen,
      highlightRect,
      settings,
      health,
      controls,
    }),
    [
      activeA11y,
      activeAlerts,
      activeBaseline,
      activeBudgets,
      activeComponentTimeline,
      activeComponents,
      activeLogs,
      activeNetwork,
      activeResources,
      activeRouteState,
      activeTimeline,
      activeVitals,
      controls,
      environment,
      fiberTree,
      health,
      highlightRect,
      importedSession,
      paletteOpen,
      selectedFiber,
      sessionDelta,
      settings,
    ],
  );

  const onReadyRef = useLatest(options.onReady);
  const readyCalled = useRef(false);
  useEffect(() => {
    if (readyCalled.current) return;
    readyCalled.current = true;
    onReadyRef.current?.(api);
  }, [api, onReadyRef]);

  void strings;
  return { api, settings, updateSettings };
}
