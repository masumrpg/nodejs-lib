use crate::report::{CircularDependency, CircularResult, LineIndex};
use crate::suppression::CommentSuppressionMap;
use crate::walk::normalize_path_str;
use oxc_allocator::Allocator;
use oxc_ast::ast::Statement;
use oxc_parser::Parser;
use oxc_resolver::{ResolveOptions, Resolver, TsconfigDiscovery, TsconfigOptions, TsconfigReferences};
use oxc_span::SourceType;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

const TS_EXTENSIONS: &[&str] = &[
    ".ts",
    ".tsx",
    ".d.ts",
    ".js",
    ".jsx",
    ".mts",
    ".cts",
    "/index.ts",
    "/index.tsx",
    "/index.js",
];

#[derive(Debug, Clone)]
pub struct ImportEdge {
    pub target: String,
    pub line: u32,
    pub column: u32,
    pub snippet: String,
}

pub fn build_resolver(tsconfig_path: Option<&Path>) -> Resolver {
    let tsconfig = tsconfig_path
        .filter(|p| p.is_file())
        .map(|p| TsconfigDiscovery::Manual(TsconfigOptions {
            config_file: p.to_path_buf(),
            references: TsconfigReferences::Disabled,
        }));

    let options = ResolveOptions {
        tsconfig,
        prefer_relative: true,
        // Preserve logical path prefixes so macOS /var -> /private/var and symlinked
        // project roots match graph, suppression, and deprecation cache keys.
        symlinks: false,
        extensions: vec![
            ".ts".into(),
            ".tsx".into(),
            ".mts".into(),
            ".cts".into(),
            ".d.ts".into(),
            ".js".into(),
            ".jsx".into(),
            ".mjs".into(),
            ".cjs".into(),
            ".json".into(),
        ],
        extension_alias: vec![
            (".js".into(), vec![".ts".into(), ".tsx".into(), ".js".into()]),
            (".jsx".into(), vec![".tsx".into(), ".jsx".into()]),
            (".mjs".into(), vec![".mts".into(), ".mjs".into()]),
            (".cjs".into(), vec![".cts".into(), ".cjs".into()]),
        ],
        ..Default::default()
    };

    Resolver::new(options)
}

fn strip_js_extension(base: &str) -> &str {
    base.strip_suffix(".mjs")
        .or_else(|| base.strip_suffix(".cjs"))
        .or_else(|| base.strip_suffix(".js"))
        .unwrap_or(base)
}

pub fn resolve_relative_import(
    resolver: &Resolver,
    source_file: &Path,
    specifier: &str,
) -> Option<String> {
    if !specifier.starts_with("./") && !specifier.starts_with("../") {
        return None;
    }
    let dir = source_file.parent()?;
    if let Ok(res) = resolver.resolve(dir, specifier) {
        let p = res.into_path_buf();
        if p.is_file() {
            return Some(normalize_path_str(&p));
        }
    }

    // Fallback extension probing matching legacy TS circular resolver
    let target_base = PathBuf::from(normalize_path_str(&dir.join(specifier)));
    let target_str = target_base.to_string_lossy().to_string();
    let stripped_str = strip_js_extension(&target_str).to_string();

    if target_base.is_file() {
        return Some(target_str);
    }
    for ext in TS_EXTENSIONS {
        let c1 = format!("{stripped_str}{ext}");
        let p1 = Path::new(&c1);
        if p1.is_file() {
            return Some(normalize_path_str(p1));
        }
        let c2 = format!("{target_str}{ext}");
        let p2 = Path::new(&c2);
        if p2.is_file() {
            return Some(normalize_path_str(p2));
        }
    }

    None
}

pub fn extract_import_edges(
    source_file: &Path,
    source_text: &str,
    line_index: &LineIndex,
    resolver: &Resolver,
    program: &oxc_ast::ast::Program<'_>,
) -> Vec<ImportEdge> {
    let mut edges = Vec::new();
    for stmt in &program.body {
        let (spec_opt, spec_span, stmt_span) = match stmt {
            Statement::ImportDeclaration(decl) => {
                (decl.source.value.as_str(), decl.source.span, decl.span)
            }
            Statement::ExportAllDeclaration(decl) => {
                (decl.source.value.as_str(), decl.source.span, decl.span)
            }
            Statement::ExportFromDeclaration(decl) => {
                (decl.source.value.as_str(), decl.source.span, decl.span)
            }
            _ => continue,
        };
        let Some(spec) = spec_opt else { continue };

        if let Some(target) = resolve_relative_import(resolver, source_file, spec) {
            let (line, column) = line_index.line_col(source_text, spec_span.start as usize);
            let start = stmt_span.start as usize;
            let end = (stmt_span.end as usize).min(source_text.len());
            let snippet = source_text.get(start..end).unwrap_or("").trim().to_string();
            edges.push(ImportEdge {
                target,
                line,
                column,
                snippet,
            });
        }
    }
    edges
}

