import { useEffect, useState } from "react";

export type DemoRouteId =
  | "/"
  | "/performance"
  | "/network"
  | "/resources"
  | "/storage"
  | "/console"
  | "/a11y"
  | "/state";

export interface DemoRouteMeta {
  id: DemoRouteId;
  hash: string;
  label: string;
  summary: string;
}

export const DEMO_ROUTES: readonly DemoRouteMeta[] = [
  {
    id: "/",
    hash: "#/",
    label: "Overview",
    summary: "Quick launch deck, smoke tests, locale switch, and HUD guide.",
  },
  {
    id: "/performance",
    hash: "#/performance",
    label: "Performance",
    summary: "Renders, long tasks, CLS, INP, DOM spike, Fiber tree, and compare mode.",
  },
  {
    id: "/network",
    hash: "#/network",
    label: "Network",
    summary: "fetch/XHR 200, POST, 404, errors, slow requests, abort, and secret redaction.",
  },
  {
    id: "/resources",
    hash: "#/resources",
    label: "Resources",
    summary: "Load images, blobs, and asset timing entries for Slow Resources.",
  },
  {
    id: "/storage",
    hash: "#/storage",
    label: "Storage",
    summary: "Seed & clean cookies, localStorage, sessionStorage, IndexedDB, and caches.",
  },
  {
    id: "/console",
    hash: "#/console",
    label: "Console",
    summary: "Circular logs, debug/info, x5 grouped warnings, stacks, errors, rejections.",
  },
  {
    id: "/a11y",
    hash: "#/a11y",
    label: "A11y",
    summary: "All 6 WCAG quick-audit rules with broken vs accessible toggle.",
  },
  {
    id: "/state",
    hash: "#/state",
    label: "State & IO",
    summary: "Multi-store adapters, snapshots, Export/Import JSON, and Copy for AI.",
  },
];

function parseHashRoute(): DemoRouteId {
  if (typeof window === "undefined") return "/";
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const match = DEMO_ROUTES.find((route) => route.id === raw);
  return match ? match.id : "/";
}

export function navigateTo(route: DemoRouteId): void {
  if (typeof window === "undefined") return;
  const meta = DEMO_ROUTES.find((item) => item.id === route) ?? DEMO_ROUTES[0];
  window.history.pushState({}, "", meta.hash);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function useHashRoute(): DemoRouteId {
  const [route, setRoute] = useState<DemoRouteId>(() => parseHashRoute());

  useEffect(() => {
    const sync = () => setRoute(parseHashRoute());
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  return route;
}
