import { getDeviceHashSafe, getLegacyDeviceHashSafe, isTauriRuntime } from './tauriBridge';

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
    console.error('Não foi possível salvar a licença.');
  }
}

export function maskRememberedKey(key) {
  const normalized = typeof key === 'string' ? key.trim().toUpperCase() : '';
  const match = normalized.match(/^(J4NF)-([ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4})-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/);
  if (!match) return 'J4NF-****-****-****-****';
  return match[1] + '-' + match[2] + '-****-****-****';
}

export async function validateLicenseRemote(licenseKey) {
  if (!isTauriRuntime()) {
    return {
      valid: false,
      status: 'runtime_required',
      message: 'A ativação da licença só pode ser feita no aplicativo J4N Fix instalado no Windows.',
    };
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) {
    return {
      valid: false,
      status: 'unconfigured',
      message: 'Supabase não configurado.',
    };
  }

  if (!licenseKey || !licenseKey.trim()) {
    return {
      valid: false,
      status: 'invalid_key',
      message: 'Informe uma chave de licença.',
    };
  }

  try {
    const deviceHash = await getDeviceHashSafe();
    const legacyDeviceHash = await getLegacyDeviceHashSafe();

    const response = await fetch(
      `${supabaseUrl}/functions/v1/license-validate`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
          Authorization: `Bearer ${anonKey}`,
        },
        body: JSON.stringify({
          license_key: licenseKey.trim().toUpperCase(),
          device_hash: deviceHash,
          legacy_device_hash: legacyDeviceHash,
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      return {
        valid: false,
        status: 'server_error',
        message:
          result.message ||
          result.error ||
          'Erro ao validar licença.',
      };
    }

    return result;
  } catch (error) {
    console.error('Erro ao validar licença:', error);

    return {
      valid: false,
      status: 'connection_error',
      message:
        'Falha de conexão ao validar a licença. Verifique sua internet e tente novamente.',
    };
  }
}
