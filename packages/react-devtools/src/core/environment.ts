import { version as reactVersion } from "react";
import type {
  EnvironmentSnapshot,
  PerfVitalsSnapshot,
  RouteStateSnapshot,
} from "../types";

export function detectBrowserLabel(userAgent: string): string {
  if (!userAgent) return "Unknown";
  if (userAgent.includes("Edg/")) {
    const m = userAgent.match(/Edg\/([\d.]+)/);
    return `Edge ${m?.[1] ?? ""}`.trim();
  }
  if (userAgent.includes("Firefox/")) {
    const m = userAgent.match(/Firefox\/([\d.]+)/);
    return `Firefox ${m?.[1] ?? ""}`.trim();
  }
  if (userAgent.includes("Chrome/")) {
    const m = userAgent.match(/Chrome\/([\d.]+)/);
    return `Chrome ${m?.[1] ?? ""}`.trim();
  }
  if (userAgent.includes("Safari/")) {
    const m = userAgent.match(/Version\/([\d.]+)/);
    return `Safari ${m?.[1] ?? ""}`.trim();
  }
  return userAgent.slice(0, 32);
}

export function buildEnvironmentSnapshot(
  vitals: PerfVitalsSnapshot,
  routeState: RouteStateSnapshot,
): EnvironmentSnapshot {
  const hasWindow = typeof window !== "undefined";
  const hasNavigator = typeof navigator !== "undefined";
  const userAgent = hasNavigator ? navigator.userAgent : "";
  const platform = hasNavigator ? navigator.platform || "unknown" : "ssr";
  return {
    reactVersion,
    userAgent,
    browser: detectBrowserLabel(userAgent),
    platform,
    viewportWidth: hasWindow ? window.innerWidth : 0,
    viewportHeight: hasWindow ? window.innerHeight : 0,
    dpr: hasWindow ? Number((window.devicePixelRatio || 1).toFixed(2)) : 1,
    online: hasNavigator ? navigator.onLine : true,
    route: routeState.route,
    routerHint: routeState.routerHint,
    domNodeCount: vitals.domNodeCount,
    heapUsedMb: vitals.heapUsedMb,
    heapLimitMb: vitals.heapLimitMb,
    timestamp: Date.now(),
  };
}
