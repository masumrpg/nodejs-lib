import { describe, expect, it } from "bun:test";
import { markScanIgnored, setScanIgnorer } from "../src/utils/scan-ignore";

describe("scan ignore bridge", () => {
  it("queues props until an ignorer is available, then forwards directly", () => {
    const queued = { name: "QueuedComponent" };
    markScanIgnored(queued);
    markScanIgnored(null);
    markScanIgnored("not-an-object");

    const seen: unknown[] = [];
    setScanIgnorer((node) => seen.push(node));
    expect(seen).toEqual([queued]);

    const direct = { name: "DirectComponent" };
    markScanIgnored(direct);
    expect(seen).toEqual([queued, direct]);
  });
});
