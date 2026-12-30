import type { PerfVitalsSnapshot } from "../types";

interface MemoryInfo {
  usedJSHeapSize: number;
  jsHeapSizeLimit: number;
}

interface PerformanceWithMemory extends Performance {
  memory?: MemoryInfo;
}

interface LayoutShiftEntry extends PerformanceEntry {
  hadRecentInput?: boolean;
  value?: number;
}

interface EventTimingEntry extends PerformanceEntry {
  interactionId?: number;
}

const INITIAL_VITALS: PerfVitalsSnapshot = {
  fps: 60,
  avgFrameMs: 16.6,
  worstFrameMs: 16.6,
  jankFrames: 0,
  severeDrops: 0,
  fpsHistory: [60],
  longTaskCount: 0,
  maxLongTaskMs: 0,
  lcpMs: null,
  clsScore: null,
  inpMs: null,
  heapUsedMb: null,
  heapLimitMb: null,
  domNodeCount: 0,
};

export interface VitalsCollectorCallbacks {
  onLongTask?: (durationMs: number) => void;
  onFpsSample?: (snapshot: PerfVitalsSnapshot) => void;
  onInteraction?: (label: string, durationMs: number) => void;
}

export class VitalsCollector {
  private snapshot: PerfVitalsSnapshot = {
    ...INITIAL_VITALS,
    fpsHistory: [60],
  };
  private listeners = new Set<() => void>();
  private callbacks: VitalsCollectorCallbacks = {};
  private rafId: number | null = null;
  private sampleIntervalId: number | null = null;
  private observers: PerformanceObserver[] = [];
  private started = false;
  private paused = false;

  private lastFrameTs = 0;
  private frameCount = 0;
  private frameTimeSum = 0;
  private windowWorstMs = 0;
  private windowStartTs = 0;
  private totalJankFrames = 0;
  private totalSevereDrops = 0;
  private clsTotal = 0;
  private longTaskCount = 0;
  private maxLongTaskMs = 0;
  private lcpMs: number | null = null;
  private clsScore: number | null = null;
  private inpMs: number | null = null;

  getSnapshot = (): PerfVitalsSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  setCallbacks(callbacks: VitalsCollectorCallbacks): void {
    this.callbacks = callbacks;
  }

  reset(): void {
    this.totalJankFrames = 0;
    this.totalSevereDrops = 0;
    this.windowWorstMs = 0;
    this.frameCount = 0;
    this.frameTimeSum = 0;
    this.windowStartTs = 0;
    this.lastFrameTs = 0;
    this.clsTotal = 0;
    this.longTaskCount = 0;
    this.maxLongTaskMs = 0;
    this.lcpMs = null;
    this.clsScore = null;
    this.inpMs = null;
    this.snapshot = {
      ...INITIAL_VITALS,
      fps: this.snapshot.fps,
      fpsHistory: [this.snapshot.fps],
      domNodeCount:
        typeof document !== "undefined"
          ? document.getElementsByTagName("*").length
          : 0,
    };
    this.emit();
  }

