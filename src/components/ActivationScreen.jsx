import React, { useState } from 'react';
import { KeyRound, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  getRememberedKey,
  maskRememberedKey,
  setRememberedKey,
  validateLicenseRemote,
} from '../services/licenseClient';

const PLAN_LABELS = { basic: 'Essential', plus: 'Performance', ultimate: 'Ultimate' };
const reactivationUrl = import.meta.env.VITE_KIWIFY_REACTIVATION_URL || 'https://pay.kiwify.com.br/Vhdudr7';

export default function ActivationScreen({ onAuthenticated }) {
  const initialKey = getRememberedKey();
  const [rememberedKey, setRememberedKeyState] = useState(initialKey);
  const [licenseKey, setLicenseKey] = useState('');
  const [editingKey, setEditingKey] = useState(!initialKey);
  const [remember, setRemember] = useState(Boolean(initialKey));
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const keyToValidate = rememberedKey && !editingKey ? rememberedKey : licenseKey;
    const normalizedKey = keyToValidate.trim().toUpperCase();

    if (!normalizedKey) {
      setResult({ valid: false, status: 'invalid', message: 'Cole sua chave de licença.' });
      return;
    }

    setLoading(true);
    setResult(null);
    const res = await validateLicenseRemote(normalizedKey);
    setLoading(false);

    const finalResult = {
      ...res,
      message: res.message || (res.valid
        ? 'Licença validada com sucesso!'
        : res.status === 'connection_error'
          ? 'Falha de conexão com o servidor. Verifique sua internet.'
          : res.status === 'server_error'
            ? 'Erro no servidor ao validar a licença. Tente novamente.'
            : 'Licença inválida ou não encontrada. Verifique sua chave e tente novamente.'),
    };
    setResult(finalResult);

    if (res.valid) {
      setRememberedKey(normalizedKey, remember);
      const nextRememberedKey = remember ? normalizedKey : '';
      setRememberedKeyState(nextRememberedKey);
      setEditingKey(!remember);
      setLicenseKey('');
      onAuthenticated({
        ...res,
        licenseKey: normalizedKey,
        planName: PLAN_LABELS[res.plan] || res.plan || 'Não informado',
        status: 'Ativa',
        expiresAt: res.expires_at || null,
        devicesUsed: res.active_devices ?? null,
        deviceLimit: res.max_devices ?? null,
      });
    }
  };

  const useSavedKey = () => {
    setEditingKey(false);
    setLicenseKey('');
    setResult(null);
  };

  const changeKey = () => {
    setEditingKey(true);
    setLicenseKey('');
    setResult(null);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }}>
      <form className="card" onSubmit={handleSubmit} style={{ width: 'min(440px, 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
          <div style={{ width: 38, height: 38, borderRadius: 8, background: 'linear-gradient(135deg, #2563eb, #38bdf8)', display: 'grid', placeItems: 'center', fontWeight: 800, color: '#fff' }}>JF</div>
          <div><h2 style={{ margin: 0 }}>J4N Fix</h2><small style={{ color: 'var(--accent-metallic)' }}>Commercial Edition • v2.0.0</small></div>
        </div>

        <label style={{ display: 'block', fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>
          Chave de licença
        </label>
        <input
          className="input-dark"
          type="text"
          placeholder="J4NF-XXXX-XXXX-XXXX-XXXX"
          value={rememberedKey && !editingKey ? maskRememberedKey(rememberedKey) : licenseKey}
          onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
          readOnly={Boolean(rememberedKey && !editingKey)}
          disabled={loading}
          autoComplete="off"
          spellCheck={false}
          aria-label={rememberedKey && !editingKey ? 'Chave salva, exibida parcialmente por segurança' : 'Cole a chave de licença'}
          style={{ marginBottom: 8, letterSpacing: '0.8px' }}
        />

        {rememberedKey && !editingKey ? (
          <button type="button" className="btn-secondary" onClick={changeKey} disabled={loading}
            style={{ width: '100%', marginBottom: 14 }}>
            Trocar chave salva
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            {rememberedKey && (
              <button type="button" className="btn-secondary" onClick={useSavedKey} disabled={loading}
                style={{ flex: 1 }}>
                Usar chave salva
              </button>
            )}
          </div>
        )}

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 18, cursor: 'pointer' }}>
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} disabled={loading} />
          Lembrar minha key neste dispositivo
        </label>

        <button className="btn-primary" type="submit" disabled={loading} style={{ width: '100%' }}>
          {loading ? 'Validando no servidor...' : 'Validar e entrar'}
        </button>

        {result && <div style={{ marginTop: 14, padding: 12, borderRadius: 8,
          background: result.valid ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)',
          border: result.valid ? '1px solid var(--ok)' : '1px solid var(--danger)',
          display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
          {result.valid ? <ShieldCheck size={18} color="#22c55e" /> : <AlertCircle size={18} color="#ef4444" />}
          <span>{result.message}</span>
        </div>}

        {result && !result.valid && /reativar/i.test(result.message || '') && (
          <div style={{ marginTop: 12, fontSize: 13 }}>
            {reactivationUrl ? (
              <a className="btn-primary" href={reactivationUrl} target="_blank" rel="noreferrer"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}>
                Comprar reativação pela Kiwify
              </a>
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>
                O checkout de reativação ainda não foi configurado. Entre em contato com o suporte J4N Fix.
              </p>
            )}
          </div>
        )}

        <div style={{ marginTop: 16, fontSize: 12, color: 'var(--text-secondary)' }}>
          <KeyRound size={13} style={{ verticalAlign: 'middle', marginRight: 5 }} />
          Sua chave fica parcialmente oculta na tela após ser salva. A validação usa a chave original armazenada.
        </div>
      </form>
    </div>
  );
}
