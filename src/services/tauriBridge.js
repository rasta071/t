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

export async function getDeviceHashSafe() {
  if (!isTauriRuntime()) {
    return 'browser-preview-not-a-device-lock';
  }
  return await invoke('get_device_fingerprint');
}

export async function setPowerPlanNative(mode, confirmed = true) {
  if (!isTauriRuntime()) {
    throw new Error('Operação nativa disponível apenas no aplicativo Windows compilado.');
  }
  return await invoke('set_power_plan', { mode, confirmed });
}

export async function cleanTempFilesNative(confirmed = true) {
  if (!isTauriRuntime()) {
    throw new Error('Operação nativa disponível apenas no aplicativo Windows compilado.');
  }
  return await invoke('clean_temp_files', { confirmed });
}

export async function listBackupsNative() {
  if (!isTauriRuntime()) {
    return [];
  }
  return await invoke('list_backups');
}

export async function restoreBackupNative(backupId) {
  if (!isTauriRuntime()) {
    throw new Error('Restauração nativa disponível apenas no aplicativo Windows compilado.');
  }
  return await invoke('restore_backup', { backupId });
}

export async function deleteBackupNative(backupId, confirmed = true) {
  if (!isTauriRuntime()) {
    throw new Error('Exclusão nativa disponível apenas no aplicativo Windows compilado.');
  }
  return await invoke('remove_backup', { backupId, confirmed });
}

export async function openSystemToolNative(toolName) {
  if (!isTauriRuntime()) {
    throw new Error('Ferramentas do Windows exigem o executável Tauri no Windows.');
  }
  return await invoke('open_system_tool', { toolName });
}

export async function logNativeEvent(level, message) {
  if (isTauriRuntime()) {
    try {
      await invoke('log_client_event', { level, message });
    } catch {
      // Ignora falha de log para não interromper fluxo principal
    }
  }
}
