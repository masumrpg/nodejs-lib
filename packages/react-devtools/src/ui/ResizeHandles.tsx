import {
  useRef,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { markScanIgnored } from "../utils/scan-ignore";
import { clampPanelDimensions } from "../utils/storage-cleaner";

export type ResizeDirection =
  | "n"
  | "s"
  | "e"
  | "w"
  | "nw"
  | "ne"
  | "sw"
  | "se";

export interface ResizeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const DIRECTIONS: readonly ResizeDirection[] = [
  "n",
  "s",
  "e",
  "w",
  "nw",
  "ne",
  "sw",
  "se",
];

interface DragState {
  pointerId: number;
  dir: ResizeDirection;
  startX: number;
  startY: number;
  startRect: ResizeRect;
}

export function ResizeHandles(props: {
  panelRef: RefObject<HTMLElement | null>;
  resetLabel: string;
  onResizeStart: (rect: ResizeRect) => void;
  onResizeMove: (rect: ResizeRect) => void;
  onResizeEnd: (rect: ResizeRect) => void;
  onResetSize: () => void;
}) {
  markScanIgnored(props);
  const {
    panelRef,
    resetLabel,
    onResizeStart,
    onResizeMove,
    onResizeEnd,
    onResetSize,
  } = props;
  const dragRef = useRef<DragState | null>(null);
  const lastRectRef = useRef<ResizeRect | null>(null);

  const computeRect = (
    dir: ResizeDirection,
    startRect: ResizeRect,
    dx: number,
    dy: number,
  ): ResizeRect => {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;

    let rawW = startRect.width;
    let rawH = startRect.height;
    let left = startRect.left;
    let top = startRect.top;

    if (dir.includes("e")) rawW = startRect.width + dx;
    if (dir.includes("w")) rawW = startRect.width - dx;
    if (dir.includes("s")) rawH = startRect.height + dy;
    if (dir.includes("n")) rawH = startRect.height - dy;

    const clamped = clampPanelDimensions(rawW, rawH, vw, vh);

    if (dir.includes("w")) {
      left = startRect.left + (startRect.width - clamped.width);
    }
    if (dir.includes("n")) {
      top = startRect.top + (startRect.height - clamped.height);
    }

    left = Math.max(8, Math.min(Math.max(8, vw - clamped.width - 8), left));
    top = Math.max(8, Math.min(Math.max(8, vh - clamped.height - 8), top));

    return {
      left: Math.round(left),
      top: Math.round(top),
      width: clamped.width,
      height: clamped.height,
    };
  };

  const handlePointerDown = (
    dir: ResizeDirection,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const panel = panelRef.current;
    if (!panel) return;
    event.preventDefault();
    event.stopPropagation();
    const r = panel.getBoundingClientRect();
    const startRect: ResizeRect = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    };
    dragRef.current = {
      pointerId: event.pointerId,
      dir,
      startX: event.clientX,
      startY: event.clientY,
      startRect,
    };
    lastRectRef.current = startRect;
    onResizeStart(startRect);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore capture failure on unsupported pointers.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const next = computeRect(drag.dir, drag.startRect, dx, dy);
    lastRectRef.current = next;
    onResizeMove(next);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore release failure.
    }
    const finalRect = lastRectRef.current ?? drag.startRect;
    lastRectRef.current = null;
    onResizeEnd(finalRect);
  };

  return (
    <>
      {DIRECTIONS.map((dir) => (
        <div
          key={dir}
          className={`dt-resize-handle dt-resize-${dir}`}
          aria-hidden="true"
          title={resetLabel}
          onPointerDown={(event) => handlePointerDown(dir, event)}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          onDoubleClick={(event) => {
            event.stopPropagation();
            onResetSize();
          }}
        />
      ))}
    </>
  );
}
