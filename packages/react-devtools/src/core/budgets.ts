import {
  DEFAULT_THRESHOLDS,
  type DevToolsAlert,
  type DevToolsBudgets,
} from "../types";

const DEFAULT_COOLDOWN_MS = 10_000;

let nextAlertId = 1;

export interface BudgetAlertInput {
  metric: string;
  severity: "warning" | "danger";
  message: string;
  value: number;
  threshold: number;
  route: string;
  timestamp?: number;
}

export class AlertStore {
  private alerts: DevToolsAlert[] = [];
  private lastEmitted = new Map<string, number>();
  private listeners = new Set<() => void>();
  private limit: number;
  private cooldownMs: number;
  private onAlert?: (alert: DevToolsAlert) => void;

  constructor(options: {
    limit?: number;
    cooldownMs?: number;
    onAlert?: (alert: DevToolsAlert) => void;
  } = {}) {
    this.limit = options.limit ?? DEFAULT_THRESHOLDS.alertLimit;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    this.onAlert = options.onAlert;
  }

  getSnapshot = (): DevToolsAlert[] => this.alerts;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setOnAlert(callback?: (alert: DevToolsAlert) => void): void {
    this.onAlert = callback;
  }

  record(input: BudgetAlertInput): DevToolsAlert | null {
    const now = input.timestamp ?? Date.now();
    const prev = this.lastEmitted.get(input.metric);
    if (prev !== undefined && now - prev < this.cooldownMs) {
      return null;
    }
    this.lastEmitted.set(input.metric, now);
    const alert: DevToolsAlert = {
      id: nextAlertId++,
      metric: input.metric,
      severity: input.severity,
      message: input.message,
      value: Number(input.value.toFixed(2)),
      threshold: input.threshold,
      timestamp: now,
      route: input.route,
      acknowledged: false,
    };
    const next = [alert, ...this.alerts];
    this.alerts = next.length > this.limit ? next.slice(0, this.limit) : next;
    this.onAlert?.(alert);
    this.emit();
    return alert;
  }

  acknowledgeAll(): void {
    let changed = false;
    this.alerts = this.alerts.map((alert) => {
      if (alert.acknowledged) return alert;
      changed = true;
      return { ...alert, acknowledged: true };
    });
    if (changed) this.emit();
  }

  clear(): void {
    this.alerts = [];
    this.lastEmitted.clear();
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export function evaluateVitalsBudgets(
  vitals: {
    fps: number;
    inpMs: number | null;
    clsScore: number | null;
    maxLongTaskMs: number;
    domNodeCount: number;
  },
  budgets: DevToolsBudgets,
): Array<Omit<BudgetAlertInput, "route" | "timestamp">> {
  const breaches: Array<Omit<BudgetAlertInput, "route" | "timestamp">> = [];

  if (vitals.fps > 0 && vitals.fps < budgets.minFps) {
    breaches.push({
      metric: "fps",
      severity: vitals.fps < Math.max(20, budgets.minFps * 0.65) ? "danger" : "warning",
      message: `FPS dropped to ${vitals.fps} (budget >= ${budgets.minFps}).`,
      value: vitals.fps,
      threshold: budgets.minFps,
    });
  }
  if (vitals.inpMs !== null && vitals.inpMs > budgets.maxInpMs) {
    breaches.push({
      metric: "inp",
      severity: vitals.inpMs > budgets.maxInpMs * 2 ? "danger" : "warning",
      message: `INP reached ${vitals.inpMs}ms (budget <= ${budgets.maxInpMs}ms).`,
      value: vitals.inpMs,
      threshold: budgets.maxInpMs,
    });
  }
  if (vitals.clsScore !== null && vitals.clsScore > budgets.maxCls) {
    breaches.push({
      metric: "cls",
      severity: vitals.clsScore > budgets.maxCls * 2.5 ? "danger" : "warning",
      message: `CLS reached ${vitals.clsScore} (budget <= ${budgets.maxCls}).`,
      value: vitals.clsScore,
      threshold: budgets.maxCls,
    });
  }
  if (vitals.maxLongTaskMs > budgets.maxLongTaskMs) {
    breaches.push({
      metric: "longtask",
      severity:
        vitals.maxLongTaskMs > budgets.maxLongTaskMs * 2 ? "danger" : "warning",
      message: `Long task hit ${Math.round(vitals.maxLongTaskMs)}ms (budget <= ${budgets.maxLongTaskMs}ms).`,
      value: vitals.maxLongTaskMs,
      threshold: budgets.maxLongTaskMs,
    });
  }
  if (vitals.domNodeCount > budgets.maxDomNodes) {
    breaches.push({
      metric: "dom",
      severity:
        vitals.domNodeCount > budgets.maxDomNodes * 1.5 ? "danger" : "warning",
      message: `DOM nodes reached ${vitals.domNodeCount} (budget <= ${budgets.maxDomNodes}).`,
      value: vitals.domNodeCount,
      threshold: budgets.maxDomNodes,
    });
  }

  return breaches;
}
