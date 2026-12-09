import React from 'react';

const PLAN_LABELS = { basic: 'Essential', plus: 'Performance', ultimate: 'Ultimate' };

export default function SubscriptionPage({ session }) {
  const manageUrl = import.meta.env.VITE_KIWIFY_MANAGE_URL || '';
  const plan = PLAN_LABELS[session?.plan] || session?.planName || 'Não informado';

  return (
    <div className="device-page">
      <section className="device-glass-card">
        <div className="device-eyebrow">CONTA J4N FIX</div>
        <h2 style={{ marginTop: 6 }}>Minha assinatura</h2>
        <p><strong>Plano contratado:</strong> {plan}</p>
        <p><strong>Status da assinatura:</strong> {session?.status || 'Ativa'}</p>
        <p><strong>Validade:</strong> {session?.expiresAt ? new Date(session.expiresAt).toLocaleString('pt-BR') : 'Não informada pelo servidor'}</p>
        <p><strong>Dispositivos vinculados:</strong> {session?.devicesUsed != null && session?.deviceLimit != null
          ? `${session.devicesUsed} / ${session.deviceLimit}` : 'Não informado pelo servidor'}</p>
        {manageUrl ? (
          <a className="btn-primary" href={manageUrl} target="_blank" rel="noreferrer"
            style={{ display: 'inline-block', textDecoration: 'none', marginTop: 10 }}>
            Gerenciar minha assinatura
          </a>
        ) : (
          <div style={{ marginTop: 14, padding: 14, border: '1px solid var(--border-subtle)', borderRadius: 10 }}>
            <strong>Como gerenciar ou renovar</strong>
            <p style={{ color: 'var(--text-secondary)', fontSize: 12, lineHeight: 1.6 }}>
              A cobrança recorrente é processada pela Kiwify. Para alterar o cartão, consultar cobranças ou cancelar, abra o e-mail “Pagamento de assinatura aprovado” e use o botão “Gerenciar assinatura”. A Kiwify envia esse link individual após a primeira cobrança e nas renovações.
            </p>
            <a href="https://ajuda.kiwify.com.br/pt-br/article/como-cancelar-a-assinatura-do-produto-que-comprei-19d0my1/"
              target="_blank" rel="noreferrer" style={{ color: 'var(--accent-metallic)', fontSize: 12 }}>
              Ver orientação oficial da Kiwify
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
