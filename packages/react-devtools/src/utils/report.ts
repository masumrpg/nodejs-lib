import type {
  A11yIssue,
  ComponentPerfRecord,
  ConsoleEntry,
  DevToolsAlert,
  DevToolsHealth,
  EnvironmentSnapshot,
  NetworkEntry,
  PerfVitalsSnapshot,
  ResourceTimingEntry,
  TimelineEvent,
} from "../types";
import type { DevToolsStrings } from "../core/i18n";
import { redactHeaders, summarizeNetwork } from "../collectors/network-collector";
import { formatBytes, formatMs, formatTime } from "./format";

export interface ReportInput {
  vitals: PerfVitalsSnapshot;
  components: readonly ComponentPerfRecord[];
  logs: readonly ConsoleEntry[];
  health: DevToolsHealth;
  strings: DevToolsStrings;
  locale?: string;
  environment?: EnvironmentSnapshot;
  network?: readonly NetworkEntry[];
  resources?: readonly ResourceTimingEntry[];
  alerts?: readonly DevToolsAlert[];
  a11yIssues?: readonly A11yIssue[];
  timeline?: readonly TimelineEvent[];
}

export function buildReport(input: ReportInput): string {
  const { vitals, components, logs, health, strings } = input;
  const lines: string[] = [];
  lines.push(`# ${strings.report.title}`);
  lines.push("");
  lines.push(`${strings.report.generatedAt}: ${new Date().toISOString()}`);
  lines.push("");
  lines.push(`## ${strings.report.vitals}`);
  lines.push(
    `- Health score: **${health.score}/100** (${strings.status[health.status]})`,
  );
  lines.push(
    `- FPS: ${vitals.fps} (avg ${formatMs(vitals.avgFrameMs)}, worst ${formatMs(vitals.worstFrameMs)})`,
  );
  lines.push(
    `- Jank frames: ${vitals.jankFrames} / severe drops: ${vitals.severeDrops}`,
  );
  lines.push(
    `- Long tasks: ${vitals.longTaskCount} (max ${formatMs(vitals.maxLongTaskMs)})`,
  );
  lines.push(
    `- LCP: ${vitals.lcpMs !== null ? formatMs(vitals.lcpMs) : "—"} | CLS: ${vitals.clsScore ?? "—"} | INP: ${vitals.inpMs !== null ? formatMs(vitals.inpMs) : "—"}`,
  );
  lines.push(
    `- JS heap: ${vitals.heapUsedMb !== null ? `${vitals.heapUsedMb} MB` : "—"} | DOM nodes: ${vitals.domNodeCount}`,
  );
  lines.push("");
  lines.push(`## ${strings.report.components}`);
  const top = [...components]
    .sort((a, b) => {
      const weight = (record: ComponentPerfRecord) =>
        (record.status === "needs_optimization"
          ? 2
          : record.status === "watch"
            ? 1
            : 0) *
          1000 +
        record.maxTimeMs;
      return weight(b) - weight(a);
    })
    .slice(0, 8);
  if (top.length === 0) {
    lines.push(`- ${strings.report.none}`);
  } else {
    for (const record of top) {
      lines.push(
        `- **${record.componentName}** — ${record.renderCount} renders, ${record.unnecessaryCount} wasted, avg ${formatMs(record.avgTimeMs)}, max ${formatMs(record.maxTimeMs)} (${strings.status[record.status]})`,
      );
      for (const tip of record.recommendations.slice(0, 2)) {
        lines.push(`  - ${tip}`);
      }
    }
  }
  lines.push("");
  lines.push(`## ${strings.report.consoleErrors}`);
  const errors = logs.filter((entry) => entry.level === "error").slice(-10);
  if (errors.length === 0) {
    lines.push(`- ${strings.report.none}`);
  } else {
    for (const entry of errors) {
      lines.push(`- ${entry.text}`);
    }
  }
  lines.push("");
  lines.push(`## ${strings.overview.recommendations}`);
  for (const tip of health.recommendations) {
    lines.push(`- ${tip}`);
  }
  return lines.join("\n");
}

