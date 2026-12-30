import { useEffect, useMemo, useRef, useState } from "react";
import type { DevToolsStrings } from "../core/i18n";
import type { DevToolsApi, DevToolsTab } from "../types";
import { markScanIgnored } from "../utils/scan-ignore";
import { IconCommand, IconSearch } from "./icons";

interface PaletteItem {
  id: string;
  label: string;
  group: string;
  run: () => void;
}

export function CommandPalette(props: {
  api: DevToolsApi;
  strings: DevToolsStrings;
  tabs: readonly DevToolsTab[];
  onOpenAlerts: () => void;
  onClose: () => void;
}) {
  markScanIgnored(props);
  const { api, strings, tabs, onOpenAlerts, onClose } = props;
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const tabItems: PaletteItem[] = tabs.map((tab) => ({
      id: `tab-${tab}`,
      label: strings.tabs[tab],
      group: strings.palette.goToTab,
      run: () => {
        api.controls.setTab(tab);
        onClose();
      },
    }));

    const actions: PaletteItem[] = [
      {
        id: "act-pause",
        label: api.settings.paused
          ? strings.actions.resume
          : strings.actions.pause,
        group: strings.palette.action,
        run: () => {
          api.controls.togglePaused();
          onClose();
        },
      },
      {
        id: "act-outlines",
        label: strings.settings.outlines,
        group: strings.palette.action,
        run: () => {
          api.controls.toggleOutlines();
          onClose();
        },
      },
      {
        id: "act-ai",
        label: strings.actions.copyAi,
        group: strings.palette.action,
        run: () => {
          void api.controls.copyAiReport();
          onClose();
        },
      },
      {
        id: "act-export",
        label: strings.actions.exportJson,
        group: strings.palette.action,
        run: () => {
          api.controls.exportDiagnostics();
          onClose();
        },
      },
      {
        id: "act-baseline",
        label: strings.overview.saveBaseline,
        group: strings.palette.action,
        run: () => {
          api.controls.saveBaseline();
          onClose();
        },
      },
      {
        id: "act-a11y",
        label: strings.a11y.scanNow,
        group: strings.palette.action,
        run: () => {
          api.controls.scanA11y();
          api.controls.setTab("a11y");
          onClose();
        },
      },
      {
        id: "act-tree",
        label: `${strings.actions.refresh} ${strings.components.viewTree}`,
        group: strings.palette.action,
        run: () => {
          api.controls.refreshFiberTree();
          api.controls.setTab("components");
          onClose();
        },
      },
      {
        id: "act-alerts",
        label: strings.alerts.title,
        group: strings.palette.action,
        run: () => {
          onClose();
          onOpenAlerts();
        },
      },
      {
        id: "act-maximize",
        label: api.settings.panelSize.maximized
          ? strings.actions.restore
          : strings.actions.maximize,
        group: strings.palette.action,
        run: () => {
          api.controls.updateSettings({
            panelSize: {
              ...api.settings.panelSize,
              maximized: !api.settings.panelSize.maximized,
            },
          });
          onClose();
        },
      },
      {
        id: "act-reset-size",
        label: strings.actions.resetSize,
        group: strings.palette.action,
        run: () => {
          api.controls.updateSettings({
            panelSize: { width: null, height: null, maximized: false },
          });
          onClose();
        },
      },
      {
        id: "act-reset",
        label: strings.settings.resetData,
        group: strings.palette.action,
        run: () => {
          api.controls.reset();
          onClose();
        },
      },
    ];

    if (api.importedSession) {
      actions.unshift({
        id: "act-exit-snapshot",
        label: strings.actions.exitSnapshot,
        group: strings.palette.action,
        run: () => {
          api.controls.clearImportedSession();
          onClose();
        },
      });
    }

    return [...tabItems, ...actions];
  }, [api, onClose, onOpenAlerts, strings, tabs]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(needle) ||
        item.group.toLowerCase().includes(needle),
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  return (
    <div className="dt-drawer-backdrop" onClick={onClose}>
      <div
        className="dt-palette"
        role="dialog"
        aria-label={strings.actions.commandPalette}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dt-palette-input-row">
          <IconSearch size={14} />
          <input
            ref={inputRef}
            className="dt-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={strings.palette.placeholder}
            aria-label={strings.palette.placeholder}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((idx) =>
                  filtered.length === 0 ? 0 : (idx + 1) % filtered.length,
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((idx) =>
                  filtered.length === 0
                    ? 0
                    : (idx - 1 + filtered.length) % filtered.length,
                );
              } else if (event.key === "Enter") {
                event.preventDefault();
                filtered[activeIndex]?.run();
              } else if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                onClose();
              }
            }}
          />
          <IconCommand size={13} />
        </div>
        <div className="dt-palette-list">
          {filtered.length === 0 ? (
            <div className="dt-muted" style={{ padding: 12, fontSize: 11 }}>
              {strings.palette.empty}
            </div>
          ) : (
            filtered.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className="dt-palette-item"
                data-active={index === activeIndex}
                onPointerEnter={() => setActiveIndex(index)}
                onClick={item.run}
              >
                <span>{item.label}</span>
                <span className="dt-subtle" style={{ fontSize: 10 }}>
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
