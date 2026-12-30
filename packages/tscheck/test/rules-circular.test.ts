import { describe, it, expect } from "bun:test";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { checkCircularDependencies } from "../src/core/circularFacade.js";
import { CommentSuppressionMap } from "../src/core/suppression.js";

describe("rules/circular", () => {
  it("detects circular dependency cycles between files and export declarations", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tscheck-circ-"));
    try {
      const fileA = path.join(tmpDir, "A.ts");
      const fileB = path.join(tmpDir, "B.ts");

      const contentA = 'export * from "./B.js";\nexport const a = 1;\n';
      const contentB = 'import { a } from "./A.js";\nexport const b = 2;\n';
      fs.writeFileSync(fileA, contentA, "utf-8");
      fs.writeFileSync(fileB, contentB, "utf-8");

      const suppressionMaps = new Map<string, CommentSuppressionMap>([
        [fileA, new CommentSuppressionMap(contentA)],
        [fileB, new CommentSuppressionMap(contentB)],
      ]);

      const result = checkCircularDependencies(
        [fileA, fileB],
        "test-pkg",
        suppressionMaps,
        true
      );

      expect(result.circularDependencies.length).toBeGreaterThanOrEqual(1);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("handles suppressed circular dependency cycles and unresolvable relative imports", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "tscheck-circ-sup-"));
    try {
      const fileA = path.join(tmpDir, "A.ts");
      const fileB = path.join(tmpDir, "B.ts");

      const contentA = '// tscheck-ignore-next-line circular\nexport * from "./B.js";\nimport "./non-existent-module-xyz.js";\n';
      const contentB = 'import { a } from "./A.js";\nexport const b = 2;\n';
      fs.writeFileSync(fileA, contentA, "utf-8");
      fs.writeFileSync(fileB, contentB, "utf-8");

      const suppressionMaps = new Map<string, CommentSuppressionMap>([
        [fileA, new CommentSuppressionMap(contentA)],
        [fileB, new CommentSuppressionMap(contentB)],
      ]);

      const result = checkCircularDependencies(
        [fileA, fileB],
        "test-pkg",
        suppressionMaps,
        true
      );

      expect(result.suppressedCount).toBeGreaterThanOrEqual(1);

      // Test checkCircular: false
      const nonCircResult = checkCircularDependencies(
        [fileA, fileB],
        "test-pkg",
        suppressionMaps,
        false
      );
      expect(nonCircResult.circularDependencies.length).toBe(0);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
