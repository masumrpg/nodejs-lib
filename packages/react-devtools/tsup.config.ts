import { defineConfig } from "tsup";
import type { Plugin } from "esbuild";

const EXTERNAL = [
  "react",
  "react-dom",
  "react-dom/client",
  "react/jsx-runtime",
  "react/jsx-dev-runtime",
];

const externalReactPlugin: Plugin = {
  name: "external-react",
  setup(build) {
    build.onResolve({ filter: /^(react|react-dom)(\/.*)?$/ }, (args) => ({
      path: args.path,
      external: true,
    }));
  },
};

export default defineConfig([
  {
    entry: {
      index: "src/index.ts",
      dev: "src/dev.ts",
      prod: "src/prod.ts",
      theme: "src/theme.ts",
      vite: "src/plugins/vite.ts",
      webpack: "src/plugins/webpack.ts",
      rsbuild: "src/plugins/rsbuild.ts",
      rspack: "src/plugins/rspack.ts",
    },
    format: ["cjs", "esm"],
    dts: true,
    clean: true,
    splitting: false,
    outDir: "dist",
    tsconfig: "tsconfig.build.json",
    external: EXTERNAL,
    noExternal: [/.*/],
    esbuildPlugins: [externalReactPlugin],
    esbuildOptions(options) {
      options.jsx = "automatic";
    },
  },
]);
