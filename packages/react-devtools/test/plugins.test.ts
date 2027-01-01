import { describe, expect, it } from "bun:test";
import { reactDevTools } from "../src/plugins/vite";
import {
  getReactDevToolsTurbopackAlias,
  getReactDevToolsWebpackAlias,
  withReactDevTools,
} from "../src/plugins/webpack";
import {
  getReactDevToolsRspackAlias,
  reactDevToolsRspack,
  type ReactDevToolsRspackConfigLike,
} from "../src/plugins/rspack";
import {
  reactDevToolsRsbuild,
  type RsbuildModifyRspackUtilsLike,
} from "../src/plugins/rsbuild";

describe("bundler helpers", () => {
  it("vite plugin aliases dev and prod entries correctly", () => {
    const plugin = reactDevTools();
    expect(plugin.name).toBe("masumdev-react-devtools");
    expect(plugin.enforce).toBe("pre");

    const devConfig = plugin.config(
      {},
      { command: "serve", mode: "development" },
    );
    expect(devConfig.resolve.alias).toEqual([
      {
        find: /^@masumdev\/react-devtools$/,
        replacement: "@masumdev/react-devtools/dev",
      },
    ]);

    const prodConfig = plugin.config(
      {},
      { command: "build", mode: "production" },
    );
    expect(prodConfig.resolve.alias).toEqual([
      {
        find: /^@masumdev\/react-devtools$/,
        replacement: "@masumdev/react-devtools/prod",
      },
      {
        find: /^@masumdev\/react-devtools\/dev$/,
        replacement: "@masumdev/react-devtools/prod",
      },
    ]);
    expect(
      prodConfig.resolve.alias[0]?.find.test("@masumdev/react-devtools"),
    ).toBe(true);
    expect(
      prodConfig.resolve.alias[0]?.find.test("@masumdev/react-devtools/dev"),
    ).toBe(false);

    // Default strips even `vite build --mode development` and `staging`.
    expect(
      plugin.config({}, { command: "build", mode: "development" }).resolve
        .alias,
    ).toEqual(prodConfig.resolve.alias);
    expect(
      plugin.config({}, { command: "build", mode: "staging" }).resolve.alias,
    ).toEqual(prodConfig.resolve.alias);
  });

  it("vite plugin supports enableInDevBuild option for development builds only", () => {
    const plugin = reactDevTools({ enableInDevBuild: true });

    expect(
      plugin.config({}, { command: "build", mode: "development" }).resolve
        .alias,
    ).toEqual([
      {
        find: /^@masumdev\/react-devtools$/,
        replacement: "@masumdev/react-devtools/dev",
      },
    ]);
    expect(
      plugin.config({}, { command: "build", mode: "production" }).resolve.alias,
    ).toEqual([
      {
        find: /^@masumdev\/react-devtools$/,
        replacement: "@masumdev/react-devtools/prod",
      },
      {
        find: /^@masumdev\/react-devtools\/dev$/,
        replacement: "@masumdev/react-devtools/prod",
      },
    ]);
    expect(
      plugin.config({}, { command: "build", mode: "staging" }).resolve.alias,
    ).toEqual([
      {
        find: /^@masumdev\/react-devtools$/,
        replacement: "@masumdev/react-devtools/prod",
      },
      {
        find: /^@masumdev\/react-devtools\/dev$/,
        replacement: "@masumdev/react-devtools/prod",
      },
    ]);
  });

  it("webpack and turbopack aliases route production to the stub", () => {
    expect(getReactDevToolsWebpackAlias(true)).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
    });
    expect(getReactDevToolsWebpackAlias(false)).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });
    expect(getReactDevToolsTurbopackAlias(true)).toEqual({
      "@masumdev/react-devtools": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev": "@masumdev/react-devtools/prod",
    });
    expect(getReactDevToolsTurbopackAlias(false)).toEqual({
      "@masumdev/react-devtools": "@masumdev/react-devtools/dev",
    });
  });

  it("withReactDevTools wraps webpack and configures turbopack.resolveAlias", () => {
    const nextConfig = {
      reactStrictMode: true,
      turbopack: {
        resolveExtensions: [".ts", ".tsx"],
        resolveAlias: {
          "custom-lib": "./src/custom.ts",
        },
      },
      webpack(config: { resolve?: { alias?: Record<string, unknown> } }) {
        return {
          ...config,
          resolve: {
            ...config.resolve,
            alias: { ...config.resolve?.alias, existing: "existing-pkg" },
          },
        };
      },
    };

    const wrappedProd = withReactDevTools(nextConfig, { production: true });
    expect(wrappedProd.reactStrictMode).toBe(true);
    expect(wrappedProd.turbopack).toEqual({
      resolveExtensions: [".ts", ".tsx"],
      resolveAlias: {
        "custom-lib": "./src/custom.ts",
        "@masumdev/react-devtools": "@masumdev/react-devtools/prod",
        "@masumdev/react-devtools/dev": "@masumdev/react-devtools/prod",
      },
    });

    const result =
      wrappedProd.webpack?.(
        { resolve: { alias: { pre: "pre-pkg" } } },
        { dev: false },
      ) ?? {};
    expect(result.resolve?.alias).toEqual({
      pre: "pre-pkg",
      existing: "existing-pkg",
      "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
    });

    const wrappedDev = withReactDevTools(nextConfig, { production: false });
    expect(wrappedDev.turbopack?.resolveAlias).toEqual({
      "custom-lib": "./src/custom.ts",
      "@masumdev/react-devtools": "@masumdev/react-devtools/dev",
    });

    const devResult =
      wrappedDev.webpack?.({}, { dev: true, isServer: false }) ?? {};
    expect(devResult.resolve?.alias).toEqual({
      existing: "existing-pkg",
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });

    const webpackOnly = withReactDevTools(
      { reactStrictMode: true },
      { turbopack: false },
    );
    expect(webpackOnly.turbopack).toBeUndefined();

    const emptyWrapped = withReactDevTools();
    expect(
      emptyWrapped.webpack?.({}, { dev: true, isServer: false })?.resolve
        ?.alias,
    ).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });
    expect(emptyWrapped.turbopack?.resolveAlias).toBeDefined();
  });

  it("rspack helper and plugin alias object and array configs safely", () => {
    expect(getReactDevToolsRspackAlias(true)).toEqual(
      getReactDevToolsWebpackAlias(true),
    );
    expect(getReactDevToolsRspackAlias(false)).toEqual(
      getReactDevToolsWebpackAlias(false),
    );

    const plugin = reactDevToolsRspack();
    expect(plugin.name).toBe("masumdev-react-devtools");

    const devCompiler = {
      options: {
        mode: "development",
        resolve: { alias: { existing: "./src/existing" } },
      } as ReactDevToolsRspackConfigLike,
    };
    plugin.apply(devCompiler);
    expect(devCompiler.options.resolve?.alias).toEqual({
      existing: "./src/existing",
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });

    const arrayCompiler = {
      options: {
        mode: "production",
        resolve: {
          alias: [{ name: "foo", alias: "./src/foo.ts" }],
        },
      } as ReactDevToolsRspackConfigLike,
    };
    plugin.apply(arrayCompiler);
    expect(arrayCompiler.options.resolve?.alias).toEqual([
      { name: "foo", alias: "./src/foo.ts" },
      {
        name: "@masumdev/react-devtools",
        alias: "@masumdev/react-devtools/prod",
        onlyModule: true,
      },
      {
        name: "@masumdev/react-devtools/dev",
        alias: "@masumdev/react-devtools/prod",
        onlyModule: true,
      },
    ]);

    const forcedDevPlugin = reactDevToolsRspack({ production: false });
    const prodModeCompiler = {
      options: { mode: "production" } as ReactDevToolsRspackConfigLike,
    };
    forcedDevPlugin.apply(prodModeCompiler);
    expect(prodModeCompiler.options.resolve?.alias).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });
  });

  it("rsbuild plugin registers modifyRspackConfig and respects environment mode", () => {
    const handlers: Array<
      (
        config: ReactDevToolsRspackConfigLike,
        utils?: RsbuildModifyRspackUtilsLike,
      ) => ReactDevToolsRspackConfigLike | void
    > = [];
    const mockApi = {
      modifyRspackConfig(handler: (typeof handlers)[number]) {
        handlers.push(handler);
      },
    };

    const plugin = reactDevToolsRsbuild();
    expect(plugin.name).toBe("masumdev-react-devtools");
    plugin.setup(mockApi);
    expect(handlers).toHaveLength(1);
    const handler = handlers[0];

    const devConfig = handler?.(
      { resolve: { alias: { "@app": "./src" } } },
      { environment: { name: "web", config: { mode: "development" } } },
    );
    expect(devConfig?.resolve?.alias).toEqual({
      "@app": "./src",
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });

    const prodConfig = handler?.(
      {},
      { environment: { name: "web", config: { mode: "production" } } },
    );
    expect(prodConfig?.resolve?.alias).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
    });

    const stagingConfig = handler?.(
      {},
      { environment: { name: "web", config: { mode: "staging" } } },
    );
    expect(stagingConfig?.resolve?.alias).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
    });

    // Missing environment falls back safely to /prod when mode is not development.
    const originalNodeEnv = process.env.NODE_ENV;
    try {
      delete process.env.NODE_ENV;
      const fallbackConfig = handler?.({});
      expect(fallbackConfig?.resolve?.alias).toEqual({
        "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
        "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
      });
    } finally {
      process.env.NODE_ENV = originalNodeEnv;
    }

    const overrideHandlers: typeof handlers = [];
    reactDevToolsRsbuild({ production: false }).setup({
      modifyRspackConfig(h) {
        overrideHandlers.push(h);
      },
    });
    const overrideResult = overrideHandlers[0]?.(
      { mode: "production" },
      { environment: { config: { mode: "production" } } },
    );
    expect(overrideResult?.resolve?.alias).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });
  });
});
