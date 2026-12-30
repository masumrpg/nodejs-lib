import * as fs from "node:fs";
import * as path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export interface NativeBinding {
  runAudit(
    configJson: string,
    onProgress?: ((err: Error | null, eventJson: string) => void) | null
  ): Promise<string>;
  discoverProjectsNative(configJson: string): string;
  checkCircularNative(
    files: string[],
    workspaceName: string,
    tsconfigPath?: string | null,
    suppressionsJson?: string | null
  ): string;
}

const TARGET_FOLDER_MAP: Record<string, string> = {
  "linux:x64": "linux-x64-gnu",
  "linux:arm64": "linux-arm64-gnu",
  "darwin:arm64": "darwin-arm64",
  "darwin:x64": "darwin-x64",
  "win32:x64": "win32-x64-msvc",
};

let cachedBinding: NativeBinding | null = null;

function getModuleDir(): string {
  if (typeof __dirname !== "undefined") {
    return __dirname;
  }
  return path.dirname(fileURLToPath(import.meta.url));
}

export function resolveNativeTargetFolder(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): string | null {
  return TARGET_FOLDER_MAP[`${platform}:${arch}`] ?? null;
}

export function getCandidateBinaryPaths(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
  baseDir: string = getModuleDir()
): string[] {
  const folder = resolveNativeTargetFolder(platform, arch);
  if (!folder) return [];

  const fileName = `tscheck.${folder}.node`;
  const roots = [
    path.resolve(baseDir, "native", folder),
    path.resolve(baseDir, "..", "native", folder),
    path.resolve(baseDir, "..", "..", "dist", "native", folder),
    path.resolve(baseDir, "..", "dist", "native", folder),
  ];

  const candidates: string[] = [];
  for (const dir of roots) {
    candidates.push(path.join(dir, fileName));
    if (fs.existsSync(dir)) {
      for (const entry of fs.readdirSync(dir)) {
        if (entry.endsWith(".node")) {
          const full = path.join(dir, entry);
          if (!candidates.includes(full)) {
            candidates.push(full);
          }
        }
      }
    }
  }
  return candidates;
}

export function loadNativeBinding(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch
): NativeBinding {
  if (cachedBinding && platform === process.platform && arch === process.arch) {
    return cachedBinding;
  }

  const folder = resolveNativeTargetFolder(platform, arch);
  if (!folder) {
    throw new Error(
      `Unsupported platform for @masumdev/tscheck native Rust engine: ${platform}-${arch}. ` +
        `Supported targets: ${Object.values(TARGET_FOLDER_MAP).join(", ")}.`
    );
  }

  const overridePath = process.env.TSCHECK_NATIVE_PATH;
  const candidates = overridePath
    ? [path.resolve(overridePath)]
    : getCandidateBinaryPaths(platform, arch);

  const req = createRequire(
    typeof __filename !== "undefined" ? __filename : import.meta.url
  );

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const loaded = req(candidate) as NativeBinding;
      if (platform === process.platform && arch === process.arch) {
        cachedBinding = loaded;
      }
      return loaded;
    }
  }

  throw new Error(
    `Native @masumdev/tscheck binary not found for ${platform}-${arch} (${folder}).\n` +
      `Searched paths:\n${candidates.map((c) => `  - ${c}`).join("\n")}\n` +
      `To build locally for this host, ensure Rust/cargo is installed and run:\n` +
      `  bun run --cwd packages/tscheck build:native`
  );
}
