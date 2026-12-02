import { Link } from 'react-router-dom';
import type { Review } from '../types';
import { CRITERIA } from '../data/constants';
import { formatDate } from '../utils/date';
import { userService } from '../services/client';
import { contractService } from '../services/client';
import { Avatar, Stars } from './ui/Misc';
import { ReportButton } from './ReportModal';
import type { CriterionKey } from '../types';

export function ReviewList({ reviews, allowReport = true }: { reviews: Review[]; allowReport?: boolean }) {
  if (!reviews.length) return <p className="text-sm text-ink-500">Nenhuma avaliação recebida até agora.</p>;
  return (
    <ul className="space-y-4">
      {reviews.map((r) => {
        const c = contractService.get(r.contractId);
        const role = c && r.reviewerId === c.contractorId ? 'contractor' : 'freelancer';
        const name = userService.displayName(r.reviewerId, role);
        return (
          <li key={r.id} className={`rounded-xl border border-ink-100 p-4 ${r.status === 'removed' ? 'opacity-50' : ''}`}>
            <div className="flex items-start gap-3">
              <Avatar name={name} photo={userService.photo(r.reviewerId, role)} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link to={`/perfil/${r.reviewerId}`} className="font-semibold hover:underline">{name}</Link>
                  <span className="text-xs text-ink-400">{formatDate(r.createdAt)}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-2"><Stars value={r.score} size={14} /><span className="text-sm font-semibold">{r.score.toFixed(1).replace('.', ',')}</span>{r.status === 'removed' && <span className="text-xs text-danger-700">(removida pela moderação)</span>}</div>
                <p className="mt-2 text-sm text-ink-700">{r.comment}</p>
                <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
                  {(Object.keys(r.ratings) as CriterionKey[]).map((k) => <div key={k} className="flex gap-1"><dt>{CRITERIA[k]}:</dt><dd className="font-semibold text-ink-700">{r.ratings[k]}</dd></div>)}
                </dl>
                {allowReport && r.status === 'visible' && <ReportButton targetType="review" targetId={r.id} label="Denunciar avaliação" className="mt-2" />}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
