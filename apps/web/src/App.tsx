import { useEffect, useState } from "react";
import { DevTools, type DevToolsLocale } from "@masumdev/react-devtools";
import { demoStoreAdapters } from "./demoStore";
import { A11yPage } from "./pages/A11yPage";
import { ConsolePage } from "./pages/ConsolePage";
import { NetworkPage } from "./pages/NetworkPage";
import { OverviewPage } from "./pages/OverviewPage";
import { PerformancePage } from "./pages/PerformancePage";
import { ResourcesPage } from "./pages/ResourcesPage";
import { StatePage } from "./pages/StatePage";
import { StoragePage } from "./pages/StoragePage";
import { DEMO_ROUTES, navigateTo, useHashRoute } from "./router";

function SunIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

export function App() {
  const [dark, setDark] = useState(false);
  const [locale, setLocale] = useState<DevToolsLocale>("en");
  const route = useHashRoute();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.setAttribute(
      "data-theme",
      dark ? "dark" : "light",
    );
    return () => {
      document.documentElement.classList.remove("dark");
      document.documentElement.removeAttribute("data-theme");
    };
  }, [dark]);

  let activePage = <OverviewPage />;
  if (route === "/performance") activePage = <PerformancePage />;
  else if (route === "/network") activePage = <NetworkPage />;
  else if (route === "/resources") activePage = <ResourcesPage />;
  else if (route === "/storage") activePage = <StoragePage />;
  else if (route === "/console") activePage = <ConsolePage />;
  else if (route === "/a11y") activePage = <A11yPage />;
  else if (route === "/state") activePage = <StatePage />;

  return (
    <>
      <div className="page">
        <header className="masthead">
          <div>
            <p className="eyebrow">@masumdev/react-devtools v0.2.0</p>
            <h1>React DevTools HUD Playground</h1>
            <p className="lead">
              Multi-page sample covering every collector: FPS/Vitals, Fiber
              tree, network redaction, resources, timeline, console, A11y,
              budgets, adapters, and diagnostics IO.
            </p>
          </div>
          <div className="masthead-actions">
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setLocale((cur) => (cur === "en" ? "id" : "en"))}
              aria-label="Toggle DevTools language"
            >
              <span>{locale === "en" ? "EN" : "ID"}</span>
            </button>
            <button
              type="button"
              className="theme-toggle"
              onClick={() => setDark((value) => !value)}
              aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
              aria-pressed={dark}
            >
              {dark ? <SunIcon /> : <MoonIcon />}
              <span>{dark ? "Light" : "Dark"}</span>
            </button>
          </div>
        </header>

        <nav className="demo-nav" aria-label="Demo pages">
          {DEMO_ROUTES.map((item) => (
            <button
              key={item.id}
              type="button"
              className="demo-nav-item"
              data-active={route === item.id}
              aria-current={route === item.id ? "page" : undefined}
              onClick={() => navigateTo(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <main>{activePage}</main>

        <footer className="site-footer">
          <span>
            Vite playground for <code>@masumdev/react-devtools</code>.
          </span>
          <span>
            Toggle HUD with <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>D</kbd>,
            Command Palette with <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>K</kbd>.
          </span>
        </footer>
      </div>
      <DevTools
        position="bottom-left"
        locale={locale}
        adapters={demoStoreAdapters}
      />
    </>
  );
}
