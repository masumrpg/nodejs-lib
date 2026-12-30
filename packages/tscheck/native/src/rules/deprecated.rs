use crate::report::{DeprecatedUsage, LineIndex};
use crate::rules::circular::build_resolver;
use crate::suppression::CommentSuppressionMap;
use crate::walk::normalize_path_str;
use once_cell::sync::Lazy;
use oxc_allocator::Allocator;
use oxc_ast::ast::{
    BindingPattern, Class, ClassElement, Declaration, Expression, ImportDeclarationSpecifier,
    JSXElementName, JSXMemberExpressionObject, Program, Statement, TSInterfaceDeclaration,
    TSNamespaceDeclaration, TSNamespaceDeclarationBody, TSSignature, TSType, TSTypeName,
    VariableDeclarator,
};
use oxc_ast_visit::{walk, Visit};
use oxc_parser::Parser;
use oxc_resolver::Resolver;
use oxc_span::{GetSpan, SourceType};
use oxc_syntax::scope::ScopeFlags;
use regex::Regex;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;
use std::sync::{Arc, RwLock};

static SUGGEST_RE: Lazy<Regex> = Lazy::new(|| {
    Regex::new(r#"(?i)(?:use|prefer|replaced by|migrate to)\s+[`'"]?([^`'"\n.,;]+?)(?:\s+instead)?[`'"]?(?:$|[.,;\n])"#).unwrap()
});

#[derive(Debug, Clone)]
pub struct DeprecationMeta {
    pub reason: String,
    pub origin: String,
    pub suggested_fix: Option<String>,
}

#[derive(Debug, Clone, Default)]
pub struct TypeMemberMap {
    /// member_name -> deprecation meta (if ALL declarations of this member are deprecated)
    pub members: HashMap<String, Vec<Option<DeprecationMeta>>>,
}

impl TypeMemberMap {
    pub fn record(&mut self, name: &str, dep: Option<DeprecationMeta>) {
        self.members.entry(name.to_string()).or_default().push(dep);
    }

    pub fn get_deprecated(&self, name: &str) -> Option<DeprecationMeta> {
        let entries = self.members.get(name)?;
        if entries.is_empty() {
            return None;
        }
        let mut first: Option<DeprecationMeta> = None;
        for entry in entries {
            match entry {
                Some(meta) => {
                    if first.is_none() {
                        first = Some(meta.clone());
                    }
                }
                None => return None, // Overloaded with non-deprecated declaration
            }
        }
        first
    }
}

#[derive(Debug, Clone, Default)]
pub struct ReExportSpec {
    pub source_specifier: String,
    pub imported_name: String, // "*" for star re-export
}

#[derive(Debug, Clone, Default)]
pub struct FileDeprecationIndex {
    pub path: String,
    /// symbol_name -> list of declarations (Some(meta) if deprecated, None if not)
    pub symbols: HashMap<String, Vec<Option<DeprecationMeta>>>,
    /// exported_name -> local_name (when different or same)
    pub exports: HashMap<String, String>,
    /// exported_name -> external re-export (`export { a as b } from "./mod"`)
    pub re_exports: HashMap<String, ReExportSpec>,
    /// `export * from "./mod"`
    pub star_re_exports: Vec<String>,
    /// class / interface / enum / namespace member deprecations
    pub members_by_type: HashMap<String, TypeMemberMap>,
    /// default export deprecation if anonymous or named
    pub default_export: Option<String>,
    pub default_export_dep: Option<DeprecationMeta>,
    /// declaration binding spans so we don't flag a symbol's own definition site
    pub decl_spans: HashSet<u32>,
}

impl FileDeprecationIndex {
    pub fn record_symbol(&mut self, name: &str, dep: Option<DeprecationMeta>) {
        self.symbols.entry(name.to_string()).or_default().push(dep);
    }

    pub fn get_deprecated_symbol(&self, name: &str) -> Option<DeprecationMeta> {
        let entries = self.symbols.get(name)?;
        if entries.is_empty() {
            return None;
        }
        let mut first: Option<DeprecationMeta> = None;
        for entry in entries {
            match entry {
                Some(meta) => {
                    if first.is_none() {
                        first = Some(meta.clone());
                    }
                }
                None => return None,
            }
        }
        first
    }

    pub fn get_member_deprecated(&self, type_name: &str, member: &str) -> Option<DeprecationMeta> {
        self.members_by_type.get(type_name)?.get_deprecated(member)
    }
}

pub fn resolve_declaration_origin(file_name: &str) -> String {
    if file_name.is_empty() {
        return "Local Workspace".to_string();
    }
    let normalized = file_name.replace('\\', "/");

    if let Some(pos) = normalized.find("/node_modules/@types/") {
        let rest = &normalized[pos + "/node_modules/@types/".len()..];
        let pkg = rest.split('/').next().unwrap_or("");
        if !pkg.is_empty() {
            return format!("@types/{pkg}");
        }
        return "External Types".to_string();
    }

    if let Some(pos) = normalized.find("/node_modules/") {
        let rest = &normalized[pos + "/node_modules/".len()..];
        let mut parts = rest.split('/');
        if let Some(first) = parts.next() {
            if first.starts_with('@') {
                if let Some(second) = parts.next() {
                    return format!("{first}/{second}");
                }
            }
            if !first.is_empty() {
                return first.to_string();
            }
        }
        return "node_modules".to_string();
    }

    let lower = normalized.to_ascii_lowercase();
    if let Some(pos) = lower.rfind("lib.") {
        if let Some(end) = lower[pos..].find(".d.ts") {
            let lib_name = &normalized[pos + 4..pos + end];
            if !lib_name.is_empty() {
                return format!("Built-in JS ({lib_name})");
            }
        }
    }

    if normalized.contains("typescript/lib/") {
        return "Built-in TypeScript Lib".to_string();
    }

    "Local Code".to_string()
}

pub fn infer_suggested_fix(symbol: &str, reason: &str) -> Option<String> {
    let clean_sym = symbol.trim();
    if clean_sym.ends_with(".substr") || clean_sym == "substr" {
        return Some("Use .slice(start, end) or .substring(start, end)".to_string());
    }
    if clean_sym.contains("componentWillMount") {
        return Some("Use componentDidMount() or React.useEffect()".to_string());
    }
    if clean_sym.contains("componentWillReceiveProps") {
        return Some("Use getDerivedStateFromProps() or React.useEffect()".to_string());
    }
    if clean_sym.contains("componentWillUpdate") {
        return Some("Use getSnapshotBeforeUpdate() or React.useEffect()".to_string());
    }

    if let Some(caps) = SUGGEST_RE.captures(reason) {
        if let Some(m) = caps.get(1) {
            let mut target = m.as_str().trim().to_string();
            if target.to_ascii_lowercase().ends_with(" instead") {
                let new_len = target.len() - " instead".len();
                target.truncate(new_len);
                target = target.trim().to_string();
            }
            let lower = target.to_ascii_lowercase();
            if target.len() > 1 && !lower.starts_with("this") && !lower.starts_with("the") {
                return Some(format!("Use {target} instead"));
            }
        }
    }

    None
}

fn parse_jsdoc_deprecated(comment_body: &str, file_path: &str, symbol_name: &str) -> Option<DeprecationMeta> {
    let mut found = false;
    let mut reason_lines: Vec<String> = Vec::new();

    for raw_line in comment_body.lines() {
        let stripped = raw_line.trim().trim_start_matches('*').trim();
        if !found {
            if let Some(idx) = stripped.find("@deprecated") {
                let after = &stripped[idx + "@deprecated".len()..];
                if after.is_empty() || after.starts_with(|c: char| c.is_whitespace() || c == ':' || c == '-') {
                    found = true;
                    let cleaned = after.trim().trim_start_matches(':').trim_start_matches('-').trim();
                    if !cleaned.is_empty() {
                        reason_lines.push(cleaned.to_string());
                    }
                }
            }
        } else {
            if stripped.starts_with('@') {
                break;
            }
            if !stripped.is_empty() {
                reason_lines.push(stripped.to_string());
            }
        }
    }

    if !found {
        return None;
    }

    let reason = if reason_lines.is_empty() {
        "Marked as deprecated".to_string()
    } else {
        reason_lines.join(" ")
    };

    Some(DeprecationMeta {
        origin: resolve_declaration_origin(file_path),
        suggested_fix: infer_suggested_fix(symbol_name, &reason),
        reason,
    })
}

/// Finds the last JSDoc block comment immediately preceding `target_start`
/// (allowing only whitespace, modifiers, or decorators between comment end and target).
fn find_leading_deprecated_tag(
    program: &Program<'_>,
    source: &str,
    file_path: &str,
    target_start: u32,
    symbol_name: &str,
) -> Option<DeprecationMeta> {
    let target = target_start as usize;
    let mut candidate_idx = None;
    for (idx, c) in program.comments.iter().enumerate() {
        if c.span.end as usize <= target {
            if c.is_jsdoc() {
                candidate_idx = Some(idx);
            }
        } else {
            break;
        }
    }

    let idx = candidate_idx?;
    let comment = &program.comments[idx];
    let between = source.get(comment.span.end as usize..target)?;

    // Ensure there's no intervening statement terminator (`;`, `{`, `}`, `,`) between JSDoc and target
    if between.contains(';') || between.contains('{') || between.contains('}') {
        return None;
    }

    let content_span = comment.content_span();
    let body = source.get(content_span.start as usize..content_span.end as usize)?;
    parse_jsdoc_deprecated(body, file_path, symbol_name)
}

fn static_name_to_string(name: oxc_ast::StaticPropertyName<'_>) -> Option<String> {
    name.as_js_str().as_str().map(ToString::to_string)
}

fn index_class_members(
    class: &Class<'_>,
    type_name: &str,
    program: &Program<'_>,
    source: &str,
    file_path: &str,
    idx: &mut FileDeprecationIndex,
) {
    let member_map = idx.members_by_type.entry(type_name.to_string()).or_default();
    for elem in &class.body.body {
        match elem {
            ClassElement::MethodDefinition(m) => {
                if let Some(name) = m.key.static_name().and_then(static_name_to_string) {
                    let dep = find_leading_deprecated_tag(program, source, file_path, m.span.start, &name);
                    member_map.record(&name, dep);
                }
            }
            ClassElement::PropertyDefinition(p) => {
                if let Some(name) = p.key.static_name().and_then(static_name_to_string) {
                    let dep = find_leading_deprecated_tag(program, source, file_path, p.span.start, &name);
                    member_map.record(&name, dep);
                }
            }
            ClassElement::AccessorProperty(a) => {
                if let Some(name) = a.key.static_name().and_then(static_name_to_string) {
                    let dep = find_leading_deprecated_tag(program, source, file_path, a.span.start, &name);
                    member_map.record(&name, dep);
                }
            }
            _ => {}
        }
    }
}

fn index_interface_members(
    iface: &TSInterfaceDeclaration<'_>,
    program: &Program<'_>,
    source: &str,
    file_path: &str,
    idx: &mut FileDeprecationIndex,
) {
    let type_name = iface.id.name.as_str();
    let member_map = idx.members_by_type.entry(type_name.to_string()).or_default();
    for sig in &iface.body.body {
        match sig {
            TSSignature::TSPropertySignature(s) => {
                if let Some(name) = s.key.static_name().and_then(static_name_to_string) {
                    let dep = find_leading_deprecated_tag(program, source, file_path, s.span.start, &name);
                    member_map.record(&name, dep);
                }
            }
            TSSignature::TSMethodSignature(s) => {
                if let Some(name) = s.key.static_name().and_then(static_name_to_string) {
                    let dep = find_leading_deprecated_tag(program, source, file_path, s.span.start, &name);
                    member_map.record(&name, dep);
                }
            }
            _ => {}
        }
    }
}

fn index_declaration(
    decl: &Declaration<'_>,
    stmt_start: u32,
    is_exported: bool,
    program: &Program<'_>,
    source: &str,
    file_path: &str,
    idx: &mut FileDeprecationIndex,
) {
    match decl {
        Declaration::FunctionDeclaration(f) => {
            if let Some(id) = &f.id {
                let name = id.name.as_str();
                idx.decl_spans.insert(id.span.start);
                let dep = find_leading_deprecated_tag(program, source, file_path, stmt_start, name)
                    .or_else(|| find_leading_deprecated_tag(program, source, file_path, f.span.start, name));
                idx.record_symbol(name, dep);
                if is_exported {
                    idx.exports.insert(name.to_string(), name.to_string());
                }
            }
        }
        Declaration::ClassDeclaration(c) => {
            if let Some(id) = &c.id {
                let name = id.name.as_str();
                idx.decl_spans.insert(id.span.start);
                let dep = find_leading_deprecated_tag(program, source, file_path, stmt_start, name)
                    .or_else(|| find_leading_deprecated_tag(program, source, file_path, c.span.start, name));
                idx.record_symbol(name, dep);
                if is_exported {
                    idx.exports.insert(name.to_string(), name.to_string());
                }
                index_class_members(c, name, program, source, file_path, idx);
            }
        }
        Declaration::VariableDeclaration(vd) => {
            for d in &vd.declarations {
                if let BindingPattern::BindingIdentifier(id) = &d.id {
                    let name = id.name.as_str();
                    idx.decl_spans.insert(id.span.start);
                    let dep = find_leading_deprecated_tag(program, source, file_path, stmt_start, name)
                        .or_else(|| find_leading_deprecated_tag(program, source, file_path, d.span.start, name));
                    idx.record_symbol(name, dep);
                    if is_exported {
                        idx.exports.insert(name.to_string(), name.to_string());
                    }
                }
            }
        }
        Declaration::TSTypeAliasDeclaration(t) => {
            let name = t.id.name.as_str();
            idx.decl_spans.insert(t.id.span.start);
            let dep = find_leading_deprecated_tag(program, source, file_path, stmt_start, name)
                .or_else(|| find_leading_deprecated_tag(program, source, file_path, t.span.start, name));
            idx.record_symbol(name, dep);
            if is_exported {
                idx.exports.insert(name.to_string(), name.to_string());
            }
        }
        Declaration::TSInterfaceDeclaration(i) => {
            let name = i.id.name.as_str();
            idx.decl_spans.insert(i.id.span.start);
            let dep = find_leading_deprecated_tag(program, source, file_path, stmt_start, name)
                .or_else(|| find_leading_deprecated_tag(program, source, file_path, i.span.start, name));
            idx.record_symbol(name, dep);
            if is_exported {
                idx.exports.insert(name.to_string(), name.to_string());
            }
            index_interface_members(i, program, source, file_path, idx);
        }
        Declaration::TSEnumDeclaration(e) => {
            let name = e.id.name.as_str();
            idx.decl_spans.insert(e.id.span.start);
            let dep = find_leading_deprecated_tag(program, source, file_path, stmt_start, name)
                .or_else(|| find_leading_deprecated_tag(program, source, file_path, e.span.start, name));
            idx.record_symbol(name, dep);
            if is_exported {
                idx.exports.insert(name.to_string(), name.to_string());
            }
            let member_map = idx.members_by_type.entry(name.to_string()).or_default();
            for member in &e.body.members {
                if let Some(mname) = member.id.static_name().as_str() {
                    let mdep = find_leading_deprecated_tag(program, source, file_path, member.span.start, mname);
                    member_map.record(mname, mdep);
                }
            }
        }
        Declaration::TSNamespaceDeclaration(m) => {
            index_module_decl(m, stmt_start, is_exported, program, source, file_path, idx);
        }
        _ => {}
    }
}

fn index_module_decl(
    m: &TSNamespaceDeclaration<'_>,
    stmt_start: u32,
    is_exported: bool,
    program: &Program<'_>,
    source: &str,
    file_path: &str,
    idx: &mut FileDeprecationIndex,
) {
    let ns_name = m.id.name.as_str();
    let dep = find_leading_deprecated_tag(program, source, file_path, stmt_start, ns_name);
    idx.record_symbol(ns_name, dep);
    if is_exported {
        idx.exports.insert(ns_name.to_string(), ns_name.to_string());
    }
    if let TSNamespaceDeclarationBody::TSModuleBlock(block) = &m.body {
        let member_map = idx.members_by_type.entry(ns_name.to_string()).or_default();
        for s in &block.body {
            let inner_decl = match s {
                Statement::ExportDeclaration(e) => Some(&e.declaration),
                _ => s.as_declaration(),
            };
            if let Some(d) = inner_decl {
                match d {
                    Declaration::FunctionDeclaration(f) => {
                        if let Some(fid) = &f.id {
                            let d = find_leading_deprecated_tag(program, source, file_path, s.span().start, fid.name.as_str());
                            member_map.record(fid.name.as_str(), d);
                        }
                    }
                    Declaration::VariableDeclaration(vd) => {
                        for v in &vd.declarations {
                            if let BindingPattern::BindingIdentifier(vid) = &v.id {
                                let d = find_leading_deprecated_tag(program, source, file_path, s.span().start, vid.name.as_str());
                                member_map.record(vid.name.as_str(), d);
                            }
                        }
                    }
                    Declaration::ClassDeclaration(c) => {
                        if let Some(cid) = &c.id {
                            let d = find_leading_deprecated_tag(program, source, file_path, s.span().start, cid.name.as_str());
                            member_map.record(cid.name.as_str(), d);
                        }
                    }
                    _ => {}
                }
            }
        }
    }
}

/// Builds a deprecation index for a single source or `.d.ts` file (including nested local classes/functions).
pub fn build_file_deprecation_index(
    file_path: &str,
    source: &str,
    program: &Program<'_>,
) -> FileDeprecationIndex {
    let mut idx = FileDeprecationIndex {
        path: file_path.to_string(),
        ..Default::default()
    };

    for stmt in &program.body {
        match stmt {
            Statement::ExportDeclaration(ed) => {
                index_declaration(&ed.declaration, ed.span.start, true, program, source, file_path, &mut idx);
            }
            Statement::ExportFromDeclaration(ef) => {
                if let Some(src_str) = ef.source.value.as_str() {
                    for spec in &ef.specifiers {
                        let exported_name = spec.exported.name().to_string();
                        let local_name = spec.local.name().to_string();
                        idx.re_exports.insert(
                            exported_name,
                            ReExportSpec {
                                source_specifier: src_str.to_string(),
                                imported_name: local_name,
                            },
                        );
                    }
                }
            }
            Statement::ExportNamedDeclaration(en) => {
                for spec in &en.specifiers {
                    let exported_name = spec.exported.name().to_string();
                    let local_name = spec.local.name().to_string();
                    idx.exports.insert(exported_name, local_name);
                }
            }
            Statement::ExportAllDeclaration(all) => {
                if let Some(src_str) = all.source.value.as_str() {
                    idx.star_re_exports.push(src_str.to_string());
                }
            }
            Statement::ExportDefaultDeclaration(def) => {
                let dep = find_leading_deprecated_tag(program, source, file_path, def.span.start, "default");
                match &def.declaration {
                    oxc_ast::ast::ExportDefaultDeclarationKind::FunctionDeclaration(f) => {
                        if let Some(id) = &f.id {
                            idx.decl_spans.insert(id.span.start);
                            idx.record_symbol(id.name.as_str(), dep.clone());
                            idx.default_export = Some(id.name.to_string());
                        }
                        idx.default_export_dep = dep;
                    }
                    oxc_ast::ast::ExportDefaultDeclarationKind::ClassDeclaration(c) => {
                        if let Some(id) = &c.id {
                            idx.decl_spans.insert(id.span.start);
                            idx.record_symbol(id.name.as_str(), dep.clone());
                            idx.default_export = Some(id.name.to_string());
                            index_class_members(c, id.name.as_str(), program, source, file_path, &mut idx);
                        }
                        idx.default_export_dep = dep;
                    }
                    oxc_ast::ast::ExportDefaultDeclarationKind::TSInterfaceDeclaration(i) => {
                        idx.decl_spans.insert(i.id.span.start);
                        idx.record_symbol(i.id.name.as_str(), dep.clone());
                        idx.default_export = Some(i.id.name.to_string());
                        idx.default_export_dep = dep;
                        index_interface_members(i, program, source, file_path, &mut idx);
                    }
                    _ => {
                        if let Some(Expression::Identifier(id)) = def.declaration.as_expression() {
                            idx.default_export = Some(id.name.to_string());
                        }
                        idx.default_export_dep = dep;
                    }
                }
            }
            _ => {
                if let Some(decl) = stmt.as_declaration() {
                    index_declaration(decl, stmt.span().start, false, program, source, file_path, &mut idx);
                }
            }
        }
    }

    // Also index local declarations inside function bodies (for local class/function tests!)
    struct LocalDeclCollector<'a> {
        program: &'a Program<'a>,
        source: &'a str,
        file_path: &'a str,
        idx: &'a mut FileDeprecationIndex,
    }
    impl<'a> Visit<'a> for LocalDeclCollector<'a> {
        fn visit_class(&mut self, it: &Class<'a>) {
            if let Some(id) = &it.id {
                if !self.idx.symbols.contains_key(id.name.as_str()) {
                    self.idx.decl_spans.insert(id.span.start);
                    let dep = find_leading_deprecated_tag(self.program, self.source, self.file_path, it.span.start, id.name.as_str());
                    self.idx.record_symbol(id.name.as_str(), dep);
                    index_class_members(it, id.name.as_str(), self.program, self.source, self.file_path, self.idx);
                }
            }
            walk::walk_class(self, it);
        }
        fn visit_function(&mut self, it: &oxc_ast::ast::Function<'a>, flags: ScopeFlags) {
            if let Some(id) = &it.id {
                if !self.idx.symbols.contains_key(id.name.as_str()) {
                    self.idx.decl_spans.insert(id.span.start);
                    let dep = find_leading_deprecated_tag(self.program, self.source, self.file_path, it.span.start, id.name.as_str());
                    self.idx.record_symbol(id.name.as_str(), dep);
                }
            }
            walk::walk_function(self, it, flags);
        }
    }

    let mut local_collector = LocalDeclCollector {
        program,
        source,
        file_path,
        idx: &mut idx,
    };
    local_collector.visit_program(program);

    idx
}

