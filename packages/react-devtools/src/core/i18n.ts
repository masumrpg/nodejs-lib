import type { DevToolsLocale } from "../types";

export interface DevToolsStrings {
  title: string;
  tabs: {
    overview: string;
    components: string;
    network: string;
    timeline: string;
    storage: string;
    a11y: string;
    console: string;
    settings: string;
  };
  actions: {
    pause: string;
    resume: string;
    reset: string;
    copyReport: string;
    copyAi: string;
    copy: string;
    copied: string;
    close: string;
    clear: string;
    search: string;
    refresh: string;
    exportJson: string;
    importJson: string;
    exitSnapshot: string;
    commandPalette: string;
    alerts: string;
    acknowledgeAll: string;
    maximize: string;
    restore: string;
    resetSize: string;
    confirm: string;
  };
  status: {
    optimal: string;
    watch: string;
    needs_optimization: string;
    live: string;
    paused: string;
    healthy: string;
    online: string;
    offline: string;
  };
  snapshot: {
    banner: string;
    importSuccess: string;
    importFailed: string;
  };
  overview: {
    healthScore: string;
    fps: string;
    avgFrame: string;
    worstFrame: string;
    jankFrames: string;
    longTasks: string;
    maxLongTask: string;
    lcp: string;
    cls: string;
    inp: string;
    heap: string;
    domNodes: string;
    fpsTrend: string;
    recommendations: string;
    noData: string;
    topIssues: string;
    issueCount: (count: number) => string;
    environment: string;
    reactVersion: string;
    browser: string;
    viewport: string;
    connection: string;
    route: string;
    stores: string;
    slowResources: string;
    sortDuration: string;
    sortSize: string;
    noResources: string;
    sessionCompare: string;
    saveBaseline: string;
    clearBaseline: string;
    noBaseline: string;
    budgets: string;
  };
  components: {
    viewAdvice: string;
    viewTree: string;
    viewTimeline: string;
    searchPlaceholder: string;
    allStatuses: string;
    sortPriority: string;
    sortSlowest: string;
    sortWasted: string;
    sortRenders: string;
    outlines: string;
    component: string;
    renders: string;
    wasted: string;
    avg: string;
    max: string;
    last: string;
    status: string;
    empty: string;
    emptyHint: string;
    mount: string;
    update: string;
    reasons: string;
    recommendations: string;
    totalTime: string;
    noReasons: string;
    renderCount: (count: number) => string;
    treeEmpty: string;
    treeEmptyHint: string;
    props: string;
    hooks: string;
    contexts: string;
    truncated: string;
    timelineEmpty: string;
    timelineEmptyHint: string;
    interaction: string;
  };
  network: {
    all: string;
    errors: string;
    slow: string;
    fetch: string;
    xhr: string;
    searchPlaceholder: string;
    empty: string;
    emptyHint: string;
    copyUrl: string;
    copyCurl: string;
    headers: string;
    redactedNote: string;
    total: string;
    avgLatency: string;
    totalSize: string;
  };
  timeline: {
    all: string;
    longtask: string;
    fps_drop: string;
    slow_render: string;
    network: string;
    console_error: string;
    navigation: string;
    interaction: string;
    alert: string;
    empty: string;
    emptyHint: string;
  };
  storage: {
    all: string;
    cookies: string;
    local: string;
    session: string;
    dbCache: string;
    searchPlaceholder: string;
    clearAll: string;
    clearSection: string;
    preserveDevTools: string;
    reloadAfterClear: string;
    httpOnlyNote: string;
    indexedDb: string;
    indexedDbUnsupported: string;
    cacheApi: string;
    serviceWorkers: string;
    unregisterSw: string;
    empty: string;
    emptyHint: string;
    preservedBadge: string;
  };
  a11y: {
    scanNow: string;
    scanning: string;
    allRules: string;
    highlight: string;
    clearHighlight: string;
    empty: string;
    emptyHint: string;
    contrast: string;
    autoScan: string;
  };
  alerts: {
    title: string;
    empty: string;
    emptyHint: string;
    threshold: string;
  };
  palette: {
    placeholder: string;
    empty: string;
    goToTab: string;
    action: string;
  };
  console: {
    all: string;
    errors: string;
    warnings: string;
    info: string;
    logs: string;
    allSources: string;
    groupRepeats: string;
    searchPlaceholder: string;
    empty: string;
    emptyHint: string;
    clear: string;
    copyAll: string;
    copied: string;
  };
  settings: {
    appearance: string;
    themeMode: string;
    auto: string;
    light: string;
    dark: string;
    followHostTheme: string;
    followHostThemeHint: string;
    language: string;
    collectors: string;
    collectorsHint: string;
    vitals: string;
    components: string;
    console: string;
    network: string;
    resources: string;
    timeline: string;
    a11y: string;
    routes: string;
    consoleOptions: string;
    groupRepeats: string;
    groupRepeatsHint: string;
    preserveOnNav: string;
    preserveOnNavHint: string;
    a11yOptions: string;
    a11yAutoScan: string;
    a11yAutoScanHint: string;
    budgets: string;
    budgetsHint: string;
    resetBudgets: string;
    diagnostics: string;
    diagnosticsHint: string;
    overlays: string;
    outlines: string;
    outlinesHint: string;
    bubble: string;
    position: string;
    left: string;
    right: string;
    resetPosition: string;
    shortcuts: string;
    toggleShortcut: string;
    paletteShortcut: string;
    resetData: string;
    resetDataHint: string;
    resetSettings: string;
  };
  report: {
    title: string;
    generatedAt: string;
    vitals: string;
    components: string;
    consoleErrors: string;
    none: string;
  };
}

