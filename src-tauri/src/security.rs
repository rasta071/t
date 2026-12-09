use std::collections::HashSet;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use chrono::Local;

pub fn allowed_operations() -> HashSet<&'static str> {
    HashSet::from([
        "power_balanced",
        "power_high_performance",
        "game_mode_enable",
        "game_mode_disable",
        "mouse_speed_set",
        "mouse_enhance_precision_toggle",
        "mouse_profile_toggle",
        "network_ping_test",
        "fivem_tools",
        "keyboard_repeat_rate_set",
        "keyboard_repeat_delay_set",
        "clean_temp_files",
        "open_sys_tool",
        "apply_customization",
    ])
}

pub fn validate_operation(op: &str) -> Result<(), String> {
    if allowed_operations().contains(op) {
        Ok(())
    } else {
        Err(format!("Operação não autorizada pela política de segurança: {}", op))
    }
}

pub fn allowed_system_tools() -> &'static [&'static str] {
    &[
        "taskmgr",
        "msinfo32",
        "resmon",
        "dxdiag",
        "diskmgmt.msc",
        "ncpa.cpl",
        "rstrui.exe",
        "control",
    ]
}

pub fn app_data_dir() -> Result<PathBuf, String> {
    let base = std::env::var("PROGRAMDATA")
        .or_else(|_| std::env::var("LOCALAPPDATA"))
        .map_err(|_| "Não foi possível localizar diretório de dados do sistema.".to_string())?;
    let dir = PathBuf::from(base).join("J4NFixCommercial");
    fs::create_dir_all(&dir).map_err(|e| format!("Falha ao criar diretório de dados: {}", e))?;
    Ok(dir)
}

pub fn write_log(level: &str, message: &str) {
    if let Ok(dir) = app_data_dir() {
        let log_path = dir.join("j4nfix.log");
        let line = format!(
            "[{}] [{}] {}\n",
            Local::now().format("%Y-%m-%d %H:%M:%S"),
            level,
            message.replace('\n', " ")
        );
        if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(log_path) {
            let _ = file.write_all(line.as_bytes());
        }
    }
}
