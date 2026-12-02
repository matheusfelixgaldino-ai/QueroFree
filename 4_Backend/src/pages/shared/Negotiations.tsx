import { useState } from 'react';
import { MessagesSquare } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLive } from '../../hooks/useLive';
import { negotiationService } from '../../services/client';
import { EmptyState, PageHeader, Tabs } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { NegotiationRow } from '../../components/Rows';

type Tab = 'ativas' | 'finalizadas';

export default function Negotiations() {
  const { user, activeRole } = useAuth();
  const [tab, setTab] = useState<Tab>('ativas');
  const all = useLive(() => (user ? negotiationService.listForUser(user.id) : []), [user?.id]);
  if (!user) return null;
  const mine = all.filter((n) => (activeRole === 'contractor' ? n.contractorId === user.id : n.freelancerId === user.id));
  const active = mine.filter((n) => n.status === 'aguardando_resposta' || n.status === 'em_negociacao');
  const done = mine.filter((n) => !active.includes(n));
  const shown = tab === 'ativas' ? active : done;
  return (
    <>
      <PageHeader title="Negociações" subtitle="Propostas, contrapropostas e mensagens de cada vaga." />
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[{ value: 'ativas', label: 'Em andamento', count: active.length }, { value: 'finalizadas', label: 'Finalizadas', count: done.length }]} />
      {shown.length === 0 ? (
        <EmptyState icon={<MessagesSquare className="h-6 w-6" />} title={tab === 'ativas' ? 'Nenhuma negociação em andamento' : 'Nenhuma negociação finalizada'}
          text={activeRole === 'contractor' ? 'Aceite uma candidatura e envie uma proposta para iniciar.' : 'Quando um contratante aceitar sua candidatura e enviar uma proposta, ela aparecerá aqui.'}
          action={activeRole === 'contractor' ? <Button to="/minhas-vagas">Ver minhas vagas</Button> : <Button to="/candidaturas">Ver candidaturas</Button>} />
      ) : (
        <div className="space-y-3">{shown.map((n) => <NegotiationRow key={n.id} neg={n} viewerId={user.id} />)}</div>
      )}
    </>
  );
}
