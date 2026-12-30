export interface DeclarationSourceLike {
  getSourceFile(): { fileName: string };
}

/**
 * Resolves the origin library/package of a TypeScript declaration file path or declaration-like node.
 */
export function resolveDeclarationOrigin(
  decl?: string | DeclarationSourceLike
): string {
  if (!decl) return "Local Workspace";
  const rawFileName =
    typeof decl === "string" ? decl : decl.getSourceFile()?.fileName ?? "";
  if (!rawFileName) return "Local Workspace";

  const fileName = rawFileName.replace(/\\/g, "/");

  const typesMatch = fileName.match(/\/node_modules\/@types\/([^/]+)/);
  if (typesMatch?.[1]) {
    return `@types/${typesMatch[1]}`;
  }

  const pkgMatch = fileName.match(/\/node_modules\/(@[^/]+\/[^/]+|[^/]+)/);
  if (pkgMatch?.[1]) {
    return pkgMatch[1];
  }

  const libMatch = fileName.match(/lib\.([a-z0-9_.-]+)\.d\.ts$/i);
  if (libMatch?.[1]) {
    return `Built-in JS (${libMatch[1]})`;
  }

  if (fileName.includes("typescript/lib/")) {
    return "Built-in TypeScript Lib";
  }

  return "Local Code";
}

/**
 * Parses or infers a suggested replacement fix for deprecated symbols.
 */
export function inferSuggestedFix(symbol: string, reason: string): string {
  const cleanSym = symbol.trim();
  if (cleanSym.endsWith(".substr") || cleanSym === "substr") {
    return "Use .slice(start, end) or .substring(start, end)";
  }
  if (cleanSym.includes("componentWillMount")) {
    return "Use componentDidMount() or React.useEffect()";
  }
  if (cleanSym.includes("componentWillReceiveProps")) {
    return "Use getDerivedStateFromProps() or React.useEffect()";
  }
  if (cleanSym.includes("componentWillUpdate")) {
    return "Use getSnapshotBeforeUpdate() or React.useEffect()";
  }

  const match = reason.match(
    /(?:use|prefer|replaced by|migrate to)\s+[`'"]?([^`'"\n.,;]+?)(?:\s+instead)?[`'"]?(?:$|[.,;\n])/i
  );
  if (match?.[1]) {
    let target = match[1].trim();
    if (target.toLowerCase().endsWith(" instead")) {
      target = target.slice(0, -8).trim();
    }
    if (
      target.length > 1 &&
      !target.toLowerCase().startsWith("this") &&
      !target.toLowerCase().startsWith("the")
    ) {
      return `Use ${target} instead`;
    }
  }

  return "";
}
