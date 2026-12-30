import {
  DEFAULT_BUDGETS,
  DEFAULT_THRESHOLDS,
  type NetworkEntry,
  type NetworkInitiator,
  type NetworkSummary,
} from "../types";
import { isDevToolsInternalUrl } from "../utils/self-filter";

const REDACTED_HEADER_KEYS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "proxy-authorization",
  "x-auth-token",
]);

export const REDACTED_VALUE = "[REDACTED]";

export function redactHeaders(
  input: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [rawKey, value] of Object.entries(input)) {
    const key = rawKey.trim();
    if (!key) continue;
    out[key] = REDACTED_HEADER_KEYS.has(key.toLowerCase())
      ? REDACTED_VALUE
      : value;
  }
  return out;
}

function headersInitToRecord(init?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!init) return out;
  try {
    if (typeof Headers !== "undefined" && init instanceof Headers) {
      init.forEach((value, key) => {
        out[key] = value;
      });
    } else if (Array.isArray(init)) {
      for (const pair of init) {
        if (pair.length >= 2 && pair[0]) out[String(pair[0])] = String(pair[1]);
      }
    } else {
      for (const [key, value] of Object.entries(init)) {
        out[key] = String(value);
      }
    }
  } catch {
    // Ignore malformed headers.
  }
  return redactHeaders(out);
}

