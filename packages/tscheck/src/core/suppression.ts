export type RuleCategory =
  | "deprecated"
  | "unused"
  | "noExplicitAny"
  | "circular";

export interface SourceTextLike {
  getFullText(): string;
}

interface LineSuppression {
  rules: Set<string>;
}

interface RangeSuppression {
  startLine: number;
  endLine: number;
  rules: Set<string>;
}

interface ExtractedComment {
  line: number;
  kind: "line" | "block";
  body: string;
}

function extractComments(text: string): ExtractedComment[] {
  const comments: ExtractedComment[] = [];
  const len = text.length;
  let i = 0;
  let line = 1;
  let state: "code" | "single" | "double" | "template" | "line-comment" | "block-comment" = "code";
  const templateBraceDepthStack: number[] = [];

  let commentStartLine = 1;
  let commentBodyStart = 0;

  while (i < len) {
    const ch = text[i];
    const next = i + 1 < len ? text[i + 1] : "";

    if (state === "code") {
      if (ch === "\n") {
        line++;
        i++;
      } else if (ch === "/" && next === "/") {
        state = "line-comment";
        commentStartLine = line;
        commentBodyStart = i + 2;
        i += 2;
      } else if (ch === "/" && next === "*") {
        state = "block-comment";
        commentStartLine = line;
        commentBodyStart = i + 2;
        i += 2;
      } else if (ch === "'") {
        state = "single";
        i++;
      } else if (ch === '"') {
        state = "double";
        i++;
      } else if (ch === "`") {
        state = "template";
        i++;
      } else if (ch === "{" && templateBraceDepthStack.length > 0) {
        templateBraceDepthStack[templateBraceDepthStack.length - 1]++;
        i++;
      } else if (ch === "}" && templateBraceDepthStack.length > 0) {
        const top = templateBraceDepthStack[templateBraceDepthStack.length - 1];
        if (top === 0) {
          templateBraceDepthStack.pop();
          state = "template";
        } else {
          templateBraceDepthStack[templateBraceDepthStack.length - 1] = top - 1;
        }
        i++;
      } else {
        i++;
      }
    } else if (state === "single") {
      if (ch === "\\") {
        if (next === "\n") line++;
        i += 2;
      } else {
        if (ch === "\n") line++;
        else if (ch === "'") state = "code";
        i++;
      }
    } else if (state === "double") {
      if (ch === "\\") {
        if (next === "\n") line++;
        i += 2;
      } else {
        if (ch === "\n") line++;
        else if (ch === '"') state = "code";
        i++;
      }
    } else if (state === "template") {
      if (ch === "\\") {
        if (next === "\n") line++;
        i += 2;
      } else if (ch === "$" && next === "{") {
        templateBraceDepthStack.push(0);
        state = "code";
        i += 2;
      } else {
        if (ch === "\n") line++;
        else if (ch === "`") state = "code";
        i++;
      }
    } else if (state === "line-comment") {
      if (ch === "\n") {
        comments.push({
          line: commentStartLine,
          kind: "line",
          body: text.slice(commentBodyStart, i),
        });
        line++;
        state = "code";
      }
      i++;
    } else {
      if (ch === "*" && next === "/") {
        comments.push({
          line: commentStartLine,
          kind: "block",
          body: text.slice(commentBodyStart, i),
        });
        state = "code";
        i += 2;
      } else {
        if (ch === "\n") line++;
        i++;
      }
    }
  }

  if (state === "line-comment") {
    comments.push({
      line: commentStartLine,
      kind: "line",
      body: text.slice(commentBodyStart, len),
    });
  }

  return comments;
}

export class CommentSuppressionMap {
  private lineDirectives = new Map<number, LineSuppression>();
  private rangeDirectives: RangeSuppression[] = [];
  private rawText: string;

  constructor(source: string | SourceTextLike) {
    this.rawText = typeof source === "string" ? source : source.getFullText();
    this.parseComments(this.rawText);
  }

  public getRawText(): string {
    return this.rawText;
  }

  private normalizeRule(raw: string): string {
    const lower = raw.trim().toLowerCase();
    if (lower === "any") return "noexplicitany";
    return lower;
  }

  private parseRules(capture: string | undefined): Set<string> {
    const rules = new Set<string>();
    if (capture) {
      capture
        .split(/[,\s]+/)
        .filter(Boolean)
        .forEach((r) => rules.add(this.normalizeRule(r)));
    }
    if (rules.size === 0) {
      rules.add("all");
    }
    return rules;
  }

  private parseComments(text: string): void {
    const comments = extractComments(text);
    let currentDisabledStart: { line: number; rules: Set<string> } | null = null;

    for (const comment of comments) {
      if (comment.kind === "line") {
        // // tscheck-ignore-next-line [rules...]
        // // tscheck-disable-next-line [rules...]
        const nextLineMatch = comment.body.match(
          /^\s*tscheck-(?:ignore|disable)-next-line(?:\s+([a-zA-Z0-9_,\s-]+))?/i
        );
        if (nextLineMatch) {
          this.lineDirectives.set(comment.line + 1, {
            rules: this.parseRules(nextLineMatch[1]),
          });
          continue;
        }

        // // tscheck-ignore [rules...] (current line)
        const currentLineMatch = comment.body.match(
          /^\s*tscheck-(?:ignore|disable)(?!-next-line)(?:\s+([a-zA-Z0-9_,\s-]+))?/i
        );
        if (currentLineMatch) {
          this.lineDirectives.set(comment.line, {
            rules: this.parseRules(currentLineMatch[1]),
          });
        }
      } else {
        // Block disable: /* tscheck-disable [rules...] */
        const blockDisableMatch = comment.body.match(
          /^\s*tscheck-disable(?:\s+([a-zA-Z0-9_,\s-]+))?\s*$/i
        );
        if (blockDisableMatch) {
          currentDisabledStart = {
            line: comment.line,
            rules: this.parseRules(blockDisableMatch[1]),
          };
        }

        // Block enable: /* tscheck-enable */
        const blockEnableMatch = comment.body.match(/^\s*tscheck-enable\s*$/i);
        if (blockEnableMatch && currentDisabledStart) {
          this.rangeDirectives.push({
            startLine: currentDisabledStart.line,
            endLine: comment.line,
            rules: currentDisabledStart.rules,
          });
          currentDisabledStart = null;
        }
      }
    }

    if (currentDisabledStart) {
      this.rangeDirectives.push({
        startLine: currentDisabledStart.line,
        endLine: Number.POSITIVE_INFINITY,
        rules: currentDisabledStart.rules,
      });
    }
  }

  /**
   * Checks whether a rule violation on a given line is suppressed by comments.
   */
  public isSuppressed(line: number, rule: RuleCategory): boolean {
    const normalizedRule = this.normalizeRule(rule);

    // 1. Check exact line directives (e.g. from ignore-next-line or same-line ignore)
    const lineDirective = this.lineDirectives.get(line);
    if (lineDirective) {
      if (lineDirective.rules.has("all") || lineDirective.rules.has(normalizedRule)) {
        return true;
      }
    }

    // 2. Check range directives
    for (const range of this.rangeDirectives) {
      if (line >= range.startLine && line <= range.endLine) {
        if (range.rules.has("all") || range.rules.has(normalizedRule)) {
          return true;
        }
      }
    }

    return false;
  }
}
