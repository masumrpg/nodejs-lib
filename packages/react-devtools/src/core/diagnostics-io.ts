import type { DevToolsDiagnosticsBundle } from "../types";
import { redactHeaders } from "../collectors/network-collector";

export function exportDiagnosticsJson(
  bundle: DevToolsDiagnosticsBundle,
): string {
  const sanitized: DevToolsDiagnosticsBundle = {
    ...bundle,
    network: bundle.network.map((entry) => ({
      ...entry,
      headers: redactHeaders(entry.headers),
    })),
  };
  return JSON.stringify(sanitized, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseDiagnosticsJson(
  raw: string,
): { ok: true; bundle: DevToolsDiagnosticsBundle } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Invalid JSON payload." };
  }
  if (!isRecord(parsed)) {
    return { ok: false, error: "Diagnostics payload must be a JSON object." };
  }
  if (parsed.schemaVersion !== 1) {
    return {
      ok: false,
      error: `Unsupported schemaVersion: ${String(parsed.schemaVersion)}. Expected 1.`,
    };
  }
  const requiredArrays = [
    "components",
    "network",
    "resources",
    "timeline",
    "logs",
    "alerts",
    "a11yIssues",
  ] as const;
  for (const field of requiredArrays) {
    if (!Array.isArray(parsed[field])) {
      return {
        ok: false,
        error: `Missing or invalid "${field}" array in diagnostics JSON.`,
      };
    }
  }
  if (!isRecord(parsed.vitals) || !isRecord(parsed.health) || !isRecord(parsed.environment)) {
    return {
      ok: false,
      error: "Missing vitals, health, or environment object in diagnostics JSON.",
    };
  }
  return { ok: true, bundle: parsed as unknown as DevToolsDiagnosticsBundle };
}

export function downloadDiagnosticsFile(
  json: string,
  filename = `react-devtools-${new Date().toISOString().replace(/[:.]/g, "-")}.json`,
): boolean {
  if (typeof document === "undefined" || typeof Blob === "undefined") {
    return false;
  }
  try {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
