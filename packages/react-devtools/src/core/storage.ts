import type { DevToolsStorage } from "../types";

export function createMemoryStorage(): DevToolsStorage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

let fallbackStorage: DevToolsStorage | null = null;

export function getDefaultStorage(): DevToolsStorage {
  if (typeof window === "undefined") {
    if (!fallbackStorage) fallbackStorage = createMemoryStorage();
    return fallbackStorage;
  }
  if (!fallbackStorage) fallbackStorage = createMemoryStorage();
  try {
    const testKey = "__masumdev_devtools_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    const local = window.localStorage;
    return {
      getItem: (key) => {
        try {
          return local.getItem(key);
        } catch {
          return fallbackStorage?.getItem(key) ?? null;
        }
      },
      setItem: (key, value) => {
        try {
          local.setItem(key, value);
        } catch {
          fallbackStorage?.setItem(key, value);
        }
      },
      removeItem: (key) => {
        try {
          local.removeItem(key);
        } catch {
          fallbackStorage?.removeItem(key);
        }
      },
    };
  } catch {
    return fallbackStorage;
  }
}

export const DEFAULT_STORAGE_KEY = "masumdev:react-devtools:v1";
