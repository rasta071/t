import React from 'react';

const part = (style, config) => ({
  position: 'absolute',
  background: config.color,
  borderRadius: 99,
  opacity: config.opacity,
  boxShadow: config.outline ? '0 0 0 1px rgba(0,0,0,.95), 0 0 3px rgba(0,0,0,.8)' : 'none',
  ...style,
});

export default function CrosshairMark({ config, preview = false }) {
  const size = Math.max(1, Number(config.size) || 1);
  const gap = Math.max(0, Number(config.gap) || 0);
  const thickness = Math.max(0.5, Number(config.thickness) || 1);
  const offset = Number(config.verticalOffset) || 0;
  const centerStyle = {
    position: 'absolute',
    left: '50%',
    top: 'calc(50% + ' + offset + 'px)',
    width: 0,
    height: 0,
    transform: 'translate(-50%, -50%)',
  };
  const marks = [];

  if (config.shape === 'circle') {
    marks.push(<span key="circle" style={part({ left: -size, top: -size, width: size * 2, height: size * 2, background: 'transparent', border: thickness + 'px solid ' + config.color, borderRadius: '50%' }, config)} />);
  } else if (config.shape !== 'dot') {
    marks.push(<span key="top" style={part({ left: -thickness / 2, top: -gap - size, width: thickness, height: size }, config)} />);
    marks.push(<span key="bottom" style={part({ left: -thickness / 2, top: gap, width: thickness, height: size }, config)} />);
    marks.push(<span key="left" style={part({ left: -gap - size, top: -thickness / 2, width: size, height: thickness }, config)} />);
    marks.push(<span key="right" style={part({ left: gap, top: -thickness / 2, width: size, height: thickness }, config)} />);
  }

  if (config.dot || config.shape === 'dot') {
    const dotSize = Math.max(2, thickness * 1.6);
    marks.push(<span key="dot" style={part({ left: -dotSize / 2, top: -dotSize / 2, width: dotSize, height: dotSize }, config)} />);
  }

  return (
    <div
      aria-hidden="true"
      className={preview ? 'pvp-crosshair-preview-mark' : 'crosshair-overlay-mark'}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}
    >
      <div style={centerStyle}>{marks}</div>
    </div>
  );
}
