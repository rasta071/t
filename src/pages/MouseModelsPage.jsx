import React, { useState } from 'react';
import Mouse3DViewer from '../components/Mouse3DViewer';

export default function MouseModelsPage() {
  const [model, setModel] = useState('attack_shark_x3');
  const [zoom, setZoom] = useState(4.2);
  const [autoRotate, setAutoRotate] = useState(true);

  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">BIBLIOTECA DE DISPOSITIVOS</div>
          <h2>Modelos 3D</h2>
          <p>Escolha uma prévia de mouse, gire o modelo e ajuste o zoom.</p>
        </div>
      </header>
      <section className="device-glass-card">
        <div className="device-model-toolbar">
          <label className="device-field-label" htmlFor="mouse-preview-model">Modelo</label>
          <select id="mouse-preview-model" className="input-dark device-model-select" value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="attack_shark_x3">Attack Shark X3</option>
            <option value="ergonomic">Ergonômico Pro</option>
            <option value="pro_light">Ultraleve Grafite</option>
          </select>
          <button className="btn-secondary" onClick={() => setAutoRotate((value) => !value)}>
            Rotação: {autoRotate ? 'Ligada' : 'Pausada'}
          </button>
          <label className="device-zoom-control">Zoom
            <input type="range" min="3.2" max="6.5" step="0.1" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
        </div>
        <Mouse3DViewer profile={model} zoom={zoom} autoRotate={autoRotate} />
        <p className="device-disclaimer">As prévias são modelos 3D ilustrativos. A aparência não substitui o modelo CAD oficial e a seleção não altera o firmware do dispositivo.</p>
      </section>
    </div>
  );
}
