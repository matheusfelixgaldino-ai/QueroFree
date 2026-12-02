import { Banknote, BookOpen, Calendar, ExternalLink, FileText, Lock, MapPin, Phone, Wrench } from 'lucide-react';
import type { FreelancerProfile } from '../types';
import { AVAILABILITY, VALUE_UNIT } from '../data/constants';
import { formatBytes, formatMoney, formatPhone } from '../utils/format';
import { Badge, InfoRow } from './ui/Misc';

export function ResumeView({ profile, canSeePrivate }: { profile: FreelancerProfile; canSeePrivate: boolean }) {
  const hasContent = profile.description || profile.skills.length;
  if (!hasContent) return <p className="text-sm text-ink-500">Este profissional ainda não preencheu o currículo.</p>;
  return (
    <div className="space-y-6">
      {profile.headline && <p className="font-display text-lg font-semibold">{profile.headline}</p>}
      {profile.description && <p className="max-w-prose text-sm leading-relaxed text-ink-700">{profile.description}</p>}
      <dl className="divide-y divide-ink-100 rounded-xl border border-ink-100 px-4">
        <InfoRow label="Localização"><span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-ink-400" />{profile.city ? `${profile.city}/${profile.state}` : '—'}</span></InfoRow>
        <InfoRow label="Disponibilidade">
          <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4 text-ink-400" />
            {profile.availability.length ? profile.availability.map((a) => AVAILABILITY[a]).join(', ') : 'Não informada'}</span>
          {profile.availabilityNote && <span className="block text-ink-500">{profile.availabilityNote}</span>}
        </InfoRow>
        <InfoRow label="Valor de referência"><span className="inline-flex items-center gap-1.5"><Banknote className="h-4 w-4 text-ink-400" />{profile.rate ? `${formatMoney(profile.rate)} ${VALUE_UNIT[profile.rateType === 'daily' ? 'diaria' : 'servico']}` : 'A combinar'}</span></InfoRow>
        <InfoRow label="Categorias"><span className="flex flex-wrap gap-1.5">{profile.categories.map((c) => <Badge key={c} tone="brand">{c}</Badge>)}</span></InfoRow>
        <InfoRow label="Contato">
          {canSeePrivate ? <span className="inline-flex items-center gap-1.5"><Phone className="h-4 w-4 text-ink-400" />{profile.phone ? formatPhone(profile.phone) : '—'}</span>
            : <span className="inline-flex items-center gap-1.5 text-ink-500"><Lock className="h-4 w-4" />Visível após o contratante aceitar a candidatura</span>}
        </InfoRow>
      </dl>

      {profile.skills.length > 0 && (
        <section><h3 className="mb-2 flex items-center gap-2 text-base font-semibold"><Wrench className="h-4 w-4 text-brand-600" />Habilidades</h3>
          <div className="flex flex-wrap gap-2">{profile.skills.map((s) => <span key={s} className="rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold text-ink-700">{s}</span>)}</div></section>
      )}
      {profile.experiences.length > 0 && (
        <section><h3 className="mb-3 text-base font-semibold">Experiência profissional</h3>
          <ul className="space-y-4 border-l-2 border-brand-100 pl-4">
            {profile.experiences.map((e) => (
              <li key={e.id}><p className="font-semibold">{e.role} <span className="font-normal text-ink-500">· {e.company}</span></p><p className="text-xs text-ink-400">{e.period}</p>{e.description && <p className="mt-1 text-sm text-ink-700">{e.description}</p>}</li>
            ))}
          </ul></section>
      )}
      {profile.education.length > 0 && (
        <section><h3 className="mb-3 flex items-center gap-2 text-base font-semibold"><BookOpen className="h-4 w-4 text-brand-600" />Formação</h3>
          <ul className="space-y-2">{profile.education.map((e) => <li key={e.id} className="text-sm"><span className="font-semibold">{e.course}</span> <span className="text-ink-500">· {e.institution}{e.year ? ` · ${e.year}` : ''}</span></li>)}</ul></section>
      )}
      {profile.portfolio.length > 0 && (
        <section><h3 className="mb-3 text-base font-semibold">Portfólio</h3>
          <ul className="grid gap-3 sm:grid-cols-2">
            {profile.portfolio.map((p) => (
              <li key={p.id} className="rounded-xl border border-ink-100 p-3"><p className="font-semibold">{p.title}</p>{p.description && <p className="text-xs text-ink-500">{p.description}</p>}
                {p.url && <a href={p.url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">Abrir link <ExternalLink className="h-3 w-3" /></a>}</li>
            ))}
          </ul></section>
      )}
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold"><FileText className="h-4 w-4 text-brand-600" />Documentos e certificados</h3>
        {!canSeePrivate ? <p className="flex items-center gap-1.5 text-sm text-ink-500"><Lock className="h-4 w-4" />Acesso restrito ao próprio profissional e a contratantes com candidatura aceita.</p>
          : profile.documents.length === 0 ? <p className="text-sm text-ink-500">Nenhum documento enviado.</p>
          : <ul className="space-y-2">{profile.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-ink-100 px-3 py-2 text-sm">
                <span className="min-w-0 truncate font-medium">{d.name} <span className="font-normal text-ink-400">({formatBytes(d.size)})</span></span>
                <a href={d.dataUrl} download={d.name} className="shrink-0 font-semibold text-brand-600 hover:underline">Baixar</a>
              </li>))}</ul>}
      </section>
    </div>
  );
}
