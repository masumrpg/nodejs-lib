use crate::report::{AuditConfigInput, ProjectInfo};
use globset::{Glob, GlobSet, GlobSetBuilder};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Component, Path, PathBuf};

pub const DEFAULT_EXCLUDE: &[&str] = &["node_modules", "dist", "build", ".expo", ".turbo", ".temp"];

#[derive(Debug, Clone, Default)]
pub struct TsconfigInfo {
    pub files: Option<Vec<String>>,
    pub include: Option<Vec<String>>,
    pub exclude: Option<Vec<String>>,
    pub jsx: Option<String>,
    pub allow_js: bool,
    pub valid: bool,
}

pub fn is_source_file_name(name: &str) -> bool {
    if name.ends_with(".d.ts") || name.ends_with(".d.mts") || name.ends_with(".d.cts") {
        return false;
    }
    name.ends_with(".ts")
        || name.ends_with(".tsx")
        || name.ends_with(".js")
        || name.ends_with(".jsx")
        || name.ends_with(".mts")
        || name.ends_with(".cts")
        || name.ends_with(".mjs")
        || name.ends_with(".cjs")
}

pub fn normalize_path_str(path: &Path) -> String {
    let raw = path.to_string_lossy().to_string();
    // Normalize clean path without `..` / `.`
    let mut out = PathBuf::new();
    for comp in Path::new(&raw).components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                out.pop();
            }
            other => out.push(other.as_os_str()),
        }
    }
    out.to_string_lossy().to_string()
}

pub fn is_excluded_path(path: &Path, exclude_patterns: &[String]) -> bool {
    let norm = path.to_string_lossy().replace('\\', "/");
    for pattern in exclude_patterns {
        let p = pattern.trim_matches('/');
        if p.is_empty() {
            continue;
        }
        let needle = format!("/{p}/");
        if norm.contains(&needle) || norm.ends_with(&format!("/{p}")) {
            return true;
        }
    }
    false
}

/// Strips JSONC line comments, block comments, and trailing commas before `}` or `]`.
pub fn strip_jsonc(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let mut in_string = false;

    while i < bytes.len() {
        let ch = bytes[i];
        if in_string {
            out.push(ch as char);
            if ch == b'\\' && i + 1 < bytes.len() {
                i += 1;
                out.push(bytes[i] as char);
            } else if ch == b'"' {
                in_string = false;
            }
            i += 1;
            continue;
        }

        if ch == b'"' {
            in_string = true;
            out.push('"');
            i += 1;
        } else if ch == b'/' && i + 1 < bytes.len() && bytes[i + 1] == b'/' {
            i += 2;
            while i < bytes.len() && bytes[i] != b'\n' {
                i += 1;
            }
        } else if ch == b'/' && i + 1 < bytes.len() && bytes[i + 1] == b'*' {
            i += 2;
            while i + 1 < bytes.len() && !(bytes[i] == b'*' && bytes[i + 1] == b'/') {
                if bytes[i] == b'\n' {
                    out.push('\n');
                }
                i += 1;
            }
            if i + 1 < bytes.len() {
                i += 2;
            }
        } else if ch == b',' {
            // Look ahead past whitespace/comments for closing `}` or `]`
            let mut j = i + 1;
            let mut is_trailing = false;
            while j < bytes.len() {
                let next = bytes[j];
                if next.is_ascii_whitespace() {
                    j += 1;
                } else if next == b'/' && j + 1 < bytes.len() && bytes[j + 1] == b'/' {
                    j += 2;
                    while j < bytes.len() && bytes[j] != b'\n' {
                        j += 1;
                    }
                } else if next == b'/' && j + 1 < bytes.len() && bytes[j + 1] == b'*' {
                    j += 2;
                    while j + 1 < bytes.len() && !(bytes[j] == b'*' && bytes[j + 1] == b'/') {
                        j += 1;
                    }
                    j += 2;
                } else if next == b'}' || next == b']' {
                    is_trailing = true;
                    break;
                } else {
                    break;
                }
            }
            if !is_trailing {
                out.push(',');
            }
            i += 1;
        } else {
            out.push(ch as char);
            i += 1;
        }
    }

    // Remove any non-ASCII broken bytes gracefully? UTF-8 safe copy for multi-byte chars:
    if input.is_ascii() {
        out
    } else {
        strip_jsonc_utf8(input)
    }
}

