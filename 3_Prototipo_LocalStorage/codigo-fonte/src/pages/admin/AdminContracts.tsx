import { useState } from 'react';
import { useLive } from '../../hooks/useLive';
import { db } from '../../services/db';
import { userService } from '../../services/client';
import { CONTRACT_STATUS } from '../../data/constants';
import { formatDate } from '../../utils/date';
import { formatMoney } from '../../utils/format';
import { Badge, EmptyState, PageHeader, Tabs } from '../../components/ui/Misc';
import type { ContractStatus } from '../../types';

type Tab = 'todos' | ContractStatus;

export default function AdminContracts() {
  const [tab, setTab] = useState<Tab>('todos');
  const all = useLive(() => [...db.contracts.all()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  const rows = tab === 'todos' ? all : all.filter((c) => c.status === tab);
  return (
    <>
      <PageHeader title="Contratos" subtitle="Consulta de todas as contratações registradas." />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ value: 'todos', label: 'Todos', count: all.length }, ...(Object.keys(CONTRACT_STATUS) as ContractStatus[]).map((k) => ({ value: k as Tab, label: CONTRACT_STATUS[k].label, count: all.filter((c) => c.status === k).length }))]} />
      {rows.length === 0 ? <EmptyState title="Nenhum contrato" /> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-[46rem] text-left text-sm">
          <thead className="border-b border-ink-100 bg-paper text-xs uppercase tracking-wide text-ink-500"><tr><th className="px-4 py-3">Vaga</th><th className="px-4 py-3">Contratante</th><th className="px-4 py-3">Freelancer</th><th className="px-4 py-3">Valor</th><th className="px-4 py-3">Serviço</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-ink-100">{rows.map((c) => (
            <tr key={c.id}><td className="px-4 py-3 font-semibold">{c.jobTitle}<p className="text-xs font-normal text-ink-500">{c.location}</p></td>
              <td className="px-4 py-3">{userService.displayName(c.contractorId, 'contractor')}</td><td className="px-4 py-3">{userService.displayName(c.freelancerId, 'freelancer')}</td>
              <td className="px-4 py-3">{formatMoney(c.value)}</td><td className="px-4 py-3">{formatDate(c.date)} · {c.startTime}</td>
              <td className="px-4 py-3"><Badge tone={CONTRACT_STATUS[c.status].tone}>{CONTRACT_STATUS[c.status].label}</Badge></td></tr>))}</tbody></table></div>
      )}
    </>
  );
}
