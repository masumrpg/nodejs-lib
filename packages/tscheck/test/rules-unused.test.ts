import { describe, it, expect } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { runAuditEngine } from "../src/core/engine.js";

async function auditUnused(code: string) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tscheck-unused-"));
  try {
    fs.writeFileSync(
      path.join(tmpDir, "tsconfig.json"),
      JSON.stringify({ compilerOptions: { noUnusedLocals: true, noUnusedParameters: true } })
    );
    fs.writeFileSync(path.join(tmpDir, "test.ts"), code);
    return await runAuditEngine({
      rootDir: tmpDir,
      rules: { deprecated: false, unused: true, circular: false, noExplicitAny: false },
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

describe("rules/unused", () => {
  it("detects unused variables, parameters, and unused imports", async () => {
    const code = `
      import { readFile, writeFile } from "node:fs";
      export function example(unusedParam: string, usedParam: number) {
        const unusedVar = 42;
        type UnusedType = number;
        return usedParam * 2;
      }
    `;

    const report = await auditUnused(code);

    expect(report.summary.suppressedCount).toBe(0);
    expect(report.unusedItems.length).toBeGreaterThanOrEqual(3);

    const names = report.unusedItems.map((i) => i.name);
    expect(names).toContain("unusedParam");
    expect(names).toContain("unusedVar");
  });

  it("handles suppressed unused diagnostics", async () => {
    const code = `
      export function example(
        // tscheck-ignore-next-line unused
        unusedParam: string,
        usedParam: number
      ) {
        return usedParam * 2;
      }
    `;

    const report = await auditUnused(code);
    expect(report.summary.suppressedCount).toBe(1);
    expect(report.unusedItems.length).toBe(0);
  });

  it("ignores variables and parameters prefixed with underscore", async () => {
    const code = `
      export function example(_unusedParam: string, usedParam: number) {
        const _unusedVar = 100;
        return usedParam;
      }
    `;

    const report = await auditUnused(code);
    expect(report.unusedItems.length).toBe(0);
  });
});
