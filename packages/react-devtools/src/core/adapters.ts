import type { DevToolsAdapter } from "../types";

export interface StoreAdapterConfig {
  name: string;
  getState: () => unknown;
  subscribe?: (listener: () => void) => () => void;
}

export interface RouterAdapterConfig {
  name: string;
  getRoute: () => string;
  subscribe?: (listener: () => void) => () => void;
}

/**
 * Zero-dependency adapter factory for Zustand, Redux, Jotai, or custom state stores.
 */
export function createStoreAdapter(config: StoreAdapterConfig): DevToolsAdapter {
  return {
    kind: "store",
    name: config.name,
    getValue: config.getState,
    subscribe: config.subscribe,
  };
}

/**
 * Zero-dependency adapter factory for React Router, Next.js, TanStack Router, or custom routers.
 */
export function createRouterAdapter(
  config: RouterAdapterConfig,
): DevToolsAdapter {
  return {
    kind: "router",
    name: config.name,
    getValue: config.getRoute,
    subscribe: config.subscribe,
  };
}
