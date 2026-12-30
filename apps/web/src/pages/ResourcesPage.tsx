import { useState } from "react";

interface AssetPreview {
  id: number;
  label: string;
  src: string;
}

export function ResourcesPage() {
  const [assets, setAssets] = useState<AssetPreview[]>([]);
  const [status, setStatus] = useState("Idle");

  const loadBlobImage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 960, 360);
      grad.addColorStop(0, "#18181b");
      grad.addColorStop(1, "#33cdcf");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 360);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 36px system-ui";
      ctx.fillText("Resource Timing Sample Asset", 48, 195);
    }
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      setAssets((prev) => [
        { id: Date.now(), label: `Generated PNG (${Math.round(blob.size / 1024)} KB)`, src: url },
        ...prev,
      ].slice(0, 3));
      setStatus(`Loaded generated blob image (${Math.round(blob.size / 1024)} KB)`);
    }, "image/png");
  };

  const triggerMultipleFetches = async () => {
    setStatus("Fetching asset timing samples...");
    await Promise.allSettled([
      fetch(`${window.location.origin}/index.html?asset=bundle-a`),
      fetch(`${window.location.origin}/index.html?asset=bundle-b`),
      fetch(`${window.location.origin}/index.html?asset=styles`),
    ]);
    setStatus("Requested 3 same-origin resources. Check Overview -> Slow & Large Resources.");
  };

  const clearAssets = () => {
    for (const item of assets) {
      URL.revokeObjectURL(item.src);
    }
    setAssets([]);
    setStatus("Cleared generated previews");
  };

  return (
    <div className="workspace">
      <div className="main-column">
        <section className="section">
          <div className="section-head">
            <h2>Resource Timing Lab</h2>
            <p>
              Generates real browser assets observed by{" "}
              <code>PerformanceObserver(&quot;resource&quot;)</code>. Open{" "}
              <strong>Overview -&gt; Slow &amp; Large Resources</strong> and
              switch between <em>Slowest</em> and <em>Largest</em>.
            </p>
          </div>
          <div className="button-row">
            <button
              type="button"
              className="button button-primary"
              onClick={loadBlobImage}
            >
              Generate Canvas PNG
            </button>
            <button
              type="button"
              className="button"
              onClick={() => void triggerMultipleFetches()}
            >
              Load 3 Timing Samples
            </button>
            <button type="button" className="button" onClick={clearAssets}>
              Clear Previews
            </button>
          </div>
          <p className="field-meta">Status: {status}</p>
        </section>

        {assets.length > 0 ? (
          <section className="section">
            <div className="section-head">
              <h2>Rendered Assets</h2>
            </div>
            <div className="asset-grid">
              {assets.map((item) => (
                <figure key={item.id} className="asset-card">
                  <img src={item.src} alt={item.label} className="asset-img" />
                  <figcaption className="action-hint">{item.label}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <aside className="sidebar">
        <section className="section">
          <div className="section-head">
            <h2>Thresholds</h2>
            <p>
              Resources are flagged slow/large when duration &gt;= 300ms or
              transferSize &gt;= 250 KB.
            </p>
          </div>
        </section>
      </aside>
    </div>
  );
}
