import React, { useEffect, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { getOptimizationSettingsNative, setGameModeNative } from '../services/tauriBridge';

export default function GamingPage({ onActionComplete }) {
  const [enabled, setEnabled] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    getOptimizationSettingsNative().then((settings) => {
      if (!alive) return;
      const values = settings?.gaming || {};
      const a = values.AllowAutoGameMode?.value;
      const b = values.AutoGameModeEnabled?.value;
      if (a != null || b != null) setEnabled(String(a ?? b) === '1');
      setLoaded(true);
    }).catch((error) => { if (alive) { setMessage(error.message || String(error)); setLoaded(true); } });
    return () => { alive = false; };
  }, []);

  const apply = async () => {
    if (pending == null) return;
    setBusy(true); setMessage('');
    try {
      const backup = await setGameModeNative(pending, true);
      setEnabled(pending);
      setMessage(`Modo de Jogo ${pending ? 'ativado' : 'desativado'}. Backup salvo: ${backup.id}`);
      onActionComplete?.();
    } catch (error) { setMessage(`Falha: ${error.message || error}`); }
    finally { setBusy(false); setPending(null); }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Jogos</h2>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Modo de Jogo do Windows</h3>
        <p>O Windows prioriza recursos do sistema enquanto um jogo está em execução. O J4N Fix altera somente as preferências do Game Bar relacionadas ao Modo de Jogo.</p>
        <p><strong>Status lido do Registro:</strong> {!loaded ? 'Lendo...' : enabled == null ? 'Não definido no Registro' : enabled ? 'Ativado' : 'Desativado'}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-primary" disabled={!loaded || busy || enabled} onClick={() => setPending(true)}>Ativar Modo de Jogo</button>
          <button className="btn-secondary" disabled={!loaded || busy || !enabled} onClick={() => setPending(false)}>Desativar Modo de Jogo</button>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 16 }}>
          O aplicativo não desativa Defender, Firewall, Windows Update ou serviços de segurança. Não existe ganho garantido de FPS;
          o efeito depende do jogo e da configuração do computador.
        </p>
      </div>
      {message && <div className="card" role="status" style={{ marginTop: 16 }}>{message}</div>}
      <ConfirmModal open={pending != null} title="Alterar Modo de Jogo"
        description={pending ? 'Ativar o Modo de Jogo e salvar o estado atual para restauração?' : 'Desativar o Modo de Jogo e salvar o estado atual para restauração?'}
        onConfirm={apply} onCancel={() => setPending(null)} />
    </div>
  );
}
