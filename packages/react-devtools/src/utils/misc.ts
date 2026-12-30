import { useEffect, useRef } from "react";

export function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

export function useIsomorphicLayoutEffect(
  effect: () => void | (() => void),
  deps: readonly unknown[],
): void {
  const isClient = isBrowser();
  useEffect(
    () => {
      if (!isClient) return;
      return effect();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    isClient ? deps : [],
  );
}

export function useLatest<T>(value: T): { current: T } {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}

export function parseShortcut(shortcut: string): {
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
} | null {
  const parts = shortcut
    .split("+")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const key = parts[parts.length - 1];
  if (!key) return null;
  const modifiers = parts.slice(0, -1).map((part) => part.toLowerCase());
  return {
    ctrl: modifiers.includes("ctrl") || modifiers.includes("control"),
    meta:
      modifiers.includes("meta") ||
      modifiers.includes("cmd") ||
      modifiers.includes("command"),
    alt: modifiers.includes("alt") || modifiers.includes("option"),
    shift: modifiers.includes("shift"),
    key: key.toLowerCase(),
  };
}

export function matchesShortcut(
  event: KeyboardEvent,
  shortcut: string,
): boolean {
  const parsed = parseShortcut(shortcut);
  if (!parsed) return false;
  const eventKey = event.key.toLowerCase();
  if (eventKey !== parsed.key) return false;
  return (
    event.ctrlKey === parsed.ctrl &&
    event.metaKey === parsed.meta &&
    event.altKey === parsed.alt &&
    event.shiftKey === parsed.shift
  );
}
