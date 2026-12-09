import React, { useEffect, useState } from 'react';
import { getTelemetrySafe } from '../services/tauriBridge';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [cpuHistory, setCpuHistory] = useState([]);
  const [ramHistory, setRamHistory] = useState([]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      const res = await getTelemetrySafe();
      if (!active) return;
      setData(res);
      if (!res.unavailableInBrowser) {
        setCpuHistory((prev) => [...prev.slice(-29), res.cpu_usage_percent ?? 0]);
        setRamHistory((prev) => [...prev.slice(-29), res.ram_usage_percent ?? 0]);
      }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (!data) {
    return <div className="card">Carregando informações do sistema...</div>;
  }

  if (data.unavailableInBrowser) {
    return (
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Painel principal</h2>
        <p className="badge-warn">{data.message}</p>
        <p style={{ color: 'var(--text-secondary)' }}>
          Nenhum dado simulado é exibido quando o backend nativo não está em execução.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Painel principal</h2>
      <div className="grid-cards">
        <div className="card">
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Processador</div>
          <div style={{ fontWeight: 700, marginTop: 6 }}>{data.cpu_brand}</div>
          <div style={{ fontSize: 24, color: 'var(--accent-metallic)', marginTop: 8 }}>{data.cpu_usage_percent}%</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
            Temperatura CPU: {data.cpu_temperature_c ?? data.cpu_temperature_status}
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Memória RAM</div>
          <div style={{ fontSize: 24, color: 'var(--accent-metallic)', marginTop: 8 }}>{data.ram_usage_percent}%</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
            Usada: {data.ram_used_gb} GB / Livre: {data.ram_available_gb} GB / Total: {data.ram_total_gb} GB
          </div>
        </div>

        <div className="card">
          <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Sistema operacional</div>
          <div style={{ fontWeight: 700, marginTop: 6 }}>{data.os_name}</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            Versão: {data.os_version} ({data.architecture})
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
            GPU: {data.gpu_name} • Temp GPU: {data.gpu_temperature_c ?? data.gpu_temperature_status}
          </div>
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
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Histórico real de CPU (%)</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 110 }}>
            {cpuHistory.map((v, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${Math.max(4, Math.min(100, v))}%`,
                  background: 'var(--accent-blue)',
                  borderRadius: 2,
                }}
                title={`${v}%`}
              />
            ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Histórico real de RAM (%)</h3>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 110 }}>
            {ramHistory.map((v, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: `${Math.max(4, Math.min(100, v))}%`,
                  background: 'var(--accent-metallic)',
                  borderRadius: 2,
                }}
                title={`${v}%`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