  start(): void {
    if (
      this.started ||
      typeof window === "undefined" ||
      typeof performance === "undefined"
    ) {
      return;
    }
    this.started = true;
    this.lastFrameTs = performance.now();
    this.windowStartTs = this.lastFrameTs;

    const tick = (now: number) => {
      if (!this.started) return;
      if (!this.paused && document.visibilityState !== "hidden") {
        const delta = now - this.lastFrameTs;
        if (delta > 0 && delta < 5000) {
          this.frameCount += 1;
          this.frameTimeSum += delta;
          if (delta > this.windowWorstMs) this.windowWorstMs = delta;
          if (delta > 20) this.totalJankFrames += 1;
          if (delta > 50) this.totalSevereDrops += 1;
        }
      }
      this.lastFrameTs = now;
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
    this.attachObservers();

    this.sampleIntervalId = window.setInterval(() => {
      if (!this.started || this.paused) return;
      const now = performance.now();
      const elapsedSec = Math.max(0.1, (now - this.windowStartTs) / 1000);
      const fps = Math.min(240, Math.round(this.frameCount / elapsedSec));
      const avgFrameMs =
        this.frameCount > 0
          ? Number((this.frameTimeSum / this.frameCount).toFixed(1))
          : 16.6;
      const worstFrameMs = Number(
        Math.max(this.windowWorstMs, avgFrameMs).toFixed(1),
      );
      const perfMemory = (performance as PerformanceWithMemory).memory;
      const heapUsedMb = perfMemory
        ? Number((perfMemory.usedJSHeapSize / (1024 * 1024)).toFixed(1))
        : null;
      const heapLimitMb = perfMemory
        ? Number((perfMemory.jsHeapSizeLimit / (1024 * 1024)).toFixed(0))
        : null;
      const domNodeCount = document.getElementsByTagName("*").length;
      const nextHistory = [...this.snapshot.fpsHistory, fps].slice(-30);

      this.snapshot = {
        ...this.snapshot,
        fps,
        avgFrameMs,
        worstFrameMs,
        jankFrames: this.totalJankFrames,
        severeDrops: this.totalSevereDrops,
        fpsHistory: nextHistory,
        longTaskCount: this.longTaskCount,
        maxLongTaskMs: this.maxLongTaskMs,
        lcpMs: this.lcpMs,
        clsScore: this.clsScore,
        inpMs: this.inpMs,
        heapUsedMb,
        heapLimitMb,
        domNodeCount,
      };
      this.frameCount = 0;
      this.frameTimeSum = 0;
      this.windowWorstMs = 0;
      this.windowStartTs = now;
      this.callbacks.onFpsSample?.(this.snapshot);
      this.emit();
    }, 500);
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    if (this.rafId !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
    if (this.sampleIntervalId !== null && typeof window !== "undefined") {
      window.clearInterval(this.sampleIntervalId);
    }
    this.sampleIntervalId = null;
    for (const observer of this.observers) {
      try {
        observer.disconnect();
      } catch {
        // Ignore cleanup failures.
      }
    }
    this.observers = [];
  }

  private attachObservers(): void {
    if (typeof PerformanceObserver === "undefined") return;
    const supported = PerformanceObserver.supportedEntryTypes ?? [];

    const observe = (
      type: string,
      handler: (entries: PerformanceEntryList) => void,
    ): void => {
      if (!supported.includes(type)) return;
      try {
        const observer = new PerformanceObserver((list) => {
          if (this.paused) return;
          handler(list.getEntries());
        });
        observer.observe({ type, buffered: true } as PerformanceObserverInit);
        this.observers.push(observer);
      } catch {
        // Browser does not support this entry type.
      }
    };

    observe("longtask", (entries) => {
      for (const entry of entries) {
        this.longTaskCount += 1;
        const duration = Number(entry.duration.toFixed(1));
        if (duration > this.maxLongTaskMs) this.maxLongTaskMs = duration;
        this.callbacks.onLongTask?.(duration);
      }
    });

    observe("largest-contentful-paint", (entries) => {
      const last = entries[entries.length - 1];
      if (last) this.lcpMs = Math.round(last.startTime);
    });

    observe("layout-shift", (entries) => {
      for (const entry of entries as LayoutShiftEntry[]) {
        if (!entry.hadRecentInput && typeof entry.value === "number") {
          this.clsTotal += entry.value;
        }
      }
      this.clsScore = Number(this.clsTotal.toFixed(3));
    });

    observe("event", (entries) => {
      for (const entry of entries as EventTimingEntry[]) {
        if (!entry.interactionId || entry.interactionId <= 0) continue;
        const duration = Math.round(entry.duration);
        if (duration > 0 && duration < 10_000) {
          if (duration > (this.inpMs ?? 0)) {
            this.inpMs = duration;
          }
          if (entry.name === "click" || entry.name === "keydown" || entry.name === "pointerdown") {
            this.callbacks.onInteraction?.(entry.name, duration);
          }
        }
      }
    });
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
