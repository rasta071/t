import React, { useEffect, useState } from 'react';
import { getTelemetrySafe } from '../services/tauriBridge';

function percent(value) {
  return Number.isFinite(Number(value)) ? `${Number(value).toFixed(1)}%` : '—';
}

function HistoryChart({ title, values, color, current }) {
  const samples = values.slice(-30);
  const points = samples.map((value, index) => ({
    value: Math.max(0, Math.min(100, Number(value) || 0)),
    index,
  }));
  const height = 142;
  const width = 600;
  const coordinates = points.map((point) => ({
    x: points.length <= 1 ? width : (point.index / (points.length - 1)) * width,
    y: height - (point.value / 100) * height,
    value: point.value,
  }));
  const line = coordinates.map((point) => `${point.x},${point.y}`).join(' ');
  const area = coordinates.length
    ? `0,${height} ${line} ${width},${height}`
    : '';

  return (
    <section className="card telemetry-chart-card">
      <div className="telemetry-chart-heading">
        <div>
          <span className="telemetry-eyebrow">MONITORAMENTO AO VIVO</span>
          <h3>{title}</h3>
        </div>
        <strong className="telemetry-current-value">{percent(current)}</strong>
      </div>
      <div className="telemetry-chart-layout">
        <div className="telemetry-y-axis" aria-hidden="true">
          <span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span>
        </div>
        <div className="telemetry-chart-plot">
          <div className="telemetry-grid-lines" aria-hidden="true">
            <i /><i /><i /><i /><i />
          </div>
          {coordinates.length > 1 ? (
            <svg className="telemetry-svg" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={`${title}: ${points.length} amostras`}>
              <polygon points={area} className="telemetry-area" />
              <polyline points={line} fill="none" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
              {coordinates.map((point, index) => (
                <circle key={index} cx={point.x} cy={point.y} r="3.2" fill={color}>
                  <title>{`Amostra ${index + 1}: ${point.value.toFixed(1)}%`}</title>
                </circle>
              ))}
            </svg>
          ) : <div className="telemetry-chart-empty">Coletando amostras para montar o histórico...</div>}
        </div>
      </div>
      <div className="telemetry-chart-footer">
        <span>{points.length} amostras</span>
        <span>Atualização a cada 2,5 s</span>
        <span>Última leitura: {points.length ? `${points[points.length - 1].value.toFixed(1)}%` : '—'}</span>
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [cpuHistory, setCpuHistory] = useState([]);
  const [ramHistory, setRamHistory] = useState([]);

  useEffect(() => {
    let active = true;
    let polling = false;
    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        const res = await getTelemetrySafe();
        if (!active) return;
        setData(res);
        setError('');
        if (!res.unavailableInBrowser) {
          setCpuHistory((prev) => [...prev.slice(-29), Number(res.cpu_usage_percent) || 0]);
          setRamHistory((prev) => [...prev.slice(-29), Number(res.ram_usage_percent) || 0]);
        }
      } catch (err) {
        if (active) setError(err.message || 'Falha ao consultar o sistema.');
      } finally {
        polling = false;
      }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => { active = false; clearInterval(timer); };
  }, []);

  if (!data) return <div className="card telemetry-loading">Carregando informações do sistema... {error}</div>;
  if (data.unavailableInBrowser) {
    return <div className="card">
      <h2 style={{ marginTop: 0 }}>Painel principal</h2>
      <p className="badge-warn">{data.message}</p>
      <p style={{ color: 'var(--text-secondary)' }}>A telemetria só fica disponível no executável Windows do J4N Fix.</p>
    </div>;
  }

  return (
    <div className="dashboard-page">
      <header className="dashboard-heading">
        <div><span className="telemetry-eyebrow">J4N FIX • MONITORAMENTO</span><h2>Painel principal</h2><p>Acompanhe o uso dos recursos do computador em tempo real.</p></div>
        <span className="telemetry-live-pill"><i /> Monitoramento ativo</span>
      </header>
      {error && <p className="badge-warn">{error}</p>}
      <div className="grid-cards telemetry-summary-grid">
        <div className="card telemetry-summary-card">
          <span className="telemetry-card-label">PROCESSADOR</span>
          <strong className="telemetry-hardware-name">{data.cpu_brand}</strong>
          <div className="telemetry-big-value">{percent(data.cpu_usage_percent)}</div>
          <div className="telemetry-meter"><i style={{ width: `${Math.max(0, Math.min(100, Number(data.cpu_usage_percent) || 0))}%` }} /></div>
          <small>Uso total • leitura a cada 2,5 segundos</small>
          <small>Temperatura: {data.cpu_temperature_c != null ? `${data.cpu_temperature_c} °C` : data.cpu_temperature_status || 'Sensor indisponível'}</small>
        </div>
        <div className="card telemetry-summary-card">
          <span className="telemetry-card-label">MEMÓRIA RAM</span>
          <div className="telemetry-big-value">{percent(data.ram_usage_percent)}</div>
          <div className="telemetry-meter"><i style={{ width: `${Math.max(0, Math.min(100, Number(data.ram_usage_percent) || 0))}%` }} /></div>
          <div className="telemetry-memory-stats"><span>Em uso<strong>{data.ram_used_gb} GB</strong></span><span>Disponível<strong>{data.ram_available_gb} GB</strong></span><span>Total<strong>{data.ram_total_gb} GB</strong></span></div>
        </div>
        <div className="card telemetry-summary-card">
          <span className="telemetry-card-label">SISTEMA OPERACIONAL</span>
          <strong className="telemetry-hardware-name">{data.os_name}</strong>
          <div className="telemetry-os-version">Windows {data.os_version} <span>{data.architecture}</span></div>
          <small className="telemetry-gpu-info">GPU: {data.gpu_name}</small>
          <small>Uso: {data.gpu_usage_percent != null ? percent(data.gpu_usage_percent) : 'Consulte Diagnóstico do DirectX'}</small>
          <small>Temperatura: {data.gpu_temperature_c != null ? `${data.gpu_temperature_c} °C` : data.gpu_temperature_status || 'Sensor indisponível'}</small>
        </div>
      </div>
      <section className="card telemetry-storage-card">
        <div className="telemetry-storage-heading"><div><span className="telemetry-card-label">UNIDADES</span><h3>Armazenamento</h3></div></div>
        {(data.disks || []).map((disk, idx) => (
          <div className="telemetry-disk" key={disk.mount_point || idx}>
            <div><strong>{disk.mount_point}</strong><span>{disk.available_gb} GB livres de {disk.total_gb} GB</span><b>{disk.used_percent}% usado</b></div>
            <div className="telemetry-meter"><i style={{ width: `${Math.max(0, Math.min(100, Number(disk.used_percent) || 0))}%` }} /></div>
          </div>
        ))}
      </section>
      <div className="grid-cards telemetry-history-grid">
        <HistoryChart title="Histórico de CPU" values={cpuHistory} current={data.cpu_usage_percent} color="#d4d4d8" />
        <HistoryChart title="Histórico de RAM" values={ramHistory} current={data.ram_usage_percent} color="#a1a1aa" />
      </div>
    </div>
  );
}
