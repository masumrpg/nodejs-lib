import { useMemo, useState } from "react";
import { formatBytes, formatMs, formatNumber } from "../../utils/format";
import { markScanIgnored } from "../../utils/scan-ignore";
import { IconAlert, IconGauge, IconReset } from "../icons";
import { Badge, fpsTone, HealthRing, Segmented, Sparkline, statusTone } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

function Metric(props: {
  label: string;
  value: string;
  sub?: string;
  tone?: "success" | "warning" | "danger" | "info";
  title?: string;
}) {
  markScanIgnored(props);
  const { label, value, sub, tone, title } = props;
  return (
    <div className="dt-metric" title={title}>
      <div className="dt-metric-label">{label}</div>
      <div className="dt-metric-value" data-tone={tone}>
        {value}
      </div>
      {sub ? <div className="dt-metric-sub">{sub}</div> : null}
    </div>
  );
}

const DELTA_LABELS: Record<string, string> = {
  score: "Score",
  fps: "FPS",
  avgFrameMs: "Avg ms",
  jankFrames: "Jank",
  longTaskCount: "Long tasks",
  totalRenders: "Renders",
  totalWasted: "Wasted",
  networkCount: "Requests",
  errorCount: "Errors",
};

export function OverviewTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const { api, theme, strings } = props;
  const { vitals, health, environment, resources, sessionDelta, routeState } =
    api;
  const [resourceSort, setResourceSort] = useState<"duration" | "size">(
    "duration",
  );
  const tone = statusTone(health.status);
  const lcpTone =
    vitals.lcpMs === null
      ? undefined
      : vitals.lcpMs <= 2500
        ? "success"
        : vitals.lcpMs <= 4000
          ? "warning"
          : "danger";
  const clsTone =
    vitals.clsScore === null
      ? undefined
      : vitals.clsScore <= 0.1
        ? "success"
        : vitals.clsScore <= 0.25
          ? "warning"
          : "danger";
  const inpTone =
    vitals.inpMs === null
      ? undefined
      : vitals.inpMs <= 200
        ? "success"
        : vitals.inpMs <= 500
          ? "warning"
          : "danger";
  const heapTone =
    vitals.heapUsedMb === null ||
    vitals.heapLimitMb === null ||
    vitals.heapLimitMb <= 0
      ? undefined
      : vitals.heapUsedMb / vitals.heapLimitMb > 0.85
        ? "danger"
        : undefined;
  const domTone =
    vitals.domNodeCount > 3000
      ? "warning"
      : vitals.domNodeCount > 6000
        ? "danger"
        : undefined;

  const topResources = useMemo(() => {
    return [...resources]
      .sort((a, b) =>
        resourceSort === "size"
          ? b.transferSize - a.transferSize
          : b.durationMs - a.durationMs,
      )
      .slice(0, 6);
  }, [resourceSort, resources]);

  const shortResourceName = (raw: string): string => {
    try {
      const parsed = new URL(
        raw,
        typeof window !== "undefined"
          ? window.location.origin
          : "http://localhost",
      );
      const parts = parsed.pathname.split("/").filter(Boolean);
      return parts[parts.length - 1] ?? parsed.pathname;
    } catch {
      return raw.slice(-36);
    }
  };

  return (
    <>
      <div
        className="dt-hero"
        data-tone={tone}
        style={
          { "--dt-tone": `var(--dt-color-${tone})` } as React.CSSProperties
        }
      >
        <HealthRing score={health.score} tone={tone} />
        <div className="dt-hero-info">
          <div className="dt-hero-title">{strings.overview.healthScore}</div>
          <div className="dt-hero-status" data-tone={tone}>
            <span className="dt-dot" />
            {strings.status[health.status]}
          </div>
          <div className="dt-hero-sub">
            {vitals.fps} FPS · {formatMs(vitals.avgFrameMs)} avg ·{" "}
            {vitals.jankFrames} jank
          </div>
        </div>
      </div>

      <div className="dt-sparkline-wrap">
        <div className="dt-sparkline-head">
          <span>{strings.overview.fpsTrend}</span>
          <span className="dt-num" data-tone={fpsTone(vitals.fps)}>
            {vitals.fps} FPS
          </span>
        </div>
        <Sparkline values={vitals.fpsHistory} />
      </div>

      <div className="dt-metrics">
        <Metric
          label={strings.overview.fps}
          value={String(vitals.fps)}
          sub={strings.overview.healthScore}
          tone={fpsTone(vitals.fps)}
        />
        <Metric
          label={strings.overview.avgFrame}
          value={formatMs(vitals.avgFrameMs)}
          sub={strings.overview.worstFrame}
          tone={
            vitals.avgFrameMs <= 16.7
              ? "success"
              : vitals.avgFrameMs <= 33
                ? "warning"
                : "danger"
          }
        />
        <Metric
          label={strings.overview.worstFrame}
          value={formatMs(vitals.worstFrameMs)}
          sub={`${vitals.severeDrops} severe drops`}
          tone={
            vitals.worstFrameMs <= 34
              ? "success"
              : vitals.worstFrameMs <= 60
                ? "warning"
                : "danger"
          }
        />
        <Metric
          label={strings.overview.jankFrames}
          value={formatNumber(vitals.jankFrames)}
          sub=">20ms frames"
          tone={
            vitals.jankFrames === 0
              ? "success"
              : vitals.jankFrames < 10
                ? "warning"
                : "danger"
          }
        />
        <Metric
          label={strings.overview.longTasks}
          value={formatNumber(vitals.longTaskCount)}
          sub={`${strings.overview.maxLongTask}: ${formatMs(vitals.maxLongTaskMs)}`}
          tone={
            vitals.longTaskCount === 0
              ? "success"
              : vitals.longTaskCount < 4
                ? "warning"
                : "danger"
          }
        />
        <Metric
          label={strings.overview.lcp}
          value={vitals.lcpMs === null ? "—" : formatMs(vitals.lcpMs)}
          sub="Largest Contentful Paint"
          tone={lcpTone}
        />
        <Metric
          label={strings.overview.cls}
          value={vitals.clsScore === null ? "—" : vitals.clsScore.toFixed(3)}
          sub="Cumulative Layout Shift"
          tone={clsTone}
        />
        <Metric
          label={strings.overview.inp}
          value={vitals.inpMs === null ? "—" : formatMs(vitals.inpMs)}
          sub="Interaction to Next Paint"
          tone={inpTone}
        />
        <Metric
          label={strings.overview.heap}
          value={vitals.heapUsedMb === null ? "—" : `${vitals.heapUsedMb} MB`}
          sub={
            vitals.heapLimitMb === null
              ? "Unavailable"
              : `/ ${vitals.heapLimitMb} MB`
          }
          tone={heapTone}
        />
        <Metric
          label={strings.overview.domNodes}
          value={formatNumber(vitals.domNodeCount)}
          sub="Document elements"
          tone={domTone}
        />
      </div>

      {/* Environment Card */}
      <div className="dt-card">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.overview.environment}</div>
          <Badge tone={environment.online ? "success" : "danger"}>
            {environment.online ? strings.status.online : strings.status.offline}
          </Badge>
        </div>
        <div className="dt-kv-grid">
          <span>{strings.overview.reactVersion}</span>
          <span className="dt-mono">v{environment.reactVersion || "—"}</span>
          <span>{strings.overview.browser}</span>
          <span>{environment.browser}</span>
          <span>{strings.overview.viewport}</span>
          <span className="dt-mono">
            {environment.viewportWidth}x{environment.viewportHeight} @{" "}
            {environment.dpr}x
          </span>
          <span>{strings.overview.route}</span>
          <span className="dt-mono dt-wrap">
            {environment.route} ({environment.routerHint})
          </span>
        </div>
        {routeState.stores.length > 0 ? (
          <div style={{ marginTop: 8 }}>
            <div className="dt-detail-block-title">
              {strings.overview.stores}
            </div>
            {routeState.stores.map((store) => (
              <div key={store.name} className="dt-store-row">
                <strong className="dt-mono">{store.name}</strong>
                <span className="dt-muted dt-mono dt-wrap">{store.preview}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Session Compare */}
      <div className="dt-card">
        <div className="dt-card-head">
          <div className="dt-section-title">
            {strings.overview.sessionCompare}
          </div>
          <div className="dt-inline-actions">
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              onClick={() => api.controls.saveBaseline()}
            >
              {strings.overview.saveBaseline}
            </button>
            {sessionDelta ? (
              <button
                type="button"
                className="dt-btn dt-btn-sm"
                onClick={api.controls.clearBaseline}
              >
                <IconReset size={11} />
                {strings.overview.clearBaseline}
              </button>
            ) : null}
          </div>
        </div>
        {sessionDelta ? (
          <div className="dt-delta-grid">
            {sessionDelta.metrics.map((m) => (
              <div
                key={m.key}
                className="dt-delta-pill"
                data-dir={m.direction}
              >
                <span className="dt-muted">{DELTA_LABELS[m.key] ?? m.key}</span>
                <span className="dt-num">
                  {m.before} → {m.after}{" "}
                  <strong>
                    ({m.delta > 0 ? `+${m.delta}` : m.delta})
                  </strong>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="dt-muted" style={{ fontSize: 11 }}>
            {strings.overview.noBaseline}
          </div>
        )}
      </div>

      {/* Slow Resources */}
      <div className="dt-card">
        <div className="dt-card-head">
          <div className="dt-section-title">
            {strings.overview.slowResources}
          </div>
          <Segmented
            ariaLabel={strings.overview.slowResources}
            value={resourceSort}
            onChange={setResourceSort}
            options={[
              { value: "duration", label: strings.overview.sortDuration },
              { value: "size", label: strings.overview.sortSize },
            ]}
          />
        </div>
        {topResources.length === 0 ? (
          <div className="dt-muted" style={{ fontSize: 11 }}>
            {strings.overview.noResources}
          </div>
        ) : (
          <div className="dt-list" style={{ gap: 4 }}>
            {topResources.map((res) => (
              <div key={res.id} className="dt-resource-row">
                <Badge tone={res.slow ? "warning" : "neutral"}>
                  {res.initiatorType}
                </Badge>
                <span className="dt-net-url" title={res.name}>
                  {shortResourceName(res.name)}
                </span>
                <span className="dt-num dt-muted" style={{ fontSize: 10 }}>
                  {formatBytes(res.transferSize)}
                </span>
                <span
                  className="dt-num"
                  style={{ fontSize: 10 }}
                  data-tone={res.slow ? "warning" : undefined}
                >
                  {formatMs(res.durationMs)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="dt-card">
        <div className="dt-card-head">
          <div className="dt-section-title">
            <IconGauge size={13} />
            {strings.overview.recommendations}
          </div>
          {health.status !== "optimal" ? (
            <span className="dt-badge" data-tone={tone}>
              <IconAlert size={11} />
              {strings.overview.issueCount(
                health.recommendations.filter((tip) => !tip.includes("healthy"))
                  .length,
              )}
            </span>
          ) : null}
        </div>
        <div className="dt-tips">
          {health.recommendations.map((tip, index) => {
            const lower = tip.toLowerCase();
            const tipTone =
              health.status === "optimal" || lower.includes("healthy")
                ? "success"
                : lower.includes("critically") ||
                    lower.includes("exceeds") ||
                    lower.includes("slow")
                  ? "danger"
                  : "warning";
            return (
              <div
                className="dt-tip"
                data-tone={tipTone}
                key={`${index}-${tip.slice(0, 24)}`}
              >
                <span className="dt-tip-dot" />
                <span>{tip}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="dt-subtle" style={{ fontSize: 10, textAlign: "center" }}>
        {strings.title} · {theme.colorScheme}
      </div>
    </>
  );
}
