use once_cell::sync::Lazy;
use regex::Regex;
use std::collections::{HashMap, HashSet};

static NEXT_LINE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)//\s*tscheck-(?:ignore|disable)-next-line(?:\s+([a-zA-Z0-9_,\s-]+))?").unwrap()
});

static CURRENT_LINE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)//\s*tscheck-(?:ignore|disable)(?:\s+([a-zA-Z0-9_,\s-]+))?").unwrap()
});

static NEXT_LINE_PREFIX_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)//\s*tscheck-(?:ignore|disable)-next-line\b").unwrap()
});

static BLOCK_DISABLE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)/\*\s*tscheck-disable(?:\s+([a-zA-Z0-9_,\s-]+))?\s*\*/").unwrap()
});

static BLOCK_ENABLE_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r"(?i)/\*\s*tscheck-enable\s*\*/").unwrap()
});

#[derive(Debug, Clone)]
struct RangeSuppression {
    start_line: u32,
    end_line: u32,
    rules: HashSet<String>,
}

#[derive(Debug, Clone, Default)]
pub struct CommentSuppressionMap {
    line_directives: HashMap<u32, HashSet<String>>,
    range_directives: Vec<RangeSuppression>,
}

fn normalize_rule(raw: &str) -> String {
    let lower = raw.trim().to_ascii_lowercase();
    if lower == "any" {
        "noexplicitany".to_string()
    } else {
        lower
    }
}

fn parse_rule_list(capture: Option<&str>) -> HashSet<String> {
    let mut rules = HashSet::new();
    if let Some(raw) = capture {
        for part in raw.split(|c: char| c == ',' || c.is_whitespace()) {
            if !part.is_empty() {
                rules.insert(normalize_rule(part));
            }
        }
    }
    if rules.is_empty() {
        rules.insert("all".to_string());
    }
    rules
}

impl CommentSuppressionMap {
    pub fn from_source(text: &str) -> Self {
        let mut line_directives: HashMap<u32, HashSet<String>> = HashMap::new();
        let mut range_directives: Vec<RangeSuppression> = Vec::new();
        let mut current_disabled: Option<(u32, HashSet<String>)> = None;

        for (i, line_content) in text.split('\n').enumerate() {
            let line_num = (i + 1) as u32;

            // // tscheck-ignore-next-line [rules...] or // tscheck-disable-next-line [rules...]
            if let Some(caps) = NEXT_LINE_RE.captures(line_content) {
                let rules = parse_rule_list(caps.get(1).map(|m| m.as_str()));
                line_directives.insert(line_num + 1, rules);
            } else if !NEXT_LINE_PREFIX_RE.is_match(line_content) {
                // // tscheck-ignore [rules...] or // tscheck-disable [rules...] (current line)
                if let Some(caps) = CURRENT_LINE_RE.captures(line_content) {
                    let rules = parse_rule_list(caps.get(1).map(|m| m.as_str()));
                    line_directives.insert(line_num, rules);
                }
            }

            // /* tscheck-disable [rules...] */
            if let Some(caps) = BLOCK_DISABLE_RE.captures(line_content) {
                let rules = parse_rule_list(caps.get(1).map(|m| m.as_str()));
                current_disabled = Some((line_num, rules));
            }

            // /* tscheck-enable */
            if BLOCK_ENABLE_RE.is_match(line_content) {
                if let Some((start_line, rules)) = current_disabled.take() {
                    range_directives.push(RangeSuppression {
                        start_line,
                        end_line: line_num,
                        rules,
                    });
                }
            }
        }

        if let Some((start_line, rules)) = current_disabled {
            range_directives.push(RangeSuppression {
                start_line,
                end_line: u32::MAX,
                rules,
            });
        }

        Self {
            line_directives,
            range_directives,
        }
    }

    pub fn is_suppressed(&self, line: u32, rule: &str) -> bool {
        let normalized = normalize_rule(rule);

        if let Some(rules) = self.line_directives.get(&line) {
            if rules.contains("all") || rules.contains(&normalized) {
                return true;
            }
        }

        for range in &self.range_directives {
            if line >= range.start_line && line <= range.end_line {
                if range.rules.contains("all") || range.rules.contains(&normalized) {
                    return true;
                }
            }
        }

        false
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suppresses_next_line_and_aliases_any() {
        let code = "\n// tscheck-ignore-next-line any\nconst x: any = 1;\nconst y: any = 2;\n";
        let map = CommentSuppressionMap::from_source(code);
        assert!(map.is_suppressed(3, "noExplicitAny"));
        assert!(!map.is_suppressed(4, "noExplicitAny"));
    }

    #[test]
    fn suppresses_multiple_rules_and_ranges() {
        let code = "\n// tscheck-disable-next-line any, deprecated, unused\nconst x: any = old();\n/* tscheck-disable any */\nconst a: any = 1;\n/* tscheck-enable */\nconst b: any = 2;\n";
        let map = CommentSuppressionMap::from_source(code);
        assert!(map.is_suppressed(3, "noExplicitAny"));
        assert!(map.is_suppressed(3, "deprecated"));
        assert!(map.is_suppressed(3, "unused"));
        assert!(!map.is_suppressed(3, "circular"));
        assert!(map.is_suppressed(5, "noExplicitAny"));
        assert!(!map.is_suppressed(7, "noExplicitAny"));
    }

    #[test]
    fn suppresses_unclosed_block_until_eof() {
        let code = "/* tscheck-disable */\nconst x: any = 1;\nconst y: any = 2;\n";
        let map = CommentSuppressionMap::from_source(code);
        assert!(map.is_suppressed(2, "noExplicitAny"));
        assert!(map.is_suppressed(3, "deprecated"));
    }

    #[test]
    fn suppresses_same_line_without_matching_next_line() {
        let code = "const x: any = 1; // tscheck-ignore any\nconst y: any = 2;\n";
        let map = CommentSuppressionMap::from_source(code);
        assert!(map.is_suppressed(1, "noExplicitAny"));
        assert!(!map.is_suppressed(2, "noExplicitAny"));
    }
}
