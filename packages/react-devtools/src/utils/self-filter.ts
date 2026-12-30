const INTERNAL_URL_PATTERNS = [
  "react-devtools",
  "react-scan",
  "masumdev-devtools",
  "masumdev%2freact-devtools",
] as const;

const INTERNAL_STACK_PATTERNS = [
  "packages/react-devtools/src/",
  "packages/react-devtools/dist/",
  "@masumdev/react-devtools",
  "node_modules/react-scan",
  "react-scan/dist/",
] as const;

const INTERNAL_COMPONENT_PREFIXES = [
  "DevTools",
  "MasumDevTools",
  "ReactScan",
  "Hud",
  "Anonymous",
  "Suspense",
  "ErrorBoundary",
] as const;

const INTERNAL_COMPONENT_NAMES = new Set<string>([
  "OverviewTab",
  "ComponentsTab",
  "NetworkTab",
  "TimelineTab",
  "StorageTab",
  "A11yTab",
  "ConsoleTab",
  "SettingsTab",
  "AlertsDrawer",
  "CommandPalette",
  "ResizeHandles",
  "Badge",
  "IconButton",
  "Switch",
  "Segmented",
  "Select",
  "Sparkline",
  "EmptyState",
  "HealthRing",
  "TreeBranch",
  "ComponentRow",
  "IconGauge",
  "IconLayers",
  "IconTerminal",
  "IconSettings",
  "IconPlay",
  "IconPause",
  "IconReset",
  "IconCopy",
  "IconCheck",
  "IconClose",
  "IconSearch",
  "IconChevron",
  "IconEye",
  "IconTrash",
  "IconAlert",
  "IconActivity",
  "IconMove",
  "IconNetwork",
  "IconTimeline",
  "IconA11y",
  "IconBell",
  "IconCommand",
  "IconDownload",
  "IconUpload",
  "IconSparkles",
]);

export const INTERNAL_DOM_SELECTOR =
  "[data-masumdev-devtools], [data-react-scan], #react-scan-toolbar-root, #react-scan-root";

export function isDevToolsInternalUrl(url: string): boolean {
  if (!url) return false;
  const lower = url.toLowerCase();
  return INTERNAL_URL_PATTERNS.some((pattern) => lower.includes(pattern));
}

export function isDevToolsInternalStack(sourceOrStack?: string): boolean {
  if (!sourceOrStack) return false;
  const normalized = sourceOrStack.replace(/\\/g, "/").toLowerCase();
  return INTERNAL_STACK_PATTERNS.some((pattern) =>
    normalized.includes(pattern),
  );
}

export function isDevToolsComponentName(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length < 2) return true;
  if (INTERNAL_COMPONENT_NAMES.has(trimmed)) return true;
  return INTERNAL_COMPONENT_PREFIXES.some((prefix) =>
    trimmed.startsWith(prefix),
  );
}

export function isDevToolsInternalDomNode(el: Element): boolean {
  if (typeof el.closest !== "function") return false;
  return Boolean(el.closest(INTERNAL_DOM_SELECTOR));
}
