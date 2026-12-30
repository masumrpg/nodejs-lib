import { describe, it, expect } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { runAuditEngine } from "../src/core/engine.js";
import { resolveDeclarationOrigin, inferSuggestedFix } from "../src/core/deprecatedHelpers.js";

async function auditDeprecated(files: Record<string, string>) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tscheck-dep-"));
  try {
    fs.writeFileSync(path.join(tmpDir, "tsconfig.json"), JSON.stringify({ compilerOptions: { strict: true } }));
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(tmpDir, name), content);
    }
    return await runAuditEngine({
      rootDir: tmpDir,
      rules: { deprecated: true, unused: false, circular: false, noExplicitAny: false },
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

describe("rules/deprecated", () => {
  it("detects JSDoc @deprecated tag on functions, classes, methods, properties, and types", async () => {
    const code = `
      /** @deprecated Use NewClass instead */
      class OldClass {
        /** @deprecated Use newMethod instead */
        oldMethod() {}

        /** @deprecated Use newProp instead */
        oldProp: string = "val";
      }

      /** @deprecated Use NewType instead */
      type OldType = string;

      /** @deprecated Use NewInterface instead */
      interface OldInterface {
        foo: string;
      }

      function caller() {
        const instance = new OldClass();
        instance.oldMethod();
        const p = instance.oldProp;
        const t: OldType = "a";
        const i: OldInterface = { foo: "b" };
        return { instance, p, t, i };
      }
    `;

    const report = await auditDeprecated({ "test.ts": code });
    const deprecatedSymbols = report.deprecatedUsages.map((d) => d.symbol);
    expect(deprecatedSymbols.length).toBeGreaterThanOrEqual(4);
    expect(deprecatedSymbols).toContain("OldClass");
    expect(deprecatedSymbols.some((s) => s.includes("oldMethod"))).toBe(true);
    expect(deprecatedSymbols.some((s) => s.includes("oldProp"))).toBe(true);
  });

  it("detects deprecated imports through aliases and multi-token comments", async () => {
    const report = await auditDeprecated({
      "a.ts": "/** @deprecated Legacy API */\nexport function legacyFn() {}\nexport function activeFn() {}\n",
      "b.ts": 'import { legacyFn as myAliasedFn, activeFn as myActiveFn } from "./a.js";\nmyAliasedFn();\nmyActiveFn();\n',
    });

    expect(report.deprecatedUsages.length).toBe(1);
    expect(report.deprecatedUsages[0].reason).toContain("Legacy API");
  });

  it("does not flag non-deprecated symbols or aliased re-exports", async () => {
    const report = await auditDeprecated({
      "test.ts": "const normalVar = 1;\nexport { normalVar as aliasedNormal };\nconsole.log(normalVar);\n",
    });
    expect(report.deprecatedUsages.length).toBe(0);
  });

  it("resolves origin and infers suggested fixes for deprecated symbols", () => {
    expect(inferSuggestedFix("substr", "A legacy feature")).toBe("Use .slice(start, end) or .substring(start, end)");
    expect(inferSuggestedFix("customFn", "Use newCustomFn instead")).toBe("Use newCustomFn instead");
    expect(inferSuggestedFix("componentWillMount", "legacy")).toBe("Use componentDidMount() or React.useEffect()");
    expect(inferSuggestedFix("unknown", "deprecated")).toBe("");

    expect(resolveDeclarationOrigin(undefined)).toBe("Local Workspace");
    expect(resolveDeclarationOrigin("/app/node_modules/@types/node/fs.d.ts")).toBe("@types/node");
    expect(resolveDeclarationOrigin("/app/node_modules/lodash/index.d.ts")).toBe("lodash");
    expect(resolveDeclarationOrigin("/app/src/index.ts")).toBe("Local Code");
  });
});
