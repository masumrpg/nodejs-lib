import {
  DEFAULT_THRESHOLDS,
  type ComponentPerfRecord,
  type ComponentPerfStatus,
  type ComponentRenderEvent,
  type DevToolsHealth,
  type DevToolsThresholds,
  type PerfVitalsSnapshot,
} from "../types";

const IGNORED_COMPONENT_PREFIXES = [
  "DevTools",
  "MasumDevTools",
  "ReactScan",
  "Anonymous",
  "Suspense",
  "ErrorBoundary",
] as const;

export function shouldIgnoreComponent(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length < 2) return true;
  return IGNORED_COMPONENT_PREFIXES.some((prefix) =>
    trimmed.startsWith(prefix),
  );
}

export function classifyComponentPerf(
  record: {
    renderCount: number;
    unnecessaryCount: number;
    avgTimeMs: number;
    maxTimeMs: number;
    recentBurstCount: number;
  },
  thresholds: DevToolsThresholds = DEFAULT_THRESHOLDS,
): ComponentPerfStatus {
  const wastedRatio =
    record.renderCount > 0 ? record.unnecessaryCount / record.renderCount : 0;
  if (
    record.maxTimeMs >= thresholds.slowRenderMs ||
    record.avgTimeMs >= thresholds.watchRenderMs ||
    record.unnecessaryCount >= thresholds.unnecessaryNeedsOptimization ||
    (record.recentBurstCount >= thresholds.burstNeedsOptimization &&
      wastedRatio >= 0.35)
  ) {
    return "needs_optimization";
  }
  if (
    record.avgTimeMs >= thresholds.watchRenderMs * 0.6 ||
    record.maxTimeMs >= thresholds.slowRenderMs * 0.62 ||
    record.unnecessaryCount >= thresholds.unnecessaryWatch ||
    record.recentBurstCount >= thresholds.burstWatch
  ) {
    return "watch";
  }
  return "optimal";
}

export function buildComponentRecommendations(
  record: {
    renderCount: number;
    unnecessaryCount: number;
    avgTimeMs: number;
    maxTimeMs: number;
    recentBurstCount: number;
    lastChangeReasons: readonly string[];
  },
  thresholds: DevToolsThresholds = DEFAULT_THRESHOLDS,
): string[] {
  const tips: string[] = [];
  const reasonsLower = record.lastChangeReasons.map((reason) =>
    reason.toLowerCase(),
  );

  if (
    record.maxTimeMs >= thresholds.slowRenderMs ||
    record.avgTimeMs >= thresholds.watchRenderMs
  ) {
    tips.push(
      "Render exceeds the 60fps budget (>16ms). Consider virtualization, useDeferredValue, or memoizing expensive computation with useMemo.",
    );
  }

  if (record.unnecessaryCount >= 3) {
    tips.push(
      `Detected ${record.unnecessaryCount} unnecessary re-renders. Wrap the component with React.memo and stabilize prop references from the parent.`,
    );
  }

  if (
    reasonsLower.some(
      (reason) => reason.includes("func") || reason.includes("on"),
    )
  ) {
    tips.push(
      "Handler/callback props change reference on every render. Stabilize them with useCallback in the parent.",
    );
  }

  if (reasonsLower.some((reason) => reason.includes("context"))) {
    tips.push(
      "Context changes trigger re-renders. Split frequently changing state (typing, scroll, live deltas) into a separate context or external store.",
    );
  }

  if (
    reasonsLower.some(
      (reason) =>
        reason.includes("object") ||
        reason.includes("array") ||
        reason.includes("style"),
    )
  ) {
    tips.push(
      "Object/array/style props are recreated every render. Move them to module constants or wrap them with useMemo.",
    );
  }

  if (record.recentBurstCount >= 15) {
    tips.push(
      `High render frequency (${record.recentBurstCount}x within 10s). Consider debouncing/throttling input or isolating local state.`,
    );
  }

  if (tips.length === 0) {
    tips.push(
      "Render performance is healthy — no obvious bottleneck detected.",
    );
  }

  return tips;
}

