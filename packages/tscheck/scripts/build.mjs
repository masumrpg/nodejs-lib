import * as fs from "node:fs";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgRoot = path.resolve(__dirname, "..");
const distDir = path.join(pkgRoot, "dist");
const nativeDistDir = path.join(distDir, "native");

const HOST_TARGET_MAP = {
  "linux:x64": { triple: "x86_64-unknown-linux-gnu", folder: "linux-x64-gnu" },
  "linux:arm64": { triple: "aarch64-unknown-linux-gnu", folder: "linux-arm64-gnu" },
  "darwin:arm64": { triple: "aarch64-apple-darwin", folder: "darwin-arm64" },
  "darwin:x64": { triple: "x86_64-apple-darwin", folder: "darwin-x64" },
  "win32:x64": { triple: "x86_64-pc-windows-msvc", folder: "win32-x64-msvc" },
};

function cleanNonNativeDist() {
  if (!fs.existsSync(distDir)) return;
  for (const entry of fs.readdirSync(distDir)) {
    if (entry === "native") continue;
    fs.rmSync(path.join(distDir, entry), { recursive: true, force: true });
  }
}

function copyNativeArtifacts(sourceDir) {
  if (!fs.existsSync(sourceDir)) {
    throw new Error(`TSCHECK_NATIVE_DIR does not exist: ${sourceDir}`);
  }
  fs.mkdirSync(nativeDistDir, { recursive: true });
  let copiedCount = 0;

  const walkAndCopy = (currentDir) => {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walkAndCopy(fullPath);
      } else if (entry.name.endsWith(".node")) {
        const relPath = path.relative(sourceDir, fullPath);
        const destPath = path.join(nativeDistDir, relPath);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.copyFileSync(fullPath, destPath);
        copiedCount++;
        console.log(`[tscheck build] Copied native binary: dist/native/${relPath}`);
      }
    }
  };

  walkAndCopy(sourceDir);
  if (copiedCount === 0) {
    throw new Error(`No .node binaries found under TSCHECK_NATIVE_DIR: ${sourceDir}`);
  }
}

function runOrThrow(cmd, args, cwd = pkgRoot, extraEnv = {}) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(" ")} (exit ${result.status ?? 1})`);
  }
}

function hasCommand(cmd) {
  const probe = spawnSync(cmd, ["--version"], {
    stdio: "ignore",
    shell: process.platform === "win32",
  });
  return probe.status === 0;
}

function findHostNodeBinary(folder) {
  const dir = path.join(nativeDistDir, folder);
  if (!fs.existsSync(dir)) return null;
  const match = fs.readdirSync(dir).find((f) => f.endsWith(".node"));
  return match ? path.join(dir, match) : null;
}

function main() {
  // 1. Clean JS/MJS/DTS outputs while preserving dist/native/
  cleanNonNativeDist();

  // 2. Compile TS CLI & library entrypoints via tsup
  const tsupBin = path.join(pkgRoot, "../../node_modules/.bin/tsup");
  const localTsup = path.join(pkgRoot, "node_modules/.bin/tsup");
  if (fs.existsSync(localTsup)) {
    runOrThrow(localTsup, []);
  } else if (fs.existsSync(tsupBin)) {
    runOrThrow(tsupBin, []);
  } else {
    runOrThrow("tsup", []);
  }

  // 3. Copy prebuilt native artifacts when provided by CI
  const envNativeDir = process.env.TSCHECK_NATIVE_DIR;
  if (envNativeDir) {
    copyNativeArtifacts(path.resolve(envNativeDir));
    return;
  }

  // 4. Otherwise build host Rust binary if not skipped
  if (process.env.TSCHECK_SKIP_NATIVE_BUILD === "1") {
    console.log("[tscheck build] TSCHECK_SKIP_NATIVE_BUILD=1 — keeping existing dist/native/");
    return;
  }

  const hostKey = `${process.platform}:${process.arch}`;
  const targetInfo = HOST_TARGET_MAP[hostKey];
  if (!targetInfo) {
    console.warn(`[tscheck build] Unsupported host platform for native auto-build: ${hostKey}`);
    return;
  }

  if (!hasCommand("cargo")) {
    const existing = findHostNodeBinary(targetInfo.folder);
    if (existing) {
      console.log(`[tscheck build] cargo not found, using existing binary: ${existing}`);
      return;
    }
    throw new Error(
      `cargo is not installed and no prebuilt native binary found at dist/native/${targetInfo.folder}/`
    );
  }

  const outDir = path.join(nativeDistDir, targetInfo.folder);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const napiBin = path.join(pkgRoot, "node_modules/.bin/napi");
  const rootNapiBin = path.join(pkgRoot, "../../node_modules/.bin/napi");
  const resolvedNapi = fs.existsSync(napiBin)
    ? napiBin
    : fs.existsSync(rootNapiBin)
    ? rootNapiBin
    : "napi";

  console.log(`[tscheck build] Compiling Rust native addon (${targetInfo.triple})...`);
  runOrThrow(resolvedNapi, [
    "build",
    "--manifest-path",
    "native/Cargo.toml",
    "--platform",
    "--release",
    "--target",
    targetInfo.triple,
    "--output-dir",
    outDir,
  ]);

  // Normalize file name inside folder so loader finds it deterministically
  for (const entry of fs.readdirSync(outDir)) {
    if (!entry.endsWith(".node")) {
      fs.rmSync(path.join(outDir, entry), { force: true });
    }
  }
  const builtFiles = fs.readdirSync(outDir).filter((f) => f.endsWith(".node"));
  const expectedName = `tscheck.${targetInfo.folder}.node`;
  if (builtFiles.length === 1 && builtFiles[0] !== expectedName) {
    fs.renameSync(path.join(outDir, builtFiles[0]), path.join(outDir, expectedName));
  }
}

main();
