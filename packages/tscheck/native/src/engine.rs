use crate::report::{
    AnyTypeUsage, AuditConfigInput, AuditReport, AuditSummary, CircularDependency, DeprecatedUsage,
    LineIndex, ParseError, ProgressEvent, UnusedItem, WorkspaceScanResult,
};
use crate::rules::any::check_explicit_any;
use crate::rules::circular::{build_resolver, detect_cycles, extract_import_edges, ImportEdge};
use crate::rules::deprecated::{
    build_file_deprecation_index, check_deprecations_in_file, DeprecationCache,
};
use crate::rules::unused::check_unused;
use crate::suppression::CommentSuppressionMap;
use crate::walk::{collect_project_files, discover_projects, normalize_path_str, DEFAULT_EXCLUDE};
use oxc_allocator::Allocator;
use oxc_parser::Parser;
use oxc_semantic::SemanticBuilder;
use oxc_span::SourceType;
use rayon::prelude::*;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Instant;

struct FileScanOutput {
    file_path: String,
    deprecated: Vec<DeprecatedUsage>,
    unused: Vec<UnusedItem>,
    any_usages: Vec<AnyTypeUsage>,
    parse_errors: Vec<ParseError>,
    suppressed_count: u32,
    edges: Vec<ImportEdge>,
    suppression_map: CommentSuppressionMap,
}