export function buildVitalsRecommendations(
  vitals: PerfVitalsSnapshot,
): string[] {
  const tips: string[] = [];
  if (vitals.fps < 30 && vitals.fps > 0) {
    tips.push(
      "FPS is critically low (<30). Inspect long tasks and expensive renders in the Components tab.",
    );
  } else if (vitals.fps < 48 && vitals.fps > 0) {
    tips.push(
      "Frame rate is below 48 FPS. Look for long tasks or layout thrashing in recently changed views.",
    );
  }
  if (vitals.longTaskCount >= 4) {
    tips.push(
      `${vitals.longTaskCount} long tasks detected (max ${Math.round(vitals.maxLongTaskMs)}ms). Break up synchronous work or yield to the main thread.`,
    );
  }
  if (vitals.clsScore !== null && vitals.clsScore > 0.1) {
    tips.push(
      "Cumulative Layout Shift is high. Reserve space for media/ads and avoid inserting content above existing content.",
    );
  }
  if (vitals.inpMs !== null && vitals.inpMs > 200) {
    tips.push(
      "Interaction latency (INP) is slow. Reduce event-handler work and defer non-urgent updates with startTransition.",
    );
  }
  if (vitals.lcpMs !== null && vitals.lcpMs > 2500) {
    tips.push(
      "Largest Contentful Paint is slow. Optimize the hero image/font loading and server response time.",
    );
  }
  return tips;
}

