import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Gamepad2,
  Globe,
  LoaderCircle,
  Trash2,
  Zap,
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import { runFiveMToolNative } from '../services/tauriBridge';
import { hasPlanAccess } from '../config/planAccess';

const ACTIONS = [
  {
    id: 'boost',
    title: 'Prioridade do jogo',
    description: 'Aplica prioridade alta ao GTA5/FiveM que já estiver em execução. A alteração é pontual e não fica monitorando o processo.',
    icon: Zap,
    confirm: true,
    button: 'Aplicar prioridade',
  },
  {
    id: 'cache',
    title: 'Limpar cache do FiveM',
    description: 'Remove dados temporários do cache e preserva explicitamente a pasta game-storage.',
    icon: Trash2,
    confirm: true,
    button: 'Limpar cache',
  },
  {
    id: 'logs',
    title: 'Limpar logs e crashes',
    description: 'Remove os arquivos das pastas logs e crashes do FiveM. Esta limpeza não possui restauração automática.',
    icon: FileText,
    confirm: true,
    button: 'Limpar registros',
  },
  {
    id: 'dns',
    title: 'Limpar cache DNS',
    description: 'Executa ipconfig /flushdns no Windows para renovar o cache de resolução de nomes.',
    icon: Globe,
    confirm: false,
    button: 'Limpar DNS',
  },
  {
    id: 'temp',
    title: 'Limpar temporários do usuário',
    description: 'Remove arquivos da pasta TEMP do usuário atual; arquivos em uso podem ser ignorados pelo Windows.',
    icon: Trash2,
    confirm: true,
    button: 'Limpar temporários',
  },
  {
    id: 'folder',
    title: 'Abrir pasta de dados',
    description: 'Abre no Explorador de Arquivos a pasta de dados do FiveM detectada no computador.',
    icon: FolderOpen,
    confirm: false,
    button: 'Abrir pasta',
  },
];

export default function FiveMPage({ onActionComplete, plan = 'basic' }) {
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);

  const runAction = async (action) => {
    if (['logs', 'temp'].includes(action.id) && !hasPlanAccess(plan, 'plus')) return;
    setBusy(action.id);
    setMessage(null);
    try {
      const result = await runFiveMToolNative(action.id, true);
      setMessage({
        ok: true,
        title: action.title,
        text: result?.message || 'Operação concluída pelo Windows.',
        details: result?.bytes_removed_estimate != null
          ? 'Tamanho estimado removido: ' + formatBytes(result.bytes_removed_estimate)
          : result?.processes_updated != null
            ? 'Processos atualizados: ' + result.processes_updated
            : '',
      });
      if (action.id !== 'folder') onActionComplete?.();
    } catch (error) {
      setMessage({
        ok: false,
        title: action.title,
        text: error?.message || String(error),
        details: '',
      });
    } finally {
      setBusy('');
      setPending(null);
    }
  };

  return (
    <section>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <Gamepad2 size={25} />
        <div>
          <h2 style={{ margin: 0 }}>FiveM</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)' }}>
            Ferramentas nativas para manutenção do FiveM e do GTA V.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18, marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Antes de executar</strong>
            <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>
              As operações são executadas no Windows pelo aplicativo instalado. Limpeza de cache,
              logs e temporários é irreversível; feche o FiveM antes de limpar os arquivos.
              A prioridade alta só é aplicada se o processo do jogo estiver aberto.
            </p>
          </div>
        </div>
      </div>

      {message && (
        <div className="card" role="status" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            {message.ok ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <strong>{message.ok ? 'Operação executada' : 'A operação falhou'}</strong>
          </div>
          <p style={{ margin: '9px 0 4px' }}>{message.title}: {message.text}</p>
          {message.details && <small style={{ color: 'var(--text-secondary)' }}>{message.details}</small>}
        </div>
      )}

      <div className="grid-cards">
        {ACTIONS.map((action) => {
          const locked = ['logs', 'temp'].includes(action.id) && !hasPlanAccess(plan, 'plus');
          const Icon = action.icon;
          const isBusy = busy === action.id;
          return (
            <article className="card" key={action.id} style={locked ? { opacity: 0.72 } : undefined}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <Icon size={21} />
                <h3 style={{ margin: 0 }}>{action.title}</h3>
              </div>
              <p style={{ minHeight: 72, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {action.description}
              </p>
              {locked && <small style={{ display: 'block', marginBottom: 10, color: 'var(--text-secondary)' }}>Disponível nos planos Performance e Ultimate.</small>}
              <button
                type="button"
                className="btn-secondary"
                disabled={Boolean(busy) || locked}
                onClick={() => action.confirm ? setPending(action) : runAction(action)}
              >
                {isBusy ? <LoaderCircle size={16} className="spin" /> : null}
                {isBusy ? 'Executando...' : action.button}
              </button>
            </article>
          );
        })}
      </div>

      <ConfirmModal
        open={pending != null}
        title={pending ? 'Confirmar: ' + pending.title : 'Confirmar operação'}
        description={pending?.id === 'boost'
          ? 'Aplicar prioridade alta aos processos GTA5/FiveM que estiverem abertos agora? Nenhum processo será iniciado.'
          : pending?.id === 'cache'
            ? 'Limpar o cache do FiveM? A pasta game-storage será preservada, mas os demais dados removidos não poderão ser restaurados.'
            : pending?.id === 'logs'
              ? 'Excluir os logs e relatórios de crash do FiveM? Esta ação não possui desfazer.'
              : 'Excluir arquivos temporários da pasta TEMP do usuário? Arquivos em uso podem permanecer.'}
        onConfirm={() => pending && runAction(pending)}
        onCancel={() => setPending(null)}
      />
    </section>
  );
}

function formatBytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return (value / (1024 ** index)).toFixed(index === 0 ? 0 : 1) + ' ' + units[index];
}
