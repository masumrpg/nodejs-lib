import { useRef, useState } from "react";
import {
  DEFAULT_BUDGETS,
  type DevToolsBudgets,
  type DevToolsSettings,
} from "../../types";
import { markScanIgnored } from "../../utils/scan-ignore";
import {
  IconCheck,
  IconDownload,
  IconReset,
  IconSparkles,
  IconTrash,
  IconUpload,
} from "../icons";
import { Segmented, Switch } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

const BUDGET_FIELDS: readonly {
  key: keyof DevToolsBudgets;
  label: string;
  step: number;
}[] = [
  { key: "minFps", label: "Min FPS", step: 1 },
  { key: "maxInpMs", label: "Max INP (ms)", step: 10 },
  { key: "maxCls", label: "Max CLS", step: 0.01 },
  { key: "maxRenderMs", label: "Max Render (ms)", step: 1 },
  { key: "maxSlowRequestMs", label: "Slow Req (ms)", step: 50 },
  { key: "maxLongTaskMs", label: "Long Task (ms)", step: 10 },
  { key: "maxDomNodes", label: "Max DOM nodes", step: 100 },
];

export function SettingsTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const {
    api,
    strings,
    shortcut,
    paletteShortcut,
    defaultBubble,
    resetSettings,
  } = props;
  const { settings, controls } = api;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [aiCopied, setAiCopied] = useState(false);
  const [importStatus, setImportStatus] = useState<{
    tone: "success" | "danger";
    text: string;
  } | null>(null);

  const toggleCollector = (
    key: keyof DevToolsSettings["collectors"],
    value: boolean,
  ) => {
    controls.updateSettings({
      collectors: { ...settings.collectors, [key]: value },
    });
  };

  const updateBudget = (key: keyof DevToolsBudgets, raw: string) => {
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return;
    controls.updateSettings({
      budgets: { ...settings.budgets, [key]: num },
    });
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    void file.text().then((text) => {
      const result = controls.importDiagnostics(text);
      setImportStatus(
        result.ok
          ? { tone: "success", text: strings.snapshot.importSuccess }
          : {
              tone: "danger",
              text: result.error ?? strings.snapshot.importFailed,
            },
      );
    });
  };

  const collectorsList: readonly {
    key: keyof DevToolsSettings["collectors"];
    title: string;
    hint: string;
  }[] = [
    {
      key: "vitals",
      title: strings.settings.vitals,
      hint: "FPS, frames, long tasks, Web Vitals, heap.",
    },
    {
      key: "components",
      title: strings.settings.components,
      hint: "react-scan render tracker + performance advisor.",
    },
    {
      key: "network",
      title: strings.settings.network,
      hint: "fetch/XHR metadata with redacted headers.",
    },
    {
      key: "resources",
      title: strings.settings.resources,
      hint: "PerformanceObserver JS, CSS, image & font timing.",
    },
    {
      key: "timeline",
      title: strings.settings.timeline,
      hint: "Unified chronological event & interaction stream.",
    },
    {
      key: "routes",
      title: strings.settings.routes,
      hint: "History + pluggable router/store adapters.",
    },
    {
      key: "console",
      title: strings.settings.console,
      hint: "console.log/warn/error + unhandled errors.",
    },
  ];

  return (
    <>
      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.appearance}</div>
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">{strings.settings.themeMode}</div>
          </div>
          <Segmented
            ariaLabel={strings.settings.themeMode}
            value={settings.themeMode}
            onChange={(themeMode) => controls.updateSettings({ themeMode })}
            options={[
              { value: "auto", label: strings.settings.auto },
              { value: "light", label: strings.settings.light },
              { value: "dark", label: strings.settings.dark },
            ]}
          />
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">
              {strings.settings.followHostTheme}
            </div>
            <div className="dt-setting-hint">
              {strings.settings.followHostThemeHint}
            </div>
          </div>
          <Switch
            label={strings.settings.followHostTheme}
            checked={settings.followHostTheme}
            onChange={(followHostTheme) =>
              controls.updateSettings({ followHostTheme })
            }
          />
        </div>
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.collectors}</div>
        </div>
        {collectorsList.map((item) => (
          <div className="dt-setting-row" key={item.key}>
            <div className="dt-setting-info">
              <div className="dt-setting-title">{item.title}</div>
              <div className="dt-setting-hint">{item.hint}</div>
            </div>
            <Switch
              label={item.title}
              checked={settings.collectors[item.key]}
              onChange={(value) => toggleCollector(item.key, value)}
            />
          </div>
        ))}
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">
            {strings.settings.consoleOptions}
          </div>
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">
              {strings.settings.groupRepeats}
            </div>
            <div className="dt-setting-hint">
              {strings.settings.groupRepeatsHint}
            </div>
          </div>
          <Switch
            label={strings.settings.groupRepeats}
            checked={settings.consoleGroupRepeats}
            onChange={(consoleGroupRepeats) =>
              controls.updateSettings({ consoleGroupRepeats })
            }
          />
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">
              {strings.settings.preserveOnNav}
            </div>
            <div className="dt-setting-hint">
              {strings.settings.preserveOnNavHint}
            </div>
          </div>
          <Switch
            label={strings.settings.preserveOnNav}
            checked={settings.consolePreserveOnNav}
            onChange={(consolePreserveOnNav) =>
              controls.updateSettings({ consolePreserveOnNav })
            }
          />
        </div>
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.a11yOptions}</div>
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">
              {strings.settings.a11yAutoScan}
            </div>
            <div className="dt-setting-hint">
              {strings.settings.a11yAutoScanHint}
            </div>
          </div>
          <Switch
            label={strings.settings.a11yAutoScan}
            checked={settings.a11yAutoScan}
            onChange={(a11yAutoScan) =>
              controls.updateSettings({ a11yAutoScan })
            }
          />
        </div>
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.budgets}</div>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={() =>
              controls.updateSettings({ budgets: { ...DEFAULT_BUDGETS } })
            }
          >
            <IconReset size={11} />
            {strings.settings.resetBudgets}
          </button>
        </div>
        <div className="dt-setting-hint" style={{ marginBottom: 8 }}>
          {strings.settings.budgetsHint}
        </div>
        <div className="dt-budget-grid">
          {BUDGET_FIELDS.map((field) => (
            <label className="dt-budget-item" key={field.key}>
              <span>{field.label}</span>
              <input
                type="number"
                step={field.step}
                min={field.step}
                className="dt-num-input"
                value={settings.budgets[field.key]}
                onChange={(event) => updateBudget(field.key, event.target.value)}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.diagnostics}</div>
        </div>
        <div className="dt-setting-hint" style={{ marginBottom: 10 }}>
          {strings.settings.diagnosticsHint}
        </div>
        <div className="dt-settings-footer">
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={() => {
              void controls.copyAiReport().then((ok) => {
                if (!ok) return;
                setAiCopied(true);
                window.setTimeout(() => setAiCopied(false), 1500);
              });
            }}
          >
            {aiCopied ? <IconCheck size={13} /> : <IconSparkles size={13} />}
            {aiCopied ? strings.actions.copied : strings.actions.copyAi}
          </button>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={() => controls.exportDiagnostics()}
          >
            <IconDownload size={13} />
            {strings.actions.exportJson}
          </button>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <IconUpload size={13} />
            {strings.actions.importJson}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: "none" }}
            onChange={(event) => {
              handleImportFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
        {importStatus ? (
          <div
            className="dt-tip"
            data-tone={importStatus.tone}
            style={{ marginTop: 8 }}
          >
            <span className="dt-tip-dot" />
            <span>{importStatus.text}</span>
          </div>
        ) : null}
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.overlays}</div>
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">{strings.settings.outlines}</div>
            <div className="dt-setting-hint">
              {strings.settings.outlinesHint}
            </div>
          </div>
          <Switch
            label={strings.settings.outlines}
            checked={settings.outlines}
            onChange={controls.setOutlines}
          />
        </div>
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.bubble}</div>
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">{strings.settings.position}</div>
          </div>
          <div className="dt-settings-controls">
            <Segmented
              ariaLabel={strings.settings.position}
              value={settings.bubble.side}
              onChange={(side) =>
                controls.updateSettings({
                  bubble: { ...settings.bubble, side },
                })
              }
              options={[
                { value: "left", label: strings.settings.left },
                { value: "right", label: strings.settings.right },
              ]}
            />
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              onClick={() => controls.updateSettings({ bubble: defaultBubble })}
              title={strings.settings.resetPosition}
            >
              <IconReset size={13} />
              {strings.settings.resetPosition}
            </button>
          </div>
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title">{strings.settings.shortcuts}</div>
            <div className="dt-setting-hint">
              {strings.settings.toggleShortcut}
            </div>
          </div>
          <div className="dt-settings-controls">
            {shortcut === false ? (
              <span className="dt-muted" style={{ fontSize: 11 }}>
                Disabled
              </span>
            ) : (
              <span className="dt-kbd">{shortcut}</span>
            )}
          </div>
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-hint">
              {strings.settings.paletteShortcut}
            </div>
          </div>
          <div className="dt-settings-controls">
            {paletteShortcut === false ? (
              <span className="dt-muted" style={{ fontSize: 11 }}>
                Disabled
              </span>
            ) : (
              <span className="dt-kbd">{paletteShortcut}</span>
            )}
          </div>
        </div>
      </div>

      <div className="dt-card dt-settings-section">
        <div className="dt-card-head">
          <div className="dt-section-title">{strings.settings.resetData}</div>
        </div>
        <div className="dt-setting-hint" style={{ marginBottom: 10 }}>
          {strings.settings.resetDataHint}
        </div>
        <div className="dt-settings-footer">
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={controls.reset}
          >
            <IconTrash size={13} />
            {strings.settings.resetData}
          </button>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={resetSettings}
          >
            <IconReset size={13} />
            {strings.settings.resetSettings}
          </button>
        </div>
      </div>
    </>
  );
}