#[derive(Default)]
pub struct DeprecationCache {
    indices: RwLock<HashMap<String, Arc<FileDeprecationIndex>>>,
}

impl DeprecationCache {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn insert(&self, path: String, idx: FileDeprecationIndex) {
        if let Ok(mut guard) = self.indices.write() {
            guard.insert(path, Arc::new(idx));
        }
    }

    pub fn get_or_load(&self, path: &Path) -> Option<Arc<FileDeprecationIndex>> {
        let norm = normalize_path_str(path);
        if let Ok(guard) = self.indices.read() {
            if let Some(found) = guard.get(&norm) {
                return Some(Arc::clone(found));
            }
        }
        // Lazy load `.d.ts` or external file
        if !path.is_file() {
            return None;
        }
        let source = fs::read_to_string(path).ok()?;
        let alloc = Allocator::default();
        let source_type = SourceType::from_path(path).unwrap_or_else(|_| SourceType::d_ts());
        let parsed = Parser::new(&alloc, &source, source_type).parse();
        let idx = Arc::new(build_file_deprecation_index(&norm, &source, &parsed.program));
        if let Ok(mut guard) = self.indices.write() {
            guard.insert(norm, Arc::clone(&idx));
        }
        Some(idx)
    }

    pub fn resolve_export_symbol(
        &self,
        resolver: &Resolver,
        file_path: &str,
        export_name: &str,
        depth: u8,
    ) -> Option<(DeprecationMeta, String, Option<String>)> {
        if depth > 6 {
            return None;
        }
        let idx = self.get_or_load(Path::new(file_path))?;

        if export_name == "default" {
            if let Some(meta) = &idx.default_export_dep {
                return Some((meta.clone(), file_path.to_string(), idx.default_export.clone()));
            }
            if let Some(local) = &idx.default_export {
                if let Some(meta) = idx.get_deprecated_symbol(local) {
                    return Some((meta, file_path.to_string(), Some(local.clone())));
                }
            }
            return None;
        }

        if let Some(local) = idx.exports.get(export_name) {
            if let Some(meta) = idx.get_deprecated_symbol(local) {
                return Some((meta, file_path.to_string(), Some(local.clone())));
            }
            // Still return origin file + type name for member lookup even if container isn't deprecated
            return None;
        }

        if let Some(reexp) = idx.re_exports.get(export_name) {
            let dir = Path::new(file_path).parent()?;
            if let Some(target_path) = resolve_module_for_dep(resolver, dir, &reexp.source_specifier) {
                return self.resolve_export_symbol(resolver, &target_path, &reexp.imported_name, depth + 1);
            }
        }

        for star_spec in &idx.star_re_exports {
            if let Some(dir) = Path::new(file_path).parent() {
                if let Some(target_path) = resolve_module_for_dep(resolver, dir, star_spec) {
                    if let Some(res) = self.resolve_export_symbol(resolver, &target_path, export_name, depth + 1) {
                        return Some(res);
                    }
                }
            }
        }

        None
    }

