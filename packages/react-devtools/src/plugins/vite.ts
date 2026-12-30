interface ViteEnv {
  command: "serve" | "build";
  mode: string;
}

interface ViteConfigLike {
  resolve?: {
    alias?: unknown;
  };
}

export interface ReactDevToolsVitePlugin {
  name: string;
  enforce: "pre";
  config: (
    config: ViteConfigLike,
    env: ViteEnv,
  ) => {
    resolve: {
      alias: Array<{ find: RegExp; replacement: string }>;
    };
  };
}

function isProductionCommand(env: ViteEnv): boolean {
  return env.command === "build";
}

/**
 * Vite plugin that guarantees production builds alias the package to the
 * no-op stub so neither the HUD nor react-scan is ever bundled.
 *
 * Usage:
 *   import { reactDevTools } from "@masumdev/react-devtools/vite";
 *   plugins: [react(), reactDevTools()]
 */
export function reactDevTools(): ReactDevToolsVitePlugin {
  return {
    name: "masumdev-react-devtools",
    enforce: "pre",
    config(_config, env) {
      const production = isProductionCommand(env);
      const aliases: Array<{ find: RegExp; replacement: string }> = [
        {
          find: /^@masumdev\/react-devtools$/,
          replacement: production
            ? "@masumdev/react-devtools/prod"
            : "@masumdev/react-devtools/dev",
        },
      ];
      if (production) {
        aliases.push({
          find: /^@masumdev\/react-devtools\/dev$/,
          replacement: "@masumdev/react-devtools/prod",
        });
      }
      return {
        resolve: {
          alias: aliases,
        },
      };
    },
  };
}

export default reactDevTools;
