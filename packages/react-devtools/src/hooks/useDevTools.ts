import type { DevToolsApi, UseDevToolsOptions } from "../types";
import { useDevToolsEngine } from "./useDevToolsEngine";

export function useDevTools(options: UseDevToolsOptions = {}): DevToolsApi {
  const engine = useDevToolsEngine(options);
  return engine.api;
}
