import { describe, expect, it } from "bun:test";
import { ResourceCollector } from "../src/collectors/resource-collector";
import { TimelineCollector } from "../src/collectors/timeline-collector";

describe("ResourceCollector & TimelineCollector", () => {
  it("deduplicates resource timing entries and flags slow/large assets", () => {
    const collector = new ResourceCollector({ limit: 10 });
    const entries = [
      {
        name: "https://example.com/app.js",
        initiatorType: "script",
        duration: 420.4,
        transferSize: 12000,
        encodedBodySize: 11000,
        startTime: 10,
      },
      {
        name: "https://example.com/app.js",
        initiatorType: "script",
        duration: 420.4,
        transferSize: 12000,
        encodedBodySize: 11000,
        startTime: 10,
      },
      {
        name: "https://example.com/hero.png",
        initiatorType: "img",
        duration: 80,
        transferSize: 300 * 1024,
        encodedBodySize: 300 * 1024,
        startTime: 40,
      },
    ] as unknown as PerformanceResourceTiming[];

    collector.ingestEntries(entries);
    const snap = collector.getSnapshot();
    expect(snap.length).toBe(2);
    expect(snap[0]?.slow).toBe(true);
    expect(snap[1]?.slow).toBe(true);
  });

  it("correlates slow component renders with preceding interactions", () => {
    const timeline = new TimelineCollector({
      timelineLimit: 10,
      componentTimelineLimit: 10,
    });
    timeline.recordInteraction("click", 35);
    timeline.recordComponentRender(
      {
        componentName: "SlowList",
        timeMs: 22.5,
        unnecessary: false,
        phase: "update",
        changeReasons: ["state:tick(number)"],
        timestamp: Date.now() + 20,
      },
      16,
      "/demo",
    );

    const samples = timeline.getComponentSamplesSnapshot();
    expect(samples.length).toBe(1);
    expect(samples[0]?.interactionLabel).toBe("click");

    const events = timeline.getEventsSnapshot();
    expect(events.map((e) => e.kind)).toEqual(["interaction", "slow_render"]);
  });
});
