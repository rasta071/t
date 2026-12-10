use serde_json::{json, Map, Value};
use serde::{Deserialize, Serialize};
use std::process::Command;
use tauri::{Emitter, Manager, State, WebviewWindowBuilder};

#[cfg(target_os = "windows")]
fn hidden_command(program: &str) -> Command {
    use std::os::windows::process::CommandExt;
    let mut command = Command::new(program);
    command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    command
}

#[cfg(not(target_os = "windows"))]
fn hidden_command(program: &str) -> Command {
    Command::new(program)
}
use std::sync::Mutex;
use crate::backup::{self, BackupEntry};
use crate::security::{self, allowed_system_tools, validate_operation, write_log};
use crate::telemetry::{self, SystemTelemetry};

const MOUSE_KEY: &str = r"HKCU\Control Panel\Mouse";
const KEYBOARD_KEY: &str = r"HKCU\Control Panel\Keyboard";
const GAMEBAR_KEY: &str = r"HKCU\Software\Microsoft\GameBar";
const ACCESS_STICKY_KEY: &str = r"HKCU\Control Panel\Accessibility\StickyKeys";
const ACCESS_TOGGLE_KEY: &str = r"HKCU\Control Panel\Accessibility\ToggleKeys";
const ACCESS_FILTER_KEY: &str = r"HKCU\Control Panel\Accessibility\Keyboard Response";
static TIMER_1MS_ACTIVE: Mutex<bool> = Mutex::new(false);

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CrosshairOverlayConfig {
    pub enabled: bool,
    pub shape: String,
    pub color: String,
    pub size: f64,
    pub thickness: f64,
    pub gap: f64,
    pub opacity: f64,
    pub vertical_offset: f64,
    pub dot: bool,
    pub outline: bool,
}

impl Default for CrosshairOverlayConfig {
    fn default() -> Self {
        Self {
            enabled: false,
            shape: "cross".to_string(),
            color: "#ffffff".to_string(),
            size: 6.0,
            thickness: 1.0,
            gap: 6.0,
            opacity: 1.0,
            vertical_offset: 0.0,
            dot: false,
            outline: true,
        }
    }
}

impl CrosshairOverlayConfig {
    fn validate(mut self) -> Result<Self, String> {
        if !["cross", "dot", "circle"].contains(&self.shape.as_str()) {
            return Err("Formato de mira inválido.".to_string());
        }
        if self.color.len() != 7 || !self.color.starts_with('#') || !self.color[1..].chars().all(|c| c.is_ascii_hexdigit()) {
            return Err("A cor da mira precisa estar no formato hexadecimal #RRGGBB.".to_string());
        }
        self.size = finite_clamp(self.size, 1.0, 40.0, 6.0);
        self.thickness = finite_clamp(self.thickness, 0.5, 8.0, 1.0);
        self.gap = finite_clamp(self.gap, 0.0, 40.0, 6.0);
        self.opacity = finite_clamp(self.opacity, 0.1, 1.0, 1.0);
        self.vertical_offset = finite_clamp(self.vertical_offset, -200.0, 200.0, 0.0);
        Ok(self)
    }
}

fn finite_clamp(value: f64, minimum: f64, maximum: f64, fallback: f64) -> f64 {
    if value.is_finite() { value.clamp(minimum, maximum) } else { fallback }
}

#[derive(Default)]
pub struct CrosshairOverlayState(Mutex<CrosshairOverlayConfig>);

#[tauri::command]
pub fn get_crosshair_overlay_config(state: State<'_, CrosshairOverlayState>) -> Result<CrosshairOverlayConfig, String> {
    state.0.lock().map(|config| config.clone())
        .map_err(|_| "A configuração da mira está indisponível.".to_string())
}

#[tauri::command]
pub fn update_crosshair_overlay(
    app: tauri::AppHandle,
    state: State<'_, CrosshairOverlayState>,
    config: CrosshairOverlayConfig,
) -> Result<(), String> {
    let config = config.validate()?;
    *state.0.lock().map_err(|_| "A configuração da mira está indisponível.".to_string())? = config.clone();
    if app.get_webview_window("crosshair-overlay").is_some() {
        app.emit("crosshair-overlay-config", config)
            .map_err(|error| format!("Não foi possível atualizar a mira: {}", error))?;
    }
    Ok(())
}

#[tauri::command]
pub async fn set_crosshair_overlay(
    app: tauri::AppHandle,
    state: State<'_, CrosshairOverlayState>,
    enabled: bool,
    mut config: CrosshairOverlayConfig,
) -> Result<(), String> {
    config.enabled = enabled;
    let config = config.validate()?;
    *state.0.lock().map_err(|_| "A configuração da mira está indisponível.".to_string())? = config.clone();

    if !enabled {
        if let Some(window) = app.get_webview_window("crosshair-overlay") {
            window.hide().map_err(|error| format!("Não foi possível desativar a mira: {}", error))?;
        }
        return Ok(());
    }

    #[cfg(target_os = "windows")]
    {
        let window = if let Some(window) = app.get_webview_window("crosshair-overlay") {
            window
        } else {
            let monitor = app.primary_monitor().map_err(|error| format!("Não foi possível identificar o monitor: {}", error))?
                .ok_or_else(|| "O Windows não informou um monitor principal.".to_string())?;
            let scale = monitor.scale_factor().max(1.0);
            let position = monitor.position();
            let size = monitor.size();
            WebviewWindowBuilder::new(&app, "crosshair-overlay", tauri::WebviewUrl::App("overlay.html".into()))
                .title("J4N Fix — Mira")
                .decorations(false)
                .transparent(true)
                .always_on_top(true)
                .skip_taskbar(true)
                .focusable(false)
                .resizable(false)
                .visible(false)
                .shadow(false)
                .no_redirection_bitmap(true)
                .position(position.x as f64 / scale, position.y as f64 / scale)
                .inner_size(size.width as f64 / scale, size.height as f64 / scale)
                .build()
                .map_err(|error| format!("Não foi possível abrir a mira na tela: {}", error))?
        };
        window.set_ignore_cursor_events(true)
            .map_err(|error| format!("Não foi possível tornar a mira clicável-transparente: {}", error))?;
        window.set_always_on_top(true)
            .map_err(|error| format!("Não foi possível posicionar a mira sobre as janelas: {}", error))?;
        app.emit("crosshair-overlay-config", config)
            .map_err(|error| format!("Não foi possível enviar as configurações da mira: {}", error))?;
        window.show().map_err(|error| format!("Não foi possível mostrar a mira: {}", error))?;
        return Ok(());
    }

    #[cfg(not(target_os = "windows"))]
    Err("A mira na tela está disponível apenas no aplicativo Windows.".to_string())
}

#[cfg(target_os = "windows")]
#[link(name = "user32")]
extern "system" {
    fn SystemParametersInfoW(action: u32, ui_param: u32, pv_param: *mut std::ffi::c_void, flags: u32) -> i32;
}

#[cfg(target_os = "windows")]
fn get_clicklock_state() -> Result<(bool, u32), String> {
    let mut enabled: i32 = 0;
    let mut time_ms: u32 = 1200;
    let ok_enabled = unsafe { SystemParametersInfoW(0x101E, 0, (&mut enabled as *mut i32).cast(), 0) };
    let ok_time = unsafe { SystemParametersInfoW(0x2008, 0, (&mut time_ms as *mut u32).cast(), 0) };
    if ok_enabled == 0 || ok_time == 0 {
        return Err("O Windows não permitiu consultar o estado do ClickLock.".to_string());
    }
    Ok((enabled != 0, time_ms))
}

