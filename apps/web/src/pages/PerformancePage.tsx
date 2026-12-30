import { createContext, memo, useContext, useEffect, useMemo, useState } from "react";
import { updateDemoCart, useDemoCart } from "../demoStore";

interface PromoContextValue {
  tier: string;
  discountPercent: number;
}

const PromoContext = createContext<PromoContextValue>({
  tier: "pro",
  discountPercent: 15,
});
PromoContext.displayName = "PromoContext";

function burn(ms: number): void {
  const start = performance.now();
  while (performance.now() - start < ms) {
    // Intentional synchronous CPU work for DevTools demo.
  }
}

function StaticSummary() {
  return (
    <div className="output-row">
      <span className="output-name">StaticSummary</span>
      <span className="output-value">props unchanged</span>
    </div>
  );
}

const MemoizedSummary = memo(function MemoizedSummary() {
  return (
    <div className="output-row">
      <span className="output-name">MemoizedSummary</span>
      <span className="output-value">React.memo skipped re-render</span>
    </div>
  );
});

function SlowList({ tick, optimized }: { tick: number; optimized: boolean }) {
  const items = useMemo(
    () =>
      Array.from({ length: 120 }, (_, index) =>
        Math.round(Math.sin(index * tick + 1) * 1000),
      ),
    [tick],
  );
  if (!optimized) {
    burn(18);
  }
  return (
    <div className="output-row">
      <span className="output-name">SlowList</span>
      <span className="output-value">
        tick {tick}, {items.length} rows, {optimized ? "~0ms" : "~18ms"}
      </span>
    </div>
  );
}

function DiscountBadge({ label }: { label: string }) {
  const promo = useContext(PromoContext);
  return (
    <span className="demo-pill">
      {label}: {promo.discountPercent}% ({promo.tier})
    </span>
  );
}

function PriceTag({ amount, label }: { amount: number; label: string }) {
  const [currency, setCurrency] = useState<"USD" | "IDR">("USD");
  return (
    <div className="output-row">
      <span className="output-name">
        PriceTag ({currency === "USD" ? `$${amount}` : `Rp ${amount * 15}k`})
      </span>
      <div className="button-row">
        <DiscountBadge label={label} />
        <button
          type="button"
          className="mini-btn"
          onClick={() => setCurrency((c) => (c === "USD" ? "IDR" : "USD"))}
        >
          Toggle currency
        </button>
      </div>
    </div>
  );
}

function OrderCard({ items }: { items: number }) {
  const [note, setNote] = useState("Fast shipping");
  return (
    <div className="nested-card">
      <div className="output-row">
        <span className="output-name">OrderCard ({items} items)</span>
        <input
          className="mini-input"
          aria-label="Order note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <PriceTag amount={items * 24} label="Promo" />
    </div>
  );
}

