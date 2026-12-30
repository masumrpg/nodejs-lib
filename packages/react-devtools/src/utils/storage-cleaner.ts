export interface CookieItem {
  name: string;
  value: string;
  sizeBytes: number;
}

export interface StorageKeyItem {
  key: string;
  value: string;
  sizeBytes: number;
}

export interface IndexedDbListResult {
  supported: boolean;
  names: string[];
}

export interface ClearAllResult {
  cookies: number;
  local: number;
  session: number;
  indexedDb: number;
  caches: number;
  serviceWorkers: number;
}

function byteLength(value: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(value).byteLength;
  }
  return value.length;
}

export function parseCookieString(raw: string): CookieItem[] {
  if (!raw || !raw.trim()) return [];
  const items: CookieItem[] = [];
  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eqIdx = trimmed.indexOf("=");
    const rawName = eqIdx === -1 ? trimmed : trimmed.slice(0, eqIdx);
    const rawVal = eqIdx === -1 ? "" : trimmed.slice(eqIdx + 1);
    const name = rawName.trim();
    if (!name) continue;
    let decoded = rawVal;
    try {
      decoded = decodeURIComponent(rawVal);
    } catch {
      decoded = rawVal;
    }
    items.push({
      name,
      value: decoded,
      sizeBytes: byteLength(`${name}=${rawVal}`),
    });
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export function readCookies(): CookieItem[] {
  if (typeof document === "undefined") return [];
  try {
    return parseCookieString(document.cookie || "");
  } catch {
    return [];
  }
}

export function deleteCookie(name: string): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const expired = "expires=Thu, 01 Jan 1970 00:00:00 GMT";
  const pathParts = (window.location?.pathname ?? "/").split("/").filter(Boolean);
  const paths = new Set<string>(["/"]);
  let acc = "";
  for (const seg of pathParts) {
    acc += `/${seg}`;
    paths.add(acc);
  }
  const hostname = window.location?.hostname ?? "";
  const domains = hostname ? ["", hostname, `.${hostname}`] : [""];
  const encoded = encodeURIComponent(name);

  for (const path of paths) {
    for (const domain of domains) {
      const domainPart = domain ? `; domain=${domain}` : "";
      try {
        document.cookie = `${name}=; ${expired}; path=${path}${domainPart}`;
        if (encoded !== name) {
          document.cookie = `${encoded}=; ${expired}; path=${path}${domainPart}`;
        }
      } catch {
        // Ignore restricted cookie mutations.
      }
    }
  }
}

export function clearAllCookies(): number {
  const list = readCookies();
  for (const item of list) {
    deleteCookie(item.name);
  }
  return list.length;
}

export function readWebStorage(area: Storage | undefined): StorageKeyItem[] {
  if (!area) return [];
  const items: StorageKeyItem[] = [];
  try {
    for (let i = 0; i < area.length; i += 1) {
      const key = area.key(i);
      if (key === null) continue;
      const value = area.getItem(key) ?? "";
      items.push({
        key,
        value,
        sizeBytes: byteLength(key) + byteLength(value),
      });
    }
  } catch {
    return [];
  }
  return items.sort((a, b) => a.key.localeCompare(b.key));
}

export function deleteWebStorageKey(
  area: Storage | undefined,
  key: string,
): boolean {
  if (!area) return false;
  try {
    area.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function clearWebStorage(
  area: Storage | undefined,
  preserveKeys: readonly string[] = [],
): number {
  if (!area) return 0;
  const preserve = new Set(preserveKeys);
  const toRemove: string[] = [];
  try {
    for (let i = 0; i < area.length; i += 1) {
      const key = area.key(i);
      if (key !== null && !preserve.has(key)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      area.removeItem(key);
    }
  } catch {
    return toRemove.length;
  }
  return toRemove.length;
}

export async function listIndexedDatabases(): Promise<IndexedDbListResult> {
  if (typeof indexedDB === "undefined") {
    return { supported: false, names: [] };
  }
  const idb = indexedDB as IDBFactory & {
    databases?: () => Promise<Array<{ name?: string }>>;
  };
  if (typeof idb.databases !== "function") {
    return { supported: false, names: [] };
  }
  try {
    const dbs = await idb.databases();
    const names = dbs
      .map((entry) => entry.name ?? "")
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    return { supported: true, names };
  } catch {
    return { supported: false, names: [] };
  }
}

export async function deleteIndexedDatabase(name: string): Promise<boolean> {
  if (typeof indexedDB === "undefined") return false;
  return new Promise<boolean>((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
      req.onblocked = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function listCaches(): Promise<string[]> {
  if (typeof caches === "undefined" || typeof caches.keys !== "function") {
    return [];
  }
  try {
    const keys = await caches.keys();
    return [...keys].sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

export async function deleteCache(name: string): Promise<boolean> {
  if (typeof caches === "undefined" || typeof caches.delete !== "function") {
    return false;
  }
  try {
    return await caches.delete(name);
  } catch {
    return false;
  }
}

export async function listServiceWorkerScopes(): Promise<string[]> {
  if (
    typeof navigator === "undefined" ||
    !navigator.serviceWorker ||
    typeof navigator.serviceWorker.getRegistrations !== "function"
  ) {
    return [];
  }
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    return regs.map((reg) => reg.scope);
  } catch {
    return [];
  }
}

export async function unregisterServiceWorkers(): Promise<number> {
  if (
    typeof navigator === "undefined" ||
    !navigator.serviceWorker ||
    typeof navigator.serviceWorker.getRegistrations !== "function"
  ) {
    return 0;
  }
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    let count = 0;
    for (const reg of regs) {
      if (await reg.unregister()) count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

export function getSafeLocalStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function getSafeSessionStorage(): Storage | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

export async function clearAllBrowserStorage(options: {
  preserveKeys?: readonly string[];
  reload?: boolean;
} = {}): Promise<ClearAllResult> {
  const preserveKeys = options.preserveKeys ?? [];
  const cookies = clearAllCookies();
  const local = clearWebStorage(getSafeLocalStorage(), preserveKeys);
  const session = clearWebStorage(getSafeSessionStorage(), []);

  let indexedDb = 0;
  const dbList = await listIndexedDatabases();
  for (const name of dbList.names) {
    if (await deleteIndexedDatabase(name)) indexedDb += 1;
  }

  let cacheCount = 0;
  const cacheNames = await listCaches();
  for (const name of cacheNames) {
    if (await deleteCache(name)) cacheCount += 1;
  }

  const serviceWorkers = await unregisterServiceWorkers();

  if (options.reload && typeof window !== "undefined") {
    window.setTimeout(() => {
      window.location.reload();
    }, 120);
  }

  return {
    cookies,
    local,
    session,
    indexedDb,
    caches: cacheCount,
    serviceWorkers,
  };
}

export const MIN_PANEL_WIDTH = 440;
export const MIN_PANEL_HEIGHT = 400;

export function clampPanelDimensions(
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
): { width: number; height: number } {
  const maxW = Math.max(320, viewportWidth - 24);
  const maxH = Math.max(360, viewportHeight - 96);
  const minW = Math.min(MIN_PANEL_WIDTH, maxW);
  const minH = Math.min(MIN_PANEL_HEIGHT, maxH);
  return {
    width: Math.round(Math.min(maxW, Math.max(minW, width))),
    height: Math.round(Math.min(maxH, Math.max(minH, height))),
  };
}
