use crate::report::{LineIndex, UnusedItem};
use crate::suppression::CommentSuppressionMap;
use oxc_ast::ast::{
    ArrayPatternElement, BindingPattern, ClassElement, Declaration, ExportDeclaration,
    ExportNamedDeclaration, Expression, Function, FunctionType, ImportDeclaration,
    ImportDeclarationSpecifier, JSXElementName, JSXMemberExpressionObject, Program, Statement,
    TSTypeName, VariableDeclarator,
};
use oxc_ast_visit::{walk, Visit};
use oxc_semantic::Semantic;
use oxc_span::{GetSpan, Span};
use oxc_syntax::scope::ScopeFlags;
use oxc_syntax::symbol::SymbolFlags;
use std::collections::HashSet;

#[derive(Debug, Default)]
struct ExtraUsageCollector {
    /// Names explicitly referenced in type positions, JSX tags, exports, or ambient blocks.
    used_names: HashSet<String>,
    /// Spans of binding identifiers that are exported from the module.
    exported_names: HashSet<String>,
    /// Spans of identifiers exempt from unused checks (ambient/overload/interface params, rest siblings, enum members).
    exempt_spans: HashSet<u32>,
    /// Parameter binding spans (start byte offsets) so we classify `unused-parameter`.
    param_spans: HashSet<u32>,
    /// Import specifier binding spans (start byte offsets) so we classify `unused-import`.
    import_spans: HashSet<u32>,
    /// Whether JSX syntax exists in the file.
    has_jsx: bool,
    /// True when inside `declare ...` or type-only signatures without implementation bodies.
    in_ambient: bool,
}

impl ExtraUsageCollector {
    fn mark_pattern_spans(&mut self, pat: &BindingPattern<'_>, target_is_param: bool, exempt: bool) {
        match pat {
            BindingPattern::BindingIdentifier(id) => {
                let start = id.span.start;
                if target_is_param {
                    self.param_spans.insert(start);
                }
                if exempt {
                    self.exempt_spans.insert(start);
                }
            }
            BindingPattern::ObjectPattern(obj) => {
                let has_rest = obj.rest.is_some();
                for prop in &obj.properties {
                    // TypeScript ignores destructured properties that have a rest sibling (`const { a, ...rest } = x` and `fn({ a, ...rest })`)
                    let prop_exempt = exempt || has_rest;
                    self.mark_pattern_spans(&prop.value, target_is_param, prop_exempt);
                }
                if let Some(rest) = &obj.rest {
                    self.mark_pattern_spans(&rest.argument, target_is_param, exempt);
                }
            }
            BindingPattern::ArrayPattern(arr) => {
                for elem in &arr.elements {
                    match elem {
                        ArrayPatternElement::Elision(_) => {}
                        ArrayPatternElement::BindingIdentifier(id) => {
                            let start = id.span.start;
                            if target_is_param {
                                self.param_spans.insert(start);
                            }
                            if exempt {
                                self.exempt_spans.insert(start);
                            }
                        }
                        ArrayPatternElement::ObjectPattern(obj) => {
                            let has_rest = obj.rest.is_some();
                            for prop in &obj.properties {
                                let prop_exempt = exempt || has_rest;
                                self.mark_pattern_spans(&prop.value, target_is_param, prop_exempt);
                            }
                            if let Some(rest) = &obj.rest {
                                self.mark_pattern_spans(&rest.argument, target_is_param, exempt);
                            }
                        }
                        ArrayPatternElement::ArrayPattern(inner) => {
                            self.mark_array_pattern_spans(inner, target_is_param, exempt);
                        }
                        ArrayPatternElement::AssignmentPattern(assign) => {
                            self.mark_pattern_spans(&assign.left, target_is_param, exempt);
                        }
                    }
                }
                if let Some(rest) = &arr.rest {
                    self.mark_pattern_spans(&rest.argument, target_is_param, exempt);
                }
            }
            BindingPattern::AssignmentPattern(assign) => {
                self.mark_pattern_spans(&assign.left, target_is_param, exempt);
            }
        }
    }

