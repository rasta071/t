import React, { useEffect, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { getOptimizationSettingsNative, setKeyboardSettingsNative } from '../services/tauriBridge';

export default function KeyboardOptimizationPage({ onActionComplete }) {
  const [repeatRate, setRepeatRate] = useState(31);
  const [repeatDelay, setRepeatDelay] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    getOptimizationSettingsNative().then((settings) => {
      if (!alive) return;
      const keyboard = settings?.keyboard || {};
      if (keyboard.KeyboardSpeed?.value != null) setRepeatRate(Math.max(0, Math.min(31, Number(keyboard.KeyboardSpeed.value))));
      if (keyboard.KeyboardDelay?.value != null) setRepeatDelay(Math.max(0, Math.min(3, Number(keyboard.KeyboardDelay.value))));
    }).catch((error) => { if (alive) setMessage(error.message || String(error)); });
    return () => { alive = false; };
  }, []);

  const apply = async () => {
    setBusy(true); setMessage(''); setConfirmOpen(false);
    try {
      const backup = await setKeyboardSettingsNative(repeatRate, repeatDelay, true);
      setMessage(\`Configurações aplicadas. Backup real salvo: \${backup.id}\`);
      onActionComplete?.();
    } catch (error) { setMessage(\`Falha: \${error.message || error}\`); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Otimização de teclado</h2>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Repetição de teclas</h3>
        <label style={{ display: 'block', marginBottom: 8 }}>Velocidade de repetição: <strong>{repeatRate} / 31</strong></label>
        <input type="range" min="0" max="31" value={repeatRate}
          onChange={(e) => setRepeatRate(Number(e.target.value))} style={{ width: '100%' }} />
        <label style={{ display: 'block', margin: '18px 0 8px' }}>Atraso antes de repetir: <strong>{['Longo', 'Médio', 'Curto', 'Muito curto'][repeatDelay]}</strong></label>
        <input type="range" min="0" max="3" value={repeatDelay}
          onChange={(e) => setRepeatDelay(Number(e.target.value))} style={{ width: '100%' }} />
        <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
          Velocidade maior faz a tecla repetir mais rápido ao mantê-la pressionada. Atraso menor inicia a repetição antes.
          Isso altera as configurações do usuário no Windows.
        </p>
        <button className="btn-primary" disabled={busy} onClick={() => setConfirmOpen(true)}>
          {busy ? 'Aplicando...' : 'Aplicar configurações'}
        </button>
      </div>
      {message && <div className="card" role="status" style={{ marginTop: 16 }}>{message}</div>}
      <ConfirmModal open={confirmOpen} title="Aplicar ajustes do teclado"
        description="Os valores atuais serão salvos em um backup antes da alteração. Você poderá restaurá-los."
        onConfirm={apply} onCancel={() => setConfirmOpen(false)} />
    </div>
  );
}
