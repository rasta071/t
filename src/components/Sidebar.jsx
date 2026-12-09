import React from 'react';
import {
  Activity, Gauge, Mouse, Keyboard, Gamepad2, Cpu, Palette, Box,
  History, CreditCard, Settings, Sparkles, UserRound, RefreshCw,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Painel principal', icon: Activity },
  { id: 'performance', label: 'Desempenho', icon: Gauge },
  { id: 'mouse', label: 'Otimização de mouse', icon: Mouse },
  { id: 'keyboard', label: 'Otimização de teclado', icon: Keyboard },
  { id: 'gaming', label: 'Jogos', icon: Gamepad2 },
  { id: 'system', label: 'Sistema', icon: Cpu },
  { id: 'customization', label: 'Personalização', icon: Palette },
  { id: 'models3d', label: 'Modelos 3D', icon: Box },
  { id: 'backup', label: 'Backup e restauração', icon: History },
  { id: 'assistant', label: 'Assistente Gemini', icon: Sparkles },
  { id: 'profile', label: 'Meu perfil', icon: UserRound },
  { id: 'subscription', label: 'Minha assinatura', icon: CreditCard },
  { id: 'updates', label: 'Atualizações', icon: RefreshCw },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export default function Sidebar({ activePage, onSelect }) {
  return (
    <aside className="sidebar">
      <div className="brand-box">
        <div style={{ width: 32, height: 32, borderRadius: 8,
          background: 'linear-gradient(135deg, #2563eb, #38bdf8)',
          display: 'grid', placeItems: 'center', fontWeight: 800, color: '#fff', fontSize: 13 }}>JF</div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>J4N Fix</div>
          <div style={{ fontSize: 11, color: 'var(--accent-metallic)' }}>Commercial v1.2.0</div>
        </div>
      </div>
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
        <button key={id} className={`nav-btn ${activePage === id ? 'active' : ''}`} onClick={() => onSelect(id)}>
          <Icon size={16} /><span>{label}</span>
        </button>
      ))}
    </aside>
  );
}
