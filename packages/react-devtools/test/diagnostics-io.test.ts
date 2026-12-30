import { describe, expect, it } from "bun:test";
import {
  exportDiagnosticsJson,
  parseDiagnosticsJson,
} from "../src/core/diagnostics-io";
import { getStrings } from "../src/core/i18n";
import { DEFAULT_BUDGETS, type DevToolsDiagnosticsBundle } from "../src/types";
import { buildAiReport } from "../src/utils/report";

const SAMPLE_BUNDLE: DevToolsDiagnosticsBundle = {
  schemaVersion: 1,
  exportedAt: "2026-12-30T10:00:00.000Z",
  environment: {
    reactVersion: "19.0.0",
    userAgent: "Chrome/130.0",
    browser: "Chrome 130.0",
    platform: "Linux",
    viewportWidth: 1440,
    viewportHeight: 900,
    dpr: 2,
    online: true,
    route: "/checkout",
    routerHint: "Browser History",
    domNodeCount: 420,
    heapUsedMb: 28,
    heapLimitMb: 512,
    timestamp: 1000,
  },
  vitals: {
    fps: 58,
    avgFrameMs: 17.2,
    worstFrameMs: 32,
    jankFrames: 2,
    severeDrops: 0,
    fpsHistory: [58, 60],
    longTaskCount: 1,
    maxLongTaskMs: 80,
    lcpMs: 900,
    clsScore: 0.02,
    inpMs: 65,
    heapUsedMb: 28,
    heapLimitMb: 512,
    domNodeCount: 420,
  },
  health: { score: 88, status: "optimal", recommendations: [] },
  components: [],
  componentTimeline: [],
  network: [
    {
      id: 1,
      method: "GET",
      url: "https://example.com/api/me",
      status: 500,
      ok: false,
      durationMs: 950,
      sizeBytes: 120,
      contentType: "application/json",
      initiator: "fetch",
      headers: { Authorization: "Bearer raw-secret" },
      error: "Server error",
      timestamp: 1000,
      slow: true,
      route: "/checkout",
    },
  ],
  resources: [],
  timeline: [],
  logs: [],
  alerts: [],
  a11yIssues: [],
  routeState: {
    route: "/checkout",
    routerHint: "Browser History",
    stores: [],
    lastNavigationAt: 1000,
  },
  budgets: { ...DEFAULT_BUDGETS },
  baseline: null,
};

describe("diagnostics IO & AI report", () => {
  it("exports redacted JSON and validates schema on import", () => {
    const exported = exportDiagnosticsJson(SAMPLE_BUNDLE);
    expect(exported).not.toContain("raw-secret");
    expect(exported).toContain("[REDACTED]");

    const parsed = parseDiagnosticsJson(exported);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.bundle.environment.route).toBe("/checkout");
    }

    expect(parseDiagnosticsJson("{invalid").ok).toBe(false);
    expect(parseDiagnosticsJson(JSON.stringify({ schemaVersion: 99 })).ok).toBe(
      false,
    );
  });

  it("builds concise AI report with redacted headers", () => {
    const report = buildAiReport({
      vitals: SAMPLE_BUNDLE.vitals,
      components: SAMPLE_BUNDLE.components,
      logs: SAMPLE_BUNDLE.logs,
      health: SAMPLE_BUNDLE.health,
      strings: getStrings("en"),
      environment: SAMPLE_BUNDLE.environment,
      network: SAMPLE_BUNDLE.network,
    });
    expect(report).toContain("React DevTools Diagnostics Report");
    expect(report).toContain("/checkout");
    expect(report).toContain("GET 500");
    expect(report).not.toContain("raw-secret");
  });
});
