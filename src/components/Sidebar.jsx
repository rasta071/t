import React from 'react';
import {
  LayoutDashboard, Mouse, Keyboard, Gamepad2, Crosshair,
  Grid3X3, Monitor, Settings, Github, Gauge, HardDrive,
  Box, Sparkles, RotateCcw,
} from 'lucide-react';
import { isTauriRuntime } from '../services/tauriBridge';
import { hasPlanAccess, getPlanLabel } from '../config/planAccess';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, plan: 'basic' },
  { id: 'mouse', label: 'Precision Fix', icon: Mouse, plan: 'basic' },
  { id: 'keyboard', label: 'Teclado Fix', icon: Keyboard, plan: 'basic' },
  { id: 'gaming', label: 'FiveM', icon: Gamepad2, plan: 'basic' },
  { id: 'game-mode', label: 'Modo de Jogo', icon: Gauge, plan: 'basic' },
  { id: 'pvp', label: 'PvP', icon: Crosshair, plan: 'basic' },
  { id: 'performance', label: 'Desempenho', icon: Gauge, plan: 'plus' },
  { id: 'system', label: 'Serviços do Windows', icon: Grid3X3, plan: 'ultimate' },
  { id: 'customization', label: 'Display', icon: Monitor, plan: 'ultimate' },
  { id: 'models3d', label: 'Modelos 3D', icon: Box, plan: 'ultimate' },
  { id: 'backup', label: 'Backup e restauração', icon: RotateCcw, plan: 'ultimate' },
  { id: 'assistant', label: 'Assistente IA', icon: Sparkles, plan: 'ultimate' },
  { id: 'settings', label: 'Configurações', icon: Settings, plan: 'basic' },
];

export default function Sidebar({ activePage, onSelect, plan = 'basic' }) {
  const desktop = isTauriRuntime();
  return (
    <aside className="sidebar">
      <div className="brand-box">
        <div className="brand-name">J4N FIX</div>
        <small className="plan-indicator">{getPlanLabel(plan)}</small>
      </div>

      <nav className="sidebar-nav" aria-label="Navegação principal">
        {NAV_ITEMS.filter((item) => hasPlanAccess(plan, item.plan)).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`nav-btn ${activePage === id ? 'active' : ''}`}
            onClick={() => onSelect(id)}
            aria-current={activePage === id ? 'page' : undefined}
          >
            <Icon size={17} strokeWidth={1.8} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="admin-indicator">
          <span className={`admin-dot ${desktop ? 'is-active' : ''}`} />
          <span>{desktop ? 'Modo administrador' : 'Modo de prévia'}</span>
        </div>
        <a className="github-card" href="https://github.com/rasta071/t" target="_blank" rel="noreferrer">
          <Github size={22} />
          <span><small>Código do projeto</small><strong>GitHub</strong></span>
          <span className="github-arrow">›</span>
        </a>
      </div>
    </aside>
  );
}
