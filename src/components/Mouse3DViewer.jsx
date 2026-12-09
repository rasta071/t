import React from 'react';

// Modelos incorporados pelo visualizador oficial do Sketchfab.
// Os modelos CC BY exigem atribuição ao autor e à fonte; os créditos ficam visíveis abaixo do viewer.
const MODELS = {
  logitech_g_pro_x_superlight: {
    uid: '6e7940d9e2144efeae3468a906f27e07',
    title: 'Computer Mouse — modelado após Logitech G PRO X SUPERLIGHT',
    author: 'zhe_kan',
    source: 'https://sketchfab.com/3d-models/computer-mouse-6e7940d9e2144efeae3468a906f27e07',
  },
  generic_mouse: {
    uid: '4fe3dd49c39c4ad8a4f5404a91d56acc',
    title: 'Computer Mouse — modelo genérico',
    author: '_itssteeve_',
    source: 'https://sketchfab.com/3d-models/computer-mouse-4fe3dd49c39c4ad8a4f5404a91d56acc',
  },
};

export default function Mouse3DViewer({ profile = 'generic_mouse', autoRotate = true }) {
  const model = MODELS[profile] || MODELS.generic_mouse;
  const embedUrl = `https://sketchfab.com/models/${model.uid}/embed?autostart=1&camera=0&ui_controls=1&ui_infos=0&ui_inspector=0&ui_stop=0&ui_watermark=1${autoRotate ? '&autospin=0.15' : ''}`;

  return (
    <div>
      <div style={{
        width: '100%',
        height: 390,
        minHeight: 320,
        borderRadius: 12,
        overflow: 'hidden',
        background: 'radial-gradient(ellipse at center, rgba(34,197,94,.12), transparent 68%)',
        border: '1px solid var(--border-subtle)',
      }}>
        <iframe
          title={model.title}
          src={embedUrl}
          style={{ width: '100%', height: '100%', border: 0, display: 'block' }}
          allow="autoplay; fullscreen; xr-spatial-tracking"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 9,
        color: 'var(--text-secondary)',
        fontSize: 11,
      }}>
        <span>{model.title}</span>
        <span>
          Modelo por <a href={model.source} target="_blank" rel="noreferrer">{model.author} · Sketchfab · CC BY</a>
        </span>
      </div>
    </div>
  );
}
