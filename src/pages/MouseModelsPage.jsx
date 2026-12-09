import React from 'react';
import Mouse3DViewer from '../components/Mouse3DViewer';

export default function MouseModelsPage() {
  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">BIBLIOTECA DE DISPOSITIVOS</div>
          <h2>Modelo 3D interativo</h2>
          <p>Visualize a montagem, gire o mouse livremente e separe os principais componentes.</p>
        </div>
      </header>
      <section className="device-glass-card">
        <div className="device-model-toolbar">
          <span className="device-field-label">MODELO J4N • MOUSE ERGONÔMICO DE REFERÊNCIA</span>
          <span className="device-subtle-tag">VISUALIZAÇÃO LOCAL • SEM IFRAME</span>
        </div>
        <Mouse3DViewer height={440} />
        <p className="device-disclaimer">
          Este é um modelo tridimensional original gerado no próprio J4N Fix para demonstrar a montagem interna.
          É uma referência visual genérica, não um arquivo CAD oficial nem uma reprodução dimensional de um mouse de marca.
          O visualizador funciona localmente e não depende do Sketchfab ou de conexão com a internet.
        </p>
      </section>
    </div>
  );
}
