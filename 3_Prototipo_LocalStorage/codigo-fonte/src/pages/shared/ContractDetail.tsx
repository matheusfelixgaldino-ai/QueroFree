import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Circle, Play, Star, XCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { contractService } from '../../services/client';
import { reviewService } from '../../services/client';
import { userService } from '../../services/client';
import { AppError, errorMessage } from '../../services/errors';
import { CONTRACT_STATUS, CRITERIA, PAYMENT_METHOD, VALUE_UNIT } from '../../data/constants';
import { formatDate, formatDateTime } from '../../utils/date';
import { formatMoney } from '../../utils/format';
import { FeePanel } from '../../components/FeePanel';
import { Avatar, Badge, ConfirmDialog, EmptyState, InfoRow, Modal, PageHeader, Section, StarInput } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Textarea } from '../../components/ui/Form';
import { ReviewList } from '../../components/ReviewList';
import type { ContractStatus, CriterionKey, Ratings } from '../../types';

const STEPS: ContractStatus[] = ['aguardando_taxas', 'agendado', 'em_andamento', 'concluido'];

export default function ContractDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const c = useLive(() => contractService.get(id), [id]);
  const reviews = useLive(() => reviewService.byContract(id ?? ''), [id]);
  const [dialog, setDialog] = useState<null | 'start' | 'complete' | 'cancel' | 'review'>(null);
  const [reason, setReason] = useState('');
  const [ratings, setRatings] = useState<Ratings>({});
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!user) return null;
  if (!c || !contractService.isParticipant(c, user.id)) {
    return <EmptyState title="Contrato não encontrado" text="Ele não existe ou você não participa dele." action={<Button to="/contratos">Voltar</Button>} />;
  }
  const isContractor = c.contractorId === user.id;
  const otherId = isContractor ? c.freelancerId : c.contractorId;
  const otherRole = isContractor ? 'freelancer' : 'contractor';
  const meConfirmed = isContractor ? c.contractorConfirmedAt : c.freelancerConfirmedAt;
  const otherConfirmed = isContractor ? c.freelancerConfirmedAt : c.contractorConfirmedAt;
  const criteria = reviewService.criteriaFor(!isContractor); // avaliado é o contratante quando eu sou o freelancer
  const canReview = reviewService.canReview(c, user.id);
  const myReview = reviewService.given(c.id, user.id);
  const cancelled = c.status === 'cancelado';
  const stepIndex = STEPS.indexOf(c.status);

  const act = async (fn: () => unknown, ok: string) => {
    setBusy(true);
    try { await fn(); toast.success(ok); setDialog(null); setReason(''); setErrors({}); } catch (e) {
      setErrors(e instanceof AppError && e.fields ? e.fields : {});
      toast.error(errorMessage(e));
    } finally { setBusy(false); }
  };

  const submitReview = () => act(async () => { await reviewService.create(user.id, c.id, ratings, comment); setRatings({}); setComment(''); }, 'Avaliação enviada. Obrigado!');

  return (
    <>
      <PageHeader title={c.jobTitle} back={{ to: '/contratos', label: 'Contratos' }}
        subtitle={<>Contrato nº {c.id.slice(-6).toUpperCase()} · criado em {formatDateTime(c.createdAt)}</>}
        actions={<Badge tone={CONTRACT_STATUS[c.status].tone} className="!px-3 !py-1 !text-sm">{CONTRACT_STATUS[c.status].label}</Badge>} />

      {!cancelled && (
        <ol className="card mb-6 grid grid-cols-4 gap-2 p-4 text-center text-xs font-semibold sm:text-sm" aria-label="Andamento do serviço">
          {STEPS.map((s, i) => {
            const done = i <= stepIndex;
            return <li key={s} className={`flex flex-col items-center gap-1 ${done ? 'text-brand-700' : 'text-ink-300'}`}>{done ? <CheckCircle2 className="h-6 w-6" /> : <Circle className="h-6 w-6" />}{CONTRACT_STATUS[s].label}</li>;
          })}
        </ol>
      )}
      {cancelled && <p className="mb-6 rounded-xl bg-danger-50 px-4 py-3 text-sm text-danger-700"><strong>Contrato cancelado</strong> por {userService.displayName(c.cancelledBy)} em {formatDateTime(c.cancelledAt)}. Motivo: {c.cancelReason}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Section title="Termos acordados">
            <dl className="card divide-y divide-ink-100 px-5">
              <InfoRow label="Contratante"><Link className="hover:underline" to={`/perfil/${c.contractorId}`}>{userService.displayName(c.contractorId, 'contractor')}</Link></InfoRow>
              <InfoRow label="Freelancer"><Link className="hover:underline" to={`/perfil/${c.freelancerId}`}>{userService.displayName(c.freelancerId, 'freelancer')}</Link></InfoRow>
              <InfoRow label="Vaga relacionada"><Link className="text-brand-700 hover:underline" to={`/vagas/${c.jobId}`}>{c.jobTitle}</Link> · {c.category}</InfoRow>
              <InfoRow label="Valor acordado"><span className="font-display text-lg font-bold">{formatMoney(c.value)}</span> {VALUE_UNIT[c.valueUnit]}</InfoRow>
              <InfoRow label="Data do serviço">{formatDate(c.date)}</InfoRow>
              <InfoRow label="Horário">{c.startTime} às {c.endTime}</InfoRow>
              <InfoRow label="Local">{c.location}</InfoRow>
              <InfoRow label="Forma de pagamento">{PAYMENT_METHOD[c.paymentMethod]}</InfoRow>
              <InfoRow label="Condições acordadas"><span className="whitespace-pre-line font-normal">{c.conditions || 'Sem condições adicionais.'}</span></InfoRow>
              <InfoRow label="Data de criação">{formatDateTime(c.createdAt)}</InfoRow>
            </dl>
            <p className="mt-2 text-xs text-ink-400">Os termos são um registro imutável do acordo e não podem ser alterados por apenas uma das partes.</p>
          </Section>

          <Section title="Taxas de serviço">
            <FeePanel contract={c} viewerId={user.id} />
            <p className="mt-2 text-xs text-ink-400">O pagamento do serviço é feito diretamente entre as partes, fora da plataforma. A QueroFree cobra apenas as taxas acima. Reembolso: cancelamento antes do início do serviço devolve 100% das taxas; após o início, não há reembolso, salvo cancelamento por moderação.</p>
          </Section>

          <Section title="Histórico">
            <ol className="card space-y-3 p-5">
              {c.history.map((h, i) => (
                <li key={i} className="flex gap-3 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                  <span><strong>{CONTRACT_STATUS[h.status].label}</strong> · {formatDateTime(h.at)}{h.by ? ` · ${userService.displayName(h.by)}` : ''}{h.note ? <span className="block text-ink-500">{h.note}</span> : null}</span></li>
              ))}
            </ol>
          </Section>

          {c.status === 'concluido' && (
            <Section title="Avaliações deste serviço">
              <div className="card p-5"><ReviewList reviews={reviews} /></div>
            </Section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card flex items-center gap-3 p-4">
            <Avatar name={userService.displayName(otherId, otherRole)} photo={userService.photo(otherId, otherRole)} size={44} />
            <div className="min-w-0"><p className="text-xs text-ink-500">{isContractor ? 'Freelancer' : 'Contratante'}</p><Link to={`/perfil/${otherId}`} className="truncate font-semibold hover:underline">{userService.displayName(otherId, otherRole)}</Link></div>
          </div>

          {(c.status === 'aguardando_taxas' || c.status === 'agendado' || c.status === 'em_andamento') && (
            <div className="card space-y-3 p-4">
              <h2 className="text-base font-semibold">Ações</h2>
              {c.status === 'agendado' && <Button block icon={<Play className="h-4 w-4" />} onClick={() => setDialog('start')}>Marcar como em andamento</Button>}
              {c.status === 'em_andamento' && (
                <>
                  <ul className="space-y-1.5 text-sm">
                    <li className="flex items-center gap-2">{c.contractorConfirmedAt ? <CheckCircle2 className="h-4 w-4 text-ok-500" /> : <Circle className="h-4 w-4 text-ink-300" />}Contratante {c.contractorConfirmedAt ? 'confirmou' : 'ainda não confirmou'}</li>
                    <li className="flex items-center gap-2">{c.freelancerConfirmedAt ? <CheckCircle2 className="h-4 w-4 text-ok-500" /> : <Circle className="h-4 w-4 text-ink-300" />}Freelancer {c.freelancerConfirmedAt ? 'confirmou' : 'ainda não confirmou'}</li>
                  </ul>
                  {meConfirmed
                    ? <p className="rounded-lg bg-ok-50 px-3 py-2 text-xs font-medium text-ok-700">Você confirmou. {otherConfirmed ? '' : 'Aguardando a outra parte.'}</p>
                    : <Button block variant="accent" icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => setDialog('complete')}>Confirmar conclusão</Button>}
                </>
              )}
              <Button block variant="dangerSoft" icon={<XCircle className="h-4 w-4" />} onClick={() => setDialog('cancel')}>Cancelar contrato</Button>
            </div>
          )}

          {c.status === 'concluido' && (
            <div className="card space-y-2 p-4">
              <h2 className="text-base font-semibold">Avaliação</h2>
              {canReview && <Button block variant="accent" icon={<Star className="h-4 w-4" />} onClick={() => setDialog('review')}>Avaliar {userService.displayName(otherId, otherRole).split(' ')[0]}</Button>}
              {myReview && <p className="text-sm text-ok-700">Você já avaliou este contrato ({myReview.score.toFixed(1).replace('.', ',')} ★).</p>}
              {!canReview && !myReview && <p className="text-sm text-ink-500">Avaliação indisponível.</p>}
            </div>
          )}
        </aside>
      </div>

      <ConfirmDialog open={dialog === 'start'} title="Iniciar o serviço?" message="O contrato passará para “Em andamento” e a outra parte será avisada." confirmLabel="Marcar em andamento" loading={busy}
        onCancel={() => setDialog(null)} onConfirm={() => act(() => contractService.start(user.id, c.id), 'Serviço em andamento.')} />
      <ConfirmDialog open={dialog === 'complete'} title="Confirmar conclusão?" message="O serviço só é considerado concluído quando as duas partes confirmarem. Depois disso, a avaliação é liberada." confirmLabel="Confirmar conclusão" loading={busy}
        onCancel={() => setDialog(null)} onConfirm={() => act(() => contractService.confirmCompletion(user.id, c.id), 'Conclusão confirmada.')} />
      <Modal open={dialog === 'cancel'} onClose={() => setDialog(null)} title="Cancelar contrato"
        footer={<><Button variant="secondary" onClick={() => setDialog(null)}>Voltar</Button><Button variant="danger" loading={busy} onClick={() => act(() => contractService.cancel(user.id, c.id, reason), 'Contrato cancelado.')}>Cancelar contrato</Button></>}>
        <div className="space-y-3"><p className="text-sm text-ink-500">O cancelamento fica registrado e a outra parte é notificada. Se a data do serviço ainda não passou, a vaga volta a ficar aberta.</p>
          <Textarea label="Motivo" required value={reason} onChange={(e) => setReason(e.target.value)} error={errors.reason} /></div>
      </Modal>
      <Modal open={dialog === 'review'} onClose={() => setDialog(null)} title={`Avaliar ${userService.displayName(otherId, otherRole)}`}
        footer={<><Button variant="secondary" onClick={() => setDialog(null)}>Cancelar</Button><Button loading={busy} onClick={submitReview}>Enviar avaliação</Button></>}>
        <div className="divide-y divide-ink-100">
          {criteria.map((k: CriterionKey) => <StarInput key={k} label={CRITERIA[k]} value={ratings[k] ?? 0} onChange={(n) => setRatings((r) => ({ ...r, [k]: n }))} />)}
        </div>
        <div className="mt-3"><Textarea label="Comentário" required value={comment} onChange={(e) => setComment(e.target.value)} error={errors.comment} maxLength={500} /></div>
      </Modal>
    </>
  );
}
