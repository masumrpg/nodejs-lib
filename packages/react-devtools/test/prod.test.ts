import { describe, expect, it } from "bun:test";
import { DevTools, useDevTools } from "../src/prod";

describe("production stub", () => {
  it("renders nothing and exposes an inert API", async () => {
    expect(DevTools({})).toBeNull();
    const api = useDevTools();
    expect(api.vitals.fps).toBe(0);
    expect(api.vitals.fpsHistory).toEqual([]);
    expect(api.components).toEqual([]);
    expect(api.logs).toEqual([]);
    expect(api.health).toEqual({
      score: 100,
      status: "optimal",
      recommendations: [],
    });
    expect(api.settings.collectors).toEqual({
      vitals: false,
      components: false,
      console: false,
      network: false,
      resources: false,
      timeline: false,
      a11y: false,
      routes: false,
    });
    expect(api.network).toEqual([]);
    expect(api.resources).toEqual([]);
    expect(api.timeline).toEqual([]);
    expect(api.alerts).toEqual([]);
    expect(api.a11yIssues).toEqual([]);
    expect(await api.controls.copyReport()).toBe(false);
    expect(await api.controls.copyAiReport()).toBe(false);
    expect(api.controls.exportDiagnostics()).toBe("{}");
    expect(api.controls.importDiagnostics("{}").ok).toBe(false);
    expect(() => {
      api.controls.open();
      api.controls.close();
      api.controls.toggleOpen();
      api.controls.setTab("console");
      api.controls.setPaused(true);
      api.controls.togglePaused();
      api.controls.reset();
      api.controls.setOutlines(true);
      api.controls.toggleOutlines();
      api.controls.updateSettings({ open: true });
    }).not.toThrow();
  });
});