export function computeOverallHealthScore(
  vitals: PerfVitalsSnapshot,
  records: readonly ComponentPerfRecord[],
): number {
  let score = 100;
  if (vitals.fps < 30 && vitals.fps > 0) score -= 35;
  else if (vitals.fps < 48 && vitals.fps > 0) score -= 20;
  else if (vitals.fps < 56 && vitals.fps > 0) score -= 8;

  if (vitals.longTaskCount >= 10) score -= 20;
  else if (vitals.longTaskCount >= 4) score -= 10;
  else if (vitals.longTaskCount >= 1) score -= 4;

  if (vitals.clsScore !== null && vitals.clsScore > 0.25) score -= 15;
  else if (vitals.clsScore !== null && vitals.clsScore > 0.1) score -= 6;

  if (vitals.inpMs !== null && vitals.inpMs > 500) score -= 15;
  else if (vitals.inpMs !== null && vitals.inpMs > 200) score -= 6;

  const needsOptCount = records.filter(
    (record) => record.status === "needs_optimization",
  ).length;
  score -= Math.min(25, needsOptCount * 5);
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function scoreToStatus(score: number): ComponentPerfStatus {
  if (score >= 85) return "optimal";
  if (score >= 60) return "watch";
  return "needs_optimization";
}

export function computeHealth(
  vitals: PerfVitalsSnapshot,
  records: readonly ComponentPerfRecord[],
): DevToolsHealth {
  const score = computeOverallHealthScore(vitals, records);
  const status = scoreToStatus(score);
  const recommendations: string[] = [];
  const seen = new Set<string>();
  const push = (tip: string) => {
    if (!seen.has(tip)) {
      seen.add(tip);
      recommendations.push(tip);
    }
  };

  for (const tip of buildVitalsRecommendations(vitals)) push(tip);
  const sorted = [...records].sort((a, b) => {
    if (a.status === b.status) return b.maxTimeMs - a.maxTimeMs;
    if (a.status === "needs_optimization") return -1;
    if (b.status === "needs_optimization") return 1;
    if (a.status === "watch") return -1;
    return 1;
  });
  for (const record of sorted) {
    if (record.status === "optimal") continue;
    for (const tip of record.recommendations) {
      if (tip.toLowerCase().includes("healthy")) continue;
      push(`${record.componentName}: ${tip}`);
      if (recommendations.length >= 8) break;
    }
    if (recommendations.length >= 8) break;
  }
  if (recommendations.length === 0) {
    recommendations.push("Everything looks healthy. Keep shipping!");
  }
  return { score, status, recommendations };
}

export class ComponentAdvisorStore {
  private map = new Map<string, ComponentPerfRecord>();
  private listeners = new Set<() => void>();
  private snapshotCache: ComponentPerfRecord[] = [];
  private dirty = false;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private paused = false;
  private thresholds: DevToolsThresholds;

  constructor(thresholds: Partial<DevToolsThresholds> = {}) {
    this.thresholds = { ...DEFAULT_THRESHOLDS, ...thresholds };
  }

  setThresholds(thresholds: Partial<DevToolsThresholds>): void {
    this.thresholds = { ...this.thresholds, ...thresholds };
  }

  recordRender(event: ComponentRenderEvent): void {
    if (this.paused) return;
    if (shouldIgnoreComponent(event.componentName)) return;

    const now = event.timestamp ?? Date.now();
    const safeTime =
      Number.isFinite(event.timeMs) && event.timeMs >= 0 ? event.timeMs : 0;
    const previous = this.map.get(event.componentName);

    const recentRenderTimestamps = [
      ...(previous?.recentRenderTimestamps ?? []).filter(
        (timestamp) => now - timestamp <= this.thresholds.burstWindowMs,
      ),
      now,
    ];
    const renderCount = (previous?.renderCount ?? 0) + 1;
    const unnecessaryCount =
      (previous?.unnecessaryCount ?? 0) + (event.unnecessary ? 1 : 0);
    const totalTimeMs = Number(
      ((previous?.totalTimeMs ?? 0) + safeTime).toFixed(2),
    );
    const avgTimeMs = Number((totalTimeMs / renderCount).toFixed(2));
    const maxTimeMs = Number(
      Math.max(previous?.maxTimeMs ?? 0, safeTime).toFixed(2),
    );
    const lastChangeReasons =
      event.changeReasons.length > 0
        ? event.changeReasons.slice(0, 6)
        : (previous?.lastChangeReasons ?? []);

    const status = classifyComponentPerf(
      {
        renderCount,
        unnecessaryCount,
        avgTimeMs,
        maxTimeMs,
        recentBurstCount: recentRenderTimestamps.length,
      },
      this.thresholds,
    );
    const recommendations = buildComponentRecommendations(
      {
        renderCount,
        unnecessaryCount,
        avgTimeMs,
        maxTimeMs,
        recentBurstCount: recentRenderTimestamps.length,
        lastChangeReasons,
      },
      this.thresholds,
    );

    this.map.set(event.componentName, {
      componentName: event.componentName,
      renderCount,
      unnecessaryCount,
      totalTimeMs,
      avgTimeMs,
      maxTimeMs,
      lastTimeMs: Number(safeTime.toFixed(2)),
      lastPhase: event.phase,
      lastChangeReasons,
      recentRenderTimestamps,
      lastRenderedAt: now,
      status,
      recommendations,
    });

    if (this.map.size > this.thresholds.maxTrackedComponents) {
      let oldestKey: string | null = null;
      let oldestTimestamp = Number.POSITIVE_INFINITY;
      for (const [key, item] of this.map.entries()) {
        if (
          item.status === "optimal" &&
          item.lastRenderedAt < oldestTimestamp
        ) {
          oldestTimestamp = item.lastRenderedAt;
          oldestKey = key;
        }
      }
      if (oldestKey) this.map.delete(oldestKey);
    }

    this.scheduleFlush();
  }

  getSnapshot = (): ComponentPerfRecord[] => this.snapshotCache;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  reset(): void {
    if (this.flushTimer !== null) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.map.clear();
    this.snapshotCache = [];
    this.dirty = false;
    this.emit();
  }

  private scheduleFlush(): void {
    this.dirty = true;
    if (this.flushTimer !== null) return;
    if (typeof window === "undefined") {
      this.flushNow();
      return;
    }
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      if (this.dirty) this.flushNow();
    }, this.thresholds.flushIntervalMs);
  }

  private flushNow(): void {
    this.snapshotCache = Array.from(this.map.values());
    this.dirty = false;
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
