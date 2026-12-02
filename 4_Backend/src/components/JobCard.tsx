import { Link } from 'react-router-dom';
import { Banknote, Clock, MapPin, Users } from 'lucide-react';
import type { Job } from '../types';
import { dayParts } from '../utils/date';
import { formatMoney } from '../utils/format';
import { JOB_STATUS, PAYMENT_METHOD, VALUE_UNIT } from '../data/constants';
import { userService } from '../services/client';
import { reviewService } from '../services/client';
import { Badge, ReputationBadge } from './ui/Misc';

/** Vaga em formato de "ticket de diária": canhoto com a data à esquerda, detalhes à direita. */
export function DateStub({ date, tone = 'brand' }: { date: string; tone?: 'brand' | 'muted' }) {
  const { weekday, day, month } = dayParts(date);
  return (
    <div className={`relative flex w-[4.75rem] shrink-0 flex-col items-center justify-center border-r-2 border-dashed py-4 text-center sm:w-24 ${tone === 'brand' ? 'border-white/40 bg-brand-600 text-white' : 'border-ink-300/50 bg-ink-100 text-ink-500'}`}>
      <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-paper" aria-hidden />
      <span className="absolute -bottom-2 -right-2 h-4 w-4 rounded-full bg-paper" aria-hidden />
      <span className="text-xs font-medium capitalize opacity-80">{weekday}</span>
      <span className="font-display text-4xl font-extrabold leading-none">{day}</span>
      <span className="mt-0.5 text-sm font-semibold uppercase tracking-wide">{month}</span>
    </div>
  );
}

export function JobCard({ job, showStatus = false, footer }: { job: Job; showStatus?: boolean; footer?: React.ReactNode }) {
  const owner = userService.displayName(job.contractorId, 'contractor');
  const rep = reviewService.reputation(job.contractorId);
  const open = job.status === 'aberta' || job.status === 'em_negociacao';
  return (
    <article className="card relative overflow-hidden transition hover:-translate-y-0.5 hover:shadow-pop">
      <div className="flex">
      <DateStub date={job.date} tone={open ? 'brand' : 'muted'} />
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Badge tone="brand">{job.category}</Badge>
            {showStatus && <Badge tone={JOB_STATUS[job.status].tone}>{JOB_STATUS[job.status].label}</Badge>}
          </div>
          <h3 className="text-lg font-semibold leading-snug">
            <Link to={`/vagas/${job.id}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-brand-500">{job.title}</Link>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-500">
            <span className="font-medium text-ink-700">{owner}</span>
            <ReputationBadge average={rep.average} count={rep.count} />
          </p>
          <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
            <li className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.city}/{job.state}</li>
            <li className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{job.startTime} às {job.endTime}</li>
            <li className="flex items-center gap-1"><Banknote className="h-3.5 w-3.5" />{PAYMENT_METHOD[job.paymentMethod]}</li>
            {job.positions > 1 && <li className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{job.positions} profissionais</li>}
          </ul>
        </div>
        <div className="flex items-baseline gap-2 sm:flex-col sm:items-end sm:gap-0 sm:text-right">
          <p className="font-display text-2xl font-extrabold text-ink">{formatMoney(job.value)}</p>
          <p className="text-xs text-ink-500">{VALUE_UNIT[job.valueUnit]}</p>
        </div>
      </div>
      </div>
      {footer && <div className="relative z-10 border-t border-ink-100">{footer}</div>}
    </article>
  );
}
