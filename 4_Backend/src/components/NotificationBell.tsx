import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useLive } from '../hooks/useLive';
import { notificationService } from '../services/client';
import { timeAgo } from '../utils/date';

export function NotificationBell({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const items = useLive(() => notificationService.listForUser(userId).slice(0, 6), [userId]);
  const unread = useLive(() => notificationService.unreadCount(userId), [userId]);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', h);
    document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', h); document.removeEventListener('keydown', k); };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} aria-label={`Notificações${unread ? `, ${unread} não lidas` : ''}`} aria-expanded={open}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl text-ink-700 hover:bg-ink-100">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-500 px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="qf-pop fixed inset-x-3 top-16 z-40 rounded-2xl border border-ink-100 bg-white shadow-pop sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <h2 className="font-semibold">Notificações</h2>
            {unread > 0 && <button onClick={async () => await notificationService.markAllRead(userId)} className="flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"><CheckCheck className="h-3.5 w-3.5" />Marcar todas como lidas</button>}
          </div>
          <ul className="max-h-96 divide-y divide-ink-100 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-ink-500">Você não tem notificações.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <button onClick={async () => { await notificationService.markRead(n.id); setOpen(false); if (n.link) nav(n.link); }} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-paper ${n.read ? '' : 'bg-brand-50/50'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-brand-600'}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{n.title}</span>
                    <span className="line-clamp-2 block text-xs text-ink-500">{n.message}</span>
                    <span className="mt-0.5 block text-[11px] text-ink-400">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Link to="/notificacoes" onClick={() => setOpen(false)} className="block border-t border-ink-100 px-4 py-3 text-center text-sm font-semibold text-brand-600 hover:bg-paper">Ver todas</Link>
        </div>
      )}
    </div>
  );
}
