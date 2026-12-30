import { describe, expect, it } from "bun:test";
import { NetworkCollector } from "../src/collectors/network-collector";
import { ResourceCollector } from "../src/collectors/resource-collector";
import {
  isDevToolsComponentName,
  isDevToolsInternalStack,
  isDevToolsInternalUrl,
} from "../src/utils/self-filter";

describe("self-filter (DevTools never scans itself)", () => {
  it("excludes internal DevTools and react-scan URLs from resources and network", () => {
    expect(
      isDevToolsInternalUrl(
        "http://localhost:5173/@fs/home/user/packages/react-devtools/dist/dev.mjs",
      ),
    ).toBe(true);
    expect(
      isDevToolsInternalUrl("https://unpkg.com/react-scan/dist/auto.global.js"),
    ).toBe(true);
    expect(isDevToolsInternalUrl("http://localhost:5173/src/App.tsx")).toBe(
      false,
    );

    const resources = new ResourceCollector();
    resources.ingestEntries([
      {
        name: "http://localhost:5173/@fs/repo/packages/react-devtools/dist/dev.mjs",
        initiatorType: "script",
        duration: 664,
        transferSize: 6_700_000,
        encodedBodySize: 6_700_000,
        startTime: 10,
      },
      {
        name: "http://localhost:5173/src/pages/OverviewPage.tsx",
        initiatorType: "script",
        duration: 40,
        transferSize: 22_000,
        encodedBodySize: 22_000,
        startTime: 20,
      },
    ] as unknown as PerformanceResourceTiming[]);
    expect(resources.getSnapshot().length).toBe(1);
    expect(resources.getSnapshot()[0]?.name).toContain("OverviewPage.tsx");

    const network = new NetworkCollector();
    (network as unknown as { started: boolean }).started = true;
    network.ingest({
      method: "GET",
      url: "https://registry.npmjs.org/react-scan",
      status: 200,
      ok: true,
      durationMs: 388,
      sizeBytes: 0,
      contentType: "application/json",
      initiator: "fetch",
      headers: {},
      timestamp: Date.now(),
    });
    expect(network.getSnapshot().length).toBe(0);
  });

  it("ignores internal component names and internal stack frames", () => {
    expect(isDevToolsComponentName("HudPanel")).toBe(true);
    expect(isDevToolsComponentName("NetworkTab")).toBe(true);
    expect(isDevToolsComponentName("AlertsDrawer")).toBe(true);
    expect(isDevToolsComponentName("CommandPalette")).toBe(true);
    expect(isDevToolsComponentName("OrderCard")).toBe(false);

    expect(
      isDevToolsInternalStack(
        "at HudPanel (http://localhost:5173/@fs/repo/packages/react-devtools/dist/dev.mjs:12:4)",
      ),
    ).toBe(true);
    expect(
      isDevToolsInternalStack(
        "at Demo (http://localhost:5173/src/pages/ConsolePage.tsx:10:2)",
      ),
    ).toBe(false);
  });
});
