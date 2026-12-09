import React, { useState } from 'react';
import Mouse3DViewer from '../components/Mouse3DViewer';

export default function MouseModelsPage() {
  const [model, setModel] = useState('attack_shark_x3');
  const [autoRotate, setAutoRotate] = useState(true);

  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">BIBLIOTECA DE DISPOSITIVOS</div>
          <h2>Modelos 3D</h2>
          <p>Visualizadores 3D incorporados do Sketchfab. Arraste para girar e use os controles do próprio viewer para aproximar.</p>
        </div>
      </header>
      <section className="device-glass-card">
        <div className="device-model-toolbar">
          <label className="device-field-label" htmlFor="mouse-preview-model">Modelo 3D</label>
          <select id="mouse-preview-model" className="input-dark device-model-select" value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="attack_shark_x3">Attack Shark X3 (prévia genérica; sem CAD oficial)</option>
            <option value="logitech_g_pro_x_superlight">Logitech G PRO X SUPERLIGHT (modelo 3D CC BY)</option>
          </select>
          <button className="btn-secondary" onClick={() => setAutoRotate((value) => !value)}>
            Rotação: {autoRotate ? 'Ligada' : 'Pausada'}
          </button>
        </div>
        <Mouse3DViewer profile={model} autoRotate={autoRotate} />
        <p className="device-disclaimer">
          A biblioteca usa modelos incorporados do Sketchfab sob licença Creative Commons Attribution (CC BY), com crédito ao autor e link da fonte visíveis no aplicativo.
          O Attack Shark X3 usa uma prévia genérica porque não foi localizado um CAD oficial com licença comercial verificável. O Logitech é um modelo de referência CC BY, não um modelo do Attack Shark. A disponibilidade do visualizador depende de conexão com a internet.
        </p>
      </section>
    </div>
  );
}
