import { getReactDevToolsWebpackAlias } from "./webpack";

export interface ReactDevToolsRspackAliasEntry {
  name: string;
  alias: string | false | string[];
  onlyModule?: boolean;
}

export type ReactDevToolsRspackAlias =
  | Record<string, string | false | string[]>
  | ReactDevToolsRspackAliasEntry[];

export interface ReactDevToolsRspackConfigLike {
  mode?: string;
  resolve?: {
    alias?: ReactDevToolsRspackAlias;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface ReactDevToolsRspackCompilerLike {
  options: ReactDevToolsRspackConfigLike;
}

export interface ReactDevToolsRspackOptions {
  /**
   * Explicitly force production stripping (`true`) or dev HUD (`false`).
   * Defaults to `mode !== "development"`.
   */
  production?: boolean;
}

export interface ReactDevToolsRspackPlugin {
  name: string;
  apply: (compiler: ReactDevToolsRspackCompilerLike) => void;
}

/**
 * Returns Rspack alias entries that route the package to the dev HUD or
 * to the tiny production no-op stub (uses Webpack-compatible exact `$` keys).
 */
export function getReactDevToolsRspackAlias(
  production: boolean,
): Record<string, string> {
  return getReactDevToolsWebpackAlias(production);
}

/**
 * Safely merges `@masumdev/react-devtools` aliases into an Rspack config's
 * `resolve.alias`, supporting both object and array forms.
 */
export function mergeRspackAlias(
  config: ReactDevToolsRspackConfigLike,
  production: boolean,
): ReactDevToolsRspackConfigLike {
  const aliases = getReactDevToolsRspackAlias(production);
  const resolve = config.resolve ?? {};
  const existingAlias = resolve.alias;

  if (Array.isArray(existingAlias)) {
    const entries: ReactDevToolsRspackAliasEntry[] = Object.entries(
      aliases,
    ).map(([rawName, target]) => ({
      name: rawName.replace(/\$$/, ""),
      alias: target,
      onlyModule: rawName.endsWith("$"),
    }));
    resolve.alias = [...existingAlias, ...entries];
  } else {
    resolve.alias = {
      ...(existingAlias ?? {}),
      ...aliases,
    };
  }

  config.resolve = resolve;
  return config;
}

/**
 * Standalone Rspack plugin that aliases `@masumdev/react-devtools` to the
 * no-op stub in non-development modes and to the full HUD in development.
 *
 * Usage:
 *   import { reactDevToolsRspack } from "@masumdev/react-devtools/rspack";
 *   plugins: [reactDevToolsRspack()]
 */
export function reactDevToolsRspack(
  options?: ReactDevToolsRspackOptions,
): ReactDevToolsRspackPlugin {
  return {
    name: "masumdev-react-devtools",
    apply(compiler) {
      const mode = compiler.options.mode;
      const production = options?.production ?? mode !== "development";
      mergeRspackAlias(compiler.options, production);
    },
  };
}

export default reactDevToolsRspack;
