import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Contract, Negotiation } from '../types';
import { CONTRACT_STATUS, NEGOTIATION_STATUS } from '../data/constants';
import { formatDate, timeAgo } from '../utils/date';
import { formatMoney } from '../utils/format';
import { jobService } from '../services/client';
import { negotiationService } from '../services/client';
import { userService } from '../services/client';
import { Avatar, Badge } from './ui/Misc';

export function NegotiationRow({ neg, viewerId }: { neg: Negotiation; viewerId: string }) {
  const isContractor = neg.contractorId === viewerId;
  const otherId = isContractor ? neg.freelancerId : neg.contractorId;
  const otherRole = isContractor ? 'freelancer' : 'contractor';
  const name = userService.displayName(otherId, otherRole);
  const job = jobService.get(neg.jobId);
  const pending = negotiationService.pendingProposal(neg.id);
  const last = negotiationService.proposals(neg.id).slice(-1)[0];
  const myTurn = pending && pending.authorId !== viewerId && (neg.status === 'aguardando_resposta' || neg.status === 'em_negociacao');
  return (
    <Link to={`/negociacoes/${neg.id}`} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-pop">
      <Avatar name={name} photo={userService.photo(otherId, otherRole)} size={44} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{job?.title ?? 'Vaga removida'}</p>
        <p className="truncate text-sm text-ink-500">{name} · atualizada {timeAgo(neg.updatedAt)}</p>
      </div>
      <div className="hidden text-right sm:block">
        {last && <p className="font-display text-lg font-bold">{formatMoney(last.value)}</p>}
        {myTurn && <p className="text-xs font-semibold text-warn-700">Sua vez de responder</p>}
      </div>
      <Badge tone={NEGOTIATION_STATUS[neg.status].tone}>{NEGOTIATION_STATUS[neg.status].label}</Badge>
      <ChevronRight className="hidden h-5 w-5 text-ink-300 sm:block" />
    </Link>
  );
}

export function ContractRow({ contract, viewerId }: { contract: Contract; viewerId: string }) {
  const isContractor = contract.contractorId === viewerId;
  const otherId = isContractor ? contract.freelancerId : contract.contractorId;
  const otherRole = isContractor ? 'freelancer' : 'contractor';
  const name = userService.displayName(otherId, otherRole);
  return (
    <Link to={`/contratos/${contract.id}`} className="card flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-pop">
      <Avatar name={name} photo={userService.photo(otherId, otherRole)} size={44} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{contract.jobTitle}</p>
        <p className="truncate text-sm text-ink-500">{isContractor ? 'Freelancer' : 'Contratante'}: {name} · {formatDate(contract.date)}</p>
      </div>
      <p className="hidden font-display text-lg font-bold sm:block">{formatMoney(contract.value)}</p>
      <Badge tone={CONTRACT_STATUS[contract.status].tone}>{CONTRACT_STATUS[contract.status].label}</Badge>
      <ChevronRight className="hidden h-5 w-5 text-ink-300 sm:block" />
    </Link>
  );
}
