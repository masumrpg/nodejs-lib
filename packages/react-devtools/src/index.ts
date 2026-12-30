import { createElement, useEffect, useState, type ComponentType } from "react";
import type { DevToolsProps } from "./types";
import { markScanIgnored } from "./utils/scan-ignore";

export { createRouterAdapter, createStoreAdapter } from "./core/adapters";
export { DEFAULT_BUDGETS, DEFAULT_THRESHOLDS } from "./types";
export type * from "./types";

function isDevEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (
      typeof process !== "undefined" &&
      process.env &&
      process.env.NODE_ENV === "production"
    ) {
      return false;
    }
  } catch {
    // Ignore environments where process is not accessible.
  }
  return true;
}

let cachedImpl: ComponentType<DevToolsProps> | null = null;

/**
 * Development-only in-app React DevTools HUD.
 * In production builds this resolves to a no-op stub (conditional exports)
 * and never imports the dev bundle.
 */
export function DevTools(props: DevToolsProps) {
  markScanIgnored(props);
  const enabled = props.enabled ?? true;
  const [Impl, setImpl] = useState<ComponentType<DevToolsProps> | null>(
    () => cachedImpl,
  );

  useEffect(() => {
    if (!enabled || Impl || !isDevEnvironment()) return;
    let cancelled = false;
    void import("./dev")
      .then((module) => {
        cachedImpl = module.DevTools;
        if (!cancelled) setImpl(() => module.DevTools);
      })
      .catch(() => {
        // Never break host app if devtools chunk fails to load.
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, Impl]);

  if (!enabled || !Impl) return null;
  return createElement(Impl, props);
}