fn strip_jsonc_utf8(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let mut in_string = false;

    while i < chars.len() {
        let ch = chars[i];
        if in_string {
            out.push(ch);
            if ch == '\\' && i + 1 < chars.len() {
                i += 1;
                out.push(chars[i]);
            } else if ch == '"' {
                in_string = false;
            }
            i += 1;
            continue;
        }

        if ch == '"' {
            in_string = true;
            out.push('"');
            i += 1;
        } else if ch == '/' && i + 1 < chars.len() && chars[i + 1] == '/' {
            i += 2;
            while i < chars.len() && chars[i] != '\n' {
                i += 1;
            }
        } else if ch == '/' && i + 1 < chars.len() && chars[i + 1] == '*' {
            i += 2;
            while i + 1 < chars.len() && !(chars[i] == '*' && chars[i + 1] == '/') {
                if chars[i] == '\n' {
                    out.push('\n');
                }
                i += 1;
            }
            if i + 1 < chars.len() {
                i += 2;
            }
        } else if ch == ',' {
            let mut j = i + 1;
            let mut is_trailing = false;
            while j < chars.len() {
                let next = chars[j];
                if next.is_whitespace() {
                    j += 1;
                } else if next == '}' || next == ']' {
                    is_trailing = true;
                    break;
                } else {
                    break;
                }
            }
            if !is_trailing {
                out.push(',');
            }
            i += 1;
        } else {
            out.push(ch);
            i += 1;
        }
    }
    out
}

pub fn parse_tsconfig(tsconfig_path: &Path) -> TsconfigInfo {
    parse_tsconfig_inner(tsconfig_path, 0)
}

fn parse_tsconfig_inner(tsconfig_path: &Path, depth: u8) -> TsconfigInfo {
    if depth > 8 {
        return TsconfigInfo { valid: false, ..Default::default() };
    }
    let Ok(raw) = fs::read_to_string(tsconfig_path) else {
        return TsconfigInfo { valid: false, ..Default::default() };
    };
    let clean = strip_jsonc(&raw);
    let Ok(val) = serde_json::from_str::<serde_json::Value>(&clean) else {
        return TsconfigInfo { valid: false, ..Default::default() };
    };
    let Some(obj) = val.as_object() else {
        return TsconfigInfo { valid: false, ..Default::default() };
    };

    let mut info = TsconfigInfo {
        valid: true,
        allow_js: true,
        ..Default::default()
    };

    if let Some(extends_val) = obj.get("extends") {
        let base_dir = tsconfig_path.parent().unwrap_or_else(|| Path::new("."));
        let extends_path_str = match extends_val {
            serde_json::Value::String(s) => Some(s.as_str()),
            serde_json::Value::Array(arr) => arr.last().and_then(|v| v.as_str()),
            _ => None,
        };
        if let Some(ext) = extends_path_str {
            let resolved_ext = resolve_extends_path(base_dir, ext);
            if let Some(p) = resolved_ext {
                let parent = parse_tsconfig_inner(&p, depth + 1);
                if parent.valid {
                    info.jsx = parent.jsx;
                    info.allow_js = parent.allow_js;
                    info.exclude = parent.exclude;
                }
            }
        }
    }

    if let Some(files) = obj.get("files").and_then(|v| v.as_array()) {
        info.files = Some(
            files
                .iter()
                .filter_map(|v| v.as_str().map(ToString::to_string))
                .collect(),
        );
    }

    if let Some(include) = obj.get("include").and_then(|v| v.as_array()) {
        info.include = Some(
            include
                .iter()
                .filter_map(|v| v.as_str().map(ToString::to_string))
                .collect(),
        );
    }

    if let Some(exclude) = obj.get("exclude").and_then(|v| v.as_array()) {
        info.exclude = Some(
            exclude
                .iter()
                .filter_map(|v| v.as_str().map(ToString::to_string))
                .collect(),
        );
    }

    if let Some(opts) = obj.get("compilerOptions").and_then(|v| v.as_object()) {
        if let Some(jsx) = opts.get("jsx").and_then(|v| v.as_str()) {
            info.jsx = Some(jsx.to_string());
        }
        if let Some(allow_js) = opts.get("allowJs").and_then(|v| v.as_bool()) {
            info.allow_js = allow_js;
        }
    }

    info
}

