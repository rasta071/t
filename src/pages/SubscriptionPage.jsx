import React from 'react';

export default function SubscriptionPage({ session }) {
  const manageUrl = import.meta.env.VITE_KIWIFY_MANAGE_URL || '';

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Minha assinatura</h2>
      <p><strong>Plano contratado:</strong> {session?.planName || 'Não informado'}</p>
      <p><strong>Status da assinatura:</strong> {session?.status || 'Ativa'}</p>
      <p><strong>Validade:</strong> {session?.expiresAt ? new Date(session.expiresAt).toLocaleString('pt-BR') : 'Conforme plano'}</p>
      <p>
        <strong>Dispositivos vinculados:</strong>{' '}
        {session?.devicesUsed != null && session?.deviceLimit != null
          ? `${session.devicesUsed} / ${session.deviceLimit}`
          : 'Verificado no backend'}
      </p>

      {manageUrl ? (
        <a
          className="btn-primary"
          href={manageUrl}
          target="_blank"
          rel="noreferrer"
          style={{ display: 'inline-block', textDecoration: 'none', marginTop: 10 }}
        >
          Gerenciar minha assinatura
        </a>
      ) : (
        <p className="badge-warn">
          Configure <code>VITE_KIWIFY_MANAGE_URL</code> no arquivo <code>.env</code> para habilitar o link direto da Kiwify.
        </p>
      )}
    </div>
  );
}