export function PerformancePage() {
  const cart = useDemoCart();
  const [wastedTick, setWastedTick] = useState(0);
  const [slowTick, setSlowTick] = useState(1);
  const [stress, setStress] = useState(false);
  const [showClsShift, setShowClsShift] = useState(false);
  const [domSpike, setDomSpike] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!stress) return;
    let frame = 0;
    let raf = 0;
    const loop = () => {
      frame += 1;
      burn(frame % 3 === 0 ? 28 : 14);
      if (frame < 70) {
        raf = window.requestAnimationFrame(loop);
      } else {
        setStress(false);
      }
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [stress]);

  const triggerBurst = () => {
    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      setWastedTick((v) => v + 1);
      if (count >= 18) window.clearInterval(timer);
    }, 35);
  };

  const promoValue = useMemo<PromoContextValue>(
    () => ({
      tier: cart.plan,
      discountPercent:
        cart.plan === "enterprise" ? 30 : cart.plan === "pro" ? 15 : 0,
    }),
    [cart.plan],
  );

  const scenarios = useMemo(() => {
    const all = Array.from({ length: 60 }, (_, idx) => ({
      id: idx + 1,
      name: `Scenario ${String(idx + 1).padStart(2, "0")}`,
      group: ["layout", "forms", "data", "motion"][idx % 4] ?? "layout",
    }));
    const needle = search.trim().toLowerCase();
    return needle
      ? all.filter(
          (item) =>
            item.name.toLowerCase().includes(needle) ||
            item.group.includes(needle),
        )
      : all;
  }, [search]);

  return (
    <PromoContext.Provider value={promoValue}>
      <div className="workspace">
        <div className="main-column">
          {showClsShift ? (
            <div className="cls-banner" role="status">
              Dynamic banner injected above content to trigger Cumulative Layout
              Shift (CLS).
            </div>
          ) : null}

          <section className="section">
            <div className="section-head">
              <h2>Render & Main Thread Triggers</h2>
              <p>
                Open Overview, Components (Advice / Tree / Timeline), and Alerts
                drawer to inspect every threshold breach live.
              </p>
            </div>
            <div className="action-list">
              <button
                type="button"
                className="action-row"
                onClick={() => setWastedTick((v) => v + 1)}
              >
                <span className="action-text">
                  <span className="action-name">Wasted re-render</span>
                  <span className="action-hint">
                    Re-renders StaticSummary with identical props (tick{" "}
                    {wastedTick}).
                  </span>
                </span>
                <span className="action-cta">Run</span>
              </button>
              <button
                type="button"
                className="action-row"
                onClick={() => setSlowTick((v) => v + 1)}
              >
                <span className="action-text">
                  <span className="action-name">Slow render (18ms)</span>
                  <span className="action-hint">
                    Trips maxRenderMs budget and logs to Performance Timeline.
                  </span>
                </span>
                <span className="action-cta">Run</span>
              </button>
              <button type="button" className="action-row" onClick={triggerBurst}>
                <span className="action-text">
                  <span className="action-name">Burst 18x renders</span>
                  <span className="action-hint">
                    Triggers high-frequency render burst recommendations.
                  </span>
                </span>
                <span className="action-cta">Run</span>
              </button>
              <button
                type="button"
                className="action-row"
                onClick={() => burn(220)}
              >
                <span className="action-text">
                  <span className="action-name">Long task (220ms)</span>
                  <span className="action-hint">
                    Blocks main thread to trigger Long Task + Budget Alert + INP.
                  </span>
                </span>
                <span className="action-cta">Run</span>
              </button>
              <button
                type="button"
                className="action-row"
                onClick={() => setStress((v) => !v)}
              >
                <span className="action-text">
                  <span className="action-name">
                    {stress ? "Stop frame stress" : "Frame stress (70 frames)"}
                  </span>
                  <span className="action-hint">
                    Drops FPS below budget to trigger FPS alerts and Timeline
                    fps_drop entries.
                  </span>
                </span>
                <span className="action-cta">{stress ? "Stop" : "Run"}</span>
              </button>
              <button
                type="button"
                className="action-row"
                onClick={() => setShowClsShift((v) => !v)}
              >
                <span className="action-text">
                  <span className="action-name">
                    {showClsShift ? "Hide CLS banner" : "Trigger Layout Shift (CLS)"}
                  </span>
                  <span className="action-hint">
                    Inserts/removes a banner above content to exercise CLS.
                  </span>
                </span>
                <span className="action-cta">
                  {showClsShift ? "Hide" : "Shift"}
                </span>
              </button>
              <button
                type="button"
                className="action-row"
                onClick={() => setDomSpike((v) => !v)}
              >
                <span className="action-text">
                  <span className="action-name">
                    {domSpike ? "Remove 3,100 DOM nodes" : "DOM Spike (+3,100 nodes)"}
                  </span>
                  <span className="action-hint">
                    Crosses default maxDomNodes (3,000) budget threshold.
                  </span>
                </span>
                <span className="action-cta">{domSpike ? "Clear" : "Spawn"}</span>
              </button>
            </div>

            <div className="animation-stage">
              <div>
                <p className="stage-title">Animation stage</p>
                <p className="stage-hint">
                  {stress
                    ? "Frame stress active. Watch FPS sparkline drop."
                    : "Idle. Run Frame stress to observe frame drops."}
                </p>
              </div>
              <div
                className={stress ? "spinner is-stressed" : "spinner"}
                aria-hidden="true"
              />
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2>Fiber Tree, Hooks & Context Demo</h2>
              <p>
                Open <strong>Components -&gt; Tree</strong> and click Refresh to
                inspect <code>OrderCard</code>, <code>PriceTag</code>,{" "}
                <code>DiscountBadge</code>, props, hooks, and{" "}
                <code>PromoContext</code>.
              </p>
            </div>
            <div className="output-list">
              <StaticSummary />
              <MemoizedSummary />
              <SlowList tick={slowTick} optimized={cart.optimizedMode} />
              <OrderCard items={cart.cartItems} />
            </div>
          </section>

          {domSpike ? (
            <div className="dom-spike-box" aria-hidden="true">
              {Array.from({ length: 3100 }, (_, i) => (
                <span key={i} className="dom-spike-dot" />
              ))}
            </div>
          ) : null}
        </div>

        <aside className="sidebar">
          <section className="section">
            <div className="section-head">
              <h2>Session Compare Mode</h2>
              <p>
                1. Save a baseline in Overview. 2. Toggle Optimized Mode. 3.
                Re-run Slow render and inspect deltas.
              </p>
            </div>
            <button
              type="button"
              className={
                cart.optimizedMode ? "button button-primary" : "button"
              }
              onClick={() =>
                updateDemoCart({ optimizedMode: !cart.optimizedMode })
              }
            >
              {cart.optimizedMode
                ? "Optimized mode: ON"
                : "Optimized mode: OFF"}
            </button>
          </section>

          <section className="section">
            <div className="section-head">
              <h2>Interaction Correlation</h2>
              <p>
                Type below to trigger correlated render timeline events linked
                to input interactions.
              </p>
            </div>
            <label className="field-label" htmlFor="perf-scenario-filter">
              Filter scenarios
            </label>
            <input
              id="perf-scenario-filter"
              className="field-input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="layout, forms, 12"
            />
            <p className="field-meta">
              {scenarios.length} / 60 scenarios
            </p>
            <ul className="scenario-list">
              {scenarios.slice(0, 4).map((item) => (
                <li className="scenario-row" key={item.id}>
                  <span>{item.name}</span>
                  <span>{item.group}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </PromoContext.Provider>
  );
}
