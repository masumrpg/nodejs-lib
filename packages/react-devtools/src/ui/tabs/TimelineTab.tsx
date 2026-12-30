import { useMemo, useState } from "react";
import type { TimelineEventKind } from "../../types";
import { formatMs, formatTime } from "../../utils/format";
import { markScanIgnored } from "../../utils/scan-ignore";
import { IconTimeline } from "../icons";
import { Badge, EmptyState } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

type TimeFilter =
  | "all"
  | "longtask"
  | "fps_drop"
  | "slow_render"
  | "network"
  | "console_error"
  | "navigation"
  | "interaction"
  | "alert";

function matches(kind: TimelineEventKind, filter: TimeFilter): boolean {
  if (filter === "all") return true;
  if (filter === "network") {
    return kind === "network_error" || kind === "network_slow";
  }
  return kind === filter;
}

export function TimelineTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const { api, strings } = props;
  const [filter, setFilter] = useState<TimeFilter>("all");

  const filtered = useMemo(
    () =>
      [...api.timeline]
        .reverse()
        .filter((event) => matches(event.kind, filter)),
    [api.timeline, filter],
  );

  const filters: readonly { value: TimeFilter; label: string }[] = [
    { value: "all", label: strings.timeline.all },
    { value: "longtask", label: strings.timeline.longtask },
    { value: "fps_drop", label: strings.timeline.fps_drop },
    { value: "slow_render", label: strings.timeline.slow_render },
    { value: "network", label: strings.timeline.network },
    { value: "console_error", label: strings.timeline.console_error },
    { value: "navigation", label: strings.timeline.navigation },
    { value: "interaction", label: strings.timeline.interaction },
    { value: "alert", label: strings.timeline.alert },
  ];

  const maxDuration = Math.max(
    50,
    ...filtered.map((event) => event.durationMs ?? 0),
  );

  return (
    <>
      <div className="dt-level-filters dt-scroll-row" role="group" aria-label="Timeline filter">
        {filters.map((item) => (
          <button
            key={item.value}
            type="button"
            className="dt-level-filter"
            data-active={filter === item.value}
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<IconTimeline size={18} />}
          title={strings.timeline.empty}
          hint={strings.timeline.emptyHint}
        />
      ) : (
        <div className="dt-list">
          {filtered.map((event) => {
            const widthPct = event.durationMs
              ? Math.min(100, Math.max(6, (event.durationMs / maxDuration) * 100))
              : 0;
            const tone =
              event.severity === "danger"
                ? "danger"
                : event.severity === "warning"
                  ? "warning"
                  : "info";
            return (
              <div className="dt-timeline-row" data-tone={tone} key={event.id}>
                <div className="dt-timeline-time-col">
                  <span className="dt-console-time">
                    {formatTime(event.timestamp)}
                  </span>
                  <span className="dt-dot" aria-hidden="true" />
                </div>
                <div className="dt-timeline-main">
                  <div className="dt-comp-meta">
                    <Badge tone={tone}>{event.kind}</Badge>
                    {event.durationMs !== undefined ? (
                      <span className="dt-num dt-muted" style={{ fontSize: 10 }}>
                        {formatMs(event.durationMs)}
                      </span>
                    ) : null}
                    {event.route ? (
                      <span className="dt-route-pill" title={event.route}>
                        {event.route}
                      </span>
                    ) : null}
                  </div>
                  <div className="dt-timeline-title">{event.title}</div>
                  {event.detail ? (
                    <div className="dt-muted" style={{ fontSize: 11 }}>
                      {event.detail}
                    </div>
                  ) : null}
                  {widthPct > 0 ? (
                    <div className="dt-timeline-bar-track">
                      <div
                        className="dt-timeline-bar"
                        data-tone={tone}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
