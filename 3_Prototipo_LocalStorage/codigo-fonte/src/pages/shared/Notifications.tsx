import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLive } from '../../hooks/useLive';
import { notificationService } from '../../services/client';
import { timeAgo, formatDateTime } from '../../utils/date';
import { EmptyState, PageHeader } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';

export default function Notifications() {
  const { user } = useAuth();
  const nav = useNavigate();
  const items = useLive(() => (user ? notificationService.listForUser(user.id) : []), [user?.id]);
  if (!user) return null;
  const unread = items.filter((n) => !n.read).length;
  return (
    <>
      <PageHeader title="Notificações" subtitle={unread ? `${unread} não lida${unread > 1 ? 's' : ''}` : 'Tudo em dia'}
        actions={<Button variant="secondary" disabled={!unread} icon={<CheckCheck className="h-4 w-4" />} onClick={async () => await notificationService.markAllRead(user.id)}>Marcar todas como lidas</Button>} />
      {items.length === 0 ? <EmptyState icon={<Bell className="h-6 w-6" />} title="Sem notificações" text="Candidaturas, propostas, contratos e avaliações aparecerão aqui." /> : (
        <ul className="card divide-y divide-ink-100">
          {items.map((n) => (
            <li key={n.id} className="flex items-start gap-3 px-4 py-3.5">
              <span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${n.read ? 'bg-ink-200' : 'bg-brand-600'}`} aria-label={n.read ? 'Lida' : 'Não lida'} />
              <button className="min-w-0 flex-1 text-left" onClick={async () => { await notificationService.markRead(n.id); if (n.link) nav(n.link); }}>
                <span className={`block text-sm ${n.read ? 'font-medium' : 'font-bold'}`}>{n.title}</span>
                <span className="block text-sm text-ink-500">{n.message}</span>
                <span className="mt-0.5 block text-[11px] text-ink-400" title={formatDateTime(n.createdAt)}>{timeAgo(n.createdAt)}</span>
              </button>
              <button aria-label="Excluir notificação" onClick={async () => await notificationService.remove(n.id)} className="rounded-lg p-2 text-ink-300 hover:bg-ink-100 hover:text-danger-700"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
