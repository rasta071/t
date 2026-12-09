import React, { useState } from 'react';
import Mouse3DViewer from '../components/Mouse3DViewer';

export default function MouseModelsPage() {
  const [model, setModel] = useState('ergonomic');
  const [zoom, setZoom] = useState(4.2);
  const [autoRotate, setAutoRotate] = useState(true);

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Modelos 3D</h2>
      <div className="card">
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 0 }}>
          Arraste o mouse virtual para girar em qualquer direção. Ajuste o zoom e pause a rotação automática.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <button className={model === 'ergonomic' ? 'btn-primary' : 'btn-secondary'} onClick={() => setModel('ergonomic')}>Ergonômico Pro</button>
          <button className={model === 'pro_light' ? 'btn-primary' : 'btn-secondary'} onClick={() => setModel('pro_light')}>Ultraleve Grafite</button>
          <button className="btn-secondary" onClick={() => setAutoRotate((value) => !value)}>Rotação: {autoRotate ? 'Ligada' : 'Pausada'}</button>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            Zoom <input type="range" min="3.2" max="6.5" step="0.1" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
        </div>
        <Mouse3DViewer profile={model} zoom={zoom} autoRotate={autoRotate} />
      </div>
    </div>
  );
}
