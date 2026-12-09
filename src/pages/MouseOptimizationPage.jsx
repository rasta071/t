import React, { useEffect, useState } from 'react';
import { Mouse, SlidersHorizontal, ShieldCheck, RotateCcw } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import Mouse3DViewer from '../components/Mouse3DViewer';
import { getOptimizationSettingsNative, setMouseSettingsNative } from '../services/tauriBridge';

const MOUSE_MODELS = [
  { id: 'attack_shark_x3', name: 'Attack Shark X3', detail: 'Modelo simétrico ultraleve • prévia 3D ilustrativa' },
  { id: 'ergonomic', name: 'Mouse ergonômico universal', detail: 'Formato ergonômico • prévia 3D ilustrativa' },
];

export default function MouseOptimizationPage({ onActionComplete }) {
  const [model, setModel] = useState('attack_shark_x3');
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
    setBusy(true);
    setMessage('');
    setConfirmOpen(false);
    try {
      const backup = await setMouseSettingsNative(sensitivity, enhancePrecision, true);
      setMessage(`Configurações aplicadas. Backup salvo: ${backup.id}`);
      onActionComplete?.();
    } catch (error) {
      setMessage(`Não foi possível aplicar: ${error.message || error}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">01 • MOUSE</div>
          <h2>Menos delay. Mais controle.</h2>
          <p>Selecione seu modelo e configure os ajustes disponíveis no Windows.</p>
        </div>
        <span className="device-status-pill"><ShieldCheck size={14} /> AJUSTES REVERSÍVEIS</span>
      </header>

      <div className="device-hero-grid">
        <section className="device-glass-card device-model-card">
          <div className="device-card-topline">
            <div className="device-card-label"><Mouse size={15} /> MODELO DO MOUSE</div>
            <span className="device-subtle-tag">VISUALIZAÇÃO 3D</span>
          </div>
          <label className="device-field-label" htmlFor="mouse-model-select">Seu dispositivo</label>
          <select id="mouse-model-select" className="input-dark device-model-select" value={model}
            onChange={(event) => setModel(event.target.value)} disabled={busy}>
            {MOUSE_MODELS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <Mouse3DViewer profile={model} zoom={4.2} autoRotate />
          <div className="device-model-caption">
            <strong>{MOUSE_MODELS.find((item) => item.id === model)?.name}</strong>
            <span>{MOUSE_MODELS.find((item) => item.id === model)?.detail}</span>
          </div>
          <p className="device-disclaimer">A prévia representa o formato do dispositivo. A seleção não altera firmware, DPI ou polling rate do mouse.</p>
        </section>

        <section className="device-glass-card device-controls-card">
          <div className="device-card-label"><SlidersHorizontal size={15} /> CONFIGURAÇÕES DO WINDOWS</div>
          <h3>Seu mouse, do seu jeito.</h3>
          <p className="device-section-description">Os controles abaixo alteram apenas as configurações documentadas do ponteiro do Windows e permitem restauração pelo backup.</p>

          <div className="device-setting-block">
            <div className="device-setting-heading">
              <div><strong>Velocidade do ponteiro</strong><small>Velocidade global do cursor no Windows</small></div>
              <span className="device-value-chip">{sensitivity} / 20</span>
            </div>
            <input className="device-range" aria-label="Velocidade do ponteiro" type="range" min="1" max="20"
              value={sensitivity} onChange={(event) => setSensitivity(Number(event.target.value))} />
            <div className="device-range-labels"><span>Lenta</span><span>Rápida</span></div>
          </div>

          <label className="device-toggle-row">
            <span className="device-toggle-icon"><Mouse size={17} /></span>
            <span className="device-toggle-copy"><strong>Aprimorar precisão do ponteiro</strong><small>Controla a aceleração do ponteiro do Windows.</small></span>
            <input type="checkbox" checked={enhancePrecision} onChange={(event) => setEnhancePrecision(event.target.checked)} disabled={busy} />
          </label>

          <div className="device-fact-grid">
            <div className="device-fact"><span>Aplicação</span><strong>Windows</strong></div>
            <div className="device-fact"><span>Backup</span><strong>Antes de alterar</strong></div>
          </div>

          <div className="device-actions-row">
            <button className="btn-primary" disabled={!loaded || busy} onClick={() => setConfirmOpen(true)}>
              {busy ? 'Aplicando...' : 'Aplicar otimização'}
            </button>
            <span className="device-action-hint"><RotateCcw size={13} /> Restaurável em Backup e restauração</span>
          </div>
        </section>
      </div>

      {message && <div className="device-feedback" role="status">{message}</div>}
      <ConfirmModal open={confirmOpen} title="Aplicar configurações do mouse"
        description="O J4N Fix salva os valores atuais do Registro do Windows antes de aplicar os ajustes. Você poderá restaurar o backup."
        onConfirm={apply} onCancel={() => setConfirmOpen(false)} />
    </div>
  );
}
