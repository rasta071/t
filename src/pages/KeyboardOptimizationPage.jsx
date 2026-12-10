import React, { useEffect, useState } from 'react';
import { Keyboard, SlidersHorizontal, ShieldCheck, RotateCcw, Check } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import KeyboardSwitchViewer from '../components/KeyboardSwitchViewer';
import { getOptimizationSettingsNative, setKeyboardSettingsNative, getInputDevicesNative } from '../services/tauriBridge';

const KEYBOARD_MODELS = [
  { id: 'aula-hero-68-he', name: 'AULA Hero 68 HE', detail: 'Perfil ilustrativo de switch magnético; não lê o curso analógico real', badge: 'AULA • HALL EFFECT', magnetic: true },
  { id: 'mechanical-standard', name: 'Perfil universal', detail: 'Compatível visualmente com teclados mecânicos e de membrana', badge: 'UNIVERSAL • QUALQUER MARCA', magnetic: false },
];

export default function KeyboardOptimizationPage({ onActionComplete }) {
  const [model, setModel] = useState('mechanical-standard');
  const [detectedDevices, setDetectedDevices] = useState([]);
  const [detectionMessage, setDetectionMessage] = useState('Detectando teclados conectados...');
  const [detecting, setDetecting] = useState(false);
  const [repeatRate, setRepeatRate] = useState(31);
  const [repeatDelay, setRepeatDelay] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const selected = KEYBOARD_MODELS.find((item) => item.id === model) || KEYBOARD_MODELS[0];

  const detectDevices = async () => {
    setDetecting(true);
    try {
      const result = await getInputDevicesNative();
      const keyboards = (result.devices || []).filter((device) => device.kind === 'keyboard');
      setDetectedDevices(keyboards);
      setDetectionMessage(result.supported ? (keyboards.length ? 'Teclado(s) detectado(s) pelo Windows.' : 'Nenhum teclado foi listado pelo Windows. O perfil universal continua disponível.') : result.message);
      if (keyboards.some((device) => /AULA.*HERO\s*68|HERO\s*68/i.test(device.name))) setModel('aula-hero-68-he');
    } catch (error) {
      setDetectionMessage(error.message || 'Não foi possível detectar os teclados.');
    } finally { setDetecting(false); }
  };

  useEffect(() => { detectDevices(); }, []);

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

  const selectFastPreset = () => {
    setRepeatRate(31);
    setRepeatDelay(0);
    setMessage('Preset de resposta rápida carregado. Clique em Aplicar otimização para salvar os valores anteriores e alterar o Windows.');
  };

  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">02 • TECLADO</div>
          <h2>Resposta imediata em cada tecla.</h2>
          <p>Escolha o modelo, pressione qualquer tecla e veja a tecla 3D descer e retornar ao soltar.</p>
        </div>
        <span className="device-status-pill"><ShieldCheck size={14} /> AJUSTES REVERSÍVEIS</span>
      </header>

      <section className="device-glass-card">
        <div className="device-card-topline">
          <div className="device-card-label"><Keyboard size={15} /> DETECÇÃO AUTOMÁTICA</div>
          <button type="button" className="btn-secondary" onClick={detectDevices} disabled={detecting}>{detecting ? 'Detectando...' : 'Atualizar dispositivos'}</button>
        </div>
        <p className="device-section-description">{detectionMessage}</p>
        {detectedDevices.length > 0 ? (
          <div className="device-model-choice-grid">
            {detectedDevices.map((device, index) => (
              <div className="device-model-choice" key={device.instance_id || device.name + index}>
                <span className="device-choice-icon"><Keyboard size={21} /></span>
                <span className="device-choice-copy"><small>TECLADO IDENTIFICADO PELO WINDOWS</small><strong>{device.name}</strong><span>{device.manufacturer ? device.manufacturer + ' • ' : ''}{device.status || 'Status não informado'} • Compatibilidade geral do Windows</span></span>
              </div>
            ))}
          </div>
        ) : <p className="device-disclaimer">A detecção usa a lista de dispositivos Plug and Play do Windows. Alguns teclados podem aparecer com o nome do receptor USB ou controlador.</p>}
      </section>

      <section className="device-glass-card">
        <div className="device-card-topline">
          <div className="device-card-label"><Keyboard size={15} /> SELECIONE SEU TECLADO</div>
          <span className="device-subtle-tag">BIBLIOTECA DE DISPOSITIVOS</span>
        </div>
        <div className="device-model-choice-grid">
          {KEYBOARD_MODELS.map((item) => (
            <button key={item.id} type="button" className={`device-model-choice ${model === item.id ? 'is-selected' : ''}`}
              onClick={() => setModel(item.id)} disabled={busy} aria-pressed={model === item.id}>
              <span className="device-choice-icon"><Keyboard size={22} /></span>
              <span className="device-choice-copy"><small>{item.badge}</small><strong>{item.name}</strong><span>{item.detail}</span></span>
              {model === item.id && <Check className="device-choice-check" size={17} />}
            </button>
          ))}
        </div>
      </section>

      <div className="device-hero-grid">
        <section className="device-glass-card device-model-card">
          <div className="device-card-topline">
            <div className="device-card-label"><Keyboard size={15} /> MODELO SELECIONADO</div>
            <span className="device-subtle-tag">SWITCH 3D</span>
          </div>
          <KeyboardSwitchViewer magnetic={selected.magnetic} />
          <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>Teste: pressione qualquer tecla do teclado físico para acionar o modelo 3D; ao soltar, a tecla retorna. Também é possível pressionar o modelo com o mouse.</p>
          <div className="device-model-caption">
            <strong>{selected.name}</strong>
            <span>{selected.detail}</span>
          </div>
          <p className="device-disclaimer">O modelo 3D demonstra o movimento do switch e da tecla. O evento padrão do Windows informa pressionado/solto, não a pressão analógica ou o curso exato de um switch Hall Effect; por isso, a animação representa um curso visual ao pressionar, não mede o ponto de atuação real. Rapid Trigger e firmware dependem do suporte do fabricante.</p>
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
              <span className="device-value-chip">{['Mínimo', 'Curto', 'Médio', 'Longo'][repeatDelay]}</span>
            </div>
            <input className="device-range" type="range" min="0" max="3" value={repeatDelay}
              onChange={(event) => setRepeatDelay(Number(event.target.value))} />
            <div className="device-range-labels"><span>Menor atraso</span><span>Maior atraso</span></div>
          </div>

          <div className="device-fact-grid">
            <div className="device-fact"><span>Aplicação</span><strong>Windows</strong></div>
            <div className="device-fact"><span>Backup</span><strong>Antes de alterar</strong></div>
          </div>

          <div className="device-actions-row">
            <button type="button" className="btn-secondary" disabled={busy} onClick={selectFastPreset}>
              Resposta rápida
            </button>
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
