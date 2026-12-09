import React from 'react';

const PLAN_LABELS = { basic: 'Basic', plus: 'Plus', ultimate: 'Ultimate' };

export default function SubscriptionPage({ session }) {
  const manageUrl = import.meta.env.VITE_KIWIFY_MANAGE_URL || '';
  const plan = PLAN_LABELS[session?.plan] || session?.planName || 'Não informado';

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>Minha assinatura</h2>
      <p><strong>Plano contratado:</strong> {plan}</p>
      <p><strong>Status da assinatura:</strong> {session?.status || 'Ativa'}</p>
      <p><strong>Validade:</strong> {session?.expiresAt ? new Date(session.expiresAt).toLocaleString('pt-BR') : 'Não informada pelo servidor'}</p>
      <p><strong>Dispositivos vinculados:</strong> {session?.devicesUsed != null && session?.deviceLimit != null
        ? \`\${session.devicesUsed} / \${session.deviceLimit}\` : 'Não informado pelo servidor'}</p>
      {manageUrl ? (
        <a className="btn-primary" href={manageUrl} target="_blank" rel="noreferrer"
          style={{ display: 'inline-block', textDecoration: 'none', marginTop: 10 }}>
          Gerenciar minha assinatura
        </a>
      ) : (
        <p className="badge-warn">O link de gerenciamento da Kiwify ainda não foi configurado pelo responsável pelo produto.</p>
      )}
    </div>
  );
}
