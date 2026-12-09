use serde_json::json;
use std::process::Command;
use crate::backup::{self, BackupEntry};
use crate::security::{self, allowed_system_tools, validate_operation, write_log};
use crate::telemetry::{self, SystemTelemetry};

#[tauri::command]
pub fn get_system_telemetry() -> Result<SystemTelemetry, String> {
    Ok(telemetry::collect_telemetry())
}

#[tauri::command]
pub fn list_backups() -> Result<Vec<BackupEntry>, String> {
    backup::load_backups()
}

#[tauri::command]
pub fn set_power_plan(mode: String, confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed {
        return Err("Confirmação do usuário obrigatória antes de alterar o plano de energia.".to_string());
    }
    let (op, guid, label) = match mode.as_str() {
        "balanced" => ("power_balanced", "381b4222-f694-41f0-9685-ff5bb260df2e", "Plano de Energia: Equilibrado"),
        "high_performance" => ("power_high_performance", "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c", "Plano de Energia: Alto Desempenho"),
        _ => return Err("Modo de plano de energia inválido.".to_string()),
    };
    validate_operation(op)?;

    #[cfg(target_os = "windows")]
    {
        let output = Command::new("powercfg")
            .args(["/setactive", guid])
            .output()
            .map_err(|e| format!("Falha ao executar powercfg: {}", e))?;
        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr).to_string();
            write_log("ERROR", &format!("powercfg falhou: {}", err));
            return Err(format!("Windows recusou a alteração do plano de energia: {}", err));
        }
    }

    let entry = backup::create_backup(
        label,
        &format!("powercfg:{}", guid),
        json!({ "mode": "previous_active_scheme" }),
        json!({ "mode": mode, "guid": guid }),
    )?;
    write_log("INFO", &format!("Aplicado {} (Backup {})", label, entry.id));
    Ok(entry)
}

#[tauri::command]
pub fn clean_temp_files(confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed {
        return Err("Confirmação do usuário obrigatória antes de limpar arquivos temporários.".to_string());
    }
    validate_operation("clean_temp_files")?;

    let mut removed_files: u64 = 0;
    if let Ok(temp_dir) = std::env::var("TEMP") {
        let path = std::path::PathBuf::from(temp_dir);
        if let Ok(entries) = std::fs::read_dir(&path) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_file() && std::fs::remove_file(&p).is_ok() {
                    removed_files += 1;
                }
            }
        }
    }

    let entry = backup::create_backup(
        "Limpeza de Arquivos Temporários do Usuário",
        "env:TEMP",
        json!({ "removed_files": 0 }),
        json!({ "removed_files": removed_files }),
    )?;
    write_log("INFO", &format!("Removidos {} arquivos temporários ({})", removed_files, entry.id));
    Ok(entry)
}

#[tauri::command]
pub fn restore_backup(backup_id: String) -> Result<BackupEntry, String> {
    if backup_id.trim().is_empty() {
        return Err("ID de backup inválido.".to_string());
    }
    let list = backup::load_backups()?;
    let target = list
        .into_iter()
        .find(|b| b.id == backup_id)
        .ok_or_else(|| "Backup não encontrado.".to_string())?;

    if target.status == "invalid" {
        return Err("Este backup foi marcado como inválido e não pode ser restaurado.".to_string());
    }

    #[cfg(target_os = "windows")]
    if target.target_key.starts_with("powercfg:") {
        let balanced_guid = "381b4222-f694-41f0-9685-ff5bb260df2e";
        let out = Command::new("powercfg")
            .args(["/setactive", balanced_guid])
            .output()
            .map_err(|e| format!("Falha ao restaurar plano de energia: {}", e))?;
        if !out.status.success() {
            return Err("Falha ao restaurar estado anterior no Windows.".to_string());
        }
    }

    let updated = backup::mark_restored(&backup_id)?;
    write_log("INFO", &format!("Backup restaurado: {}", backup_id));
    Ok(updated)
}

#[tauri::command]
pub fn remove_backup(backup_id: String, confirmed: bool) -> Result<(), String> {
    if !confirmed {
        return Err("Confirmação obrigatória para excluir um backup.".to_string());
    }
    backup::delete_backup(&backup_id)
}

#[tauri::command]
pub fn open_system_tool(tool_name: String) -> Result<String, String> {
    validate_operation("open_sys_tool")?;
    if !allowed_system_tools().contains(&tool_name.as_str()) {
        return Err("Ferramenta do sistema não permitida.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        if tool_name.ends_with(".msc") || tool_name.ends_with(".cpl") {
            Command::new("cmd")
                .args(["/C", "start", "", &tool_name])
                .spawn()
                .map_err(|e| format!("Falha ao abrir {}: {}", tool_name, e))?;
        } else {
            Command::new(&tool_name)
                .spawn()
                .map_err(|e| format!("Falha ao abrir {}: {}", tool_name, e))?;
        }
    }

    write_log("INFO", &format!("Ferramenta aberta: {}", tool_name));
    Ok(format!("Ferramenta {} acionada.", tool_name))
}

#[tauri::command]
pub fn get_device_fingerprint() -> Result<String, String> {
    let host = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_else(|_| "unknown-host".to_string());
    let user = std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_else(|_| "unknown-user".to_string());
    let raw = format!("{}|{}|{}", host, user, std::env::consts::OS);
    use sha2::{Digest, Sha256};
    let mut hasher = Sha256::new();
    hasher.update(raw.as_bytes());
    Ok(format!("{:x}", hasher.finalize()))
}

#[tauri::command]
pub fn log_client_event(level: String, message: String) {
    let safe_level = match level.as_str() {
        "ERROR" | "WARN" | "INFO" => level.as_str(),
        _ => "INFO",
    };
    security::write_log(safe_level, &message);
}