fn resolve_extends_path(base_dir: &Path, spec: &str) -> Option<PathBuf> {
    if spec.starts_with('.') || Path::new(spec).is_absolute() {
        let joined = base_dir.join(spec);
        if joined.is_file() {
            return Some(joined);
        }
        let with_json = joined.with_extension("json");
        if with_json.is_file() {
            return Some(with_json);
        }
        let index_json = joined.join("tsconfig.json");
        if index_json.is_file() {
            return Some(index_json);
        }
        return None;
    }

    // Search node_modules walk-up for package extends (e.g. "expo/tsconfig.base")
    let mut current = Some(base_dir);
    while let Some(dir) = current {
        let candidate = dir.join("node_modules").join(spec);
        if candidate.is_file() {
            return Some(candidate);
        }
        let with_json = PathBuf::from(format!("{}.json", candidate.to_string_lossy()));
        if with_json.is_file() {
            return Some(with_json);
        }
        let nested = candidate.join("tsconfig.json");
        if nested.is_file() {
            return Some(nested);
        }
        current = dir.parent();
    }
    None
}

pub fn read_package_name(dir: &Path) -> String {
    let pkg_json = dir.join("package.json");
    if let Ok(raw) = fs::read_to_string(&pkg_json) {
        if let Ok(val) = serde_json::from_str::<serde_json::Value>(&raw) {
            if let Some(name) = val.get("name").and_then(|v| v.as_str()) {
                if !name.is_empty() {
                    return name.to_string();
                }
            }
        }
    }
    dir.file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "project".to_string())
}

pub fn find_source_files_recursively(dir: &Path, exclude: &[String]) -> Vec<PathBuf> {
    let mut results = Vec::new();
    let Ok(entries) = fs::read_dir(dir) else {
        return results;
    };
    let mut sorted_entries: Vec<_> = entries.filter_map(|e| e.ok()).collect();
    sorted_entries.sort_by_key(|e| e.file_name());

    for entry in sorted_entries {
        let file_name = entry.file_name().to_string_lossy().to_string();
        if exclude.iter().any(|ex| ex == &file_name) {
            continue;
        }
        let full_path = entry.path();
        if full_path.is_dir() {
            results.extend(find_source_files_recursively(&full_path, exclude));
        } else if is_source_file_name(&file_name) {
            results.push(full_path);
        }
    }
    results
}

fn find_nearest_tsconfig(start_dir: &Path, tsconfig_name: &str) -> Option<PathBuf> {
    let mut current = Some(start_dir);
    while let Some(dir) = current {
        let candidate = dir.join(tsconfig_name);
        if candidate.is_file() {
            return Some(candidate);
        }
        current = dir.parent();
    }
    None
}

