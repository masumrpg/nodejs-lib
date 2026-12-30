import { useState } from "react";

const SAMPLE_ICON_SVG =
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36'><rect width='36' height='36' rx='8' fill='%2333cdcf'/></svg>";

export function A11yPage() {
  const [broken, setBroken] = useState(true);

  return (
    <div className="workspace">
      <div className="main-column">
        <section className="section">
          <div className="section-head">
            <h2>Accessibility Quick Audit Lab (All 6 Rules)</h2>
            <p>
              Open the <strong>A11y</strong> tab in the HUD and click{" "}
              <strong>Scan now</strong>. Toggle between Broken and Fixed to
              verify every rule and the Shadow DOM highlight overlay.
            </p>
          </div>
          <div className="button-row" style={{ marginBottom: 18 }}>
            <button
              type="button"
              className={broken ? "button button-primary" : "button"}
              onClick={() => setBroken(true)}
            >
              Broken Fixtures (6 issues)
            </button>
            <button
              type="button"
              className={!broken ? "button button-primary" : "button"}
              onClick={() => setBroken(false)}
            >
              Fixed Accessible Fixtures (0 issues)
            </button>
          </div>

          <div className="a11y-fixture-grid">
            <div className="fixture-card">
              <div className="action-name">1. button-name</div>
              {broken ? (
                <button
                  type="button"
                  className="button"
                  style={{ width: 38, height: 38, padding: 0 }}
                />
              ) : (
                <button
                  type="button"
                  className="button"
                  aria-label="Open notifications"
                  style={{ width: 38, height: 38, padding: 0 }}
                >
                  N
                </button>
              )}
            </div>

            <div className="fixture-card">
              <div className="action-name">2. link-name</div>
              {broken ? (
                <a href="#/a11y" className="empty-link-box" />
              ) : (
                <a href="#/a11y" className="demo-link">
                  Accessibility guide
                </a>
              )}
            </div>

            <div className="fixture-card">
              <div className="action-name">3. img-alt</div>
              {broken ? (
                <img src={SAMPLE_ICON_SVG} width={36} height={36} />
              ) : (
                <img
                  src={SAMPLE_ICON_SVG}
                  alt="Teal square sample badge"
                  width={36}
                  height={36}
                />
              )}
            </div>

            <div className="fixture-card">
              <div className="action-name">4. input-label</div>
              {broken ? (
                <input
                  type="text"
                  className="field-input"
                  placeholder="Missing label"
                />
              ) : (
                <>
                  <label className="field-label" htmlFor="a11y-fixed-input">
                    Email address
                  </label>
                  <input
                    id="a11y-fixed-input"
                    type="email"
                    className="field-input"
                    placeholder="you@example.com"
                  />
                </>
              )}
            </div>

            <div className="fixture-card">
              <div className="action-name">5. duplicate-id</div>
              {broken ? (
                <div className="button-row">
                  <span id="demo-duplicate-id" className="demo-pill">
                    First #demo-duplicate-id
                  </span>
                  <span id="demo-duplicate-id" className="demo-pill">
                    Second #demo-duplicate-id
                  </span>
                </div>
              ) : (
                <div className="button-row">
                  <span id="demo-unique-a" className="demo-pill">
                    #demo-unique-a
                  </span>
                  <span id="demo-unique-b" className="demo-pill">
                    #demo-unique-b
                  </span>
                </div>
              )}
            </div>

            <div className="fixture-card">
              <div className="action-name">6. contrast (WCAG AA)</div>
              {broken ? (
                <span
                  style={{
                    color: "#9ca3af",
                    backgroundColor: "#ffffff",
                    padding: "4px 8px",
                    borderRadius: 6,
                    fontSize: 13,
                  }}
                >
                  Low contrast text (2.54:1)
                </span>
              ) : (
                <span
                  style={{
                    color: "#18181b",
                    backgroundColor: "#ffffff",
                    padding: "4px 8px",
                    borderRadius: 6,
                    fontSize: 13,
                  }}
                >
                  Accessible contrast (17.6:1)
                </span>
              )}
            </div>
          </div>
        </section>
      </div>

      <aside className="sidebar">
        <section className="section">
          <div className="section-head">
            <h2>Highlight Overlay</h2>
            <p>
              Clicking <strong>Highlight</strong> in the A11y tab draws a box
              inside the DevTools Shadow DOM without modifying host page styles.
            </p>
          </div>
        </section>
      </aside>
    </div>
  );
}