pub fn detect_cycles(
    graph: &HashMap<String, Vec<ImportEdge>>,
    workspace_name: &str,
    suppressions: &HashMap<String, CommentSuppressionMap>,
) -> CircularResult {
    let mut visited: HashSet<String> = HashSet::new();
    let mut in_stack: HashSet<String> = HashSet::new();
    let mut stack: Vec<String> = Vec::new();
    let mut reported_cycles: HashSet<String> = HashSet::new();
    let mut circular_dependencies: Vec<CircularDependency> = Vec::new();
    let mut suppressed_count: u32 = 0;

    fn dfs(
        current: &str,
        graph: &HashMap<String, Vec<ImportEdge>>,
        workspace_name: &str,
        suppressions: &HashMap<String, CommentSuppressionMap>,
        visited: &mut HashSet<String>,
        in_stack: &mut HashSet<String>,
        stack: &mut Vec<String>,
        reported: &mut HashSet<String>,
        out: &mut Vec<CircularDependency>,
        sup_count: &mut u32,
    ) {
        visited.insert(current.to_string());
        in_stack.insert(current.to_string());
        stack.push(current.to_string());

        if let Some(edges) = graph.get(current) {
            for edge in edges {
                if !visited.contains(&edge.target) {
                    dfs(
                        &edge.target,
                        graph,
                        workspace_name,
                        suppressions,
                        visited,
                        in_stack,
                        stack,
                        reported,
                        out,
                        sup_count,
                    );
                } else if in_stack.contains(&edge.target) {
                    if let Some(cycle_start) = stack.iter().position(|f| f == &edge.target) {
                        let raw_cycle: Vec<String> = stack[cycle_start..].to_vec();
                        let mut full_cycle = raw_cycle.clone();
                        full_cycle.push(edge.target.clone());

                        // Canonical rotation starting from lexicographically smallest path
                        if let Some((min_idx, _)) = raw_cycle
                            .iter()
                            .enumerate()
                            .min_by(|a, b| a.1.cmp(b.1))
                        {
                            let mut rotated = Vec::with_capacity(raw_cycle.len());
                            rotated.extend_from_slice(&raw_cycle[min_idx..]);
                            rotated.extend_from_slice(&raw_cycle[..min_idx]);
                            let signature = rotated.join(" -> ");

                            if reported.insert(signature) {
                                let is_suppressed = raw_cycle.iter().enumerate().any(|(idx, f)| {
                                    let next = &raw_cycle[(idx + 1) % raw_cycle.len()];
                                    suppressions.get(f).map_or(false, |s| {
                                        if s.is_suppressed(1, "circular") {
                                            return true;
                                        }
                                        graph.get(f).map_or(false, |f_edges| {
                                            f_edges.iter().any(|e| {
                                                &e.target == next
                                                    && s.is_suppressed(e.line, "circular")
                                            })
                                        })
                                    })
                                });
                                if is_suppressed {
                                    *sup_count += 1;
                                } else {
                                    out.push(CircularDependency {
                                        package: workspace_name.to_string(),
                                        file: current.to_string(),
                                        line: edge.line,
                                        column: edge.column,
                                        cycle: full_cycle,
                                        code_snippet: edge.snippet.clone(),
                                        suggested_fix: Some(
                                            "Refactor shared types/modules into a separate leaf file or use 'import type'"
                                                .to_string(),
                                        ),
                                    });
                                }
                            }
                        }
                    }
                }
            }
        }

        stack.pop();
        in_stack.remove(current);
    }

    let mut ordered_keys: Vec<String> = graph.keys().cloned().collect();
    ordered_keys.sort();

    for file in ordered_keys {
        if !visited.contains(&file) {
            dfs(
                &file,
                graph,
                workspace_name,
                suppressions,
                &mut visited,
                &mut in_stack,
                &mut stack,
                &mut reported_cycles,
                &mut circular_dependencies,
                &mut suppressed_count,
            );
        }
    }

    CircularResult {
        circular_dependencies,
        suppressed_count,
    }
}

