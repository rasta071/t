import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Crosshair, Plus, Save, Trash2 } from 'lucide-react';
import CrosshairMark from './CrosshairMark';
import {
  buildHistoricalF8Commands,
  createDefaultPvpProfile,
  createPvpPreset,
  loadPvpProfiles,
  normalizePvpProfile,
  PVP_PROFILES_STORAGE_KEY,
  PVP_SELECTED_PROFILE_KEY,
  toCrosshairOverlayConfig,
} from '../config/pvpProfiles';
import {
  isTauriRuntime,
  setCrosshairOverlayNative,
  updateCrosshairOverlayNative,
} from '../services/tauriBridge';

function selectedProfileId() {
  try { return localStorage.getItem(PVP_SELECTED_PROFILE_KEY) || 'default'; }
  catch { return 'default'; }
}

export default function PvpProfilePanel() {
  const [profiles, setProfiles] = useState(loadPvpProfiles);
  const [activeId, setActiveId] = useState(selectedProfileId);
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [overlayBusy, setOverlayBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState(false);
  const active = profiles.find((item) => item.id === activeId) || profiles[0] || createDefaultPvpProfile();
  const commands = useMemo(() => buildHistoricalF8Commands(active), [active]);

  const updateActive = (patch) => {
    setProfiles((items) => items.map((item) => item.id === activeId ? { ...item, ...patch } : item));
  };

  const selectProfile = (id) => {
    setActiveId(id);
    try { localStorage.setItem(PVP_SELECTED_PROFILE_KEY, id); } catch { /* perfil ainda funciona na sessão atual */ }
  };

  const saveProfile = () => {
    const clean = normalizePvpProfile(active, activeId);
    const next = profiles.some((item) => item.id === activeId)
      ? profiles.map((item) => item.id === activeId ? clean : item)
      : [clean, ...profiles].slice(0, 12);
    setProfiles(next);
    try {
      localStorage.setItem(PVP_PROFILES_STORAGE_KEY, JSON.stringify(next));
      localStorage.setItem(PVP_SELECTED_PROFILE_KEY, activeId);
      setFeedback('Perfil salvo neste computador.');
    } catch {
      setFeedback('Não foi possível salvar o perfil no armazenamento local.');
    }
  };

  const createProfile = () => {
    if (profiles.length >= 12) {
      setFeedback('Limite de 12 perfis atingido. Exclua um perfil para criar outro.');
      return;
    }
    const id = 'profile-' + Date.now().toString(36);
    const profile = { ...createDefaultPvpProfile(id), name: 'Novo perfil' };
    setProfiles((items) => [profile, ...items]);
    selectProfile(id);
    setFeedback('Edite os valores e salve o novo perfil.');
  };

  const deleteProfile = () => {
    if (profiles.length <= 1) {
      setFeedback('Mantenha pelo menos um perfil salvo.');
      return;
    }
    const next = profiles.filter((item) => item.id !== activeId);
    const nextId = next[0].id;
    setProfiles(next);
    selectProfile(nextId);
    try { localStorage.setItem(PVP_PROFILES_STORAGE_KEY, JSON.stringify(next)); } catch { /* relata a sessão local sem interromper */ }
    setFeedback('Perfil removido deste computador.');
  };

  const applyPreset = (preset) => {
    setProfiles((items) => items.map((item) => item.id === activeId
      ? createPvpPreset(preset, item)
      : item));
    setFeedback('Modelo carregado no perfil. Salve para mantê-lo.');
  };

  useEffect(() => {
    if (!overlayEnabled) return;
    updateCrosshairOverlayNative(toCrosshairOverlayConfig(active, true)).catch((error) => {
      setOverlayEnabled(false);
      setFeedback(error?.message || String(error));
    });
  }, [active, overlayEnabled]);

  const toggleOverlay = async () => {
    if (!isTauriRuntime()) {
      setFeedback('A mira na tela exige o aplicativo J4N Fix instalado no Windows. A prévia deste painel continua disponível.');
      return;
    }
    const next = !overlayEnabled;
    setOverlayBusy(true);
    setFeedback('');
    try {
      await setCrosshairOverlayNative(next, toCrosshairOverlayConfig(active, next));
      setOverlayEnabled(next);
      setFeedback(next
        ? 'Mira exibida no monitor principal. Use somente onde overlays forem permitidos.'
        : 'Mira na tela desativada.');
    } catch (error) {
      setFeedback(error?.message || String(error));
    } finally {
      setOverlayBusy(false);
    }
  };

  const copyCommands = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(commands);
      } else {
        const field = document.createElement('textarea');
        field.value = commands;
        field.style.position = 'fixed';
        field.style.opacity = '0';
        document.body.appendChild(field);
        field.select();
        const success = document.execCommand('copy');
        field.remove();
        if (!success) throw new Error('copy_failed');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      setFeedback('Comandos copiados. Confira se o servidor permite e teste manualmente no F8.');
    } catch {
      setFeedback('Não foi possível acessar a área de transferência. Selecione e copie o bloco de comandos.');
    }
  };

  return (
    <section className="pvp-panel pvp-crosshair-panel">
      <div className="pvp-panel-title"><Crosshair size={16} /> Perfil PvP e mira ajustável</div>
      <p>Guarde seus valores de mouse e mira, visualize o perfil e, no app Windows, mostre a mira sobre a tela.</p>

      <div className="pvp-profile-toolbar">
        <label className="pvp-profile-select-label" htmlFor="pvp-profile-select">Perfil salvo</label>
        <select id="pvp-profile-select" className="input-dark" value={active.id} onChange={(event) => selectProfile(event.target.value)}>
          {profiles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" className="btn-secondary" onClick={createProfile}><Plus size={14} /> Novo</button>
        <button type="button" className="btn-secondary" onClick={saveProfile}><Save size={14} /> Salvar</button>
        <button type="button" className="btn-secondary" onClick={deleteProfile} disabled={profiles.length <= 1} title="Excluir este perfil"><Trash2 size={14} /></button>
      </div>

      <div className="pvp-crosshair-layout">
        <div className="pvp-profile-fields">
          <label className="pvp-profile-field pvp-profile-field-wide">
            <span>Nome do perfil</span>
            <input className="input-dark" value={active.name} maxLength={32} onChange={(event) => updateActive({ name: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>DPI do mouse <small>(referência)</small></span>
            <input className="input-dark" type="number" min="100" max="50000" step="100" value={active.dpi} onChange={(event) => updateActive({ dpi: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>Sensibilidade <small>(referência F8)</small></span>
            <input className="input-dark" type="number" min="-100" max="100" step="1" value={active.sensitivity} onChange={(event) => updateActive({ sensitivity: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>Gama <small>(referência F8)</small></span>
            <input className="input-dark" type="number" min="0.5" max="3" step="0.1" value={active.gamma} onChange={(event) => updateActive({ gamma: event.target.value })} />
          </label>

          <div className="pvp-profile-presets pvp-profile-field-wide">
            <span>Modelos de mira</span>
            <div>
              <button type="button" className="btn-secondary" onClick={() => applyPreset('cross')}>Clássica</button>
              <button type="button" className="btn-secondary" onClick={() => applyPreset('dot')}>Ponto</button>
              <button type="button" className="btn-secondary" onClick={() => applyPreset('circle')}>Círculo</button>
            </div>
          </div>

          <label className="pvp-profile-field">
            <span>Formato</span>
            <select className="input-dark" value={active.crosshairStyle} onChange={(event) => updateActive({ crosshairStyle: event.target.value })}>
              <option value="cross">Cruz</option>
              <option value="dot">Ponto</option>
              <option value="circle">Círculo</option>
            </select>
          </label>
          <label className="pvp-profile-field">
            <span>Cor</span>
            <input className="pvp-color-input" type="color" value={active.color} onChange={(event) => updateActive({ color: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>Tamanho <b>{active.size}</b></span>
            <input className="device-range" type="range" min="1" max="20" step="1" value={active.size} onChange={(event) => updateActive({ size: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>Espessura <b>{active.thickness}</b></span>
            <input className="device-range" type="range" min="0.5" max="8" step="0.5" value={active.thickness} onChange={(event) => updateActive({ thickness: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>Espaçamento <b>{active.gap}</b></span>
            <input className="device-range" type="range" min="0" max="20" step="1" value={active.gap} onChange={(event) => updateActive({ gap: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>Opacidade <b>{active.opacity}%</b></span>
            <input className="device-range" type="range" min="10" max="100" step="5" value={active.opacity} onChange={(event) => updateActive({ opacity: event.target.value })} />
          </label>
          <label className="pvp-profile-field">
            <span>Altura na tela <b>{active.verticalOffset}px</b></span>
            <input className="device-range" type="range" min="-100" max="100" step="1" value={active.verticalOffset} onChange={(event) => updateActive({ verticalOffset: event.target.value })} />
          </label>
          <label className="pvp-profile-check">
            <input type="checkbox" checked={active.dot} onChange={(event) => updateActive({ dot: event.target.checked })} />
            <span>Ponto central</span>
          </label>
          <label className="pvp-profile-check">
            <input type="checkbox" checked={active.outline} onChange={(event) => updateActive({ outline: event.target.checked })} />
            <span>Contorno escuro</span>
          </label>
        </div>

        <aside className="pvp-profile-preview-card">
          <div className="pvp-profile-preview-heading"><strong>Prévia da mira</strong><span>Monitor principal</span></div>
          <div className="pvp-crosshair-preview">
            <CrosshairMark config={toCrosshairOverlayConfig(active)} preview />
          </div>
          <button type="button" className={overlayEnabled ? 'btn-primary' : 'btn-secondary'} onClick={toggleOverlay} disabled={overlayBusy}>
            {overlayEnabled ? <Check size={14} /> : <Crosshair size={14} />}
            {overlayBusy ? 'Atualizando...' : overlayEnabled ? 'Desativar mira na tela' : 'Ativar mira na tela'}
          </button>
        </aside>
      </div>

      <div className="pvp-profile-commands-grid">
        <label className="pvp-profile-field">
          <span>Comandos extras para copiar ao F8</span>
          <textarea className="input-dark pvp-extra-commands" value={active.extraCommands} maxLength={1200}
            placeholder="Opcional: cole comandos que você já conferiu para seu servidor. O J4N Fix não executa este texto."
            spellCheck="false" onChange={(event) => updateActive({ extraCommands: event.target.value })} />
        </label>
        <div className="pvp-command-preview-wrap">
          <div className="pvp-profile-preview-heading"><strong>Bloco de referência F8</strong><button type="button" className="btn-secondary" onClick={copyCommands}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copiado' : 'Copiar'}</button></div>
          <pre className="pvp-command-preview">{commands}</pre>
        </div>
      </div>

      <small className="pvp-footnote">
        DPI e sensibilidade ficam salvos como referência do seu perfil; não alteram o firmware do mouse. Os comandos F8 são históricos e podem não existir na sua versão do FiveM. A mira na tela não injeta código nem lê o jogo; use somente em servidores que permitem overlays.
      </small>
      {feedback && <div className="device-feedback" role="status">{feedback}</div>}
    </section>
  );
}
