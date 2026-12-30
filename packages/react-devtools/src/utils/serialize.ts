import type { SerializedArg } from "../types";

const MAX_DEPTH = 4;
const MAX_STRING = 1000;
const MAX_ITEMS = 50;

function isReactElementLike(value: object): boolean {
  return "$$typeof" in value && "type" in value;
}

function readTypeName(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  const maybe = value as { displayName?: unknown; name?: unknown };
  if (typeof maybe.displayName === "string") return maybe.displayName;
  if (typeof maybe.name === "string") return maybe.name;
  if (typeof value === "function")
    return (value as { name?: string }).name || "anonymous";
  return typeof value;
}

function isDomNode(value: unknown): boolean {
  return typeof Node !== "undefined" && value instanceof Node;
}

function formatValue(
  value: unknown,
  depth: number,
  seen: WeakSet<object>,
  maxDepth: number,
): string {
  if (value === null) return "null";
  if (value === undefined) return "undefined";
  const type = typeof value;
  if (type === "string") {
    const str = value as string;
    const clipped =
      str.length > MAX_STRING ? `${str.slice(0, MAX_STRING)}…` : str;
    return depth === 0 ? clipped : JSON.stringify(clipped);
  }
  if (type === "number" || type === "boolean") return String(value);
  if (type === "bigint") return `${String(value)}n`;
  if (type === "symbol") return String(value);
  if (type === "function") {
    return `ƒ ${(value as { name?: string }).name || "anonymous"}()`;
  }
  const obj = value as object;

  if (obj instanceof Error) {
    return `${obj.name}: ${obj.message}`;
  }
  if (obj instanceof Date) {
    return Number.isNaN(obj.getTime()) ? "Invalid Date" : obj.toISOString();
  }
  if (obj instanceof RegExp) return String(obj);
  if (isDomNode(obj)) {
    const el = obj as Element;
    const tag = el.tagName ? el.tagName.toLowerCase() : "node";
    const id = el.id ? `#${el.id}` : "";
    const cls =
      typeof el.className === "string" && el.className.trim()
        ? `.${el.className.trim().split(/\s+/).slice(0, 3).join(".")}`
        : "";
    return `<${tag}${id}${cls}>`;
  }
  if (isReactElementLike(obj)) {
    const el = obj as { type?: unknown; key?: unknown };
    return `<${readTypeName(el.type) || "Element"}${el.key ? ` key=${String(el.key)}` : ""} />`;
  }
  if (seen.has(obj)) return "[Circular]";
  if (depth >= maxDepth) return Array.isArray(obj) ? "[Array]" : "[Object]";
  seen.add(obj);

  try {
    if (Array.isArray(obj)) {
      const items = obj
        .slice(0, MAX_ITEMS)
        .map((item) => formatValue(item, depth + 1, seen, maxDepth));
      if (obj.length > MAX_ITEMS)
        items.push(`… ${obj.length - MAX_ITEMS} more`);
      return `[${items.join(", ")}]`;
    }
    if (obj instanceof Map) {
      const entries = Array.from(obj.entries())
        .slice(0, MAX_ITEMS)
        .map(
          ([key, val]) =>
            `${formatValue(key, depth + 1, seen, maxDepth)} => ${formatValue(val, depth + 1, seen, maxDepth)}`,
        );
      return `Map(${obj.size}) { ${entries.join(", ")} }`;
    }
    if (obj instanceof Set) {
      const entries = Array.from(obj.values())
        .slice(0, MAX_ITEMS)
        .map((val) => formatValue(val, depth + 1, seen, maxDepth));
      return `Set(${obj.size}) { ${entries.join(", ")} }`;
    }
    if (ArrayBuffer.isView(obj) || obj instanceof ArrayBuffer) {
      return Object.prototype.toString.call(obj);
    }
    if (typeof Event !== "undefined" && obj instanceof Event) {
      return `${obj.constructor.name}(${obj.type})`;
    }
    const record = obj as Record<string, unknown>;
    const keys = Object.keys(record);
    const entries = keys.slice(0, MAX_ITEMS).map((key) => {
      let formatted = "[Thrown]";
      try {
        formatted = formatValue(record[key], depth + 1, seen, maxDepth);
      } catch {
        // Accessor threw: keep placeholder.
      }
      return `${key}: ${formatted}`;
    });
    if (keys.length > MAX_ITEMS)
      entries.push(`… ${keys.length - MAX_ITEMS} more`);
    const ctorName =
      obj.constructor && obj.constructor !== Object && obj.constructor.name
        ? `${obj.constructor.name} `
        : "";
    return `${ctorName}{ ${entries.join(", ")} }`;
  } finally {
    seen.delete(obj);
  }
}

export function serializeArg(value: unknown): SerializedArg {
  let preview = "";
  let detail = "";
  try {
    preview = formatValue(value, 0, new WeakSet<object>(), 1);
    detail = formatValue(value, 0, new WeakSet<object>(), MAX_DEPTH);
  } catch {
    preview = String(value);
    detail = preview;
  }
  if (preview.length > 180) preview = `${preview.slice(0, 180)}…`;
  if (detail.length > 4000) detail = `${detail.slice(0, 4000)}…`;
  const kind =
    value === null
      ? "null"
      : Array.isArray(value)
        ? "array"
        : typeof value === "object" && value !== null && value instanceof Error
          ? "error"
          : typeof value;
  return { kind, preview, detail };
}
