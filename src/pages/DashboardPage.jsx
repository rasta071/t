import React, { useEffect, useState } from 'react';
import { getTelemetrySafe } from '../services/tauriBridge';

function percent(value) {
  return Number.isFinite(Number(value)) ? \`\${Number(value).toFixed(1)}%\` : '—';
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
        setData(res); setError('');
        if (!res.unavailableInBrowser) {
          setCpuHistory((prev) => [...prev.slice(-29), Number(res.cpu_usage_percent) || 0]);
          setRamHistory((prev) => [...prev.slice(-29), Number(res.ram_usage_percent) || 0]);
        }
      } catch (err) {
        if (active) setError(err.message || 'Falha ao consultar o sistema.');
      } finally { polling = false; }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => { active = false; clearInterval(timer); };
  }, []);

  if (!data) return <div className="card">Carregando informações do sistema... {error}</div>;
  if (data.unavailableInBrowser) {
    return <div className="card">
      <h2 style={{ marginTop: 0 }}>Painel principal</h2>
      <p className="badge-warn">{data.message}</p>
      <p style={{ color: 'var(--text-secondary)' }}>A telemetria só fica disponível no executável Windows do J4N Fix.</p>
    </div>;
  }

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Painel principal</h2>
      {error && <p className="badge-warn">{error}</p>}
      <div className="grid-cards">
        <div className="card">
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Processador</div>
          <div style={{ fontWeight: 700, marginTop: 6 }}>{data.cpu_brand}</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent-metallic)', marginTop: 8 }}>{percent(data.cpu_usage_percent)}</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>Uso total da CPU • Atualização a cada 2,5 segundos</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>Temperatura CPU: {data.cpu_temperature_c != null ? \`\${data.cpu_temperature_c} °C\` : data.cpu_temperature_status}</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Memória RAM</div>
          <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent-metallic)', marginTop: 8 }}>{percent(data.ram_usage_percent)}</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>Usada: {data.ram_used_gb} GB / Livre: {data.ram_available_gb} GB / Total visível: {data.ram_total_gb} GB</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Sistema operacional</div>
          <div style={{ fontWeight: 700, marginTop: 6 }}>{data.os_name}</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>Versão: {data.os_version} ({data.architecture})</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>GPU: {data.gpu_name} • Uso: {data.gpu_usage_percent != null ? percent(data.gpu_usage_percent) : 'Consulte Diagnóstico do DirectX'} • Temp.: {data.gpu_temperature_c != null ? \`\${data.gpu_temperature_c} °C\` : data.gpu_temperature_status}</div>
        </div>
      </div>
      <div className="card" style={{ marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>Armazenamento</h3>
        {(data.disks || []).map((disk, idx) => (
          <div key={idx} style={{ marginBottom: 10 }}>
            <strong>{disk.mount_point}</strong> — {disk.available_gb} GB livres de {disk.total_gb} GB ({disk.used_percent}% usado)
          </div>
        ))}
      </div>
      <div className="grid-cards">
        {[{ title: 'Histórico real de CPU (%)', values: cpuHistory, color: 'var(--accent-blue)' },
          { title: 'Histórico real de RAM (%)', values: ramHistory, color: 'var(--accent-metallic)' }].map((chart) => (
          <div className="card" key={chart.title}>
            <h3 style={{ marginTop: 0 }}>{chart.title}</h3>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 110 }}>
              {chart.values.map((v, i) => (
                <div key={i} style={{ flex: 1, height: \`\${Math.max(2, Math.min(100, v))}%\`, background: chart.color, borderRadius: 2 }}
                  title={\`\${v.toFixed(1)}%\`} />
              ))}
            </div>
            <small style={{ color: 'var(--text-secondary)' }}>Últimas {chart.values.length} amostras</small>
          </div>
        ))}
      </div>
    </div>
  );
}
