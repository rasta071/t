import { invoke } from '@tauri-apps/api/core';

export const isTauriRuntime = () =>
  typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);

export async function getTelemetrySafe() {
  if (!isTauriRuntime()) {
    return {
      unavailableInBrowser: true,
      message: 'Execute o aplicativo compilado no Windows (Tauri) para leitura nativa de telemetria.',
      disks: [],
    };
  }
  return await invoke('get_system_telemetry');
}

export async function getOptimizationSettingsNative() {
  if (!isTauriRuntime()) throw new Error('As configurações nativas exigem o aplicativo Windows.');
  return await invoke('get_optimization_settings');
}

export async function setMouseSettingsNative(sensitivity, enhancePrecision, confirmed = true) {
  if (!isTauriRuntime()) throw new Error('Ajustes de mouse disponíveis apenas no aplicativo Windows.');
  return await invoke('set_mouse_settings', { sensitivity, enhancePrecision, confirmed });
}

export async function setKeyboardSettingsNative(repeatRate, repeatDelay, confirmed = true) {
  if (!isTauriRuntime()) throw new Error('Ajustes de teclado disponíveis apenas no aplicativo Windows.');
  return await invoke('set_keyboard_settings', { repeatRate, repeatDelay, confirmed });
}

export async function setGameModeNative(enabled, confirmed = true) {
  if (!isTauriRuntime()) throw new Error('Modo de Jogo disponível apenas no aplicativo Windows.');
  return await invoke('set_game_mode', { enabled, confirmed });
}

export async function getDeviceHashSafe() {
  if (!isTauriRuntime()) return 'browser-preview-not-a-device-lock';
  return await invoke('get_device_fingerprint');
}

export async function getLegacyDeviceHashSafe() {
  if (!isTauriRuntime()) return '';
  return await invoke('get_legacy_device_fingerprint');
}

export async function setPowerPlanNative(mode, confirmed = true) {
  if (!isTauriRuntime()) throw new Error('Operação nativa disponível apenas no aplicativo Windows compilado.');
  return await invoke('set_power_plan', { mode, confirmed });
}

export async function cleanTempFilesNative(confirmed = true) {
  if (!isTauriRuntime()) throw new Error('Operação nativa disponível apenas no aplicativo Windows compilado.');
  return await invoke('clean_temp_files', { confirmed });
}

export async function listBackupsNative() {
  if (!isTauriRuntime()) return [];
  return await invoke('list_backups');
}

export async function restoreBackupNative(backupId) {
  if (!isTauriRuntime()) throw new Error('Restauração nativa disponível apenas no aplicativo Windows.');
  return await invoke('restore_backup', { backupId });
}

export async function deleteBackupNative(backupId, confirmed = true) {
  if (!isTauriRuntime()) throw new Error('Exclusão nativa disponível apenas no aplicativo Windows.');
  return await invoke('remove_backup', { backupId, confirmed });
}

export async function openSystemToolNative(toolName) {
  if (!isTauriRuntime()) throw new Error('Ferramentas do Windows exigem o executável Tauri no Windows.');
  return await invoke('open_system_tool', { toolName });
}

export async function askGeminiSupport({ licenseKey, message, history = [], systemInfo = null }) {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) throw new Error('Supabase não configurado no aplicativo.');
  const deviceHash = await getDeviceHashSafe();
  const response = await fetch(`${supabaseUrl}/functions/v1/assistant-chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify({
      license_key: licenseKey,
      device_hash: deviceHash,
      message,
      history: history.slice(-8),
      system_info: systemInfo,
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || result.message || 'Não foi possível consultar o Gemini.');
  return result.answer;
}

export async function installAppUpdateNative(url, sha256) {
  if (!isTauriRuntime()) throw new Error('Atualização automática disponível apenas no aplicativo Windows.');
  return await invoke('install_app_update', { url, sha256 });
}

export async function logNativeEvent(level, message) {
  if (isTauriRuntime()) {
    try { await invoke('log_client_event', { level, message }); } catch { /* não interrompe a operação principal */ }
  }
}


export async function getMouseTweaksNative() {
  if (!isTauriRuntime()) throw new Error('O perfil avançado de mouse exige o aplicativo Windows.');
  return await invoke('get_mouse_tweaks');
}

export async function setMouseTweakNative(name, enabled, confirmed = true) {
  if (!isTauriRuntime()) throw new Error('Os ajustes avançados exigem o aplicativo Windows.');
  return await invoke('set_mouse_tweak', { name, enabled, confirmed });
}


export async function testConnectionNative(customHost = '') {
  if (!isTauriRuntime()) throw new Error('Teste de conexão disponível apenas no aplicativo Windows.');
  return await invoke('test_connection', { customHost: customHost.trim() || null });
}


export async function runFiveMToolNative(tool, confirmed = true) {
  if (!isTauriRuntime()) throw new Error('As ferramentas FiveM exigem o aplicativo Windows.');
  return await invoke('run_fivem_tool', { tool, confirmed });
}

export async function getCrosshairOverlayConfigNative() {
  if (!isTauriRuntime()) throw new Error('A configuração da mira na tela exige o aplicativo Windows.');
  return await invoke('get_crosshair_overlay_config');
}

export async function updateCrosshairOverlayNative(config) {
  if (!isTauriRuntime()) throw new Error('A mira na tela exige o aplicativo Windows.');
  return await invoke('update_crosshair_overlay', { config });
}

export async function setCrosshairOverlayNative(enabled, config) {
  if (!isTauriRuntime()) throw new Error('A mira na tela exige o aplicativo Windows.');
  return await invoke('set_crosshair_overlay', { enabled, config });
}

export async function getInputDevicesNative() {
  if (!isTauriRuntime()) {
    return { supported: false, devices: [], message: 'A detecção automática funciona no aplicativo J4N Fix instalado no Windows.' };
  }
  const devices = await invoke('get_input_devices');
  return { supported: true, devices: Array.isArray(devices) ? devices : [], message: '' };
}
