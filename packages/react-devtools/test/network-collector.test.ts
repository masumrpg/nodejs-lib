import { describe, expect, it } from "bun:test";
import {
  buildCurlCommand,
  NetworkCollector,
  REDACTED_VALUE,
  redactHeaders,
  summarizeNetwork,
} from "../src/collectors/network-collector";

describe("NetworkCollector", () => {
  it("redacts sensitive headers and generates safe cURL commands", () => {
    const redacted = redactHeaders({
      Authorization: "Bearer super-secret",
      Cookie: "sid=123",
      "X-API-Key": "key-456",
      "Content-Type": "application/json",
    });
    expect(redacted.Authorization).toBe(REDACTED_VALUE);
    expect(redacted.Cookie).toBe(REDACTED_VALUE);
    expect(redacted["X-API-Key"]).toBe(REDACTED_VALUE);
    expect(redacted["Content-Type"]).toBe("application/json");

    const collector = new NetworkCollector({ slowRequestMs: 500 });
    const entry = collector.recordManual({
      method: "post",
      url: "https://example.com/api/items",
      status: 201,
      ok: true,
      durationMs: 620,
      sizeBytes: 1024,
      headers: {
        Authorization: "Bearer hidden",
        "Content-Type": "application/json",
      },
    });
    expect(entry.slow).toBe(true);
    expect(entry.headers.Authorization).toBe(REDACTED_VALUE);

    const curl = buildCurlCommand(entry);
    expect(curl).toContain("curl -X 'POST'");
    expect(curl).toContain("[REDACTED]");
    expect(curl).not.toContain("hidden");
  });

  it("summarizes totals, errors, slow counts, and caps entries", () => {
    const collector = new NetworkCollector({ limit: 3, slowRequestMs: 200 });
    collector.recordManual({
      method: "GET",
      url: "/a",
      status: 200,
      ok: true,
      durationMs: 50,
      sizeBytes: 100,
    });
    collector.recordManual({
      method: "GET",
      url: "/b",
      status: 500,
      ok: false,
      durationMs: 300,
      sizeBytes: 200,
    });
    collector.recordManual({
      method: "GET",
      url: "/c",
      status: 200,
      ok: true,
      durationMs: 100,
      sizeBytes: 300,
    });
    collector.recordManual({
      method: "GET",
      url: "/d",
      status: 0,
      ok: false,
      durationMs: 250,
      error: "Failed",
    });

    const snap = collector.getSnapshot();
    expect(snap.length).toBe(3);
    expect(snap[0]?.url).toBe("/b");

    const summary = summarizeNetwork(snap);
    expect(summary.total).toBe(3);
    expect(summary.errors).toBe(2);
    expect(summary.slow).toBe(2);
    expect(summary.totalBytes).toBe(500);
  });
});
