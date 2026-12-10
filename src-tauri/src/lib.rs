mod backup;
mod commands;
mod security;
mod telemetry;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    security::write_log("INFO", "Inicializando J4N Fix — Commercial Edition v2.0.0");

    tauri::Builder::default()
        .manage(commands::CrosshairOverlayState::default())
        .invoke_handler(tauri::generate_handler![
            commands::get_system_telemetry,
            commands::get_input_devices,
            commands::get_optimization_settings,
            commands::get_mouse_tweaks,
            commands::set_mouse_tweak,
            commands::test_connection,
            commands::run_fivem_tool,
            commands::set_mouse_settings,
            commands::set_keyboard_settings,
            commands::set_game_mode,
            commands::list_backups,
            commands::set_power_plan,
            commands::clean_temp_files,
            commands::restore_backup,
            commands::remove_backup,
            commands::open_system_tool,
            commands::get_device_fingerprint,
            commands::get_legacy_device_fingerprint,
            commands::log_client_event,
            commands::install_app_update,
            commands::get_crosshair_overlay_config,
            commands::update_crosshair_overlay,
            commands::set_crosshair_overlay,
        ])
        .run(tauri::generate_context!())
        .expect("Erro crítico ao iniciar o J4N Fix");
}