const en: DevToolsStrings = {
  title: "React DevTools",
  tabs: {
    overview: "Overview",
    components: "Components",
    network: "Network",
    timeline: "Timeline",
    storage: "Storage",
    a11y: "A11y",
    console: "Console",
    settings: "Settings",
  },
  actions: {
    pause: "Pause",
    resume: "Resume",
    reset: "Reset",
    copyReport: "Copy report",
    copyAi: "Copy for AI",
    copy: "Copy",
    copied: "Copied!",
    close: "Close",
    clear: "Clear",
    search: "Search",
    refresh: "Refresh",
    exportJson: "Export JSON",
    importJson: "Import JSON",
    exitSnapshot: "Exit snapshot",
    commandPalette: "Command palette",
    alerts: "Alerts",
    acknowledgeAll: "Acknowledge all",
    maximize: "Maximize panel",
    restore: "Restore panel",
    resetSize: "Reset panel size",
    confirm: "Confirm?",
  },
  status: {
    optimal: "Optimal",
    watch: "Watch",
    needs_optimization: "Needs optimization",
    live: "Live",
    paused: "Paused",
    healthy: "Healthy",
    online: "Online",
    offline: "Offline",
  },
  snapshot: {
    banner: "Inspecting imported snapshot (read-only)",
    importSuccess: "Diagnostics snapshot loaded.",
    importFailed: "Failed to import diagnostics JSON.",
  },
  overview: {
    healthScore: "Health score",
    fps: "FPS",
    avgFrame: "Avg frame",
    worstFrame: "Worst frame",
    jankFrames: "Jank frames",
    longTasks: "Long tasks",
    maxLongTask: "Max long task",
    lcp: "LCP",
    cls: "CLS",
    inp: "INP",
    heap: "JS heap",
    domNodes: "DOM nodes",
    fpsTrend: "FPS trend",
    recommendations: "Recommendations",
    noData: "No data yet",
    topIssues: "Top issues",
    issueCount: (count) => `${count} issue${count === 1 ? "" : "s"}`,
    environment: "Environment",
    reactVersion: "React",
    browser: "Browser",
    viewport: "Viewport",
    connection: "Status",
    route: "Route",
    stores: "State stores",
    slowResources: "Slow & large resources",
    sortDuration: "Slowest",
    sortSize: "Largest",
    noResources: "No resource timing entries recorded yet.",
    sessionCompare: "Session compare",
    saveBaseline: "Save baseline",
    clearBaseline: "Clear",
    noBaseline: "Save a baseline before optimizing to measure deltas.",
    budgets: "Performance budgets",
  },
  components: {
    viewAdvice: "Advice",
    viewTree: "Tree",
    viewTimeline: "Timeline",
    searchPlaceholder: "Search components…",
    allStatuses: "All statuses",
    sortPriority: "Optimization priority",
    sortSlowest: "Slowest render (ms)",
    sortWasted: "Wasted renders",
    sortRenders: "Render count",
    outlines: "Outlines",
    component: "Component",
    renders: "Renders",
    wasted: "Wasted",
    avg: "Avg",
    max: "Max",
    last: "Last",
    status: "Status",
    empty: "No render data yet",
    emptyHint: "Interact with the page and component renders will appear here.",
    mount: "mount",
    update: "update",
    reasons: "Last change reasons",
    recommendations: "Recommendations",
    totalTime: "Total time",
    noReasons: "No prop/state/context changes recorded.",
    renderCount: (count) => `${count} render${count === 1 ? "" : "s"}`,
    treeEmpty: "No Fiber tree captured",
    treeEmptyHint: "Click Refresh to inspect the active React component tree.",
    props: "Props",
    hooks: "Hooks",
    contexts: "Contexts",
    truncated: "Snapshot truncated for safety.",
    timelineEmpty: "No render timeline yet",
    timelineEmptyHint:
      "Interact with the app to correlate component renders with events.",
    interaction: "After",
  },
  network: {
    all: "All",
    errors: "Errors",
    slow: "Slow",
    fetch: "Fetch",
    xhr: "XHR",
    searchPlaceholder: "Filter URL or status…",
    empty: "No requests recorded",
    emptyHint: "fetch and XMLHttpRequest metadata will appear here.",
    copyUrl: "Copy URL",
    copyCurl: "Copy cURL",
    headers: "Request headers (redacted)",
    redactedNote: "Metadata only — bodies and secrets are never stored.",
    total: "Requests",
    avgLatency: "Avg",
    totalSize: "Size",
  },
  timeline: {
    all: "All",
    longtask: "Long tasks",
    fps_drop: "FPS drops",
    slow_render: "Slow renders",
    network: "Network",
    console_error: "Errors",
    navigation: "Navigation",
    interaction: "Interactions",
    alert: "Alerts",
    empty: "Timeline is quiet",
    emptyHint: "Long tasks, FPS drops, renders, navigation, and errors appear here.",
  },
  storage: {
    all: "All",
    cookies: "Cookies",
    local: "Local",
    session: "Session",
    dbCache: "DB & Cache",
    searchPlaceholder: "Filter keys or cookies…",
    clearAll: "Clear all",
    clearSection: "Clear",
    preserveDevTools: "Keep DevTools settings",
    reloadAfterClear: "Reload after clear",
    httpOnlyNote: "HttpOnly cookies cannot be read or cleared from client JS.",
    indexedDb: "IndexedDB",
    indexedDbUnsupported: "indexedDB.databases() is not supported in this browser.",
    cacheApi: "Cache API",
    serviceWorkers: "Service Workers",
    unregisterSw: "Unregister all",
    empty: "Storage is clean",
    emptyHint: "Cookies, web storage, IndexedDB, caches, and workers appear here.",
    preservedBadge: "DevTools",
  },
  a11y: {
    scanNow: "Scan now",
    scanning: "Scanning…",
    allRules: "All rules",
    highlight: "Highlight",
    clearHighlight: "Clear highlight",
    empty: "No accessibility issues found",
    emptyHint: "Click Scan now to run checks for names, alt text, labels, IDs, and contrast.",
    contrast: "Contrast",
    autoScan: "Auto-scan",
  },
  alerts: {
    title: "Alerts history",
    empty: "No alerts triggered",
    emptyHint: "Budget breaches and warnings are recorded here chronologically.",
    threshold: "Threshold",
  },
  palette: {
    placeholder: "Jump to tab or run action…",
    empty: "No matching command.",
    goToTab: "Tab",
    action: "Action",
  },
  console: {
    all: "All",
    errors: "Errors",
    warnings: "Warnings",
    info: "Info",
    logs: "Logs",
    allSources: "All sources",
    groupRepeats: "Group",
    searchPlaceholder: "Filter console…",
    empty: "Console is quiet",
    emptyHint: "Logs, warnings, and unhandled errors will appear here.",
    clear: "Clear",
    copyAll: "Copy all",
    copied: "Copied!",
  },
  settings: {
    appearance: "Appearance",
    themeMode: "Theme",
    auto: "Auto",
    light: "Light",
    dark: "Dark",
    followHostTheme: "Follow host theme",
    followHostThemeHint:
      "Read page CSS variables when the color scheme matches.",
    language: "Language",
    collectors: "Collectors",
    collectorsHint: "Turn individual data sources on or off.",
    vitals: "Performance vitals",
    components: "React render tracking",
    console: "Console & errors",
    network: "Network (fetch / XHR)",
    resources: "Resource timing",
    timeline: "Unified timeline",
    a11y: "A11y auto-audit",
    routes: "Route & state adapters",
    consoleOptions: "Console options",
    groupRepeats: "Group repeated logs",
    groupRepeatsHint: "Collapse identical entries with a repeat counter badge.",
    preserveOnNav: "Preserve logs on navigation",
    preserveOnNavHint: "Keep previous entries when the route changes.",
    a11yOptions: "Accessibility audit",
    a11yAutoScan: "Auto-scan DOM (5s)",
    a11yAutoScanHint: "Off by default to avoid overhead on large pages.",
    budgets: "Performance budgets",
    budgetsHint: "Alerts trigger when live metrics cross these limits.",
    resetBudgets: "Reset budgets",
    diagnostics: "Diagnostics & sharing",
    diagnosticsHint: "Export/import JSON snapshots or copy an AI-ready summary.",
    overlays: "Overlays",
    outlines: "Render outlines",
    outlinesHint: "Highlight components when they re-render (react-scan).",
    bubble: "Floating bubble",
    position: "Dock side",
    left: "Left",
    right: "Right",
    resetPosition: "Reset position",
    shortcuts: "Shortcuts",
    toggleShortcut: "Toggle HUD",
    paletteShortcut: "Command palette",
    resetData: "Reset collected data",
    resetDataHint: "Clear performance, render, network, timeline, and console data.",
    resetSettings: "Reset all settings",
  },
  report: {
    title: "React DevTools report",
    generatedAt: "Generated at",
    vitals: "Vitals",
    components: "Top components",
    consoleErrors: "Console errors",
    none: "None",
  },
};

