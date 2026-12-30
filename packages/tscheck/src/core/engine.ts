import * as path from "node:path";
import type {
  TsCheckConfig,
  AuditReport,
  WorkspaceScanResult,
} from "../config/types.js";
import { getStagedFiles, getChangedFilesSince } from "./git.js";
import { applyAutoFixes } from "./fixer.js";
import { getTscheckVersion } from "../version.js";
import { loadNativeBinding } from "./native.js";

export function formatServerTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());

  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = pad(Math.floor(absOffset / 60));
  const offsetMins = pad(absOffset % 60);
  const tzString = offsetMinutes === 0 ? "UTC" : `GMT${sign}${offsetHours}:${offsetMins}`;

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds} (${tzString})`;
}

export interface EngineProject {
  name: string;
  tsconfig: string;
  rootDir: string;
}

export type EngineProgressEvent =
  | {
      type: "start";
      totalWorkspaces: number;
      completedWorkspaces: number;
    }
  | {
      type: "workspace-start";
      workspace: WorkspaceScanResult;
      totalWorkspaces: number;
      completedWorkspaces: number;
    }
  | {
      type: "file-progress";
      workspaceName: string;
      currentFile: string;
      fileIndex: number;
      totalFiles: number;
      phase: string;
    }
  | {
      type: "log";
      message: string;
      level?: "info" | "warn" | "error";
    }
  | {
      type: "workspace-done";
      workspace: WorkspaceScanResult;
      totalWorkspaces: number;
      completedWorkspaces: number;
    }
  | {
      type: "complete";
      report: AuditReport;
    };

export type EngineProgressCallback = (event: EngineProgressEvent) => void;

const DEFAULT_EXCLUDE = ["node_modules", "dist", "build", ".expo", ".turbo", ".temp"];

/**
 * Discovers TypeScript projects based on configuration via the Rust native engine.
 */
export function discoverProjects(config: TsCheckConfig): EngineProject[] {
  const native = loadNativeBinding();
  const payload = {
    rootDir: config.rootDir || process.cwd(),
    workspaces: config.workspaces,
    exclude: config.exclude || DEFAULT_EXCLUDE,
    tsconfigName: config.tsconfigName || "tsconfig.json",
  };
  const raw = native.discoverProjectsNative(JSON.stringify(payload));
  return JSON.parse(raw) as EngineProject[];
}

/**
 * Runs the Rust (oxc + napi-rs) AST audit engine with streamed progress events.
 */
export async function runAuditEngine(
  config: TsCheckConfig,
  onProgress?: EngineProgressCallback
): Promise<AuditReport> {
  const startTime = Date.now();
  const rootDir = config.rootDir || process.cwd();
  const excludePatterns = config.exclude || DEFAULT_EXCLUDE;

  // Git diff / staged file filtering stays in TypeScript so git CLI invocation is unchanged
  let gitTargetFiles: string[] | undefined;
  if (config.staged) {
    gitTargetFiles = getStagedFiles(rootDir).map((f) => path.normalize(f));
  } else if (config.since) {
    gitTargetFiles = getChangedFilesSince(config.since, rootDir).map((f) => path.normalize(f));
  }

  const native = loadNativeBinding();
  const payload = {
    rootDir,
    workspaces: config.workspaces,
    exclude: excludePatterns,
    rules: {
      deprecated: config.rules?.deprecated !== false,
      unused: config.rules?.unused !== false,
      noExplicitAny: config.rules?.noExplicitAny !== false,
      circular: config.rules?.circular !== false,
    },
    tsconfigName: config.tsconfigName || "tsconfig.json",
    gitTargetFiles,
    version: getTscheckVersion(),
    timestamp: formatServerTimestamp(),
  };

  const rawReport = await native.runAudit(
    JSON.stringify(payload),
    onProgress
      ? (err: Error | null, eventJson: string) => {
          if (err || !eventJson) return;
          try {
            const event = JSON.parse(eventJson) as EngineProgressEvent;
            if (event.type === "complete") {
              return; // Wait until auto-fix updates fixedCount before emitting final complete
            }
            onProgress(event);
          } catch {
            // Ignore malformed progress payloads
          }
        }
      : null
  );

  const report = JSON.parse(rawReport) as AuditReport;

  // Auto-Fixer execution remains in TypeScript
  if (config.fix && report.unusedItems.length > 0) {
    const fixResult = applyAutoFixes(report.unusedItems);
    report.summary.fixedCount = fixResult.fixedCount;
  }

  report.version = getTscheckVersion();
  report.timestamp = formatServerTimestamp();
  report.durationMs = Date.now() - startTime;

  onProgress?.({
    type: "complete",
    report,
  });

  return report;
}