#[cfg(target_os = "windows")]
fn set_clicklock_state(enabled: bool, time_ms: u32) -> Result<(), String> {
    let (previous_enabled, previous_time) = get_clicklock_state()?;
    let mut delay = time_ms.clamp(200, 2200);
    let mut flag: i32 = if enabled { 1 } else { 0 };
    let ok_time = unsafe { SystemParametersInfoW(0x2009, 0, (&mut delay as *mut u32).cast(), 3) };
    if ok_time == 0 {
        return Err("O Windows recusou a alteração do tempo do ClickLock.".to_string());
    }
    let ok_enabled = unsafe { SystemParametersInfoW(0x101F, 0, (&mut flag as *mut i32).cast(), 3) };
    if ok_enabled == 0 {
        let mut rollback_time = previous_time;
        let _ = unsafe { SystemParametersInfoW(0x2009, 0, (&mut rollback_time as *mut u32).cast(), 3) };
        let mut rollback_enabled: i32 = if previous_enabled { 1 } else { 0 };
        let _ = unsafe { SystemParametersInfoW(0x101F, 0, (&mut rollback_enabled as *mut i32).cast(), 3) };
        return Err("O Windows recusou a alteração do ClickLock; os valores anteriores foram restaurados.".to_string());
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn get_clicklock_state() -> Result<(bool, u32), String> {
    Err("ClickLock está disponível apenas no Windows.".to_string())
}

#[cfg(not(target_os = "windows"))]
fn set_clicklock_state(_enabled: bool, _time_ms: u32) -> Result<(), String> {
    Err("ClickLock está disponível apenas no Windows.".to_string())
}


#[cfg(target_os = "windows")]
#[link(name = "winmm")]
extern "system" {
    fn timeBeginPeriod(period: u32) -> u32;
    fn timeEndPeriod(period: u32) -> u32;
}

fn timer_1ms_is_active() -> bool {
    TIMER_1MS_ACTIVE.lock().map(|active| *active).unwrap_or(false)
}

#[cfg(target_os = "windows")]
fn set_timer_1ms(enabled: bool) -> Result<(), String> {
    let mut active = TIMER_1MS_ACTIVE.lock().map_err(|_| "Estado do temporizador indisponível.".to_string())?;
    if enabled && !*active {
        let result = unsafe { timeBeginPeriod(1) };
        if result != 0 { return Err(format!("O Windows não aceitou a resolução de temporizador de 1 ms (código {}).", result)); }
        *active = true;
    } else if !enabled && *active {
        let result = unsafe { timeEndPeriod(1) };
        if result != 0 { return Err(format!("O Windows não conseguiu liberar a solicitação de temporizador (código {}).", result)); }
        *active = false;
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn set_timer_1ms(_enabled: bool) -> Result<(), String> {
    Err("A resolução de temporizador está disponível apenas no Windows.".to_string())
}

#[tauri::command]
pub fn get_system_telemetry() -> Result<SystemTelemetry, String> {
    Ok(telemetry::collect_telemetry())
}

#[tauri::command]
pub fn list_backups() -> Result<Vec<BackupEntry>, String> {
    backup::load_backups()
}

#[cfg(target_os = "windows")]
fn query_registry_values(key: &str, names: &[&str]) -> Result<Value, String> {
    let mut values = Map::new();
    for name in names {
        values.insert((*name).to_string(), Value::Null);
    }

    let output = hidden_command("reg")
        .args(["query", key])
        .output()
        .map_err(|e| format!("Não foi possível consultar o Registro do Windows: {}", e))?;
    if !output.status.success() {
        let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let normalized = message.to_lowercase();
        if normalized.contains("unable to find")
            || normalized.contains("cannot find")
            || normalized.contains("localizar")
            || normalized.contains("não foi possível encontrar")
        {
            return Ok(Value::Object(values));
        }
        return Err(format!("Falha ao consultar configurações do Windows: {}", message));
    }
    for line in String::from_utf8_lossy(&output.stdout).lines() {
        let mut parts = line.split_whitespace();
        let Some(name) = parts.next() else { continue; };
        if !names.iter().any(|allowed| *allowed == name) { continue; }
        let Some(kind) = parts.next() else { continue; };
        let value = parts.collect::<Vec<_>>().join(" ");
        values.insert(name.to_string(), json!({"kind": kind, "value": value}));
    }
    Ok(Value::Object(values))
}

#[cfg(not(target_os = "windows"))]
fn query_registry_values(_key: &str, _names: &[&str]) -> Result<Value, String> {
    Err("Esta função está disponível apenas no Windows.".to_string())
}

type RegistryEdit = (String, Option<(String, String)>);

#[cfg(target_os = "windows")]
fn reg_escape(value: &str) -> String {
    value.replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\r', "\\r")
        .replace('\n', "\\n")
}

#[cfg(target_os = "windows")]
fn run_registry_edits(key: &str, edits: &[RegistryEdit]) -> Result<(), String> {
    if edits.is_empty() { return Ok(()); }

    if key.starts_with("HKCU\\") {
        for (name, value) in edits {
            let output = match value {
                Some((kind, raw)) => hidden_command("reg")
                    .args(["add", key, "/v", name, "/t", kind, "/d", raw, "/f"])
                    .output(),
                None => hidden_command("reg")
                    .args(["delete", key, "/v", name, "/f"])
                    .output(),
            }.map_err(|e| format!("Não foi possível alterar o Registro do usuário: {}", e))?;
            if !output.status.success() {
                return Err(format!("O Windows recusou a alteração de {}: {}",
                    name, String::from_utf8_lossy(&output.stderr).trim()));
            }
        }
        return Ok(());
    }

    let section = if let Some(rest) = key.strip_prefix("HKLM\\") {
        format!("HKEY_LOCAL_MACHINE\\{}", rest)
    } else if let Some(rest) = key.strip_prefix("HKCU\\") {
        format!("HKEY_CURRENT_USER\\{}", rest)
    } else {
        return Err("Destino de Registro não permitido.".to_string());
    };

    let mut reg_text = String::from("Windows Registry Editor Version 5.00\r\n\r\n");
    reg_text.push_str(&format!("[{}]\r\n", section));
    for (name, value) in edits {
        let escaped_name = reg_escape(name);
        match value {
            None => reg_text.push_str(&format!("\"{}\"=-\r\n", escaped_name)),
            Some((kind, raw)) if kind == "REG_SZ" => {
                reg_text.push_str(&format!("\"{}\"=\"{}\"\r\n", escaped_name, reg_escape(raw)));
            }
            Some((kind, raw)) if kind == "REG_DWORD" => {
                let trimmed = raw.trim();
                let number = trimmed.strip_prefix("0x").or_else(|| trimmed.strip_prefix("0X"))
                    .and_then(|hex| u32::from_str_radix(hex, 16).ok())
                    .or_else(|| trimmed.parse::<u32>().ok())
                    .ok_or_else(|| format!("Valor DWORD inválido para {}.", name))?;
                reg_text.push_str(&format!("\"{}\"=dword:{:08x}\r\n", escaped_name, number));
            }
            Some(_) => return Err(format!("Tipo de Registro não permitido para {}.", name)),
        }
    }

    let path = std::env::temp_dir().join(format!("J4NFix-{}.reg", uuid::Uuid::new_v4()));
    let mut bytes = vec![0xff, 0xfe];
    for unit in reg_text.encode_utf16() { bytes.extend_from_slice(&unit.to_le_bytes()); }
    std::fs::write(&path, bytes)
        .map_err(|e| format!("Não foi possível preparar a alteração segura do Registro: {}", e))?;

    let import_arguments = format!("import \"{}\"", path.to_string_lossy());
    let escaped_arguments = import_arguments.replace('\'', "''");
    let script = format!(
        "$ErrorActionPreference = 'Stop'; try {{ $reg = Join-Path $env:windir 'System32\\reg.exe'; $p = Start-Process -FilePath $reg -ArgumentList '{}' -Verb RunAs -Wait -PassThru; if ($null -eq $p) {{ exit 1 }}; exit $p.ExitCode }} catch {{ [Console]::Error.WriteLine($_.Exception.Message); exit 1 }}",
        escaped_arguments
    );

    let output = hidden_command("powershell.exe")
        .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", &script])
        .output()
        .map_err(|e| format!("Não foi possível solicitar permissão do Windows (UAC): {}", e));
    let _ = std::fs::remove_file(&path);
    let output = output?;
    if output.status.success() {
        Ok(())
    } else {
        let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let normalized = detail.to_lowercase();
        if normalized.contains("cancel") || normalized.contains("cancelado") {
            Err(format!("UAC_CANCELLED: {}", if detail.is_empty() {
                "A solicitação de permissão foi cancelada.".to_string()
            } else {
                detail
            }))
        } else {
            Err(if detail.is_empty() {
                "O Windows não autorizou a alteração do Registro. Confira a solicitação do UAC e tente novamente.".to_string()
            } else {
                format!("O Windows não autorizou a alteração do Registro: {}", detail)
            })
        }
    }
}

#[cfg(not(target_os = "windows"))]
fn run_registry_edits(_key: &str, _edits: &[RegistryEdit]) -> Result<(), String> {
    Err("Esta função está disponível apenas no Windows.".to_string())
}

fn registry_edits_from_values(values: &[(&str, &str, String)]) -> Vec<RegistryEdit> {
    values.iter().map(|(name, kind, value)| (
        (*name).to_string(),
        Some(((*kind).to_string(), value.clone())),
    )).collect()
}

fn apply_registry_values(key: &str, values: &[(&str, &str, String)]) -> Result<(), String> {
    run_registry_edits(key, &registry_edits_from_values(values))
}

#[cfg(target_os = "windows")]
fn set_registry_value(key: &str, name: &str, kind: &str, value: &str) -> Result<(), String> {
    apply_registry_values(key, &[(name, kind, value.to_string())])
}

#[cfg(not(target_os = "windows"))]
fn set_registry_value(_key: &str, _name: &str, _kind: &str, _value: &str) -> Result<(), String> {
    Err("Esta função está disponível apenas no Windows.".to_string())
}

#[cfg(target_os = "windows")]
fn delete_registry_value(key: &str, name: &str) -> Result<(), String> {
    run_registry_edits(key, &[(name.to_string(), None)])
}

#[cfg(not(target_os = "windows"))]
fn delete_registry_value(_key: &str, _name: &str) -> Result<(), String> {
    Err("Esta função está disponível apenas no Windows.".to_string())
}

#[cfg(target_os = "windows")]
fn refresh_user_settings() {
    let _ = hidden_command("rundll32")
        .args(["user32.dll,UpdatePerUserSystemParameters"])
        .spawn();
}

#[cfg(not(target_os = "windows"))]
fn refresh_user_settings() {}

fn restore_registry_snapshot(key: &str, snapshot: &Value) -> Result<(), String> {
    let allowed = match key {
        MOUSE_KEY => &["MouseSensitivity", "MouseSpeed", "MouseThreshold1", "MouseThreshold2", "MouseHoverTime"][..],
        KEYBOARD_KEY => &["KeyboardSpeed", "KeyboardDelay"][..],
        GAMEBAR_KEY => &["AllowAutoGameMode", "AutoGameModeEnabled"][..],
        ACCESS_STICKY_KEY | ACCESS_TOGGLE_KEY | ACCESS_FILTER_KEY => &["Flags"][..],
        r"HKLM\SYSTEM\CurrentControlSet\Control\PriorityControl" => &["Win32PrioritySeparation"][..],
        r"HKLM\SYSTEM\CurrentControlSet\Services\USB" => &["DisableSelectiveSuspend"][..],
        r"HKLM\SYSTEM\CurrentControlSet\Services\mouclass\Parameters" => &["MouseDataQueueSize"][..],
        r"HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management" => &["DisablePagingExecutive"][..],
        r"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile\Tasks\Games" => &["GPU Priority", "Priority", "Scheduling Category", "SFIO Priority"][..],
        _ => return Err("Destino de restauração não permitido.".to_string()),
    };
    let object = snapshot.as_object()
        .ok_or_else(|| "Backup do Registro inválido.".to_string())?;
    let mut edits: Vec<RegistryEdit> = Vec::new();
    for (name, saved) in object {
        if !allowed.contains(&name.as_str()) {
            return Err(format!("Valor de Registro não permitido: {}", name));
        }
        if saved.is_null() {
            // Values that did not exist before the change must be absent after restore.
            let current = query_registry_values(key, &[name])?;
            if current.get(name).map(Value::is_null).unwrap_or(true) {
                continue;
            }
            edits.push((name.clone(), None));
            continue;
        }
        let kind = saved.get("kind").and_then(Value::as_str)
            .ok_or_else(|| "Tipo de Registro ausente no backup.".to_string())?;
        let value = saved.get("value").and_then(Value::as_str)
            .ok_or_else(|| "Valor de Registro ausente no backup.".to_string())?;
        if kind != "REG_SZ" && kind != "REG_DWORD" {
            return Err("Tipo de Registro não permitido para restauração.".to_string());
        }
        edits.push((name.clone(), Some((kind.to_string(), value.to_string()))));
    }
    run_registry_edits(key, &edits)?;
    refresh_user_settings();
    Ok(())
}

fn apply_registry_change(label: &str, key: &str, names: &[&str],
                         values: &[(&str, &str, String)]) -> Result<BackupEntry, String> {
    let previous = query_registry_values(key, names)?;
    let applied = Value::Object(values.iter()
        .map(|(name, kind, value)| ((*name).to_string(), json!({"kind":kind,"value":value})))
        .collect());
    let entry = backup::create_backup(
        label, &format!("registry:{}", key), previous.clone(), applied)?;
    if let Err(error) = apply_registry_values(key, values) {
        if let Err(rollback_error) = restore_registry_snapshot(key, &previous) {
            let _ = backup::mark_recovery_required(&entry.id);
            write_log("ERROR", &format!(
                "{} falhou e a reversão automática também falhou; backup {} mantido. Erro original: {}; erro de reversão: {}",
                label, entry.id, error, rollback_error
            ));
            return Err(format!(
                "{}. A reversão automática também falhou; use o backup {} em Backup e restauração. Detalhe: {}",
                error, entry.id, rollback_error
            ));
        }
        let _ = backup::delete_backup(&entry.id);
        return Err(error);
    }
    refresh_user_settings();
    write_log("INFO", &format!("{} aplicado; backup {}", label, entry.id));
    Ok(entry)
}

#[cfg(target_os = "windows")]
fn active_power_scheme() -> Result<String, String> {
    let output = hidden_command("powercfg")
        .args(["/getactivescheme"])
        .output()
        .map_err(|e| format!("Falha ao consultar plano de energia: {}", e))?;
    if !output.status.success() {
        return Err("Não foi possível consultar o plano de energia atual.".to_string());
    }
    let text = String::from_utf8_lossy(&output.stdout);
    text.split_whitespace()
        .find(|part| part.len() == 36 && part.chars().filter(|c| *c == '-').count() == 4)
        .map(|guid| guid.to_string())
        .ok_or_else(|| "O Windows não retornou o GUID do plano ativo.".to_string())
}

#[tauri::command]
pub fn set_power_plan(mode: String, confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed {
        return Err("Confirmação obrigatória antes de alterar o plano de energia.".to_string());
    }
    let (op, guid, label) = match mode.as_str() {
        "balanced" => ("power_balanced", "381b4222-f694-41f0-9685-ff5bb260df2e", "Plano de Energia: Equilibrado"),
        "high_performance" => ("power_high_performance", "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c", "Plano de Energia: Alto Desempenho"),
        _ => return Err("Modo de plano de energia inválido.".to_string()),
    };
    validate_operation(op)?;

    #[cfg(target_os = "windows")]
    {
        let previous_guid = active_power_scheme()?;
        let entry = backup::create_backup(
            label, "powercfg:active_scheme",
            json!({"guid": previous_guid}),
            json!({"guid": guid, "mode": mode}),
        )?;
        let output = hidden_command("powercfg")
            .args(["/setactive", guid])
            .output()
            .map_err(|e| format!("Falha ao executar powercfg: {}", e))?;
        if !output.status.success() {
            let _ = backup::delete_backup(&entry.id);
            return Err(format!("O Windows recusou o plano de energia: {}",
                String::from_utf8_lossy(&output.stderr).trim()));
        }
        write_log("INFO", &format!("Aplicado {}; backup {}", label, entry.id));
        return Ok(entry);
    }
    #[cfg(not(target_os = "windows"))]
    Err("Plano de energia disponível apenas no Windows.".to_string())
}

#[tauri::command]
pub fn get_optimization_settings() -> Result<Value, String> {
    let mouse = query_registry_values(MOUSE_KEY,
        &["MouseSensitivity", "MouseSpeed", "MouseThreshold1", "MouseThreshold2"])?;
    let keyboard = query_registry_values(KEYBOARD_KEY, &["KeyboardSpeed", "KeyboardDelay"])?;
    let gaming = query_registry_values(GAMEBAR_KEY, &["AllowAutoGameMode", "AutoGameModeEnabled"])?;
    Ok(json!({"mouse": mouse, "keyboard": keyboard, "gaming": gaming}))
}


// Apply a coordinated group of registry changes under one recoverable backup.
fn apply_registry_batch(
    label: &str,
    changes: &[(&str, &[&str], Vec<(&str, &str, String)>)],
) -> Result<BackupEntry, String> {
    let mut previous_map = Map::new();
    let mut applied_map = Map::new();
    for (key, names, values) in changes {
        previous_map.insert((*key).to_string(), query_registry_values(key, names)?);
        applied_map.insert(
            (*key).to_string(),
            Value::Object(values.iter().map(|(name, kind, value)| {
                ((*name).to_string(), json!({"kind": kind, "value": value}))
            }).collect()),
        );
    }
    let previous = Value::Object(previous_map);
    let applied = Value::Object(applied_map);
    let entry = backup::create_backup(label, "registry_batch", previous.clone(), applied)?;
    let mut applied_keys: Vec<&str> = Vec::new();
    for (key, _names, values) in changes {
        if let Err(error) = apply_registry_values(key, values) {
            let cancelled_uac = error.starts_with("UAC_CANCELLED:");
            let mut rollback_targets = applied_keys.clone();
            if !cancelled_uac {
                rollback_targets.push(*key);
            }

            let mut rollback_errors = Vec::new();
            for restore_key in rollback_targets.iter().rev() {
                if let Some(snapshot) = previous.get(*restore_key) {
                    if let Err(rollback_error) = restore_registry_snapshot(restore_key, snapshot) {
                        rollback_errors.push(format!("{}: {}", restore_key, rollback_error));
                    }
                }
            }

            let display_error = error.strip_prefix("UAC_CANCELLED:").unwrap_or(&error).trim().to_string();
            if !rollback_errors.is_empty() {
                let details = rollback_errors.join("; ");
                let _ = backup::mark_recovery_required(&entry.id);
                write_log("ERROR", &format!(
                    "{} falhou e a reversão automática ficou incompleta; backup {} mantido. Erro original: {}; erros de reversão: {}",
                    label, entry.id, display_error, details
                ));
                return Err(format!(
                    "{}. A reversão automática ficou incompleta. Use o backup {} em Backup e restauração. Detalhes: {}",
                    display_error, entry.id, details
                ));
            }
            let _ = backup::delete_backup(&entry.id);
            return Err(display_error);
        }
        applied_keys.push(*key);
    }
    refresh_user_settings();
    write_log("INFO", &format!("{} aplicado; backup {}", label, entry.id));
    Ok(entry)
}

fn has_active_mouse_backup(prefix: &str) -> bool {
    backup::load_backups().map(|items| items.iter().any(|item| {
        item.setting_name.starts_with(prefix)
            && (item.status == "applied" || item.status == "recovery_required")
    })).unwrap_or(false)
}

fn registry_u32(snapshot: &Value, name: &str, default: u32) -> u32 {
    snapshot.get(name)
        .and_then(|v| v.get("value"))
        .and_then(Value::as_str)
        .and_then(|raw| {
            let value = raw.trim();
            value.strip_prefix("0x")
                .or_else(|| value.strip_prefix("0X"))
                .and_then(|hex| u32::from_str_radix(hex, 16).ok())
                .or_else(|| value.parse::<u32>().ok())
        })
        .unwrap_or(default)
}

#[tauri::command]
pub fn get_mouse_tweaks() -> Result<Value, String> {
    let mouse = query_registry_values(MOUSE_KEY,
        &["MouseSensitivity", "MouseSpeed", "MouseThreshold1", "MouseThreshold2", "MouseHoverTime"])?;
    let tracking = query_registry_values(
        r"HKLM\SYSTEM\CurrentControlSet\Control\PriorityControl",
        &["Win32PrioritySeparation"])?;
    let queue = query_registry_values(
        r"HKLM\SYSTEM\CurrentControlSet\Services\mouclass\Parameters",
        &["MouseDataQueueSize"])?;
    let memory = query_registry_values(
        r"HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management",
        &["DisablePagingExecutive"])?;
    let games = query_registry_values(
        r"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile\Tasks\Games",
        &["GPU Priority", "Priority", "Scheduling Category", "SFIO Priority"])?;
    let (clicklock_enabled, _clicklock_time) = get_clicklock_state()?;
    let sticky = query_registry_values(ACCESS_STICKY_KEY, &["Flags"])?;
    let toggle = query_registry_values(ACCESS_TOGGLE_KEY, &["Flags"])?;
    let filter = query_registry_values(ACCESS_FILTER_KEY, &["Flags"])?;
    let mouse_speed = mouse.get("MouseSpeed").and_then(|v| v.get("value")).and_then(Value::as_str).unwrap_or("1");
    let hover = mouse.get("MouseHoverTime").and_then(|v| v.get("value")).and_then(Value::as_str).unwrap_or("400");
    let tracking_on = registry_u32(&tracking, "Win32PrioritySeparation", 0) == 0x26;
    let flick_on = hover == "8";
    let queue_on = registry_u32(&queue, "MouseDataQueueSize", 100) == 20;
    let islc_on = registry_u32(&memory, "DisablePagingExecutive", 0) == 1;
    let flags_on = registry_u32(&games, "Priority", 0) == 6
        && games.get("Scheduling Category").and_then(|v| v.get("value")).and_then(Value::as_str) == Some("High")
        && games.get("SFIO Priority").and_then(|v| v.get("value")).and_then(Value::as_str) == Some("High");
    Ok(json!({
        "mouse_precision": {"enabled": mouse_speed == "0", "available": true, "requires_reboot": false},
        "tracking": {"enabled": tracking_on, "available": true, "requires_reboot": false},
        "flick": {"enabled": flick_on, "available": true, "requires_reboot": false},
        "mouse_queue": {"enabled": queue_on, "available": true, "requires_reboot": true},
        "islc": {"enabled": islc_on, "available": true, "requires_reboot": true},
        "flags": {"enabled": flags_on, "available": true, "requires_reboot": false},
        "drag": {"enabled": clicklock_enabled, "available": true, "requires_reboot": false},
        "sensi": {"enabled": has_active_mouse_backup("Mouse Fix: Sensi 6/11") && registry_u32(&mouse, "MouseSensitivity", 0) == 10, "available": true, "requires_reboot": false},
        "timer": {"enabled": timer_1ms_is_active(), "available": true, "requires_reboot": false},
        "sensi_xy": {"enabled": has_active_mouse_backup("Mouse Fix: Sensi XY linear") && mouse_speed == "0" && registry_u32(&mouse, "MouseThreshold1", 1) == 0 && registry_u32(&mouse, "MouseThreshold2", 1) == 0, "available": true, "requires_reboot": false},
        "accessibility": {"enabled":
            sticky.get("Flags").and_then(|v| v.get("value")).and_then(Value::as_str) == Some("506")
            && toggle.get("Flags").and_then(|v| v.get("value")).and_then(Value::as_str) == Some("58")
            && filter.get("Flags").and_then(|v| v.get("value")).and_then(Value::as_str) == Some("122"),
            "available": true, "requires_reboot": false}
    }))
}

fn restore_latest_mouse_backup(prefix: &str) -> Result<BackupEntry, String> {
    let entry = backup::load_backups()?.into_iter().find(|item| {
        item.setting_name.starts_with(prefix)
            && (item.status == "applied" || item.status == "recovery_required")
    }).ok_or_else(|| format!(
        "Não encontrei um backup original ativo para {}. Nenhum valor foi alterado.",
        prefix
    ))?;
    restore_backup(entry.id)
}

#[tauri::command]
pub fn set_mouse_tweak(name: String, enabled: bool, confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed { return Err("Confirme a alteração antes de continuar.".to_string()); }
    validate_operation("mouse_profile_toggle")?;

    if enabled && ["mouse_precision", "sensi", "sensi_xy"].contains(&name.as_str()) {
        let profiles = [
            ("mouse_precision", "Mouse Fix: Mouse Precision"),
            ("sensi", "Mouse Fix: Sensi 6/11"),
            ("sensi_xy", "Mouse Fix: Sensi XY linear"),
        ];
        for (other_id, prefix) in profiles {
            if other_id != name.as_str() && has_active_mouse_backup(prefix) {
                return Err("Este perfil altera valores do ponteiro já utilizados por outro ajuste. Desative primeiro o perfil ativo para evitar que uma restauração sobrescreva a outra.".to_string());
            }
        }
    }

    if name == "islc" && enabled {
        let total_ram_gb = telemetry::collect_telemetry().ram_total_gb;
        if total_ram_gb < 16.0 {
            return Err(format!("Paging foi bloqueado por segurança: este computador tem {:.1} GB de RAM. A alteração pode consumir memória não paginável e prejudicar o sistema. Recomendamos não ativá-la abaixo de 16 GB.", total_ram_gb));
        }
    }

    if name == "timer" {
        set_timer_1ms(enabled)?;
        return backup::create_audit_entry(
            if enabled { "Mouse Fix: Timer 1 ms ativado" } else { "Mouse Fix: Timer 1 ms liberado" },
            "winmm:timer_resolution",
            json!({"enabled": enabled, "resolution_ms": 1}),
        );
    }

    // Desligar um perfil deve restaurar o snapshot real do usuário, não impor
    // valores genéricos que podem sobrescrever preferências anteriores.
    if !enabled {
        let prefix = match name.as_str() {
            "mouse_precision" => "Mouse Fix: Mouse Precision",
            "tracking" => "Mouse Fix: Tracking",
            "flick" => "Mouse Fix: Flick",
            "mouse_queue" => "Mouse Fix: fila do mouse",
            "islc" => "Mouse Fix: Islc",
            "flags" => "Mouse Fix: Flags",
            "drag" => "Mouse Fix: Drag ClickLock",
            "sensi" => "Mouse Fix: Sensi 6/11",
            "sensi_xy" => "Mouse Fix: Sensi XY linear",
            "accessibility" => "Mouse Fix: Accessibility",
            _ => return Err("Este ajuste ainda não está disponível nesta versão.".to_string()),
        };
        return restore_latest_mouse_backup(prefix);
    }

    match name.as_str() {
        "mouse_precision" => {
            let mouse = query_registry_values(MOUSE_KEY, &["MouseSensitivity"])?;
            let sensitivity = registry_u32(&mouse, "MouseSensitivity", 10).clamp(1, 20).to_string();
            apply_registry_change(
                "Mouse Fix: Mouse Precision ativado",
                MOUSE_KEY,
                &["MouseSensitivity", "MouseSpeed", "MouseThreshold1", "MouseThreshold2"],
                &[
                    ("MouseSensitivity", "REG_SZ", sensitivity),
                    ("MouseSpeed", "REG_SZ", "0".to_string()),
                    ("MouseThreshold1", "REG_SZ", "0".to_string()),
                    ("MouseThreshold2", "REG_SZ", "0".to_string()),
                ],
            )
        }
        "tracking" => apply_registry_batch(
            if enabled { "Mouse Fix: Tracking ativado" } else { "Mouse Fix: Tracking desativado" },
            &[(r"HKLM\SYSTEM\CurrentControlSet\Control\PriorityControl",
               &["Win32PrioritySeparation"],
               vec![("Win32PrioritySeparation", "REG_DWORD", if enabled { "0x26".to_string() } else { "0x02".to_string() })])],
        ),
        "flick" => apply_registry_change(
            "Mouse Fix: Flick (hover)",
            MOUSE_KEY,
            &["MouseHoverTime"],
            &[("MouseHoverTime", "REG_SZ", "8".to_string())],
        ),
        "mouse_queue" => apply_registry_batch(
            if enabled { "Mouse Fix: fila do mouse reduzida" } else { "Mouse Fix: fila do mouse restaurada" },
            &[(r"HKLM\SYSTEM\CurrentControlSet\Services\mouclass\Parameters",
               &["MouseDataQueueSize"],
               vec![("MouseDataQueueSize", "REG_DWORD", if enabled { "20".to_string() } else { "100".to_string() })])],
        ),
        "islc" => apply_registry_batch(
            if enabled { "Mouse Fix: Islc ativado" } else { "Mouse Fix: Islc desativado" },
            &[(r"HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management",
               &["DisablePagingExecutive"],
               vec![("DisablePagingExecutive", "REG_DWORD", if enabled { "1".to_string() } else { "0".to_string() })])],
        ),
        "flags" => apply_registry_batch(
            if enabled { "Mouse Fix: Flags de jogos ativadas" } else { "Mouse Fix: Flags de jogos restauradas" },
            &[(r"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Multimedia\SystemProfile\Tasks\Games",
               &["GPU Priority", "Priority", "Scheduling Category", "SFIO Priority"],
               vec![
                   ("GPU Priority", "REG_DWORD", "8".to_string()),
                   ("Priority", "REG_DWORD", if enabled { "6".to_string() } else { "2".to_string() }),
                   ("Scheduling Category", "REG_SZ", if enabled { "High".to_string() } else { "Medium".to_string() }),
                   ("SFIO Priority", "REG_SZ", if enabled { "High".to_string() } else { "Normal".to_string() }),
               ])],
        ),
        "drag" => {
            let (previous_enabled, previous_time) = get_clicklock_state()?;
            let entry = backup::create_backup(
                "Mouse Fix: Drag ClickLock",
                "winapi:mouse_clicklock",
                json!({"enabled": previous_enabled, "time_ms": previous_time}),
                json!({"enabled": true, "time_ms": 1200}),
            )?;
            if let Err(error) = set_clicklock_state(true, 1200) {
                let _ = backup::delete_backup(&entry.id);
                return Err(error);
            }
            Ok(entry)
        },
        "sensi" => apply_registry_change(
            "Mouse Fix: Sensi 6/11",
            MOUSE_KEY,
            &["MouseSensitivity"],
            &[("MouseSensitivity", "REG_SZ", "10".to_string())],
        ),
        "sensi_xy" => apply_registry_change(
            "Mouse Fix: Sensi XY linear",
            MOUSE_KEY,
            &["MouseSpeed", "MouseThreshold1", "MouseThreshold2"],
            &[
                ("MouseSpeed", "REG_SZ", "0".to_string()),
                ("MouseThreshold1", "REG_SZ", "0".to_string()),
                ("MouseThreshold2", "REG_SZ", "0".to_string()),
            ],
        ),
        "accessibility" => apply_registry_batch(
            "Mouse Fix: Accessibility",
            &[
                (ACCESS_STICKY_KEY, &["Flags"], vec![("Flags", "REG_SZ", "506".to_string())]),
                (ACCESS_TOGGLE_KEY, &["Flags"], vec![("Flags", "REG_SZ", "58".to_string())]),
                (ACCESS_FILTER_KEY, &["Flags"], vec![("Flags", "REG_SZ", "122".to_string())]),
            ],
        ),
        _ => Err("Este ajuste ainda não está disponível nesta versão.".to_string()),
    }
}

#[tauri::command]
pub fn set_mouse_settings(sensitivity: i32, enhance_precision: bool,
                          confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed { return Err("Confirme antes de alterar o mouse.".to_string()); }
    if !(1..=20).contains(&sensitivity) {
        return Err("A velocidade do ponteiro deve estar entre 1 e 20.".to_string());
    }
    validate_operation("mouse_speed_set")?;
    validate_operation("mouse_enhance_precision_toggle")?;
    for prefix in ["Mouse Fix: Mouse Precision", "Mouse Fix: Sensi 6/11", "Mouse Fix: Sensi XY linear"] {
        if has_active_mouse_backup(prefix) {
            return Err("Desative os perfis de otimização do ponteiro antes de alterar a sensibilidade manualmente.".to_string());
        }
    }
    let accel = if enhance_precision { "1" } else { "0" }.to_string();
    let threshold = if enhance_precision { "6" } else { "0" }.to_string();
    let threshold2 = if enhance_precision { "10" } else { "0" }.to_string();
    apply_registry_change(
        "Configurações do mouse", MOUSE_KEY,
        &["MouseSensitivity", "MouseSpeed", "MouseThreshold1", "MouseThreshold2"],
        &[
            ("MouseSensitivity", "REG_SZ", sensitivity.to_string()),
            ("MouseSpeed", "REG_SZ", accel),
            ("MouseThreshold1", "REG_SZ", threshold),
            ("MouseThreshold2", "REG_SZ", threshold2),
        ],
    )
}

#[tauri::command]
pub fn set_keyboard_settings(repeat_rate: i32, repeat_delay: i32,
                             confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed { return Err("Confirme antes de alterar o teclado.".to_string()); }
    if !(0..=31).contains(&repeat_rate) || !(0..=3).contains(&repeat_delay) {
        return Err("Velocidade ou atraso de repetição fora do intervalo permitido.".to_string());
    }
    validate_operation("keyboard_repeat_rate_set")?;
    validate_operation("keyboard_repeat_delay_set")?;
    apply_registry_change(
        "Configurações do teclado", KEYBOARD_KEY,
        &["KeyboardSpeed", "KeyboardDelay"],
        &[
            ("KeyboardSpeed", "REG_SZ", repeat_rate.to_string()),
            ("KeyboardDelay", "REG_SZ", repeat_delay.to_string()),
        ],
    )
}

#[tauri::command]
pub fn set_game_mode(enabled: bool, confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed { return Err("Confirme antes de alterar o Modo de Jogo.".to_string()); }
    validate_operation(if enabled { "game_mode_enable" } else { "game_mode_disable" })?;
    let value = if enabled { "1" } else { "0" }.to_string();
    apply_registry_change(
        if enabled { "Modo de Jogo do Windows: ativado" } else { "Modo de Jogo do Windows: desativado" },
        GAMEBAR_KEY, &["AllowAutoGameMode", "AutoGameModeEnabled"],
        &[("AllowAutoGameMode", "REG_DWORD", value.clone()), ("AutoGameModeEnabled", "REG_DWORD", value)],
    )
}

#[tauri::command]
pub fn clean_temp_files(confirmed: bool) -> Result<BackupEntry, String> {
    if !confirmed {
        return Err("Confirmação obrigatória antes de limpar arquivos temporários.".to_string());
    }
    validate_operation("clean_temp_files")?;
    let mut removed_files: u64 = 0;
    let mut skipped_files: u64 = 0;
    if let Ok(temp_dir) = std::env::var("TEMP") {
        let path = std::path::PathBuf::from(temp_dir);
        if let Ok(entries) = std::fs::read_dir(&path) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.is_file() {
                    if std::fs::remove_file(&p).is_ok() { removed_files += 1; }
                    else { skipped_files += 1; }
                }
            }
        }
    }
    let entry = backup::create_audit_entry(
        "Limpeza de arquivos temporários (não reversível)",
        "non_reversible:env:TEMP",
        json!({"removed_files": removed_files, "skipped_files": skipped_files}),
    )?;
    write_log("INFO", &format!("Limpeza TEMP: {} removidos, {} ignorados", removed_files, skipped_files));
    Ok(entry)
}

#[tauri::command]
pub fn restore_backup(backup_id: String) -> Result<BackupEntry, String> {
    if backup_id.trim().is_empty() { return Err("ID de backup inválido.".to_string()); }
    let target = backup::load_backups()?.into_iter()
        .find(|b| b.id == backup_id)
        .ok_or_else(|| "Backup não encontrado.".to_string())?;
    if target.status != "applied" && target.status != "recovery_required" {
        return Err("Este registro não contém uma alteração reversível pendente.".to_string());
    }

    if target.target_key == "powercfg:active_scheme" {
        let guid = target.previous_value.get("guid").and_then(Value::as_str)
            .ok_or_else(|| "Este backup antigo não contém o plano anterior. Não foi alterado.".to_string())?;
        #[cfg(target_os = "windows")]
        {
            let out = hidden_command("powercfg").args(["/setactive", guid]).output()
                .map_err(|e| format!("Falha ao restaurar plano de energia: {}", e))?;
            if !out.status.success() { return Err("O Windows recusou a restauração do plano anterior.".to_string()); }
        }
        #[cfg(not(target_os = "windows"))]
        return Err("Restauração de plano disponível apenas no Windows.".to_string());
    } else if target.target_key == "winapi:mouse_clicklock" {
        let enabled = target.previous_value.get("enabled").and_then(Value::as_bool)
            .ok_or_else(|| "Backup ClickLock inválido.".to_string())?;
        let time_ms = target.previous_value.get("time_ms").and_then(Value::as_u64)
            .ok_or_else(|| "Tempo anterior do ClickLock inválido.".to_string())? as u32;
        set_clicklock_state(enabled, time_ms)?;
    } else if target.target_key == "registry_batch" {
        let snapshots = target.previous_value.as_object()
            .ok_or_else(|| "Backup composto inválido.".to_string())?;
        for (key, snapshot) in snapshots {
            restore_registry_snapshot(key, snapshot)?;
        }
    } else if let Some(key) = target.target_key.strip_prefix("registry:") {
        restore_registry_snapshot(key, &target.previous_value)?;
    } else {
        return Err("Tipo de backup não reconhecido; nenhuma alteração foi feita.".to_string());
    }

    let updated = backup::mark_restored(&backup_id)?;
    write_log("INFO", &format!("Backup restaurado: {}", backup_id));
    Ok(updated)
}

#[tauri::command]
pub fn remove_backup(backup_id: String, confirmed: bool) -> Result<(), String> {
    if !confirmed { return Err("Confirmação obrigatória para excluir um backup.".to_string()); }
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
            hidden_command("cmd").args(["/C", "start", "", &tool_name]).spawn()
                .map_err(|e| format!("Falha ao abrir {}: {}", tool_name, e))?;
        } else {
            Command::new(&tool_name).spawn()
                .map_err(|e| format!("Falha ao abrir {}: {}", tool_name, e))?;
        }
    }
    write_log("INFO", &format!("Ferramenta aberta: {}", tool_name));
    Ok(format!("Ferramenta {} acionada.", tool_name))
}