function shellEscape(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export function buildCurlCommand(entry: NetworkEntry): string {
  const parts: string[] = ["curl", "-X", shellEscape(entry.method)];
  const safeHeaders = redactHeaders(entry.headers);
  for (const [key, value] of Object.entries(safeHeaders)) {
    parts.push("-H", shellEscape(`${key}: ${value}`));
  }
  parts.push(shellEscape(entry.url));
  return parts.join(" ");
}

export function summarizeNetwork(
  entries: readonly NetworkEntry[],
): NetworkSummary {
  if (entries.length === 0) {
    return { total: 0, errors: 0, slow: 0, avgDurationMs: 0, totalBytes: 0 };
  }
  let errors = 0;
  let slow = 0;
  let durationSum = 0;
  let totalBytes = 0;
  for (const entry of entries) {
    if (!entry.ok || entry.status >= 400 || entry.error) errors += 1;
    if (entry.slow) slow += 1;
    durationSum += entry.durationMs;
    if (entry.sizeBytes !== null && entry.sizeBytes > 0) {
      totalBytes += entry.sizeBytes;
    }
  }
  return {
    total: entries.length,
    errors,
    slow,
    avgDurationMs: Number((durationSum / entries.length).toFixed(1)),
    totalBytes,
  };
}

interface XhrMeta {
  method: string;
  url: string;
  headers: Record<string, string>;
  startedAt: number;
}

type FetchFn = typeof globalThis.fetch;
type XhrOpenFn = typeof XMLHttpRequest.prototype.open;
type XhrSetHeaderFn = typeof XMLHttpRequest.prototype.setRequestHeader;
type XhrSendFn = typeof XMLHttpRequest.prototype.send;

const activeCollectors = new Set<NetworkCollector>();
const xhrMetaMap = new WeakMap<XMLHttpRequest, XhrMeta>();
let originalFetch: FetchFn | null = null;
let originalXhrOpen: XhrOpenFn | null = null;
let originalXhrSetHeader: XhrSetHeaderFn | null = null;
let originalXhrSend: XhrSendFn | null = null;
let nextEntryId = 1;

function parseSize(raw: string | null): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function resolveRequestMeta(
  input: RequestInfo | URL,
  init?: RequestInit,
): { method: string; url: string; headers: Record<string, string> } {
  let method = init?.method ?? "GET";
  let url = "";
  let headers: Record<string, string> = {};

  if (typeof input === "string") {
    url = input;
  } else if (typeof URL !== "undefined" && input instanceof URL) {
    url = input.toString();
  } else if (typeof Request !== "undefined" && input instanceof Request) {
    url = input.url;
    method = init?.method ?? input.method ?? "GET";
    headers = headersInitToRecord(input.headers);
  } else {
    url = String(input);
  }

  if (init?.headers) {
    headers = { ...headers, ...headersInitToRecord(init.headers) };
  }
  return {
    method: method.toUpperCase(),
    url,
    headers: redactHeaders(headers),
  };
}

function notifyCollectors(
  payload: Omit<NetworkEntry, "id" | "slow" | "route">,
): void {
  for (const collector of activeCollectors) {
    collector.ingest(payload);
  }
}

function installNetworkPatch(): void {
  if (typeof window === "undefined") return;

  if (!originalFetch && typeof window.fetch === "function") {
    originalFetch = window.fetch;
    const baseFetch = originalFetch;
    const patchedFetch: FetchFn = async (input, init) => {
      const meta = resolveRequestMeta(input, init);
      const startedAt =
        typeof performance !== "undefined" ? performance.now() : Date.now();
      try {
        const response = await baseFetch.call(window, input, init);
        const endedAt =
          typeof performance !== "undefined" ? performance.now() : Date.now();
        const durationMs = Math.max(
          0,
          Number((endedAt - startedAt).toFixed(1)),
        );
        const sizeBytes = parseSize(response.headers.get("content-length"));
        const contentType = response.headers.get("content-type");
        notifyCollectors({
          method: meta.method,
          url: meta.url,
          status: response.status,
          ok: response.ok,
          durationMs,
          sizeBytes,
          contentType,
          initiator: "fetch",
          headers: meta.headers,
          timestamp: Date.now(),
        });
        return response;
      } catch (err) {
        const endedAt =
          typeof performance !== "undefined" ? performance.now() : Date.now();
        const durationMs = Math.max(
          0,
          Number((endedAt - startedAt).toFixed(1)),
        );
        notifyCollectors({
          method: meta.method,
          url: meta.url,
          status: 0,
          ok: false,
          durationMs,
          sizeBytes: null,
          contentType: null,
          initiator: "fetch",
          headers: meta.headers,
          error: err instanceof Error ? err.message : String(err),
          timestamp: Date.now(),
        });
        throw err;
      }
    };
    window.fetch = patchedFetch;
  }

  if (!originalXhrOpen && typeof XMLHttpRequest !== "undefined") {
    const proto = XMLHttpRequest.prototype;
    originalXhrOpen = proto.open;
    originalXhrSetHeader = proto.setRequestHeader;
    originalXhrSend = proto.send;

    const baseOpen = originalXhrOpen;
    const baseSetHeader = originalXhrSetHeader;
    const baseSend = originalXhrSend;

    proto.open = function openPatched(
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      async?: boolean,
      username?: string | null,
      password?: string | null,
    ) {
      xhrMetaMap.set(this, {
        method: String(method).toUpperCase(),
        url: String(url),
        headers: {},
        startedAt: 0,
      });
      return baseOpen.call(
        this,
        method,
        url,
        async ?? true,
        username ?? null,
        password ?? null,
      );
    };

    proto.setRequestHeader = function setHeaderPatched(
      this: XMLHttpRequest,
      name: string,
      value: string,
    ) {
      const meta = xhrMetaMap.get(this);
      if (meta) {
        meta.headers[name] = value;
      }
      return baseSetHeader.call(this, name, value);
    };

    proto.send = function sendPatched(
      this: XMLHttpRequest,
      body?: Document | XMLHttpRequestBodyInit | null,
    ) {
      const meta = xhrMetaMap.get(this);
      if (meta) {
        meta.startedAt =
          typeof performance !== "undefined" ? performance.now() : Date.now();
        let finalized = false;
        const finish = (failed: boolean) => {
          if (finalized) return;
          finalized = true;
          const endedAt =
            typeof performance !== "undefined" ? performance.now() : Date.now();
          const durationMs = Math.max(
            0,
            Number((endedAt - meta.startedAt).toFixed(1)),
          );
          let sizeBytes: number | null = null;
          let contentType: string | null = null;
          try {
            sizeBytes = parseSize(this.getResponseHeader("content-length"));
            contentType = this.getResponseHeader("content-type");
          } catch {
            // Ignore cross-origin header access errors.
          }
          const status = failed ? 0 : this.status;
          const ok = !failed && status >= 200 && status < 400;
          notifyCollectors({
            method: meta.method,
            url: meta.url,
            status,
            ok,
            durationMs,
            sizeBytes,
            contentType,
            initiator: "xhr",
            headers: redactHeaders(meta.headers),
            error: failed ? "Network error or aborted" : undefined,
            timestamp: Date.now(),
          });
        };
        this.addEventListener("load", () => finish(false), { once: true });
        this.addEventListener("error", () => finish(true), { once: true });
        this.addEventListener("abort", () => finish(true), { once: true });
      }
      return baseSend.call(this, body ?? null);
    };
  }
}

function uninstallNetworkPatch(): void {
  if (typeof window === "undefined") return;
  if (originalFetch) {
    window.fetch = originalFetch;
    originalFetch = null;
  }
  if (typeof XMLHttpRequest !== "undefined") {
    const proto = XMLHttpRequest.prototype;
    if (originalXhrOpen) {
      proto.open = originalXhrOpen;
      originalXhrOpen = null;
    }
    if (originalXhrSetHeader) {
      proto.setRequestHeader = originalXhrSetHeader;
      originalXhrSetHeader = null;
    }
    if (originalXhrSend) {
      proto.send = originalXhrSend;
      originalXhrSend = null;
    }
  }
}

export interface NetworkCollectorOptions {
  limit?: number;
  slowRequestMs?: number;
  getRoute?: () => string;
  onEntry?: (entry: NetworkEntry) => void;
}

export class NetworkCollector {
  private entries: NetworkEntry[] = [];
  private listeners = new Set<() => void>();
  private limit: number;
  private slowRequestMs: number;
  private getRoute: () => string;
  private onEntry?: (entry: NetworkEntry) => void;
  private paused = false;
  private started = false;

  constructor(options: NetworkCollectorOptions = {}) {
    this.limit = options.limit ?? DEFAULT_THRESHOLDS.networkLimit;
    this.slowRequestMs =
      options.slowRequestMs ?? DEFAULT_BUDGETS.maxSlowRequestMs;
    this.getRoute =
      options.getRoute ??
      (() =>
        typeof window !== "undefined"
          ? (window.location?.pathname ?? "/")
          : "/");
    this.onEntry = options.onEntry;
  }

  getSnapshot = (): NetworkEntry[] => this.entries;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  setSlowThreshold(ms: number): void {
    if (Number.isFinite(ms) && ms > 0) this.slowRequestMs = ms;
  }

  setOnEntry(callback?: (entry: NetworkEntry) => void): void {
    this.onEntry = callback;
  }

  setRouteGetter(getter: () => string): void {
    this.getRoute = getter;
  }

  start(): void {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    activeCollectors.add(this);
    installNetworkPatch();
  }

  stop(): void {
    if (!this.started) return;
    this.started = false;
    activeCollectors.delete(this);
    if (activeCollectors.size === 0) uninstallNetworkPatch();
  }

  reset(): void {
    this.entries = [];
    this.emit();
  }

  recordManual(input: {
    method: string;
    url: string;
    status: number;
    ok: boolean;
    durationMs: number;
    sizeBytes?: number | null;
    contentType?: string | null;
    initiator?: NetworkInitiator;
    headers?: Record<string, string>;
    error?: string;
    timestamp?: number;
  }): NetworkEntry {
    const entry = this.buildEntry({
      method: input.method.toUpperCase(),
      url: input.url,
      status: input.status,
      ok: input.ok,
      durationMs: input.durationMs,
      sizeBytes: input.sizeBytes ?? null,
      contentType: input.contentType ?? null,
      initiator: input.initiator ?? "fetch",
      headers: redactHeaders(input.headers ?? {}),
      error: input.error,
      timestamp: input.timestamp ?? Date.now(),
    });
    this.push(entry);
    return entry;
  }

  ingest(partial: Omit<NetworkEntry, "id" | "slow" | "route">): void {
    if (this.paused || !this.started) return;
    if (isDevToolsInternalUrl(partial.url)) return;
    this.push(this.buildEntry(partial));
  }

  private buildEntry(
    partial: Omit<NetworkEntry, "id" | "slow" | "route">,
  ): NetworkEntry {
    return {
      ...partial,
      headers: redactHeaders(partial.headers),
      id: nextEntryId++,
      slow: partial.durationMs >= this.slowRequestMs,
      route: this.getRoute(),
    };
  }

  private push(entry: NetworkEntry): void {
    const next = [...this.entries, entry];
    this.entries =
      next.length > this.limit ? next.slice(next.length - this.limit) : next;
    this.onEntry?.(entry);
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
