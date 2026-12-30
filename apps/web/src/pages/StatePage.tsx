import {
  resetDemoStores,
  updateDemoCart,
  updateDemoUser,
  useDemoCart,
  useDemoUser,
} from "../demoStore";

export function StatePage() {
  const cart = useDemoCart();
  const user = useDemoUser();

  return (
    <div className="workspace">
      <div className="main-column">
        <section className="section">
          <div className="section-head">
            <h2>Pluggable Store Adapters</h2>
            <p>
              Both <code>DemoCartStore</code> and <code>DemoUserStore</code> are
              registered via zero-dependency <code>createStoreAdapter()</code>.
              Open <strong>Overview -&gt; Environment</strong> to watch live
              state previews update.
            </p>
          </div>

          <div className="a11y-fixture-grid">
            <div className="fixture-card">
              <div className="action-name">DemoCartStore</div>
              <pre className="code-block">{JSON.stringify(cart, null, 2)}</pre>
              <div className="button-row" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="button"
                  onClick={() => updateDemoCart({ cartItems: cart.cartItems + 1 })}
                >
                  Add item
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    updateDemoCart({
                      cartItems: Math.max(0, cart.cartItems - 1),
                    })
                  }
                >
                  Remove item
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    updateDemoCart({
                      plan:
                        cart.plan === "free"
                          ? "pro"
                          : cart.plan === "pro"
                            ? "enterprise"
                            : "free",
                    })
                  }
                >
                  Cycle plan
                </button>
              </div>
            </div>

            <div className="fixture-card">
              <div className="action-name">DemoUserStore</div>
              <pre className="code-block">{JSON.stringify(user, null, 2)}</pre>
              <div className="button-row" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    updateDemoUser({
                      role:
                        user.role === "developer"
                          ? "maintainer"
                          : user.role === "maintainer"
                            ? "viewer"
                            : "developer",
                    })
                  }
                >
                  Cycle role
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() =>
                    updateDemoUser({ notifications: !user.notifications })
                  }
                >
                  Toggle notifications
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={resetDemoStores}
                >
                  Reset stores
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <aside className="sidebar">
        <section className="section">
          <div className="section-head">
            <h2>Export, Import & AI Report</h2>
            <p>
              Open <strong>Settings -&gt; Diagnostics &amp; sharing</strong> (or
              press <code>Alt+Shift+K</code>) to test:
            </p>
          </div>
          <ul className="checklist">
            <li>Copy for AI (dense Markdown, redacted)</li>
            <li>Export diagnostics JSON snapshot</li>
            <li>Import JSON (read-only banner + Exit snapshot)</li>
            <li>Alerts History bell drawer</li>
            <li>Custom Performance Budgets</li>
          </ul>
        </section>
      </aside>
    </div>
  );
}