fn fivem_app_dir() -> Result<std::path::PathBuf, String> {
    let local = std::env::var("LOCALAPPDATA")
        .map_err(|_| "Não foi possível localizar a pasta LocalAppData.".to_string())?;
    let base = std::path::PathBuf::from(local).join("FiveM");
    for candidate in [base.join("FiveM.app"), base.join("FiveM Application Data")] {
        if candidate.is_dir() { return Ok(candidate); }
    }
    Err("Pasta de dados do FiveM não encontrada neste usuário.".to_string())
}

fn remove_cache_entry(path: &std::path::Path) -> Result<(), String> {
    let metadata = std::fs::symlink_metadata(path)
        .map_err(|e| format!("Não foi possível consultar {}: {}", path.display(), e))?;
    if metadata.file_type().is_symlink() || metadata.is_file() {
        std::fs::remove_file(path).map_err(|e| format!("Falha ao remover {}: {}", path.display(), e))
    } else {
        std::fs::remove_dir_all(path).map_err(|e| format!("Falha ao remover {}: {}", path.display(), e))
    }
}

fn clear_directory_contents(path: &std::path::Path, preserve: &[&str]) -> Result<u64, String> {
    if !path.exists() { return Ok(0); }
    let mut removed = 0u64;
    let entries = std::fs::read_dir(path)
        .map_err(|e| format!("Não foi possível listar {}: {}", path.display(), e))?;
    for entry in entries {
        let entry = entry.map_err(|e| format!("Falha ao ler item de limpeza: {}", e))?;
        let name = entry.file_name().to_string_lossy().to_lowercase();
        if preserve.iter().any(|keep| name.eq_ignore_ascii_case(keep)) { continue; }
        let child = entry.path();
        let before = std::fs::symlink_metadata(&child).ok().map(|m| m.len()).unwrap_or(0);
        remove_cache_entry(&child)?;
        removed = removed.saturating_add(before);
    }
    Ok(removed)
}

