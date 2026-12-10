import React, { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import CrosshairMark from './CrosshairMark';
import { getCrosshairOverlayConfigNative } from '../services/tauriBridge';

const DEFAULT_CONFIG = {
  enabled: false,
  shape: 'cross',
  color: '#ffffff',
  size: 6,
  thickness: 1,
  gap: 6,
  opacity: 1,
  verticalOffset: 0,
  dot: false,
  outline: true,
};

export default function CrosshairOverlay() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  useEffect(() => {
    let unlisten;
    let alive = true;
    listen('crosshair-overlay-config', (event) => {
      if (alive) setConfig(event.payload || DEFAULT_CONFIG);
    }).then((stop) => {
      unlisten = stop;
      return getCrosshairOverlayConfigNative();
    }).then((next) => {
      if (alive && next) setConfig(next);
    }).catch(() => {});
    return () => {
      alive = false;
      unlisten?.();
    };
  }, []);

  return <div className="crosshair-overlay-root">{config.enabled && <CrosshairMark config={config} />}</div>;
}
