import { describe, expect, it } from "bun:test";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  sanitizeSettings,
  saveSettings,
} from "../src/core/settings";
import { DEFAULT_STORAGE_KEY, createMemoryStorage } from "../src/core/storage";

describe("settings", () => {
  it("returns defaults for invalid payloads", () => {
    expect(sanitizeSettings(null, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("broken", DEFAULT_SETTINGS)).toEqual(
      DEFAULT_SETTINGS,
    );
    expect(sanitizeSettings([], DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });

  it("sanitizes partial and invalid values while keeping valid ones", () => {
    const sanitized = sanitizeSettings(
      {
        open: true,
        activeTab: "unknown",
        paused: "yes",
        outlines: true,
        themeMode: "dark",
        followHostTheme: false,
        collectors: { vitals: false, components: "nope", console: true },
        bubble: { side: "left", top: Number.POSITIVE_INFINITY },
      },
      DEFAULT_SETTINGS,
    );

    expect(sanitized.open).toBe(true);
    expect(sanitized.activeTab).toBe("overview");
    expect(sanitized.paused).toBe(false);
    expect(sanitized.outlines).toBe(true);
    expect(sanitized.themeMode).toBe("dark");
    expect(sanitized.followHostTheme).toBe(false);
    expect(sanitized.collectors).toEqual({
      vitals: false,
      components: true,
      console: true,
      network: true,
      resources: true,
      timeline: true,
      a11y: false,
      routes: true,
    });
    expect(sanitized.bubble).toEqual({
      side: "left",
      top: DEFAULT_SETTINGS.bubble.top,
    });
    expect(
      sanitizeSettings(
        {
          activeTab: "storage",
          panelSize: { width: 640, height: -10, maximized: true },
        },
        DEFAULT_SETTINGS,
      ),
    ).toMatchObject({
      activeTab: "storage",
      panelSize: { width: 640, height: null, maximized: true },
    });
  });

  it("round-trips settings through a storage adapter", () => {
    const storage = createMemoryStorage();
    const next = {
      ...DEFAULT_SETTINGS,
      open: true,
      activeTab: "console" as const,
      outlines: true,
    };
    saveSettings(storage, DEFAULT_STORAGE_KEY, next);
    expect(loadSettings(storage, DEFAULT_STORAGE_KEY)).toEqual(next);
  });

  it("falls back when storage throws or JSON is corrupt", () => {
    const storage = createMemoryStorage();
    storage.setItem("corrupt", "{not-json");
    expect(loadSettings(storage, "corrupt")).toEqual(DEFAULT_SETTINGS);

    const throwingStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(loadSettings(throwingStorage, "key")).toEqual(DEFAULT_SETTINGS);
    expect(() =>
      saveSettings(throwingStorage, "key", DEFAULT_SETTINGS),
    ).not.toThrow();
  });

  it("removes entries from memory storage", () => {
    const storage = createMemoryStorage();
    storage.setItem("a", "1");
    expect(storage.getItem("a")).toBe("1");
    storage.removeItem("a");
    expect(storage.getItem("a")).toBeNull();
  });
});

describe("settings theme mode", () => {
  it("normalizes legacy system mode to auto", () => {
    expect(
      sanitizeSettings({ themeMode: "system" }, DEFAULT_SETTINGS).themeMode,
    ).toBe("auto");
  });
});
