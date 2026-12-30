import {
  DEFAULT_THRESHOLDS,
  type ConsoleEntry,
  type ConsoleLevel,
} from "../types";
import { serializeArg } from "../utils/serialize";
import { isDevToolsInternalStack } from "../utils/self-filter";

type ConsoleMethod = (...args: unknown[]) => void;

const LEVELS: readonly ConsoleLevel[] = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
];
type ConsoleOriginalMap = Record<ConsoleLevel, ConsoleMethod>;

const activeCollectors = new Set<ConsoleCollector>();
let originalMethods: ConsoleOriginalMap | null = null;
let nextEntryId = 1;

function formatArgs(args: readonly unknown[]): string {
  return args
    .map((arg) => {
      try {
        if (typeof arg === "string") return arg;
        return serializeArg(arg).preview;
      } catch {
        return String(arg);
      }
    })
    .join(" ");
}

function installConsolePatch(): void {
  if (typeof console === "undefined" || originalMethods) return;
  const consoleRecord = console as unknown as Record<
    ConsoleLevel,
    ConsoleMethod | undefined
  >;
  const originals = {} as ConsoleOriginalMap;
  for (const level of LEVELS) {
    const existing = consoleRecord[level];
    const fallback = consoleRecord.log;
    originals[level] = existing ?? fallback ?? (() => {});
  }
  originalMethods = originals;

  for (const level of LEVELS) {
    const original = originals[level];
    const patched: ConsoleMethod = (...args: unknown[]) => {
      try {
        Reflect.apply(original, console, args);
      } catch {
        // Never break the app's own console call.
      }
      for (const collector of activeCollectors) {
        collector.ingestConsole(level, args);
      }
    };
    try {
      consoleRecord[level] = patched;
    } catch {
      // Frozen console object: skip patching this level.
    }
  }
}

function uninstallConsolePatch(): void {
  if (!originalMethods || typeof console === "undefined") return;
  const consoleRecord = console as unknown as Record<
    ConsoleLevel,
    ConsoleMethod | undefined
  >;
  for (const level of LEVELS) {
    try {
      consoleRecord[level] = originalMethods[level];
    } catch {
      // Ignore frozen console.
    }
  }
  originalMethods = null;
}

function parseCallerSource(stack?: string): string | undefined {
  if (!stack) return undefined;
  const lines = stack.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("at ")) continue;
    if (
      trimmed.includes("console-collector") ||
      trimmed.includes("react-devtools")
    ) {
      continue;
    }
    const match = trimmed.match(/([^/\\()\s]+\.(?:[tj]sx?|mjs|cjs):\d+)/);
    if (match?.[1]) return match[1];
  }
  return undefined;
}

export interface ConsoleCollectorOptions {
  limit?: number;
  getRoute?: () => string;
  onErrorEntry?: (entry: ConsoleEntry) => void;
}

export class ConsoleCollector {
  private entries: ConsoleEntry[] = [];
  private listeners = new Set<() => void>();
  private limit: number;
  private getRoute: () => string;
  private onErrorEntry?: (entry: ConsoleEntry) => void;
  private paused = false;
  private started = false;
  private pendingFlush: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;

  constructor(limitOrOptions: number | ConsoleCollectorOptions = DEFAULT_THRESHOLDS.consoleLimit) {
    if (typeof limitOrOptions === "number") {
      this.limit = limitOrOptions;
      this.getRoute = () =>
        typeof window !== "undefined" ? (window.location?.pathname ?? "/") : "/";
    } else {
      this.limit = limitOrOptions.limit ?? DEFAULT_THRESHOLDS.consoleLimit;
      this.getRoute =
        limitOrOptions.getRoute ??
        (() =>
          typeof window !== "undefined"
            ? (window.location?.pathname ?? "/")
            : "/");
      this.onErrorEntry = limitOrOptions.onErrorEntry;
    }
  }

  setRouteGetter(getter: () => string): void {
    this.getRoute = getter;
  }

  setOnErrorEntry(callback?: (entry: ConsoleEntry) => void): void {
    this.onErrorEntry = callback;
  }

