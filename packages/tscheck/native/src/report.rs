use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AuditRulesInput {
    pub deprecated: Option<bool>,
    pub unused: Option<bool>,
    pub no_explicit_any: Option<bool>,
    pub circular: Option<bool>,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AuditConfigInput {
    pub root_dir: Option<String>,
    pub workspaces: Option<Vec<String>>,
    pub exclude: Option<Vec<String>>,
    pub rules: Option<AuditRulesInput>,
    pub tsconfig_name: Option<String>,
    pub git_target_files: Option<Vec<String>>,
    pub version: Option<String>,
    pub timestamp: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInfo {
    pub name: String,
    pub tsconfig: String,
    pub root_dir: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub target_files: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct DeprecatedUsage {
    pub file: String,
    pub line: u32,
    pub column: u32,
    pub symbol: String,
    pub reason: String,
    pub code_snippet: String,
    pub package: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub origin: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub suggested_fix: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct UnusedItem {
    pub file: String,
    pub line: u32,
    pub column: u32,
    pub name: String,
    #[serde(rename = "type")]
    pub item_type: String,
    pub message: String,
    pub package: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub suggested_fix: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AnyTypeUsage {
    pub file: String,
    pub line: u32,
    pub column: u32,
    pub context: String,
    pub code_snippet: String,
    pub package: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub suggested_fix: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct CircularDependency {
    pub package: String,
    pub file: String,
    pub line: u32,
    pub column: u32,
    pub cycle: Vec<String>,
    pub code_snippet: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub suggested_fix: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ParseError {
    pub file: String,
    pub line: u32,
    pub column: u32,
    pub message: String,
    pub package: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WorkspaceScanResult {
    pub name: String,
    pub tsconfig: String,
    pub files_scanned: u32,
    pub deprecated_count: u32,
    pub unused_count: u32,
    pub any_count: u32,
    pub circular_count: u32,
    #[serde(default)]
    pub parse_errors_count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AuditSummary {
    pub total_deprecated_usages: u32,
    pub total_unused_items: u32,
    pub total_any_usages: u32,
    pub total_circular_dependencies: u32,
    #[serde(default)]
    pub total_parse_errors: u32,
    pub suppressed_count: u32,
    pub fixed_count: u32,
    pub files_scanned: u32,
    pub clean_files_count: u32,
    pub workspaces_scanned: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditReport {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub version: Option<String>,
    pub timestamp: String,
    pub duration_ms: u64,
    pub summary: AuditSummary,
    pub deprecated_usages: Vec<DeprecatedUsage>,
    pub unused_items: Vec<UnusedItem>,
    pub any_usages: Vec<AnyTypeUsage>,
    pub circular_dependencies: Vec<CircularDependency>,
    #[serde(default)]
    pub parse_errors: Vec<ParseError>,
    pub workspaces: Vec<WorkspaceScanResult>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "type", rename_all = "kebab-case")]
pub enum ProgressEvent {
    Start {
        #[serde(rename = "totalWorkspaces")]
        total_workspaces: u32,
        #[serde(rename = "completedWorkspaces")]
        completed_workspaces: u32,
    },
    WorkspaceStart {
        workspace: WorkspaceScanResult,
        #[serde(rename = "totalWorkspaces")]
        total_workspaces: u32,
        #[serde(rename = "completedWorkspaces")]
        completed_workspaces: u32,
    },
    FileProgress {
        #[serde(rename = "workspaceName")]
        workspace_name: String,
        #[serde(rename = "currentFile")]
        current_file: String,
        #[serde(rename = "fileIndex")]
        file_index: u32,
        #[serde(rename = "totalFiles")]
        total_files: u32,
        phase: String,
    },
    Log {
        message: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        level: Option<String>,
    },
    WorkspaceDone {
        workspace: WorkspaceScanResult,
        #[serde(rename = "totalWorkspaces")]
        total_workspaces: u32,
        #[serde(rename = "completedWorkspaces")]
        completed_workspaces: u32,
    },
    Complete {
        report: AuditReport,
    },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CircularResult {
    pub circular_dependencies: Vec<CircularDependency>,
    pub suppressed_count: u32,
}

#[derive(Debug, Clone)]
pub struct LineIndex {
    line_starts: Vec<usize>,
}

impl LineIndex {
    pub fn new(text: &str) -> Self {
        let mut line_starts = vec![0];
        for (idx, b) in text.bytes().enumerate() {
            if b == b'\n' {
                line_starts.push(idx + 1);
            }
        }
        Self { line_starts }
    }

    /// Returns 1-indexed (line, column) using UTF-16 code unit offset within the line
    /// to match TypeScript `getLineAndCharacterOfPosition`.
    pub fn line_col(&self, text: &str, byte_offset: usize) -> (u32, u32) {
        let clamped = byte_offset.min(text.len());
        let line_idx = match self.line_starts.binary_search(&clamped) {
            Ok(i) => i,
            Err(i) => i.saturating_sub(1),
        };
        let start = self.line_starts[line_idx];
        let col_utf16 = text[start..clamped].encode_utf16().count();
        ((line_idx + 1) as u32, (col_utf16 + 1) as u32)
    }

    /// Returns trimmed text of the 1-indexed line containing `byte_offset`.
    pub fn line_snippet(&self, text: &str, byte_offset: usize) -> String {
        let clamped = byte_offset.min(text.len());
        let line_idx = match self.line_starts.binary_search(&clamped) {
            Ok(i) => i,
            Err(i) => i.saturating_sub(1),
        };
        let start = self.line_starts[line_idx];
        let end = if line_idx + 1 < self.line_starts.len() {
            let next_start = self.line_starts[line_idx + 1];
            let raw = &text[start..next_start];
            start + raw.trim_end_matches(&['\r', '\n'][..]).len()
        } else {
            text.len()
        };
        text[start..end].trim().to_string()
    }
}

pub type SuppressionMapDict = HashMap<String, Vec<String>>;
