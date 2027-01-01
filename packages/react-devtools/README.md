# @masumdev/react-devtools

A polished, dev-only in-app React DevTools HUD for web applications. Track FPS and Web Vitals, find unnecessary React renders with `react-scan`, capture console output, and get concrete optimization advice — all from a floating bubble that is completely stripped from production builds.

[![npm version](https://img.shields.io/npm/v/@masumdev/react-devtools.svg?style=flat-square&color=33CDCF)](https://www.npmjs.com/package/@masumdev/react-devtools)
[![npm downloads](https://img.shields.io/npm/dt/@masumdev/react-devtools.svg?style=flat-square&color=33CDCF)](https://www.npmjs.com/package/@masumdev/react-devtools)
[![License: MIT](https://img.shields.io/badge/License-MIT-33CDCF.svg?style=flat-square)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict_Zero_Any-3178c6.svg?style=flat-square)](https://www.typescriptlang.org/)
[![Built with Bun](https://img.shields.io/badge/Built_with-Bun-fbf0df.svg?style=flat-square)](https://bun.sh)

## Features

- ⚡ **Performance overview**: live FPS, frame-time history, jank/severe drop counts, long tasks, LCP, CLS, INP, JS heap, and DOM node count.
- 🧭 **Component render tracking**: bundled `react-scan@0.5.7` reports render counts, unnecessary renders, timing, and prop/state/context change reasons.
- 🩺 **Performance advisor**: health score (0–100) and prioritized, actionable recommendations for both page vitals and individual components.
- 🖥️ **Console & error capture**: searchable, filterable log stream with expandable serialized payloads, stack traces, unhandled errors, and promise rejections.
- 🎨 **Theme-aware by default**: Shadow DOM isolated UI with light/dark presets that automatically follow the host page's CSS variables (Tailwind/shadcn style), plus full customization via `theme`, `--dt-*` variables, `::part()`, slots, and render props.
- 🧩 **Headless option**: `useDevTools()` exposes the same live data and controls for building your own UI.
- 🧹 **Production-safe**: conditional exports, a no-op production stub, and Vite/Webpack helpers ensure neither the HUD nor `react-scan` is bundled in production.
- 🌐 **SSR-safe**: renders nothing on the server and only mounts the Shadow DOM host on the client.
- 🗣️ **Locales**: English (`en`) and Indonesian (`id`).
- 🪶 **Zero UI dependencies**: no Tailwind, icon library, or animation library required inside the HUD.

## Installation

```bash
bun add -D @masumdev/react-devtools
# or
npm install -D @masumdev/react-devtools
```

`react >= 18` and `react-dom >= 18` are peer dependencies.

## Quick start

Mount `<DevTools />` once near the root of your app:

```tsx
import { DevTools } from "@masumdev/react-devtools";

export function App() {
  return (
    <>
      <YourApp />
      <DevTools position="bottom-left" />
    </>
  );
}
```

During development you get a draggable bubble showing the health score, live FPS, and unacknowledged budget alert count. Click it (or press `Alt+Shift+D`) to open the HUD — press `Escape` or click outside the panel to close it automatically. Resize it smoothly from **all 4 edges or 4 corners** (double-click any handle to reset, or click **Maximize / Restore** in the header; size persists and clamps cleanly to the viewport, collapsing to full-width on mobile `<640px`). It features **8 horizontally scrollable tabs** (minimum 4 visible at once), plus an **Alerts Drawer** and **Command Palette** (`Alt+Shift+K`, or `Ctrl/Cmd+K` when focus is inside the HUD):

| Tab            | What it shows                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Overview**   | Health score, FPS trend, frame timing, jank, long tasks, Web Vitals, heap/DOM, Environment card, registered stores, Slow Resources, Session Compare |
| **Components** | `Advice` (react-scan render stats & recommendations), `Tree` (safe read-only Fiber inspector), and `Timeline` (per-component render history)      |
| **Network**    | `fetch` & `XHR` metadata (status, method, duration, size, route), filters (`Errors`/`Slow`/`Fetch`/`XHR`), Copy URL, and redacted Copy cURL      |
| **Timeline**   | Unified chronological stream of long tasks, FPS drops, slow renders, network errors/slow, console errors, navigation, interactions, and alerts    |
| **Storage**    | Manual-testing cleaner for Cookies (`HttpOnly` noted), `localStorage`, `sessionStorage`, IndexedDB, Cache API, and Service Workers with 2-step confirm, DevTools key preservation, and optional reload |
| **A11y**       | On-demand DOM quick audit (button/link names, image `alt`, labels, duplicate IDs, WCAG AA contrast ratio) with Shadow DOM element highlighting    |
| **Console**    | Filtered/searchable logs with source filter, grouped repeats (`xN`), route tags, expandable stack traces, and preserve-on-navigation toggle       |
| **Settings**   | Theme mode, host theme following, per-collector toggles, Console/A11y options, Performance Budgets, Export/Import JSON, Copy for AI, shortcuts    |

### Privacy & Redaction (Network / Export / AI Report)

- Captures **metadata only** (no request or response bodies are buffered or stored).
- Sensitive headers (`Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, `Proxy-Authorization`, `X-Auth-Token`) are automatically replaced with `[REDACTED]` in the UI, cURL export, diagnostics JSON, and AI reports.

### Router & State Adapters (Zero-Dependency)

```tsx
import {
  DevTools,
  createRouterAdapter,
  createStoreAdapter,
} from "@masumdev/react-devtools";

const cartAdapter = createStoreAdapter({
  name: "CartStore",
  getState: () => store.getState(),
  subscribe: (listener) => store.subscribe(listener),
});

<DevTools adapters={[cartAdapter]} routeProvider={() => pathname} />;
```

Also automatically probes read-only globals for Next.js (`__NEXT_DATA__`), Remix (`__remixContext`), and React Router (`__reactRouterVersion`), falling back to `window.location` + `history.pushState`/`replaceState`/`popstate`.

## Guaranteeing zero production bundle cost

The package ships three runtime entry points:

- `@masumdev/react-devtools` — conditional exports: resolves to the dev HUD under the `development` condition and to a tiny no-op stub under `production`.
- `@masumdev/react-devtools/dev` — the full HUD bundle (with `react-scan`).
- `@masumdev/react-devtools/prod` — a no-op `DevTools` returning `null` and an inert `useDevTools`.

### Vite

```ts
// vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { reactDevTools } from "@masumdev/react-devtools/vite";

export default defineConfig({
  plugins: [react(), reactDevTools()],
});
```

The plugin aliases the package to the no-op stub during `vite build` and to the full HUD during `vite dev`. It also works out of the box with Vite-based frameworks (React Router v7, Remix, TanStack Start, and Astro React islands).

To keep the HUD when running `vite build --mode development`:

```ts
reactDevTools({ enableInDevBuild: true });
```

### Next.js (Turbopack & Webpack) / Webpack

```ts
// next.config.ts
import { withReactDevTools } from "@masumdev/react-devtools/webpack";

export default withReactDevTools({
  reactStrictMode: true,
});
```

`withReactDevTools()` configures both `webpack(...)` and `turbopack.resolveAlias` (for Next.js 15/16+) so builds work cleanly under either bundler without triggering Turbopack's webpack-config error. Pass `{ turbopack: false }` to opt out of Turbopack aliasing, or `{ production: true | false }` to override detection.

For custom configs use `getReactDevToolsWebpackAlias(isProduction)` or `getReactDevToolsTurbopackAlias(isProduction)`.

### Rsbuild

```ts
// rsbuild.config.ts
import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import { reactDevToolsRsbuild } from "@masumdev/react-devtools/rsbuild";

export default defineConfig({
  plugins: [pluginReact(), reactDevToolsRsbuild()],
});
```

Supports single- and multi-environment Rsbuild configurations and strips DevTools in every mode other than `"development"` (override with `{ production: true | false }`).

### Rspack

```ts
// rspack.config.ts
import { reactDevToolsRspack } from "@masumdev/react-devtools/rspack";

export default {
  plugins: [reactDevToolsRspack()],
};
```

For manual alias wiring use `getReactDevToolsRspackAlias(isProduction)`. Both object and array `resolve.alias` formats are preserved.

### Other bundlers

Rollup, esbuild, Parcel, Bun, and Farm resolve the `production` / `development` export conditions automatically (when `mode: "production"` / `NODE_ENV=production`). The runtime entry also checks `process.env.NODE_ENV` before lazily importing the dev implementation, while conditional exports keep the HUD code out of the bundle completely.

## Theming

The HUD uses Shadow DOM, so host styles never leak in or out, while design tokens flow in through CSS custom properties.

### Automatic host theme following (default)

When `followHostTheme` is enabled (the default), the HUD reads common host variables from `:root`, including:

- `--background`, `--foreground`, `--card`, `--popover`, `--muted`, `--muted-foreground`, `--border`, `--input`, `--primary`, `--primary-foreground`, `--destructive`
- `--radius`, `--font-sans`, `--font-mono`
- dark-mode detection via `.dark` / `[data-theme]` / `color-scheme`

It also watches for class/style changes and `prefers-color-scheme` updates. Toggle your site's dark mode and the panel recolors live. Host color variables are only applied when their color scheme matches the active HUD scheme, so forcing `theme="light"` or `theme="dark"` never produces a mixed palette.

### Explicit theme prop

`theme` takes precedence over host tokens:

```tsx
<DevTools
  theme={{
    colorScheme: "dark",
    colors: { accent: "#8b5cf6", accentText: "#ffffff" },
    radii: { md: 12 },
  }}
/>
```

You can also pass `theme="light" | "dark" | "system" | "auto"`.

### CSS variables and `::part()`

Every token is exposed as a CSS variable on the HUD root and can also be overridden with a wrapper selector or `::part()`:

```css
/* Available parts: panel, bubble, tab */
[data-masumdev-devtools]::part(bubble) {
  border-radius: 999px;
}
```

Token prefixes: `--dt-color-*`, `--dt-radius-*`, `--dt-space-*`, `--dt-font-*`, `--dt-text-*`, `--dt-shadow-*`.

### Slots, render prop, and headless mode

```tsx
import { DevTools } from "@masumdev/react-devtools";

<DevTools
  components={{
    Bubble: ({ api }) => (
      <button onClick={api.controls.toggleOpen}>{api.vitals.fps} FPS</button>
    ),
    OverviewTab: ({ api, theme }) => <MyOverview api={api} theme={theme} />,
  }}
  render={(api) => <MyCustomHud api={api} />}
/>;
```

For a fully custom UI without the built-in HUD:

```tsx
import { useDevTools } from "@masumdev/react-devtools/dev";

function MyDevTools() {
  const { vitals, components, logs, health, controls } = useDevTools({
    locale: "en",
  });
  return <button onClick={controls.togglePaused}>{vitals.fps} FPS</button>;
}
```

## Props

| Prop              | Type                                                            | Default                             | Description                               |
| ----------------- | --------------------------------------------------------------- | ----------------------------------- | ----------------------------------------- |
| `enabled`         | `boolean`                                                       | `true`                              | Mounts/starts the HUD and collectors      |
| `position`        | `"bottom-right" \| "bottom-left" \| "top-right" \| "top-left"`  | `"bottom-right"`                    | Initial bubble corner and panel anchor    |
| `defaultOpen`     | `boolean`                                                       | `false`                             | Open the panel on first mount             |
| `defaultTab`      | `"overview" \| "components" \| "console" \| "settings"`         | `"overview"`                        | Initial tab                               |
| `tabs`            | `DevToolsTab[]`                                                 | all four tabs                       | Restrict visible tabs                     |
| `shortcut`        | `string \| false`                                               | `"Alt+Shift+D"`                     | Toggle shortcut; `false` disables it      |
| `theme`           | `"auto" \| "light" \| "dark" \| "system" \| DevToolsThemeInput` | `"auto"`                            | Explicit theme override                   |
| `followHostTheme` | `boolean`                                                       | `true`                              | Read host CSS variables and color scheme  |
| `zIndex`          | `number`                                                        | `2147483647`                        | Shadow host z-index                       |
| `locale`          | `"en" \| "id"`                                                  | `"en"`                              | UI language                               |
| `thresholds`      | `Partial<DevToolsThresholds>`                                   | built-ins                           | Advisor/collector thresholds              |
| `storage`         | `DevToolsStorage`                                               | `localStorage` with memory fallback | Settings persistence adapter              |
| `storageKey`      | `string`                                                        | `"masumdev:react-devtools:v1"`      | Storage key                               |
| `styleNonce`      | `string`                                                        | —                                   | CSP nonce for the injected style tag      |
| `components`      | `DevToolsSlots`                                                 | —                                   | Custom `Bubble` or tab components         |
| `render`          | `(api: DevToolsApi) => ReactNode`                               | —                                   | Completely replace the default HUD UI     |
| `onReady`         | `(api: DevToolsApi) => void`                                    | —                                   | Called once with the live API             |
| `onCopyReport`    | `(report: string) => void`                                      | —                                   | Called when the Markdown report is copied |

### Settings persistence

Open state, active tab, paused state, outlines, theme mode, host-theme following, collector toggles, and bubble position are persisted (debounced) to storage. Pass a custom adapter implementing `{ getItem, setItem, removeItem }` to sync elsewhere.

### Advisor thresholds

```ts
{
  slowRenderMs: 16,
  watchRenderMs: 10,
  unnecessaryNeedsOptimization: 5,
  unnecessaryWatch: 2,
  burstNeedsOptimization: 20,
  burstWatch: 12,
  maxTrackedComponents: 250,
  flushIntervalMs: 500,
  burstWindowMs: 10000,
  consoleLimit: 500,
}
```

## Exports

| Subpath                            | Contents                                                                                                 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `@masumdev/react-devtools`         | `DevTools`, `createStoreAdapter`, `createRouterAdapter`, `DEFAULT_BUDGETS`, `DEFAULT_THRESHOLDS`, types  |
| `@masumdev/react-devtools/dev`     | Full implementation plus `useDevTools`, collectors, advisor, serializer, and theme tokens/helpers        |
| `@masumdev/react-devtools/prod`    | No-op `DevTools` and inert `useDevTools`                                                                 |
| `@masumdev/react-devtools/theme`   | `lightTheme`, `darkTheme`, `resolveTheme`, `themeToCssVars`, etc.                                        |
| `@masumdev/react-devtools/vite`    | `reactDevTools(options?)` Vite plugin (supports `enableInDevBuild`)                                      |
| `@masumdev/react-devtools/webpack` | `withReactDevTools()`, `getReactDevToolsWebpackAlias()`, `getReactDevToolsTurbopackAlias()`              |
| `@masumdev/react-devtools/rsbuild` | `reactDevToolsRsbuild(options?)` native Rsbuild plugin                                                   |
| `@masumdev/react-devtools/rspack`  | `reactDevToolsRspack(options?)` Rspack plugin and `getReactDevToolsRspackAlias()`                        |

## How it works

- **Vitals**: samples `requestAnimationFrame` on the collector side, observes long tasks, layout shifts, largest contentful paint, and event-timing interaction latency, and polls `performance.memory`/DOM node count where available.
- **Components**: lazily imports `react-scan`, configures it to hide its own toolbar, attaches an `onRender` callback, filters out the HUD's own subtree, and feeds render events into the advisor store. Outlines highlight re-rendering components and can be toggled anytime.
- **Console**: patches `console.*` while active (restoring originals on stop), listens for window errors and unhandled rejections, and serializes values safely with circular-reference and depth limits.
- **UI isolation**: a single Shadow DOM host is appended to `document.body` and React portals into it. Styles are injected once inside the shadow root.

## Development

```bash
# in packages/react-devtools
bun run build
bun test

# sample playground
cd apps/web && bun run dev
```

The repository includes a live demo in `apps/web` with buttons to trigger wasted renders, slow renders, long tasks, frame stress, and console events.

## License

MIT © Ma'sum
