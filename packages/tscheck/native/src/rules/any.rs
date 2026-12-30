use crate::report::{AnyTypeUsage, LineIndex};
use crate::suppression::CommentSuppressionMap;
use oxc_ast::ast::{
    BindingPattern, FormalParameter, Function, Program, PropertyDefinition, PropertyKey,
    TSAsExpression, TSMethodSignature, TSPropertySignature, TSType, TSTypeAssertion,
    TSTypeParameterInstantiation, VariableDeclarator,
};
use oxc_ast_visit::{walk, Visit};
use oxc_span::GetSpan;
use oxc_syntax::scope::ScopeFlags;

fn binding_pattern_label(pat: &BindingPattern<'_>, source: &str) -> String {
    let span = pat.span();
    let start = span.start as usize;
    let end = (span.end as usize).min(source.len());
    source.get(start..end).unwrap_or("").trim().to_string()
}

fn property_key_label(key: &PropertyKey<'_>, source: &str) -> String {
    let span = key.span();
    let start = span.start as usize;
    let end = (span.end as usize).min(source.len());
    source.get(start..end).unwrap_or("").trim().to_string()
}

struct AnyVisitor<'a> {
    source: &'a str,
    file_path: &'a str,
    package_name: &'a str,
    line_index: &'a LineIndex,
    suppression: &'a CommentSuppressionMap,
    context_stack: Vec<String>,
    items: Vec<AnyTypeUsage>,
    suppressed_count: u32,
}

impl<'a> Visit<'a> for AnyVisitor<'a> {
    fn visit_variable_declarator(&mut self, it: &VariableDeclarator<'a>) {
        // Only the binding type annotation gets variable '<name>' context
        self.visit_binding_pattern(&it.id);
        let name = binding_pattern_label(&it.id, self.source);
        self.context_stack.push(format!("variable '{name}'"));
        if let Some(ty) = &it.type_annotation {
            self.visit_ts_type_annotation(ty);
        }
        self.context_stack.pop();
        if let Some(init) = &it.init {
            self.visit_expression(init);
        }
    }

    fn visit_formal_parameter(&mut self, it: &FormalParameter<'a>) {
        for dec in &it.decorators {
            self.visit_decorator(dec);
        }
        let name = binding_pattern_label(&it.pattern, self.source);
        self.context_stack.push(format!("parameter '{name}'"));
        if let Some(ty) = &it.type_annotation {
            self.visit_ts_type_annotation(ty);
        }
        self.context_stack.pop();
        self.visit_binding_pattern(&it.pattern);
        if let Some(init) = &it.initializer {
            self.visit_expression(init);
        }
    }

    fn visit_property_definition(&mut self, it: &PropertyDefinition<'a>) {
        for dec in &it.decorators {
            self.visit_decorator(dec);
        }
        self.visit_property_key(&it.key);
        let name = property_key_label(&it.key, self.source);
        self.context_stack.push(format!("property '{name}'"));
        if let Some(ty) = &it.type_annotation {
            self.visit_ts_type_annotation(ty);
        }
        self.context_stack.pop();
        if let Some(val) = &it.value {
            self.visit_expression(val);
        }
    }

    fn visit_ts_property_signature(&mut self, it: &TSPropertySignature<'a>) {
        self.visit_property_key(&it.key);
        let name = property_key_label(&it.key, self.source);
        self.context_stack.push(format!("property '{name}'"));
        if let Some(ty) = &it.type_annotation {
            self.visit_ts_type_annotation(ty);
        }
        self.context_stack.pop();
    }

    fn visit_function(&mut self, it: &Function<'a>, _flags: ScopeFlags) {
        if let Some(id) = &it.id {
            self.visit_binding_identifier(id);
        }
        if let Some(tp) = &it.type_parameters {
            self.visit_ts_type_parameter_declaration(tp);
        }
        if let Some(this_param) = &it.this_param {
            self.visit_ts_this_parameter(this_param);
        }
        self.visit_formal_parameters(&it.params);
        if let Some(ret) = &it.return_type {
            self.context_stack.push("return type".to_string());
            self.visit_ts_type_annotation(ret);
            self.context_stack.pop();
        }
        if let Some(body) = &it.body {
            self.visit_function_body(body);
        }
    }

    fn visit_ts_method_signature(&mut self, it: &TSMethodSignature<'a>) {
        self.visit_property_key(&it.key);
        if let Some(tp) = &it.type_parameters {
            self.visit_ts_type_parameter_declaration(tp);
        }
        if let Some(this_param) = &it.this_param {
            self.visit_ts_this_parameter(this_param);
        }
        self.visit_formal_parameters(&it.params);
        if let Some(ret) = &it.return_type {
            self.context_stack.push("return type".to_string());
            self.visit_ts_type_annotation(ret);
            self.context_stack.pop();
        }
    }

    fn visit_ts_as_expression(&mut self, it: &TSAsExpression<'a>) {
        self.visit_expression(&it.expression);
        self.context_stack.push("type assertion (as any)".to_string());
        self.visit_ts_type(&it.type_annotation);
        self.context_stack.pop();
    }

    fn visit_ts_type_assertion(&mut self, it: &TSTypeAssertion<'a>) {
        self.context_stack.push("type assertion (as any)".to_string());
        self.visit_ts_type(&it.type_annotation);
        self.context_stack.pop();
        self.visit_expression(&it.expression);
    }

    fn visit_ts_type_parameter_instantiation(&mut self, it: &TSTypeParameterInstantiation<'a>) {
        self.context_stack.push("generic type argument".to_string());
        walk::walk_ts_type_parameter_instantiation(self, it);
        self.context_stack.pop();
    }

    fn visit_ts_type(&mut self, it: &TSType<'a>) {
        if let TSType::TSAnyKeyword(kw) = it {
            let start = kw.span.start as usize;
            let (line, column) = self.line_index.line_col(self.source, start);
            if self.suppression.is_suppressed(line, "noExplicitAny") {
                self.suppressed_count += 1;
            } else {
                let context = self
                    .context_stack
                    .last()
                    .cloned()
                    .unwrap_or_else(|| "any type annotation".to_string());
                let code_snippet = self.line_index.line_snippet(self.source, start);
                self.items.push(AnyTypeUsage {
                    file: self.file_path.to_string(),
                    line,
                    column,
                    context,
                    code_snippet,
                    package: self.package_name.to_string(),
                    suggested_fix: Some(
                        "Specify a concrete type interface or 'unknown' instead of 'any'"
                            .to_string(),
                    ),
                });
            }
            return;
        }
        walk::walk_ts_type(self, it);
    }
}

pub fn check_explicit_any(
    program: &Program<'_>,
    source: &str,
    file_path: &str,
    package_name: &str,
    line_index: &LineIndex,
    suppression: &CommentSuppressionMap,
) -> (Vec<AnyTypeUsage>, u32) {
    let mut visitor = AnyVisitor {
        source,
        file_path,
        package_name,
        line_index,
        suppression,
        context_stack: Vec::new(),
        items: Vec::new(),
        suppressed_count: 0,
    };
    visitor.visit_program(program);
    (visitor.items, visitor.suppressed_count)
}
