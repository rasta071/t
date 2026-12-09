import React, { useState } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { cleanTempFilesNative, setPowerPlanNative } from '../services/tauriBridge';

export default function PerformancePage({ onActionComplete }) {
  const [confirmState, setConfirmState] = useState(null);
  const [feedback, setFeedback] = useState('');

  const executeConfirmed = async () => {
    const action = confirmState;
    setConfirmState(null);
    setFeedback('');
    try {
      if (action.type === 'power_high') {
        const bkp = await setPowerPlanNative('high_performance', true);
        setFeedback(`Plano Alto Desempenho aplicado. Backup gravado: ${bkp.id}`);
      } else if (action.type === 'power_balanced') {
        const bkp = await setPowerPlanNative('balanced', true);
        setFeedback(`Plano Equilibrado aplicado. Backup gravado: ${bkp.id}`);
      } else if (action.type === 'clean_temp') {
        const bkp = await cleanTempFilesNative(true);
        setFeedback(`Limpeza de temporários concluída. Backup gravado: ${bkp.id}`);
      }
      if (onActionComplete) onActionComplete();
    } catch (err) {
      setFeedback(`Erro: ${err.message || err}`);
    }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Desempenho</h2>
      {feedback && <div className="card" style={{ marginBottom: 16 }}>{feedback}</div>}

      <div className="grid-cards">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Plano de Energia: Alto Desempenho</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            <strong>O que faz:</strong> Define o plano de energia ativo do Windows para Alto Desempenho via <code>powercfg</code>.<br />
            <strong>Benefício:</strong> Reduz estados profundos de economia de energia da CPU.<br />
            <strong>Riscos/Limitações:</strong> Maior consumo energético e aquecimento em notebooks.<br />
            <strong>Reversível:</strong> Sim, via módulo Backup e restauração ou plano Equilibrado.
          </p>
          <button
            className="btn-primary"
            onClick={() =>
              setConfirmState({
                type: 'power_high',
                title: 'Aplicar Alto Desempenho',
                description: 'Deseja alterar o plano ativo do Windows para Alto Desempenho e registrar um backup?',
              })
            }
          >
            Aplicar plano
          </button>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Limpeza de Arquivos Temporários</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            <strong>O que faz:</strong> Remove arquivos temporários acessíveis do diretório <code>TEMP</code> do usuário.<br />
            <strong>Benefício:</strong> Libera espaço em disco ocupado por arquivos residuais.<br />
            <strong>Riscos/Limitações:</strong> Arquivos em uso por outros programas não são apagados.<br />
            <strong>Reversível:</strong> Arquivos temporários apagados não são recuperados após exclusão.
          </p>
          <button
            className="btn-secondary"
            onClick={() =>
              setConfirmState({
                type: 'clean_temp',
                title: 'Limpar arquivos temporários',
                description: 'Deseja remover arquivos temporários do usuário agora?',
              })
            }
          >
            Limpar temporários
          </button>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        onConfirm={executeConfirmed}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
