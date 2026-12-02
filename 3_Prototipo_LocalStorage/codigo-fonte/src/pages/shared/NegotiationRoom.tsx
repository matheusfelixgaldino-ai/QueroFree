import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, FileSignature, Send, Undo2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { negotiationService } from '../../services/client';
import { jobService } from '../../services/client';
import { userService } from '../../services/client';
import { AppError, errorMessage } from '../../services/errors';
import { NEGOTIATION_STATUS, PROPOSAL_STATUS, VALUE_UNIT } from '../../data/constants';
import { formatDateTime, formatTimeShort } from '../../utils/date';
import { formatMoney } from '../../utils/format';
import { feeService } from '../../services/client';
import { Avatar, Badge, ConfirmDialog, EmptyState, Modal } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Form';
import type { Proposal } from '../../types';

export default function NegotiationRoom() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const neg = useLive(() => negotiationService.get(id), [id]);
  const items = useLive(() => negotiationService.timeline(id ?? ''), [id]);
  const contract = useLive(() => negotiationService.contractOf(id ?? ''), [id]);
  const job = useLive(() => (neg ? jobService.get(neg.jobId) : undefined), [neg?.jobId]);
  const [text, setText] = useState('');
  const [counterOpen, setCounterOpen] = useState(false);
  const [cValue, setCValue] = useState('');
  const [cConditions, setCConditions] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [cErrors, setCErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<null | { kind: 'accept' | 'refuse' | 'close'; proposal?: Proposal }>(null);
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [items.length]);

  if (!user) return null;
  if (!neg || !negotiationService.isParticipant(neg, user.id)) {
    return <EmptyState title="Negociação não encontrada" text="Ela não existe ou você não participa dela." action={<Button to="/negociacoes">Voltar</Button>} />;
  }
  const isContractor = neg.contractorId === user.id;
  const otherId = isContractor ? neg.freelancerId : neg.contractorId;
  const otherRole = isContractor ? 'freelancer' : 'contractor';
  const otherName = userService.displayName(otherId, otherRole);
  const active = neg.status === 'aguardando_resposta' || neg.status === 'em_negociacao';
  const feeLine = (value: number) => {
    const q = feeService.quoteFor(neg.contractorId, neg.freelancerId, value);
    return user.id === neg.contractorId
      ? `Taxa do contratante: ${q.contractor.exemption ? 'isenta' : `${formatMoney(q.contractor.amount)} (5%)`} · você desembolsa ${formatMoney(q.contractorTotal)} (pago ao freelancer: ${formatMoney(value)}).`
      : `Taxa do freelancer: ${q.freelancer.exemption ? 'isenta (primeiros contratos)' : `${formatMoney(q.freelancer.amount)} (5%)`} · líquido ${formatMoney(q.freelancerNet)}.`;
  };
  const pending = negotiationService.pendingProposal(neg.id);
  const myTurn = !!pending && pending.authorId !== user.id && active;

  const run = async (fn: () => unknown, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };

  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    run(async () => { await negotiationService.sendMessage(user.id, neg.id, text); setText(''); });
  };

  const openCounter = () => {
    setCValue(pending ? String(pending.value).replace('.', ',') : '');
    setCConditions(pending?.conditions ?? ''); setCMessage(''); setCErrors({}); setCounterOpen(true);
  };
  const sendCounter = async () => {
    setBusy(true);
    try {
      await negotiationService.counter(user.id, neg.id, { value: Number(cValue.replace(',', '.')), conditions: cConditions, message: cMessage });
      toast.success('Contraproposta enviada.');
      setCounterOpen(false);
    } catch (e) {
      setCErrors(e instanceof AppError && e.fields ? e.fields : {});
      toast.error(errorMessage(e));
    } finally { setBusy(false); }
  };

  const doConfirm = async () => {
    if (!confirm) return;
    const c = confirm;
    setConfirm(null);
    if (c.kind === 'accept' && c.proposal) {
      setBusy(true);
      try {
        const k = await negotiationService.accept(user.id, neg.id, c.proposal.id);
        toast.success('Acordo fechado! Contrato gerado.');
        nav(`/contratos/${k.id}`);
      } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
    } else if (c.kind === 'refuse' && c.proposal) run(() => negotiationService.refuse(user.id, neg.id, c.proposal!.id), 'Proposta recusada.');
    else if (c.kind === 'close') run(() => negotiationService.close(user.id, neg.id), 'Negociação encerrada.');
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col">
      <Link to="/negociacoes" className="mb-2 text-sm font-medium text-brand-600 hover:underline">← Negociações</Link>
      <div className="card mb-4 flex flex-wrap items-center gap-4 p-4">
        <Avatar name={otherName} photo={userService.photo(otherId, otherRole)} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{job?.title ?? 'Vaga removida'}</p>
          <p className="text-sm text-ink-500">com <Link to={`/perfil/${otherId}`} className="font-medium text-ink-700 hover:underline">{otherName}</Link>{job && <> · oferta inicial {formatMoney(job.value)} {VALUE_UNIT[job.valueUnit]}</>}</p>
        </div>
        <Badge tone={NEGOTIATION_STATUS[neg.status].tone}>{NEGOTIATION_STATUS[neg.status].label}</Badge>
      </div>

      {contract && (
        <Link to={`/contratos/${contract.id}`} className="mb-4 flex items-center gap-3 rounded-xl bg-ok-50 px-4 py-3 text-sm font-semibold text-ok-700 hover:bg-ok-50/70">
          <FileSignature className="h-5 w-5" /> Contrato gerado — ver detalhes
        </Link>
      )}
      {!active && !contract && neg.closedReason && <p className="mb-4 rounded-xl bg-ink-100 px-4 py-3 text-sm text-ink-700">Negociação finalizada: {neg.closedReason}.</p>}

      <div className="card mb-4 space-y-3 bg-paper-50 p-4 sm:p-5" aria-live="polite">
        {items.map((it) => {
          if (it.kind === 'message') {
            const m = it.message;
            if (m.kind === 'system') return <p key={m.id} className="mx-auto max-w-md rounded-full bg-ink-100 px-3 py-1 text-center text-xs text-ink-500">{m.text}</p>;
            const mine = m.authorId === user.id;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${mine ? 'rounded-br-sm bg-brand-600 text-white' : 'rounded-bl-sm border border-ink-100 bg-white'}`}>
                  <p className="whitespace-pre-line break-words">{m.text}</p>
                  <p className={`mt-1 text-right text-[10px] ${mine ? 'text-white/70' : 'text-ink-400'}`}>{formatTimeShort(m.createdAt)}</p>
                </div>
              </div>
            );
          }
          const p = it.proposal;
          const mine = p.authorId === user.id;
          const canAnswer = p.status === 'pendente' && !mine && active;
          return (
            <div key={p.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`w-full max-w-[92%] rounded-2xl border-2 p-4 sm:max-w-[85%] ${p.status === 'pendente' ? 'border-signal-400 bg-signal-50' : p.status === 'aceita' ? 'border-ok-500 bg-ok-50' : 'border-ink-200 bg-white'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-500">Proposta · {mine ? 'você' : userService.displayName(p.authorId, p.authorId === neg.contractorId ? 'contractor' : 'freelancer')}</p>
                  <Badge tone={PROPOSAL_STATUS[p.status].tone}>{PROPOSAL_STATUS[p.status].label}</Badge>
                </div>
                <p className="mt-1 font-display text-3xl font-extrabold">{formatMoney(p.value)}</p>
                <p className="text-xs text-ink-500">{feeLine(p.value)}</p>
                {p.conditions && <p className="mt-2 whitespace-pre-line text-sm text-ink-700"><strong>Condições:</strong> {p.conditions}</p>}
                {p.message && <p className="mt-1 whitespace-pre-line text-sm text-ink-700">“{p.message}”</p>}
                <p className="mt-2 text-[11px] text-ink-400">{formatDateTime(p.createdAt)}</p>
                {canAnswer && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-signal-400/40 pt-3">
                    <Button size="sm" icon={<Check className="h-3.5 w-3.5" />} onClick={() => setConfirm({ kind: 'accept', proposal: p })}>Aceitar</Button>
                    <Button size="sm" variant="secondary" icon={<Undo2 className="h-3.5 w-3.5" />} onClick={openCounter}>Contraproposta</Button>
                    <Button size="sm" variant="dangerSoft" icon={<X className="h-3.5 w-3.5" />} onClick={() => setConfirm({ kind: 'refuse', proposal: p })}>Recusar</Button>
                  </div>
                )}
                {p.status === 'pendente' && mine && active && <p className="mt-2 text-xs font-medium text-warn-700">Aguardando resposta de {otherName}.</p>}
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {active ? (
        <>
          {myTurn && <p className="mb-2 rounded-xl bg-signal-50 px-4 py-2 text-sm font-medium text-signal-700">Sua vez: responda à proposta acima.</p>}
          <form onSubmit={send} className="flex items-end gap-2">
            <Textarea label="Mensagem" rows={2} wrapperClassName="flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Escreva uma mensagem…"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(e as unknown as FormEvent); } }} />
            <Button type="submit" size="lg" disabled={!text.trim()} loading={busy} icon={<Send className="h-4 w-4" />} className="mb-0.5">Enviar</Button>
          </form>
          <div className="mt-3 flex justify-end"><Button variant="ghost" size="sm" onClick={() => setConfirm({ kind: 'close' })}>Encerrar negociação</Button></div>
        </>
      ) : <p className="text-center text-sm text-ink-500">Esta negociação não aceita novas mensagens. O histórico permanece registrado.</p>}

      <Modal open={counterOpen} onClose={() => setCounterOpen(false)} title="Enviar contraproposta"
        footer={<><Button variant="secondary" onClick={() => setCounterOpen(false)}>Cancelar</Button><Button loading={busy} onClick={sendCounter}>Enviar contraproposta</Button></>}>
        <div className="space-y-4">
          <p className="text-sm text-ink-500">A proposta anterior permanece no histórico.</p>
          <Input label="Valor (R$)" required inputMode="decimal" value={cValue} onChange={(e) => setCValue(e.target.value)} error={cErrors.value} />
          <Textarea label="Condições" rows={3} value={cConditions} onChange={(e) => setCConditions(e.target.value)} error={cErrors.conditions} />
          <Textarea label="Mensagem" rows={2} value={cMessage} onChange={(e) => setCMessage(e.target.value)} />
        </div>
      </Modal>

      <ConfirmDialog open={!!confirm} onCancel={() => setConfirm(null)} onConfirm={doConfirm}
        tone={confirm?.kind === 'accept' ? 'primary' : 'danger'}
        title={confirm?.kind === 'accept' ? 'Aceitar esta proposta?' : confirm?.kind === 'refuse' ? 'Recusar esta proposta?' : 'Encerrar negociação?'}
        confirmLabel={confirm?.kind === 'accept' ? 'Aceitar e gerar contrato' : confirm?.kind === 'refuse' ? 'Recusar' : 'Encerrar'}
        message={confirm?.kind === 'accept'
          ? `Ao aceitar ${confirm.proposal ? formatMoney(confirm.proposal.value) : ''}, as duas partes ficam de acordo. ${confirm.proposal ? feeLine(confirm.proposal.value) : ''} As taxas são pagas na confirmação do contrato (cartão ou Pix); o serviço só começa depois disso. A vaga é marcada como preenchida e as demais negociações dela são encerradas. Os termos não poderão ser alterados unilateralmente.`
          : confirm?.kind === 'refuse' ? 'A negociação será finalizada como recusada.' : 'A negociação será encerrada e não aceitará novas mensagens ou propostas.'} />
    </div>
  );
}
