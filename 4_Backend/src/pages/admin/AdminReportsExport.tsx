import { useState } from 'react';
import { Download } from 'lucide-react';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { adminService } from '../../services/client';
import { downloadCsv, toCsv } from '../../utils/csv';
import { today } from '../../utils/date';
import { EmptyState, PageHeader } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Form';

type Kind = 'users' | 'jobs' | 'contracts' | 'reports' | 'revenue';

export default function AdminReportsExport() {
  const toast = useToast();
  const [kind, setKind] = useState<Kind>('users');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const table = useLive(() => adminService.buildReport(kind, from || undefined, to || undefined), [kind, from, to]);
  const exportCsv = () => { downloadCsv(`querofree-${kind}-${today()}.csv`, toCsv(table.columns, table.rows)); toast.success('Arquivo CSV gerado.'); };
  return (
    <>
      <PageHeader title="Relatórios" subtitle="Filtre por período e exporte em CSV." actions={<Button icon={<Download className="h-4 w-4" />} disabled={!table.rows.length} onClick={exportCsv}>Exportar CSV</Button>} />
      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Select label="Relatório" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
          <option value="users">Usuários cadastrados por período</option><option value="jobs">Vagas por status e categoria</option><option value="contracts">Contratações por período</option><option value="reports">Denúncias por status</option><option value="revenue">Receita da plataforma por contrato</option>
        </Select>
        <Input label="De" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <Input label="Até" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <h2 className="mb-2 text-lg font-semibold">{table.title} <span className="text-sm font-normal text-ink-500">({table.rows.length} registros)</span></h2>
      {table.rows.length === 0 ? <EmptyState title="Sem dados no período" text="Ajuste os filtros de data." /> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-ink-100 bg-paper text-xs uppercase tracking-wide text-ink-500"><tr>{table.columns.map((c) => <th key={c} className="px-4 py-3">{c}</th>)}</tr></thead>
          <tbody className="divide-y divide-ink-100">{table.rows.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className="px-4 py-2.5">{v}</td>)}</tr>)}</tbody></table></div>
      )}
    </>
  );
}