export function buildAiReport(input: ReportInput): string {
  const {
    vitals,
    components,
    logs,
    health,
    environment,
    network = [],
    resources = [],
    alerts = [],
    a11yIssues = [],
    timeline = [],
  } = input;
  const lines: string[] = [];
  lines.push("# React DevTools Diagnostics Report (AI / Issue Ready)");
  lines.push("");
  lines.push(`Generated: ${new Date().toISOString()}`);
  if (environment) {
    lines.push(
      `Env: React ${environment.reactVersion || "?"} | ${environment.browser} | ${environment.viewportWidth}x${environment.viewportHeight}@${environment.dpr}x | online=${environment.online} | route=${environment.route} (${environment.routerHint})`,
    );
  }
  lines.push(
    `Health: ${health.score}/100 (${health.status}) | FPS=${vitals.fps} avg=${formatMs(vitals.avgFrameMs)} worst=${formatMs(vitals.worstFrameMs)} jank=${vitals.jankFrames} longTasks=${vitals.longTaskCount}(max ${formatMs(vitals.maxLongTaskMs)}) LCP=${vitals.lcpMs !== null ? formatMs(vitals.lcpMs) : "-"} CLS=${vitals.clsScore ?? "-"} INP=${vitals.inpMs !== null ? formatMs(vitals.inpMs) : "-"} DOM=${vitals.domNodeCount} heap=${vitals.heapUsedMb !== null ? `${vitals.heapUsedMb}MB` : "-"}`,
  );
  lines.push("");

  lines.push("## Budget Alerts");
  if (alerts.length === 0) {
    lines.push("- None");
  } else {
    for (const alert of alerts.slice(0, 8)) {
      lines.push(
        `- [${alert.severity}] ${alert.metric}: ${alert.message} (${alert.route})`,
      );
    }
  }
  lines.push("");

  lines.push("## Top Components");
  const topComps = [...components]
    .filter((c) => c.status !== "optimal")
    .sort((a, b) => b.maxTimeMs - a.maxTimeMs)
    .slice(0, 8);
  if (topComps.length === 0) {
    lines.push("- None flagged");
  } else {
    for (const rec of topComps) {
      lines.push(
        `- ${rec.componentName}: ${rec.status} renders=${rec.renderCount} wasted=${rec.unnecessaryCount} avg=${formatMs(rec.avgTimeMs)} max=${formatMs(rec.maxTimeMs)} reasons=[${rec.lastChangeReasons.join(", ")}]`,
      );
    }
  }
  lines.push("");

  lines.push("## Network (Errors & Slow, Redacted)");
  const netSummary = summarizeNetwork(network);
  lines.push(
    `Summary: total=${netSummary.total} errors=${netSummary.errors} slow=${netSummary.slow} avg=${formatMs(netSummary.avgDurationMs)} size=${formatBytes(netSummary.totalBytes)}`,
  );
  const badNet = network
    .filter((e) => !e.ok || e.status >= 400 || e.error || e.slow)
    .slice(-10);
  if (badNet.length === 0) {
    lines.push("- None");
  } else {
    for (const entry of badNet) {
      const hdrKeys = Object.keys(redactHeaders(entry.headers));
      lines.push(
        `- ${entry.method} ${entry.status || "ERR"} ${formatMs(entry.durationMs)} ${entry.url}${entry.error ? ` (${entry.error})` : ""}${hdrKeys.length ? ` headers=[${hdrKeys.join(",")}]` : ""}`,
      );
    }
  }
  lines.push("");

  lines.push("## Slowest Resources");
  const slowRes = [...resources]
    .sort((a, b) => b.durationMs - a.durationMs)
    .slice(0, 5);
  if (slowRes.length === 0) {
    lines.push("- None");
  } else {
    for (const r of slowRes) {
      lines.push(
        `- [${r.initiatorType}] ${formatMs(r.durationMs)} ${formatBytes(r.transferSize)} ${r.name}`,
      );
    }
  }
  lines.push("");

  lines.push("## Console Errors");
  const errors = logs.filter((entry) => entry.level === "error").slice(-10);
  if (errors.length === 0) {
    lines.push("- None");
  } else {
    for (const entry of errors) {
      lines.push(
        `- [${entry.source}] ${entry.text}${entry.sourceName ? ` (${entry.sourceName})` : ""}`,
      );
    }
  }
  lines.push("");

  lines.push("## Accessibility Issues");
  if (a11yIssues.length === 0) {
    lines.push("- None recorded");
  } else {
    for (const issue of a11yIssues.slice(0, 10)) {
      lines.push(
        `- [${issue.severity}] ${issue.rule} @ ${issue.selector}: ${issue.message}`,
      );
    }
  }
  lines.push("");

  lines.push("## Recent Timeline");
  if (timeline.length === 0) {
    lines.push("- None");
  } else {
    for (const ev of timeline.slice(-12)) {
      lines.push(
        `- ${formatTime(ev.timestamp)} [${ev.kind}] ${ev.title}${ev.detail ? ` — ${ev.detail}` : ""}`,
      );
    }
  }
  return lines.join("\n");
}

export async function copyText(text: string): Promise<boolean> {
  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard &&
    navigator.clipboard.writeText
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ensureLocale(locale: string): string {
  return locale;
}
