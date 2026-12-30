import { useEffect, useState } from "react";
import { DEVTOOLS_STYLES } from "./styles";

export interface ShadowMount {
  container: HTMLElement;
  host: HTMLElement;
}

export function useShadowMount(
  zIndex: number,
  styleNonce?: string,
): ShadowMount | null {
  const [mount, setMount] = useState<ShadowMount | null>(null);

  useEffect(() => {
    if (typeof document === "undefined" || !document.body) return;
    const host = document.createElement("div");
    host.setAttribute("data-masumdev-devtools", "");
    host.style.cssText = `position:fixed;inset:0;z-index:${zIndex};pointer-events:none;`;
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    if (styleNonce) style.setAttribute("nonce", styleNonce);
    style.textContent = DEVTOOLS_STYLES;
    shadow.appendChild(style);
    const container = document.createElement("div");
    shadow.appendChild(container);
    document.body.appendChild(host);
    setMount({ container, host });
    return () => {
      host.remove();
      setMount(null);
    };
  }, [zIndex, styleNonce]);

  return mount;
}
