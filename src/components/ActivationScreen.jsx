
import React, { useState } from 'react';
import { KeyRound, ShieldCheck, AlertCircle } from 'lucide-react';
import {
  getRememberedKey,
  setRememberedKey,
  validateLicenseRemote
} from '../services/licenseClient';

export default function ActivationScreen({ onAuthenticated }) {
  const initialKey = getRememberedKey();
  const [licenseKey, setLicenseKey] = useState(initialKey);
  const [remember, setRemember] = useState(Boolean(initialKey));
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!licenseKey.trim()) {
      setResult({
        valid: false,
        status: 'invalid',
        message: 'Informe uma chave de licença válida.'
      });
      return;
    }

    setLoading(true);
    setResult(null);

    const res = await validateLicenseRemote(licenseKey);

    setLoading(false);

    const finalResult = {
      ...res,
      message:
        res.message ||
        (res.valid
          ? 'Licença validada com sucesso!'
          : res.status === 'connection_error'
            ? 'Falha de conexão com o servidor. Verifique sua internet.'
            : res.status === 'server_error'
              ? 'Erro no servidor ao validar a licença. Tente novamente.'
              : 'Licença inválida ou não encontrada. Verifique sua chave e tente novamente.')
    };

    setResult(finalResult);

    if (res.valid) {
      setRememberedKey(licenseKey, remember);

      onAuthenticated({
        ...res,
        licenseKey: licenseKey.trim().toUpperCase()
      });
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: 20
    }}>
      <form
        className="card"
        onSubmit={handleSubmit}
        style={{ width: 'min(440px, 100%)' }}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          marginBottom: 18
        }}>
          <div style={{
            width: 38,
            height: 38,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #2563eb, #38bdf8)',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 800,
            color: '#fff'
          }}>
            JF
          </div>

          <div>
            <h2 style={{ margin: 0 }}>J4N Fix</h2>
            <small style={{ color: 'var(--accent-metallic)' }}>
              Commercial Edition • v1.0.0
            </small>
          </div>
        </div>

        <label style={{
          display: 'block',
          fontSize: 13,
          color: 'var(--text-secondary)',
          marginBottom: 6
        }}>
          Chave de licença
        </label>

        <div style={{ position: 'relative', marginBottom: 14 }}>
          <input
            className="input-dark"
            type="text"
            placeholder="J4NFIX-XXXX-XXXX"
            value={licenseKey}
            onChange={(e) => setLicenseKey(e.target.value)}
            disabled={loading}
          />
        </div>

        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 13,
          marginBottom: 18,
          cursor: 'pointer'
        }}>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          Lembrar minha key neste dispositivo
        </label>

        <button
          className="btn-primary"
          type="submit"
          disabled={loading}
          style={{ width: '100%' }}
        >
          {loading ? 'Validando no servidor...' : 'Acessar painel'}
        </button>

        {result && (
          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 8,
              background: result.valid
                ? 'rgba(34, 197, 94, 0.12)'
                : 'rgba(239, 68, 68, 0.12)',
              border: `1px solid ${
                result.valid ? 'var(--ok)' : 'var(--danger)'
              }`,
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              fontSize: 13
            }}
          >
            {result.valid
              ? <ShieldCheck size={18} color="#22c55e" />
              : <AlertCircle size={18} color="#ef4444" />
            }

            <span>{result.message}</span>
          </div>
        )}

        <div style={{
          marginTop: 16,
          fontSize: 12,
          color: 'var(--text-secondary)'
        }}>
          <KeyRound
            size={13}
            style={{
              verticalAlign: 'middle',
              marginRight: 5
            }}
          />
          A validação de assinatura, validade e dispositivos ocorre no backend.
        </div>
      </form>
    </div>
  );
}
