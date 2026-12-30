import { useCallback, useEffect, useState } from "react";

interface StorageCounts {
  cookies: number;
  local: number;
  session: number;
  idb: number;
  caches: number;
}

export function StoragePage() {
  const [counts, setCounts] = useState<StorageCounts>({
    cookies: 0,
    local: 0,
    session: 0,
    idb: 0,
    caches: 0,
  });
  const [status, setStatus] = useState("Idle");

  const refreshCounts = useCallback(async () => {
    const cookies = document.cookie
      ? document.cookie.split(";").filter((s) => s.trim()).length
      : 0;
    const local = window.localStorage.length;
    const session = window.sessionStorage.length;
    let idb = 0;
    const idbFactory = indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string }>>;
    };
    if (typeof idbFactory.databases === "function") {
      try {
        idb = (await idbFactory.databases()).length;
      } catch {
        idb = 0;
      }
    }
    let cacheCount = 0;
    if (typeof caches !== "undefined") {
      try {
        cacheCount = (await caches.keys()).length;
      } catch {
        cacheCount = 0;
      }
    }
    setCounts({ cookies, local, session, idb, caches: cacheCount });
  }, []);

  useEffect(() => {
    void refreshCounts();
  }, [refreshCounts]);

  const seedCookies = () => {
    document.cookie = "demo_session=abc123; path=/";
    document.cookie = "demo_theme=dark; path=/";
    document.cookie = "demo_ab_group=variant_b; path=/";
    setStatus("Seeded 3 sample cookies");
    void refreshCounts();
  };

  const seedLocal = () => {
    window.localStorage.setItem("app_draft_post", JSON.stringify({ title: "Hello DevTools" }));
    window.localStorage.setItem("app_sidebar_state", "expanded");
    window.localStorage.setItem("app_feature_flags", JSON.stringify({ beta: true }));
    setStatus("Seeded 3 localStorage keys");
    void refreshCounts();
  };

  const seedSession = () => {
    window.sessionStorage.setItem("wizard_step", "3");
    window.sessionStorage.setItem("checkout_token", "tmp_sess_99");
    setStatus("Seeded 2 sessionStorage keys");
    void refreshCounts();
  };

  const seedIndexedDb = async () => {
    await new Promise<void>((resolve) => {
      try {
        const req = indexedDB.open("devtools-demo-db", 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("items")) {
            db.createObjectStore("items", { keyPath: "id" });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction("items", "readwrite");
            tx.objectStore("items").put({ id: 1, name: "Sample record" });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              resolve();
            };
          } catch {
            db.close();
            resolve();
          }
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    setStatus("Seeded IndexedDB database (devtools-demo-db)");
    void refreshCounts();
  };

  const seedCache = async () => {
    if (typeof caches === "undefined") {
      setStatus("Cache API unavailable in this context");
      return;
    }
    try {
      const cache = await caches.open("devtools-demo-cache-v1");
      await cache.put(
        "/__devtools_demo_cached__",
        new Response(JSON.stringify({ cached: true }), {
          headers: { "Content-Type": "application/json" },
        }),
      );
      setStatus("Seeded Cache API (devtools-demo-cache-v1)");
    } catch {
      setStatus("Failed to seed Cache API");
    }
    void refreshCounts();
  };

  const seedAll = async () => {
    seedCookies();
    seedLocal();
    seedSession();
    await seedIndexedDb();
    await seedCache();
    setStatus("Seeded cookies, localStorage, sessionStorage, IndexedDB, and Cache API");
  };

  return (
    <div className="workspace">
      <div className="main-column">
        <section className="section">
          <div className="section-head">
            <h2>Storage & Cookie Cleaner Lab</h2>
            <p>
              Seed sample browser storage across every supported surface, then
              open the <strong>Storage</strong> tab in the HUD to inspect,
              filter, delete individual entries, or run <strong>Clear all</strong>{" "}
              (with 2-step confirmation and DevTools key protection).
            </p>
          </div>
          <div className="button-row">
            <button
              type="button"
              className="button button-primary"
              onClick={() => void seedAll()}
            >
              Seed All at Once
            </button>
            <button type="button" className="button" onClick={seedCookies}>
              Seed Cookies (3)
            </button>
            <button type="button" className="button" onClick={seedLocal}>
              Seed localStorage (3)
            </button>
            <button type="button" className="button" onClick={seedSession}>
              Seed sessionStorage (2)
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void seedIndexedDb()}
            >
              Seed IndexedDB
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void seedCache()}
            >
              Seed Cache API
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void refreshCounts()}
            >
              Refresh Counts
            </button>
          </div>
          <p className="field-meta">Status: {status}</p>
        </section>

        <section className="section">
          <div className="section-head">
            <h2>Live Page Counts</h2>
          </div>
          <div className="demo-grid">
            <div className="output-row">
              <span className="output-name">Cookies</span>
              <span className="output-value">{counts.cookies}</span>
            </div>
            <div className="output-row">
              <span className="output-name">localStorage</span>
              <span className="output-value">{counts.local}</span>
            </div>
            <div className="output-row">
              <span className="output-name">sessionStorage</span>
              <span className="output-value">{counts.session}</span>
            </div>
            <div className="output-row">
              <span className="output-name">IndexedDB / Cache</span>
              <span className="output-value">
                {counts.idb} / {counts.caches}
              </span>
            </div>
          </div>
        </section>
      </div>

      <aside className="sidebar">
        <section className="section">
          <div className="section-head">
            <h2>Resize Panel Tip</h2>
            <p>
              Drag any of the <strong>4 edges</strong> or{" "}
              <strong>4 corners</strong> of the HUD panel to expand it, click
              the <strong>Maximize</strong> icon in the header, or double-click
              any edge/corner to reset its size.
            </p>
          </div>
        </section>
      </aside>
    </div>
  );
}
