import { useMemo, useState } from "react";
import type { ConsoleEntry, ConsoleLevel } from "../../types";
import { formatTime } from "../../utils/format";
import { copyText } from "../../utils/report";
import { markScanIgnored } from "../../utils/scan-ignore";
import {
  IconCheck,
  IconChevron,
  IconCopy,
  IconSearch,
  IconTerminal,
  IconTrash,
} from "../icons";
import { IconButton, Select } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

type FilterLevel = "all" | "errors" | "warnings" | "info" | "logs";

function matchesFilter(entry: ConsoleEntry, filter: FilterLevel): boolean {
  if (filter === "all") return true;
  if (filter === "errors") return entry.level === "error";
  if (filter === "warnings") return entry.level === "warn";
  if (filter === "info") return entry.level === "info";
  return entry.level === "log" || entry.level === "debug";
}

function levelLabel(level: ConsoleLevel): string {
  return level === "warn" ? "WARN" : level.toUpperCase();
}

function groupEntries(entries: readonly ConsoleEntry[]): ConsoleEntry[] {
  const out: ConsoleEntry[] = [];
  for (const entry of entries) {
    const prev = out[out.length - 1];
    if (
      prev &&
      prev.level === entry.level &&
      prev.text === entry.text &&
      prev.source === entry.source
    ) {
      out[out.length - 1] = {
        ...prev,
        count: (prev.count ?? 1) + (entry.count ?? 1),
        timestamp: entry.timestamp,
      };
    } else {
      out.push({ ...entry, count: entry.count ?? 1 });
    }
  }
  return out;
}