#[tauri::command]
pub fn run_fivem_tool(tool: String, confirmed: bool) -> Result<Value, String> {
    validate_operation("fivem_tools")?;
    match tool.as_str() {
        "cache" => {
            if !confirmed { return Err("Confirme a limpeza do cache do FiveM.".to_string()); }
            let app = fivem_app_dir()?;
            let data = app.join("data");
            let mut removed = 0u64;
            if data.is_dir() {
                let entries = std::fs::read_dir(&data).map_err(|e| format!("Falha ao ler cache do FiveM: {}", e))?;
                for entry in entries {
                    let entry = entry.map_err(|e| format!("Falha ao ler pasta de cache: {}", e))?;
                    let name = entry.file_name().to_string_lossy().to_lowercase();
                    if name == "game-storage" { continue; }
                    let path = entry.path();
                    if name == "cache" && path.is_dir() {
                        removed = removed.saturating_add(clear_directory_contents(&path, &["game"])?);
                    } else {
                        let size = std::fs::symlink_metadata(&path).ok().map(|m| m.len()).unwrap_or(0);
                        remove_cache_entry(&path)?;
                        removed = removed.saturating_add(size);
                    }
                }
            }
            let record = backup::create_audit_entry(
                "Limpeza do cache FiveM (game-storage preservada)",
                "non_reversible:fivem_cache",
                json!({"bytes_removed_estimate": removed, "game_storage_preserved": true}),
            )?;
            write_log("INFO", &format!("Cache FiveM limpo; auditoria {}", record.id));
            Ok(json!({"message":"Cache do FiveM limpo. game-storage foi preservada.", "bytes_removed_estimate":removed, "record":record}))
        }
        "logs" => {
            if !confirmed { return Err("Confirme a limpeza de logs e crashes.".to_string()); }
            let app = fivem_app_dir()?;
            let logs = clear_directory_contents(&app.join("logs"), &[])?;
            let crashes = clear_directory_contents(&app.join("crashes"), &[])?;
            let record = backup::create_audit_entry(
                "Limpeza de logs e crashes do FiveM", "non_reversible:fivem_logs",
                json!({"bytes_removed_estimate": logs + crashes}),
            )?;
            Ok(json!({"message":"Logs e relatórios de crash limpos.", "bytes_removed_estimate":logs+crashes, "record":record}))
        }
        "dns" => {
            let output = hidden_command("ipconfig").arg("/flushdns").output()
                .map_err(|e| format!("Não foi possível executar ipconfig: {}", e))?;
            if !output.status.success() {
                return Err(format!("O Windows não conseguiu limpar o DNS: {}", String::from_utf8_lossy(&output.stderr).trim()));
            }
            write_log("INFO", "Cache DNS do Windows limpo pelo painel FiveM");
            Ok(json!({"message":"Cache de DNS do Windows limpo."}))
        }
        "temp" => {
            if !confirmed { return Err("Confirme a limpeza dos arquivos temporários.".to_string()); }
            let temp = std::env::var("TEMP")
                .map_err(|_| "A pasta TEMP deste usuário não foi localizada.".to_string())?;
            let removed = clear_directory_contents(std::path::Path::new(&temp), &[])?;
            let record = backup::create_audit_entry(
                "Limpeza de temporários (não reversível)", "non_reversible:env:TEMP",
                json!({"bytes_removed_estimate":removed}),
            )?;
            Ok(json!({"message":"Arquivos temporários removidos; itens em uso foram ignorados.", "bytes_removed_estimate":removed, "record":record}))
        }
        "folder" => {
            let app = fivem_app_dir()?;
            #[cfg(target_os = "windows")]
            Command::new("explorer").arg(&app).spawn()
                .map_err(|e| format!("Não foi possível abrir a pasta do FiveM: {}", e))?;
            write_log("INFO", "Pasta de dados do FiveM aberta");
            Ok(json!({"message":format!("Pasta aberta: {}", app.display())}))
        }
        "boost" => {
            #[cfg(target_os = "windows")]
            {
                let script = "$targets = Get-Process | Where-Object { $_.ProcessName -eq 'GTA5' -or ($_.ProcessName -like 'FiveM_*' -and $_.ProcessName -like '*GTAProcess*') }; $count = 0; foreach ($p in $targets) { try { $p.PriorityClass = 'High'; $count++ } catch {} }; Write-Output $count";
                let output = hidden_command("powershell")
                    .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script])
                    .output().map_err(|e| format!("Falha ao solicitar prioridade do FiveM: {}", e))?;
                if !output.status.success() {
                    return Err(format!("Não foi possível priorizar o FiveM: {}", String::from_utf8_lossy(&output.stderr).trim()));
                }
                let count = String::from_utf8_lossy(&output.stdout).trim().parse::<u32>().unwrap_or(0);
                Ok(json!({"message":if count > 0 {"Prioridade alta aplicada ao jogo em execução."} else {"FiveM/GTA não está em execução."}, "processes_updated":count}))
            }
            #[cfg(not(target_os = "windows"))]
            Err("O boost de processo está disponível apenas no Windows.".to_string())
        }
        _ => Err("Ferramenta FiveM não reconhecida.".to_string()),
    }
}

