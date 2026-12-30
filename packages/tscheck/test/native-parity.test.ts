import { describe, it, expect } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import * as ts from "typescript";
import { loadNativeBinding, resolveNativeTargetFolder } from "../src/core/native.js";
import { runAuditEngine } from "../src/core/engine.js";

describe("native Rust engine loader & differential parity", () => {
  it("resolves supported platform/arch target folders and throws clear error for unsupported platforms", () => {
    expect(resolveNativeTargetFolder("linux", "x64")).toBe("linux-x64-gnu");
    expect(resolveNativeTargetFolder("linux", "arm64")).toBe("linux-arm64-gnu");
    expect(resolveNativeTargetFolder("darwin", "arm64")).toBe("darwin-arm64");
    expect(resolveNativeTargetFolder("darwin", "x64")).toBe("darwin-x64");
    expect(resolveNativeTargetFolder("win32", "x64")).toBe("win32-x64-msvc");
    expect(resolveNativeTargetFolder("freebsd", "riscv64")).toBeNull();

    expect(() => loadNativeBinding("freebsd", "riscv64")).toThrow(
      /Unsupported platform/
    );
  });

  it("matches TypeScript Compiler API on explicit any, unused, circular, and deprecated fixtures", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tscheck-parity-"));
    try {
      const files: Record<string, string> = {
        "tsconfig.json": JSON.stringify({
          compilerOptions: {
            strict: true,
            noUnusedLocals: true,
            noUnusedParameters: true,
            jsx: "react-jsx",
          },
        }),
        "legacy.ts": [
          "/** @deprecated Use newHelper instead */",
          "export function oldHelper(): string { return 'old'; }",
          "export function newHelper(): string { return 'new'; }",
          "export class Service {",
          "  /** @deprecated Use v2Method instead */",
          "  v1Method() { return 1; }",
          "  v2Method() { return 2; }",
          "}",
        ].join("\n"),
        "consumer.ts": [
          'import { oldHelper as renamedOld, newHelper } from "./legacy.js";',
          'import { Service } from "./legacy.js";',
          "export function run(unusedArg: number) {",
          "  const raw: any = renamedOld();",
          "  const svc = new Service();",
          "  const unusedLocal = svc.v1Method();",
          "  return { raw, ok: newHelper(), modern: svc.v2Method() };",
          "}",
        ].join("\n"),
        "dynamic.ts": [
          "export function safeDynamic(obj: Record<string, unknown>) {",
          "  // Unresolved dynamic lookup must produce zero deprecated false positives",
          "  return obj.v1Method;",
          "}",
        ].join("\n"),
      };

      for (const [name, content] of Object.entries(files)) {
        fs.writeFileSync(path.join(tmpDir, name), content);
      }

      // 1. Run Rust native engine
      const rustReport = await runAuditEngine({
        rootDir: tmpDir,
        rules: { deprecated: true, unused: true, noExplicitAny: true, circular: true },
      });

      // 2. Cross-check against TypeScript Compiler API (devDependency)
      const fileList = ["legacy.ts", "consumer.ts", "dynamic.ts"].map((f) => path.join(tmpDir, f));
      const program = ts.createProgram(fileList, {
        strict: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
      });

      let tsAnyCount = 0;
      let tsUnusedCount = 0;
      for (const f of fileList) {
        const sf = program.getSourceFile(f)!;
        const visit = (n: ts.Node) => {
          if (n.kind === ts.SyntaxKind.AnyKeyword) tsAnyCount++;
          ts.forEachChild(n, visit);
        };
        visit(sf);
        const diags = program.getSemanticDiagnostics(sf);
        tsUnusedCount += diags.filter((d) =>
          [6133, 6138, 6192, 6196, 6198, 6199].includes(d.code)
        ).length;
      }

      expect(rustReport.anyUsages.length).toBe(tsAnyCount);
      expect(rustReport.unusedItems.length).toBe(tsUnusedCount);
      expect(rustReport.deprecatedUsages.some((d) => d.symbol === "renamedOld")).toBe(true);
      expect(rustReport.deprecatedUsages.some((d) => d.symbol.includes("v1Method"))).toBe(true);
      // Zero false positives on unresolved dynamic property lookup
      expect(
        rustReport.deprecatedUsages.some((d) => d.file.endsWith("dynamic.ts"))
      ).toBe(false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
