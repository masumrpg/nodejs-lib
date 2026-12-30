import type { Change, Options } from "react-scan";
import type { ComponentRenderEvent } from "../types";
import type { ComponentAdvisorStore } from "../advisor/advisor";
import {
  isDevToolsComponentName,
  isDevToolsInternalDomNode,
} from "../utils/self-filter";
import { setScanIgnorer } from "../utils/scan-ignore";

interface ReactScanModule {
  scan: (options?: Options) => void;
  setOptions: (options: Partial<Options>) => unknown;
  ignoreScan?: (node: unknown) => void;
}

interface FiberLike {
  type?: unknown;
  return?: FiberLike | null;
  stateNode?: unknown;
}

export interface RenderBridgeOptions {
  advisor: ComponentAdvisorStore;
  outlinesEnabled: boolean;
  paused: boolean;
  trackUnnecessaryRenders?: boolean;
  onRenderEvent?: (event: ComponentRenderEvent) => void;
}

export interface RenderBridgeController {
  start: () => void;
  setOutlinesEnabled: (enabled: boolean) => void;
  setPaused: (paused: boolean) => void;
  setTrackUnnecessaryRenders: (enabled: boolean) => void;
  isReady: () => boolean;
  dispose: () => void;
}

function getFiberComponentName(fiber: FiberLike): string | null {
  const type = fiber.type;
  if (!type) return null;
  if (typeof type === "function") {
    const fn = type as { displayName?: string; name?: string };
    return fn.displayName ?? fn.name ?? null;
  }
  if (typeof type === "object") {
    const obj = type as {
      displayName?: string;
      type?: { displayName?: string; name?: string };
      render?: { displayName?: string; name?: string };
    };
    return (
      obj.displayName ??
      obj.type?.displayName ??
      obj.type?.name ??
      obj.render?.displayName ??
      obj.render?.name ??
      null
    );
  }
  return null;
}

function isInsideDevToolsSubtree(fiber: unknown): boolean {
  let current = fiber as FiberLike | null | undefined;
  let hops = 0;
  while (current && hops < 80) {
    if (
      typeof Element !== "undefined" &&
      current.stateNode instanceof Element &&
      isDevToolsInternalDomNode(current.stateNode)
    ) {
      return true;
    }
    const name = getFiberComponentName(current);
    if (name && isDevToolsComponentName(name)) {
      return true;
    }
    current = current.return;
    hops += 1;
  }
  return false;
}

function describeChange(change: Change): string {
  const kind =
    change.type === 1
      ? "prop"
      : change.type === 4
        ? "context"
        : change.type === 2 || change.type === 3
          ? "state"
          : "change";
  const valueType =
    typeof change.value === "function"
      ? "func"
      : Array.isArray(change.value)
        ? "array"
        : change.value !== null && typeof change.value === "object"
          ? "object"
          : typeof change.value;
  return `${kind}:${change.name}(${valueType})`;
}

function applyOutlineCanvasVisibility(visible: boolean): void {
  if (typeof document === "undefined" || !document.querySelectorAll) return;
  try {
    document
      .querySelectorAll<HTMLElement>('[data-react-scan="true"]')
      .forEach((host) => {
        host.style.opacity = visible ? "1" : "0";
      });
  } catch {
    // Ignore DOM access failures.
  }
}

export function createRenderBridge(
  options: RenderBridgeOptions,
): RenderBridgeController {
  const { advisor } = options;
  let module: ReactScanModule | null = null;
  let disposed = false;
  let started = false;
  let outlinesEnabled = options.outlinesEnabled;
  let paused = options.paused;
  let trackUnnecessaryRenders = options.trackUnnecessaryRenders ?? true;

  const syncOptions = (): void => {
    if (!module || disposed || !started) return;
    try {
      module.setOptions({
        enabled: !paused,
        showToolbar: false,
        animationSpeed: outlinesEnabled ? "fast" : "off",
        showFPS: false,
        showNotificationCount: false,
        log: false,
      });
      applyOutlineCanvasVisibility(outlinesEnabled && !paused);
    } catch {
      // react-scan failed to update; features stay disabled but HUD keeps working.
    }
  };

  const handleRender: NonNullable<Options["onRender"]> = (fiber, renders) => {
    if (disposed || paused) return;
    if (isInsideDevToolsSubtree(fiber)) return;
    const now = Date.now();
    for (const render of renders) {
      const name = render.componentName;
      if (!name) continue;
      const phase = render.phase === 1 ? "mount" : "update";
      const changes = render.changes ?? [];
      const changeReasons = changes.map(describeChange);
      // react-scan 0.5.7 always reports `unnecessary` as null (the runtime
      // option is not wired), so infer wasted updates from commit metadata.
      const unnecessary =
        render.unnecessary ??
        (trackUnnecessaryRenders &&
          phase === "update" &&
          render.didCommit &&
          changes.length === 0);
      const event: ComponentRenderEvent = {
        componentName: name,
        timeMs: render.time ?? 0,
        unnecessary: Boolean(unnecessary),
        phase,
        changeReasons,
        timestamp: now,
      };
      advisor.recordRender(event);
      options.onRenderEvent?.(event);
    }
  };

  return {
    start: () => {
      if (started || disposed || typeof window === "undefined") return;
      started = true;
      void import("react-scan")
        .then((loaded) => {
          if (disposed || !started) return;
          module = loaded as unknown as ReactScanModule;
          if (typeof module.ignoreScan === "function") {
            setScanIgnorer(module.ignoreScan);
          }
          // Suppress react-scan's console branding so it never pollutes the
          // host app console or the Console tab.
          (window as Window & { hideIntro?: boolean }).hideIntro = true;
          module.scan({
            enabled: !paused,
            showToolbar: false,
            animationSpeed: outlinesEnabled ? "fast" : "off",
            showFPS: false,
            showNotificationCount: false,
            log: false,
            safeArea: { top: 16, right: 16, bottom: 76, left: 16 },
            onRender: handleRender,
          });
          window.setTimeout(() => {
            if (!disposed)
              applyOutlineCanvasVisibility(outlinesEnabled && !paused);
          }, 120);
        })
        .catch(() => {
          // react-scan could not attach (iframe/CSP restrictions): degrade gracefully.
        });
    },
    setOutlinesEnabled: (enabled: boolean) => {
      outlinesEnabled = enabled;
      syncOptions();
    },
    setPaused: (nextPaused: boolean) => {
      paused = nextPaused;
      syncOptions();
    },
    setTrackUnnecessaryRenders: (enabled: boolean) => {
      trackUnnecessaryRenders = enabled;
      syncOptions();
    },
    isReady: () => module !== null,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      started = false;
      if (module) {
        try {
          module.setOptions({
            enabled: false,
            animationSpeed: "off",
            showToolbar: false,
          });
        } catch {
          // ignore
        }
      }
      module = null;
      applyOutlineCanvasVisibility(false);
    },
  };
}
