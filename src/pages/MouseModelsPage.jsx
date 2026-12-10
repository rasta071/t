import React, { useEffect, useState } from 'react';
import { Mouse, RefreshCw, Keyboard } from 'lucide-react';
import Mouse3DViewer from '../components/Mouse3DViewer';
import { getInputDevicesNative } from '../services/tauriBridge';

const REQUESTED_MOUSE_MODELS = [
  'Logitech G Pro X Superlight',
  'Razer Naga Trinity',
  'Razer Viper 8KHz',
  'Havit Wireless Mouse',
  'iGame Wireless Gaming Mouse',
];

export default function MouseModelsPage() {
  const [devices, setDevices] = useState([]);
  const [message, setMessage] = useState('Detectando mouses conectados...');
  const [loading, setLoading] = useState(false);

  const detect = async () => {
    setLoading(true);
    try {
      const result = await getInputDevicesNative();
      const mice = (result.devices || []).filter((device) => device.kind === 'mouse');
      setDevices(mice);
      setMessage(result.supported
        ? (mice.length ? 'Mouse(s) identificado(s) pelo Windows.' : 'Nenhum mouse foi listado pelo Windows. O perfil universal continua disponível.')
        : result.message);
    } catch (error) {
      setMessage(error.message || 'Não foi possível detectar os mouses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { detect(); }, []);

  return (
    <div className="device-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">BIBLIOTECA UNIVERSAL DE DISPOSITIVOS</div>
          <h2>Mouse 3D e identificação automática</h2>
          <p>Compatibilidade geral com mouses USB, sem fio e touchpads reconhecidos pelo Windows.</p>
        </div>
      </header>

      <section className="device-glass-card">
        <div className="device-card-topline">
          <div className="device-card-label"><Mouse size={15} /> MOUSES CONECTADOS</div>
          <button type="button" className="btn-secondary" onClick={detect} disabled={loading}>
            <RefreshCw size={13} /> {loading ? 'Detectando...' : 'Detectar novamente'}
          </button>
        </div>
        <p className="device-section-description">{message}</p>
        {devices.length > 0 ? (
          <div className="device-model-choice-grid">
            {devices.map((device, index) => (
              <div className="device-model-choice" key={device.instance_id || device.name + index}>
                <span className="device-choice-icon"><Mouse size={21} /></span>
                <span className="device-choice-copy">
                  <small>IDENTIFICADO PELO WINDOWS</small>
                  <strong>{device.name}</strong>
                  <span>{device.manufacturer ? device.manufacturer + ' • ' : ''}{device.status || 'Status não informado'} • Ajustes padrão do Windows compatíveis</span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="device-disclaimer">O Windows pode mostrar o receptor USB ou o controlador em vez do nome comercial do mouse. Isso não impede o uso do perfil universal.</p>
        )}
      </section>

      <section className="device-glass-card">
        <div className="device-model-toolbar">
          <span className="device-field-label">MODELO 3D UNIVERSAL • DISPOSITIVO NÃO IDENTIFICADO</span>
          <span className="device-subtle-tag">VISUALIZAÇÃO LOCAL • SEM IFRAME</span>
        </div>
        <Mouse3DViewer height={440} />
        <p className="device-disclaimer">
          O modelo universal funciona como referência visual para qualquer mouse. Ele não afirma ser uma réplica exata do dispositivo detectado.
          A identificação do Windows nem sempre informa o modelo comercial, e modelos 3D específicos exigem uma malha 3D correspondente.
        </p>
      </section>

      <section className="device-glass-card">
        <div className="device-card-label"><Keyboard size={15} /> MODELOS ESPECÍFICOS NA FILA DA BIBLIOTECA</div>
        <p className="device-section-description">Os nomes abaixo ficam preservados como modelos solicitados. O visualizador dedicado de cada um será liberado quando houver uma malha 3D correspondente — por enquanto, não são apresentados como réplicas prontas.</p>
        <div className="device-model-choice-grid">
          {REQUESTED_MOUSE_MODELS.map((name) => (
            <div className="device-model-choice" key={name}>
              <span className="device-choice-icon"><Mouse size={21} /></span>
              <span className="device-choice-copy">
                <small>MODELO SOLICITADO</small>
                <strong>{name}</strong>
                <span>Modelo 3D específico ainda não incorporado</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
