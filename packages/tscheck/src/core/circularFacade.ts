import type { CircularDependency } from "../config/types.js";
import type { CommentSuppressionMap } from "./suppression.js";
import { loadNativeBinding } from "./native.js";

interface SourceFileLike {
  fileName: string;
  isDeclarationFile?: boolean;
}

interface ProgramLike {
  getSourceFiles(): readonly SourceFileLike[];
}

interface CircularNativeResponse {
  circularDependencies: CircularDependency[];
  suppressedCount: number;
}

/**
 * Checks circular module dependency cycles via the Rust native engine.
 * Accepts either a list of source file paths or a program-like object with `getSourceFiles()`.
 */
export function checkCircularDependencies(
  programOrFiles: ProgramLike | readonly string[],
  workspaceName: string,
  suppressionMaps?: Map<string, CommentSuppressionMap>,
  checkCircular: boolean = true,
  tsconfigPath?: string
): CircularNativeResponse {
  if (!checkCircular) {
    return { circularDependencies: [], suppressedCount: 0 };
  }

  const files: string[] = Array.isArray(programOrFiles)
    ? [...programOrFiles]
    : (programOrFiles as ProgramLike)
        .getSourceFiles()
        .filter((sf) => !sf.isDeclarationFile && !sf.fileName.includes("node_modules"))
        .map((sf) => sf.fileName);

  const suppressionsPayload: Record<string, string> = {};
  if (suppressionMaps) {
    for (const [filePath, map] of suppressionMaps.entries()) {
      suppressionsPayload[filePath] = map.getRawText();
    }
  }

  const native = loadNativeBinding();
  const raw = native.checkCircularNative(
    files,
    workspaceName,
    tsconfigPath ?? null,
    suppressionMaps ? JSON.stringify(suppressionsPayload) : null
  );

  return JSON.parse(raw) as CircularNativeResponse;
}

// Alias for backwards compatibility
export const checkCircularAndBoundaryRules = checkCircularDependencies;
