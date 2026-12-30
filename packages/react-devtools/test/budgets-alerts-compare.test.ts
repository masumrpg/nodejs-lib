import { describe, expect, it } from "bun:test";
import { AlertStore, evaluateVitalsBudgets } from "../src/core/budgets";
import {
  computeSessionDelta,
  createBaselineSnapshot,
} from "../src/core/session-compare";
import { DEFAULT_BUDGETS } from "../src/types";

describe("Budgets, Alerts & Session Compare", () => {
  it("deduplicates alerts within cooldown window and supports acknowledge/clear", () => {
    const store = new AlertStore({ cooldownMs: 10_000, limit: 5 });
    const a1 = store.record({
      metric: "fps",
      severity: "warning",
      message: "FPS low",
      value: 30,
      threshold: 45,
      route: "/",
      timestamp: 1000,
    });
    const a2 = store.record({
      metric: "fps",
      severity: "danger",
      message: "FPS still low",
      value: 20,
      threshold: 45,
      route: "/",
      timestamp: 5000,
    });
    const a3 = store.record({
      metric: "fps",
      severity: "warning",
      message: "FPS low again",
      value: 32,
      threshold: 45,
      route: "/",
      timestamp: 15_000,
    });
    expect(a1).not.toBeNull();
    expect(a2).toBeNull();
    expect(a3).not.toBeNull();
    expect(store.getSnapshot().length).toBe(2);

    store.acknowledgeAll();
    expect(store.getSnapshot().every((item) => item.acknowledged)).toBe(true);
    store.clear();
    expect(store.getSnapshot().length).toBe(0);
  });

  it("evaluates vitals budgets and computes baseline deltas accurately", () => {
    const breaches = evaluateVitalsBudgets(
      {
        fps: 25,
        inpMs: 320,
        clsScore: 0.2,
        maxLongTaskMs: 180,
        domNodeCount: 3500,
      },
      DEFAULT_BUDGETS,
    );
    expect(breaches.map((b) => b.metric)).toEqual([
      "fps",
      "inp",
      "cls",
      "longtask",
      "dom",
    ]);

    const vitalsBefore = {
      fps: 35,
      avgFrameMs: 28,
      worstFrameMs: 55,
      jankFrames: 12,
      severeDrops: 4,
      fpsHistory: [35],
      longTaskCount: 3,
      maxLongTaskMs: 140,
      lcpMs: 1200,
      clsScore: 0.05,
      inpMs: 180,
      heapUsedMb: 40,
      heapLimitMb: 200,
      domNodeCount: 500,
    };
    const baseline = createBaselineSnapshot({
      label: "Before",
      vitals: vitalsBefore,
      health: { score: 62, status: "watch", recommendations: [] },
      components: [],
      network: [],
      logs: [],
    });
    const delta = computeSessionDelta(baseline, {
      vitals: { ...vitalsBefore, fps: 60, avgFrameMs: 16.5, jankFrames: 1 },
      health: { score: 96, status: "optimal", recommendations: [] },
      components: [],
      network: [],
      logs: [],
    });
    const fpsMetric = delta.metrics.find((m) => m.key === "fps");
    const jankMetric = delta.metrics.find((m) => m.key === "jankFrames");
    expect(fpsMetric?.direction).toBe("improved");
    expect(jankMetric?.direction).toBe("improved");
  });
});
