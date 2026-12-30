import type {
  FiberFieldEntry,
  FiberNodeKind,
  FiberTreeNode,
  FiberTreeSnapshot,
} from "../types";
import { serializeArg } from "../utils/serialize";
import {
  isDevToolsComponentName,
  isDevToolsInternalDomNode,
} from "../utils/self-filter";

export interface FiberLike {
  tag?: number;
  type?: unknown;
  key?: string | number | null;
  child?: FiberLike | null;
  sibling?: FiberLike | null;
  memoizedProps?: Record<string, unknown> | null;
  memoizedState?: unknown;
  dependencies?: {
    firstContext?: {
      context?: { displayName?: string };
      memoizedValue?: unknown;
      next?: unknown;
    } | null;
  } | null;
}

const DEFAULT_MAX_DEPTH = 3;
const DEFAULT_MAX_NODES = 400;
const MAX_FIELDS = 16;

function resolveKindAndName(fiber: FiberLike): {
  name: string;
  kind: FiberNodeKind;
} | null {
  const type = fiber.type;
  if (!type) return null;
  if (typeof type === "string") {
    return { name: type, kind: "host" };
  }
  if (typeof type === "function") {
    const fn = type as {
      displayName?: string;
      name?: string;
      prototype?: { isReactComponent?: unknown };
    };
    const isClass = Boolean(fn.prototype?.isReactComponent);
    const name = fn.displayName ?? fn.name ?? "Anonymous";
    return { name, kind: isClass ? "class" : "function" };
  }
  if (typeof type === "object") {
    const obj = type as {
      displayName?: string;
      $$typeof?: symbol;
      type?: { displayName?: string; name?: string };
      render?: { displayName?: string; name?: string };
      _context?: { displayName?: string };
    };
    const tagStr = String(obj.$$typeof ?? "");
    if (tagStr.includes("memo")) {
      return {
        name:
          obj.displayName ??
          obj.type?.displayName ??
          obj.type?.name ??
          "MemoComponent",
        kind: "memo",
      };
    }
    if (tagStr.includes("forward_ref")) {
      return {
        name:
          obj.displayName ??
          obj.render?.displayName ??
          obj.render?.name ??
          "ForwardRef",
        kind: "forwardRef",
      };
    }
    if (tagStr.includes("context") || tagStr.includes("provider")) {
      return {
        name:
          obj.displayName ?? obj._context?.displayName ?? "ContextProvider",
        kind: "context",
      };
    }
    const fallback = obj.displayName ?? obj.type?.name ?? obj.render?.name;
    if (fallback) return { name: fallback, kind: "other" };
  }
  return null;
}

function shouldSkipName(name: string): boolean {
  return isDevToolsComponentName(name);
}

function extractProps(
  memoizedProps: Record<string, unknown> | null | undefined,
): FiberFieldEntry[] {
  if (!memoizedProps || typeof memoizedProps !== "object") return [];
  const entries: FiberFieldEntry[] = [];
  for (const [key, value] of Object.entries(memoizedProps)) {
    if (key === "children") continue;
    const serialized = serializeArg(value);
    entries.push({
      key,
      kind: serialized.kind,
      preview: serialized.preview,
      detail: serialized.detail,
    });
    if (entries.length >= MAX_FIELDS) break;
  }
  return entries;
}

function extractHooks(
  memoizedState: unknown,
  kind: FiberNodeKind,
): FiberFieldEntry[] {
  if (kind !== "function" && kind !== "forwardRef" && kind !== "memo") {
    return [];
  }
  const entries: FiberFieldEntry[] = [];
  let cursor = memoizedState as {
    memoizedState?: unknown;
    next?: unknown;
  } | null;
  let idx = 0;
  while (cursor && typeof cursor === "object" && idx < MAX_FIELDS) {
    if ("memoizedState" in cursor) {
      const serialized = serializeArg(cursor.memoizedState);
      entries.push({
        key: `hook[${idx}]`,
        kind: serialized.kind,
        preview: serialized.preview,
        detail: serialized.detail,
      });
    }
    cursor = (cursor.next as typeof cursor) ?? null;
    idx += 1;
  }
  return entries;
}

