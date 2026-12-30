import type {
  DevToolsAdapter,
  RouteStateSnapshot,
  StoreSnapshot,
} from "../types";
import { serializeArg } from "../utils/serialize";

interface HistoryGlobals {
  __NEXT_DATA__?: { page?: string };
  __remixContext?: { state?: { loaderData?: unknown } };
  __reactRouterVersion?: string;
}

const activeCollectors = new Set<RouteStateCollector>();
let originalPushState: typeof history.pushState | null = null;
let originalReplaceState: typeof history.replaceState | null = null;

function readWindowRoute(): string {
  if (typeof window === "undefined" || !window.location) return "/";
  const { pathname = "", search = "", hash = "" } = window.location;
  return `${pathname}${search}${hash}` || "/";
}

export function detectRouterHint(
  customRouterName?: string,
  win?: unknown,
): string {
  if (customRouterName) return customRouterName;
  const target = (win ??
    (typeof window !== "undefined" ? window : undefined)) as
    | HistoryGlobals
    | undefined;
  if (!target) return "unknown";
  if (target.__NEXT_DATA__?.page) return `Next.js (${target.__NEXT_DATA__.page})`;
  if (target.__remixContext) return "Remix";
  if (target.__reactRouterVersion) {
    return `React Router v${target.__reactRouterVersion}`;
  }
  return "Browser History";
}

function installHistoryPatch(): void {
  if (typeof window === "undefined" || typeof history === "undefined") return;
  if (originalPushState) return;
  originalPushState = history.pushState;
  originalReplaceState = history.replaceState;

  const basePush = originalPushState;
  const baseReplace = originalReplaceState;

  history.pushState = function pushStatePatched(
    this: History,
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ) {
    const result = basePush.call(this, data, unused, url);
    for (const collector of activeCollectors) collector.checkRoute();
    return result;
  };

  history.replaceState = function replaceStatePatched(
    this: History,
    data: unknown,
    unused: string,
    url?: string | URL | null,
  ) {
    const result = baseReplace.call(this, data, unused, url);
    for (const collector of activeCollectors) collector.checkRoute();
    return result;
  };
}

function uninstallHistoryPatch(): void {
  if (typeof history === "undefined") return;
  if (originalPushState) {
    history.pushState = originalPushState;
    originalPushState = null;
  }
  if (originalReplaceState) {
    history.replaceState = originalReplaceState;
    originalReplaceState = null;
  }
}

export interface RouteStateCollectorOptions {
  adapters?: readonly DevToolsAdapter[];
  routeProvider?: () => string;
  onNavigate?: (nextRoute: string, prevRoute: string) => void;
}

export class RouteStateCollector {
  private snapshot: RouteStateSnapshot = {
    route: "/",
    routerHint: "Browser History",
    stores: [],
    lastNavigationAt: 0,
  };
  private listeners = new Set<() => void>();
  private adapters: readonly DevToolsAdapter[];
  private routeProvider?: () => string;
  private onNavigate?: (nextRoute: string, prevRoute: string) => void;
  private unsubs: Array<() => void> = [];
  private started = false;
  private paused = false;

  constructor(options: RouteStateCollectorOptions = {}) {
    this.adapters = options.adapters ?? [];
    this.routeProvider = options.routeProvider;
    this.onNavigate = options.onNavigate;
    this.snapshot = this.computeSnapshot(false);
  }

  getSnapshot = (): RouteStateSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  configure(options: RouteStateCollectorOptions): void {
    this.adapters = options.adapters ?? [];
    this.routeProvider = options.routeProvider;
    this.onNavigate = options.onNavigate;
    if (this.started) {
      this.teardownAdapterSubs();
      this.setupAdapterSubs();
    }
    this.checkRoute(true);
  }

  start(): void {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    activeCollectors.add(this);
    installHistoryPatch();
    window.addEventListener("popstate", this.handleRouteEvent);
    window.addEventListener("hashchange", this.handleRouteEvent);
    this.setupAdapterSubs();
    this.snapshot = this.computeSnapshot(false);
    this.emit();
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    activeCollectors.delete(this);
    if (activeCollectors.size === 0) uninstallHistoryPatch();
    if (typeof window !== "undefined") {
      window.removeEventListener("popstate", this.handleRouteEvent);
      window.removeEventListener("hashchange", this.handleRouteEvent);
    }
    this.teardownAdapterSubs();
  }

  reset(): void {
    this.snapshot = this.computeSnapshot(false);
    this.emit();
  }

  refreshStores(): void {
    if (this.paused) return;
    const next = this.computeSnapshot(false);
    this.snapshot = next;
    this.emit();
  }

  checkRoute = (forceEmit = false): void => {
    if (this.paused && !forceEmit) return;
    const prevRoute = this.snapshot.route;
    const next = this.computeSnapshot(false);
    if (next.route !== prevRoute) {
      next.lastNavigationAt = Date.now();
      this.snapshot = next;
      this.onNavigate?.(next.route, prevRoute);
      this.emit();
    } else if (forceEmit) {
      this.snapshot = next;
      this.emit();
    }
  };

  private handleRouteEvent = (): void => {
    this.checkRoute();
  };

  private setupAdapterSubs(): void {
    for (const adapter of this.adapters) {
      if (!adapter.subscribe) continue;
      try {
        const unsub = adapter.subscribe(() => {
          if (adapter.kind === "router") {
            this.checkRoute();
          } else {
            this.refreshStores();
          }
        });
        this.unsubs.push(unsub);
      } catch {
        // Ignore failing third-party subscriber.
      }
    }
  }

  private teardownAdapterSubs(): void {
    for (const unsub of this.unsubs) {
      try {
        unsub();
      } catch {
        // Ignore cleanup errors.
      }
    }
    this.unsubs = [];
  }

  private computeSnapshot(updateTime: boolean): RouteStateSnapshot {
    const routerAdapter = this.adapters.find((a) => a.kind === "router");
    let route = readWindowRoute();
    if (this.routeProvider) {
      try {
        const provided = this.routeProvider();
        if (provided) route = provided;
      } catch {
        // Fallback to window location.
      }
    } else if (routerAdapter) {
      try {
        const val = routerAdapter.getValue();
        if (typeof val === "string" && val) route = val;
      } catch {
        // Fallback to window location.
      }
    }

    const stores: StoreSnapshot[] = [];
    for (const adapter of this.adapters) {
      if (adapter.kind !== "store") continue;
      try {
        const serialized = serializeArg(adapter.getValue());
        stores.push({
          name: adapter.name,
          preview: serialized.preview,
          detail: serialized.detail,
          updatedAt: Date.now(),
        });
      } catch (err) {
        stores.push({
          name: adapter.name,
          preview: "[error]",
          detail: err instanceof Error ? err.message : String(err),
          updatedAt: Date.now(),
        });
      }
    }

    return {
      route,
      routerHint: detectRouterHint(routerAdapter?.name),
      stores,
      lastNavigationAt: updateTime ? Date.now() : this.snapshot.lastNavigationAt,
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