export function ConsoleTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const { api, strings } = props;
  const [filter, setFilter] = useState<FilterLevel>("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const counts = useMemo(() => {
    const result = {
      all: api.logs.length,
      errors: 0,
      warnings: 0,
      info: 0,
      logs: 0,
    };
    for (const entry of api.logs) {
      if (entry.level === "error") result.errors += 1;
      else if (entry.level === "warn") result.warnings += 1;
      else if (entry.level === "info") result.info += 1;
      else result.logs += 1;
    }
    return result;
  }, [api.logs]);

  const sourceOptions = useMemo(() => {
    const extra = new Set<string>();
    for (const entry of api.logs) {
      if (entry.sourceName) extra.add(entry.sourceName);
    }
    return [
      { value: "all", label: strings.console.allSources },
      { value: "console", label: "console" },
      { value: "error", label: "window.error" },
      { value: "rejection", label: "rejection" },
      ...Array.from(extra)
        .slice(0, 12)
        .map((src) => ({ value: `file:${src}`, label: src })),
    ];
  }, [api.logs, strings.console.allSources]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const list = api.logs.filter((entry) => {
      if (!matchesFilter(entry, filter)) return false;
      if (sourceFilter !== "all") {
        if (sourceFilter.startsWith("file:")) {
          if (entry.sourceName !== sourceFilter.slice(5)) return false;
        } else if (entry.source !== sourceFilter) {
          return false;
        }
      }
      if (needle && !entry.text.toLowerCase().includes(needle)) return false;
      return true;
    });
    return api.settings.consoleGroupRepeats ? groupEntries(list) : list;
  }, [api.logs, api.settings.consoleGroupRepeats, filter, search, sourceFilter]);

  const flashCopied = (id: number) => {
    setCopiedId(id);
    window.setTimeout(
      () => setCopiedId((current) => (current === id ? null : current)),
      1400,
    );
  };

  const handleCopyEntry = (entry: ConsoleEntry) => {
    const text = entry.stack ? `${entry.text}\n${entry.stack}` : entry.text;
    void copyText(text).then((ok) => {
      if (ok) flashCopied(entry.id);
    });
  };

  const handleCopyAll = () => {
    const text = filtered
      .map(
        (entry) =>
          `[${entry.level}]${(entry.count ?? 1) > 1 ? ` (x${entry.count})` : ""} ${entry.text}${entry.stack ? `\n${entry.stack}` : ""}`,
      )
      .join("\n");
    void copyText(text).then((ok) => {
      if (!ok) return;
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1400);
    });
  };

  const filters: readonly {
    value: FilterLevel;
    label: string;
    count: number;
  }[] = [
    { value: "all", label: strings.console.all, count: counts.all },
    { value: "errors", label: strings.console.errors, count: counts.errors },
    {
      value: "warnings",
      label: strings.console.warnings,
      count: counts.warnings,
    },
    { value: "info", label: strings.console.info, count: counts.info },
    { value: "logs", label: strings.console.logs, count: counts.logs },
  ];

  return (
    <>
      <div className="dt-console-toolbar">
        <div
          className="dt-level-filters"
          role="group"
          aria-label="Console level filter"
        >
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
              placeholder={strings.console.searchPlaceholder}
              aria-label={strings.console.searchPlaceholder}
            />
          </div>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            data-active={api.settings.consoleGroupRepeats}
            aria-pressed={api.settings.consoleGroupRepeats}
            onClick={() =>
              api.controls.updateSettings({
                consoleGroupRepeats: !api.settings.consoleGroupRepeats,
              })
            }
          >
            {strings.console.groupRepeats}
          </button>
          <IconButton
            label={copiedAll ? strings.console.copied : strings.console.copyAll}
            copied={copiedAll}
            onClick={handleCopyAll}
            disabled={filtered.length === 0}
          >
            {copiedAll ? <IconCheck size={14} /> : <IconCopy size={14} />}
          </IconButton>
          <IconButton
            label={strings.console.clear}
            onClick={api.controls.reset}
            disabled={api.logs.length === 0}
          >
            <IconTrash size={14} />
          </IconButton>
        </div>
        <div className="dt-toolbar-row">
          <Select
            value={sourceFilter}
            onChange={setSourceFilter}
            ariaLabel={strings.console.allSources}
            options={sourceOptions}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="dt-empty">
          <div className="dt-empty-icon">
            <IconTerminal size={18} />
          </div>
          <div className="dt-empty-title">{strings.console.empty}</div>
          <div className="dt-empty-hint">{strings.console.emptyHint}</div>
        </div>
      ) : (
        <div className="dt-console-list">
          {filtered.map((entry) => {
            const expanded = expandedId === entry.id;
            const detailText = entry.args.map((arg) => arg.detail).join("\n");
            const count = entry.count ?? 1;
            const stackLines = entry.stack
              ? entry.stack.split("\n").filter(Boolean)
              : [];
            return (
              <div
                className="dt-console-entry"
                data-level={entry.level}
                key={entry.id}
              >
                <div className="dt-console-row">
                  <span className="dt-console-time">
                    {formatTime(entry.timestamp)}
                  </span>
                  <button
                    type="button"
                    className="dt-console-main"
                    aria-expanded={expanded}
                    onClick={() => setExpandedId(expanded ? null : entry.id)}
                  >
                    <span className="dt-comp-meta">
                      <span
                        className="dt-badge"
                        data-tone={
                          entry.level === "error"
                            ? "danger"
                            : entry.level === "warn"
                              ? "warning"
                              : entry.level === "info"
                                ? "info"
                                : "neutral"
                        }
                      >
                        {levelLabel(entry.level)}
                      </span>
                      {count > 1 ? (
                        <span className="dt-repeat-pill">x{count}</span>
                      ) : null}
                      {entry.source !== "console" ? (
                        <span className="dt-console-source">
                          {entry.source}
                        </span>
                      ) : entry.sourceName ? (
                        <span className="dt-route-pill" title={entry.sourceName}>
                          {entry.sourceName}
                        </span>
                      ) : null}
                      {entry.route ? (
                        <span className="dt-route-pill" title={entry.route}>
                          {entry.route}
                        </span>
                      ) : null}
                      <IconChevron
                        size={11}
                        style={{
                          transform: expanded ? "rotate(90deg)" : undefined,
                          transition: "transform 120ms ease",
                        }}
                      />
                    </span>
                    <span className="dt-console-text">
                      {entry.text || "(empty)"}
                    </span>
                  </button>
                  <div className="dt-console-actions">
                    <IconButton
                      label={
                        copiedId === entry.id
                          ? strings.console.copied
                          : strings.actions.copy
                      }
                      copied={copiedId === entry.id}
                      onClick={() => handleCopyEntry(entry)}
                    >
                      {copiedId === entry.id ? (
                        <IconCheck size={13} />
                      ) : (
                        <IconCopy size={13} />
                      )}
                    </IconButton>
                  </div>
                </div>
                {expanded ? (
                  <div className="dt-console-detail">
                    {detailText ? (
                      <pre className="dt-pre">{detailText}</pre>
                    ) : null}
                    {stackLines.length > 0 ? (
                      <div className="dt-stack-box">
                        {stackLines.map((line, idx) => (
                          <div className="dt-stack-line" key={`${idx}-${line.slice(0, 12)}`}>
                            {line}
                          </div>
                        ))}
                      </div>
                    ) : null}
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