    fn mark_array_pattern_spans(
        &mut self,
        arr: &oxc_ast::ast::ArrayPattern<'_>,
        target_is_param: bool,
        exempt: bool,
    ) {
        for elem in &arr.elements {
            match elem {
                ArrayPatternElement::Elision(_) => {}
                ArrayPatternElement::BindingIdentifier(id) => {
                    let start = id.span.start;
                    if target_is_param {
                        self.param_spans.insert(start);
                    }
                    if exempt {
                        self.exempt_spans.insert(start);
                    }
                }
                ArrayPatternElement::ObjectPattern(obj) => {
                    let has_rest = obj.rest.is_some();
                    for prop in &obj.properties {
                        let prop_exempt = exempt || has_rest;
                        self.mark_pattern_spans(&prop.value, target_is_param, prop_exempt);
                    }
                    if let Some(rest) = &obj.rest {
                        self.mark_pattern_spans(&rest.argument, target_is_param, exempt);
                    }
                }
                ArrayPatternElement::ArrayPattern(inner) => {
                    self.mark_array_pattern_spans(inner, target_is_param, exempt);
                }
                ArrayPatternElement::AssignmentPattern(assign) => {
                    self.mark_pattern_spans(&assign.left, target_is_param, exempt);
                }
            }
        }
        if let Some(rest) = &arr.rest {
            self.mark_pattern_spans(&rest.argument, target_is_param, exempt);
        }
    }

    fn mark_exported_decl(&mut self, decl: &Declaration<'_>) {
        match decl {
            Declaration::VariableDeclaration(vd) => {
                for d in &vd.declarations {
                    self.collect_pattern_names(&d.id, true);
                }
            }
            Declaration::FunctionDeclaration(f) => {
                if let Some(id) = &f.id {
                    self.exported_names.insert(id.name.to_string());
                }
            }
            Declaration::ClassDeclaration(c) => {
                if let Some(id) = &c.id {
                    self.exported_names.insert(id.name.to_string());
                }
            }
            Declaration::TSTypeAliasDeclaration(t) => {
                self.exported_names.insert(t.id.name.to_string());
            }
            Declaration::TSInterfaceDeclaration(i) => {
                self.exported_names.insert(i.id.name.to_string());
            }
            Declaration::TSEnumDeclaration(e) => {
                self.exported_names.insert(e.id.name.to_string());
            }
            Declaration::TSNamespaceDeclaration(m) => {
                self.exported_names.insert(m.id.name.to_string());
            }
            Declaration::TSImportEqualsDeclaration(ie) => {
                self.exported_names.insert(ie.id.name.to_string());
            }
            _ => {}
        }
    }

    fn collect_pattern_names(&mut self, pat: &BindingPattern<'_>, as_export: bool) {
        match pat {
            BindingPattern::BindingIdentifier(id) => {
                if as_export {
                    self.exported_names.insert(id.name.to_string());
                }
            }
            BindingPattern::ObjectPattern(obj) => {
                for prop in &obj.properties {
                    self.collect_pattern_names(&prop.value, as_export);
                }
                if let Some(rest) = &obj.rest {
                    self.collect_pattern_names(&rest.argument, as_export);
                }
            }
            BindingPattern::ArrayPattern(arr) => {
                self.collect_array_pattern_names(arr, as_export);
            }
            BindingPattern::AssignmentPattern(assign) => {
                self.collect_pattern_names(&assign.left, as_export);
            }
        }
    }

    fn collect_array_pattern_names(
        &mut self,
        arr: &oxc_ast::ast::ArrayPattern<'_>,
        as_export: bool,
    ) {
        for elem in &arr.elements {
            match elem {
                ArrayPatternElement::Elision(_) => {}
                ArrayPatternElement::BindingIdentifier(id) => {
                    if as_export {
                        self.exported_names.insert(id.name.to_string());
                    }
                }
                ArrayPatternElement::ObjectPattern(obj) => {
                    for prop in &obj.properties {
                        self.collect_pattern_names(&prop.value, as_export);
                    }
                    if let Some(rest) = &obj.rest {
                        self.collect_pattern_names(&rest.argument, as_export);
                    }
                }
                ArrayPatternElement::ArrayPattern(inner) => {
                    self.collect_array_pattern_names(inner, as_export);
                }
                ArrayPatternElement::AssignmentPattern(assign) => {
                    self.collect_pattern_names(&assign.left, as_export);
                }
            }
        }
        if let Some(rest) = &arr.rest {
            self.collect_pattern_names(&rest.argument, as_export);
        }
    }

