import React from 'react';
import {
  LayoutDashboard, Mouse, Keyboard, Gamepad2, Crosshair,
  Grid3X3, Monitor, Settings, Github,
} from 'lucide-react';
import { isTauriRuntime } from '../services/tauriBridge';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'mouse', label: 'Precision Fix', icon: Mouse },
  { id: 'keyboard', label: 'Teclado Fix', icon: Keyboard },
  { id: 'gaming', label: 'FiveM', icon: Gamepad2 },
  { id: 'pvp', label: 'PvP', icon: Crosshair },
  { id: 'system', label: 'Serviços', icon: Grid3X3 },
  { id: 'customization', label: 'Display', icon: Monitor },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export default function Sidebar({ activePage, onSelect }) {
  const desktop = isTauriRuntime();
  return (
    <aside className="sidebar">
      <div className="brand-box">
        <div className="brand-name">J4N FIX</div>
      </div>

      <nav className="sidebar-nav" aria-label="Navegação principal">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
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