    pub fn resolve_export_type_location(
        &self,
        resolver: &Resolver,
        file_path: &str,
        export_name: &str,
        depth: u8,
    ) -> Option<(String, String)> {
        if depth > 6 {
            return None;
        }
        let idx = self.get_or_load(Path::new(file_path))?;
        if let Some(local) = idx.exports.get(export_name) {
            return Some((file_path.to_string(), local.clone()));
        }
        if let Some(reexp) = idx.re_exports.get(export_name) {
            let dir = Path::new(file_path).parent()?;
            let target = resolve_module_for_dep(resolver, dir, &reexp.source_specifier)?;
            return self.resolve_export_type_location(resolver, &target, &reexp.imported_name, depth + 1);
        }
        for star_spec in &idx.star_re_exports {
            if let Some(dir) = Path::new(file_path).parent() {
                if let Some(target) = resolve_module_for_dep(resolver, dir, star_spec) {
                    if let Some(found) = self.resolve_export_type_location(resolver, &target, export_name, depth + 1) {
                        return Some(found);
                    }
                }
            }
        }
        None
    }
}

fn resolve_module_for_dep(resolver: &Resolver, dir: &Path, spec: &str) -> Option<String> {
    if let Ok(res) = resolver.resolve(dir, spec) {
        let p = res.into_path_buf();
        if p.is_file() {
            return Some(normalize_path_str(&p));
        }
    }
    if spec.starts_with("./") || spec.starts_with("../") {
        let fallback_resolver = build_resolver(None);
        return crate::rules::circular::resolve_relative_import(&fallback_resolver, &dir.join("__dummy.ts"), spec);
    }
    None
}