  getSnapshot = (): ConsoleEntry[] => this.entries;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  start(): void {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    activeCollectors.add(this);
    installConsolePatch();
    window.addEventListener("error", this.handleWindowError);
    window.addEventListener("unhandledrejection", this.handleRejection);
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    activeCollectors.delete(this);
    if (activeCollectors.size === 0) uninstallConsolePatch();
    if (typeof window !== "undefined") {
      window.removeEventListener("error", this.handleWindowError);
      window.removeEventListener("unhandledrejection", this.handleRejection);
    }
    if (this.pendingFlush !== null) {
      clearTimeout(this.pendingFlush);
      this.pendingFlush = null;
    }
  }

  reset(): void {
    this.entries = [];
    this.emit();
  }

  ingestConsole(level: ConsoleLevel, args: readonly unknown[]): void {
    if (this.paused || !this.started) return;
    const text = formatArgs(args);
    if (
      text.startsWith("[React Scan") ||
      text.startsWith("[react-scan]")
    ) {
      return;
    }
    const errArg = args.find((arg) => arg instanceof Error) as
      | Error
      | undefined;
    const capturedStack = errArg?.stack;
    let sourceName = parseCallerSource(capturedStack);
    let callerStack = capturedStack;
    if (!sourceName && typeof Error !== "undefined") {
      callerStack = new Error().stack;
      sourceName = parseCallerSource(callerStack);
    }
    if (
      !capturedStack &&
      callerStack &&
      isDevToolsInternalStack(callerStack.split("\n").slice(0, 4).join("\n")) &&
      !callerStack.includes("/test/")
    ) {
      const firstExternal = callerStack
        .split("\n")
        .slice(1)
        .find(
          (line) =>
            line.trim().startsWith("at ") &&
            !line.includes("console-collector") &&
            !isDevToolsInternalStack(line),
        );
      if (!firstExternal) return;
    }
    this.push({
      level,
      args: args.map((arg) => serializeArg(arg)),
      text,
      stack: capturedStack,
      source: "console",
      sourceName,
      route: this.getRoute(),
    });
  }

  private handleWindowError = (event: ErrorEvent): void => {
    if (!this.started) return;
    const error = event.error instanceof Error ? event.error : null;
    const message = event.message || error?.message || "Unknown error";
    const stack =
      error?.stack ??
      (event.filename
        ? `${event.filename}:${event.lineno}:${event.colno}`
        : undefined);
    this.push({
      level: "error",
      args: [serializeArg(error ?? message)],
      text: message,
      stack,
      source: "error",
      sourceName: parseCallerSource(stack),
      route: this.getRoute(),
    });
  };

  private handleRejection = (event: PromiseRejectionEvent): void => {
    if (!this.started) return;
    const reason = event.reason;
    const error = reason instanceof Error ? reason : null;
    const text = error
      ? `${error.name}: ${error.message}`
      : formatArgs([reason]);
    this.push({
      level: "error",
      args: [serializeArg(reason)],
      text: `Unhandled rejection: ${text}`,
      stack: error?.stack,
      source: "rejection",
      sourceName: parseCallerSource(error?.stack),
      route: this.getRoute(),
    });
  };

  private push(partial: Omit<ConsoleEntry, "id" | "timestamp">): void {
    if (this.paused) return;
    const entry: ConsoleEntry = {
      ...partial,
      id: nextEntryId++,
      timestamp: Date.now(),
    };
    const next = [...this.entries, entry];
    this.entries =
      next.length > this.limit ? next.slice(next.length - this.limit) : next;
    if (entry.level === "error") {
      this.onErrorEntry?.(entry);
    }
    this.scheduleFlush();
  }

  private scheduleFlush(): void {
    this.dirty = true;
    if (this.pendingFlush !== null) return;
    if (typeof window === "undefined") {
      this.flush();
      return;
    }
    this.pendingFlush = setTimeout(() => {
      this.pendingFlush = null;
      if (this.dirty) this.flush();
    }, 60);
  }

  private flush(): void {
    this.dirty = false;
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
