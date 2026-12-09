import React, { useEffect, useRef, useState } from 'react';
import { askGeminiSupport, getTelemetrySafe } from '../services/tauriBridge';

const welcome = {
  role: 'assistant',
  text: 'Olá! Sou o assistente do J4N Fix com Gemini. Posso explicar os indicadores do seu computador e orientar diagnósticos. Não altero configurações do Windows por conta própria; qualquer otimização é feita nos módulos do aplicativo, com sua confirmação.',
};

export default function GeminiAssistantPage({ session }) {
  const [messages, setMessages] = useState([welcome]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [systemInfo, setSystemInfo] = useState(null);
  const listRef = useRef(null);

  useEffect(() => {
    let alive = true;
    getTelemetrySafe().then((data) => {
      if (!alive || data?.unavailableInBrowser) return;
      setSystemInfo({
        processor: data.cpu_brand,
        cpu_usage_percent: data.cpu_usage_percent,
        ram_usage_percent: data.ram_usage_percent,
        ram_total_gb: data.ram_total_gb,
        ram_available_gb: data.ram_available_gb,
        os_name: data.os_name,
        os_version: data.os_version,
        gpu_name: data.gpu_name,
        disks: (data.disks || []).slice(0, 4).map((disk) => ({
          mount_point: disk.mount_point,
          free_gb: disk.available_gb,
          total_gb: disk.total_gb,
        })),
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, busy]);

  const send = async (preset) => {
    const message = String(preset ?? input).trim();
    if (!message || busy) return;
    const nextMessages = [...messages, { role: 'user', text: message }];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setBusy(true);
    try {
      const answer = await askGeminiSupport({
        licenseKey: session?.licenseKey,
        message,
        history: nextMessages.slice(-8).map((item) => ({ role: item.role, text: item.text })),
        systemInfo,
      });
      setMessages((current) => [...current, { role: 'assistant', text: answer || 'O Gemini não retornou texto.' }]);
    } catch (err) {
      setError(err.message || 'Falha ao consultar o Gemini.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Assistente Gemini</h2>
      <div className="card">
        <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: 13 }}>
          Assistência de IA conectada pelo backend seguro do Supabase. A chave do Google não fica no aplicativo.
        </p>
        <div ref={listRef} style={{ height: 'min(52vh, 480px)', minHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, padding: 4 }}>
          {messages.map((item, index) => (
            <div key={index} style={{
              alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '88%', padding: '11px 14px', borderRadius: 12,
              background: item.role === 'user' ? 'rgba(37,99,235,.22)' : 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)', whiteSpace: 'pre-wrap', lineHeight: 1.5,
            }}>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginBottom: 5 }}>
                {item.role === 'user' ? 'Você' : 'Gemini • J4N Fix'}
              </div>
              {item.text}
            </div>
          ))}
          {busy && <div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Gemini está analisando sua mensagem...</div>}
        </div>
        {error && <div className="badge-warn" role="alert" style={{ margin: '10px 0' }}>{error}</div>}
        <form onSubmit={(event) => { event.preventDefault(); send(); }} style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <input className="input-dark" value={input} onChange={(event) => setInput(event.target.value)}
            placeholder="Pergunte sobre desempenho, CPU, RAM ou Windows..." disabled={busy} maxLength={2000} />
          <button className="btn-primary" type="submit" disabled={busy || !input.trim()}>Enviar</button>
        </form>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
          <button className="btn-secondary" disabled={busy} onClick={() => send('Analise as informações reais do meu PC e diga quais são os principais gargalos, sem recomendar alterações arriscadas.')}>Analisar meu PC</button>
          <button className="btn-secondary" disabled={busy} onClick={() => send('Explique como posso melhorar o desempenho em jogos usando apenas ajustes seguros e reversíveis do Windows.')}>Dicas para jogos</button>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginBottom: 0, marginTop: 12 }}>
          Os dados enviados ao Gemini se limitam à mensagem e aos indicadores técnicos exibidos no painel. Não envie senhas, documentos ou informações pessoais.
        </p>
      </div>
    </div>
  );
}