pub fn discover_projects(config: &AuditConfigInput) -> Vec<ProjectInfo> {
    let root_dir = config
        .root_dir
        .as_deref()
        .map(PathBuf::from)
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));
    let tsconfig_name = config.tsconfig_name.as_deref().unwrap_or("tsconfig.json");
    let mut search_dirs: Vec<PathBuf> = Vec::new();
    let mut single_file_projects: HashMap<String, ProjectInfo> = HashMap::new();
    let mut single_file_order: Vec<String> = Vec::new();
    let mut saw_single_file = false;

    let has_explicit_workspaces = config
        .workspaces
        .as_ref()
        .map_or(false, |w| !w.is_empty());

    if let Some(workspaces) = &config.workspaces {
        if !workspaces.is_empty() {
            for ws in workspaces {
                if let Some(stripped) = ws.strip_suffix("/*") {
                    let parent_dir = PathBuf::from(normalize_path_str(&root_dir.join(stripped)));
                    if parent_dir.is_dir() {
                        if let Ok(entries) = fs::read_dir(&parent_dir) {
                            let mut subdirs: Vec<_> = entries.filter_map(|e| e.ok()).collect();
                            subdirs.sort_by_key(|e| e.file_name());
                            for entry in subdirs {
                                let p = entry.path();
                                if p.is_dir() {
                                    search_dirs.push(p);
                                }
                            }
                        }
                    }
                } else {
                    let resolved = PathBuf::from(normalize_path_str(&root_dir.join(ws)));
                    if resolved.is_file() {
                        saw_single_file = true;
                        let file_name = resolved
                            .file_name()
                            .map(|s| s.to_string_lossy().to_string())
                            .unwrap_or_default();
                        if !is_source_file_name(&file_name) {
                            continue;
                        }
                        let parent_dir = resolved.parent().unwrap_or(&root_dir);
                        let (proj_root, tsconfig_str) =
                            if let Some(ts_path) = find_nearest_tsconfig(parent_dir, tsconfig_name) {
                                let ts_root = ts_path.parent().unwrap_or(parent_dir);
                                (
                                    PathBuf::from(normalize_path_str(ts_root)),
                                    normalize_path_str(&ts_path),
                                )
                            } else {
                                (PathBuf::from(normalize_path_str(parent_dir)), String::new())
                            };
                        let key = format!("{}::{}", normalize_path_str(&proj_root), tsconfig_str);
                        let file_norm = normalize_path_str(&resolved);
                        let entry = single_file_projects.entry(key.clone()).or_insert_with(|| {
                            single_file_order.push(key.clone());
                            ProjectInfo {
                                name: read_package_name(&proj_root),
                                tsconfig: tsconfig_str,
                                root_dir: normalize_path_str(&proj_root),
                                target_files: Vec::new(),
                            }
                        });
                        if !entry.target_files.contains(&file_norm) {
                            entry.target_files.push(file_norm);
                        }
                    } else {
                        search_dirs.push(resolved);
                    }
                }
            }
        }
    }

    if search_dirs.is_empty() && single_file_projects.is_empty() && !saw_single_file {
        let root_tsconfig = root_dir.join(tsconfig_name);
        if root_tsconfig.exists() {
            search_dirs.push(root_dir.clone());
        }
    }

    let mut projects: Vec<ProjectInfo> = Vec::new();
    for dir in &search_dirs {
        let tsconfig_path = dir.join(tsconfig_name);
        if tsconfig_path.is_file() {
            projects.push(ProjectInfo {
                name: read_package_name(dir),
                tsconfig: normalize_path_str(&tsconfig_path),
                root_dir: normalize_path_str(dir),
                target_files: Vec::new(),
            });
        }
    }

    for key in single_file_order {
        if let Some(proj) = single_file_projects.remove(&key) {
            projects.push(proj);
        }
    }

    if projects.is_empty() {
        let exclude: Vec<String> = config
            .exclude
            .clone()
            .unwrap_or_else(|| DEFAULT_EXCLUDE.iter().map(|s| s.to_string()).collect());
        if has_explicit_workspaces {
            for dir in search_dirs {
                if dir.is_dir() && !find_source_files_recursively(&dir, &exclude).is_empty() {
                    projects.push(ProjectInfo {
                        name: read_package_name(&dir),
                        tsconfig: String::new(),
                        root_dir: normalize_path_str(&dir),
                        target_files: Vec::new(),
                    });
                }
            }
        } else {
            let ts_files = find_source_files_recursively(&root_dir, &exclude);
            if !ts_files.is_empty() {
                projects.push(ProjectInfo {
                    name: read_package_name(&root_dir),
                    tsconfig: String::new(),
                    root_dir: normalize_path_str(&root_dir),
                    target_files: Vec::new(),
                });
            }
        }
    }

    projects
}

fn compile_glob_set(patterns: &[String]) -> GlobSet {
    let mut builder = GlobSetBuilder::new();
    for raw in patterns {
        let norm = raw.trim().replace('\\', "/").trim_start_matches("./").to_string();
        if norm.is_empty() {
            continue;
        }
        let candidates = if norm.contains('*') || norm.contains('?') {
            vec![norm.clone(), format!("{norm}/**")]
        } else if norm.contains('.') && !norm.ends_with('/') {
            vec![norm.clone(), format!("{norm}/**")]
        } else {
            let trimmed = norm.trim_end_matches('/');
            vec![format!("{trimmed}/**")]
        };
        for c in candidates {
            if let Ok(g) = Glob::new(&c) {
                builder.add(g);
            }
        }
    }
    builder.build().unwrap_or_else(|_| GlobSetBuilder::new().build().unwrap())
}

