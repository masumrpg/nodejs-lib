import { describe, expect, it } from "bun:test";
import {
  clampPanelDimensions,
  clearWebStorage,
  listCaches,
  listIndexedDatabases,
  listServiceWorkerScopes,
  parseCookieString,
  readWebStorage,
} from "../src/utils/storage-cleaner";

function createMockStorage(initial: Record<string, string>): Storage {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe("storage-cleaner & panel resize math", () => {
  it("parses cookie strings safely with URI decoding", () => {
    const items = parseCookieString(
      "b_cookie=hello%20world; a_cookie=123; empty=",
    );
    expect(items.map((i) => i.name)).toEqual([
      "a_cookie",
      "b_cookie",
      "empty",
    ]);
    expect(items[1]?.value).toBe("hello world");
    expect(items[2]?.value).toBe("");
    expect(parseCookieString("")).toEqual([]);
  });

  it("clears web storage while preserving specified keys", () => {
    const area = createMockStorage({
      "masumdev:react-devtools:v1": '{"open":true}',
      app_token: "abc",
      app_theme: "dark",
    });
    expect(readWebStorage(area).length).toBe(3);

    const cleared = clearWebStorage(area, ["masumdev:react-devtools:v1"]);
    expect(cleared).toBe(2);
    expect(area.getItem("masumdev:react-devtools:v1")).toBe('{"open":true}');
    expect(area.getItem("app_token")).toBeNull();
    expect(area.getItem("app_theme")).toBeNull();
  });

  it("handles missing browser storage APIs gracefully in SSR", async () => {
    const idb = await listIndexedDatabases();
    expect(idb.supported).toBe(false);
    expect(idb.names).toEqual([]);
    expect(await listCaches()).toEqual([]);
    expect(await listServiceWorkerScopes()).toEqual([]);
  });

  it("clamps panel dimensions cleanly inside viewport bounds", () => {
    expect(clampPanelDimensions(100, 120, 1440, 900)).toEqual({
      width: 440,
      height: 400,
    });
    expect(clampPanelDimensions(2000, 2000, 1024, 700)).toEqual({
      width: 1000,
      height: 604,
    });
    expect(clampPanelDimensions(200, 200, 380, 600)).toEqual({
      width: 356,
      height: 400,
    });
    expect(clampPanelDimensions(620, 540, 1440, 900)).toEqual({
      width: 620,
      height: 540,
    });
  });
});
