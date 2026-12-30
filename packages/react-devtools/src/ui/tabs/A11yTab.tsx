import { useMemo, useState } from "react";
import type { A11yRuleId } from "../../types";
import { markScanIgnored } from "../../utils/scan-ignore";
import { IconA11y, IconEye, IconSearch } from "../icons";
import { Badge, EmptyState } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

type RuleFilter = "all" | A11yRuleId;

export function A11yTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const { api, strings } = props;
  const [filter, setFilter] = useState<RuleFilter>("all");
  const [activeIssueId, setActiveIssueId] = useState<number | null>(null);

  const filtered = useMemo(
    () =>
      api.a11yIssues.filter(
        (issue) => filter === "all" || issue.rule === filter,
      ),
    [api.a11yIssues, filter],
  );

  const ruleCounts = useMemo(() => {
    const map = new Map<A11yRuleId, number>();
    for (const issue of api.a11yIssues) {
      map.set(issue.rule, (map.get(issue.rule) ?? 0) + 1);
    }
    return map;
  }, [api.a11yIssues]);

  const rules: readonly RuleFilter[] = [
    "all",
    "button-name",
    "link-name",
    "img-alt",
    "input-label",
    "duplicate-id",
    "contrast",
  ];

  return (
    <>
      <div className="dt-toolbar">
        <div className="dt-toolbar-row">
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={() => {
              setActiveIssueId(null);
              api.controls.highlightElement(null);
              api.controls.scanA11y();
            }}
          >
            <IconSearch size={13} />
            {strings.a11y.scanNow}
          </button>
          {api.highlightRect ? (
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              onClick={() => {
                setActiveIssueId(null);
                api.controls.highlightElement(null);
              }}
            >
              {strings.a11y.clearHighlight}
            </button>
          ) : null}
          <span className="dt-count-label" style={{ marginLeft: "auto" }}>
            {strings.a11y.autoScan}:{" "}
            {api.settings.a11yAutoScan || api.settings.collectors.a11y
              ? "ON"
              : "OFF"}
          </span>
        </div>

        <div className="dt-level-filters dt-scroll-row" role="group" aria-label="A11y rule filter">
          {rules.map((rule) => {
            const count =
              rule === "all"
                ? api.a11yIssues.length
                : (ruleCounts.get(rule) ?? 0);
            return (
              <button
                key={rule}
                type="button"
                className="dt-level-filter"
                data-active={filter === rule}
                aria-pressed={filter === rule}
                onClick={() => setFilter(rule)}
              >
                {rule === "all" ? strings.a11y.allRules : rule}
                <span className="dt-level-count">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<IconA11y size={18} />}
          title={strings.a11y.empty}
          hint={strings.a11y.emptyHint}
        />
      ) : (
        <div className="dt-list">
          {filtered.map((issue) => {
            const isHighlighted = activeIssueId === issue.id;
            return (
              <div
                key={issue.id}
                className="dt-a11y-row"
                data-tone={issue.severity}
              >
                <div className="dt-comp-meta">
                  <Badge tone={issue.severity}>{issue.rule}</Badge>
                  <code className="dt-mono" style={{ fontSize: 10 }}>
                    {issue.selector}
                  </code>
                  {issue.contrastRatio !== undefined ? (
                    <span className="dt-badge" data-tone="warning">
                      {strings.a11y.contrast} {issue.contrastRatio}:1 /{" "}
                      {issue.requiredRatio}:1
                    </span>
                  ) : null}
                </div>
                <div style={{ fontSize: 11 }}>{issue.message}</div>
                {issue.snippet ? (
                  <pre className="dt-pre">{issue.snippet}</pre>
                ) : null}
                {issue.rect ? (
                  <div className="dt-inline-actions">
                    <button
                      type="button"
                      className="dt-btn dt-btn-sm"
                      data-active={isHighlighted}
                      onClick={() => {
                        if (isHighlighted) {
                          setActiveIssueId(null);
                          api.controls.highlightElement(null);
                        } else {
                          setActiveIssueId(issue.id);
                          api.controls.highlightElement(issue.rect ?? null);
                        }
                      }}
                    >
                      <IconEye size={12} />
                      {isHighlighted
                        ? strings.a11y.clearHighlight
                        : strings.a11y.highlight}
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
