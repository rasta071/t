import React, { useState } from 'react';
import packageInfo from '../../package.json';
import { openSystemToolNative } from '../services/tauriBridge';
import { Box, History, Sparkles, UserRound, CreditCard, RefreshCw, MonitorCog, Settings2 } from 'lucide-react';

const EXTRA_PAGES = [
  { id:'models3d', label:'Modelos 3D', detail:'Biblioteca de dispositivos', icon:Box },
  { id:'backup', label:'Backup e restauração', detail:'Histórico e reversão de ajustes', icon:History },
  { id:'assistant', label:'Assistente Gemini', detail:'Suporte dentro do aplicativo', icon:Sparkles },
  { id:'profile', label:'Meu perfil', detail:'Chave e dispositivos vinculados', icon:UserRound },
  { id:'subscription', label:'Minha assinatura', detail:'Plano e gerenciamento', icon:CreditCard },
  { id:'updates', label:'Atualizações', detail:'Versão e instalador', icon:RefreshCw },
  { id:'performance', label:'Desempenho', detail:'Energia e ferramentas do Windows', icon:MonitorCog },
  { id:'customization', label:'Personalização', detail:'Preferências da interface', icon:Settings2 },
];

export default function SettingsPage({ onNavigate }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const open = async (tool, label) => {
    setBusy(true); setMessage('');
    try { setMessage(await openSystemToolNative(tool) || `${label} aberto.`); }
    catch (error) { setMessage(`Não foi possível abrir ${label}: ${error.message || error}`); }
    finally { setBusy(false); }
  };

  return (
    <div className="precision-page">
      <header className="precision-page-heading"><div><h2>Configurações</h2><p>Preferências e ferramentas do J4N Fix</p></div></header>
      <section className="pvp-panel">
        <h3>J4N Fix — Commercial Edition</h3>
        <p><strong>Versão:</strong> {packageInfo.version}</p>
        <p><strong>Plataforma:</strong> Windows 10/11 • Aplicativo nativo Tauri</p>
        <p><strong>Inicialização:</strong> requer permissão de administrador (UAC)</p>
        <p><strong>Logs:</strong> ProgramData\\J4NFixCommercial\\j4nfix.log</p>
        <small className="pvp-footnote">Os logs locais não incluem sua chave de licença nem a chave da API Gemini.</small>
      </section>

      <div className="pvp-section-label">OUTRAS FERRAMENTAS J4N</div>
      <div className="settings-tools-grid">
        {EXTRA_PAGES.map(({id,label,detail,icon:Icon}) => (
          <button type="button" key={id} className="settings-tool-card" onClick={() => onNavigate?.(id)}>
            <span className="settings-tool-icon"><Icon size={17}/></span>
            <span><strong>{label}</strong><small>{detail}</small></span>
            <span className="settings-tool-arrow">›</span>
          </button>
        ))}
      </div>

      <section className="pvp-panel">
        <h3>Diagnóstico rápido</h3>
        <p>Abra ferramentas oficiais do Windows para conferir o computador.</p>
        <div className="settings-diagnostic-actions">
          <button className="btn-secondary" disabled={busy} onClick={() => open('msinfo32','Informações do Sistema')}>Informações do Sistema</button>
          <button className="btn-secondary" disabled={busy} onClick={() => open('dxdiag','Diagnóstico DirectX')}>Diagnóstico DirectX</button>
          <button className="btn-secondary" disabled={busy} onClick={() => open('taskmgr','Gerenciador de Tarefas')}>Gerenciador de Tarefas</button>
        </div>
        {message && <p role="status">{message}</p>}
      </section>
    </div>
  );
}