pub fn check_circular_files(
    files: &[String],
    workspace_name: &str,
    tsconfig_path: Option<&Path>,
    custom_suppressions: Option<&HashMap<String, String>>,
) -> CircularResult {
    let resolver = build_resolver(tsconfig_path);
    let mut graph: HashMap<String, Vec<ImportEdge>> = HashMap::new();
    let mut suppressions: HashMap<String, CommentSuppressionMap> = HashMap::new();

    for file in files {
        let path = PathBuf::from(file);
        if path.to_string_lossy().ends_with(".d.ts") || path.to_string_lossy().contains("node_modules") {
            continue;
        }
        let Ok(source) = fs::read_to_string(&path) else {
            continue;
        };
        let norm = normalize_path_str(&path);
        let line_index = LineIndex::new(&source);
        let alloc = Allocator::default();
        let source_type = SourceType::from_path(&path).unwrap_or_else(|_| SourceType::ts());
        let parsed = Parser::new(&alloc, &source, source_type).parse();

        let sup_map = if let Some(custom_text) = custom_suppressions
            .and_then(|m| m.get(file).or_else(|| m.get(&norm)))
        {
            let sup_alloc = Allocator::default();
            let sup_parsed = Parser::new(&sup_alloc, custom_text, source_type).parse();
            let sup_index = LineIndex::new(custom_text);
            CommentSuppressionMap::from_program(&sup_parsed.program, custom_text, &sup_index)
        } else {
            CommentSuppressionMap::from_program(&parsed.program, &source, &line_index)
        };
        suppressions.insert(norm.clone(), sup_map);

        let edges = extract_import_edges(&path, &source, &line_index, &resolver, &parsed.program);
        graph.insert(norm, edges);
    }

    detect_cycles(&graph, workspace_name, &suppressions)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    #[test]
    fn detects_suppression_on_any_cycle_edge_regardless_of_dfs_order() {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let tmp_dir = std::env::temp_dir().join(format!("tscheck-circ-unit-{nanos}"));
        fs::create_dir_all(&tmp_dir).unwrap();

        let file_a = tmp_dir.join("A.ts");
        let file_b = tmp_dir.join("B.ts");
        let file_c = tmp_dir.join("C.ts");

        // Suppression sits on line 2 of A.ts (edge A -> B), while DFS starts at A.ts
        // and discovers the back-edge B.ts:1 -> A.ts.
        fs::write(
            &file_a,
            "// tscheck-ignore-next-line circular\nexport * from \"./B.js\";\nimport \"./C.js\";\n",
        )
        .unwrap();
        fs::write(&file_b, "import { a } from \"./A.js\";\nexport const b = 2;\n").unwrap();
        fs::write(&file_c, "import { a } from \"./A.js\";\nexport const c = 3;\n").unwrap();

        let files = vec![
            file_a.to_string_lossy().to_string(),
            file_b.to_string_lossy().to_string(),
            file_c.to_string_lossy().to_string(),
        ];

        let result = check_circular_files(&files, "test-pkg", None, None);
        let _ = fs::remove_dir_all(&tmp_dir);

        // A <-> B is suppressed; A <-> C must still be reported.
        assert_eq!(result.suppressed_count, 1);
        assert_eq!(result.circular_dependencies.len(), 1);
        assert!(result.circular_dependencies[0]
            .cycle
            .iter()
            .any(|p| p.ends_with("C.ts")));
    }

    #[cfg(unix)]
    #[test]
    fn detects_cycles_inside_symlinked_directory() {
        use std::os::unix::fs::symlink;

        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let real_dir = std::env::temp_dir().join(format!("tscheck-circ-real-{nanos}"));
        let link_dir = std::env::temp_dir().join(format!("tscheck-circ-link-{nanos}"));
        fs::create_dir_all(&real_dir).unwrap();
        symlink(&real_dir, &link_dir).unwrap();

        let file_a = link_dir.join("A.ts");
        let file_b = link_dir.join("B.ts");
        fs::write(&file_a, "export * from \"./B.js\";\nexport const a = 1;\n").unwrap();
        fs::write(&file_b, "import { a } from \"./A.js\";\nexport const b = 2;\n").unwrap();

        let files = vec![
            file_a.to_string_lossy().to_string(),
            file_b.to_string_lossy().to_string(),
        ];
        let result = check_circular_files(&files, "test-pkg", None, None);

        let _ = fs::remove_file(&link_dir);
        let _ = fs::remove_dir_all(&real_dir);

        assert_eq!(result.circular_dependencies.len(), 1);
    }
}
