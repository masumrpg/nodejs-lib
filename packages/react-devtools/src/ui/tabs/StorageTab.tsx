import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatBytes } from "../../utils/format";
import { markScanIgnored } from "../../utils/scan-ignore";
import {
  clearAllBrowserStorage,
  clearAllCookies,
  clearWebStorage,
  deleteCache,
  deleteCookie,
  deleteIndexedDatabase,
  deleteWebStorageKey,
  getSafeLocalStorage,
  getSafeSessionStorage,
  listCaches,
  listIndexedDatabases,
  listServiceWorkerScopes,
  readCookies,
  readWebStorage,
  unregisterServiceWorkers,
  type CookieItem,
  type StorageKeyItem,
} from "../../utils/storage-cleaner";
import { IconReset, IconSearch, IconTrash } from "../icons";
import { Badge, EmptyState, IconButton, Switch } from "../primitives";
import type { DefaultTabProps } from "../tab-types";

type StorageFilter = "all" | "cookies" | "local" | "session" | "db";

export function StorageTab(props: DefaultTabProps) {
  markScanIgnored(props);
  const { strings, storageKey } = props;
  const [filter, setFilter] = useState<StorageFilter>("all");
  const [search, setSearch] = useState("");
  const [preserveDevTools, setPreserveDevTools] = useState(true);
  const [reloadAfterClear, setReloadAfterClear] = useState(false);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const [cookies, setCookies] = useState<CookieItem[]>([]);
  const [localItems, setLocalItems] = useState<StorageKeyItem[]>([]);
  const [sessionItems, setSessionItems] = useState<StorageKeyItem[]>([]);
  const [idbSupported, setIdbSupported] = useState(true);
  const [idbNames, setIdbNames] = useState<string[]>([]);
  const [cacheNames, setCacheNames] = useState<string[]>([]);
  const [swScopes, setSwScopes] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    setCookies(readCookies());
    setLocalItems(readWebStorage(getSafeLocalStorage()));
    setSessionItems(readWebStorage(getSafeSessionStorage()));
    const [idb, cachesRes, swRes] = await Promise.all([
      listIndexedDatabases(),
      listCaches(),
      listServiceWorkerScopes(),
    ]);
    setIdbSupported(idb.supported);
    setIdbNames(idb.names);
    setCacheNames(cachesRes);
    setSwScopes(swRes);
  }, []);

  useEffect(() => {
    void refresh();
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, [refresh]);

  const requestConfirm = (key: string, action: () => void | Promise<void>) => {
    if (confirmKey === key) {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
        confirmTimerRef.current = null;
      }
      setConfirmKey(null);
      void action();
      return;
    }
    setConfirmKey(key);
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
    }
    confirmTimerRef.current = window.setTimeout(() => {
      confirmTimerRef.current = null;
      setConfirmKey(null);
    }, 3000);
  };

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
  };

  const needle = search.trim().toLowerCase();
  const fCookies = useMemo(
    () =>
      needle
        ? cookies.filter(
            (c) =>
              c.name.toLowerCase().includes(needle) ||
              c.value.toLowerCase().includes(needle),
          )
        : cookies,
    [cookies, needle],
  );
  const fLocal = useMemo(
    () =>
      needle
        ? localItems.filter(
            (item) =>
              item.key.toLowerCase().includes(needle) ||
              item.value.toLowerCase().includes(needle),
          )
        : localItems,
    [localItems, needle],
  );
  const fSession = useMemo(
    () =>
      needle
        ? sessionItems.filter(
            (item) =>
              item.key.toLowerCase().includes(needle) ||
              item.value.toLowerCase().includes(needle),
          )
        : sessionItems,
    [needle, sessionItems],
  );
  const fIdb = useMemo(
    () =>
      needle
        ? idbNames.filter((name) => name.toLowerCase().includes(needle))
        : idbNames,
    [idbNames, needle],
  );
  const fCaches = useMemo(
    () =>
      needle
        ? cacheNames.filter((name) => name.toLowerCase().includes(needle))
        : cacheNames,
    [cacheNames, needle],
  );

  const dbCount = idbNames.length + cacheNames.length + swScopes.length;
  const totalCount =
    cookies.length + localItems.length + sessionItems.length + dbCount;

  const filters: readonly { value: StorageFilter; label: string; count: number }[] = [
    { value: "all", label: strings.storage.all, count: totalCount },
    { value: "cookies", label: strings.storage.cookies, count: cookies.length },
    { value: "local", label: strings.storage.local, count: localItems.length },
    {
      value: "session",
      label: strings.storage.session,
      count: sessionItems.length,
    },
    { value: "db", label: strings.storage.dbCache, count: dbCount },
  ];

  const handleClearAll = async () => {
    const res = await clearAllBrowserStorage({
      preserveKeys: preserveDevTools ? [storageKey] : [],
      reload: reloadAfterClear,
    });
    await refresh();
    showStatus(
      `Cleared ${res.cookies} cookie, ${res.local} local, ${res.session} session, ${res.indexedDb} DB, ${res.caches} cache, ${res.serviceWorkers} SW.`,
    );
  };

  return (
    <>
      <div className="dt-toolbar">
        <div className="dt-toolbar-row" style={{ justifyContent: "space-between" }}>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            onClick={() => void refresh()}
          >
            <IconReset size={12} />
            {strings.actions.refresh}
          </button>
          <button
            type="button"
            className="dt-btn dt-btn-sm"
            data-confirm={confirmKey === "all" ? "true" : undefined}
            onClick={() => requestConfirm("all", handleClearAll)}
          >
            <IconTrash size={12} />
            {confirmKey === "all"
              ? strings.actions.confirm
              : strings.storage.clearAll}
          </button>
        </div>

        <div className="dt-level-filters dt-scroll-row" role="group" aria-label="Storage filter">
          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              className="dt-level-filter"
              data-active={filter === item.value}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
              <span className="dt-level-count">{item.count}</span>
            </button>
          ))}
        </div>

        <div className="dt-toolbar-row">
          <div className="dt-input-wrap">
            <IconSearch size={14} />
            <input
              className="dt-input"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={strings.storage.searchPlaceholder}
              aria-label={strings.storage.searchPlaceholder}
            />
          </div>
        </div>
      </div>

      <div className="dt-card">
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title" style={{ fontSize: 11 }}>
              {strings.storage.preserveDevTools}
            </div>
          </div>
          <Switch
            label={strings.storage.preserveDevTools}
            checked={preserveDevTools}
            onChange={setPreserveDevTools}
          />
        </div>
        <div className="dt-setting-row">
          <div className="dt-setting-info">
            <div className="dt-setting-title" style={{ fontSize: 11 }}>
              {strings.storage.reloadAfterClear}
            </div>
          </div>
          <Switch
            label={strings.storage.reloadAfterClear}
            checked={reloadAfterClear}
            onChange={setReloadAfterClear}
          />
        </div>
      </div>

      {statusMsg ? (
        <div className="dt-tip" data-tone="success" role="status">
          <span className="dt-tip-dot" />
          <span>{statusMsg}</span>
        </div>
      ) : null}

      {filter === "all" && totalCount === 0 ? (
        <EmptyState
          icon={<IconTrash size={18} />}
          title={strings.storage.empty}
          hint={strings.storage.emptyHint}
        />
      ) : null}

      {filter === "all" || filter === "cookies" ? (
        <div className="dt-card">
          <div className="dt-card-head">
            <div className="dt-section-title">
              {strings.storage.cookies} ({fCookies.length})
            </div>
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              disabled={cookies.length === 0}
              data-confirm={confirmKey === "cookies" ? "true" : undefined}
              onClick={() =>
                requestConfirm("cookies", async () => {
                  const n = clearAllCookies();
                  await refresh();
                  showStatus(`Cleared ${n} cookie(s).`);
                })
              }
            >
              {confirmKey === "cookies"
                ? strings.actions.confirm
                : strings.storage.clearSection}
            </button>
          </div>
          {fCookies.length === 0 ? (
            <div className="dt-muted" style={{ fontSize: 11 }}>—</div>
          ) : (
            <div className="dt-list" style={{ gap: 4 }}>
              {fCookies.map((item) => (
                <div className="dt-storage-row" key={item.name}>
                  <div className="dt-storage-main">
                    <span className="dt-mono dt-storage-key">{item.name}</span>
                    <span className="dt-muted dt-storage-val" title={item.value}>
                      {item.value || "(empty)"}
                    </span>
                  </div>
                  <span className="dt-num dt-subtle" style={{ fontSize: 10 }}>
                    {formatBytes(item.sizeBytes)}
                  </span>
                  <IconButton
                    label={`Delete ${item.name}`}
                    onClick={() => {
                      deleteCookie(item.name);
                      void refresh();
                    }}
                  >
                    <IconTrash size={12} />
                  </IconButton>
                </div>
              ))}
            </div>
          )}
          <div className="dt-subtle" style={{ fontSize: 10, marginTop: 6 }}>
            {strings.storage.httpOnlyNote}
          </div>
        </div>
      ) : null}

      {filter === "all" || filter === "local" ? (
        <div className="dt-card">
          <div className="dt-card-head">
            <div className="dt-section-title">
              localStorage ({fLocal.length})
            </div>
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              disabled={localItems.length === 0}
              data-confirm={confirmKey === "local" ? "true" : undefined}
              onClick={() =>
                requestConfirm("local", async () => {
                  const n = clearWebStorage(
                    getSafeLocalStorage(),
                    preserveDevTools ? [storageKey] : [],
                  );
                  await refresh();
                  showStatus(`Cleared ${n} localStorage key(s).`);
                })
              }
            >
              {confirmKey === "local"
                ? strings.actions.confirm
                : strings.storage.clearSection}
            </button>
          </div>
          {fLocal.length === 0 ? (
            <div className="dt-muted" style={{ fontSize: 11 }}>—</div>
          ) : (
            <div className="dt-list" style={{ gap: 4 }}>
              {fLocal.map((item) => {
                const isInternal = item.key === storageKey;
                return (
                  <div className="dt-storage-row" key={item.key}>
                    <div className="dt-storage-main">
                      <span className="dt-comp-meta">
                        <span className="dt-mono dt-storage-key">
                          {item.key}
                        </span>
                        {isInternal ? (
                          <Badge tone="info">
                            {strings.storage.preservedBadge}
                          </Badge>
                        ) : null}
                      </span>
                      <span
                        className="dt-muted dt-storage-val"
                        title={item.value}
                      >
                        {item.value || "(empty)"}
                      </span>
                    </div>
                    <span className="dt-num dt-subtle" style={{ fontSize: 10 }}>
                      {formatBytes(item.sizeBytes)}
                    </span>
                    <IconButton
                      label={`Delete ${item.key}`}
                      onClick={() => {
                        deleteWebStorageKey(getSafeLocalStorage(), item.key);
                        void refresh();
                      }}
                    >
                      <IconTrash size={12} />
                    </IconButton>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {filter === "all" || filter === "session" ? (
        <div className="dt-card">
          <div className="dt-card-head">
            <div className="dt-section-title">
              sessionStorage ({fSession.length})
            </div>
            <button
              type="button"
              className="dt-btn dt-btn-sm"
              disabled={sessionItems.length === 0}
              data-confirm={confirmKey === "session" ? "true" : undefined}
              onClick={() =>
                requestConfirm("session", async () => {
                  const n = clearWebStorage(getSafeSessionStorage(), []);
                  await refresh();
                  showStatus(`Cleared ${n} sessionStorage key(s).`);
                })
              }
            >
              {confirmKey === "session"
                ? strings.actions.confirm
                : strings.storage.clearSection}
            </button>
          </div>
          {fSession.length === 0 ? (
            <div className="dt-muted" style={{ fontSize: 11 }}>—</div>
          ) : (
            <div className="dt-list" style={{ gap: 4 }}>
              {fSession.map((item) => (
                <div className="dt-storage-row" key={item.key}>
                  <div className="dt-storage-main">
                    <span className="dt-mono dt-storage-key">{item.key}</span>
                    <span className="dt-muted dt-storage-val" title={item.value}>
                      {item.value || "(empty)"}
                    </span>
                  </div>
                  <span className="dt-num dt-subtle" style={{ fontSize: 10 }}>
                    {formatBytes(item.sizeBytes)}
                  </span>
                  <IconButton
                    label={`Delete ${item.key}`}
                    onClick={() => {
                      deleteWebStorageKey(getSafeSessionStorage(), item.key);
                      void refresh();
                    }}
                  >
                    <IconTrash size={12} />
                  </IconButton>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {filter === "all" || filter === "db" ? (
        <>
          <div className="dt-card">
            <div className="dt-card-head">
              <div className="dt-section-title">
                {strings.storage.indexedDb} ({fIdb.length})
              </div>
              <button
                type="button"
                className="dt-btn dt-btn-sm"
                disabled={idbNames.length === 0}
                data-confirm={confirmKey === "idb" ? "true" : undefined}
                onClick={() =>
                  requestConfirm("idb", async () => {
                    let deleted = 0;
                    for (const name of idbNames) {
                      if (await deleteIndexedDatabase(name)) deleted += 1;
                    }
                    await refresh();
                    showStatus(`Deleted ${deleted} IndexedDB database(s).`);
                  })
                }
              >
                {confirmKey === "idb"
                  ? strings.actions.confirm
                  : strings.storage.clearSection}
              </button>
            </div>
            {!idbSupported ? (
              <div className="dt-muted" style={{ fontSize: 11 }}>
                {strings.storage.indexedDbUnsupported}
              </div>
            ) : fIdb.length === 0 ? (
              <div className="dt-muted" style={{ fontSize: 11 }}>—</div>
            ) : (
              <div className="dt-list" style={{ gap: 4 }}>
                {fIdb.map((name) => (
                  <div className="dt-storage-row" key={name}>
                    <span className="dt-mono dt-storage-key" style={{ flex: 1 }}>
                      {name}
                    </span>
                    <IconButton
                      label={`Delete DB ${name}`}
                      onClick={() => {
                        void deleteIndexedDatabase(name).then(() => refresh());
                      }}
                    >
                      <IconTrash size={12} />
                    </IconButton>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dt-card">
            <div className="dt-card-head">
              <div className="dt-section-title">
                {strings.storage.cacheApi} ({fCaches.length})
              </div>
              <button
                type="button"
                className="dt-btn dt-btn-sm"
                disabled={cacheNames.length === 0}
                data-confirm={confirmKey === "caches" ? "true" : undefined}
                onClick={() =>
                  requestConfirm("caches", async () => {
                    let deleted = 0;
                    for (const name of cacheNames) {
                      if (await deleteCache(name)) deleted += 1;
                    }
                    await refresh();
                    showStatus(`Deleted ${deleted} cache(s).`);
                  })
                }
              >
                {confirmKey === "caches"
                  ? strings.actions.confirm
                  : strings.storage.clearSection}
              </button>
            </div>
            {fCaches.length === 0 ? (
              <div className="dt-muted" style={{ fontSize: 11 }}>—</div>
            ) : (
              <div className="dt-list" style={{ gap: 4 }}>
                {fCaches.map((name) => (
                  <div className="dt-storage-row" key={name}>
                    <span className="dt-mono dt-storage-key" style={{ flex: 1 }}>
                      {name}
                    </span>
                    <IconButton
                      label={`Delete cache ${name}`}
                      onClick={() => {
                        void deleteCache(name).then(() => refresh());
                      }}
                    >
                      <IconTrash size={12} />
                    </IconButton>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="dt-card">
            <div className="dt-card-head">
              <div className="dt-section-title">
                {strings.storage.serviceWorkers} ({swScopes.length})
              </div>
              <button
                type="button"
                className="dt-btn dt-btn-sm"
                disabled={swScopes.length === 0}
                data-confirm={confirmKey === "sw" ? "true" : undefined}
                onClick={() =>
                  requestConfirm("sw", async () => {
                    const count = await unregisterServiceWorkers();
                    await refresh();
                    showStatus(`Unregistered ${count} service worker(s).`);
                  })
                }
              >
                {confirmKey === "sw"
                  ? strings.actions.confirm
                  : strings.storage.unregisterSw}
              </button>
            </div>
            {swScopes.length === 0 ? (
              <div className="dt-muted" style={{ fontSize: 11 }}>—</div>
            ) : (
              <div className="dt-list" style={{ gap: 4 }}>
                {swScopes.map((scope) => (
                  <div className="dt-storage-row" key={scope}>
                    <span className="dt-mono dt-storage-val">{scope}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </>
  );
}
