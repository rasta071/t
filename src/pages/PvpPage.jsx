import React, { useState } from 'react';
import { Activity, Wifi, Gauge, CircleHelp, RefreshCw } from 'lucide-react';
import { testConnectionNative } from '../services/tauriBridge';
import PvpProfilePanel from '../components/PvpProfilePanel';

function Metric({ value, suffix = 'ms', label }) {
  return <span className="pvp-metric"><strong>{value == null ? '—' : value}</strong><small>{suffix} {label}</small></span>;
}

export default function PvpPage() {
  const [customHost, setCustomHost] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const runTest = async () => {
    setBusy(true);
    setMessage('');
    try {
      const data = await testConnectionNative(customHost);
      setResults(data || []);
      setMessage('Teste concluído. Os resultados mostram ICMP para os hosts selecionados.');
    } catch (error) {
      setMessage(error.message || String(error));
    } finally { setBusy(false); }
  };

  return (
    <div className="precision-page pvp-page">
      <header className="precision-page-heading">
        <div><h2>PvP</h2><p>Conexão, latência e ferramentas de diagnóstico de rede</p></div>
        <button className="btn-secondary" onClick={runTest} disabled={busy}>
          <RefreshCw size={14} className={busy ? 'spin' : ''} /> Atualizar teste
        </button>
      </header>

      <div className="pvp-top-grid">
        <section className="pvp-panel">
          <div className="pvp-panel-title"><Wifi size={16} /> Teste de conexão</div>
          <p>Ping, jitter e perda de pacotes</p>
          <div className="pvp-results">
            {['Cloudflare', 'Google', 'Seu servidor'].map((name) => {
              const result = results.find(item => item.name === name);
              if (name === 'Seu servidor' && !customHost.trim() && !result) return null;
              return (
                <div className="pvp-result-row" key={name}>
                  <strong>{name}</strong>
                  <span>
                    {result
                      ? result.avg_ms == null ? 'Sem resposta' : `${result.avg_ms} ms · ±${result.jitter_ms ?? '—'} · ${result.loss_percent}%`
                      : '—'}
                  </span>
                </div>
              );
            })}
          </div>
          <label className="pvp-custom-label" htmlFor="pvp-host">IP ou hostname do seu servidor (opcional)</label>
          <input id="pvp-host" className="input-dark" value={customHost} onChange={e => setCustomHost(e.target.value)}
            placeholder="ex.: 123.45.67.89:30120" maxLength={253} />
          <div className="pvp-actions">
            <button className="btn-primary" disabled={busy} onClick={runTest}>
              {busy ? 'Testando...' : 'Testar conexão →'}
            </button>
          </div>
          <small className="pvp-footnote">O teste usa ICMP; uma porta informada é ignorada. Servidores que bloqueiam ping podem aparecer sem resposta mesmo estando online.</small>
        </section>

        <section className="pvp-panel">
          <div className="pvp-panel-title"><Gauge size={16} /> Polling Rate do Mouse</div>
          <p>Verifique quantas amostras de entrada o dispositivo entrega por segundo.</p>
          <div className="pvp-polling-value">— <small>Hz</small></div>
          <div className="pvp-polling-state">Medição Raw Input ainda não implementada</div>
          <button className="btn-secondary" disabled title="Não exibe números estimados">
            Iniciar teste <CircleHelp size={14} />
          </button>
          <small className="pvp-footnote">O J4N Fix não exibirá 500/1000/4000 Hz sem medir os eventos reais do mouse no Windows.</small>
        </section>
      </div>

      <div className="pvp-section-label">AJUSTES DE FPS E REDE</div>
      <section className="pvp-panel pvp-notice-panel">
        <div className="pvp-panel-title"><Activity size={16} /> Diagnóstico de latência</div>
        <p>Os próximos controles de Game DVR, HAGS e QoS serão conectados individualmente com leitura do estado atual e backup antes da alteração.</p>
        <span className="pvp-coming-soon">Controles avançados em preparação</span>
      </section>

      <PvpProfilePanel />

      {message && <div className="device-feedback" role="status">{message}</div>}
    </div>
  );
}
