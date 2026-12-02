import { useState } from 'react';
import { Star } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLive } from '../../hooks/useLive';
import { reviewService } from '../../services/client';
import { contractService } from '../../services/client';
import { userService } from '../../services/client';
import { CRITERIA } from '../../data/constants';
import { formatMoney } from '../../utils/format';
import { Badge, EmptyState, PageHeader, Section, Stars, Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { ReviewList } from '../../components/ReviewList';
import type { CriterionKey } from '../../types';

type Tab = 'recebidas' | 'pendentes' | 'feitas';

export default function Reputation() {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('recebidas');
  const rep = useLive(() => (user ? reviewService.reputation(user.id) : null), [user?.id]);
  const received = useLive(() => (user ? reviewService.listReceived(user.id) : []), [user?.id]);
  const given = useLive(() => (user ? reviewService.listGiven(user.id) : []), [user?.id]);
  const pending = useLive(() => (user ? contractService.listForUser(user.id).filter((c) => reviewService.canReview(c, user.id)) : []), [user?.id]);
  if (!user || !rep) return null;

  return (
    <>
      <PageHeader title="Reputação" subtitle="A média é calculada pela média simples das notas recebidas." />
      <div className="card mb-6 grid gap-6 p-5 sm:grid-cols-[14rem_1fr] sm:p-6">
        <div className="text-center sm:border-r sm:border-ink-100 sm:pr-6">
          <p className="font-display text-5xl font-extrabold">{rep.count ? rep.average.toFixed(1).replace('.', ',') : '—'}</p>
          <div className="mt-2 flex justify-center"><Stars value={rep.average} size={20} /></div>
          <p className="mt-1 text-sm text-ink-500">{rep.count} {rep.count === 1 ? 'avaliação' : 'avaliações'}</p>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 self-center sm:grid-cols-3">
          {rep.count === 0 ? <p className="col-span-full text-sm text-ink-500">Conclua um serviço para receber sua primeira avaliação.</p> :
            (Object.keys(rep.byCriterion) as CriterionKey[]).map((k) => (
              <div key={k}><dt className="text-xs text-ink-500">{CRITERIA[k]}</dt><dd className="font-display text-xl font-bold">{rep.byCriterion[k]!.toFixed(1).replace('.', ',')}</dd></div>
            ))}
        </dl>
      </div>

      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { value: 'recebidas', label: 'Recebidas', count: received.length },
        { value: 'pendentes', label: 'Para avaliar', count: pending.length },
        { value: 'feitas', label: 'Enviadas', count: given.length },
      ]} />

      {tab === 'recebidas' && <div className="card p-5"><ReviewList reviews={received} /></div>}
      {tab === 'pendentes' && (pending.length === 0
        ? <EmptyState icon={<Star className="h-6 w-6" />} title="Nada para avaliar agora" text="Após a conclusão confirmada por ambas as partes, você poderá avaliar aqui." />
        : <ul className="space-y-3">{pending.map((c) => {
            const other = c.contractorId === user.id ? c.freelancerId : c.contractorId;
            return <li key={c.id} className="card flex flex-wrap items-center gap-3 p-4"><div className="min-w-0 flex-1"><p className="font-semibold">{c.jobTitle}</p><p className="text-sm text-ink-500">{userService.displayName(other)} · {formatMoney(c.value)}</p></div><Badge tone="warn">Avaliação pendente</Badge><Button size="sm" variant="accent" to={`/contratos/${c.id}`}>Avaliar</Button></li>;
          })}</ul>)}
      {tab === 'feitas' && (
        <Section title="Avaliações que você enviou">
          {given.length === 0 ? <p className="card p-5 text-sm text-ink-500">Você ainda não avaliou ninguém.</p> :
            <ul className="space-y-3">{given.map((r) => <li key={r.id} className="card p-4 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{userService.displayName(r.revieweeId)}</strong><Stars value={r.score} size={14} /></div><p className="mt-1 text-ink-700">{r.comment}</p></li>)}</ul>}
        </Section>
      )}
    </>
  );
}
