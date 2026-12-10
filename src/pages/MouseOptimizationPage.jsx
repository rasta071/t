import React, { useEffect, useMemo, useState } from 'react';
import { Lock, Check, CircleHelp } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import Mouse3DViewer from '../components/Mouse3DViewer';
import { getMouseTweaksNative, setMouseTweakNative, getInputDevicesNative } from '../services/tauriBridge';
import { hasPlanAccess } from '../config/planAccess';

const TWEAKS_LEFT = [
  { id: 'mouse_precision', label: 'MOUSE PRECISION', description: 'Remove a aceleração do ponteiro do Windows para movimentos mais previsíveis.', tech: 'MouseSpeed / MouseThreshold1 / MouseThreshold2' },
  { id: 'tracking', label: 'TRACKING', description: 'Altera a política de quantum/prioridade do agendador do Windows. Não muda a trajetória nem a leitura do sensor do mouse; o ganho depende da carga e pode não existir.', tech: 'Win32PrioritySeparation = 0x26' },
  { id: 'sensi', label: 'SENSI 6/11', description: 'Define a velocidade do ponteiro do Windows no ponto neutro 6/11 (valor 10 no Registro). Não altera DPI nem o sensor do mouse.', tech: 'HKCU\\Control Panel\\Mouse\\MouseSensitivity = 10' },
  { id: 'flick', label: 'FLICK', description: 'Reduz o atraso de hover do Windows para 8 ms. Isso muda a exibição de dicas/elementos ao passar o ponteiro, não melhora a trajetória, o sensor ou a latência do mouse.', tech: 'MouseHoverTime = 8 ms' },
  { id: 'drag', label: 'DRAG', description: 'Ativa o ClickLock nativo do Windows: permite arrastar arquivos e selecionar texto sem manter o botão principal pressionado. Não modifica a física do sensor nem o drag-click de jogos.', tech: 'SystemParametersInfoW: SPI_SETMOUSECLICKLOCK / TIME (1200 ms)' },
  { id: 'timer', label: '1MS', description: 'Solicita resolução de temporizador de 1 ms enquanto o J4N Fix estiver aberto. O Windows não garante 0,5 ms por esta API; a solicitação é liberada ao desativar ou fechar o aplicativo.', tech: 'timeBeginPeriod(1) / timeEndPeriod(1)' },
];
const TWEAKS_RIGHT = [
  { id: 'mouse_queue', label: 'QUEUE', description: 'Reduz a fila máxima de eventos do driver para 20 entradas. É experimental e pode causar perda de eventos em cargas altas; não é recomendado sem teste comparativo. Requer reinicialização.', tech: 'MouseDataQueueSize = 20', reboot: true },
  { id: 'islc', label: 'PAGING', description: 'Mantém código do kernel e drivers residentes na RAM. Isso consome mais memória não paginável; em computadores com pouca RAM, não ative. Requer reinicialização.', tech: 'DisablePagingExecutive = 1', reboot: true },
  { id: 'sensi_xy', label: 'SENSI X/Y', description: 'Remove os limiares de aceleração do Windows, aplicando uma resposta linear comum aos dois eixos. O Windows não oferece controles X e Y independentes por esta configuração.', tech: 'MouseSpeed = 0; MouseThreshold1/2 = 0' },
  { id: 'flags', label: 'FLAGS', description: 'Aplica prioridades de GPU e agendamento para a tarefa Games do MMCSS.', tech: 'GPU Priority / Priority / Scheduling Category' },
  { id: 'accessibility', label: 'ACCESSIBILITY', description: 'Desativa os atalhos de ativação de Sticky Keys, Toggle Keys e Filter Keys. Preserva os valores anteriores para restauração.', tech: 'StickyKeys / ToggleKeys / Keyboard Response Flags' },
];

const DETAILS = [...TWEAKS_LEFT, ...TWEAKS_RIGHT];
const INITIAL = Object.fromEntries(DETAILS.map(item => [item.id, { enabled: false, available: Boolean(!item.unavailable), requires_reboot: Boolean(item.reboot) }]));

function Toggle({ enabled, unavailable, busy, onClick, label }) {
  return (
    <button type="button" className={`precision-toggle ${enabled ? 'is-on' : ''} ${unavailable ? 'is-locked' : ''}`}
      disabled={unavailable || busy} onClick={onClick} aria-label={label} aria-pressed={enabled}>
      {unavailable ? <Lock size={12} /> : enabled ? <Check size={14} strokeWidth={3} /> : null}
    </button>
  );
}

