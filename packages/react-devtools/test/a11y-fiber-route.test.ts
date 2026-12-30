import { describe, expect, it } from "bun:test";
import { computeContrastRatio } from "../src/collectors/a11y-collector";
import {
  buildFiberTreeSnapshot,
  findFiberNodeById,
  type FiberLike,
} from "../src/collectors/fiber-inspector";
import { detectRouterHint } from "../src/collectors/route-state-collector";
import { createRouterAdapter, createStoreAdapter } from "../src/core/adapters";
import { detectBrowserLabel } from "../src/core/environment";

describe("A11y, Fiber Inspector & Route/State Adapters", () => {
  it("computes WCAG contrast ratios accurately", () => {
    const high = computeContrastRatio("rgb(0, 0, 0)", "rgb(255, 255, 255)");
    const low = computeContrastRatio("#9ca3af", "#ffffff");
    expect(high).toBe(21);
    expect(low).not.toBeNull();
    expect((low ?? 10) < 4.5).toBe(true);
  });

  it("walks Fiber trees safely with depth limits and cycle protection", () => {
    function App() {}
    function Child() {}
    function DevToolsHidden() {}

    const child: FiberLike = {
      type: Child,
      memoizedProps: { count: 3 },
      memoizedState: { memoizedState: "active", next: null },
      child: null,
      sibling: null,
    };
    const hidden: FiberLike = {
      type: DevToolsHidden,
      memoizedProps: {},
      child: null,
      sibling: null,
    };
    child.sibling = hidden;
    const root: FiberLike = {
      type: App,
      memoizedProps: { title: "Demo" },
      child,
      sibling: null,
    };
    // Introduce synthetic cycle to ensure WeakSet prevents infinite loop
    hidden.sibling = root;

    const snap = buildFiberTreeSnapshot(root, { maxDepth: 2, maxNodes: 20 });
    expect(snap.totalNodes).toBe(2);
    expect(snap.nodes[0]?.name).toBe("App");
    expect(snap.nodes[0]?.children.map((c) => c.name)).toEqual(["Child"]);
    const found = findFiberNodeById(snap.nodes, snap.nodes[0]?.children[0]?.id ?? null);
    expect(found?.props[0]?.key).toBe("count");
    expect(found?.hooks[0]?.preview).toContain("active");
  });

  it("detects framework router hints and creates zero-dep adapters", () => {
    expect(detectRouterHint(undefined, { __NEXT_DATA__: { page: "/home" } })).toBe(
      "Next.js (/home)",
    );
    expect(detectRouterHint(undefined, { __remixContext: {} })).toBe("Remix");
    expect(detectRouterHint(undefined, { __reactRouterVersion: "7.0" })).toBe(
      "React Router v7.0",
    );
    expect(detectBrowserLabel("Mozilla/5.0 Chrome/131.0.0.0")).toBe(
      "Chrome 131.0.0.0",
    );

    const storeAdapter = createStoreAdapter({
      name: "TestStore",
      getState: () => ({ ok: true }),
    });
    const routerAdapter = createRouterAdapter({
      name: "CustomRouter",
      getRoute: () => "/items",
    });
    expect(storeAdapter.kind).toBe("store");
    expect(routerAdapter.getValue()).toBe("/items");
  });
});
