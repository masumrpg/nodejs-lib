import { useMemo, useState } from "react";
import type {
  ComponentPerfRecord,
  ComponentPerfStatus,
  FiberTreeNode,
} from "../../types";
import { formatMs, formatTime } from "../../utils/format";
import { markScanIgnored } from "../../utils/scan-ignore";
import {
  IconAlert,
  IconChevron,
  IconEye,
  IconLayers,
  IconReset,
  IconSearch,
} from "../icons";
import { Badge, EmptyState, Segmented, Select, statusTone } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

type StatusFilter = "all" | ComponentPerfStatus;
type SortMode = "priority" | "slowest" | "wasted" | "renders";
type SubView = "advice" | "tree" | "timeline";

function sortRecords(
  records: ComponentPerfRecord[],
  mode: SortMode,
): ComponentPerfRecord[] {
  const weight: Record<ComponentPerfStatus, number> = {
    needs_optimization: 0,
    watch: 1,
    optimal: 2,
  };
  return [...records].sort((a, b) => {
    if (mode === "slowest") return b.maxTimeMs - a.maxTimeMs;
    if (mode === "wasted") return b.unnecessaryCount - a.unnecessaryCount;
    if (mode === "renders") return b.renderCount - a.renderCount;
    if (weight[a.status] !== weight[b.status])
      return weight[a.status] - weight[b.status];
    return b.maxTimeMs - a.maxTimeMs;
  });
}

