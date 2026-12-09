import React, { useEffect, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { deleteBackupNative, listBackupsNative, restoreBackupNative } from '../services/tauriBridge';

export default function BackupRestorePage({ refreshSignal }) {
  const [backups, setBackups] = useState([]);
  const [msg, setMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    try { setBackups(await listBackupsNative()); }
    catch (error) { setMsg(`Falha ao carregar histórico: ${error.message || error}`); }
  };

  useEffect(() => { load(); }, [refreshSignal]);

  const handleRestore = async (id) => {
    setMsg('');
    try { await restoreBackupNative(id); setMsg(`Backup ${id} restaurado com sucesso.`); await load(); }
    catch (err) { setMsg(`Falha ao restaurar ${id}: ${err.message || err}`); }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget; setDeleteTarget(null);
    try { await deleteBackupNative(id, true); setMsg(`Registro ${id} excluído.`); await load(); }
    catch (err) { setMsg(`Falha ao excluir ${id}: ${err.message || err}`); }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Backup e restauração</h2>
      <p style={{ color: 'var(--text-secondary)' }}>Alterações reversíveis guardam o valor real anterior. Limpezas são exibidas apenas como histórico e não podem ser desfeitas.</p>
      {msg && <div className="card" role="status" style={{ marginBottom: 16 }}>{msg}</div>}
      {backups.length === 0 ? (
        <div className="card">Nenhum backup ou registro de operação até o momento.</div>
      ) : backups.map((b) => (
        <div className="card" key={b.id} style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong>{b.setting_name}</strong>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>ID: {b.id} • {b.created_at}</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>Situação: {b.status === 'applied' ? 'Alterado — restaurável' : b.status === 'recovery_required' ? 'Recuperação necessária — restauração manual disponível' : b.status === 'restored' ? 'Restaurado' : 'Concluído — não reversível'}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              {(b.status === 'applied' || b.status === 'recovery_required') && <button className="btn-primary" onClick={() => handleRestore(b.id)}>Restaurar</button>}
              <button className="btn-secondary" onClick={() => setDeleteTarget(b.id)}>Excluir registro</button>
            </div>
          </div>
          {b.status !== 'completed' && <pre style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 0, whiteSpace: 'pre-wrap' }}>{JSON.stringify({ anterior: b.previous_value, aplicado: b.applied_value }, null, 2)}</pre>}
          {b.status === 'completed' && <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Resultado: {JSON.stringify(b.applied_value)}</p>}
        </div>
      ))}
      <ConfirmModal open={Boolean(deleteTarget)} title="Excluir registro"
        description={`Confirmar a exclusão permanente do registro ${deleteTarget}?`}
        onConfirm={handleConfirmDelete} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}