#[cfg(target_os = "windows")]
fn ping_average_and_jitter(host: &str) -> Result<(Option<u32>, Option<u32>, u32), String> {
    let output = hidden_command("ping")
        .args(["-n", "3", "-w", "900", host])
        .output()
        .map_err(|e| format!("Não foi possível executar o teste de ping: {}", e))?;
    let text = String::from_utf8_lossy(&output.stdout).to_lowercase();
    let mut times: Vec<f64> = Vec::new();
    for token in text.split_whitespace() {
        let marker = if let Some(index) = token.find("tempo=") {
            Some((index + "tempo=".len(), false))
        } else if let Some(index) = token.find("time=") {
            Some((index + "time=".len(), false))
        } else if let Some(index) = token.find("tempo<") {
            Some((index + "tempo<".len(), true))
        } else if let Some(index) = token.find("time<") {
            Some((index + "time<".len(), true))
        } else { None };
        if let Some((start, less_than)) = marker {
            let tail = &token[start..];
            let numeric: String = tail.chars().take_while(|c| c.is_ascii_digit() || *c == '.').collect();
            if less_than {
                times.push(0.5);
            } else if let Ok(value) = numeric.parse::<f64>() {
                times.push(value);
            }
        }
    }
    let loss = (((3usize.saturating_sub(times.len().min(3))) as f64 / 3.0) * 100.0).round() as u32;
    if times.is_empty() {
        return Ok((None, None, 100));
    }
    let avg = (times.iter().sum::<f64>() / times.len() as f64).round() as u32;
    let jitter = if times.len() < 2 { 0 } else {
        let differences: Vec<f64> = times.windows(2).map(|pair| (pair[1] - pair[0]).abs()).collect();
        (differences.iter().sum::<f64>() / differences.len() as f64).round() as u32
    };
    Ok((Some(avg), Some(jitter), loss))
}