function ComponentRow(props: {
  record: ComponentPerfRecord;
  strings: DefaultTabProps["strings"];
  expanded: boolean;
  onToggle: () => void;
}) {
  markScanIgnored(props);
  const { record, strings, expanded, onToggle } = props;
  const tone = statusTone(record.status);
  return (
    <div className="dt-comp" data-status={record.status} data-open={expanded}>
      <button
        type="button"
        className="dt-comp-head"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <IconChevron size={14} className="dt-comp-chevron" />
        <div className="dt-comp-main">
          <div className="dt-comp-name">{record.componentName}</div>
          <div className="dt-comp-meta">
            <Badge tone={tone}>{strings.status[record.status]}</Badge>
            <span>
              {record.lastPhase === "mount"
                ? strings.components.mount
                : strings.components.update}{" "}
              · {formatTime(record.lastRenderedAt)}
            </span>
          </div>
        </div>
        <div className="dt-comp-stats">
          <div className="dt-stat">
            <span className="dt-stat-label">{strings.components.renders}</span>
            <span className="dt-stat-value">{record.renderCount}</span>
          </div>
          <div className="dt-stat" data-hide-mobile="true">
            <span className="dt-stat-label">{strings.components.wasted}</span>
            <span
              className="dt-stat-value"
              data-warn={record.unnecessaryCount > 0}
            >
              {record.unnecessaryCount}
            </span>
          </div>
          <div className="dt-stat">
            <span className="dt-stat-label">{strings.components.max}</span>
            <span className="dt-stat-value" data-warn={record.maxTimeMs >= 10}>
              {formatMs(record.maxTimeMs)}
            </span>
          </div>
        </div>
      </button>
      {expanded ? (
        <div className="dt-comp-detail">
          <div className="dt-detail-grid">
            <div className="dt-detail-cell">
              <span className="dt-stat-label">{strings.components.avg}</span>
              <div className="dt-stat-value dt-num">
                {formatMs(record.avgTimeMs)}
              </div>
            </div>
            <div className="dt-detail-cell">
              <span className="dt-stat-label">{strings.components.max}</span>
              <div className="dt-stat-value dt-num">
                {formatMs(record.maxTimeMs)}
              </div>
            </div>
            <div className="dt-detail-cell">
              <span className="dt-stat-label">
                {strings.components.totalTime}
              </span>
              <div className="dt-stat-value dt-num">
                {formatMs(record.totalTimeMs)}
              </div>
            </div>
          </div>
          <div>
            <div className="dt-detail-block-title">
              {strings.components.reasons}
            </div>
            {record.lastChangeReasons.length > 0 ? (
              <div className="dt-chips">
                {record.lastChangeReasons.map((reason) => (
                  <span className="dt-chip" key={reason}>
                    {reason}
                  </span>
                ))}
              </div>
            ) : (
              <div className="dt-muted" style={{ fontSize: 11 }}>
                {strings.components.noReasons}
              </div>
            )}
          </div>
          <div>
            <div className="dt-detail-block-title">
              {strings.components.recommendations}
            </div>
            <ul className="dt-detail-tips">
              {record.recommendations.map((tip, index) => (
                <li key={`${index}-${tip.slice(0, 20)}`}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TreeBranch(props: {
  node: FiberTreeNode;
  selectedId: string | null;
  needle: string;
  onSelect: (id: string) => void;
}) {
  markScanIgnored(props);
  const { node, selectedId, needle, onSelect } = props;
  const selfMatch = !needle || node.name.toLowerCase().includes(needle);
  const childElements = node.children.map((child) => (
    <TreeBranch
      key={child.id}
      node={child}
      selectedId={selectedId}
      needle={needle}
      onSelect={onSelect}
    />
  ));
  return (
    <div>
      {selfMatch ? (
        <button
          type="button"
          className="dt-tree-node"
          data-selected={selectedId === node.id}
          style={{ paddingLeft: 8 + node.depth * 12 }}
          onClick={() => onSelect(node.id)}
        >
          <span className="dt-mono">&lt;{node.name}&gt;</span>
          <span className="dt-subtle" style={{ fontSize: 9 }}>
            {node.kind}
          </span>
        </button>
      ) : null}
      {childElements}
    </div>
  );
}

export function ComponentsTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const { api, strings } = props;
  const [subView, setSubView] = useState<SubView>("advice");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortMode>("priority");
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = api.components.filter((record) => {
      if (statusFilter !== "all" && record.status !== statusFilter)
        return false;
      if (needle && !record.componentName.toLowerCase().includes(needle))
        return false;
      return true;
    });
    return sortRecords(list, sort);
  }, [api.components, search, statusFilter, sort]);

  const filteredTimeline = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return [...api.componentTimeline].reverse().filter((sample) => {
      if (!needle) return true;
      return sample.componentName.toLowerCase().includes(needle);
    });
  }, [api.componentTimeline, search]);

  const needsOptimization = api.components.filter(
    (record) => record.status === "needs_optimization",
  ).length;

  const needle = search.trim().toLowerCase();

  return (
    <>
      <div className="dt-toolbar">
        <div className="dt-toolbar-row" style={{ justifyContent: "space-between" }}>
          <Segmented
            ariaLabel={strings.tabs.components}
            value={subView}
            onChange={(next) => {
              setSubView(next);
              if (next === "tree" && api.fiberTree.nodes.length === 0) {
                api.controls.refreshFiberTree();
              }
            }}
            options={[
              { value: "advice", label: strings.components.viewAdvice },
              { value: "tree", label: strings.components.viewTree },
              { value: "timeline", label: strings.components.viewTimeline },
            ]}
          />
          {subView === "tree" ? (
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              onClick={() => api.controls.refreshFiberTree()}
            >
              <IconReset size={12} />
              {strings.actions.refresh}
            </button>
          ) : (
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              data-active={api.settings.outlines}
              aria-pressed={api.settings.outlines}
              onClick={api.controls.toggleOutlines}
              title={strings.components.outlines}
            >
              <IconEye size={14} />
              {strings.components.outlines}
            </button>
          )}
        </div>

        <div className="dt-toolbar-row">
          <div className="dt-input-wrap">
            <IconSearch size={14} />
            <input
              className="dt-input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={strings.components.searchPlaceholder}
              aria-label={strings.components.searchPlaceholder}
            />
          </div>
          {subView === "advice" ? (
            <span className="dt-count-label">
              {filtered.length}/{api.components.length}
            </span>
          ) : null}
        </div>

        {subView === "advice" ? (
          <div className="dt-toolbar-row">
            <Select
              value={statusFilter}
              onChange={setStatusFilter}
              ariaLabel={strings.components.status}
              options={[
                { value: "all", label: strings.components.allStatuses },
                {
                  value: "needs_optimization",
                  label: strings.status.needs_optimization,
                },
                { value: "watch", label: strings.status.watch },
                { value: "optimal", label: strings.status.optimal },
              ]}
            />
            <Select
              value={sort}
              onChange={setSort}
              ariaLabel={strings.overview.topIssues}
              options={[
                { value: "priority", label: strings.components.sortPriority },
                { value: "slowest", label: strings.components.sortSlowest },
                { value: "wasted", label: strings.components.sortWasted },
                { value: "renders", label: strings.components.sortRenders },
              ]}
            />
          </div>
        ) : null}
      </div>

      {subView === "advice" ? (
        <>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<IconLayers size={18} />}
              title={strings.components.empty}
              hint={strings.components.emptyHint}
            />
          ) : (
            <div className="dt-list">
              {filtered.map((record) => (
                <ComponentRow
                  key={record.componentName}
                  record={record}
                  strings={strings}
                  expanded={expanded === record.componentName}
                  onToggle={() =>
                    setExpanded((current) =>
                      current === record.componentName
                        ? null
                        : record.componentName,
                    )
                  }
                />
              ))}
            </div>
          )}

          {needsOptimization > 0 ? (
            <div className="dt-tip" data-tone="warning">
              <span className="dt-tip-dot" />
              <span>
                {needsOptimization} component
                {needsOptimization === 1 ? " needs" : "s need"} optimization.
                Expand a row to see recommendations.
              </span>
            </div>
          ) : null}
          <div
            className="dt-subtle"
            style={{
              fontSize: 10,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <IconAlert size={11} />
            Powered by react-scan. Outlines highlight components while they
            re-render.
          </div>
        </>
      ) : null}

      {subView === "tree" ? (
        api.fiberTree.nodes.length === 0 ? (
          <EmptyState
            icon={<IconLayers size={18} />}
            title={strings.components.treeEmpty}
            hint={strings.components.treeEmptyHint}
          />
        ) : (
          <div className="dt-tree-layout">
            <div className="dt-tree-list">
              {api.fiberTree.nodes.map((node) => (
                <TreeBranch
                  key={node.id}
                  node={node}
                  selectedId={api.selectedFiber?.id ?? null}
                  needle={needle}
                  onSelect={(id) => api.controls.selectFiberNode(id)}
                />
              ))}
            </div>
            {api.fiberTree.truncated ? (
              <div className="dt-subtle" style={{ fontSize: 10 }}>
                {strings.components.truncated} ({api.fiberTree.totalNodes} nodes)
              </div>
            ) : null}
            {api.selectedFiber ? (
              <div className="dt-card">
                <div className="dt-card-head">
                  <div className="dt-section-title">
                    &lt;{api.selectedFiber.name}&gt;
                  </div>
                  <Badge tone="info">{api.selectedFiber.kind}</Badge>
                </div>
                <div className="dt-detail-block-title">
                  {strings.components.props}
                </div>
                {api.selectedFiber.props.length === 0 ? (
                  <div className="dt-muted" style={{ fontSize: 10 }}>—</div>
                ) : (
                  <pre className="dt-pre">
                    {api.selectedFiber.props
                      .map((p) => `${p.key}: ${p.preview}`)
                      .join("\n")}
                  </pre>
                )}
                <div className="dt-detail-block-title">
                  {strings.components.hooks}
                </div>
                {api.selectedFiber.hooks.length === 0 ? (
                  <div className="dt-muted" style={{ fontSize: 10 }}>—</div>
                ) : (
                  <pre className="dt-pre">
                    {api.selectedFiber.hooks
                      .map((h) => `${h.key}: ${h.preview}`)
                      .join("\n")}
                  </pre>
                )}
                <div className="dt-detail-block-title">
                  {strings.components.contexts}
                </div>
                {api.selectedFiber.contexts.length === 0 ? (
                  <div className="dt-muted" style={{ fontSize: 10 }}>—</div>
                ) : (
                  <pre className="dt-pre">
                    {api.selectedFiber.contexts
                      .map((c) => `${c.key}: ${c.preview}`)
                      .join("\n")}
                  </pre>
                )}
              </div>
            ) : null}
          </div>
        )
      ) : null}

      {subView === "timeline" ? (
        filteredTimeline.length === 0 ? (
          <EmptyState
            icon={<IconLayers size={18} />}
            title={strings.components.timelineEmpty}
            hint={strings.components.timelineEmptyHint}
          />
        ) : (
          <div className="dt-list">
            {filteredTimeline.slice(0, 80).map((sample) => (
              <div
                key={sample.id}
                className="dt-timeline-row"
                data-tone={
                  sample.durationMs >= 16
                    ? "danger"
                    : sample.unnecessary
                      ? "warning"
                      : "info"
                }
              >
                <span className="dt-console-time">
                  {formatTime(sample.timestamp)}
                </span>
                <div className="dt-timeline-main">
                  <div className="dt-comp-meta">
                    <strong className="dt-mono" style={{ fontSize: 11 }}>
                      {sample.componentName}
                    </strong>
                    <Badge
                      tone={
                        sample.durationMs >= 16
                          ? "danger"
                          : sample.unnecessary
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {formatMs(sample.durationMs)}
                    </Badge>
                    {sample.unnecessary ? (
                      <Badge tone="warning">{strings.components.wasted}</Badge>
                    ) : null}
                    {sample.interactionLabel ? (
                      <span className="dt-route-pill">
                        {strings.components.interaction}:{" "}
                        {sample.interactionLabel}
                      </span>
                    ) : null}
                  </div>
                  {sample.changeReasons.length > 0 ? (
                    <div className="dt-muted" style={{ fontSize: 10 }}>
                      {sample.changeReasons.join(", ")}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )
      ) : null}
    </>
  );
}
