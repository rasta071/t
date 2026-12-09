use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::PathBuf;
use chrono::Local;
use uuid::Uuid;
use crate::security::app_data_dir;

#[derive(Serialize, Deserialize, Clone)]
pub struct BackupEntry {
    pub id: String,
    pub created_at: String,
    pub setting_name: String,
    pub target_key: String,
    pub previous_value: Value,
    pub applied_value: Value,
    pub status: String,
}

fn backups_file_path() -> Result<PathBuf, String> {
    Ok(app_data_dir()?.join("backups.json"))
}

pub fn load_backups() -> Result<Vec<BackupEntry>, String> {
    let path = backups_file_path()?;
    if !path.exists() {
        return Ok(Vec::new());
    }
    let content = fs::read_to_string(&path)
        .map_err(|e| format!("Falha ao ler arquivo de backups: {}", e))?;
    let list: Vec<BackupEntry> = serde_json::from_str(&content)
        .map_err(|e| format!("Arquivo de backups corrompido ou inválido: {}", e))?;
    Ok(list)
}

fn save_backups(list: &[BackupEntry]) -> Result<(), String> {
    let path = backups_file_path()?;
    let json = serde_json::to_string_pretty(list)
        .map_err(|e| format!("Falha ao serializar backups: {}", e))?;
    let temp_path = path.with_extension("json.tmp");
    fs::write(&temp_path, json)
        .map_err(|e| format!("Falha ao gravar arquivo temporário de backups: {}", e))?;
    fs::rename(&temp_path, &path)
        .map_err(|e| format!("Falha ao finalizar gravação dos backups: {}", e))
}

fn new_entry(setting_name: &str, target_key: &str, previous_value: Value,
             applied_value: Value, status: &str) -> BackupEntry {
    BackupEntry {
        id: format!("BKP-{}", Uuid::new_v4()),
        created_at: Local::now().format("%Y-%m-%d %H:%M:%S").to_string(),
        setting_name: setting_name.to_string(),
        target_key: target_key.to_string(),
        previous_value,
        applied_value,
        status: status.to_string(),
    }
}

pub fn create_backup(setting_name: &str, target_key: &str,
                     previous_value: Value, applied_value: Value)
                     -> Result<BackupEntry, String> {
    let mut list = load_backups()?;
    let entry = new_entry(setting_name, target_key, previous_value, applied_value, "applied");
    list.insert(0, entry.clone());
    save_backups(&list)?;
    Ok(entry)
}

// Cleanups are auditable operations, not backups: deleted temporary files cannot
// be reconstructed. They are deliberately not offered as restorable records.
pub fn create_audit_entry(setting_name: &str, target_key: &str,
                          applied_value: Value) -> Result<BackupEntry, String> {
    let mut list = load_backups()?;
    let entry = new_entry(setting_name, target_key, Value::Null, applied_value, "completed");
    list.insert(0, entry.clone());
    save_backups(&list)?;
    Ok(entry)
}

pub fn mark_restored(backup_id: &str) -> Result<BackupEntry, String> {
    let mut list = load_backups()?;
    for item in list.iter_mut() {
        if item.id == backup_id {
            item.status = "restored".to_string();
            let updated = item.clone();
            save_backups(&list)?;
            return Ok(updated);
        }
    }
    Err(format!("Backup não encontrado: {}", backup_id))
}

pub fn mark_recovery_required(backup_id: &str) -> Result<BackupEntry, String> {
    let mut list = load_backups()?;
    for item in list.iter_mut() {
        if item.id == backup_id {
            item.status = "recovery_required".to_string();
            let updated = item.clone();
            save_backups(&list)?;
            return Ok(updated);
        }
    }
    Err(format!("Backup não encontrado: {}", backup_id))
}

pub fn delete_backup(backup_id: &str) -> Result<(), String> {
    let mut list = load_backups()?;
    let initial_len = list.len();
    list.retain(|item| item.id != backup_id);
    if list.len() == initial_len {
        return Err(format!("Backup não encontrado para exclusão: {}", backup_id));
    }
    save_backups(&list)
}