#[tauri::command]
pub fn test_connection(custom_host: Option<String>) -> Result<Value, String> {
    #[cfg(target_os = "windows")]
    {
        let mut targets: Vec<(&str, String)> = vec![
            ("Cloudflare", "1.1.1.1".to_string()),
            ("Google", "8.8.8.8".to_string()),
        ];
        if let Some(input) = custom_host {
            let candidate = input.trim().split(':').next().unwrap_or("").trim().to_string();
            if !candidate.is_empty() {
                if candidate.len() > 253 || !candidate.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-') {
                    return Err("Informe um IP ou hostname válido. A porta é opcional e não participa do ping ICMP.".to_string());
                }
                targets.push(("Seu servidor", candidate));
            }
        }
        let mut results = Vec::new();
        for (name, host) in targets {
            let (avg, jitter, loss) = ping_average_and_jitter(&host)?;
            results.push(json!({
                "name": name,
                "host": host,
                "avg_ms": avg,
                "jitter_ms": jitter,
                "loss_percent": loss
            }));
        }
        return Ok(Value::Array(results));
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = custom_host;
        Err("O teste de conexão está disponível apenas no aplicativo Windows.".to_string())
    }
}

#[tauri::command]
pub fn get_device_fingerprint(app: tauri::AppHandle) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        use tauri::Manager;

        // MachineGuid remains stable across normal Windows updates and differs
        // between installations of Windows. It is never sent to the server.
        let output = hidden_command("reg")
            .args([
                "query",
                r"HKLM\SOFTWARE\Microsoft\Cryptography",
                "/v",
                "MachineGuid",
            ])
            .output()
            .map_err(|error| format!("Não foi possível consultar a identidade do Windows: {}", error))?;

        if !output.status.success() {
            return Err("O Windows não forneceu um identificador confiável para este computador.".to_string());
        }

        let registry_text = String::from_utf8_lossy(&output.stdout);
        let machine_guid = registry_text
            .lines()
            .find(|line| line.to_ascii_lowercase().contains("machineguid"))
            .and_then(|line| line.split_whitespace().last())
            .filter(|value| value.len() >= 16 && value.chars().all(|c| c.is_ascii_hexdigit() || c == '-'))
            .ok_or_else(|| "Não foi possível ler o identificador do Windows.".to_string())?
            .to_ascii_lowercase();

        // A fresh installation token makes a clean Windows reinstall or
        // removal of J4N Fix application data require a paid reactivation.
        // The token is kept in the per-user app data directory, not in the
        // repository or browser storage.
        let app_data = app.path().app_data_dir()
            .map_err(|error| format!("Não foi possível localizar os dados locais do aplicativo: {}", error))?;
        std::fs::create_dir_all(&app_data)
            .map_err(|error| format!("Não foi possível preparar a identidade local: {}", error))?;
        let token_path = app_data.join("installation.id");

        let installation_id = match std::fs::read_to_string(&token_path) {
            Ok(value) if value.trim().len() >= 32 => value.trim().to_string(),
            _ => {
                let new_id = uuid::Uuid::new_v4().to_string();
                match std::fs::OpenOptions::new().write(true).create_new(true).open(&token_path) {
                    Ok(mut file) => {
                        use std::io::Write;
                        file.write_all(new_id.as_bytes())
                            .map_err(|error| format!("Não foi possível salvar a identidade desta instalação: {}", error))?;
                        new_id
                    }
                    Err(_) => std::fs::read_to_string(&token_path)
                        .map_err(|error| format!("Não foi possível recuperar a identidade desta instalação: {}", error))?
                        .trim().to_string(),
                }
            }
        };

        if installation_id.len() < 32 {
            return Err("A identidade local da instalação está inválida. Reinstale o aplicativo.".to_string());
        }

        use sha2::{Digest, Sha256};
        let raw = format!("j4nfix-device-v2|{}|{}", machine_guid, installation_id);
        let mut hasher = Sha256::new();
        hasher.update(raw.as_bytes());
        return Ok(format!("{:x}", hasher.finalize()));
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        Err("A identificação de licença está disponível apenas no Windows.".to_string())
    }
}

