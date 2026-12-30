import { useState } from "react";

interface LogItem {
  id: number;
  label: string;
}

let logId = 1;

export function NetworkPage() {
  const [history, setHistory] = useState<LogItem[]>([]);

  const pushLog = (label: string) => {
    setHistory((prev) => [{ id: logId++, label }, ...prev].slice(0, 8));
  };

  const fetchOk = async () => {
    const res = await fetch(`${window.location.origin}/index.html?ok=1`, {
      headers: {
        Authorization: "Bearer super-secret-jwt",
        Cookie: "session=hidden-cookie",
        "X-API-Key": "secret-api-key",
        "X-Client": "devtools-demo",
      },
    });
    pushLog(`fetch GET 200 -> status ${res.status} (3 secrets redacted)`);
  };

  const fetchPost = async () => {
    const res = await fetch(`${window.location.origin}/api/demo-items`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Token": "hidden-token",
      },
      body: JSON.stringify({ item: "React DevTools", qty: 1 }),
    });
    pushLog(`fetch POST -> status ${res.status} (body not stored)`);
  };

  const fetch404 = async () => {
    const res = await fetch(`${window.location.origin}/api/does-not-exist`);
    pushLog(`fetch GET 404 -> status ${res.status}`);
  };

  const fetchFail = async () => {
    try {
      await fetch("http://127.0.0.1:1/unreachable-demo");
    } catch {
      pushLog("fetch network failure recorded (status ERR)");
    }
  };

  const fetchSlow = async () => {
    pushLog("Simulating slow request (~1,050ms)...");
    const orig = window.fetch;
    await new Promise<void>((resolve) => {
      window.setTimeout(() => {
        void orig(`${window.location.origin}/index.html?slow=1`).finally(() => {
          pushLog("Slow fetch completed (check Slow filter & Timeline)");
          resolve();
        });
      }, 1050);
    });
  };

  const xhrGet = () => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", `${window.location.origin}/index.html?xhr=get`);
    xhr.setRequestHeader("Authorization", "Bearer xhr-secret");
    xhr.addEventListener("load", () => pushLog(`XHR GET -> ${xhr.status}`));
    xhr.send();
  };

  const xhrAbort = () => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", `${window.location.origin}/index.html?xhr=abort`);
    xhr.addEventListener("abort", () => pushLog("XHR aborted (captured ERR)"));
    xhr.send();
    xhr.abort();
  };

  const parallelBurst = async () => {
    pushLog("Launching 5 parallel requests...");
    await Promise.allSettled([
      fetch(`${window.location.origin}/index.html?b=1`),
      fetch(`${window.location.origin}/index.html?b=2`),
      fetch(`${window.location.origin}/api/burst-404`),
      fetch(`${window.location.origin}/index.html?b=3`),
      fetch(`${window.location.origin}/index.html?b=4`),
    ]);
    pushLog("Parallel burst finished");
  };

  return (
    <div className="workspace">
      <div className="main-column">
        <section className="section">
          <div className="section-head">
            <h2>Network Collector Cases</h2>
            <p>
              Trigger fetch and XMLHttpRequest calls, then inspect the{" "}
              <strong>Network</strong> tab for filters, Copy URL, redacted Copy
              cURL, and timeline entries.
            </p>
          </div>
          <div className="button-row">
            <button type="button" className="button" onClick={() => void fetchOk()}>
              Fetch 200 (redacted)
            </button>
            <button type="button" className="button" onClick={() => void fetchPost()}>
              Fetch POST JSON
            </button>
            <button type="button" className="button" onClick={() => void fetch404()}>
              Fetch 404 Error
            </button>
            <button type="button" className="button" onClick={() => void fetchFail()}>
              Fetch Network Error
            </button>
            <button type="button" className="button" onClick={() => void fetchSlow()}>
              Slow Fetch (~1.05s)
            </button>
            <button type="button" className="button" onClick={xhrGet}>
              XHR GET 200
            </button>
            <button type="button" className="button" onClick={xhrAbort}>
              XHR Abort
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => void parallelBurst()}
            >
              Parallel Burst (x5)
            </button>
          </div>
        </section>

        <section className="section">
          <div className="section-head">
            <h2>Recent Demo Requests</h2>
            <p>Confirm every call above appears cleanly in the HUD.</p>
          </div>
          {history.length === 0 ? (
            <p className="note">No requests triggered on this page yet.</p>
          ) : (
            <div className="output-list">
              {history.map((item) => (
                <div className="output-row" key={item.id}>
                  <span className="output-value">{item.label}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <aside className="sidebar">
        <section className="section">
          <div className="section-head">
            <h2>Privacy Guarantee</h2>
            <p>
              Headers like <code>Authorization</code>, <code>Cookie</code>,{" "}
              <code>Set-Cookie</code>, <code>X-API-Key</code>, and{" "}
              <code>X-Auth-Token</code> are always replaced with{" "}
              <code>[REDACTED]</code> before storage, cURL copy, JSON export, or
              AI report generation.
            </p>
          </div>
        </section>
      </aside>
    </div>
  );
}
