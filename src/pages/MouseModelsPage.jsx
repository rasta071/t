import React, { useState } from 'react';
import Mouse3DViewer from '../components/Mouse3DViewer';

export default function MouseModelsPage() {
  const [model, setModel] = useState('ergonomic');
  const [zoom, setZoom] = useState(4.2);
  const [autoRotate, setAutoRotate] = useState(true);

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Modelos 3D</h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
        Arraste para girar (horizontal e vertical), ajuste o zoom e controle a rotação automática.
      </p>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
        <button className={model === 'ergonomic' ? 'btn-primary' : 'btn-secondary'} onClick={() => setModel('ergonomic')}>
          Modelo Ergonômico Pro
        </button>
        <button className={model === 'pro_light' ? 'btn-primary' : 'btn-secondary'} onClick={() => setModel('pro_light')}>
          Modelo Ultraleve Grafite
        </button>
        <button className="btn-secondary" onClick={() => setAutoRotate((v) => !v)}>
          Rotação: {autoRotate ? 'Ligada' : 'Pausada'}
        </button>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          Zoom:
          <input type="range" min="2.6" max="6.5" step="0.1" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
      </div>

      <Mouse3DViewer profile={model} zoom={zoom} autoRotate={autoRotate} />
    </div>
  );
}