#[tauri::command]
pub fn get_legacy_device_fingerprint() -> Result<String, String> {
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
pub async fn install_app_update(
    app: tauri::AppHandle,
    url: String,
    sha256: String,
) -> Result<String, String> {
    const PREFIX: &str = "https://github.com/rasta071/t/releases/download/";
    const SUFFIX: &str = "/J4N-Fix-setup.exe";

    if !url.starts_with(PREFIX) || !url.ends_with(SUFFIX)
        || !url.chars().all(|character| character.is_ascii_alphanumeric() || ":/._-".contains(character))
    {
        return Err("Endereço de atualização não autorizado.".to_string());
    }
    if sha256.len() != 64 || !sha256.chars().all(|character| character.is_ascii_hexdigit()) {
        return Err("Hash SHA-256 inválido.".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        let update_dir = std::env::temp_dir().join("J4NFixUpdate");
        std::fs::create_dir_all(&update_dir)
            .map_err(|error| format!("Não foi possível preparar a atualização: {}", error))?;
        let installer_path = update_dir.join("J4N-Fix-update.exe");
        let installer = installer_path.to_string_lossy().replace("'", "''");
        let expected_hash = sha256.to_lowercase();
        let trusted_url = url.replace("'", "''");

        let script = format!(
            "$ErrorActionPreference = 'Stop'\n$url = '{}'\n$path = '{}'\n$expected = '{}'\nInvoke-WebRequest -Uri $url -OutFile $path\n$actual = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()\nif ($actual -ne $expected) {{ Remove-Item -LiteralPath $path -Force -ErrorAction SilentlyContinue; throw 'Falha na verificação SHA-256 do instalador.' }}\nStart-Process -FilePath $path -ArgumentList '/S' -Verb RunAs",
            trusted_url, installer, expected_hash
        );

        let output = tauri::async_runtime::spawn_blocking(move || {
            hidden_command("powershell")
                .args(["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script.as_str()])
                .output()
        })
        .await
        .map_err(|error| format!("Falha ao aguardar o atualizador: {}", error))?
        .map_err(|error| format!("Não foi possível iniciar o atualizador: {}", error))?;

        if !output.status.success() {
            let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
            return Err(if detail.is_empty() {
                "O Windows não conseguiu preparar a atualização.".to_string()
            } else {
                format!("Falha ao atualizar: {}", detail)
            });
        }

        app.exit(0);
        return Ok("Instalador verificado e iniciado.".to_string());
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        Err("A atualização automática está disponível apenas no Windows.".to_string())
    }
}

#[tauri::command]
pub fn log_client_event(level: String, message: String) {
    let safe_level = match level.as_str() {
        "ERROR" | "WARN" | "INFO" => level.as_str(),
        _ => "INFO",
    };
    security::write_log(safe_level, &message);
}


#[derive(serde::Serialize)]
pub struct InputDeviceInfo {
    pub kind: String,
    pub name: String,
    pub manufacturer: String,
    pub instance_id: String,
    pub status: String,
}

#[tauri::command]
pub fn get_input_devices() -> Result<Vec<InputDeviceInfo>, String> {
    #[cfg(target_os = "windows")]
    {
        // PnP enumeration is vendor-neutral: it lists present mouse/keyboard devices
        // without requiring a manufacturer SDK or a printed model label.
        let script = r#"$ErrorActionPreference = 'Stop'
$items = @(Get-PnpDevice -PresentOnly | Where-Object { $_.Class -in @('Mouse','Keyboard') } | ForEach-Object {
  [PSCustomObject]@{
    kind = if ($_.Class -eq 'Mouse') { 'mouse' } else { 'keyboard' }
    name = [string]$_.FriendlyName
    manufacturer = [string]$_.Manufacturer
    instance_id = [string]$_.InstanceId
    status = [string]$_.Status
  }
})
$items | ConvertTo-Json -Depth 3 -Compress"#;
        let output = hidden_command("powershell.exe")
            .args(["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script])
            .output()
            .map_err(|error| format!("Não foi possível consultar os dispositivos do Windows: {}", error))?;
        if !output.status.success() {
            return Err(format!("O Windows não conseguiu listar os dispositivos: {}",
                String::from_utf8_lossy(&output.stderr).trim()));
        }
        let stdout = String::from_utf8_lossy(&output.stdout);
        if stdout.trim().is_empty() { return Ok(Vec::new()); }
        let value: Value = serde_json::from_str(stdout.trim())
            .map_err(|error| format!("Resposta inválida ao detectar dispositivos: {}", error))?;
        let rows = match value {
            Value::Array(items) => items,
            other @ Value::Object(_) => vec![other],
            _ => Vec::new(),
        };
        let mut devices = Vec::new();
        for row in rows {
            let get = |key: &str| row.get(key).and_then(Value::as_str).unwrap_or("").trim().to_string();
            let name = get("name");
            if name.is_empty() { continue; }
            devices.push(InputDeviceInfo {
                kind: get("kind"),
                name,
                manufacturer: get("manufacturer"),
                instance_id: get("instance_id"),
                status: get("status"),
            });
        }
        devices.sort_by(|a, b| a.kind.cmp(&b.kind).then(a.name.cmp(&b.name)));
        devices.dedup_by(|a, b| a.kind == b.kind && a.instance_id == b.instance_id);
        return Ok(devices);
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("A detecção automática de mouse e teclado está disponível no Windows.".to_string())
    }
}

#[cfg(test)]
mod crosshair_overlay_tests {
    use super::CrosshairOverlayConfig;

    #[test]
    fn valid_config_clamps_values_to_supported_bounds() {
        let mut config = CrosshairOverlayConfig::default();
        config.size = 100.0;
        config.thickness = 0.1;
        config.gap = -3.0;
        config.opacity = 2.0;
        config.vertical_offset = -900.0;

        let validated = config.validate().expect("configuração deve ser normalizada");
        assert_eq!(validated.size, 40.0);
        assert_eq!(validated.thickness, 0.5);
        assert_eq!(validated.gap, 0.0);
        assert_eq!(validated.opacity, 1.0);
        assert_eq!(validated.vertical_offset, -200.0);
    }

    #[test]
    fn invalid_shape_and_color_are_rejected() {
        let mut config = CrosshairOverlayConfig::default();
        config.shape = "unknown".to_string();
        assert!(config.validate().is_err());

        let mut config = CrosshairOverlayConfig::default();
        config.color = "red".to_string();
        assert!(config.validate().is_err());
    }
}
