import { getDeviceHashSafe } from './tauriBridge';

const STORAGE_KEY = 'j4nfix_saved_license_key';

export function getRememberedKey() {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setRememberedKey(key, remember) {
  try {
    if (remember && key.trim()) {
      localStorage.setItem(STORAGE_KEY, key.trim().toUpperCase());
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Falha de armazenamento local tratada sem quebrar ativação
  }
}

export async function validateLicenseRemote(licenseKey) {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return {
      valid: false,
      status: 'unconfigured',
      message: 'Supabase não configurado (.env). Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.',
    };
  }

  const deviceHash = await getDeviceHashSafe();

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/validate-license`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        licenseKey: licenseKey.trim().toUpperCase(),
        deviceHash,
        deviceLabel: navigator.platform || 'Windows',
      }),
    });

    return await response.json();
  } catch {
    return {
      valid: false,
      status: 'connection_error',
      message: 'Falha de conexão ao validar a licença. Verifique sua internet e tente novamente.',
    };
  }
}
