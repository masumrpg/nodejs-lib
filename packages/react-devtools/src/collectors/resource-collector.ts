import { DEFAULT_THRESHOLDS, type ResourceTimingEntry } from "../types";
import { isDevToolsInternalUrl } from "../utils/self-filter";

const SLOW_RESOURCE_MS = 300;
const LARGE_RESOURCE_BYTES = 250 * 1024;

let nextResourceId = 1;

export interface ResourceCollectorOptions {
  limit?: number;
}

export class ResourceCollector {
  private entries: ResourceTimingEntry[] = [];
  private seenKeys = new Set<string>();
  private listeners = new Set<() => void>();
  private observer: PerformanceObserver | null = null;
  private limit: number;
  private started = false;
  private paused = false;

  constructor(options: ResourceCollectorOptions = {}) {
    this.limit = options.limit ?? DEFAULT_THRESHOLDS.resourceLimit;
  }

  getSnapshot = (): ResourceTimingEntry[] => this.entries;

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
    if (
      this.started ||
      typeof window === "undefined" ||
      typeof PerformanceObserver === "undefined"
    ) {
      return;
    }
    const supported = PerformanceObserver.supportedEntryTypes ?? [];
    if (!supported.includes("resource")) return;
    this.started = true;
    try {
      const observer = new PerformanceObserver((list) => {
        if (this.paused) return;
        this.ingestEntries(list.getEntries() as PerformanceResourceTiming[]);
      });
      observer.observe({ type: "resource", buffered: true });
      this.observer = observer;
    } catch {
      this.started = false;
    }
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    if (this.observer) {
      try {
        this.observer.disconnect();
      } catch {
        // Ignore observer disconnect issues.
      }
      this.observer = null;
    }
  }

  reset(): void {
    this.entries = [];
    this.seenKeys.clear();
    this.emit();
  }

  ingestEntries(list: readonly PerformanceResourceTiming[]): void {
    let added = false;
    for (const item of list) {
      if (!item.name || isDevToolsInternalUrl(item.name)) continue;
      const dedupeKey = `${item.name}|${Math.round(item.startTime)}`;
      if (this.seenKeys.has(dedupeKey)) continue;
      this.seenKeys.add(dedupeKey);
      const durationMs = Number(Math.max(0, item.duration).toFixed(1));
      const transferSize = Math.max(0, item.transferSize || 0);
      const encodedBodySize = Math.max(0, item.encodedBodySize || 0);
      this.entries.push({
        id: nextResourceId++,
        name: item.name,
        initiatorType: item.initiatorType || "other",
        durationMs,
        transferSize,
        encodedBodySize,
        startTime: Math.round(item.startTime),
        slow:
          durationMs >= SLOW_RESOURCE_MS ||
          transferSize >= LARGE_RESOURCE_BYTES,
      });
      added = true;
    }
    if (!added) return;
    if (this.entries.length > this.limit) {
      this.entries = this.entries.slice(this.entries.length - this.limit);
    } else {
      this.entries = [...this.entries];
    }
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
