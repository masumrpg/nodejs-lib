# Changelog

All notable changes to `@masumdev/react-devtools` are documented here.

## 0.3.0

### Added

- **Rsbuild Plugin (`@masumdev/react-devtools/rsbuild`)**: native `reactDevToolsRsbuild(options?)` plugin using `api.modifyRspackConfig` with environment-aware mode detection (`mode !== "development"` fail-safe stripping to `/prod`) and zero runtime dependency on `@rsbuild/core`.
- **Rspack Plugin & Helper (`@masumdev/react-devtools/rspack`)**: standalone `reactDevToolsRspack(options?)` compiler plugin and `getReactDevToolsRspackAlias(isProduction)` reusing shared alias-merging logic for both object and array `resolve.alias` forms.
- **Next.js Turbopack Support (`@masumdev/react-devtools/webpack`)**: `withReactDevTools(nextConfig, options?)` now configures `turbopack.resolveAlias` (without `$` suffix) alongside `webpack(...)` so Next.js 15/16+ builds work cleanly under either bundler without webpack-config conflicts. Also exports `getReactDevToolsTurbopackAlias(isProduction)` and supports `{ turbopack: false, production?: boolean }`.
- **Vite `enableInDevBuild` Option (`@masumdev/react-devtools/vite`)**: opt-in `reactDevTools({ enableInDevBuild: true })` keeps the dev HUD during `vite build --mode development` while continuing to strip `production` and `staging` builds (default remains `false` for maximum safety).

### Changed

- Updated `README.md`, subpath exports documentation, and Astro docs for Rsbuild, Rspack, Next.js Turbopack, Vite `enableInDevBuild`, and Vite-based frameworks (React Router v7, Remix, TanStack Start, Astro React islands).

---

## 0.2.0

### Added

- **Network Collector & Tab**: records `fetch` and `XMLHttpRequest` metadata (method, URL, status, duration, transfer size, content type, route, error) with filters (`All`, `Errors`, `Slow`, `Fetch`, `XHR`), Copy URL, redacted Copy cURL, and automatic redaction of sensitive headers (`Authorization`, `Cookie`, `Set-Cookie`, `X-API-Key`, `Proxy-Authorization`, `X-Auth-Token`).
- **Unified Performance Timeline Tab**: chronological event stream correlating long tasks, FPS drops, slow renders, network errors/slow requests, console errors, route navigation, user interactions, and budget alerts.
- **Export/Import Diagnostics JSON & Copy for AI**: schema-validated (`schemaVersion: 1`) diagnostics snapshot export/import with read-only snapshot inspection mode, plus dense AI/issue-tracker Markdown report generation (`copyAiReport`).
- **Environment Card & Slow Resources**: React version, browser label, viewport/DPR, online status, active route/router hint, DOM nodes, JS heap, registered state store previews, and slowest/largest `PerformanceObserver("resource")` entries in Overview.
- **Performance Budgets & Alerts History**: configurable thresholds (`minFps`, `maxInpMs`, `maxCls`, `maxRenderMs`, `maxSlowRequestMs`, `maxLongTaskMs`, `maxDomNodes`), cooldown-deduplicated alert store, bubble alert badge, and slide-over Alerts History drawer.
- **Session Compare / Baseline**: save a baseline snapshot and inspect live numeric deltas (`improved` / `regressed` / `unchanged`) for score, FPS, frame timing, jank, long tasks, renders, wasted renders, network count, and errors.
- **Console Enhancements**: consecutive repeated log grouping (`xN`), source/caller filter, route tags, preserve-on-navigation toggle, and clean multi-line stack trace boxes.
- **Component Tree & Fiber Inspector + Per-Component Render Timeline**: safe read-only Fiber snapshot (`maxDepth: 3`, `maxNodes: 400`, skips DevTools Shadow DOM, serialized with `serializeArg`) and interaction-correlated per-component render timeline sub-views inside Components.
- **Accessibility Quick Audit Tab**: on-demand (and opt-in 5s auto-scan) checks for button/link accessible names, `img` `alt`, form labels, duplicate IDs, and WCAG AA contrast ratio (`4.5:1` / `3:1`) with non-invasive Shadow DOM element highlighting.
- **Router & State Adapters**: zero-dependency `createStoreAdapter()` and `createRouterAdapter()` factories, `routeProvider` prop, plus read-only heuristic probing for Next.js, Remix, and React Router.
- **Command Palette & Scrollable Tab Bar**: quick tab/action switcher via `Alt+Shift+K` globally, `Ctrl/Cmd+K` when focus is inside the HUD panel, or the header icon button, with horizontal scrolling across all 8 tabs.
- **Storage & Cookie Cleaner Tab**: inspect, filter, delete individual entries, or wipe Cookies (noting `HttpOnly` limitations), `localStorage`, `sessionStorage`, IndexedDB, Cache API, and Service Workers with inline 2-step confirmation (3s timeout), DevTools settings key preservation by default, and optional reload after clear.
- **Flexible 8-Handle Resizable HUD Panel**: resize smoothly from all 4 edges and 4 corners, toggle Maximize/Restore in the header or Command Palette, double-click any handle to reset size, persist viewport-clamped dimensions in `settings.panelSize`, and auto-adapt to full-width on `<640px`.

### Changed

- Kept zero new runtime dependencies, backward-compatible `v1` settings sanitization, full `en`/`id` i18n, and automatic production stripping via `dist/prod.mjs` no-op stubs.
- Added click-outside auto-close for the HUD panel, centralized self-exclusion (`self-filter.ts`) so DevTools and `react-scan` never appear in Resources, Network, Console, Components, Fiber Tree, Timeline, or A11y, aligned Timeline/A11y/Alerts cards to the borderless soft surface design system, fixed scrollable tab bar & filter chip wrapping, preserved lowercase route/caller pills, and prevented duplicate `longtask` budget alerts on historical `maxLongTaskMs`.
- Expanded `apps/web` into an 8-page demo playground (`Overview`, `Performance`, `Network`, `Resources`, `Storage`, `Console`, `A11y`, `State & IO`) with `EN/ID` toggle and zero-leak production verification.

---

## 0.1.0

### Added

- Initial release of the dev-only in-app React DevTools HUD for web.
- Multi-tab HUD panel with Overview, Components, Console, and Settings tabs.
- Performance overview with FPS, frame timing, jank frames, long tasks, LCP, CLS, INP, JS heap, and DOM node metrics.
- Component render tracking powered by bundled `react-scan`, including unnecessary render detection, change reasons, render outlines, and actionable advisor recommendations.
- Console capture for `log`, `info`, `warn`, `error`, and `debug`, plus unhandled errors and promise rejections.
- Shadow DOM isolated UI with light/dark presets, host CSS variable auto-following, explicit `theme` customization, `--dt-*` tokens, `::part()` hooks, component slots, render props, and headless `useDevTools`.
- Settings persistence through localStorage with an in-memory fallback.
- Keyboard shortcut (`Alt+Shift+D` by default), draggable bubble, English/Indonesian locales, and a Markdown report copier.
- Full production stripping through conditional exports, a no-op production stub, Vite and Webpack/Next.js helper plugins, and bundle tests.
