import React from 'react';
import { createRoot } from 'react-dom/client';
import CrosshairOverlay from './components/CrosshairOverlay';
import './styles/overlay.css';

createRoot(document.getElementById('root')).render(<CrosshairOverlay />);