function extractContexts(fiber: FiberLike): FiberFieldEntry[] {
  const entries: FiberFieldEntry[] = [];
  let current = fiber.dependencies?.firstContext ?? null;
  let idx = 0;
  while (current && idx < MAX_FIELDS) {
    const label = current.context?.displayName ?? `Context[${idx}]`;
    const serialized = serializeArg(current.memoizedValue);
    entries.push({
      key: label,
      kind: serialized.kind,
      preview: serialized.preview,
      detail: serialized.detail,
    });
    current = (current.next as typeof current) ?? null;
    idx += 1;
  }
  return entries;
}

export function findRootFiber(rootElement?: Element | null): FiberLike | null {
  if (typeof document === "undefined" && !rootElement) return null;
  const candidates: Element[] = [];
  if (rootElement) {
    candidates.push(rootElement);
  } else {
    const rootById = document.getElementById("root");
    if (rootById) candidates.push(rootById);
    for (const child of Array.from(document.body.children)) {
      if (isDevToolsInternalDomNode(child)) continue;
      if (child !== rootById) candidates.push(child);
    }
  }
  for (const el of candidates) {
    const record = el as unknown as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (
        key.startsWith("__reactContainer$") ||
        key.startsWith("__reactFiber$")
      ) {
        const fiber = record[key];
        if (fiber && typeof fiber === "object") {
          return fiber as FiberLike;
        }
      }
    }
  }
  return null;
}

export function buildFiberTreeSnapshot(
  rootFiber: FiberLike | null,
  options: { maxDepth?: number; maxNodes?: number } = {},
): FiberTreeSnapshot {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxNodes = options.maxNodes ?? DEFAULT_MAX_NODES;
  const visited = new WeakSet<object>();
  let totalNodes = 0;
  let truncated = false;
  let counter = 0;

  const walk = (fiber: FiberLike | null | undefined, depth: number): FiberTreeNode[] => {
    const results: FiberTreeNode[] = [];
    let current = fiber ?? null;
    while (current) {
      if (visited.has(current)) break;
      visited.add(current);
      if (totalNodes >= maxNodes) {
        truncated = true;
        break;
      }

      const info = resolveKindAndName(current);
      if (info && info.kind !== "host" && !shouldSkipName(info.name)) {
        totalNodes += 1;
        const nodeId = `fiber-${counter++}`;
        const children =
          depth < maxDepth ? walk(current.child, depth + 1) : [];
        if (depth >= maxDepth && current.child) {
          truncated = true;
        }
        results.push({
          id: nodeId,
          name: info.name,
          kind: info.kind,
          depth,
          key: current.key !== undefined && current.key !== null ? String(current.key) : null,
          props: extractProps(current.memoizedProps),
          hooks: extractHooks(current.memoizedState, info.kind),
          contexts: extractContexts(current),
          children,
        });
      } else if (!info || !shouldSkipName(info.name)) {
        // Transparently pass through host elements / fragments / root containers
        const nested = walk(current.child, depth);
        results.push(...nested);
      }

      current = current.sibling ?? null;
    }
    return results;
  };

  const nodes = rootFiber ? walk(rootFiber, 0) : [];
  return {
    nodes,
    totalNodes,
    truncated,
    capturedAt: Date.now(),
  };
}

export function findFiberNodeById(
  nodes: readonly FiberTreeNode[],
  id: string | null,
): FiberTreeNode | null {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findFiberNodeById(node.children, id);
    if (found) return found;
  }
  return null;
}

export function captureFiberTree(options?: {
  maxDepth?: number;
  maxNodes?: number;
}): FiberTreeSnapshot {
  const root = findRootFiber();
  return buildFiberTreeSnapshot(root, options);
}