const id: DevToolsStrings = {
  title: "React DevTools",
  tabs: {
    overview: "Ringkasan",
    components: "Komponen",
    network: "Jaringan",
    timeline: "Linimasa",
    storage: "Storage",
    a11y: "A11y",
    console: "Konsol",
    settings: "Pengaturan",
  },
  actions: {
    pause: "Jeda",
    resume: "Lanjutkan",
    reset: "Reset",
    copyReport: "Salin laporan",
    copyAi: "Salin untuk AI",
    copy: "Salin",
    copied: "Tersalin!",
    close: "Tutup",
    clear: "Bersihkan",
    search: "Cari",
    refresh: "Muat ulang",
    exportJson: "Ekspor JSON",
    importJson: "Impor JSON",
    exitSnapshot: "Keluar snapshot",
    commandPalette: "Command palette",
    alerts: "Peringatan",
    acknowledgeAll: "Tandai dibaca",
    maximize: "Perbesar panel",
    restore: "Kembalikan ukuran",
    resetSize: "Reset ukuran panel",
    confirm: "Yakin?",
  },
  status: {
    optimal: "Optimal",
    watch: "Pantau",
    needs_optimization: "Perlu optimasi",
    live: "Live",
    paused: "Dijeda",
    healthy: "Sehat",
    online: "Online",
    offline: "Offline",
  },
  snapshot: {
    banner: "Meninjau snapshot impor (baca-saja)",
    importSuccess: "Snapshot diagnostik berhasil dimuat.",
    importFailed: "Gagal mengimpor JSON diagnostik.",
  },
  overview: {
    healthScore: "Skor kesehatan",
    fps: "FPS",
    avgFrame: "Rata-rata frame",
    worstFrame: "Frame terburuk",
    jankFrames: "Frame jank",
    longTasks: "Long task",
    maxLongTask: "Long task maks",
    lcp: "LCP",
    cls: "CLS",
    inp: "INP",
    heap: "Heap JS",
    domNodes: "Node DOM",
    fpsTrend: "Tren FPS",
    recommendations: "Rekomendasi",
    noData: "Belum ada data",
    topIssues: "Masalah utama",
    issueCount: (count) => `${count} masalah`,
    environment: "Lingkungan",
    reactVersion: "React",
    browser: "Browser",
    viewport: "Viewport",
    connection: "Status",
    route: "Rute",
    stores: "State store",
    slowResources: "Resource lambat & besar",
    sortDuration: "Terlambat",
    sortSize: "Terbesar",
    noResources: "Belum ada data resource timing.",
    sessionCompare: "Bandingkan sesi",
    saveBaseline: "Simpan baseline",
    clearBaseline: "Hapus",
    noBaseline: "Simpan baseline sebelum optimasi untuk melihat selisih.",
    budgets: "Batas performa",
  },
  components: {
    viewAdvice: "Saran",
    viewTree: "Tree",
    viewTimeline: "Linimasa",
    searchPlaceholder: "Cari komponen…",
    allStatuses: "Semua status",
    sortPriority: "Prioritas optimasi",
    sortSlowest: "Render terlama (ms)",
    sortWasted: "Re-render sia-sia",
    sortRenders: "Jumlah render",
    outlines: "Outline",
    component: "Komponen",
    renders: "Render",
    wasted: "Sia-sia",
    avg: "Rata-rata",
    max: "Maks",
    last: "Terakhir",
    status: "Status",
    empty: "Belum ada data render",
    emptyHint:
      "Coba berinteraksi dengan halaman, render komponen akan muncul di sini.",
    mount: "mount",
    update: "update",
    reasons: "Alasan perubahan terakhir",
    recommendations: "Rekomendasi",
    totalTime: "Total waktu",
    noReasons: "Tidak ada perubahan props/state/context.",
    renderCount: (count) => `${count} render`,
    treeEmpty: "Tree Fiber belum diambil",
    treeEmptyHint: "Klik Muat ulang untuk inspeksi tree komponen React.",
    props: "Props",
    hooks: "Hooks",
    contexts: "Contexts",
    truncated: "Snapshot dibatasi demi keamanan performa.",
    timelineEmpty: "Belum ada linimasa render",
    timelineEmptyHint:
      "Berinteraksi dengan aplikasi untuk mengaitkan render dengan event.",
    interaction: "Setelah",
  },
  network: {
    all: "Semua",
    errors: "Error",
    slow: "Lambat",
    fetch: "Fetch",
    xhr: "XHR",
    searchPlaceholder: "Filter URL atau status…",
    empty: "Belum ada request",
    emptyHint: "Metadata fetch dan XMLHttpRequest akan tampil di sini.",
    copyUrl: "Salin URL",
    copyCurl: "Salin cURL",
    headers: "Header request (disensor)",
    redactedNote: "Hanya metadata — body dan secret tidak pernah disimpan.",
    total: "Request",
    avgLatency: "Rata-rata",
    totalSize: "Ukuran",
  },
  timeline: {
    all: "Semua",
    longtask: "Long task",
    fps_drop: "FPS turun",
    slow_render: "Render lambat",
    network: "Jaringan",
    console_error: "Error",
    navigation: "Navigasi",
    interaction: "Interaksi",
    alert: "Peringatan",
    empty: "Linimasa sepi",
    emptyHint: "Long task, FPS turun, render lambat, navigasi, dan error tampil di sini.",
  },
  storage: {
    all: "Semua",
    cookies: "Cookie",
    local: "Local",
    session: "Session",
    dbCache: "DB & Cache",
    searchPlaceholder: "Filter key atau cookie…",
    clearAll: "Hapus semua",
    clearSection: "Hapus",
    preserveDevTools: "Pertahankan setting DevTools",
    reloadAfterClear: "Reload setelah hapus",
    httpOnlyNote: "Cookie HttpOnly tidak dapat dibaca atau dihapus dari JS klien.",
    indexedDb: "IndexedDB",
    indexedDbUnsupported: "indexedDB.databases() tidak didukung browser ini.",
    cacheApi: "Cache API",
    serviceWorkers: "Service Worker",
    unregisterSw: "Copot semua",
    empty: "Storage bersih",
    emptyHint: "Cookie, web storage, IndexedDB, cache, dan worker tampil di sini.",
    preservedBadge: "DevTools",
  },
  a11y: {
    scanNow: "Pindai sekarang",
    scanning: "Memindai…",
    allRules: "Semua aturan",
    highlight: "Sorot",
    clearHighlight: "Hapus sorotan",
    empty: "Tidak ada masalah aksesibilitas",
    emptyHint: "Klik Pindai sekarang untuk cek nama, alt, label, ID, dan kontras.",
    contrast: "Kontras",
    autoScan: "Auto-scan",
  },
  alerts: {
    title: "Riwayat peringatan",
    empty: "Belum ada peringatan",
    emptyHint: "Pelanggaran batas performa dicatat secara kronologis di sini.",
    threshold: "Batas",
  },
  palette: {
    placeholder: "Buka tab atau jalankan aksi…",
    empty: "Perintah tidak ditemukan.",
    goToTab: "Tab",
    action: "Aksi",
  },
  console: {
    all: "Semua",
    errors: "Error",
    warnings: "Peringatan",
    info: "Info",
    logs: "Log",
    allSources: "Semua sumber",
    groupRepeats: "Grup",
    searchPlaceholder: "Filter konsol…",
    empty: "Konsol sepi",
    emptyHint: "Log, peringatan, dan error akan muncul di sini.",
    clear: "Bersihkan",
    copyAll: "Salin semua",
    copied: "Tersalin!",
  },
  settings: {
    appearance: "Tampilan",
    themeMode: "Tema",
    auto: "Auto",
    light: "Terang",
    dark: "Gelap",
    followHostTheme: "Ikuti tema host",
    followHostThemeHint: "Baca variabel CSS halaman saat skema warna cocok.",
    language: "Bahasa",
    collectors: "Kolektor",
    collectorsHint: "Aktifkan atau matikan tiap sumber data.",
    vitals: "Vital performa",
    components: "Pelacakan render React",
    console: "Konsol & error",
    network: "Jaringan (fetch / XHR)",
    resources: "Timing resource",
    timeline: "Linimasa terpadu",
    a11y: "Auto-audit A11y",
    routes: "Adapter rute & state",
    consoleOptions: "Opsi konsol",
    groupRepeats: "Grup log berulang",
    groupRepeatsHint: "Gabungkan pesan identik dengan badge jumlah.",
    preserveOnNav: "Simpan log saat navigasi",
    preserveOnNavHint: "Pertahankan log lama ketika rute berubah.",
    a11yOptions: "Audit aksesibilitas",
    a11yAutoScan: "Auto-scan DOM (5d)",
    a11yAutoScanHint: "Nonaktif secara default agar tetap ringan.",
    budgets: "Batas performa",
    budgetsHint: "Peringatan muncul ketika metrik melewati batas ini.",
    resetBudgets: "Reset batas",
    diagnostics: "Diagnostik & berbagi",
    diagnosticsHint: "Ekspor/impor JSON atau salin ringkasan siap tempel ke AI.",
    overlays: "Overlay",
    outlines: "Outline render",
    outlinesHint: "Sorot komponen saat re-render (react-scan).",
    bubble: "Bubble melayang",
    position: "Sisi dock",
    left: "Kiri",
    right: "Kanan",
    resetPosition: "Reset posisi",
    shortcuts: "Shortcut",
    toggleShortcut: "Toggle HUD",
    paletteShortcut: "Command palette",
    resetData: "Reset data terkumpul",
    resetDataHint: "Hapus data performa, render, jaringan, linimasa, dan konsol.",
    resetSettings: "Reset semua pengaturan",
  },
  report: {
    title: "Laporan React DevTools",
    generatedAt: "Dibuat pada",
    vitals: "Vital",
    components: "Komponen teratas",
    consoleErrors: "Error konsol",
    none: "Tidak ada",
  },
};

export function getStrings(locale: DevToolsLocale): DevToolsStrings {
  return locale === "id" ? id : en;
}
