type IgnoreScanFn = (node: unknown) => void;

let ignoreScanFn: IgnoreScanFn | null = null;
const pending = new Set<object>();

/**
 * React Scan tracks and outlines every component in the React tree by checking
 * whether a fiber's memoized props object is in its `ignoredProps` WeakSet.
 * Registering the real `ignoreScan` once react-scan loads and marking every
 * HUD component's props keeps the HUD out of outlines and render tracking.
 */
export function setScanIgnorer(fn: IgnoreScanFn): void {
  ignoreScanFn = fn;
  if (!fn) return;
  for (const node of pending) fn(node);
  pending.clear();
}

export function markScanIgnored(props: unknown): void {
  if (!props || typeof props !== "object") return;
  if (ignoreScanFn) {
    ignoreScanFn(props);
    return;
  }
  pending.add(props);
}
