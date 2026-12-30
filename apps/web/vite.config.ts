import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { reactDevTools } from "@masumdev/react-devtools/vite";

export default defineConfig({
  plugins: [react(), reactDevTools()],
});
