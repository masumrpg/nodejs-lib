export interface DevToolsWebpackConfigLike {
  resolve?: {
    alias?: Record<string, string | false | string[]>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface DevToolsWebpackOptions {
  dev?: boolean;
  isServer?: boolean;
}

export type DevToolsTurbopackAliasTarget =
  | string
  | string[]
  | Record<string, string | string[]>;

export interface DevToolsTurbopackConfigLike {
  resolveAlias?: Record<string, DevToolsTurbopackAliasTarget>;
  [key: string]: unknown;
}

export interface DevToolsNextConfigLike {
  webpack?: (
    config: DevToolsWebpackConfigLike,
    options: DevToolsWebpackOptions,
  ) => DevToolsWebpackConfigLike;
  turbopack?: DevToolsTurbopackConfigLike;
  [key: string]: unknown;
}

export interface WithReactDevToolsOptions {
  /**
   * Override production detection for Turbopack alias configuration.
   * Defaults to `process.env.NODE_ENV === "production"`.
   */
  production?: boolean;
  /**
   * Configure `turbopack.resolveAlias` alongside `webpack` for Next.js 15/16+.
   * Defaults to `true`.
   */
  turbopack?: boolean;
}

function detectNodeProduction(): boolean {
  try {
    return (
      typeof process !== "undefined" &&
      process.env?.NODE_ENV === "production"
    );
  } catch {
    return true;
  }
}

/**
 * Returns webpack alias entries that route the package to the dev HUD or
 * to the tiny production no-op stub.
 */
export function getReactDevToolsWebpackAlias(
  production: boolean,
): Record<string, string> {
  if (production) {
    return {
      "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
    };
  }
  return {
    "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
  };
}

/**
 * Returns Turbopack `resolveAlias` entries that route the package to the dev HUD
 * or to the tiny production no-op stub. Keys omit `$` because Turbopack matches
 * keys without `*` literally.
 */
export function getReactDevToolsTurbopackAlias(
  production: boolean,
): Record<string, string> {
  if (production) {
    return {
      "@masumdev/react-devtools": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev": "@masumdev/react-devtools/prod",
    };
  }
  return {
    "@masumdev/react-devtools": "@masumdev/react-devtools/dev",
  };
}

/**
 * Next.js config wrapper that strips the devtools bundle from production
 * builds while keeping the HUD in development. Configures both `webpack` and
 * `turbopack.resolveAlias` (Next.js 15/16+) so builds work under either bundler.
 *
 * Usage:
 *   export default withReactDevTools({ reactStrictMode: true });
 */
export function withReactDevTools<TConfig extends DevToolsNextConfigLike>(
  nextConfig: TConfig = {} as TConfig,
  pluginOptions?: WithReactDevToolsOptions,
): TConfig {
  const enableTurbopack = pluginOptions?.turbopack !== false;
  const turbopackProduction =
    pluginOptions?.production ?? detectNodeProduction();
  const existingTurbopack = nextConfig.turbopack;
  const turbopackConfig: DevToolsTurbopackConfigLike | undefined =
    enableTurbopack
      ? {
          ...(existingTurbopack ?? {}),
          resolveAlias: {
            ...(existingTurbopack?.resolveAlias ?? {}),
            ...getReactDevToolsTurbopackAlias(turbopackProduction),
          },
        }
      : existingTurbopack;

  return {
    ...nextConfig,
    ...(enableTurbopack ? { turbopack: turbopackConfig } : {}),
    webpack(config, options) {
      const production = !options.dev;
      const alias = getReactDevToolsWebpackAlias(production);
      const nextConfigWebpack = nextConfig.webpack;
      if (typeof nextConfigWebpack === "function") {
        config = nextConfigWebpack(config, options);
      }
      const resolve = config.resolve ?? {};
      config.resolve = {
        ...resolve,
        alias: {
          ...(resolve.alias ?? {}),
          ...alias,
        },
      };
      return config;
    },
  };
}
