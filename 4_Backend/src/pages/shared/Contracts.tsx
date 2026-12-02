import { useState } from 'react';
import { FileSignature } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLive } from '../../hooks/useLive';
import { contractService } from '../../services/client';
import { EmptyState, PageHeader, Tabs } from '../../components/ui/Misc';
import { ACTIVE_CONTRACT_STATUSES } from '../../data/constants';
import { Button } from '../../components/ui/Button';
import { ContractRow } from '../../components/Rows';
import type { Contract } from '../../types';

type Tab = 'ativos' | 'concluidos' | 'cancelados';

export default function Contracts() {
  const { user, activeRole } = useAuth();
  const [tab, setTab] = useState<Tab>('ativos');
  const all = useLive(() => (user ? contractService.listForUser(user.id) : []), [user?.id]);
  if (!user) return null;
  const mine = all.filter((c) => (activeRole === 'contractor' ? c.contractorId === user.id : c.freelancerId === user.id));
  const groups: Record<Tab, Contract[]> = {
    ativos: mine.filter((c) => ACTIVE_CONTRACT_STATUSES.includes(c.status)),
    concluidos: mine.filter((c) => c.status === 'concluido'),
    cancelados: mine.filter((c) => c.status === 'cancelado'),
  };
  const shown = groups[tab];
  return (
    <>
      <PageHeader title="Contratos e serviços" subtitle="Acompanhe o andamento, confirme a conclusão e avalie." />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { value: 'ativos', label: 'Ativos', count: groups.ativos.length },
        { value: 'concluidos', label: 'Concluídos', count: groups.concluidos.length },
        { value: 'cancelados', label: 'Cancelados', count: groups.cancelados.length },
      ]} />
      {shown.length === 0 ? (
        <EmptyState icon={<FileSignature className="h-6 w-6" />} title="Nenhum contrato aqui" text="Contratos são criados automaticamente quando as duas partes aceitam uma proposta."
          action={<Button to="/negociacoes">Ver negociações</Button>} />
      ) : (
        <div className="space-y-3">{shown.map((c) => <ContractRow key={c.id} contract={c} viewerId={user.id} />)}</div>
      )}
    </>
  );
}
