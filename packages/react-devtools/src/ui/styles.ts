export const DEVTOOLS_STYLES = `
.dt-root {
  --dt-tabbar-h: 36px;
  position: fixed;
  inset: 0;
  pointer-events: none;
  font-family: var(--dt-font-sans);
  font-size: var(--dt-text-md);
  line-height: 1.45;
  color: var(--dt-color-text);
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.dt-root *,
.dt-root *::before,
.dt-root *::after {
  box-sizing: border-box;
}
:where(.dt-root) :where(button, input) {
  font: inherit;
  color: inherit;
}
.dt-root button {
  cursor: pointer;
}
.dt-root button:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}
.dt-root :focus-visible {
  outline: 2px solid var(--dt-color-accent);
  outline-offset: 2px;
}
.dt-root ::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.dt-root ::-webkit-scrollbar-thumb {
  background: var(--dt-color-border-strong);
  border-radius: 999px;
  border: 2px solid transparent;
  background-clip: padding-box;
}
.dt-root ::-webkit-scrollbar-track {
  background: transparent;
}

/* ---------- Shared smooth surfaces ---------- */
.dt-panel,
.dt-bubble,
.dt-brand-mark,
.dt-live-pill,
.dt-icon-btn,
.dt-tab,
.dt-card,
.dt-hero,
.dt-health-ring,
.dt-metric,
.dt-sparkline-wrap,
.dt-tip-dot,
.dt-input,
.dt-select-trigger,
.dt-select-option,
.dt-btn,
.dt-badge,
.dt-chip,
.dt-comp,
.dt-comp-head,
.dt-detail-cell,
.dt-level-filter,
.dt-console-entry,
.dt-console-row,
.dt-pre,
.dt-empty,
.dt-empty-icon,
.dt-switch,
.dt-switch::after,
.dt-segmented,
.dt-seg-btn {
  transition:
    background-color 180ms ease,
    color 180ms ease,
    box-shadow 180ms ease,
    opacity 180ms ease;
}

/* ---------- Bubble ---------- */
.dt-bubble {
  pointer-events: auto;
  position: fixed;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 13px 7px 8px;
  border: 0;
  border-radius: var(--dt-radius-lg);
  background: var(--dt-color-surface-raised);
  color: var(--dt-color-text);
  box-shadow: var(--dt-shadow-bubble);
  user-select: none;
  touch-action: none;
  cursor: grab;
  animation: dt-bubble-in 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.dt-bubble:hover {
  box-shadow: var(--dt-shadow-panel);
}
.dt-bubble:active {
  cursor: grabbing;
}
.dt-bubble[data-dragging="true"] {
  cursor: grabbing;
}
.dt-bubble-ring {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: var(--dt-tone-soft, var(--dt-color-surface-hover));
  color: var(--dt-tone, var(--dt-color-text));
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.dt-bubble-score {
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}
.dt-bubble-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.1;
  gap: 2px;
}
.dt-bubble-fps {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.dt-bubble-label {
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--dt-color-text-subtle);
}
.dt-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--dt-tone, var(--dt-color-success));
  flex-shrink: 0;
}
.dt-dot[data-paused="true"] {
  background: var(--dt-color-text-subtle);
}
[data-tone="success"] { --dt-tone: var(--dt-color-success); --dt-tone-soft: var(--dt-color-success-soft); }
[data-tone="warning"] { --dt-tone: var(--dt-color-warning); --dt-tone-soft: var(--dt-color-warning-soft); }
[data-tone="danger"] { --dt-tone: var(--dt-color-danger); --dt-tone-soft: var(--dt-color-danger-soft); }
[data-tone="info"] { --dt-tone: var(--dt-color-info); --dt-tone-soft: var(--dt-color-info-soft); }
[data-tone="accent"] { --dt-tone: var(--dt-color-accent); --dt-tone-soft: var(--dt-color-accent-soft); }
[data-tone="neutral"] { --dt-tone: var(--dt-color-text-muted); --dt-tone-soft: var(--dt-color-surface-hover); }

/* ---------- Panel ---------- */
.dt-panel {
  pointer-events: auto;
  position: fixed;
  width: min(440px, calc(100vw - 24px));
  max-height: min(720px, calc(100dvh - 96px));
  display: flex;
  flex-direction: column;
  border: 0;
  border-radius: var(--dt-radius-xl);
  background: var(--dt-color-background);
  color: var(--dt-color-text);
  box-shadow: var(--dt-shadow-panel);
  overflow: hidden;
  animation: dt-panel-in 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.dt-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 12px 10px 16px;
  border: 0;
  background: transparent;
}
.dt-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.dt-brand-mark {
  width: 30px;
  height: 30px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--dt-color-accent);
  color: var(--dt-color-accent-text);
  flex-shrink: 0;
}
.dt-title-wrap {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.dt-title {
  font-size: var(--dt-text-md);
  font-weight: 650;
  letter-spacing: -0.01em;
  white-space: nowrap;
}
.dt-subtitle {
  font-size: 10px;
  color: var(--dt-color-text-subtle);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.dt-header-right {
  display: flex;
  align-items: center;
  gap: 2px;
}
.dt-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  background: var(--dt-color-surface);
  font-size: 11px;
  font-weight: 500;
  color: var(--dt-color-text-muted);
  white-space: nowrap;
}
.dt-icon-btn {
  width: 30px;
  height: 30px;
  display: inline-grid;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--dt-color-text-muted);
}
.dt-icon-btn:hover {
  background: var(--dt-color-surface);
  color: var(--dt-color-text);
}
.dt-icon-btn:active {
  transform: scale(0.96);
}
.dt-icon-btn[data-active="true"] {
  background: var(--dt-color-accent-soft);
  color: var(--dt-color-text);
}
.dt-icon-btn[data-copied="true"] {
  color: var(--dt-color-success);
}

/* ---------- Tabs ---------- */
.dt-tabbar {
  display: flex;
  align-items: center;
  gap: 3px;
  margin: 0 12px 8px;
  padding: 4px;
  border: 0;
  border-radius: 16px;
  background: var(--dt-color-surface);
  overflow-x: auto;
  scrollbar-width: none;
}
.dt-tabbar::-webkit-scrollbar { display: none; }
.dt-tab {
  flex: 1 0 auto;
  height: var(--dt-tabbar-h);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 7px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--dt-color-text-muted);
  font-size: var(--dt-text-sm);
  font-weight: 550;
  line-height: 1;
  white-space: nowrap;
}
.dt-tab:hover {
  background: var(--dt-color-surface-hover);
  color: var(--dt-color-text);
}
.dt-tab:active {
  transform: scale(0.985);
}
.dt-tab[aria-selected="true"] {
  background: var(--dt-color-accent);
  color: var(--dt-color-accent-text);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.14);
}
.dt-tab svg {
  flex-shrink: 0;
}
.dt-tab-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  font-size: 9px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  background: var(--dt-color-surface-hover);
  color: var(--dt-color-text-muted);
}
.dt-tab-badge[data-tone="danger"] {
  background: var(--dt-color-danger-soft);
  color: var(--dt-color-danger);
}
.dt-tab-badge[data-tone="warning"] {
  background: var(--dt-color-warning-soft);
  color: var(--dt-color-warning);
}
.dt-tab[aria-selected="true"] .dt-tab-badge {
  background: var(--dt-color-accent-text);
  color: var(--dt-color-accent);
}
.dt-tab[aria-selected="true"] .dt-tab-badge[data-tone="danger"] {
  background: var(--dt-color-danger-soft);
  color: var(--dt-color-danger);
}
.dt-tab[aria-selected="true"] .dt-tab-badge[data-tone="warning"] {
  background: var(--dt-color-warning-soft);
  color: var(--dt-color-warning);
}

/* ---------- Panel body / layout ---------- */
.dt-panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: transparent;
}
.dt-panel-body > * {
  flex-shrink: 0;
  animation: dt-rise-in 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
}
.dt-card {
  border: 0;
  border-radius: var(--dt-radius-lg);
  background: var(--dt-color-surface);
  padding: 14px;
}
.dt-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}
.dt-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--dt-color-text-subtle);
}
.dt-muted { color: var(--dt-color-text-muted); }
.dt-subtle { color: var(--dt-color-text-subtle); }
.dt-mono {
  font-family: var(--dt-font-mono);
  font-variant-ligatures: none;
}
.dt-num { font-variant-numeric: tabular-nums; }

/* ---------- Hero / health ---------- */
.dt-hero {
  display: flex;
  align-items: center;
  gap: 14px;
  border: 0;
  border-radius: var(--dt-radius-lg);
  padding: 14px;
  background: var(--dt-color-surface);
}
.dt-health-ring {
  width: 62px;
  height: 62px;
  border: 0;
  border-radius: 16px;
  background: var(--dt-tone-soft, var(--dt-color-surface-hover));
  color: var(--dt-tone, var(--dt-color-text));
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.dt-health-value {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1;
}
.dt-health-value strong {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}
.dt-health-value span {
  font-size: 8px;
  font-weight: 650;
  letter-spacing: 0.06em;
  color: var(--dt-color-text-subtle);
  margin-top: 3px;
}
.dt-hero-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dt-hero-title {
  font-size: var(--dt-text-lg);
  font-weight: 650;
  letter-spacing: -0.015em;
}
.dt-hero-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--dt-text-sm);
  font-weight: 600;
  color: var(--dt-tone, var(--dt-color-text-muted));
}
.dt-hero-sub {
  font-size: 11px;
  color: var(--dt-color-text-muted);
}

/* ---------- Metrics ---------- */
.dt-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  border: 0;
  border-radius: 0;
  background: transparent;
  overflow: visible;
}
.dt-metric {
  border-radius: 14px;
  background: var(--dt-color-surface);
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt-metric-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--dt-color-text-subtle);
}
.dt-metric-value {
  font-size: 18px;
  font-weight: 650;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dt-metric-value[data-tone="danger"] { color: var(--dt-color-danger); }
.dt-metric-value[data-tone="warning"] { color: var(--dt-color-warning); }
.dt-metric-value[data-tone="success"] { color: var(--dt-color-success); }
.dt-metric-value[data-tone="info"] { color: var(--dt-color-info); }
.dt-metric-sub {
  font-size: 10px;
  color: var(--dt-color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dt-sparkline-wrap {
  border: 0;
  border-radius: var(--dt-radius-lg);
  background: var(--dt-color-surface);
  padding: 12px 14px 10px;
}
.dt-sparkline-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--dt-color-text-subtle);
}
.dt-sparkline-head > span:last-child {
  font-size: 11px;
  letter-spacing: 0;
  text-transform: none;
}
.dt-sparkline-head > span[data-tone="success"] { color: var(--dt-color-success); }
.dt-sparkline-head > span[data-tone="warning"] { color: var(--dt-color-warning); }
.dt-sparkline-head > span[data-tone="danger"] { color: var(--dt-color-danger); }
.dt-sparkline {
  display: block;
  width: 100%;
  height: 56px;
  overflow: visible;
}
.dt-sparkline-line {
  fill: none;
  stroke: var(--dt-color-accent);
  stroke-width: 1.9;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.dt-sparkline-area {
  fill: none;
  stroke: none;
}
.dt-sparkline-grid {
  stroke: var(--dt-color-border);
  stroke-width: 1;
  stroke-dasharray: 2 4;
}

/* ---------- Tips / recommendations ---------- */
.dt-tips {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dt-tip {
  display: flex;
  gap: 9px;
  align-items: flex-start;
  padding: 0;
  border: 0;
  font-size: var(--dt-text-sm);
  color: var(--dt-color-text-muted);
  line-height: 1.45;
}
.dt-tip-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  margin-top: 5px;
  background: var(--dt-tone, var(--dt-color-text-subtle));
  flex-shrink: 0;
}

/* ---------- Toolbar / controls ---------- */
.dt-toolbar {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dt-toolbar-row {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.dt-input-wrap {
  position: relative;
  flex: 1;
  min-width: 150px;
  display: flex;
  align-items: center;
}
.dt-input-wrap > svg {
  position: absolute;
  left: 11px;
  color: var(--dt-color-text-subtle);
  pointer-events: none;
}
.dt-input {
  width: 100%;
  height: 38px;
  padding: 0 12px 0 34px;
  border: 0;
  border-radius: 12px;
  background: var(--dt-color-surface);
  color: var(--dt-color-text);
  font-size: var(--dt-text-sm);
  outline: none;
}
.dt-input::placeholder { color: var(--dt-color-text-subtle); }
.dt-input:focus-visible {
  box-shadow: 0 0 0 2px var(--dt-color-background), 0 0 0 4px var(--dt-color-accent);
}
.dt-select-wrap {
  position: relative;
  flex: 0 0 auto;
}
.dt-select-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 34px;
  padding: 0 10px 0 12px;
  border: 0;
  border-radius: 10px;
  background: var(--dt-color-surface);
  color: var(--dt-color-text);
  font-size: var(--dt-text-sm);
  font-weight: 550;
  white-space: nowrap;
}
.dt-select-trigger:hover,
.dt-select-trigger[aria-expanded="true"] {
  background: var(--dt-color-surface-hover);
}
.dt-select-value {
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 160px;
}
.dt-select-chevron {
  color: var(--dt-color-text-subtle);
  transform: rotate(90deg);
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
  flex-shrink: 0;
}
.dt-select-trigger[aria-expanded="true"] .dt-select-chevron {
  transform: rotate(270deg);
}
.dt-select-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  min-width: 100%;
  width: max-content;
  max-width: min(260px, calc(100vw - 56px));
  padding: 5px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  border: 0;
  border-radius: 14px;
  background: var(--dt-color-surface-raised);
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.18), 0 2px 8px rgba(0, 0, 0, 0.08);
  animation: dt-pop-in 160ms cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top left;
}
.dt-select-option {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--dt-color-text-muted);
  font-size: var(--dt-text-sm);
  text-align: left;
  white-space: nowrap;
}
.dt-select-option:hover,
.dt-select-option[data-active="true"] {
  background: var(--dt-color-surface-hover);
  color: var(--dt-color-text);
}
.dt-select-option[aria-selected="true"] {
  color: var(--dt-color-text);
  font-weight: 600;
}
.dt-select-option-label {
  overflow: hidden;
  text-overflow: ellipsis;
}
.dt-select-check {
  color: var(--dt-color-text);
  flex-shrink: 0;
}
.dt-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: var(--dt-color-surface-hover);
  color: var(--dt-color-text);
  font-size: var(--dt-text-sm);
  font-weight: 550;
  white-space: nowrap;
}
.dt-btn:hover {
  background: var(--dt-color-border-strong);
}
.dt-btn:active {
  transform: scale(0.985);
}
.dt-btn[data-active="true"] {
  background: var(--dt-color-accent);
  color: var(--dt-color-accent-text);
}
.dt-btn[data-variant="danger"] {
  background: var(--dt-color-danger-soft);
  color: var(--dt-color-danger);
}
.dt-btn[data-variant="ghost"] {
  background: transparent;
  color: var(--dt-color-text-muted);
}
.dt-btn[data-variant="ghost"]:hover {
  background: var(--dt-color-surface-hover);
  color: var(--dt-color-text);
}
.dt-btn-sm { height: 32px; padding: 0 10px; font-size: 11px; }
.dt-kbd {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: var(--dt-color-background);
  font-family: var(--dt-font-mono);
  font-size: 10px;
  color: var(--dt-color-text-muted);
  white-space: nowrap;
}
.dt-count-label {
  font-size: 11px;
  color: var(--dt-color-text-muted);
  font-variant-numeric: tabular-nums;
}

/* ---------- Badges & chips ---------- */
.dt-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 650;
  white-space: nowrap;
}
.dt-badge[data-tone="success"] { background: var(--dt-color-success-soft); color: var(--dt-color-success); }
.dt-badge[data-tone="warning"] { background: var(--dt-color-warning-soft); color: var(--dt-color-warning); }
.dt-badge[data-tone="danger"] { background: var(--dt-color-danger-soft); color: var(--dt-color-danger); }
.dt-badge[data-tone="info"] { background: var(--dt-color-info-soft); color: var(--dt-color-info); }
.dt-badge[data-tone="neutral"] { background: var(--dt-color-surface-hover); color: var(--dt-color-text-muted); }
.dt-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.dt-chip {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  border: 0;
  border-radius: 8px;
  background: var(--dt-color-surface-hover);
  font-family: var(--dt-font-mono);
  font-size: 10px;
  color: var(--dt-color-text-muted);
}

/* ---------- Components tab ---------- */
.dt-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dt-comp {
  border: 0;
  border-radius: 15px;
  background: var(--dt-color-surface);
  overflow: hidden;
}
.dt-comp-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 12px;
  border: 0;
  background: transparent;
  text-align: left;
  color: inherit;
}
.dt-comp-head:hover { background: var(--dt-color-surface-hover); }
.dt-comp-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dt-comp-name {
  font-size: var(--dt-text-sm);
  font-weight: 650;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dt-comp-meta {
  font-size: 10px;
  color: var(--dt-color-text-subtle);
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.dt-comp-stats {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.dt-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.15;
}
.dt-stat-label {
  font-size: 9px;
  font-weight: 650;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--dt-color-text-subtle);
}
.dt-stat-value {
  font-size: var(--dt-text-sm);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.dt-stat-value[data-warn="true"] { color: var(--dt-color-warning); }
.dt-comp-chevron {
  color: var(--dt-color-text-subtle);
  flex-shrink: 0;
  transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
}
.dt-comp[data-open="true"] .dt-comp-chevron { transform: rotate(90deg); }
.dt-comp-detail {
  border: 0;
  margin: 0 8px 8px;
  padding: 12px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: var(--dt-color-background);
  animation: dt-fade-in 160ms ease;
}
.dt-detail-block-title {
  font-size: 10px;
  font-weight: 650;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--dt-color-text-subtle);
  margin-bottom: 5px;
}
.dt-detail-tips {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11px;
  color: var(--dt-color-text-muted);
}
.dt-detail-tips li {
  display: flex;
  gap: 6px;
}
.dt-detail-tips li::before {
  content: "";
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: var(--dt-color-text-subtle);
  margin-top: 6px;
  flex-shrink: 0;
}
.dt-detail-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.dt-detail-cell {
  border: 0;
  border-radius: 10px;
  background: var(--dt-color-surface);
  padding: 8px 10px;
  min-width: 0;
}
.dt-detail-cell .dt-stat-label { display: block; margin-bottom: 1px; }

/* ---------- Console ---------- */
.dt-console-toolbar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dt-level-filters {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.dt-level-filter {
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 10px;
  background: var(--dt-color-surface);
  color: var(--dt-color-text-muted);
  font-size: 11px;
  font-weight: 550;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.dt-level-filter:hover {
  background: var(--dt-color-surface-hover);
  color: var(--dt-color-text);
}
.dt-level-filter[data-active="true"] {
  background: var(--dt-color-accent);
  color: var(--dt-color-accent-text);
}
.dt-level-count {
  font-size: 9px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.dt-console-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dt-console-entry {
  border: 0;
  border-radius: 12px;
  background: var(--dt-color-surface);
  overflow: hidden;
}
.dt-console-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 10px;
}
.dt-console-row:hover { background: var(--dt-color-surface-hover); }
.dt-console-main {
  flex: 1;
  min-width: 0;
  border: 0;
  background: transparent;
  padding: 0;
  text-align: left;
  color: inherit;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dt-console-time {
  font-family: var(--dt-font-mono);
  font-size: 9px;
  color: var(--dt-color-text-subtle);
  flex-shrink: 0;
  margin-top: 2px;
}
.dt-console-text {
  font-family: var(--dt-font-mono);
  font-size: 11px;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--dt-color-text);
  line-height: 1.45;
}
.dt-console-entry[data-level="error"] .dt-console-text { color: var(--dt-color-danger); }
.dt-console-entry[data-level="warn"] .dt-console-text { color: var(--dt-color-warning); }
.dt-console-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}
.dt-console-detail {
  border: 0;
  margin: 0 8px 8px;
  padding: 10px;
  border-radius: 10px;
  background: var(--dt-color-background);
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: dt-fade-in 160ms ease;
}
.dt-pre {
  margin: 0;
  padding: 10px;
  border: 0;
  border-radius: 10px;
  background: var(--dt-color-code-background);
  color: var(--dt-color-text-muted);
  font-family: var(--dt-font-mono);
  font-size: 10px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 180px;
  overflow: auto;
}
.dt-console-source {
  font-size: 10px;
  color: var(--dt-color-text-subtle);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* ---------- Empty states ---------- */
.dt-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 5px;
  padding: 32px 18px;
  border: 0;
  border-radius: var(--dt-radius-lg);
  background: var(--dt-color-surface);
}
.dt-empty-icon {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: var(--dt-color-surface-hover);
  color: var(--dt-color-text-muted);
  margin-bottom: 4px;
}
.dt-empty-title {
  font-size: var(--dt-text-sm);
  font-weight: 650;
}
.dt-empty-hint {
  font-size: 11px;
  color: var(--dt-color-text-muted);
  max-width: 280px;
}

/* ---------- Settings ---------- */
.dt-settings-section {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.dt-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border: 0;
}
.dt-card-head + .dt-setting-row { padding-top: 0; }
.dt-setting-row:last-child { padding-bottom: 0; }
.dt-setting-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dt-setting-title {
  font-size: var(--dt-text-sm);
  font-weight: 600;
}
.dt-setting-hint {
  font-size: 10px;
  color: var(--dt-color-text-subtle);
  line-height: 1.45;
}
.dt-settings-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.dt-switch {
  position: relative;
  width: 42px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: var(--dt-color-surface-hover);
  flex-shrink: 0;
}
.dt-switch::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: var(--dt-color-surface-raised);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms ease;
}
.dt-switch[aria-checked="true"] {
  background: var(--dt-color-accent);
}
.dt-switch[aria-checked="true"]::after {
  transform: translateX(18px);
  background: var(--dt-color-accent-text);
}
.dt-segmented {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  border-radius: 12px;
  background: var(--dt-color-background);
}
.dt-seg-btn {
  height: 28px;
  padding: 0 12px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--dt-color-text-muted);
  font-size: 11px;
  font-weight: 550;
  white-space: nowrap;
}
.dt-seg-btn:hover { color: var(--dt-color-text); }
.dt-seg-btn[aria-pressed="true"] {
  background: var(--dt-color-surface-raised);
  color: var(--dt-color-text);
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}
.dt-settings-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* ---------- Error fallback ---------- */
.dt-error {
  pointer-events: auto;
  position: fixed;
  bottom: 20px;
  right: 20px;
  max-width: 320px;
  padding: 14px 16px;
  border: 0;
  border-radius: 16px;
  background: var(--dt-color-surface-raised);
  color: var(--dt-color-text);
  box-shadow: var(--dt-shadow-panel);
  font-size: var(--dt-text-sm);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

@keyframes dt-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes dt-rise-in {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes dt-panel-in {
  from { opacity: 0; transform: translateY(8px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes dt-bubble-in {
  from { opacity: 0; transform: scale(0.9); }
  to { opacity: 1; transform: scale(1); }
}
@keyframes dt-pop-in {
  from { opacity: 0; transform: translateY(-4px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

@media (max-width: 640px) {
  .dt-panel {
    left: 0 !important;
    right: 0 !important;
    top: auto !important;
    bottom: 0 !important;
    width: 100%;
    max-height: 88dvh;
    border-radius: var(--dt-radius-xl) var(--dt-radius-xl) 0 0;
  }
  .dt-tabbar { margin: 0 10px 8px; }
  .dt-tab {
    font-size: 11px;
  }
  .dt-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dt-comp-stats { gap: 7px; }
  .dt-comp-stats .dt-stat[data-hide-mobile="true"] { display: none; }
  .dt-detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .dt-setting-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 8px;
  }
  .dt-settings-controls { width: 100%; }
}

@media (max-width: 420px) {
  .dt-tabbar {
    padding: 3px;
    gap: 2px;
  }
  .dt-tab {
    padding: 0 5px;
    gap: 3px;
  }
}

@media (max-width: 380px) {
  .dt-tab svg {
    display: none;
  }
  .dt-tab {
    padding: 0 6px;
  }
  .dt-tab-badge {
    min-width: 15px;
    height: 15px;
    padding: 0 3px;
  }
}

/* ---------- v0.2.0 Extensions ---------- */
.dt-panel {
  max-height: min(720px, calc(100dvh - 104px));
}
.dt-panel-header {
  flex-shrink: 0;
}
.dt-brand {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
}
.dt-title,
.dt-subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
}
.dt-header-right {
  flex-shrink: 0;
}
.dt-header-right .dt-icon-btn {
  width: 28px;
  height: 28px;
}
.dt-live-pill {
  height: 26px;
  padding: 0 8px;
}
@media (max-width: 460px) {
  .dt-live-pill {
    display: none;
  }
}
.dt-tabbar {
  flex: 0 0 auto;
  min-height: calc(var(--dt-tabbar-h) + 8px);
  scroll-behavior: smooth;
  scroll-padding-inline: 6px;
  padding: 4px;
  border-radius: 14px;
}
.dt-tab {
  flex: 0 0 auto;
  min-width: 0;
  height: var(--dt-tabbar-h);
  padding: 0 10px;
  border-radius: 10px;
  white-space: nowrap;
}
.dt-snapshot-banner {
  flex-shrink: 0;
}
.dt-level-filter {
  white-space: nowrap;
  flex-shrink: 0;
}
.dt-scroll-row {
  flex-shrink: 0;
  overflow-x: auto;
  overflow-y: hidden;
  flex-wrap: nowrap;
  align-items: center;
  padding: 2px 0;
  min-height: 34px;
  scrollbar-width: none;
}
.dt-scroll-row::-webkit-scrollbar {
  display: none;
}
.dt-toolbar,
.dt-console-toolbar,
.dt-mini-stats {
  flex-shrink: 0;
}
.dt-bell-wrap {
  position: relative;
  display: inline-flex;
}
.dt-bell-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  background: var(--dt-color-danger);
  color: #ffffff;
  font-size: 9px;
  font-weight: 700;
  display: grid;
  place-items: center;
  pointer-events: none;
}
.dt-bubble-alert-badge {
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dt-color-danger);
  color: #ffffff;
  font-size: 9px;
  font-weight: 700;
  display: inline-grid;
  place-items: center;
}
.dt-snapshot-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 0 12px 8px;
  padding: 6px 10px;
  border-radius: var(--dt-radius-md);
  background: var(--dt-color-warning-soft);
  color: var(--dt-color-warning);
  font-size: 11px;
  font-weight: 600;
}
.dt-mini-stats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--dt-radius-md);
  background: var(--dt-color-surface);
  font-size: 11px;
  color: var(--dt-color-text-muted);
}
.dt-mini-stats strong {
  color: var(--dt-color-text);
  font-variant-numeric: tabular-nums;
}
.dt-mini-stats strong[data-tone="danger"] {
  color: var(--dt-color-danger);
}
.dt-net-entry {
  border: 0;
  border-radius: 14px;
  background: var(--dt-color-surface);
  overflow: hidden;
}
.dt-net-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  border: 0;
  background: transparent;
  text-align: left;
  font-size: 11px;
}
.dt-net-head:hover {
  background: var(--dt-color-surface-hover);
}
.dt-net-entry[data-open="true"] .dt-comp-chevron {
  transform: rotate(90deg);
}
.dt-net-method {
  font-family: var(--dt-font-mono);
  font-size: 10px;
  font-weight: 700;
  color: var(--dt-color-text-muted);
  flex-shrink: 0;
}
.dt-net-url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--dt-font-mono);
  font-size: 11px;
}
.dt-net-dur {
  font-size: 10px;
  font-weight: 600;
  flex-shrink: 0;
  color: var(--dt-color-text-muted);
}
.dt-net-dur[data-warn="true"] {
  color: var(--dt-color-warning);
}
.dt-kv-grid {
  display: grid;
  grid-template-columns: 78px minmax(0, 1fr);
  gap: 4px 8px;
  font-size: 11px;
  color: var(--dt-color-text-muted);
}
.dt-wrap {
  word-break: break-all;
}
.dt-inline-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.dt-timeline-row {
  display: grid;
  grid-template-columns: 50px minmax(0, 1fr);
  gap: 10px;
  padding: 10px 12px;
  border: 0;
  border-radius: 14px;
  background: var(--dt-color-surface);
  transition: background-color 180ms ease;
}
.dt-timeline-row:hover {
  background: var(--dt-color-surface-hover);
}
.dt-timeline-time-col {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding-top: 2px;
}
.dt-timeline-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.dt-timeline-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--dt-color-text);
  word-break: break-word;
  line-height: 1.35;
}
.dt-timeline-bar-track {
  height: 3px;
  border-radius: 999px;
  background: var(--dt-color-surface-hover);
  overflow: hidden;
  margin-top: 3px;
}
.dt-timeline-bar {
  height: 100%;
  border-radius: 999px;
  background: var(--dt-tone, var(--dt-color-info));
}
.dt-a11y-row,
.dt-alert-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 0;
  border-radius: 14px;
  background: var(--dt-color-surface);
  transition:
    background-color 180ms ease,
    opacity 180ms ease;
}
.dt-a11y-row:hover,
.dt-alert-row:hover {
  background: var(--dt-color-surface-hover);
}
.dt-alert-row[data-read="true"] {
  opacity: 0.6;
}
.dt-route-pill {
  font-family: var(--dt-font-mono);
  font-size: 10px;
  color: var(--dt-color-text-subtle);
  text-transform: none;
  letter-spacing: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 150px;
}
.dt-a11y-highlight {
  position: fixed;
  pointer-events: none;
  border: 2px solid var(--dt-color-danger);
  background: rgba(239, 68, 68, 0.14);
  border-radius: 4px;
  z-index: 2147483646;
}
.dt-store-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border-radius: var(--dt-radius-sm);
  background: var(--dt-color-surface-raised);
  font-size: 10px;
  margin-top: 4px;
}
.dt-resource-row {
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr) 54px 50px;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--dt-radius-sm);
  background: var(--dt-color-surface-raised);
}
.dt-resource-row > .dt-badge {
  justify-content: center;
}
.dt-resource-row > span:nth-child(3),
.dt-resource-row > span:nth-child(4) {
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.dt-delta-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}
.dt-delta-pill {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 8px;
  border-radius: var(--dt-radius-sm);
  background: var(--dt-color-surface-raised);
  font-size: 10px;
}
.dt-delta-pill[data-dir="improved"] strong {
  color: var(--dt-color-success);
}
.dt-delta-pill[data-dir="regressed"] strong {
  color: var(--dt-color-danger);
}
.dt-tree-layout {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dt-tree-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 220px;
  overflow-y: auto;
  padding: 4px;
  border-radius: var(--dt-radius-md);
  background: var(--dt-color-surface);
}
.dt-tree-node {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 4px 8px;
  border: 0;
  border-radius: var(--dt-radius-sm);
  background: transparent;
  font-size: 11px;
  text-align: left;
}
.dt-tree-node:hover {
  background: var(--dt-color-surface-hover);
}
.dt-tree-node[data-selected="true"] {
  background: var(--dt-color-accent-soft);
  color: var(--dt-color-text);
  font-weight: 600;
}
.dt-repeat-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 5px;
  border-radius: 999px;
  background: var(--dt-color-accent-soft);
  color: var(--dt-color-accent);
  font-size: 9px;
  font-weight: 700;
}
.dt-stack-box {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 9px;
  border-radius: var(--dt-radius-sm);
  background: var(--dt-color-code-bg);
  font-family: var(--dt-font-mono);
  font-size: 10px;
  overflow-x: auto;
}
.dt-stack-line {
  white-space: pre;
  color: var(--dt-color-text-muted);
}
.dt-budget-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.dt-budget-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
  color: var(--dt-color-text-muted);
  padding: 5px 8px;
  border-radius: var(--dt-radius-sm);
  background: var(--dt-color-surface-raised);
}
.dt-num-input {
  width: 66px;
  padding: 3px 6px;
  border: 1px solid var(--dt-color-border);
  border-radius: var(--dt-radius-sm);
  background: var(--dt-color-background);
  color: var(--dt-color-text);
  font-family: var(--dt-font-mono);
  font-size: 11px;
  text-align: right;
}
.dt-drawer-backdrop {
  position: absolute;
  inset: 0;
  background: var(--dt-color-overlay);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 16px 12px;
  z-index: 20;
}
.dt-drawer {
  width: 100%;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  border-radius: var(--dt-radius-lg);
  background: var(--dt-color-background);
  box-shadow: var(--dt-shadow-panel);
  overflow: hidden;
}
.dt-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--dt-color-border);
}
.dt-drawer-body {
  padding: 10px 12px;
  overflow-y: auto;
  max-height: 460px;
}
.dt-palette {
  width: 100%;
  border-radius: var(--dt-radius-lg);
  background: var(--dt-color-background);
  box-shadow: var(--dt-shadow-panel);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.dt-palette-input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--dt-color-border);
}
.dt-palette-input-row .dt-input {
  flex: 1;
  border: 0;
  background: transparent;
  padding: 2px 0;
  outline: none;
}
.dt-palette-list {
  display: flex;
  flex-direction: column;
  max-height: 300px;
  overflow-y: auto;
  padding: 6px;
  gap: 2px;
}
.dt-palette-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: var(--dt-radius-sm);
  background: transparent;
  font-size: 12px;
  text-align: left;
}
.dt-palette-item[data-active="true"],
.dt-palette-item:hover {
  background: var(--dt-color-accent-soft);
  color: var(--dt-color-text);
}

/* ---------- Storage Cleaner & Resize Handles ---------- */
.dt-panel[data-resizing="true"] {
  transition: none;
  animation: none;
  user-select: none;
}
.dt-resize-handle {
  position: absolute;
  z-index: 30;
  touch-action: none;
  background: transparent;
}
.dt-resize-n { top: 0; left: 14px; right: 14px; height: 6px; cursor: ns-resize; }
.dt-resize-s { bottom: 0; left: 14px; right: 14px; height: 6px; cursor: ns-resize; }
.dt-resize-e { right: 0; top: 14px; bottom: 14px; width: 6px; cursor: ew-resize; }
.dt-resize-w { left: 0; top: 14px; bottom: 14px; width: 6px; cursor: ew-resize; }
.dt-resize-nw { top: 0; left: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.dt-resize-ne { top: 0; right: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.dt-resize-sw { bottom: 0; left: 0; width: 14px; height: 14px; cursor: nesw-resize; }
.dt-resize-se { bottom: 0; right: 0; width: 14px; height: 14px; cursor: nwse-resize; }
.dt-resize-handle:hover::after {
  content: "";
  position: absolute;
  inset: 2px;
  border-radius: 999px;
  background: var(--dt-color-accent);
  opacity: 0.25;
}
.dt-btn[data-confirm="true"] {
  background: var(--dt-color-danger);
  color: #ffffff;
}
.dt-storage-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: 0;
  border-radius: 10px;
  background: var(--dt-color-surface-raised);
}
.dt-storage-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dt-storage-key {
  font-size: 11px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dt-storage-val {
  font-size: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@media (max-width: 640px) {
  .dt-resize-handle {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .dt-root *,
  .dt-root *::before,
  .dt-root *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
`;
