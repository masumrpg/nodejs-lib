import { describe, it, expect } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { runAuditEngine } from "../src/core/engine.js";

async function auditSnippet(code: string) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tscheck-any-"));
  try {
    fs.writeFileSync(path.join(tmpDir, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true } }));
    fs.writeFileSync(path.join(tmpDir, "test.ts"), code);
    return await runAuditEngine({
      rootDir: tmpDir,
      rules: { deprecated: false, unused: false, circular: false, noExplicitAny: true },
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

describe("rules/anyType", () => {
  it("detects explicit any in variables, parameters, return types, properties, and assertions", async () => {
    const code = `
      const x: any = 10;
      class Sample {
        prop: any = "val";
      }
      function foo(param: any): any {
        const cast = "hello" as any;
        const list: Array<any> = [];
        return cast;
      }
    `;

    const report = await auditSnippet(code);
    expect(report.summary.suppressedCount).toBe(0);
    expect(report.anyUsages.length).toBe(6);

    const contexts = report.anyUsages.map((i) => i.context);
    expect(contexts.some((c) => c.includes("variable"))).toBe(true);
    expect(contexts.some((c) => c.includes("property"))).toBe(true);
    expect(contexts.some((c) => c.includes("parameter"))).toBe(true);
    expect(contexts.some((c) => c.includes("return type"))).toBe(true);
    expect(contexts.some((c) => c.includes("type assertion"))).toBe(true);
    expect(contexts.some((c) => c.includes("generic type argument"))).toBe(true);
  });

  it("handles suppressed explicit any usages", async () => {
    const code = `
      // tscheck-ignore-next-line any
      const x: any = 10;
    `;
    const report = await auditSnippet(code);
    expect(report.anyUsages.length).toBe(0);
    expect(report.summary.suppressedCount).toBe(1);
  });

  it("does not report typed variables", async () => {
    const code = `
      const x: number = 10;
      function foo(param: string): string {
        return param;
      }
    `;

    const report = await auditSnippet(code);
    expect(report.anyUsages.length).toBe(0);
  });
});
