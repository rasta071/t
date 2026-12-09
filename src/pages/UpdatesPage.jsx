import React, { useState } from 'react';
import { ArrowDownToLine, CheckCircle2, Download, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import packageInfo from '../../package.json';
import { installAppUpdateNative, isTauriRuntime } from '../services/tauriBridge';

const MANIFEST_URL = 'https://raw.githubusercontent.com/rasta071/t/main/update/latest.json';
const CURRENT_VERSION = packageInfo.version;

function isNewerVersion(candidate, current) {
  const parse = (value) => String(value || '').replace(/^v/, '').split('.').map((part) => Number.parseInt(part, 10) || 0);
  const a = parse(candidate);
  const b = parse(current);
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] || 0) > (b[i] || 0)) return true;
    if ((a[i] || 0) < (b[i] || 0)) return false;
  }
  return false;
}

export default function UpdatesPage() {
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [manifest, setManifest] = useState(null);
  const [state, setState] = useState('idle');
  const [message, setMessage] = useState('');

  const checkForUpdates = async () => {
    if (checking) return;
    setChecking(true);
    setManifest(null);
    setMessage('');
    setState('checking');
    try {
      const response = await fetch(MANIFEST_URL, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        if (response.status === 404) throw new Error('Ainda não há uma versão publicada no canal de atualizações.');
        throw new Error(`O servidor de atualizações respondeu ${response.status}.`);
      }
      const data = await response.json();
      const target = data?.windows;
      if (!data?.version || !target?.url || !/^[a-f0-9]{64}$/i.test(target?.sha256 || '')) {
        throw new Error('O manifesto de atualização está incompleto ou inválido.');
      }
      if (!isNewerVersion(data.version, CURRENT_VERSION)) {
        setState('current');
        setManifest(data);
        setMessage('Você já está usando a versão mais recente do J4N Fix.');
      } else {
        setState('available');
        setManifest(data);
        setMessage(`A versão ${data.version} está disponível.`);
      }
    } catch (error) {
      setState('error');
      setMessage(error.message || 'Não foi possível verificar atualizações.');
    } finally {
      setChecking(false);
    }
  };

  const install = async () => {
    if (!manifest?.windows?.url || !manifest?.windows?.sha256 || installing) return;
    if (!isTauriRuntime()) {
      setMessage('A instalação automática só está disponível no aplicativo Windows instalado.');
      return;
    }
    setInstalling(true);
    setMessage('Baixando o instalador e verificando a integridade do arquivo...');
    try {
      await installAppUpdateNative(manifest.windows.url, manifest.windows.sha256);
      setMessage('Atualização verificada. O J4N Fix será fechado e o instalador será iniciado.');
      setState('installing');
    } catch (error) {
      setState('error');
      setMessage(error.message || 'Não foi possível iniciar a atualização.');
      setInstalling(false);
    }
  };

  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">J4N FIX • SOFTWARE</div>
          <h2>Atualizações</h2>
          <p>Verifique novas versões e atualize o aplicativo sem procurar outro instalador manualmente.</p>
        </div>
        <span className="device-status-pill"><ShieldCheck size={14} /> CANAL OFICIAL</span>
      </header>

      <section className="device-glass-card update-current-card">
        <div className="update-icon-wrap"><RefreshCw size={24} /></div>
        <div className="update-current-copy">
          <div className="device-card-label">VERSÃO INSTALADA</div>
          <div className="profile-main-value">v{CURRENT_VERSION}</div>
          <p>O J4N Fix consulta o manifesto publicado no repositório oficial do projeto.</p>
        </div>
        <div className="update-current-actions">
          <button className="btn-primary" onClick={checkForUpdates} disabled={checking || installing}>
            <RefreshCw size={15} className={checking ? 'spin' : ''} />
            {checking ? 'Verificando...' : 'Verificar atualizações'}
          </button>
        </div>
      </section>

      {state === 'available' && manifest && (
        <section className="device-glass-card update-result-card">
          <div className="device-card-label"><ArrowDownToLine size={15} /> NOVA VERSÃO DISPONÍVEL</div>
          <h3>J4N Fix v{manifest.version}</h3>
          <p>{manifest.notes || 'Melhorias e correções do J4N Fix.'}</p>
          <button className="btn-primary" onClick={install} disabled={installing}>
            <Download size={15} /> {installing ? 'Preparando atualização...' : 'Atualizar agora'}
          </button>
        </section>
      )}

      {state === 'current' && (
        <div className="device-feedback device-feedback-success"><CheckCircle2 size={17} /> {message}</div>
      )}
      {state === 'error' && (
        <div className="device-feedback device-feedback-warning"><AlertTriangle size={17} /> {message}</div>
      )}
      {state === 'installing' && (
        <div className="device-feedback device-feedback-success"><CheckCircle2 size={17} /> {message}</div>
      )}
      {state === 'idle' && (
        <section className="device-glass-card update-info-card">
          <h3>Como funciona</h3>
          <p>Quando uma nova versão estável for publicada, o J4N Fix detecta a atualização, baixa o instalador oficial, confere o SHA-256 e inicia a instalação do próprio aplicativo. O Windows poderá solicitar confirmação de administrador.</p>
        </section>
      )}
      {state === 'checking' && <div className="device-feedback">Consultando o canal de atualizações...</div>}
    </div>
  );
}
