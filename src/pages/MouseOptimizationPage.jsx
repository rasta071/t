import React, { useEffect, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { getOptimizationSettingsNative, setMouseSettingsNative } from '../services/tauriBridge';

export default function MouseOptimizationPage({ onActionComplete }) {
  const [sensitivity, setSensitivity] = useState(10);
  const [enhancePrecision, setEnhancePrecision] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    getOptimizationSettingsNative().then((settings) => {
      if (!alive) return;
      const mouse = settings?.mouse || {};
      const read = (key, fallback) => mouse[key]?.value != null ? Number(mouse[key].value) : fallback;
      setSensitivity(Math.min(20, Math.max(1, read('MouseSensitivity', 10))));
      setEnhancePrecision(read('MouseSpeed', 0) === 1);
      setLoaded(true);
    }).catch((error) => {
      if (alive) { setMessage(error.message || String(error)); setLoaded(true); }
    });
    return () => { alive = false; };
  }, []);

  const apply = async () => {
    setBusy(true); setMessage(''); setConfirmOpen(false);
    try {
      const backup = await setMouseSettingsNative(sensitivity, enhancePrecision, true);
      setMessage(\`Configuração aplicada. Backup real salvo: \${backup.id}\`);
      onActionComplete?.();
    } catch (error) {
      setMessage(\`Não foi possível aplicar: \${error.message || error}\`);
    } finally { setBusy(false); }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Otimização de mouse</h2>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Velocidade do ponteiro</h3>
        <p style={{ color: 'var(--text-secondary)' }}>Ajusta a velocidade do ponteiro no Windows sem instalar programas extras.</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <input aria-label="Velocidade do ponteiro" type="range" min="1" max="20" value={sensitivity}
            onChange={(e) => setSensitivity(Number(e.target.value))} style={{ flex: '1 1 220px' }} />
          <strong>{sensitivity} / 20</strong>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 18 }}>
          <input id="mouse-precision" type="checkbox" checked={enhancePrecision}
            onChange={(e) => setEnhancePrecision(e.target.checked)} />
          <label htmlFor="mouse-precision">Aprimorar precisão do ponteiro (aceleração do Windows)</label>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
          Para jogos competitivos, muitos jogadores preferem desativar a aceleração e manter a mesma sensibilidade no jogo.
          A escolha depende da sua preferência.
        </p>
        <button className="btn-primary" disabled={!loaded || busy} onClick={() => setConfirmOpen(true)}>
          {busy ? 'Aplicando...' : 'Aplicar configurações'}
        </button>
      </div>
      {message && <div className="card" role="status">{message}</div>}
      <ConfirmModal open={confirmOpen} title="Aplicar configurações de mouse"
        description="O J4N Fix vai salvar os valores atuais do Registro e aplicar os novos. Você poderá restaurar o backup."
        onConfirm={apply} onCancel={() => setConfirmOpen(false)} />
    </div>
  );
}
