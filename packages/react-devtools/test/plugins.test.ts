import { describe, expect, it } from "bun:test";
import { reactDevTools } from "../src/plugins/vite";
import {
  getReactDevToolsWebpackAlias,
  withReactDevTools,
} from "../src/plugins/webpack";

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
  });

  it("webpack aliases use exact match and route production to the stub", () => {
    expect(getReactDevToolsWebpackAlias(true)).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
    });
    expect(getReactDevToolsWebpackAlias(false)).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });
  });

  it("withReactDevTools wraps existing webpack config and preserves aliases", () => {
    const nextConfig = {
      reactStrictMode: true,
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
    const wrapped = withReactDevTools(nextConfig);
    expect(wrapped.reactStrictMode).toBe(true);
    const result =
      wrapped.webpack?.(
        { resolve: { alias: { pre: "pre-pkg" } } },
        { dev: false },
      ) ?? {};
    expect(result.resolve?.alias).toEqual({
      pre: "pre-pkg",
      existing: "existing-pkg",
      "@masumdev/react-devtools$": "@masumdev/react-devtools/prod",
      "@masumdev/react-devtools/dev$": "@masumdev/react-devtools/prod",
    });

    const devResult =
      wrapped.webpack?.({}, { dev: true, isServer: false }) ?? {};
    expect(devResult.resolve?.alias).toEqual({
      existing: "existing-pkg",
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });

    const emptyWrapped = withReactDevTools();
    expect(
      emptyWrapped.webpack?.({}, { dev: true, isServer: false })?.resolve
        ?.alias,
    ).toEqual({
      "@masumdev/react-devtools$": "@masumdev/react-devtools/dev",
    });
  });
});
