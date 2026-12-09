import React, { useEffect, useState } from 'react';
import ConfirmModal from '../components/ConfirmModal';
import { deleteBackupNative, listBackupsNative, restoreBackupNative } from '../services/tauriBridge';

export default function BackupRestorePage({ refreshSignal }) {
  const [backups, setBackups] = useState([]);
  const [msg, setMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const load = async () => {
    const list = await listBackupsNative();
    setBackups(list);
  };

  useEffect(() => {
    load();
  }, [refreshSignal]);

  const handleRestore = async (id) => {
    setMsg('');
    try {
      await restoreBackupNative(id);
      setMsg(`Backup ${id} restaurado com sucesso.`);
      await load();
    } catch (err) {
      setMsg(`Falha ao restaurar ${id}: ${err.message || err}`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteBackupNative(id, true);
      setMsg(`Backup ${id} excluído.`);
      await load();
    } catch (err) {
      setMsg(`Falha ao excluir ${id}: ${err.message || err}`);
    }
  };

  return (
    <div>
      <h2 style={{ marginTop: 0 }}>Backup e restauração</h2>
      {msg && <div className="card" style={{ marginBottom: 16 }}>{msg}</div>}

      {backups.length === 0 ? (
        <div className="card">Nenhum registro de backup gravado no sistema até o momento.</div>
      ) : (
        backups.map((b) => (
          <div className="card" key={b.id} style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <strong>{b.setting_name}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  ID: {b.id} • Data/Hora: {b.created_at} • Situação: {b.status}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {b.status === 'applied' && (
                  <button className="btn-primary" onClick={() => handleRestore(b.id)}>
                    Restaurar
                  </button>
                )}
                <button className="btn-secondary" onClick={() => setDeleteTarget(b.id)}>
                  Excluir
                </button>
              </div>
            </div>
            <pre style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 0 }}>
              {JSON.stringify({ anterior: b.previous_value, aplicado: b.applied_value }, null, 2)}
            </pre>
          </div>
        ))
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Excluir backup"
        description={`Confirmar a exclusão permanente do registro ${deleteTarget}?`}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
