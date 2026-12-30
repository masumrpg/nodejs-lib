import { describe, expect, it } from "bun:test";
import {
  ComponentAdvisorStore,
  buildComponentRecommendations,
  buildVitalsRecommendations,
  classifyComponentPerf,
  computeHealth,
  computeOverallHealthScore,
  shouldIgnoreComponent,
  scoreToStatus,
} from "../src/advisor/advisor";
import {
  DEFAULT_THRESHOLDS,
  type ComponentPerfRecord,
  type PerfVitalsSnapshot,
} from "../src/types";

const HEALTHY_VITALS: PerfVitalsSnapshot = {
  fps: 60,
  avgFrameMs: 16.6,
  worstFrameMs: 16.6,
  jankFrames: 0,
  severeDrops: 0,
  fpsHistory: [60],
  longTaskCount: 0,
  maxLongTaskMs: 0,
  lcpMs: null,
  clsScore: null,
  inpMs: null,
  heapUsedMb: null,
  heapLimitMb: null,
  domNodeCount: 20,
};

function record(
  overrides: Partial<ComponentPerfRecord> = {},
): ComponentPerfRecord {
  return {
    componentName: "Demo",
    renderCount: 1,
    unnecessaryCount: 0,
    totalTimeMs: 1,
    avgTimeMs: 1,
    maxTimeMs: 1,
    lastTimeMs: 1,
    lastPhase: "mount",
    lastChangeReasons: [],
    recentRenderTimestamps: [1],
    lastRenderedAt: 1,
    status: "optimal",
    recommendations: [],
    ...overrides,
  };
}

describe("advisor", () => {
  it("ignores internal component names", () => {
    expect(shouldIgnoreComponent("DevTools")).toBe(true);
    expect(shouldIgnoreComponent("ReactScanOverlay")).toBe(true);
    expect(shouldIgnoreComponent("")).toBe(true);
    expect(shouldIgnoreComponent("ProductCard")).toBe(false);
  });

  it("classifies components by thresholds", () => {
    const base = {
      renderCount: 5,
      unnecessaryCount: 0,
      avgTimeMs: 2,
      maxTimeMs: 4,
      recentBurstCount: 5,
    };
    expect(classifyComponentPerf(base)).toBe("optimal");
    expect(
      classifyComponentPerf({
        ...base,
        maxTimeMs: DEFAULT_THRESHOLDS.slowRenderMs,
      }),
    ).toBe("needs_optimization");
    expect(classifyComponentPerf({ ...base, unnecessaryCount: 2 })).toBe(
      "watch",
    );
    expect(classifyComponentPerf({ ...base, unnecessaryCount: 5 })).toBe(
      "needs_optimization",
    );
  });

  it("builds targeted component recommendations", () => {
    const tips = buildComponentRecommendations({
      renderCount: 6,
      unnecessaryCount: 5,
      avgTimeMs: 12,
      maxTimeMs: 20,
      recentBurstCount: 16,
      lastChangeReasons: ["func:onClick(func)", "context:Theme(object)"],
    });
    expect(tips.some((tip) => tip.includes("60fps"))).toBe(true);
    expect(tips.some((tip) => tip.includes("unnecessary"))).toBe(true);
    expect(tips.some((tip) => tip.includes("useCallback"))).toBe(true);
    expect(tips.some((tip) => tip.includes("Context"))).toBe(true);
    expect(tips.some((tip) => tip.includes("debouncing"))).toBe(true);
    expect(
      buildComponentRecommendations({
        renderCount: 1,
        unnecessaryCount: 0,
        avgTimeMs: 1,
        maxTimeMs: 2,
        recentBurstCount: 1,
        lastChangeReasons: [],
      }),
    ).toEqual([
      "Render performance is healthy — no obvious bottleneck detected.",
    ]);
  });

  it("builds vitals recommendations and health scores", () => {
    expect(buildVitalsRecommendations(HEALTHY_VITALS)).toEqual([]);
    const bad = {
      ...HEALTHY_VITALS,
      fps: 24,
      longTaskCount: 6,
      maxLongTaskMs: 300,
      clsScore: 0.3,
      inpMs: 400,
      lcpMs: 4500,
    };
    const tips = buildVitalsRecommendations(bad);
    expect(tips).toHaveLength(5);
    expect(
      tips.some((tip) => tip.includes("LCP") || tip.includes("Largest")),
    ).toBe(true);
    expect(
      tips.filter((tip) => tip.includes("Largest Contentful Paint")),
    ).toHaveLength(1);

    expect(computeOverallHealthScore(HEALTHY_VITALS, [])).toBe(100);
    expect(
      computeOverallHealthScore(bad, [
        record({ status: "needs_optimization" }),
      ]),
    ).toBeLessThan(40);
    expect(scoreToStatus(100)).toBe("optimal");
    expect(scoreToStatus(70)).toBe("watch");
    expect(scoreToStatus(20)).toBe("needs_optimization");
    expect(computeHealth(HEALTHY_VITALS, []).recommendations[0]).toContain(
      "healthy",
    );
  });

  it("tracks render events and flushes snapshots", () => {
    const store = new ComponentAdvisorStore();
    let updates = 0;
    const unsubscribe = store.subscribe(() => {
      updates += 1;
    });
    store.recordRender({
      componentName: "Card",
      timeMs: 4,
      unnecessary: false,
      phase: "mount",
      changeReasons: [],
      timestamp: 1000,
    });
    store.recordRender({
      componentName: "Card",
      timeMs: 6,
      unnecessary: true,
      phase: "update",
      changeReasons: ["prop:title(string)"],
      timestamp: 1100,
    });
    store.recordRender({
      componentName: "DevTools",
      timeMs: 20,
      unnecessary: false,
      phase: "update",
      changeReasons: [],
      timestamp: 1100,
    });

    const snapshot = store.getSnapshot();
    expect(updates).toBeGreaterThan(0);
    expect(snapshot).toHaveLength(1);
    expect(snapshot[0]).toMatchObject({
      componentName: "Card",
      renderCount: 2,
      unnecessaryCount: 1,
      lastPhase: "update",
      lastChangeReasons: ["prop:title(string)"],
      maxTimeMs: 6,
    });

    store.setPaused(true);
    store.recordRender({
      componentName: "IgnoredWhilePaused",
      timeMs: 1,
      unnecessary: false,
      phase: "update",
      changeReasons: [],
    });
    expect(store.getSnapshot()).toHaveLength(1);

    store.setPaused(false);
    store.reset();
    expect(store.getSnapshot()).toHaveLength(0);
    unsubscribe();
  });
});
