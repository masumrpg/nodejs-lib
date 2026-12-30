import type { A11yIssue, A11yRect, A11yRuleId } from "../types";
import { isDevToolsInternalDomNode } from "../utils/self-filter";

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColor(raw: string): Rgba | null {
  const str = raw.trim().toLowerCase();
  if (!str || str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  const rgbMatch = str.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/,
  );
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
      a: rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1,
    };
  }
  const hexMatch = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (hexMatch) {
    const h = hexMatch[1] ?? "";
    if (h.length === 3) {
      return {
        r: parseInt(`${h[0]}${h[0]}`, 16),
        g: parseInt(`${h[1]}${h[1]}`, 16),
        b: parseInt(`${h[2]}${h[2]}`, 16),
        a: 1,
      };
    }
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: 1,
    };
  }
  return null;
}

function relativeLuminance(rgb: Rgba): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * toLinear(rgb.r) +
    0.7152 * toLinear(rgb.g) +
    0.0722 * toLinear(rgb.b)
  );
}

export function computeContrastRatio(fg: string, bg: string): number | null {
  const fgColor = parseColor(fg);
  const bgColor = parseColor(bg);
  if (!fgColor || !bgColor) return null;
  const effBg: Rgba =
    bgColor.a < 1
      ? {
          r: Math.round(bgColor.r * bgColor.a + 255 * (1 - bgColor.a)),
          g: Math.round(bgColor.g * bgColor.a + 255 * (1 - bgColor.a)),
          b: Math.round(bgColor.b * bgColor.a + 255 * (1 - bgColor.a)),
          a: 1,
        }
      : bgColor;
  const effFg: Rgba =
    fgColor.a < 1
      ? {
          r: Math.round(fgColor.r * fgColor.a + effBg.r * (1 - fgColor.a)),
          g: Math.round(fgColor.g * fgColor.a + effBg.g * (1 - fgColor.a)),
          b: Math.round(fgColor.b * fgColor.a + effBg.b * (1 - fgColor.a)),
          a: 1,
        }
      : fgColor;
  const l1 = relativeLuminance(effFg);
  const l2 = relativeLuminance(effBg);
  const brighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((brighter + 0.05) / (darker + 0.05)).toFixed(2));
}

function getEffectiveBg(el: Element): string {
  let cursor: Element | null = el;
  while (cursor && typeof window !== "undefined") {
    const bg = window.getComputedStyle(cursor).backgroundColor;
    const parsed = parseColor(bg);
    if (parsed && parsed.a > 0.05) return bg;
    cursor = cursor.parentElement;
  }
  return "rgb(255, 255, 255)";
}

function buildSelector(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el.id) return `${tag}#${el.id}`;
  const cls =
    typeof el.className === "string"
      ? el.className
          .trim()
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .join(".")
      : "";
  return cls ? `${tag}.${cls}` : tag;
}

function getSnippet(el: Element): string {
  const html = el.outerHTML ?? "";
  return html.length > 90 ? `${html.slice(0, 87)}...` : html;
}

function hasAccessibleName(el: Element, doc: Document): boolean {
  const ariaLabel = el.getAttribute("aria-label")?.trim();
  if (ariaLabel) return true;
  const labelledBy = el.getAttribute("aria-labelledby")?.trim();
  if (labelledBy) {
    const ids = labelledBy.split(/\s+/);
    if (ids.some((id) => Boolean(doc.getElementById(id)?.textContent?.trim()))) {
      return true;
    }
  }
  const title = el.getAttribute("title")?.trim();
  if (title) return true;
  const text = el.textContent?.trim();
  if (text) return true;
  const imgAlt = el.querySelector("img[alt]")?.getAttribute("alt")?.trim();
  if (imgAlt) return true;
  return false;
}

function isSkippedElement(el: Element): boolean {
  if (isDevToolsInternalDomNode(el)) return true;
  if (el.closest("[aria-hidden='true']")) return true;
  return false;
}

