import {
  DEFAULT_THRESHOLDS,
  type AlertSeverity,
  type ComponentRenderEvent,
  type ComponentRenderSample,
  type TimelineEvent,
  type TimelineEventKind,
} from "../types";

const INTERACTION_CORRELATION_MS = 1500;

let nextTimelineId = 1;
let nextSampleId = 1;

export interface TimelineCollectorOptions {
  timelineLimit?: number;
  componentTimelineLimit?: number;
}

export class TimelineCollector {
  private events: TimelineEvent[] = [];
  private componentSamples: ComponentRenderSample[] = [];
  private listeners = new Set<() => void>();
  private timelineLimit: number;
  private sampleLimit: number;
  private paused = false;
  private lastInteraction: { label: string; timestamp: number } | null = null;

  constructor(options: TimelineCollectorOptions = {}) {
    this.timelineLimit =
      options.timelineLimit ?? DEFAULT_THRESHOLDS.timelineLimit;
    this.sampleLimit =
      options.componentTimelineLimit ??
      DEFAULT_THRESHOLDS.componentTimelineLimit;
  }

  getEventsSnapshot = (): TimelineEvent[] => this.events;

  getComponentSamplesSnapshot = (): ComponentRenderSample[] =>
    this.componentSamples;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  reset(): void {
    this.events = [];
    this.componentSamples = [];
    this.lastInteraction = null;
    this.emit();
  }

  recordEvent(input: {
    kind: TimelineEventKind;
    title: string;
    detail: string;
    durationMs?: number;
    severity: AlertSeverity;
    route?: string;
    timestamp?: number;
  }): void {
    if (this.paused) return;
    const timestamp = input.timestamp ?? Date.now();
    const entry: TimelineEvent = {
      id: nextTimelineId++,
      kind: input.kind,
      title: input.title,
      detail: input.detail,
      durationMs: input.durationMs,
      severity: input.severity,
      route: input.route,
      timestamp,
    };
    const next = [...this.events, entry];
    this.events =
      next.length > this.timelineLimit
        ? next.slice(next.length - this.timelineLimit)
        : next;
    this.emit();
  }

  recordInteraction(label: string, durationMs?: number): void {
    if (this.paused) return;
    const timestamp = Date.now();
    this.lastInteraction = { label, timestamp };
    this.recordEvent({
      kind: "interaction",
      title: label,
      detail:
        durationMs !== undefined ? `Duration ${Math.round(durationMs)}ms` : "",
      durationMs,
      severity:
        durationMs !== undefined && durationMs > 200 ? "warning" : "info",
      timestamp,
    });
  }

  recordComponentRender(
    event: ComponentRenderEvent,
    slowRenderThresholdMs: number,
    route?: string,
  ): void {
    if (this.paused) return;
    const timestamp = event.timestamp ?? Date.now();
    const interactionLabel =
      this.lastInteraction &&
      timestamp - this.lastInteraction.timestamp <= INTERACTION_CORRELATION_MS
        ? this.lastInteraction.label
        : undefined;
    const sample: ComponentRenderSample = {
      id: nextSampleId++,
      componentName: event.componentName,
      timestamp,
      durationMs: Number(Math.max(0, event.timeMs).toFixed(2)),
      phase: event.phase,
      unnecessary: event.unnecessary,
      changeReasons: event.changeReasons.slice(0, 4),
      interactionLabel,
    };
    const nextSamples = [...this.componentSamples, sample];
    this.componentSamples =
      nextSamples.length > this.sampleLimit
        ? nextSamples.slice(nextSamples.length - this.sampleLimit)
        : nextSamples;

    if (event.timeMs >= slowRenderThresholdMs) {
      this.recordEvent({
        kind: "slow_render",
        title: `${event.componentName} (${sample.durationMs}ms)`,
        detail: interactionLabel
          ? `After ${interactionLabel} · ${event.phase}`
          : event.phase,
        durationMs: sample.durationMs,
        severity: event.timeMs >= 32 ? "danger" : "warning",
        route,
        timestamp,
      });
    } else {
      this.emit();
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
