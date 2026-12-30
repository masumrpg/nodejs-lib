import { useMemo, useState } from "react";
import {
  buildCurlCommand,
  summarizeNetwork,
} from "../../collectors/network-collector";
import type { NetworkEntry } from "../../types";
import { formatBytes, formatMs, formatTime } from "../../utils/format";
import { copyText } from "../../utils/report";
import { markScanIgnored } from "../../utils/scan-ignore";
import { IconCheck, IconChevron, IconCopy, IconNetwork, IconSearch, IconTrash } from "../icons";
import { EmptyState, IconButton } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

type NetFilter = "all" | "errors" | "slow" | "fetch" | "xhr";

function shortUrl(raw: string): string {
  try {
    const parsed = new URL(raw, typeof window !== "undefined" ? window.location.origin : "http://localhost");
    return `${parsed.pathname}${parsed.search}` || raw;
  } catch {
    return raw;
  }
}

export function NetworkTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const { api, strings } = props;
  const [filter, setFilter] = useState<NetFilter>("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const summary = useMemo(() => summarizeNetwork(api.network), [api.network]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return [...api.network].reverse().filter((entry) => {
      if (filter === "errors" && entry.ok && entry.status < 400 && !entry.error) {
        return false;
      }
      if (filter === "slow" && !entry.slow) return false;
      if (filter === "fetch" && entry.initiator !== "fetch") return false;
      if (filter === "xhr" && entry.initiator !== "xhr") return false;
      if (needle) {
        const hay = `${entry.method} ${entry.status} ${entry.url} ${entry.error ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [api.network, filter, search]);

  const copyValue = (key: string, value: string) => {
    void copyText(value).then((ok) => {
      if (!ok) return;
      setCopiedKey(key);
      window.setTimeout(
        () => setCopiedKey((cur) => (cur === key ? null : cur)),
        1400,
      );
    });
  };

  const filters: readonly { value: NetFilter; label: string; count: number }[] = [
    { value: "all", label: strings.network.all, count: summary.total },
    { value: "errors", label: strings.network.errors, count: summary.errors },
    { value: "slow", label: strings.network.slow, count: summary.slow },
    {
      value: "fetch",
      label: strings.network.fetch,
      count: api.network.filter((e) => e.initiator === "fetch").length,
    },
    {
      value: "xhr",
      label: strings.network.xhr,
      count: api.network.filter((e) => e.initiator === "xhr").length,
    },
  ];

  const statusToneFor = (entry: NetworkEntry): "success" | "warning" | "danger" => {
    if (!entry.ok || entry.status >= 400 || entry.error) return "danger";
    if (entry.slow) return "warning";
    return "success";
  };

  return (
    <>
      <div className="dt-mini-stats">
        <span>
          {strings.network.total}: <strong>{summary.total}</strong>
        </span>
        <span>
          {strings.network.errors}:{" "}
          <strong data-tone={summary.errors > 0 ? "danger" : undefined}>
            {summary.errors}
          </strong>
        </span>
        <span>
          {strings.network.avgLatency}:{" "}
          <strong>{formatMs(summary.avgDurationMs)}</strong>
        </span>
        <span>
          {strings.network.totalSize}:{" "}
          <strong>{formatBytes(summary.totalBytes)}</strong>
        </span>
      </div>

      <div className="dt-console-toolbar">
        <div className="dt-level-filters" role="group" aria-label="Network filter">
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
              <span className="dt-level-count">{item.count}</span>
            </button>
          ))}
        </div>
        <div className="dt-toolbar-row">
          <div className="dt-input-wrap">
            <IconSearch size={14} />
            <input
              className="dt-input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={strings.network.searchPlaceholder}
              aria-label={strings.network.searchPlaceholder}
            />
          </div>
          <IconButton
            label={strings.actions.clear}
            onClick={api.controls.reset}
            disabled={api.network.length === 0}
          >
            <IconTrash size={14} />
          </IconButton>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<IconNetwork size={18} />}
          title={strings.network.empty}
          hint={strings.network.emptyHint}
        />
      ) : (
        <div className="dt-list">
          {filtered.map((entry) => {
            const expanded = expandedId === entry.id;
            const tone = statusToneFor(entry);
            const headerEntries = Object.entries(entry.headers);
            return (
              <div
                key={entry.id}
                className="dt-net-entry"
                data-tone={tone}
                data-open={expanded}
              >
                <button
                  type="button"
                  className="dt-net-head"
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : entry.id)}
                >
                  <IconChevron size={12} className="dt-comp-chevron" />
                  <span className="dt-badge" data-tone={tone}>
                    {entry.status || "ERR"}
                  </span>
                  <span className="dt-net-method">{entry.method}</span>
                  <span className="dt-net-url" title={entry.url}>
                    {shortUrl(entry.url)}
                  </span>
                  <span
                    className="dt-net-dur dt-num"
                    data-warn={entry.slow ? "true" : undefined}
                  >
                    {formatMs(entry.durationMs)}
                  </span>
                </button>
                {expanded ? (
                  <div className="dt-comp-detail">
                    <div className="dt-kv-grid">
                      <span>URL</span>
                      <code className="dt-mono dt-wrap">{entry.url}</code>
                      <span>Type</span>
                      <span>
                        {entry.initiator.toUpperCase()} ·{" "}
                        {entry.contentType ?? "—"}
                      </span>
                      <span>Size</span>
                      <span>
                        {entry.sizeBytes !== null
                          ? formatBytes(entry.sizeBytes)
                          : "—"}
                      </span>
                      <span>Route</span>
                      <span className="dt-mono">
                        {entry.route} · {formatTime(entry.timestamp)}
                      </span>
                      {entry.error ? (
                        <>
                          <span>Error</span>
                          <span data-tone="danger">{entry.error}</span>
                        </>
                      ) : null}
                    </div>
                    {headerEntries.length > 0 ? (
                      <div>
                        <div className="dt-detail-block-title">
                          {strings.network.headers}
                        </div>
                        <pre className="dt-pre">
                          {headerEntries
                            .map(([k, v]) => `${k}: ${v}`)
                            .join("\n")}
                        </pre>
                      </div>
                    ) : null}
                    <div className="dt-inline-actions">
                      <button
                        type="button"
                        className="dt-btn dt-btn-sm"
                        onClick={() => copyValue(`url-${entry.id}`, entry.url)}
                      >
                        {copiedKey === `url-${entry.id}` ? (
                          <IconCheck size={12} />
                        ) : (
                          <IconCopy size={12} />
                        )}
                        {copiedKey === `url-${entry.id}`
                          ? strings.actions.copied
                          : strings.network.copyUrl}
                      </button>
                      <button
                        type="button"
                        className="dt-btn dt-btn-sm"
                        onClick={() =>
                          copyValue(
                            `curl-${entry.id}`,
                            buildCurlCommand(entry),
                          )
                        }
                      >
                        {copiedKey === `curl-${entry.id}` ? (
                          <IconCheck size={12} />
                        ) : (
                          <IconCopy size={12} />
                        )}
                        {copiedKey === `curl-${entry.id}`
                          ? strings.actions.copied
                          : strings.network.copyCurl}
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      <div className="dt-subtle" style={{ fontSize: 10 }}>
        {strings.network.redactedNote}
      </div>
    </>
  );
}
