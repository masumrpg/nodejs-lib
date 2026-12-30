import {
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { ComponentPerfStatus } from "../types";
import { markScanIgnored } from "../utils/scan-ignore";
import { IconCheck, IconChevron } from "./icons";

export function Badge(props: {
  tone?: "success" | "warning" | "danger" | "info" | "neutral";
  children: ReactNode;
}) {
  markScanIgnored(props);
  const { tone = "neutral", children } = props;
  return (
    <span className="dt-badge" data-tone={tone}>
      {children}
    </span>
  );
}

export function statusTone(
  status: ComponentPerfStatus,
): "success" | "warning" | "danger" {
  if (status === "optimal") return "success";
  if (status === "watch") return "warning";
  return "danger";
}

export function scoreTone(score: number): "success" | "warning" | "danger" {
  if (score >= 85) return "success";
  if (score >= 60) return "warning";
  return "danger";
}

export function fpsTone(fps: number): "success" | "warning" | "danger" {
  if (fps >= 55) return "success";
  if (fps >= 35) return "warning";
  return "danger";
}

export function IconButton(
  props: ButtonHTMLAttributes<HTMLButtonElement> & {
    label: string;
    active?: boolean;
    copied?: boolean;
    children: ReactNode;
  },
) {
  markScanIgnored(props);
  const { label, active, copied, children, ...rest } = props;
  return (
    <button
      type="button"
      className="dt-icon-btn"
      aria-label={label}
      title={label}
      data-active={active ? "true" : undefined}
      data-copied={copied ? "true" : undefined}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Switch(props: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  markScanIgnored(props);
  const { checked, onChange, label } = props;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="dt-switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function Segmented<T extends string>(props: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
}) {
  markScanIgnored(props);
  const { options, value, onChange, ariaLabel } = props;
  return (
    <div className="dt-segmented" role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="dt-seg-btn"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Select<T extends string>(props: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  markScanIgnored(props);
  const { value, options, onChange, ariaLabel } = props;
  const [open, setOpen] = useState(false);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    setActiveIndex(selectedIndex);
    const onPointerDown = (event: Event) => {
      const root = rootRef.current;
      if (!root) return;
      if (!event.composedPath().includes(root)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [open, selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const item = listRef.current?.children[activeIndex] as
      HTMLElement | undefined;
    item?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeIndex]);

  const commit = (index: number) => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    close(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((index) => (index + 1) % options.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      setActiveIndex((index) => (index - 1 + options.length) % options.length);
      return;
    }
    if (event.key === "Home" && open) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End" && open) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      if (!open) return;
      event.preventDefault();
      commit(activeIndex);
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === "Tab" && open) {
      setOpen(false);
    }
  };

  const selected = options[selectedIndex];

  return (
    <div className="dt-select-wrap" ref={rootRef}>
      <button
        type="button"
        ref={triggerRef}
        className="dt-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onKeyDown}
      >
        <span className="dt-select-value">{selected?.label ?? ""}</span>
        <IconChevron size={13} className="dt-select-chevron" />
      </button>
      {open ? (
        <div
          className="dt-select-menu"
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          ref={listRef}
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className="dt-select-option"
                data-active={index === activeIndex ? "true" : undefined}
                onPointerEnter={() => setActiveIndex(index)}
                onClick={() => commit(index)}
              >
                <span className="dt-select-option-label">{option.label}</span>
                {isSelected ? (
                  <IconCheck size={13} className="dt-select-check" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function Sparkline(props: { values: readonly number[] }) {
  markScanIgnored(props);
  const { values } = props;
  const width = 300;
  const height = 58;
  const padding = 4;
  const data = values.length >= 2 ? values : [values[0] ?? 60, values[0] ?? 60];
  const maxValue = Math.max(60, ...data);
  const points = data.map((value, index) => {
    const x =
      padding + (index / Math.max(1, data.length - 1)) * (width - padding * 2);
    const clamped = Math.max(0, Math.min(maxValue, value));
    const y = height - padding - (clamped / maxValue) * (height - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const areaPoints = `${padding},${height - padding} ${points.join(" ")} ${width - padding},${height - padding}`;
  return (
    <svg
      className="dt-sparkline"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="FPS trend"
    >
      <line
        className="dt-sparkline-grid"
        x1={padding}
        y1={height / 2}
        x2={width - padding}
        y2={height / 2}
      />
      <line
        className="dt-sparkline-grid"
        x1={padding}
        y1={padding}
        x2={width - padding}
        y2={padding}
      />
      <polygon className="dt-sparkline-area" points={areaPoints} />
      <polyline className="dt-sparkline-line" points={points.join(" ")} />
    </svg>
  );
}

export function EmptyState(props: {
  icon: ReactNode;
  title: string;
  hint: string;
}) {
  markScanIgnored(props);
  const { icon, title, hint } = props;
  return (
    <div className="dt-empty">
      <div className="dt-empty-icon">{icon}</div>
      <div className="dt-empty-title">{title}</div>
      <div className="dt-empty-hint">{hint}</div>
    </div>
  );
}

export function HealthRing(props: {
  score: number;
  tone: "success" | "warning" | "danger";
}) {
  markScanIgnored(props);
  const { score, tone } = props;
  return (
    <div
      className="dt-health-ring"
      data-tone={tone}
      style={
        {
          "--dt-score": score,
          "--dt-tone": `var(--dt-color-${tone})`,
        } as CSSProperties
      }
      role="img"
      aria-label={`Health score ${score} of 100`}
    >
      <div className="dt-health-value">
        <strong>{score}</strong>
        <span>/100</span>
      </div>
    </div>
  );
}
