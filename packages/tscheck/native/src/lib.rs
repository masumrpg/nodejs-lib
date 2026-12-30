pub mod engine;
pub mod report;
pub mod rules;
pub mod suppression;
pub mod walk;

use napi::bindgen_prelude::*;
use napi::threadsafe_function::{ThreadsafeFunction, ThreadsafeFunctionCallMode};
use napi_derive::napi;
use std::collections::HashMap;
use std::path::Path;

pub struct RunAuditTask {
    config_json: String,
    on_progress: Option<ThreadsafeFunction<String>>,
}

#[napi]
impl Task for RunAuditTask {
    type Output = String;
    type JsValue = String;

    fn compute(&mut self) -> Result<Self::Output> {
        let config: report::AuditConfigInput = serde_json::from_str(&self.config_json)
            .map_err(|e| Error::from_reason(format!("Invalid audit config JSON: {e}")))?;

        let report = engine::execute_audit(&config, |event| {
            if let Some(tsfn) = &self.on_progress {
                if let Ok(payload) = serde_json::to_string(&event) {
                    let _ = tsfn.call(Ok(payload), ThreadsafeFunctionCallMode::NonBlocking);
                }
            }
        });

        serde_json::to_string(&report)
            .map_err(|e| Error::from_reason(format!("Failed to serialize AuditReport: {e}")))
    }

    fn resolve(&mut self, _env: Env, output: Self::Output) -> Result<Self::JsValue> {
        Ok(output)
    }
}

#[napi]
pub fn run_audit(
    config_json: String,
    on_progress: Option<ThreadsafeFunction<String>>,
) -> AsyncTask<RunAuditTask> {
    AsyncTask::new(RunAuditTask {
        config_json,
        on_progress,
    })
}

#[napi]
pub fn discover_projects_native(config_json: String) -> Result<String> {
    let config: report::AuditConfigInput = serde_json::from_str(&config_json)
        .map_err(|e| Error::from_reason(format!("Invalid config JSON: {e}")))?;
    let projects = walk::discover_projects(&config);
    serde_json::to_string(&projects)
        .map_err(|e| Error::from_reason(format!("Failed to serialize projects: {e}")))
}

#[napi]
pub fn check_circular_native(
    files: Vec<String>,
    workspace_name: String,
    tsconfig_path: Option<String>,
    suppressions_json: Option<String>,
) -> Result<String> {
    let custom_suppressions: Option<HashMap<String, String>> = match suppressions_json {
        Some(raw) if !raw.is_empty() => Some(
            serde_json::from_str(&raw)
                .map_err(|e| Error::from_reason(format!("Invalid suppressions JSON: {e}")))?,
        ),
        _ => None,
    };

    let result = rules::circular::check_circular_files(
        &files,
        &workspace_name,
        tsconfig_path.as_deref().map(Path::new),
        custom_suppressions.as_ref(),
    );
    serde_json::to_string(&result)
        .map_err(|e| Error::from_reason(format!("Failed to serialize circular result: {e}")))
}