#[derive(Debug, Clone)]
enum ImportedBinding {
    Named { target_file: String, imported_name: String },
    Default { target_file: String },
    Namespace { target_file: String },
}

pub fn check_deprecations_in_file(
    program: &Program<'_>,
    source: &str,
    file_path: &str,
    package_name: &str,
    line_index: &LineIndex,
    suppression: &CommentSuppressionMap,
    local_index: &FileDeprecationIndex,
    cache: &DeprecationCache,
    resolver: &Resolver,
) -> (Vec<DeprecatedUsage>, u32) {
    let dir = Path::new(file_path).parent().unwrap_or_else(|| Path::new("."));

    // 1. Resolve imported bindings for this file
    let mut imports: HashMap<String, ImportedBinding> = HashMap::new();
    for stmt in &program.body {
        if let Statement::ImportDeclaration(imp) = stmt {
            let Some(specs) = &imp.specifiers else { continue };
            let Some(src_str) = imp.source.value.as_str() else { continue };
            let target_opt = resolve_module_for_dep(resolver, dir, src_str);
            let Some(target_file) = target_opt else { continue };
            for spec in specs {
                match spec {
                    ImportDeclarationSpecifier::ImportSpecifier(s) => {
                        imports.insert(
                            s.local.name.to_string(),
                            ImportedBinding::Named {
                                target_file: target_file.clone(),
                                imported_name: s.imported.name().to_string(),
                            },
                        );
                    }
                    ImportDeclarationSpecifier::ImportDefaultSpecifier(s) => {
                        imports.insert(
                            s.local.name.to_string(),
                            ImportedBinding::Default {
                                target_file: target_file.clone(),
                            },
                        );
                    }
                    ImportDeclarationSpecifier::ImportNamespaceSpecifier(s) => {
                        imports.insert(
                            s.local.name.to_string(),
                            ImportedBinding::Namespace {
                                target_file: target_file.clone(),
                            },
                        );
                    }
                }
            }
        }
    }

    // 2. Collect simple local variable -> type name mappings (`const x = new OldClass()`, `x: OldInterface`, param `p: OldType`)
    struct UsageVisitor<'a> {
        source: &'a str,
        file_path: &'a str,
        package_name: &'a str,
        line_index: &'a LineIndex,
        suppression: &'a CommentSuppressionMap,
        local_index: &'a FileDeprecationIndex,
        cache: &'a DeprecationCache,
        resolver: &'a Resolver,
        imports: &'a HashMap<String, ImportedBinding>,
        var_types: HashMap<String, (String, String)>, // var_name -> (decl_file, type_name)
        current_class: Option<String>,
        items: Vec<DeprecatedUsage>,
        seen_on_line: HashSet<String>,
        suppressed_count: u32,
    }

    impl<'a> UsageVisitor<'a> {
        fn record_hit(&mut self, span_start: u32, raw_symbol: &str, meta: DeprecationMeta) {
            let (line, column) = self.line_index.line_col(self.source, span_start as usize);
            if self.suppression.is_suppressed(line, "deprecated") {
                self.suppressed_count += 1;
                return;
            }
            let leaf = raw_symbol.rsplit('.').next().unwrap_or(raw_symbol);
            let key = format!("{line}:{leaf}");
            if !self.seen_on_line.insert(key) {
                return;
            }
            let code_snippet = self.line_index.line_snippet(self.source, span_start as usize);
            self.items.push(DeprecatedUsage {
                file: self.file_path.to_string(),
                line,
                column,
                symbol: raw_symbol.to_string(),
                reason: meta.reason,
                code_snippet,
                package: self.package_name.to_string(),
                origin: Some(meta.origin),
                suggested_fix: meta.suggested_fix,
            });
        }

        fn lookup_identifier(&self, name: &str) -> Option<DeprecationMeta> {
            // Local file symbol
            if let Some(meta) = self.local_index.get_deprecated_symbol(name) {
                return Some(meta);
            }
            // Imported symbol
            if let Some(binding) = self.imports.get(name) {
                match binding {
                    ImportedBinding::Named { target_file, imported_name } => {
                        if let Some((meta, _, _)) = self.cache.resolve_export_symbol(
                            self.resolver,
                            target_file,
                            imported_name,
                            0,
                        ) {
                            return Some(meta);
                        }
                    }
                    ImportedBinding::Default { target_file } => {
                        if let Some((meta, _, _)) = self.cache.resolve_export_symbol(
                            self.resolver,
                            target_file,
                            "default",
                            0,
                        ) {
                            return Some(meta);
                        }
                    }
                    ImportedBinding::Namespace { .. } => {}
                }
            }
            None
        }

        fn resolve_type_origin(&self, type_name: &str) -> Option<(String, String)> {
            if self.local_index.members_by_type.contains_key(type_name) {
                return Some((self.file_path.to_string(), type_name.to_string()));
            }
            if let Some(ImportedBinding::Named { target_file, imported_name }) = self.imports.get(type_name) {
                return self.cache.resolve_export_type_location(self.resolver, target_file, imported_name, 0);
            }
            None
        }

        fn check_member_access(&mut self, obj_name: &str, prop_name: &str, span_start: u32, raw_symbol: &str) {
            if obj_name == "this" {
                if let Some(cls) = &self.current_class {
                    if let Some(meta) = self.local_index.get_member_deprecated(cls, prop_name) {
                        self.record_hit(span_start, raw_symbol, meta);
                    }
                }
                return;
            }

            // Namespace import: `ns.oldFn()`
            if let Some(ImportedBinding::Namespace { target_file }) = self.imports.get(obj_name) {
                if let Some((meta, _, _)) = self.cache.resolve_export_symbol(self.resolver, target_file, prop_name, 0) {
                    self.record_hit(span_start, raw_symbol, meta);
                }
                return;
            }

            // Static access on class/enum: `OldClass.oldStatic()`
            if let Some((decl_file, type_name)) = self.resolve_type_origin(obj_name) {
                let dep = if decl_file == self.file_path {
                    self.local_index.get_member_deprecated(&type_name, prop_name)
                } else {
                    self.cache
                        .get_or_load(Path::new(&decl_file))
                        .and_then(|i| i.get_member_deprecated(&type_name, prop_name))
                };
                if let Some(meta) = dep {
                    self.record_hit(span_start, raw_symbol, meta);
                    return;
                }
            }

            // Variable instance access: `const x = new OldClass(); x.oldMethod();`
            if let Some((decl_file, type_name)) = self.var_types.get(obj_name).cloned() {
                let dep = if decl_file == self.file_path {
                    self.local_index.get_member_deprecated(&type_name, prop_name)
                } else {
                    self.cache
                        .get_or_load(Path::new(&decl_file))
                        .and_then(|i| i.get_member_deprecated(&type_name, prop_name))
                };
                if let Some(meta) = dep {
                    self.record_hit(span_start, raw_symbol, meta);
                }
            }
        }

        fn extract_type_name(ty: &TSType<'_>) -> Option<String> {
            match ty {
                TSType::TSTypeReference(tr) => {
                    if let TSTypeName::IdentifierReference(id) = &tr.type_name {
                        Some(id.name.to_string())
                    } else {
                        None
                    }
                }
                _ => None,
            }
        }
    }

    impl<'a> Visit<'a> for UsageVisitor<'a> {
        fn visit_import_declaration(&mut self, _it: &oxc_ast::ast::ImportDeclaration<'a>) {
            // Do not flag import statement lines themselves — matches usage-focused checks
        }

        fn visit_variable_declarator(&mut self, it: &VariableDeclarator<'a>) {
            if let BindingPattern::BindingIdentifier(id) = &it.id {
                let mut inferred: Option<(String, String)> = None;
                if let Some(ann) = &it.type_annotation {
                    if let Some(tname) = Self::extract_type_name(&ann.type_annotation) {
                        inferred = self.resolve_type_origin(&tname);
                    }
                }
                if inferred.is_none() {
                    if let Some(Expression::NewExpression(ne)) = &it.init {
                        if let Expression::Identifier(cls_id) = &ne.callee {
                            inferred = self.resolve_type_origin(cls_id.name.as_str());
                        }
                    }
                }
                if let Some(origin) = inferred {
                    self.var_types.insert(id.name.to_string(), origin);
                }
            }
            walk::walk_variable_declarator(self, it);
        }

        fn visit_formal_parameter(&mut self, it: &oxc_ast::ast::FormalParameter<'a>) {
            if let BindingPattern::BindingIdentifier(id) = &it.pattern {
                if let Some(ann) = &it.type_annotation {
                    if let Some(tname) = Self::extract_type_name(&ann.type_annotation) {
                        if let Some(origin) = self.resolve_type_origin(&tname) {
                            self.var_types.insert(id.name.to_string(), origin);
                        }
                    }
                }
            }
            walk::walk_formal_parameter(self, it);
        }

        fn visit_class(&mut self, it: &Class<'a>) {
            let prev = self.current_class.take();
            if let Some(id) = &it.id {
                self.current_class = Some(id.name.to_string());
            }
            walk::walk_class(self, it);
            self.current_class = prev;
        }

        fn visit_identifier_reference(&mut self, it: &oxc_ast::ast::IdentifierReference<'a>) {
            if self.local_index.decl_spans.contains(&it.span.start) {
                return;
            }
            if let Some(meta) = self.lookup_identifier(it.name.as_str()) {
                self.record_hit(it.span.start, it.name.as_str(), meta);
            }
        }

        fn visit_static_member_expression(&mut self, it: &oxc_ast::ast::StaticMemberExpression<'a>) {
            let prop_name = it.property.name.as_str();
            let raw_start = it.span.start as usize;
            let raw_end = (it.span.end as usize).min(self.source.len());
            let raw_symbol = self.source.get(raw_start..raw_end).unwrap_or(prop_name).trim();

            match &it.object {
                Expression::Identifier(id) => {
                    self.check_member_access(id.name.as_str(), prop_name, it.span.start, raw_symbol);
                }
                Expression::ThisExpression(_) => {
                    self.check_member_access("this", prop_name, it.span.start, raw_symbol);
                }
                _ => {}
            }
            walk::walk_static_member_expression(self, it);
        }

        fn visit_ts_type_reference(&mut self, it: &oxc_ast::ast::TSTypeReference<'a>) {
            if let TSTypeName::IdentifierReference(id) = &it.type_name {
                if !self.local_index.decl_spans.contains(&id.span.start) {
                    if let Some(meta) = self.lookup_identifier(id.name.as_str()) {
                        self.record_hit(id.span.start, id.name.as_str(), meta);
                    }
                }
            }
            walk::walk_ts_type_reference(self, it);
        }

        fn visit_jsx_opening_element(&mut self, it: &oxc_ast::ast::JSXOpeningElement<'a>) {
            match &it.name {
                JSXElementName::IdentifierReference(id) => {
                    if let Some(meta) = self.lookup_identifier(id.name.as_str()) {
                        self.record_hit(id.span.start, id.name.as_str(), meta);
                    }
                }
                JSXElementName::MemberExpression(member) => {
                    if let JSXMemberExpressionObject::IdentifierReference(obj) = &member.object {
                        let prop = member.property.name.as_str();
                        let sym = format!("{}.{prop}", obj.name);
                        self.check_member_access(obj.name.as_str(), prop, member.span.start, &sym);
                    }
                }
                _ => {}
            }
            walk::walk_jsx_opening_element(self, it);
        }
    }

    let mut visitor = UsageVisitor {
        source,
        file_path,
        package_name,
        line_index,
        suppression,
        local_index,
        cache,
        resolver,
        imports: &imports,
        var_types: HashMap::new(),
        current_class: None,
        items: Vec::new(),
        seen_on_line: HashSet::new(),
        suppressed_count: 0,
    };
    visitor.visit_program(program);
    (visitor.items, visitor.suppressed_count)
}
