import React, { useState } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { cleanTempFilesNative, setPowerPlanNative } from '../services/tauriBridge';
import { hasPlanAccess } from '../config/planAccess';

export default function PerformancePage({ onActionComplete, plan = 'plus' }) {
  const [confirmState, setConfirmState] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  const executeConfirmed = async () => {
    if (!hasPlanAccess(plan, 'plus')) return;
    const action = confirmState;
    if (!action) return;
    setConfirmState(null); setFeedback(''); setBusy(true);
    try {
      if (action.type === 'power_high' || action.type === 'power_balanced') {
        const mode = action.type === 'power_high' ? 'high_performance' : 'balanced';
        const backup = await setPowerPlanNative(mode, true);
        setFeedback(`Plano de energia aplicado. Estado anterior salvo para restauração: ${backup.id}`);
      } else if (action.type === 'clean_temp') {
        const record = await cleanTempFilesNative(true);
        setFeedback(`Limpeza concluída. ${record.applied_value?.removed_files ?? 0} arquivo(s) removido(s), ${record.applied_value?.skipped_files ?? 0} ignorado(s). Esta operação não é reversível.`);
      }
      onActionComplete?.();
    } catch (err) { setFeedback(`Erro: ${err.message || err}`); }
    finally { setBusy(false); }
  };

  const confirm = (type, title, description) => setConfirmState({ type, title, description });
  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Desempenho</h2>
      {feedback && <div className="card" role="status" style={{ marginBottom: 16 }}>{feedback}</div>}
      <div className="grid-cards">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Alto Desempenho</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Ativa o plano Alto Desempenho do Windows. Pode aumentar consumo e temperatura, especialmente em notebooks. O plano ativo anterior é guardado e pode ser restaurado.</p>
          <button className="btn-primary" disabled={busy || !hasPlanAccess(plan, 'plus')} onClick={() => confirm('power_high', 'Aplicar Alto Desempenho', 'Deseja trocar o plano atual? O GUID real do plano ativo será salvo para restauração.')}>Aplicar plano</button>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Plano Equilibrado</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Recomenda-se para uso diário. O plano que estiver ativo antes da mudança será salvo em backup.</p>
          <button className="btn-secondary" disabled={busy || !hasPlanAccess(plan, 'plus')} onClick={() => confirm('power_balanced', 'Aplicar Equilibrado', 'Deseja ativar o plano Equilibrado e salvar o plano atual para restauração?')}>Aplicar plano</button>
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Limpeza de temporários</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Remove arquivos comuns diretamente da pasta TEMP do usuário. Arquivos em uso e subpastas são ignorados. Arquivos excluídos não podem ser restaurados.</p>
          <button className="btn-secondary" disabled={busy} onClick={() => confirm('clean_temp', 'Limpar arquivos temporários', 'A exclusão é permanente. Deseja remover os arquivos temporários do usuário agora?')}>Limpar temporários</button>
        </div>
      </div>
      <ConfirmModal open={Boolean(confirmState)} title={confirmState?.title || ''}
        description={confirmState?.description || ''} onConfirm={executeConfirmed}
        onCancel={() => setConfirmState(null)} />
    </div>
  );
}