    fn record_ts_type_name(&mut self, name: &TSTypeName<'_>) {
        match name {
            TSTypeName::IdentifierReference(id) => {
                self.used_names.insert(id.name.to_string());
            }
            TSTypeName::QualifiedName(q) => {
                self.record_ts_type_name(&q.left);
            }
            TSTypeName::ThisExpression(_) => {}
        }
    }

    fn record_jsx_name(&mut self, name: &JSXElementName<'_>) {
        match name {
            JSXElementName::Identifier(id) => {
                self.used_names.insert(id.name.to_string());
            }
            JSXElementName::IdentifierReference(id) => {
                self.used_names.insert(id.name.to_string());
            }
            JSXElementName::MemberExpression(member) => {
                let mut obj = &member.object;
                loop {
                    match obj {
                        JSXMemberExpressionObject::IdentifierReference(id) => {
                            self.used_names.insert(id.name.to_string());
                            break;
                        }
                        JSXMemberExpressionObject::MemberExpression(inner) => {
                            obj = &inner.object;
                        }
                        JSXMemberExpressionObject::ThisExpression(_) => break,
                    }
                }
            }
            JSXElementName::NamespacedName(_) | JSXElementName::ThisExpression(_) => {}
        }
    }
}

impl<'a> Visit<'a> for ExtraUsageCollector {
    fn visit_import_declaration(&mut self, it: &ImportDeclaration<'a>) {
        if let Some(specs) = &it.specifiers {
            for spec in specs {
                match spec {
                    ImportDeclarationSpecifier::ImportSpecifier(s) => {
                        self.import_spans.insert(s.local.span.start);
                    }
                    ImportDeclarationSpecifier::ImportDefaultSpecifier(s) => {
                        self.import_spans.insert(s.local.span.start);
                    }
                    ImportDeclarationSpecifier::ImportNamespaceSpecifier(s) => {
                        self.import_spans.insert(s.local.span.start);
                    }
                }
            }
        }
    }

    fn visit_export_declaration(&mut self, it: &ExportDeclaration<'a>) {
        self.mark_exported_decl(&it.declaration);
        walk::walk_export_declaration(self, it);
    }

    fn visit_export_named_declaration(&mut self, it: &ExportNamedDeclaration<'a>) {
        for spec in &it.specifiers {
            let local_name = spec.local.name();
            self.exported_names.insert(local_name.to_string());
            self.used_names.insert(local_name.to_string());
        }
        walk::walk_export_named_declaration(self, it);
    }

    fn visit_export_default_declaration(&mut self, it: &oxc_ast::ast::ExportDefaultDeclaration<'a>) {
        match &it.declaration {
            oxc_ast::ast::ExportDefaultDeclarationKind::FunctionDeclaration(f) => {
                if let Some(id) = &f.id {
                    self.exported_names.insert(id.name.to_string());
                }
            }
            oxc_ast::ast::ExportDefaultDeclarationKind::ClassDeclaration(c) => {
                if let Some(id) = &c.id {
                    self.exported_names.insert(id.name.to_string());
                }
            }
            oxc_ast::ast::ExportDefaultDeclarationKind::TSInterfaceDeclaration(i) => {
                self.exported_names.insert(i.id.name.to_string());
            }
            _ => {
                if let Some(Expression::Identifier(id)) = it.declaration.as_expression() {
                    self.used_names.insert(id.name.to_string());
                    self.exported_names.insert(id.name.to_string());
                }
            }
        }
        walk::walk_export_default_declaration(self, it);
    }

    fn visit_variable_declarator(&mut self, it: &VariableDeclarator<'a>) {
        self.mark_pattern_spans(&it.id, false, self.in_ambient);
        walk::walk_variable_declarator(self, it);
    }

