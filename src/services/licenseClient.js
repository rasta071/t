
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
    // Falha de armazenamento local
  }
}

export async function validateLicenseRemote(licenseKey) {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return {
      valid: false,
      status: 'unconfigured',
      message: 'Supabase não configurado.',
    };
  }

  try {
    const response = await fetch(
      `${supabaseUrl}/functions/v1/license-validate2`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          license_key: licenseKey.trim().toUpperCase(),
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return {
        valid: false,
        status: 'server_error',
        message: result.message || result.error || 'Erro ao validar licença.',
      };
    }

    return result;
  } catch (error) {
    console.error('Erro ao conectar com Supabase:', error);

    return {
      valid: false,
      status: 'connection_error',
      message: 'Falha de conexão ao validar a licença. Verifique sua internet e tente novamente.',
    };
  }
}

