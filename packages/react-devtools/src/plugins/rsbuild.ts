import {
  mergeRspackAlias,
  type ReactDevToolsRspackConfigLike,
  type ReactDevToolsRspackOptions,
} from "./rspack";

export interface RsbuildEnvironmentLike {
  name?: string;
  config?: {
    mode?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface RsbuildModifyRspackUtilsLike {
  environment?: RsbuildEnvironmentLike;
  [key: string]: unknown;
}

export interface RsbuildPluginApiLike {
  modifyRspackConfig: (
    handler: (
      config: ReactDevToolsRspackConfigLike,
      utils?: RsbuildModifyRspackUtilsLike,
    ) => ReactDevToolsRspackConfigLike | void,
  ) => void;
}

export type ReactDevToolsRsbuildOptions = ReactDevToolsRspackOptions;

export interface ReactDevToolsRsbuildPlugin {
  name: string;
  setup: (api: RsbuildPluginApiLike) => void;
}

function readNodeEnvMode(): string | undefined {
  try {
    return typeof process !== "undefined" ? process.env?.NODE_ENV : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Native Rsbuild plugin that strips the devtools bundle from non-development
 * builds while keeping the HUD in development across single- and
 * multi-environment configurations.
 *
 * Usage:
 *   import { reactDevToolsRsbuild } from "@masumdev/react-devtools/rsbuild";
 *   plugins: [pluginReact(), reactDevToolsRsbuild()]
 */
export function reactDevToolsRsbuild(
  options?: ReactDevToolsRsbuildOptions,
): ReactDevToolsRsbuildPlugin {
  return {
    name: "masumdev-react-devtools",
    setup(api) {
      api.modifyRspackConfig((config, utils) => {
        const mode =
          utils?.environment?.config?.mode ??
          config.mode ??
          readNodeEnvMode();
        const production = options?.production ?? mode !== "development";
        return mergeRspackAlias(config, production);
      });
    },
  };
}

export default reactDevToolsRsbuild;