    fn visit_function(&mut self, it: &Function<'a>, flags: ScopeFlags) {
        // TypeScript never reports the internal name of a FunctionExpression as unused
        if it.r#type == FunctionType::FunctionExpression {
            if let Some(id) = &it.id {
                self.exempt_spans.insert(id.span.start);
            }
        }
        let is_bodyless = it.body.is_none()
            || it.declare
            || matches!(
                it.r#type,
                FunctionType::TSDeclareFunction | FunctionType::TSEmptyBodyFunctionExpression
            );
        let exempt_params = self.in_ambient || is_bodyless;
        for param in &it.params.items {
            self.mark_pattern_spans(&param.pattern, true, exempt_params);
        }
        if let Some(rest) = &it.params.rest {
            self.mark_pattern_spans(&rest.rest.argument, true, exempt_params);
        }

        let prev_ambient = self.in_ambient;
        if it.declare {
            self.in_ambient = true;
        }
        walk::walk_function(self, it, flags);
        self.in_ambient = prev_ambient;
    }

    fn visit_arrow_function_expression(&mut self, it: &oxc_ast::ast::ArrowFunctionExpression<'a>) {
        for param in &it.params.items {
            self.mark_pattern_spans(&param.pattern, true, self.in_ambient);
        }
        if let Some(rest) = &it.params.rest {
            self.mark_pattern_spans(&rest.rest.argument, true, self.in_ambient);
        }
        walk::walk_arrow_function_expression(self, it);
    }

    fn visit_ts_function_type(&mut self, it: &oxc_ast::ast::TSFunctionType<'a>) {
        for param in &it.params.items {
            self.mark_pattern_spans(&param.pattern, true, true);
        }
        if let Some(rest) = &it.params.rest {
            self.mark_pattern_spans(&rest.rest.argument, true, true);
        }
        walk::walk_ts_function_type(self, it);
    }

    fn visit_ts_constructor_type(&mut self, it: &oxc_ast::ast::TSConstructorType<'a>) {
        for param in &it.params.items {
            self.mark_pattern_spans(&param.pattern, true, true);
        }
        if let Some(rest) = &it.params.rest {
            self.mark_pattern_spans(&rest.rest.argument, true, true);
        }
        walk::walk_ts_constructor_type(self, it);
    }

    fn visit_ts_method_signature(&mut self, it: &oxc_ast::ast::TSMethodSignature<'a>) {
        for param in &it.params.items {
            self.mark_pattern_spans(&param.pattern, true, true);
        }
        if let Some(rest) = &it.params.rest {
            self.mark_pattern_spans(&rest.rest.argument, true, true);
        }
        walk::walk_ts_method_signature(self, it);
    }

    fn visit_ts_call_signature_declaration(&mut self, it: &oxc_ast::ast::TSCallSignatureDeclaration<'a>) {
        for param in &it.params.items {
            self.mark_pattern_spans(&param.pattern, true, true);
        }
        if let Some(rest) = &it.params.rest {
            self.mark_pattern_spans(&rest.rest.argument, true, true);
        }
        walk::walk_ts_call_signature_declaration(self, it);
    }

    fn visit_ts_construct_signature_declaration(&mut self, it: &oxc_ast::ast::TSConstructSignatureDeclaration<'a>) {
        for param in &it.params.items {
            self.mark_pattern_spans(&param.pattern, true, true);
        }
        if let Some(rest) = &it.params.rest {
            self.mark_pattern_spans(&rest.rest.argument, true, true);
        }
        walk::walk_ts_construct_signature_declaration(self, it);
    }

    fn visit_class(&mut self, it: &oxc_ast::ast::Class<'a>) {
        // TypeScript never reports the internal name of a ClassExpression as unused
        if it.r#type == oxc_ast::ast::ClassType::ClassExpression {
            if let Some(id) = &it.id {
                self.exempt_spans.insert(id.span.start);
            }
        }
        let prev = self.in_ambient;
        if it.declare {
            self.in_ambient = true;
        }
        for elem in &it.body.body {
            if let ClassElement::MethodDefinition(m) = elem {
                // Parameter properties (`constructor(public x: string)`) are never unused
                for param in &m.value.params.items {
                    if param.accessibility.is_some() || param.r#override || param.readonly {
                        self.mark_pattern_spans(&param.pattern, true, true);
                    }
                }
            }
        }
        walk::walk_class(self, it);
        self.in_ambient = prev;
    }

    fn visit_ts_namespace_declaration(&mut self, it: &oxc_ast::ast::TSNamespaceDeclaration<'a>) {
        let prev = self.in_ambient;
        if it.declare {
            self.in_ambient = true;
            self.exempt_spans.insert(it.id.span.start);
        }
        walk::walk_ts_namespace_declaration(self, it);
        self.in_ambient = prev;
    }

    fn visit_ts_interface_declaration(&mut self, it: &oxc_ast::ast::TSInterfaceDeclaration<'a>) {
        if self.in_ambient || it.declare {
            self.exempt_spans.insert(it.id.span.start);
        }
        walk::walk_ts_interface_declaration(self, it);
    }

    fn visit_ts_type_alias_declaration(&mut self, it: &oxc_ast::ast::TSTypeAliasDeclaration<'a>) {
        if self.in_ambient || it.declare {
            self.exempt_spans.insert(it.id.span.start);
        }
        walk::walk_ts_type_alias_declaration(self, it);
    }

    fn visit_ts_type_reference(&mut self, it: &oxc_ast::ast::TSTypeReference<'a>) {
        self.record_ts_type_name(&it.type_name);
        walk::walk_ts_type_reference(self, it);
    }

    fn visit_ts_type_query(&mut self, it: &oxc_ast::ast::TSTypeQuery<'a>) {
        match &it.expr_name {
            oxc_ast::ast::TSTypeQueryExprName::IdentifierReference(id) => {
                self.used_names.insert(id.name.to_string());
            }
            oxc_ast::ast::TSTypeQueryExprName::QualifiedName(q) => {
                let mut left = &q.left;
                loop {
                    match left {
                        TSTypeName::IdentifierReference(id) => {
                            self.used_names.insert(id.name.to_string());
                            break;
                        }
                        TSTypeName::QualifiedName(inner) => {
                            left = &inner.left;
                        }
                        TSTypeName::ThisExpression(_) => break,
                    }
                }
            }
            oxc_ast::ast::TSTypeQueryExprName::ThisExpression(_)
            | oxc_ast::ast::TSTypeQueryExprName::TSImportType(_) => {}
        }
        walk::walk_ts_type_query(self, it);
    }

    fn visit_jsx_opening_element(&mut self, it: &oxc_ast::ast::JSXOpeningElement<'a>) {
        self.has_jsx = true;
        self.record_jsx_name(&it.name);
        walk::walk_jsx_opening_element(self, it);
    }

    fn visit_jsx_fragment(&mut self, it: &oxc_ast::ast::JSXFragment<'a>) {
        self.has_jsx = true;
        walk::walk_jsx_fragment(self, it);
    }

    fn visit_statement(&mut self, it: &Statement<'a>) {
        if let Statement::TSGlobalDeclaration(g) = it {
            let prev = self.in_ambient;
            self.in_ambient = true;
            walk::walk_ts_global_declaration(self, g);
            self.in_ambient = prev;
            return;
        }
        walk::walk_statement(self, it);
    }

    fn visit_catch_parameter(&mut self, it: &oxc_ast::ast::CatchParameter<'a>) {
        // TypeScript allows unused catch binding variables by default in noUnusedLocals
        self.mark_pattern_spans(&it.pattern, false, true);
        walk::walk_catch_parameter(self, it);
    }

    fn visit_ts_interface_heritage(&mut self, it: &oxc_ast::ast::TSInterfaceHeritage<'a>) {
        self.record_ts_type_name(&it.type_name);
        walk::walk_ts_interface_heritage(self, it);
    }
}

