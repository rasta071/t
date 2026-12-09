import React, { useEffect, useState } from 'react';
import { Keyboard, SlidersHorizontal, ShieldCheck, RotateCcw } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import KeyboardSwitchViewer from '../components/KeyboardSwitchViewer';
import { getOptimizationSettingsNative, setKeyboardSettingsNative } from '../services/tauriBridge';

const KEYBOARD_MODELS = [
  { id: 'aula-hero-68-he', name: 'AULA Hero 68 HE', detail: 'Teclado compacto • prévia de switch magnético ilustrativa', magnetic: true },
  { id: 'mechanical-standard', name: 'Teclado mecânico padrão', detail: 'Switch mecânico • prévia ilustrativa', magnetic: false },
];

export default function KeyboardOptimizationPage({ onActionComplete }) {
  const [model, setModel] = useState('aula-hero-68-he');
  const [repeatRate, setRepeatRate] = useState(31);
  const [repeatDelay, setRepeatDelay] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const selected = KEYBOARD_MODELS.find((item) => item.id === model) || KEYBOARD_MODELS[0];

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
    setBusy(true);
    setMessage('');
    setConfirmOpen(false);
    try {
      const backup = await setKeyboardSettingsNative(repeatRate, repeatDelay, true);
      setMessage(`Configurações aplicadas. Backup salvo: ${backup.id}`);
      onActionComplete?.();
    } catch (error) {
      setMessage(`Falha ao aplicar: ${error.message || error}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">02 • TECLADO</div>
          <h2>Resposta imediata em cada tecla.</h2>
          <p>Escolha seu teclado e ajuste a repetição de teclas do Windows.</p>
        </div>
        <span className="device-status-pill"><ShieldCheck size={14} /> AJUSTES REVERSÍVEIS</span>
      </header>

      <div className="device-hero-grid">
        <section className="device-glass-card device-model-card">
          <div className="device-card-topline">
            <div className="device-card-label"><Keyboard size={15} /> MODELO DO TECLADO</div>
            <span className="device-subtle-tag">SWITCH 3D</span>
          </div>
          <label className="device-field-label" htmlFor="keyboard-model-select">Seu dispositivo</label>
          <select id="keyboard-model-select" className="input-dark device-model-select" value={model}
            onChange={(event) => setModel(event.target.value)} disabled={busy}>
            {KEYBOARD_MODELS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          <KeyboardSwitchViewer magnetic={selected.magnetic} />
          <div className="device-model-caption">
            <strong>{selected.name}</strong>
            <span>{selected.detail}</span>
          </div>
          <p className="device-disclaimer">O modelo 3D é uma prévia ilustrativa. Recursos HE/Rapid Trigger e firmware dependem do software e do suporte do fabricante.</p>
        </section>

        <section className="device-glass-card device-controls-card">
          <div className="device-card-label"><SlidersHorizontal size={15} /> CONFIGURAÇÕES DO WINDOWS</div>
          <h3>Teclado mais responsivo.</h3>
          <p className="device-section-description">Ajuste a velocidade de repetição e o tempo até a primeira repetição. O J4N Fix salva os valores anteriores para restauração.</p>

          <div className="device-setting-block">
            <div className="device-setting-heading">
              <div><strong>Velocidade de repetição</strong><small>Quanto mais alto, mais rápida a repetição ao segurar uma tecla.</small></div>
              <span className="device-value-chip">{repeatRate} / 31</span>
            </div>
            <input className="device-range" type="range" min="0" max="31" value={repeatRate}
              onChange={(event) => setRepeatRate(Number(event.target.value))} />
            <div className="device-range-labels"><span>Mais lenta</span><span>Mais rápida</span></div>
          </div>

          <div className="device-setting-block">
            <div className="device-setting-heading">
              <div><strong>Atraso antes de repetir</strong><small>Tempo de espera ao manter uma tecla pressionada.</small></div>
              <span className="device-value-chip">{['Longo', 'Médio', 'Curto', 'Mínimo'][repeatDelay]}</span>
            </div>
            <input className="device-range" type="range" min="0" max="3" value={repeatDelay}
              onChange={(event) => setRepeatDelay(Number(event.target.value))} />
            <div className="device-range-labels"><span>Mais longo</span><span>Mais curto</span></div>
          </div>

          <div className="device-fact-grid">
            <div className="device-fact"><span>Aplicação</span><strong>Windows</strong></div>
            <div className="device-fact"><span>Backup</span><strong>Antes de alterar</strong></div>
          </div>

          <div className="device-actions-row">
            <button className="btn-primary" disabled={busy} onClick={() => setConfirmOpen(true)}>
              {busy ? 'Aplicando...' : 'Aplicar otimização'}
            </button>
            <span className="device-action-hint"><RotateCcw size={13} /> Restaurável em Backup e restauração</span>
          </div>
        </section>
      </div>

      {message && <div className="device-feedback" role="status">{message}</div>}
      <ConfirmModal open={confirmOpen} title="Aplicar ajustes do teclado"
        description="Os valores atuais do Registro do Windows serão salvos em um backup antes da alteração."
        onConfirm={apply} onCancel={() => setConfirmOpen(false)} />
    </div>
  );
}
