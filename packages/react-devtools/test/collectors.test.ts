import { afterEach, describe, expect, it } from "bun:test";
import { ConsoleCollector } from "../src/collectors/console-collector";

interface FakeWindow {
  addEventListener: (type: string, listener: (event: never) => void) => void;
  removeEventListener: (type: string, listener: (event: never) => void) => void;
}

function installFakeWindow(): {
  restore: () => void;
  dispatch: (type: string, event: unknown) => void;
} {
  const listeners = new Map<string, Set<(event: never) => void>>();
  const fakeWindow: FakeWindow = {
    addEventListener: (type, listener) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
  };
  const globalObject = globalThis as unknown as { window?: unknown };
  const hadWindow = "window" in globalObject;
  const previous = globalObject.window;
  globalObject.window = fakeWindow;
  return {
    restore: () => {
      if (hadWindow) globalObject.window = previous;
      else delete globalObject.window;
    },
    dispatch: (type, event) => {
      for (const listener of listeners.get(type) ?? []) {
        listener(event as never);
      }
    },
  };
}

describe("ConsoleCollector", () => {
  let restoreWindow: (() => void) | null = null;

  afterEach(() => {
    restoreWindow?.();
    restoreWindow = null;
  });

  it("captures patched console calls and flushes snapshots", async () => {
    const fake = installFakeWindow();
    restoreWindow = fake.restore;
    const originalLog = console.log;
    const originalWarn = console.warn;
    const collector = new ConsoleCollector(10);
    let updates = 0;
    const unsubscribe = collector.subscribe(() => {
      updates += 1;
    });
    collector.start();
    expect(console.log).not.toBe(originalLog);

    console.log("hello", { count: 2 });
    console.warn("careful");
    await new Promise((resolve) => setTimeout(resolve, 90));

    const entries = collector.getSnapshot();
    expect(updates).toBeGreaterThan(0);
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      level: "log",
      text: "hello { count: 2 }",
      source: "console",
    });
    expect(entries[1]).toMatchObject({
      level: "warn",
      text: "careful",
      source: "console",
    });

    collector.setPaused(true);
    console.log("ignored");
    await new Promise((resolve) => setTimeout(resolve, 90));
    expect(collector.getSnapshot()).toHaveLength(2);

    collector.setPaused(false);
    collector.reset();
    expect(collector.getSnapshot()).toHaveLength(0);
    unsubscribe();
    collector.stop();
    expect(console.log).toBe(originalLog);
    expect(console.warn).toBe(originalWarn);
  });

  it("tracks limits, window errors, unhandled rejections and clean stops", async () => {
    const fake = installFakeWindow();
    restoreWindow = fake.restore;
    const collector = new ConsoleCollector(2);
    collector.start();

    fake.dispatch("error", {
      message: "window exploded",
      error: new Error("window exploded"),
      filename: "app.js",
      lineno: 3,
      colno: 4,
    });
    fake.dispatch("unhandledrejection", {
      reason: new Error("promise failed"),
    });
    collector.ingestConsole("info", ["third"]);
    await new Promise((resolve) => setTimeout(resolve, 90));

    const entries = collector.getSnapshot();
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      level: "error",
      text: "Unhandled rejection: Error: promise failed",
      source: "rejection",
    });
    expect(entries[0]?.stack).toContain("promise failed");
    expect(entries[1]).toMatchObject({
      level: "info",
      text: "third",
      source: "console",
    });

    collector.reset();
    fake.dispatch("unhandledrejection", { reason: "plain reason" });
    await new Promise((resolve) => setTimeout(resolve, 90));
    expect(collector.getSnapshot()[0]).toMatchObject({
      text: "Unhandled rejection: plain reason",
      source: "rejection",
    });

    collector.stop();
    collector.ingestConsole("log", ["ignored-after-stop"]);
    expect(collector.getSnapshot()).toHaveLength(1);
  });

  it("does nothing when started without a browser window", () => {
    const collector = new ConsoleCollector();
    expect(() => collector.start()).not.toThrow();
    collector.ingestConsole("log", ["nope"]);
    expect(collector.getSnapshot()).toEqual([]);
    collector.stop();
  });
});
