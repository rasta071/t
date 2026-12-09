import React from 'react';
import {
  Activity, Mouse, Keyboard, Gamepad2, Cpu, Palette, Box,
  History, CreditCard, Settings, Sparkles, UserRound, RefreshCw,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'CENTRAL',
    items: [
      { id: 'dashboard', label: 'Painel principal', icon: Activity },
    ],
  },
  {
    label: 'PRECISION FIX',
    items: [
      { id: 'mouse', label: 'Mouse Fix', icon: Mouse },
      { id: 'keyboard', label: 'Teclado Fix', icon: Keyboard },
    ],
  },
  {
    label: 'JOGOS E WINDOWS',
    items: [
      { id: 'gaming', label: 'Jogos', icon: Gamepad2 },
      { id: 'system', label: 'Serviços e ferramentas', icon: Cpu },
      { id: 'customization', label: 'Display e aparência', icon: Palette },
    ],
  },
  {
    label: 'FERRAMENTAS J4N',
    items: [
      { id: 'models3d', label: 'Dispositivos 3D', icon: Box },
      { id: 'backup', label: 'Backup e restauração', icon: History },
      { id: 'assistant', label: 'Assistente Gemini', icon: Sparkles },
    ],
  },
  {
    label: 'CONTA',
    items: [
      { id: 'profile', label: 'Meu perfil', icon: UserRound },
      { id: 'subscription', label: 'Assinatura', icon: CreditCard },
      { id: 'updates', label: 'Atualizações', icon: RefreshCw },
      { id: 'settings', label: 'Configurações', icon: Settings },
    ],
  },
];

export default function Sidebar({ activePage, onSelect }) {
  return (
    <aside className="sidebar">
      <div className="brand-box">
        <div className="brand-mark">J4N</div>
        <div className="brand-copy">
          <div className="brand-name">J4N FIX</div>
          <div className="brand-caption">WINDOWS OPTIMIZER</div>
        </div>
        <span className="brand-version">1.2.1</span>
      </div>

      <nav className="sidebar-scroll" aria-label="Navegação principal">
        {NAV_GROUPS.map((group) => (
          <section className="nav-section" key={group.label}>
            <div className="nav-section-title">{group.label}</div>
            {group.items.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`nav-btn ${activePage === id ? 'active' : ''}`}
                onClick={() => onSelect(id)}
                aria-current={activePage === id ? 'page' : undefined}
              >
                <Icon size={16} strokeWidth={1.8} />
                <span>{label}</span>
                {activePage === id && <span className="nav-active-mark" />}
              </button>
            ))}
          </section>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="sidebar-footer-mark" />
        <span>J4N FIX · DESKTOP</span>
      </div>
    </aside>
  );
}
