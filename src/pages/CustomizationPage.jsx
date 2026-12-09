import React, { useEffect, useState } from 'react';

const COLORS = [
  { id: 'blue', label: 'Azul', value: '#2563eb' },
  { id: 'cyan', label: 'Ciano', value: '#0891b2' },
  { id: 'violet', label: 'Violeta', value: '#7c3aed' },
  { id: 'green', label: 'Verde', value: '#16a34a' },
];

export default function CustomizationPage() {
  const [theme, setTheme] = useState(() => localStorage.getItem('j4nfix_theme') || 'dark');
  const [accent, setAccent] = useState(() => localStorage.getItem('j4nfix_accent') || 'blue');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.setProperty('--accent-blue', COLORS.find((c) => c.id === accent)?.value || COLORS[0].value);
    localStorage.setItem('j4nfix_theme', theme);
    localStorage.setItem('j4nfix_accent', accent);
  }, [theme, accent]);

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Personalização</h2>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Aparência do J4N Fix</h3>
        <p style={{ color: 'var(--text-secondary)' }}>Essas preferências mudam somente a interface do aplicativo e ficam salvas neste computador.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className={theme === 'dark' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTheme('dark')}>Tema escuro</button>
          <button className={theme === 'light' ? 'btn-primary' : 'btn-secondary'} onClick={() => setTheme('light')}>Tema claro</button>
        </div>
        <h4>Cor de destaque</h4>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {COLORS.map((color) => (
            <button key={color.id} className={accent === color.id ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setAccent(color.id)} style={{ borderColor: color.value }}>
              <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: color.value, marginRight: 7 }} />
              {color.label}
            </button>
          ))}
        </div>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Prévia</h3>
        <p>Assim ficam os cartões e os elementos do J4N Fix com as preferências escolhidas.</p>
        <button className="btn-primary">Botão de destaque</button>
      </div>
    </div>
  );
}
