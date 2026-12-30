import {
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { BubblePosition, DevToolsApi, DevToolsTheme } from "../types";
import type { DevToolsStrings } from "../core/i18n";
import { clamp } from "../utils/format";
import { fpsTone, scoreTone, statusTone } from "./primitives";
import { markScanIgnored } from "../utils/scan-ignore";

export interface HudBubbleProps {
  api: DevToolsApi;
  theme: DevToolsTheme;
  strings: DevToolsStrings;
  defaultVertical: "top" | "bottom";
  onPositionChange: (bubble: BubblePosition) => void;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  rectLeft: number;
  rectTop: number;
  width: number;
  height: number;
  moved: boolean;
}

export function HudBubble(props: HudBubbleProps) {
  markScanIgnored(props);
  const { api, theme, strings, defaultVertical, onPositionChange } = props;
  const { health, vitals, settings, controls } = api;
  const [dragPos, setDragPos] = useState<{ left: number; top: number } | null>(
    null,
  );
  const dragRef = useRef<DragState | null>(null);
  const tone = settings.paused ? "neutral" : statusTone(health.status);
  const unreadAlerts = api.alerts.filter((alert) => !alert.acknowledged).length;
  const bubble = settings.bubble;

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const target = event.currentTarget;
    const rect = target.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rectLeft: rect.left,
      rectTop: rect.top,
      width: rect.width,
      height: rect.height,
      moved: false,
    };
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // Ignore capture failures (older browsers).
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    const left = clamp(
      drag.rectLeft + dx,
      8,
      Math.max(8, window.innerWidth - drag.width - 8),
    );
    const top = clamp(
      drag.rectTop + dy,
      8,
      Math.max(8, window.innerHeight - drag.height - 8),
    );
    setDragPos({ left, top });
  };

  const finishDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release failures.
    }
    if (drag.moved && dragPos) {
      const side: BubblePosition["side"] =
        dragPos.left + drag.width / 2 < window.innerWidth / 2
          ? "left"
          : "right";
      onPositionChange({ side, top: Math.round(dragPos.top) });
      setDragPos(null);
      return;
    }
    setDragPos(null);
    controls.toggleOpen();
  };

  const handlePointerCancel = () => {
    dragRef.current = null;
    setDragPos(null);
  };

  const style: CSSProperties = dragPos
    ? { left: dragPos.left, top: dragPos.top, right: "auto", bottom: "auto" }
    : bubble.side === "left"
      ? { left: 20, right: "auto" }
      : { right: 20, left: "auto" };

  if (!dragPos) {
    if (bubble.top !== null) {
      style.top = bubble.top;
      style.bottom = "auto";
    } else if (defaultVertical === "top") {
      style.top = 20;
      style.bottom = "auto";
    } else {
      style.bottom = 20;
      style.top = "auto";
    }
  }

  const ringTone = scoreTone(health.score);
  const ringStyle = {
    "--dt-score": health.score,
    "--dt-tone": `var(--dt-color-${ringTone})`,
  } as CSSProperties;

  return (
    <button
      type="button"
      part="bubble"
      className="dt-bubble"
      data-dragging={dragPos ? "true" : undefined}
      data-tone={tone}
      style={{ ...style, ...ringStyle }}
      aria-label={`${strings.title}: ${strings.overview.healthScore} ${health.score}/100, ${vitals.fps} FPS. ${settings.open ? strings.actions.close : strings.status.live}`}
      title={`${strings.title} · ${health.score}/100 · ${vitals.fps} FPS (${theme.colorScheme})`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={handlePointerCancel}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          controls.toggleOpen();
        }
      }}
    >
      <span className="dt-bubble-ring" aria-hidden="true">
        <span className="dt-bubble-score">{health.score}</span>
      </span>
      <span className="dt-bubble-meta">
        <span className="dt-bubble-fps">
          <span className="dt-dot" data-paused={settings.paused} />
          <span>{vitals.fps}</span>
          {unreadAlerts > 0 ? (
            <span className="dt-bubble-alert-badge" title={`${unreadAlerts} alerts`}>
              {unreadAlerts}
            </span>
          ) : null}
        </span>
        <span className="dt-bubble-label" data-tone={fpsTone(vitals.fps)}>
          FPS
        </span>
      </span>
    </button>
  );
}