pub fn collect_project_files(
    project: &ProjectInfo,
    exclude_patterns: &[String],
    git_target_files: Option<&HashSet<String>>,
) -> (Vec<PathBuf>, TsconfigInfo) {
    let proj_root = PathBuf::from(&project.root_dir);
    let tsconfig = if !project.tsconfig.is_empty() {
        let info = parse_tsconfig(Path::new(&project.tsconfig));
        if !info.valid {
            // Invalid tsconfig.json: skip scanning files gracefully (matches engine.test.ts)
            return (Vec::new(), info);
        }
        info
    } else {
        TsconfigInfo {
            valid: true,
            allow_js: true,
            jsx: Some("react-jsx".to_string()),
            ..Default::default()
        }
    };

    let mut combined_exclude: Vec<String> = exclude_patterns.to_vec();
    if let Some(ts_exc) = &tsconfig.exclude {
        for ex in ts_exc {
            if !combined_exclude.contains(ex) && !ex.contains('/') && !ex.contains('*') {
                combined_exclude.push(ex.clone());
            }
        }
    }

    let ts_exclude_glob = tsconfig
        .exclude
        .as_deref()
        .map(compile_glob_set);
    let ts_include_glob = tsconfig
        .include
        .as_deref()
        .map(compile_glob_set);

    let mut files: Vec<PathBuf> = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();

    if !project.target_files.is_empty() {
        for raw in &project.target_files {
            let norm = PathBuf::from(normalize_path_str(Path::new(raw)));
            if norm.is_file() && is_source_file_name(&norm.to_string_lossy()) {
                let s = norm.to_string_lossy().to_string();
                if seen.insert(s) {
                    files.push(norm);
                }
            }
        }
        if let Some(git_set) = git_target_files {
            files.retain(|p| {
                let norm = normalize_path_str(p);
                git_set.contains(&norm)
            });
        }
        files.sort();
        return (files, tsconfig);
    }

    if let Some(explicit_files) = &tsconfig.files {
        for rel in explicit_files {
            let p = PathBuf::from(normalize_path_str(&proj_root.join(rel)));
            if p.is_file() && is_source_file_name(&p.to_string_lossy()) {
                let s = p.to_string_lossy().to_string();
                if seen.insert(s) {
                    files.push(p);
                }
            }
        }
    }

    // Walk project directory unless ONLY `files` was set and `include` was omitted
    let should_walk = tsconfig.files.is_none() || tsconfig.include.is_some();
    if should_walk {
        let all_candidates = find_source_files_recursively(&proj_root, &combined_exclude);
        for p in all_candidates {
            let norm = PathBuf::from(normalize_path_str(&p));
            if is_excluded_path(&norm, exclude_patterns) {
                continue;
            }
            let rel = norm
                .strip_prefix(&proj_root)
                .unwrap_or(&norm)
                .to_string_lossy()
                .replace('\\', "/");

            if let Some(inc) = &ts_include_glob {
                if !inc.is_match(&rel) {
                    continue;
                }
            }
            if let Some(exc) = &ts_exclude_glob {
                if exc.is_match(&rel) {
                    continue;
                }
            }
            let s = norm.to_string_lossy().to_string();
            if seen.insert(s) {
                files.push(norm);
            }
        }
    }

    if let Some(git_set) = git_target_files {
        files.retain(|p| {
            let norm = normalize_path_str(p);
            git_set.contains(&norm)
        });
    }

    files.sort();
    (files, tsconfig)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strips_jsonc_comments_and_trailing_commas() {
        let raw = r#"{
            // comment
            "compilerOptions": {
                "strict": true, /* block */
            },
            "include": ["src",],
        }"#;
        let clean = strip_jsonc(raw);
        let parsed: serde_json::Value = serde_json::from_str(&clean).expect("valid JSON");
        assert_eq!(parsed["compilerOptions"]["strict"], true);
    }

    #[test]
    fn detects_invalid_tsconfig() {
        let dir = std::env::temp_dir().join(format!("tscheck-walk-inv-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let cfg = dir.join("tsconfig.json");
        fs::write(&cfg, "{ invalid json }").unwrap();
        let info = parse_tsconfig(&cfg);
        assert!(!info.valid);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn explicit_workspace_without_tsconfig_does_not_fall_back_to_root() {
        let root = std::env::temp_dir().join(format!("tscheck-walk-target-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let target = root.join("sub");
        let empty = root.join("empty");
        fs::create_dir_all(&target).unwrap();
        fs::create_dir_all(&empty).unwrap();
        fs::write(root.join("root.ts"), "export const r = 1;").unwrap();
        fs::write(target.join("sub.ts"), "export const s = 2;").unwrap();

        let cfg = AuditConfigInput {
            root_dir: Some(root.to_string_lossy().to_string()),
            workspaces: Some(vec!["sub".to_string()]),
            ..Default::default()
        };
        let projects = discover_projects(&cfg);
        assert_eq!(projects.len(), 1);
        assert!(projects[0].root_dir.ends_with("/sub"));
        assert!(projects[0].tsconfig.is_empty());

        let empty_cfg = AuditConfigInput {
            root_dir: Some(root.to_string_lossy().to_string()),
            workspaces: Some(vec!["empty".to_string()]),
            ..Default::default()
        };
        assert!(discover_projects(&empty_cfg).is_empty());

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn discovers_single_file_with_nearest_tsconfig() {
        let root = std::env::temp_dir().join(format!("tscheck-walk-single-ts-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let src_dir = root.join("apps/web/src");
        fs::create_dir_all(&src_dir).unwrap();
        fs::write(root.join("apps/web/package.json"), r#"{"name":"web"}"#).unwrap();
        fs::write(root.join("apps/web/tsconfig.json"), r#"{"compilerOptions":{"jsx":"react-jsx"}}"#).unwrap();
        let app_file = src_dir.join("App.tsx");
        fs::write(&app_file, "export const x = 1;").unwrap();

        let cfg = AuditConfigInput {
            root_dir: Some(root.to_string_lossy().to_string()),
            workspaces: Some(vec!["apps/web/src/App.tsx".to_string()]),
            ..Default::default()
        };
        let projects = discover_projects(&cfg);
        assert_eq!(projects.len(), 1);
        assert_eq!(projects[0].name, "web");
        assert!(projects[0].tsconfig.ends_with("apps/web/tsconfig.json"));
        assert_eq!(projects[0].target_files.len(), 1);
        assert!(projects[0].target_files[0].ends_with("apps/web/src/App.tsx"));

        let (files, _) = collect_project_files(&projects[0], &[], None);
        assert_eq!(files.len(), 1);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn discovers_single_file_without_tsconfig_as_virtual_project() {
        let root = std::env::temp_dir().join(format!("tscheck-walk-single-virt-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let file = root.join("solo.ts");
        fs::write(&file, "export const solo: any = 1;").unwrap();

        let cfg = AuditConfigInput {
            root_dir: Some(root.to_string_lossy().to_string()),
            workspaces: Some(vec!["solo.ts".to_string()]),
            ..Default::default()
        };
        let projects = discover_projects(&cfg);
        assert_eq!(projects.len(), 1);
        assert!(projects[0].tsconfig.is_empty());
        assert_eq!(projects[0].target_files.len(), 1);

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn ignores_non_source_single_file_target() {
        let root = std::env::temp_dir().join(format!("tscheck-walk-single-md-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        fs::write(root.join("README.md"), "# docs").unwrap();
        fs::write(root.join("tsconfig.json"), "{}").unwrap();

        let cfg = AuditConfigInput {
            root_dir: Some(root.to_string_lossy().to_string()),
            workspaces: Some(vec!["README.md".to_string()]),
            ..Default::default()
        };
        assert!(discover_projects(&cfg).is_empty());

        let _ = fs::remove_dir_all(&root);
    }
}
