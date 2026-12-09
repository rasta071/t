import React, { useEffect, useState } from 'react';
import { Mouse, SlidersHorizontal, ShieldCheck, RotateCcw, Check } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import Mouse3DViewer from '../components/Mouse3DViewer';
import { getOptimizationSettingsNative, setMouseSettingsNative } from '../services/tauriBridge';

const MOUSE_MODELS = [
  {
    id: 'attack_shark_x3',
    preview: 'generic_mouse',
    name: 'Attack Shark X3',
    detail: 'Perfil selecionado • prévia 3D genérica, sem CAD oficial disponível',
    badge: 'ATTACK SHARK',
  },
  {
    id: 'logitech_g_pro_x_superlight',
    preview: 'logitech_g_pro_x_superlight',
    name: 'Logitech G PRO X SUPERLIGHT',
    detail: 'Modelo 3D de referência com licença CC BY e crédito ao autor',
    badge: 'LOGITECH',
  },
];

export default function MouseOptimizationPage({ onActionComplete }) {
  const [model, setModel] = useState('attack_shark_x3');
  const [sensitivity, setSensitivity] = useState(10);
  const [enhancePrecision, setEnhancePrecision] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  const selected = MOUSE_MODELS.find((item) => item.id === model) || MOUSE_MODELS[0];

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
      setMessage(`Preferências globais do mouse aplicadas. Backup salvo: ${backup.id}`);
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
          <h2>Seu mouse. Seu controle.</h2>
          <p>Selecione o perfil do dispositivo e ajuste as preferências de ponteiro do Windows.</p>
        </div>
        <span className="device-status-pill"><ShieldCheck size={14} /> AJUSTES REVERSÍVEIS</span>
      </header>

      <section className="device-glass-card">
        <div className="device-card-topline">
          <div className="device-card-label"><Mouse size={15} /> SELECIONE SEU MOUSE</div>
          <span className="device-subtle-tag">PERFIL DO DISPOSITIVO</span>
        </div>
        <div className="device-model-choice-grid">
          {MOUSE_MODELS.map((item) => (
            <button key={item.id} type="button" className={`device-model-choice ${model === item.id ? 'is-selected' : ''}`}
              onClick={() => setModel(item.id)} disabled={busy} aria-pressed={model === item.id}>
              <span className="device-choice-icon"><Mouse size={22} /></span>
              <span className="device-choice-copy"><small>{item.badge}</small><strong>{item.name}</strong><span>{item.detail}</span></span>
              {model === item.id && <Check className="device-choice-check" size={17} />}
            </button>
          ))}
        </div>
      </section>

      <div className="device-hero-grid">
        <section className="device-glass-card device-model-card">
          <div className="device-card-topline">
            <div className="device-card-label"><Mouse size={15} /> REFERÊNCIA VISUAL 3D</div>
            <span className="device-subtle-tag">SKETCHFAB</span>
          </div>
          <Mouse3DViewer profile={selected.preview} autoRotate />
          <div className="device-model-caption">
            <strong>{selected.name}</strong>
            <span>Prévia 3D genérica; não é uma reprodução CAD oficial deste dispositivo.</span>
          </div>
          <p className="device-disclaimer">
            Para o Attack Shark X3, ainda não foi encontrado um CAD 3D autorizado para uso comercial; por isso a prévia é genérica. O Logitech usa um modelo Sketchfab CC BY com crédito visível. Os controles ao lado alteram apenas a velocidade e a aceleração globais do ponteiro do Windows — não modificam DPI, polling rate, botões, firmware ou memória interna.
          </p>
        </section>

        <section className="device-glass-card device-controls-card">
          <div className="device-card-label"><SlidersHorizontal size={15} /> CONFIGURAÇÕES DO WINDOWS</div>
          <h3>Controle do ponteiro.</h3>
          <p className="device-section-description">Ajuste a velocidade do ponteiro e a aceleração. O J4N Fix registra os valores anteriores antes de aplicar as alterações.</p>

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
            <span className="device-toggle-copy"><strong>Aprimorar precisão do ponteiro</strong><small>Ativa ou desativa a aceleração do ponteiro do Windows.</small></span>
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
