import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Clock3, CreditCard, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { maskRememberedKey, validateLicenseRemote } from '../services/licenseClient';

function formatRemaining(milliseconds) {
  if (!Number.isFinite(milliseconds)) return 'Validade não informada';
  if (milliseconds <= 0) return 'Assinatura expirada';
  const totalSeconds = Math.floor(milliseconds / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}

export default function ProfilePage({ session, onSessionUpdate }) {
  const [now, setNow] = useState(Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');
  const [lastChecked, setLastChecked] = useState(null);
  const manageUrl = import.meta.env.VITE_KIWIFY_MANAGE_URL || '';
  const expiry = useMemo(() => {
    const date = session?.expiresAt ? new Date(session.expiresAt) : null;
    return date && !Number.isNaN(date.getTime()) ? date : null;
  }, [session?.expiresAt]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const refreshStatus = async () => {
    if (!session?.licenseKey || refreshing) return;
    setRefreshing(true);
    setMessage('');
    try {
      const result = await validateLicenseRemote(session.licenseKey);
      setLastChecked(new Date());
      if (result.valid) {
        onSessionUpdate?.({
          ...session,
          ...result,
          licenseKey: session.licenseKey,
          planName: session.planName,
          status: 'Ativa',
          expiresAt: result.expires_at || session.expiresAt,
          devicesUsed: result.active_devices ?? session.devicesUsed,
          deviceLimit: result.max_devices ?? session.deviceLimit,
        });
        setMessage('Status da licença atualizado com o servidor.');
      } else if (!['connection_error', 'server_error', 'unconfigured'].includes(result?.status)) {
        setMessage('O servidor não confirmou uma licença ativa. O acesso será encerrado; confira o pagamento ou a renovação.');
        onSessionUpdate?.({ ...session, valid: false });
      } else {
        setMessage(result.message || 'Não foi possível confirmar o status agora. Tente novamente.');
      }
    } catch (error) {
      setMessage(error.message || 'Não foi possível atualizar o status agora.');
    } finally {
      setRefreshing(false);
    }
  };

  const remaining = expiry ? expiry.getTime() - now : NaN;
  const expired = Number.isFinite(remaining) && remaining <= 0;
  const keyDisplay = maskRememberedKey(session?.licenseKey || '');

  return (
    <div className="device-page profile-page">
      <header className="device-page-heading">
        <div>
          <div className="device-eyebrow">CONTA J4N FIX</div>
          <h2>Meu perfil</h2>
          <p>Dados da licença, validade e situação da sua assinatura.</p>
        </div>
        <button className="btn-secondary device-refresh" onClick={refreshStatus} disabled={refreshing}>
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
          {refreshing ? 'Atualizando...' : 'Atualizar status'}
        </button>
      </header>

      <section className="profile-summary-grid">
        <article className="device-glass-card profile-license-card">
          <div className="device-card-label"><KeyRound size={15} /> CHAVE DE LICENÇA</div>
          <div className="profile-key-value">{keyDisplay}</div>
          <div className="profile-secure-note"><ShieldCheck size={14} /> Chave parcialmente oculta neste dispositivo</div>
        </article>
        <article className="device-glass-card">
          <div className="device-card-label"><CreditCard size={15} /> PLANO ATUAL</div>
          <div className="profile-main-value">{session?.planName || session?.plan || 'Não informado'}</div>
          <div className="profile-muted-line">Status: <strong>{expired ? 'Expirada' : (session?.status || 'Ativa')}</strong></div>
        </article>
        <article className="device-glass-card">
          <div className="device-card-label"><CalendarClock size={15} /> DATA DE VENCIMENTO</div>
          <div className="profile-main-value">{expiry ? expiry.toLocaleDateString('pt-BR') : 'Não informada'}</div>
          <div className="profile-muted-line">{expiry ? expiry.toLocaleTimeString('pt-BR') : 'Aguardando informação do servidor'}</div>
        </article>
      </section>

      <section className="device-glass-card profile-countdown-card">
        <div className="profile-countdown-heading">
          <div>
            <div className="device-card-label"><Clock3 size={15} /> CONTAGEM REGRESSIVA</div>
            <h3>{expired ? 'Sua assinatura venceu' : 'Tempo restante da assinatura'}</h3>
          </div>
          <span className={expired ? 'device-status-pill is-expired' : 'device-status-pill'}>{expired ? 'RENOVAÇÃO NECESSÁRIA' : 'LICENÇA ATIVA'}</span>
        </div>
        <div className="profile-countdown-value">{formatRemaining(remaining)}</div>
        <div className="profile-countdown-footer">
          <span>Dispositivos vinculados: <strong>{session?.devicesUsed ?? '—'} / {session?.deviceLimit ?? '—'}</strong></span>
          {lastChecked && <span>Última consulta: {lastChecked.toLocaleTimeString('pt-BR')}</span>}
        </div>
      </section>

      <section className="device-glass-card profile-renewal-card">
        <div>
          <h3>{expired ? 'Renove para recuperar o acesso' : 'Mantenha sua assinatura em dia'}</h3>
          <p>Depois da primeira cobrança, a Kiwify envia ao comprador um e-mail com o link individual para consultar cobranças, alterar o cartão ou cancelar. Use o botão “Gerenciar assinatura” no e-mail “Pagamento de assinatura aprovado”; não faça uma nova compra para tentar renovar a assinatura atual. Consulte também os avisos de renovação enviados pela Kiwify.</p>
          <p><a href="https://ajuda.kiwify.com.br/pt-br/article/como-cancelar-a-assinatura-do-produto-que-comprei-19d0my1/" target="_blank" rel="noreferrer">Ajuda da Kiwify: gerenciar uma assinatura</a></p>
        </div>
        {manageUrl ? (
          <a className="btn-primary" href={manageUrl} target="_blank" rel="noreferrer">Gerenciar assinatura na Kiwify</a>
        ) : (
          <span className="device-unavailable-label">Link individual disponível no e-mail da Kiwify</span>
        )}
      </section>
      {message && <div className="device-feedback" role="status">{message}</div>}
    </div>
  );
}
