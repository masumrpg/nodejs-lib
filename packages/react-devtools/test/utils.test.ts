import { describe, expect, it } from "bun:test";
import {
  clamp,
  formatBytes,
  formatMs,
  formatNumber,
  formatTime,
} from "../src/utils/format";
import { matchesShortcut, parseShortcut } from "../src/utils/misc";
import { buildReport } from "../src/utils/report";
import { serializeArg } from "../src/utils/serialize";
import { getStrings } from "../src/core/i18n";
import { DEFAULT_SETTINGS } from "../src/core/settings";
import type { DevToolsApi } from "../src/types";

describe("utils", () => {
  it("formats values safely", () => {
    expect(formatMs(Number.NaN)).toBe("—");
    expect(formatMs(12.34)).toBe("12.3ms");
    expect(formatMs(123.4)).toBe("123ms");
    expect(formatMs(1234)).toBe("1.23s");
    expect(formatNumber(12345)).toBe("12,345");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(3 * 1024 * 1024)).toBe("3.0 MB");
    expect(formatTime(new Date(2024, 0, 2, 3, 4, 5).getTime())).toBe(
      "03:04:05",
    );
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-2, 0, 3)).toBe(0);
  });

  it("parses and matches shortcuts", () => {
    expect(parseShortcut("Alt+Shift+D")).toEqual({
      ctrl: false,
      meta: false,
      alt: true,
      shift: true,
      key: "d",
    });
    expect(parseShortcut("Cmd+Control+K")).toEqual({
      ctrl: true,
      meta: true,
      alt: false,
      shift: false,
      key: "k",
    });
    expect(parseShortcut("")).toBeNull();
    const event = {
      key: "D",
      ctrlKey: false,
      metaKey: false,
      altKey: true,
      shiftKey: true,
    } as KeyboardEvent;
    expect(matchesShortcut(event, "Alt+Shift+D")).toBe(true);
    expect(matchesShortcut(event, "Alt+D")).toBe(false);
    expect(
      matchesShortcut(
        {
          key: "x",
          ctrlKey: false,
          metaKey: false,
          altKey: false,
          shiftKey: false,
        } as KeyboardEvent,
        "Alt+Shift+D",
      ),
    ).toBe(false);
    expect(matchesShortcut(event, "NotAReal")).toBe(false);
  });

  it("serializes console arguments without throwing", () => {
    expect(serializeArg("hello")).toMatchObject({
      kind: "string",
      preview: "hello",
    });
    expect(serializeArg(42)).toMatchObject({ preview: "42" });
    expect(serializeArg(null)).toMatchObject({ kind: "null", preview: "null" });
    expect(serializeArg(undefined)).toMatchObject({ preview: "undefined" });
    expect(serializeArg(10n).preview).toBe("10n");
    expect(serializeArg(Symbol("x")).preview).toBe("Symbol(x)");
    expect(serializeArg(function namedFn() {}).preview).toBe("ƒ namedFn()");
    expect(serializeArg(new Error("boom")).preview).toBe("Error: boom");
    expect(serializeArg(new Date("2024-01-02T03:04:05.000Z")).preview).toBe(
      "2024-01-02T03:04:05.000Z",
    );
    expect(serializeArg(new Date("bad")).preview).toBe("Invalid Date");
    expect(serializeArg(/abc/gi).preview).toBe("/abc/gi");
    const circular: Record<string, unknown> = { name: "loop" };
    circular.self = circular;
    expect(serializeArg(circular).detail).toContain("[Circular]");
    expect(serializeArg({ a: { b: { c: { d: { e: 1 } } } } }).detail).toContain(
      "[Object]",
    );
    expect(serializeArg(new Map([["a", 1]])).detail).toContain("Map(1)");
    expect(serializeArg(new Set([1, 2])).detail).toContain("Set(2)");
    expect(serializeArg(new Uint8Array([1, 2])).detail).toBe(
      "[object Uint8Array]",
    );
    const getter = {};
    Object.defineProperty(getter, "bad", {
      enumerable: true,
      get() {
        throw new Error("nope");
      },
    });
    expect(serializeArg(getter).detail).toContain("[Thrown]");
    const long = "a".repeat(1500);
    expect(serializeArg(long).preview.length).toBeLessThanOrEqual(181);
    expect(
      serializeArg({
        $$typeof: Symbol.for("react.element"),
        type: "div",
        key: "k",
      }).preview,
    ).toBe("<div key=k />");
  });

  it("builds markdown reports for both locales", () => {
    const api: DevToolsApi = {
      vitals: {
        fps: 60,
        avgFrameMs: 16.6,
        worstFrameMs: 16.6,
        jankFrames: 0,
        severeDrops: 0,
        fpsHistory: [60, 60],
        longTaskCount: 0,
        maxLongTaskMs: 0,
        lcpMs: 1200,
        clsScore: 0.01,
        inpMs: 50,
        heapUsedMb: 12,
        heapLimitMb: 2048,
        domNodeCount: 100,
      },
      components: [
        {
          componentName: "SlowCard",
          renderCount: 4,
          unnecessaryCount: 2,
          totalTimeMs: 80,
          avgTimeMs: 20,
          maxTimeMs: 30,
          lastTimeMs: 20,
          lastPhase: "update",
          lastChangeReasons: ["prop:x(number)"],
          recentRenderTimestamps: [1, 2, 3, 4],
          lastRenderedAt: Date.now(),
          status: "needs_optimization",
          recommendations: ["Memoize the card."],
        },
      ],
      logs: [
        {
          id: 1,
          level: "error",
          timestamp: Date.now(),
          args: [serializeArg("Oops")],
          text: "Oops",
          source: "console",
        },
      ],
      settings: DEFAULT_SETTINGS,
      health: {
        score: 80,
        status: "watch",
        recommendations: ["Reduce long tasks."],
      },
      controls: {
        open: () => {},
        close: () => {},
        toggleOpen: () => {},
        setTab: () => {},
        setPaused: () => {},
        togglePaused: () => {},
        reset: () => {},
        setOutlines: () => {},
        toggleOutlines: () => {},
        updateSettings: () => {},
        copyReport: async () => false,
      },
    };

    const en = buildReport({
      vitals: api.vitals,
      components: api.components,
      logs: api.logs,
      health: api.health,
      strings: getStrings("en"),
      locale: "en",
    });
    expect(en).toContain("# React DevTools report");
    expect(en).toContain("**SlowCard**");
    expect(en).toContain("Memoize the card.");
    expect(en).toContain("- Oops");
    expect(en).toContain("Reduce long tasks.");

    const id = getStrings("id");
    expect(id.tabs.overview).toBe("Ringkasan");
    expect(id.overview.issueCount(1)).toBe("1 masalah");
    expect(getStrings("en").components.renderCount(2)).toBe("2 renders");

    const empty = buildReport({
      vitals: api.vitals,
      components: [],
      logs: [],
      health: api.health,
      strings: getStrings("en"),
      locale: "en",
    });
    expect(empty).toContain("- None");
  });
});