fn is_self_only_reference(ref_span: Span, decl_span: Span) -> bool {
    ref_span.start == decl_span.start && ref_span.end == decl_span.end
}

pub fn check_unused(
    program: &Program<'_>,
    semantic: &Semantic<'_>,
    source: &str,
    file_path: &str,
    package_name: &str,
    line_index: &LineIndex,
    suppression: &CommentSuppressionMap,
    jsx_mode: Option<&str>,
) -> (Vec<UnusedItem>, u32) {
    let mut collector = ExtraUsageCollector::default();
    collector.visit_program(program);

    let classic_jsx = matches!(
        jsx_mode,
        Some("react") | Some("preserve") | Some("react-native")
    );
    if classic_jsx && collector.has_jsx {
        collector.used_names.insert("React".to_string());
    }

    let scoping = semantic.scoping();
    let root_scope = scoping.root_scope_id();

    let mut items = Vec::new();
    let mut suppressed_count = 0;
    let mut seen_locs: HashSet<(u32, u32, String)> = HashSet::new();

    for sym_id in scoping.symbol_ids() {
        let name = scoping.symbol_name(sym_id);
        if name.starts_with('_') || name == "this" || name == "arguments" {
            continue;
        }

        let span = scoping.symbol_span(sym_id);
        if collector.exempt_spans.contains(&span.start) {
            continue;
        }

        let flags = scoping.symbol_flags(sym_id);
        // Never flag enum members, type parameters, ambient modules, or declaration-merged global bindings
        if flags.intersects(
            SymbolFlags::EnumMember
                | SymbolFlags::TypeParameter
                | SymbolFlags::CatchVariable
                | SymbolFlags::Ambient,
        ) {
            continue;
        }

        // Skip top-level exported symbols
        if scoping.symbol_scope_id(sym_id) == root_scope && collector.exported_names.contains(name)
        {
            continue;
        }

        // Skip if referenced in type space, JSX tags, or re-exports
        if collector.used_names.contains(name) {
            // Double check: only exempt root/type/import/class/func/enum symbols by name when non-shadowed,
            // OR any variable referenced explicitly in typeof / type-space.
            let is_type_or_import_or_top = scoping.symbol_scope_id(sym_id) == root_scope
                || flags.intersects(
                    SymbolFlags::Import
                        | SymbolFlags::TypeImport
                        | SymbolFlags::TypeAlias
                        | SymbolFlags::Interface
                        | SymbolFlags::Class
                        | SymbolFlags::Function
                        | SymbolFlags::RegularEnum
                        | SymbolFlags::ConstEnum,
                );
            if is_type_or_import_or_top {
                continue;
            }
        }

        // Check resolved semantic references (value + type + write? Write-only counts as unused in TS except param!)
        let nodes = semantic.nodes();
        let has_real_ref = scoping.get_resolved_references(sym_id).any(|r| {
            let ref_span = nodes.get_node(r.node_id()).kind().span();
            if is_self_only_reference(ref_span, span) {
                return false;
            }
            r.is_read() || r.is_type()
        });

        if has_real_ref {
            continue;
        }

        // TypeScript doesn't warn on `declare global` or ambient `.d.ts` symbols
        let is_import = collector.import_spans.contains(&span.start)
            || flags.intersects(SymbolFlags::Import | SymbolFlags::TypeImport);
        let is_param = collector.param_spans.contains(&span.start);

        let (line, column) = line_index.line_col(source, span.start as usize);
        if suppression.is_suppressed(line, "unused") {
            suppressed_count += 1;
            continue;
        }

        let item_type = if is_import {
            "unused-import"
        } else if is_param {
            "unused-parameter"
        } else {
            "unused-variable"
        };

        let key = (line, column, name.to_string());
        if !seen_locs.insert(key) {
            continue;
        }

        let message = format!("'{name}' is declared but its value is never read.");
        let suggested_fix = if is_import {
            format!("Remove unused import '{name}'")
        } else {
            format!("Prefix with underscore '_{name}' or remove")
        };

        items.push(UnusedItem {
            file: file_path.to_string(),
            line,
            column,
            name: name.to_string(),
            item_type: item_type.to_string(),
            message,
            package: package_name.to_string(),
            suggested_fix: Some(suggested_fix),
        });
    }

    items.sort_by_key(|it| (it.line, it.column));
    (items, suppressed_count)
}
