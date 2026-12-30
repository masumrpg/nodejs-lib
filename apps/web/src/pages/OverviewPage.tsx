import { updateDemoCart } from "../demoStore";
import { DEMO_ROUTES, navigateTo } from "../router";

function burn(ms: number): void {
  const start = performance.now();
  while (performance.now() - start < ms) {
    // Intentional synchronous main-thread work for smoke demo.
  }
}

export function OverviewPage() {
  const runSmokeBurst = async () => {
    burn(140);
    console.info("Smoke burst started");
    for (let i = 0; i < 3; i += 1) {
      console.warn("Smoke warning (grouped)");
    }
    console.error(new Error("Smoke demo error"));
    updateDemoCart({ cartItems: Math.floor(Math.random() * 8) + 1 });
    try {
      await fetch(`${window.location.origin}/index.html?smoke=1`, {
        headers: { Authorization: "Bearer smoke-secret-token" },
      });
      await fetch(`${window.location.origin}/api/smoke-missing`);
    } catch {
      // Errors intentionally recorded by DevTools NetworkCollector.
    }
  };

  return (
    <div className="workspace">
      <div className="main-column">
        <section className="section">
          <div className="section-head">
            <h2>All Demo Pages</h2>
            <p>
              Navigate between pages to generate live route timeline events,
              test console log preservation, and exercise every DevTools v0.2.0
              collector.
            </p>
          </div>
          <div className="demo-grid">
            {DEMO_ROUTES.filter((route) => route.id !== "/").map((route) => (
              <button
                key={route.id}
                type="button"
                className="demo-card"
                onClick={() => navigateTo(route.id)}
              >
                <div className="demo-card-top">
                  <span className="action-name">{route.label}</span>
                  <code className="demo-route-tag">{route.hash}</code>
                </div>
                <p className="action-hint">{route.summary}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <h2>One-click Smoke Suite</h2>
            <p>
              Fires a 140ms long task, grouped warnings, a console error, a
              store mutation, a redacted fetch 200, and a fetch 404 in one shot.
            </p>
          </div>
          <div className="button-row">
            <button
              type="button"
              className="button button-primary"
              onClick={() => void runSmokeBurst()}
            >
              Run Smoke Suite
            </button>
            <button
              type="button"
              className="button"
              onClick={() => navigateTo("/performance")}
            >
              Open Performance Lab
            </button>
            <button
              type="button"
              className="button"
              onClick={() => navigateTo("/a11y")}
            >
              Open A11y Audit Lab
            </button>
          </div>
        </section>
      </div>

      <aside className="sidebar">
        <section className="section">
          <div className="section-head">
            <h2>Shortcuts & Integration</h2>
            <p>
              Mount once near the app root. Production builds resolve to a no-op
              stub via conditional exports.
            </p>
          </div>
          <pre className="code-block">{`// src/App.tsx
import { DevTools } from "@masumdev/react-devtools";
import { demoStoreAdapters } from "./demoStore";

<DevTools
  position="bottom-left"
  locale={locale}
  adapters={demoStoreAdapters}
/>

// Keyboard shortcuts
Alt + Shift + D   Toggle HUD
Alt + Shift + K   Command Palette
Ctrl/Cmd + K      Palette (HUD focused)`}</pre>
          <p className="note">
            Switch Light/Dark or EN/ID in the header to see host theme following
            and full bilingual i18n live.
          </p>
        </section>
      </aside>
    </div>
  );
}
