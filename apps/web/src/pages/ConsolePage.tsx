export function ConsolePage() {
  const emitCircular = () => {
    const node: Record<string, unknown> = {
      name: "RootNode",
      tags: ["perf", "devtools", "serialization"],
      nested: { depth: 2, ok: true },
    };
    node.self = node;
    console.log("Circular payload sample", node);
  };

  const emitStackError = () => {
    const inner = () => {
      throw new Error("Simulated stack trace error from ConsolePage");
    };
    const outer = () => inner();
    try {
      outer();
    } catch (err) {
      console.error(err);
    }
  };

  const emitWindowError = () => {
    window.setTimeout(() => {
      throw new Error("Simulated uncaught window.error");
    }, 10);
  };

  return (
    <div className="workspace">
      <div className="main-column">
        <section className="section">
          <div className="section-head">
            <h2>Console Levels, Grouping & Stack Traces</h2>
            <p>
              Test every console level, source filter, repeated log grouping (
              <code>x5</code>), circular serialization, and unhandled error
              capture.
            </p>
          </div>
          <div className="button-row">
            <button
              type="button"
              className="button"
              onClick={() => console.debug("Debug trace", { route: "/console" })}
            >
              Debug
            </button>
            <button
              type="button"
              className="button"
              onClick={() => console.info("Info: cache warmed", { keys: 42 })}
            >
              Info
            </button>
            <button type="button" className="button" onClick={emitCircular}>
              Circular Object Log
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                for (let i = 0; i < 5; i += 1) {
                  console.warn("Repeated demo warning");
                }
              }}
            >
              Repeated Warning (x5)
            </button>
            <button type="button" className="button" onClick={emitStackError}>
              Error with Stack
            </button>
            <button type="button" className="button" onClick={emitWindowError}>
              Uncaught Window Error
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                void Promise.reject(
                  new Error("Demo unhandled promise rejection"),
                );
              }}
            >
              Unhandled Rejection
            </button>
          </div>
        </section>
      </div>

      <aside className="sidebar">
        <section className="section">
          <div className="section-head">
            <h2>Navigation Persistence</h2>
            <p>
              Toggle <strong>Preserve logs on navigation</strong> inside{" "}
              <strong>Settings -&gt; Console options</strong>, emit logs here,
              then navigate to another page to see logs either preserved or
              cleared.
            </p>
          </div>
        </section>
      </aside>
    </div>
  );
}