function getRect(el: Element): A11yRect | undefined {
  if (typeof el.getBoundingClientRect !== "function") return undefined;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return undefined;
  return {
    top: Math.round(rect.top),
    left: Math.round(rect.left),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
}

let nextIssueId = 1;

export function runA11yAudit(doc?: Document): A11yIssue[] {
  const targetDoc =
    doc ?? (typeof document !== "undefined" ? document : undefined);
  if (!targetDoc?.body) return [];

  const issues: A11yIssue[] = [];
  const push = (
    rule: A11yRuleId,
    severity: "warning" | "danger",
    el: Element,
    message: string,
    extra?: { contrastRatio?: number; requiredRatio?: number },
  ) => {
    issues.push({
      id: nextIssueId++,
      rule,
      severity,
      selector: buildSelector(el),
      snippet: getSnippet(el),
      message,
      contrastRatio: extra?.contrastRatio,
      requiredRatio: extra?.requiredRatio,
      rect: getRect(el),
    });
  };

  // 1. Buttons without accessible name
  targetDoc
    .querySelectorAll("button, [role='button']")
    .forEach((el) => {
      if (isSkippedElement(el)) return;
      if (!hasAccessibleName(el, targetDoc)) {
        push(
          "button-name",
          "danger",
          el,
          "Button is missing an accessible name (text, aria-label, or title).",
        );
      }
    });

  // 2. Links without accessible name
  targetDoc.querySelectorAll("a[href]").forEach((el) => {
    if (isSkippedElement(el)) return;
    if (!hasAccessibleName(el, targetDoc)) {
      push(
        "link-name",
        "danger",
        el,
        "Link is missing an accessible name (text or aria-label).",
      );
    }
  });

  // 3. Images without alt attribute
  targetDoc.querySelectorAll("img").forEach((el) => {
    if (isSkippedElement(el)) return;
    if (!el.hasAttribute("alt")) {
      push(
        "img-alt",
        "danger",
        el,
        "Image is missing an alt attribute (use alt=\"\" if decorative).",
      );
    }
  });

  // 4. Form inputs without label
  targetDoc.querySelectorAll("input, select, textarea").forEach((el) => {
    if (isSkippedElement(el)) return;
    const type = el.getAttribute("type")?.toLowerCase();
    if (
      type === "hidden" ||
      type === "submit" ||
      type === "button" ||
      type === "reset"
    ) {
      return;
    }
    const id = el.getAttribute("id");
    const hasForLabel = id
      ? Boolean(targetDoc.querySelector(`label[for="${id}"]`))
      : false;
    const hasWrapLabel = Boolean(el.closest("label"));
    const hasAria =
      Boolean(el.getAttribute("aria-label")?.trim()) ||
      Boolean(el.getAttribute("aria-labelledby")?.trim());
    if (!hasForLabel && !hasWrapLabel && !hasAria) {
      push(
        "input-label",
        "warning",
        el,
        "Form control is missing a <label> or aria-label.",
      );
    }
  });

  // 5. Duplicate IDs
  const seenIds = new Map<string, Element>();
  targetDoc.querySelectorAll("[id]").forEach((el) => {
    if (isSkippedElement(el)) return;
    const id = el.id.trim();
    if (!id) return;
    if (seenIds.has(id)) {
      push("duplicate-id", "warning", el, `Duplicate DOM id "${id}" detected.`);
    } else {
      seenIds.set(id, el);
    }
  });

  // 6. WCAG AA contrast check on visible leaf text elements (browser computed styles only)
  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    const candidates = targetDoc.querySelectorAll(
      "p, span, a, button, label, h1, h2, h3, h4, h5, h6, li, small",
    );
    let checked = 0;
    for (const el of Array.from(candidates)) {
      if (checked >= 250) break;
      if (isSkippedElement(el)) continue;
      if (el.children.length > 0) continue;
      const text = el.textContent?.trim();
      if (!text) continue;
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number(style.opacity) === 0
      ) {
        continue;
      }
      checked += 1;
      const ratio = computeContrastRatio(style.color, getEffectiveBg(el));
      if (ratio === null) continue;
      const fontSize = parseFloat(style.fontSize) || 14;
      const fontWeight = parseInt(style.fontWeight, 10) || 400;
      const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
      const requiredRatio = isLarge ? 3.0 : 4.5;
      if (ratio < requiredRatio) {
        push(
          "contrast",
          "warning",
          el,
          `Low text contrast ${ratio}:1 (WCAG AA requires ${requiredRatio}:1).`,
          { contrastRatio: ratio, requiredRatio },
        );
      }
    }
  }

  return issues.slice(0, 120);
}
