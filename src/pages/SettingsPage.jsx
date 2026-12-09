import React, { useState } from 'react';
import packageInfo from '../../package.json';
import { openSystemToolNative } from '../services/tauriBridge';

export default function SettingsPage() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const open = async (tool, label) => {
    setBusy(true); setMessage('');
    try { setMessage(await openSystemToolNative(tool) || `${label} aberto.`); }
    catch (error) { setMessage(`Não foi possível abrir ${label}: ${error.message || error}`); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Configurações</h2>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>J4N Fix — Commercial Edition</h3>
        <p><strong>Versão:</strong> {packageInfo.version}</p>
        <p><strong>Plataforma:</strong> Windows 10/11 • Aplicativo nativo Tauri</p>
        <p><strong>Inicialização:</strong> requer permissão de administrador</p>
        <p><strong>Logs:</strong> ProgramData\\J4NFixCommercial\\j4nfix.log</p>
        <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
          Os logs locais ajudam a identificar falhas. Eles não incluem sua chave de licença nem a chave da API Gemini.
        </p>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Diagnóstico rápido</h3>
        <p style={{ color: 'var(--text-secondary)' }}>Abra as ferramentas oficiais do Windows para conferir os componentes do computador.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-secondary" disabled={busy} onClick={() => open('msinfo32', 'Informações do Sistema')}>Informações do Sistema</button>
          <button className="btn-secondary" disabled={busy} onClick={() => open('dxdiag', 'Diagnóstico DirectX')}>Diagnóstico DirectX</button>
          <button className="btn-secondary" disabled={busy} onClick={() => open('taskmgr', 'Gerenciador de Tarefas')}>Gerenciador de Tarefas</button>
        </div>
        {message && <p role="status">{message}</p>}
      </div>
    </div>
  );
}
