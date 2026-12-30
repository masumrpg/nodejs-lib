import type {
  ComponentPerfRecord,
  ConsoleEntry,
  DeltaDirection,
  DevToolsHealth,
  MetricDelta,
  NetworkEntry,
  PerfVitalsSnapshot,
  SessionBaseline,
  SessionDelta,
} from "../types";

export function createBaselineSnapshot(input: {
  label?: string;
  vitals: PerfVitalsSnapshot;
  health: DevToolsHealth;
  components: readonly ComponentPerfRecord[];
  network: readonly NetworkEntry[];
  logs: readonly ConsoleEntry[];
}): SessionBaseline {
  const totalRenders = input.components.reduce(
    (sum, item) => sum + item.renderCount,
    0,
  );
  const totalWasted = input.components.reduce(
    (sum, item) => sum + item.unnecessaryCount,
    0,
  );
  const errorCount = input.logs.filter((l) => l.level === "error").length;

  return {
    label: input.label?.trim() || "Baseline",
    createdAt: Date.now(),
    score: input.health.score,
    fps: input.vitals.fps,
    avgFrameMs: input.vitals.avgFrameMs,
    jankFrames: input.vitals.jankFrames,
    longTaskCount: input.vitals.longTaskCount,
    totalRenders,
    totalWasted,
    networkCount: input.network.length,
    errorCount,
  };
}

function makeDelta(
  key: string,
  before: number,
  after: number,
  higherIsBetter: boolean,
): MetricDelta {
  const delta = Number((after - before).toFixed(2));
  let direction: DeltaDirection = "unchanged";
  if (Math.abs(delta) >= 0.01) {
    if (higherIsBetter) {
      direction = delta > 0 ? "improved" : "regressed";
    } else {
      direction = delta < 0 ? "improved" : "regressed";
    }
  }
  return { key, before, after, delta, direction };
}

export function computeSessionDelta(
  baseline: SessionBaseline,
  current: {
    vitals: PerfVitalsSnapshot;
    health: DevToolsHealth;
    components: readonly ComponentPerfRecord[];
    network: readonly NetworkEntry[];
    logs: readonly ConsoleEntry[];
  },
): SessionDelta {
  const totalRenders = current.components.reduce(
    (sum, item) => sum + item.renderCount,
    0,
  );
  const totalWasted = current.components.reduce(
    (sum, item) => sum + item.unnecessaryCount,
    0,
  );
  const errorCount = current.logs.filter((l) => l.level === "error").length;

  return {
    baselineLabel: baseline.label,
    baselineCreatedAt: baseline.createdAt,
    metrics: [
      makeDelta("score", baseline.score, current.health.score, true),
      makeDelta("fps", baseline.fps, current.vitals.fps, true),
      makeDelta("avgFrameMs", baseline.avgFrameMs, current.vitals.avgFrameMs, false),
      makeDelta("jankFrames", baseline.jankFrames, current.vitals.jankFrames, false),
      makeDelta(
        "longTaskCount",
        baseline.longTaskCount,
        current.vitals.longTaskCount,
        false,
      ),
      makeDelta("totalRenders", baseline.totalRenders, totalRenders, false),
      makeDelta("totalWasted", baseline.totalWasted, totalWasted, false),
      makeDelta("networkCount", baseline.networkCount, current.network.length, false),
      makeDelta("errorCount", baseline.errorCount, errorCount, false),
    ],
  };
}
