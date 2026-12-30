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

export interface DevToolsNextConfigLike {
  webpack?: (
    config: DevToolsWebpackConfigLike,
    options: DevToolsWebpackOptions,
  ) => DevToolsWebpackConfigLike;
  [key: string]: unknown;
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
 * Next.js config wrapper that strips the devtools bundle from production
 * builds while keeping the HUD in development.
 *
 * Usage:
 *   export default withReactDevTools({ reactStrictMode: true });
 */
export function withReactDevTools<TConfig extends DevToolsNextConfigLike>(
  nextConfig: TConfig = {} as TConfig,
): TConfig {
  return {
    ...nextConfig,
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
