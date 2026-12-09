import React, { useState } from 'react';
import { openSystemToolNative } from '../services/tauriBridge';

const TOOLS = [
  { cmd: 'taskmgr', label: 'Gerenciador de Tarefas' },
  { cmd: 'msinfo32', label: 'Informações do Sistema' },
  { cmd: 'resmon', label: 'Monitor de Recursos' },
  { cmd: 'dxdiag', label: 'Diagnóstico do DirectX' },
  { cmd: 'diskmgmt.msc', label: 'Gerenciamento de Disco' },
  { cmd: 'ncpa.cpl', label: 'Configurações de Rede' },
  { cmd: 'rstrui.exe', label: 'Restauração do Sistema' },
  { cmd: 'control', label: 'Ferramentas e Painel de Controle' },
];

export default function SystemToolsPage() {
  const [status, setStatus] = useState('');

  const handleOpen = async (cmd) => {
    setStatus('');
    try {
      const res = await openSystemToolNative(cmd);
      setStatus(res);
    } catch (err) {
      setStatus(`Erro: ${err.message || err}`);
    }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Sistema</h2>
      {status && <div className="card" style={{ marginBottom: 16 }}>{status}</div>}
      <div className="grid-cards">
        {TOOLS.map((t) => (
          <div className="card" key={t.cmd}>
            <h3 style={{ marginTop: 0 }}>{t.label}</h3>
            <button className="btn-secondary" onClick={() => handleOpen(t.cmd)}>
              Abrir ferramenta
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
