# Web playground — `@masumdev/react-devtools`

A Vite + React 19 playground demonstrating the dev-only in-app React DevTools HUD.

## Run

From the monorepo root:

```bash
bun install
cd apps/web
bun run dev
```

Open the printed URL (default `http://localhost:5173`). The HUD bubble sits at the bottom-left; click it or press `Alt+Shift+D` to open the panel.

## Try it

- **Overview** — watch FPS, frame time, long tasks, and Web Vitals update live. Trigger the 220ms long task or frame stress buttons in the lab.
- **Components** — trigger wasted/slow renders and inspect per-component render counts, wasted renders, and change reasons from `react-scan`.
- **Console** — log/warn/error and unhandled rejections from the demo lab are captured here.
- **Settings** — toggle collectors, outlines, theme following, and persisted preferences.

Toggle the page's light/dark theme button and the HUD recolors by following the host CSS variables.

## Production stripping

`vite.config.ts` registers the `reactDevTools()` Vite plugin from `@masumdev/react-devtools/vite`. During `vite build` the plugin aliases the package to its no-op production stub, so neither the HUD nor `react-scan` is emitted.

```bash
bun run build
# verify no HUD runtime code in dist/
grep -R -l "data-masumdev-devtools\|dt-panel\|attachShadow\|Health score" dist || echo "stripped"
```
