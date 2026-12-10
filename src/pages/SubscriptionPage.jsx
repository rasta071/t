import React from 'react';

const PLAN_LABELS = { basic: 'Essential', plus: 'Performance', ultimate: 'Ultimate' };

const PLAN_DETAILS = {
  basic: {
    title: 'Essenciais liberados',
    items: ['Precision Fix essencial e ajustes de teclado do Windows', 'FiveM: prioridade do jogo, cache, DNS e abertura da pasta', 'Teste de conexão PvP e Modo de Jogo do Windows', 'Configurações e informações da licença'],
    next: 'O Performance adiciona ajustes avançados do mouse, limpeza avançada do FiveM e ferramentas de desempenho.',
  },
  plus: {
    title: 'Essenciais + otimizações avançadas',
    items: ['Tudo do Essential', 'Ajustes avançados do Precision Fix', 'Limpeza de logs e temporários do FiveM', 'Planos de energia e limpeza de temporários do Windows'],
    next: 'O Ultimate libera ferramentas do Windows, personalização, modelos 3D, backup e assistente IA.',
  },
  ultimate: {
    title: 'Acesso completo',
    items: ['Tudo do Essential e Performance', 'Ferramentas do Windows e personalização da interface', 'Modelos 3D, backup e restauração', 'Assistente IA com diagnóstico orientativo'],
    next: 'Todas as áreas atualmente disponíveis no aplicativo estão liberadas.',
  },
};

export default function SubscriptionPage({ session }) {
  const manageUrl = import.meta.env.VITE_KIWIFY_MANAGE_URL || '';
  const planKey = Object.prototype.hasOwnProperty.call(PLAN_LABELS, session?.plan) ? session.plan : 'basic';
  const plan = PLAN_LABELS[planKey] || session?.planName || 'Não informado';
  const details = PLAN_DETAILS[planKey];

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
        <div className="card" style={{ marginTop: 18 }}>
          <h3 style={{ marginTop: 0 }}>{details.title}</h3>
          <ul style={{ paddingLeft: 20, lineHeight: 1.8, color: 'var(--text-secondary)' }}>
            {details.items.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 0 }}>{details.next}</p>
        </div>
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