pub fn execute_audit<F>(config: &AuditConfigInput, emit: F) -> AuditReport
where
    F: Fn(ProgressEvent) + Send + Sync,
{
    let start = Instant::now();
    let projects = discover_projects(config);

    let rules = config.rules.as_ref();
    let check_deprecated = rules.and_then(|r| r.deprecated).unwrap_or(true);
    let check_unused_rule = rules.and_then(|r| r.unused).unwrap_or(true);
    let check_any = rules.and_then(|r| r.no_explicit_any).unwrap_or(true);
    let check_circular = rules.and_then(|r| r.circular).unwrap_or(true);

    let exclude_patterns: Vec<String> = config
        .exclude
        .clone()
        .unwrap_or_else(|| DEFAULT_EXCLUDE.iter().map(|s| s.to_string()).collect());

    let git_target_files: Option<HashSet<String>> = config.git_target_files.as_ref().map(|list| {
        list.iter()
            .map(|p| normalize_path_str(Path::new(p)))
            .collect()
    });

    let mut all_deprecated: Vec<DeprecatedUsage> = Vec::new();
    let mut all_unused: Vec<UnusedItem> = Vec::new();
    let mut all_any: Vec<AnyTypeUsage> = Vec::new();
    let mut all_circular: Vec<CircularDependency> = Vec::new();
    let mut all_parse_errors: Vec<ParseError> = Vec::new();
    let mut workspace_results: Vec<WorkspaceScanResult> = Vec::new();
    let mut total_files_scanned: u32 = 0;
    let mut total_suppressed_count: u32 = 0;
    let mut clean_files_count: u32 = 0;

    let total_workspaces = projects.len() as u32;
    emit(ProgressEvent::Start {
        total_workspaces,
        completed_workspaces: 0,
    });

    // Shared lazy cache for .d.ts files across workspaces
    let dep_cache = DeprecationCache::new();

    for (ws_idx, proj) in projects.iter().enumerate() {
        emit(ProgressEvent::WorkspaceStart {
            workspace: WorkspaceScanResult {
                name: proj.name.clone(),
                tsconfig: proj.tsconfig.clone(),
                ..Default::default()
            },
            total_workspaces,
            completed_workspaces: ws_idx as u32,
        });

        emit(ProgressEvent::Log {
            message: format!("Scanning {} with oxc Rust engine...", proj.name),
            level: Some("info".to_string()),
        });

        let (files, tsconfig_info) =
            collect_project_files(proj, &exclude_patterns, git_target_files.as_ref());
        let total_files = files.len() as u32;
        let tsconfig_path = if proj.tsconfig.is_empty() {
            None
        } else {
            Some(Path::new(proj.tsconfig.as_str()))
        };
        let resolver = build_resolver(tsconfig_path);

        // Pass 1 (parallel): Read files and index local declarations for deprecation resolution
        let file_sources: Vec<(String, PathBuf, String)> = files
            .par_iter()
            .filter_map(|p| {
                let src = fs::read_to_string(p).ok()?;
                let norm = normalize_path_str(p);
                Some((norm, p.clone(), src))
            })
            .collect();

        let local_dep_indices: HashMap<String, _> = if check_deprecated {
            file_sources
                .par_iter()
                .map(|(norm, p, src)| {
                    let alloc = Allocator::default();
                    let st = SourceType::from_path(p).unwrap_or_else(|_| SourceType::ts());
                    let parsed = Parser::new(&alloc, src, st).parse();
                    let idx = build_file_deprecation_index(norm, src, &parsed.program);
                    (norm.clone(), idx)
                })
                .collect()
        } else {
            HashMap::new()
        };

        if check_deprecated {
            for (k, v) in &local_dep_indices {
                dep_cache.insert(k.clone(), v.clone());
            }
        }

        // Pass 2 (parallel): Full AST & semantic rule checks with throttled progress updates
        let progress_counter = AtomicU32::new(0);
        let proj_root = PathBuf::from(&proj.root_dir);
        let jsx_mode = tsconfig_info.jsx.as_deref();

        let outputs: Vec<FileScanOutput> = file_sources
            .par_iter()
            .map(|(norm, p, src)| {
                let done = progress_counter.fetch_add(1, Ordering::Relaxed) + 1;
                if done == 1 || done == total_files || done % 8 == 0 {
                    let rel = p
                        .strip_prefix(&proj_root)
                        .unwrap_or(p)
                        .to_string_lossy()
                        .to_string();
                    emit(ProgressEvent::FileProgress {
                        workspace_name: proj.name.clone(),
                        current_file: rel,
                        file_index: done,
                        total_files,
                        phase: "Rust AST Analysis".to_string(),
                    });
                }

                let line_index = LineIndex::new(src);
                let alloc = Allocator::default();
                let st = SourceType::from_path(p).unwrap_or_else(|_| SourceType::ts());
                let parsed = Parser::new(&alloc, src, st).parse();
                let suppression =
                    CommentSuppressionMap::from_program(&parsed.program, src, &line_index);

                let mut parse_errors: Vec<ParseError> = Vec::new();
                for err in &parsed.diagnostics {
                    let offset = err.labels.first().map(|l| l.offset() as usize).unwrap_or(0);
                    let (line, column) = line_index.line_col(src, offset);
                    parse_errors.push(ParseError {
                        file: norm.clone(),
                        line,
                        column,
                        message: err.message.to_string(),
                        package: proj.name.clone(),
                    });
                }
                if parsed.fatal_error && parse_errors.is_empty() {
                    parse_errors.push(ParseError {
                        file: norm.clone(),
                        line: 1,
                        column: 1,
                        message: "Fatal syntax error prevented parsing this file".to_string(),
                        package: proj.name.clone(),
                    });
                }

                let edges = if check_circular {
                    extract_import_edges(p, src, &line_index, &resolver, &parsed.program)
                } else {
                    Vec::new()
                };

                let mut sup_count = 0u32;

                let (any_usages, any_sup) = if check_any {
                    check_explicit_any(&parsed.program, src, norm, &proj.name, &line_index, &suppression)
                } else {
                    (Vec::new(), 0)
                };
                sup_count += any_sup;

                let (unused, unused_sup) = if check_unused_rule {
                    let semantic_ret = SemanticBuilder::new()
                        .with_build_nodes(true)
                        .build(&parsed.program);
                    check_unused(
                        &parsed.program,
                        &semantic_ret.semantic,
                        src,
                        norm,
                        &proj.name,
                        &line_index,
                        &suppression,
                        jsx_mode,
                    )
                } else {
                    (Vec::new(), 0)
                };
                sup_count += unused_sup;

                let (deprecated, dep_sup) = if check_deprecated {
                    if let Some(local_idx) = local_dep_indices.get(norm) {
                        check_deprecations_in_file(
                            &parsed.program,
                            src,
                            norm,
                            &proj.name,
                            &line_index,
                            &suppression,
                            local_idx,
                            &dep_cache,
                            &resolver,
                        )
                    } else {
                        (Vec::new(), 0)
                    }
                } else {
                    (Vec::new(), 0)
                };
                sup_count += dep_sup;

                FileScanOutput {
                    file_path: norm.clone(),
                    deprecated,
                    unused,
                    any_usages,
                    parse_errors,
                    suppressed_count: sup_count,
                    edges,
                    suppression_map: suppression,
                }
            })
            .collect();

        // Circular dependency pass (single-threaded DFS over project graph)
        let mut proj_circular = 0u32;
        if check_circular {
            let mut graph: HashMap<String, Vec<ImportEdge>> = HashMap::with_capacity(outputs.len());
            let mut sup_maps: HashMap<String, CommentSuppressionMap> =
                HashMap::with_capacity(outputs.len());
            for o in &outputs {
                graph.insert(o.file_path.clone(), o.edges.clone());
                sup_maps.insert(o.file_path.clone(), o.suppression_map.clone());
            }
            let circ_res = detect_cycles(&graph, &proj.name, &sup_maps);
            proj_circular = circ_res.circular_dependencies.len() as u32;
            total_suppressed_count += circ_res.suppressed_count;
            all_circular.extend(circ_res.circular_dependencies);
        }

        let mut proj_files = 0u32;
        let mut proj_dep = 0u32;
        let mut proj_unused = 0u32;
        let mut proj_any = 0u32;
        let mut proj_parse_errors = 0u32;

        // Sort deterministically by file path
        let mut sorted_outputs = outputs;
        sorted_outputs.sort_by(|a, b| a.file_path.cmp(&b.file_path));

        for o in sorted_outputs {
            proj_files += 1;
            total_files_scanned += 1;
            total_suppressed_count += o.suppressed_count;
            let has_violation = !o.deprecated.is_empty()
                || !o.unused.is_empty()
                || !o.any_usages.is_empty()
                || !o.parse_errors.is_empty();
            if !has_violation {
                clean_files_count += 1;
            }
            proj_dep += o.deprecated.len() as u32;
            proj_unused += o.unused.len() as u32;
            proj_any += o.any_usages.len() as u32;
            proj_parse_errors += o.parse_errors.len() as u32;

            all_deprecated.extend(o.deprecated);
            all_unused.extend(o.unused);
            all_any.extend(o.any_usages);
            all_parse_errors.extend(o.parse_errors);
        }

        let ws_result = WorkspaceScanResult {
            name: proj.name.clone(),
            tsconfig: proj.tsconfig.clone(),
            files_scanned: proj_files,
            deprecated_count: proj_dep,
            unused_count: proj_unused,
            any_count: proj_any,
            circular_count: proj_circular,
            parse_errors_count: proj_parse_errors,
        };
        workspace_results.push(ws_result.clone());

        emit(ProgressEvent::WorkspaceDone {
            workspace: ws_result,
            total_workspaces,
            completed_workspaces: (ws_idx + 1) as u32,
        });
    }

    let duration_ms = start.elapsed().as_millis() as u64;
    let report = AuditReport {
        version: config.version.clone(),
        timestamp: config.timestamp.clone().unwrap_or_default(),
        duration_ms,
        summary: AuditSummary {
            total_deprecated_usages: all_deprecated.len() as u32,
            total_unused_items: all_unused.len() as u32,
            total_any_usages: all_any.len() as u32,
            total_circular_dependencies: all_circular.len() as u32,
            total_parse_errors: all_parse_errors.len() as u32,
            suppressed_count: total_suppressed_count,
            fixed_count: 0,
            files_scanned: total_files_scanned,
            clean_files_count,
            workspaces_scanned: workspace_results.len() as u32,
        },
        deprecated_usages: all_deprecated,
        unused_items: all_unused,
        any_usages: all_any,
        circular_dependencies: all_circular,
        parse_errors: all_parse_errors,
        workspaces: workspace_results,
    };

    emit(ProgressEvent::Complete {
        report: report.clone(),
    });

    report
}
