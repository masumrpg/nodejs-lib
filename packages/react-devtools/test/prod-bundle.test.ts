import { describe, expect, it } from "bun:test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { build } from "vite";
import { reactDevTools } from "../src/plugins/vite";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, "..");

function extractBundleCode(output: unknown): string {
  const rollup = Array.isArray(output) ? output[0] : output;
  const chunks =
    (rollup as { output?: Array<{ code?: string; type?: string }> }).output ??
    [];
  return chunks
    .filter((chunk) => chunk.type === "chunk" || typeof chunk.code === "string")
    .map((chunk) => chunk.code ?? "")
    .join("\n");
}

describe("production stripping", () => {
  it("package exports point production to the no-op stub", async () => {
    const pkg = JSON.parse(
      await readFile(resolve(pkgRoot, "package.json"), "utf8"),
    ) as {
      exports: Record<string, Record<string, unknown>>;
    };
    expect(pkg.exports["."]?.production).toMatchObject({
      import: "./dist/prod.mjs",
      require: "./dist/prod.js",
    });
    expect(pkg.exports["./prod"]?.import).toBe("./dist/prod.mjs");
    expect(pkg.exports["./rsbuild"]?.import).toBe("./dist/rsbuild.mjs");
    expect(pkg.exports["./rspack"]?.import).toBe("./dist/rspack.mjs");
  });

  it("Vite production build with plugin never bundles HUD or react-scan sentinels", async () => {
    const result = await build({
      root: resolve(here, "fixtures/vite-app"),
      configFile: false,
      logLevel: "silent",
      plugins: [reactDevTools()],
      resolve: {
        conditions: ["browser", "production"],
      },
      build: {
        write: false,
        minify: false,
        target: "es2022",
        lib: {
          entry: resolve(here, "fixtures/vite-app/index.js"),
          formats: ["es"],
          fileName: () => "bundle.js",
        },
        rollupOptions: {
          external: [
            "react",
            "react-dom",
            "react/jsx-runtime",
            "react-dom/client",
          ],
        },
      },
    });
    const code = extractBundleCode(result);
    expect(code).toContain("DevTools");
    expect(code).not.toContain("dt-panel");
    expect(code).not.toContain("data-masumdev-devtools");
    expect(code).not.toContain("Health score");
    expect(code).not.toContain("react-scan");
    expect(code).not.toContain("attachShadow");
    expect(code).not.toContain("NetworkCollector");
    expect(code).not.toContain("CommandPalette");
    expect(code).not.toContain("runA11yAudit");
    expect(code).not.toContain("clearAllBrowserStorage");
    expect(code).not.toContain("ResizeHandles");
  });

  it("Vite production build resolves conditional exports to the stub without plugin", async () => {
    const result = await build({
      root: resolve(here, "fixtures/vite-app"),
      configFile: false,
      logLevel: "silent",
      resolve: {
        conditions: ["browser", "production"],
      },
      build: {
        write: false,
        minify: false,
        target: "es2022",
        lib: {
          entry: resolve(here, "fixtures/vite-app/root-only.js"),
          formats: ["es"],
          fileName: () => "bundle.js",
        },
        rollupOptions: {
          external: [
            "react",
            "react-dom",
            "react/jsx-runtime",
            "react-dom/client",
          ],
        },
      },
    });
    const code = extractBundleCode(result);
    expect(code).toContain("DevTools");
    expect(code).not.toContain("dt-panel");
    expect(code).not.toContain("data-masumdev-devtools");
    expect(code).not.toContain("attachShadow");
    expect(code).not.toContain("react-scan");
  });
});