export default function MouseOptimizationPage({ onActionComplete, plan = 'basic' }) {
  const [states, setStates] = useState(INITIAL);
  const [selected, setSelected] = useState('tracking');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [detectedMice, setDetectedMice] = useState([]);
  const [detectionMessage, setDetectionMessage] = useState('Detectando dispositivos...');
  const [detecting, setDetecting] = useState(false);

  const selectedItem = useMemo(() => DETAILS.find(item => item.id === selected) || DETAILS[0], [selected]);
  const enabledCount = DETAILS.filter(item => states[item.id]?.enabled).length;
  const supportedCount = DETAILS.filter(item => !item.unavailable).length;

  const refresh = async () => {
    try {
      const result = await getMouseTweaksNative();
      setStates(prev => {
        const next = { ...prev };
        for (const item of DETAILS) {
          if (result?.[item.id]) next[item.id] = { ...next[item.id], ...result[item.id] };
        }
        return next;
      });
      setMessage('');
    } catch (error) {
      setMessage(error.message || String(error));
    } finally { setLoading(false); }
  };

  useEffect(() => { refresh(); }, []);

  const detectMice = async () => {
    setDetecting(true);
    try {
      const result = await getInputDevicesNative();
      const mice = (result.devices || []).filter((device) => device.kind === 'mouse');
      setDetectedMice(mice);
      setDetectionMessage(result.supported
        ? (mice.length ? 'Dispositivo(s) reconhecido(s) pelo Windows. Os ajustes gerais não dependem da marca.' : 'Nenhum mouse listado. Os ajustes universais do Windows continuam disponíveis.')
        : result.message);
    } catch (error) {
      setDetectionMessage(error.message || 'Não foi possível detectar os mouses.');
    } finally { setDetecting(false); }
  };

  useEffect(() => { detectMice(); }, []);

  const requestToggle = (item) => {
    if (['tracking', 'flick', 'drag', 'timer', 'mouse_queue', 'islc', 'flags', 'accessibility'].includes(item.id) && !hasPlanAccess(plan, 'plus')) return;
    setSelected(item.id);
    setPending({ item, enabled: !states[item.id]?.enabled });
  };

  const apply = async () => {
    if (!pending) return;
    const { item, enabled } = pending;
    setPending(null); setBusy(true); setMessage('Aplicando ajuste no Windows… aguarde a confirmação do sistema.');
    try {
      if (item.id === 'reset_all') {
        const active = DETAILS.filter(detail =>
          states[detail.id]?.available && states[detail.id]?.enabled
        );
        const restored = [];
        for (const detail of active) {
          await setMouseTweakNative(detail.id, false, true);
          restored.push(detail.label);
        }
        await refresh();
        setMessage(active.length
          ? 'Ajustes restaurados para os valores anteriores: ' + restored.join(', ') + '.'
          : 'Não havia ajustes ativos para restaurar.');
        onActionComplete?.();
        return;
      }
      const backup = await setMouseTweakNative(item.id, enabled, true);
      await refresh();
      const reboot = item.reboot ? ' Reinicie o Windows para concluir.' : '';
      setMessage(item.label + ': ' + (enabled ? 'ativado' : 'restaurado para o valor anterior') + '. Backup ' + backup.id + '.' + reboot);
      onActionComplete?.();
    } catch (error) {
      await refresh();
      setMessage('Não foi possível concluir ' + item.label + ': ' + (error.message || error));
    } finally { setBusy(false); }
  };

  const renderList = (items) => (
    <div className="precision-toggle-list">
      {items.map(item => {
        const advanced = ['tracking', 'flick', 'drag', 'timer', 'mouse_queue', 'islc', 'flags', 'accessibility'].includes(item.id);
        const locked = advanced && !hasPlanAccess(plan, 'plus');
        const state = states[item.id] || INITIAL[item.id];
        return (
          <div key={item.id}
            className={`precision-option ${selected === item.id ? 'is-selected' : ''} ${item.unavailable || locked ? 'is-unavailable' : ''}`}
          >
            <button type="button" className="precision-option-name precision-option-label"
              onClick={() => setSelected(item.id)}
              disabled={busy || loading || locked}>
              {item.label}
            </button>
            <Toggle enabled={Boolean(state?.enabled)} unavailable={item.unavailable || locked} busy={busy || loading}
              onClick={() => requestToggle(item)} label={item.label} />
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="precision-page" aria-busy={busy}>
      <header className="precision-page-heading">
        <div>
          <h2>Precision Fix</h2>
          <p>Configuração avançada de precisão e resposta (Tracking / Flick)</p>
        </div>
        <div className="precision-page-actions">
          <span>{loading ? 'Lendo configurações…' : `${enabledCount} de ${supportedCount} ativos`}</span>
          <button className="btn-secondary precision-reset-button" disabled={busy || loading || enabledCount === 0}
            onClick={() => setPending({ item: { id: 'reset_all', label: 'TODOS OS AJUSTES' }, enabled: false })}>
            Desativar tudo
          </button>
        </div>
      </header>

      <section className="device-glass-card" style={{ marginBottom: 16 }}>
        <div className="device-card-topline">
          <div className="device-card-label">MOUSE CONECTADO • DETECÇÃO UNIVERSAL</div>
          <button type="button" className="btn-secondary" onClick={detectMice} disabled={detecting}>{detecting ? 'Detectando...' : 'Detectar novamente'}</button>
        </div>
        <p className="device-section-description">{detectionMessage}</p>
        {detectedMice.map((device, index) => (
          <div className="device-fact" key={device.instance_id || device.name + index}>
            <span>{device.manufacturer || 'Dispositivo reconhecido pelo Windows'}</span><strong>{device.name}</strong>
          </div>
        ))}
      </section>

      <section className="precision-mouse-workspace" aria-label="Ajustes de precisão do mouse">
        {renderList(TWEAKS_LEFT)}
        <div className="precision-mouse-illustration" aria-label="Modelo 3D interativo do mouse">
          <Mouse3DViewer compact height={250} />
        </div>
        {renderList(TWEAKS_RIGHT)}
      </section>

      <section className="precision-detail-card">
        <div className="precision-detail-header">
          <strong>{selectedItem.label}</strong>
          {selectedItem.unavailable
            ? <span className="precision-detail-state"><Lock size={12} /> Implementação pendente</span>
            : ['tracking', 'flick', 'drag', 'timer', 'mouse_queue', 'islc', 'flags', 'accessibility'].includes(selected) && !hasPlanAccess(plan, 'plus')
              ? <span className="precision-detail-state"><Lock size={12} /> Disponível no Performance e Ultimate</span>
            : states[selected]?.enabled
              ? <span className="precision-detail-state is-active"><Check size={12} /> Ativado</span>
              : <span className="precision-detail-state">Desativado</span>}
        </div>
        <p>{selectedItem.description}</p>
        {['tracking', 'flick', 'drag', 'timer', 'mouse_queue', 'islc', 'flags', 'accessibility'].includes(selected) && !hasPlanAccess(plan, 'plus') && <small>Este ajuste avançado está disponível a partir do plano Performance. Os ajustes essenciais continuam liberados no Essential.</small>}
        <small>O que muda: {selectedItem.tech}</small>
        {selectedItem.reboot && <small className="precision-reboot-note">Reinicialização necessária para o ajuste entrar em vigor.</small>}
      </section>

      {message && <div className={`device-feedback ${busy ? 'is-processing' : ''}`} role="status"><span className={busy ? 'precision-status-spinner' : ''} />{message}</div>}
      {loading && <div className="device-feedback">Lendo os ajustes do Windows...</div>}
      <div className="precision-footnote"><CircleHelp size={13} /> Timer 1MS só atua enquanto o J4N Fix estiver aberto. Drag ativa o ClickLock do Windows; Sensi X/Y aplica uma curva linear comum, não eixos independentes. Ajustes experimentais não garantem menor latência ou mais FPS.</div>

      <ConfirmModal open={Boolean(pending)}
        title={pending?.item.id === 'reset_all'
          ? 'Restaurar todos os ajustes ativos'
          : pending ? (pending.enabled ? 'Ativar ' : 'Desativar ') + pending.item.label : ''}
        description={pending?.item.id === 'reset_all'
          ? 'O J4N Fix vai restaurar os backups originais dos ajustes ativos. O Windows pode solicitar UAC para cada ajuste de sistema; se algum pedido for cancelado ou falhar, os ajustes restantes poderão ser desativados individualmente.'
          : pending ? pending.item.description + ' O J4N Fix salvará os valores anteriores antes de aplicar ' + (pending.enabled ? 'o ajuste' : 'a restauração') + '. Para ajustes de sistema, o Windows poderá exibir o UAC; só confirme se iniciou esta ação no J4N Fix.' : ''}
        onConfirm={apply} onCancel={() => setPending(null)} />
    </div>
  );
}
