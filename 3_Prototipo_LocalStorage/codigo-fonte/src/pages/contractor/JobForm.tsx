import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { jobService } from '../../services/client';
import type { JobInput } from '../../services/jobService';
import { planService } from '../../services/client';
import { userService } from '../../services/client';
import { AppError, errorMessage } from '../../services/errors';
import { CATEGORIES, PAYMENT_METHOD, STATES, VALUE_UNIT } from '../../data/constants';
import { linesToList } from '../../utils/format';
import { addDays } from '../../utils/date';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Form';
import { EmptyState, PageHeader } from '../../components/ui/Misc';
import type { PaymentMethod, ValueUnit } from '../../types';

export default function JobForm() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const existing = id ? jobService.get(id) : undefined;
  const cp = user ? userService.getContractorProfile(user.id) : undefined;

  const [f, setF] = useState(() => ({
    title: existing?.title ?? '',
    description: existing?.description ?? '',
    category: existing?.category ?? '',
    date: existing?.date ?? addDays(7),
    startTime: existing?.startTime ?? '09:00',
    endTime: existing?.endTime ?? '17:00',
    city: existing?.city ?? (cp?.city || ''),
    state: existing?.state || cp?.state || 'SP',
    address: existing?.address ?? '',
    value: existing ? String(existing.value) : '',
    valueUnit: (existing?.valueUnit ?? 'diaria') as ValueUnit,
    paymentMethod: (existing?.paymentMethod ?? 'pix') as PaymentMethod,
    requirements: existing?.requirements.join('\n') ?? '',
    benefits: existing?.benefits.join('\n') ?? '',
    positions: String(existing?.positions ?? 1),
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  if (!user) return null;
  if (id && (!existing || existing.contractorId !== user.id)) {
    return <EmptyState title="Vaga não encontrada" text="Ela não existe ou não pertence à sua conta." action={<Button to="/minhas-vagas">Minhas vagas</Button>} />;
  }
  if (!existing && user && !userService.isVerifiedContractor(user.id)) {
    const st = userService.verificationOf(cp);
    return <EmptyState title={st === 'pending' ? 'Cadastro em análise' : st === 'rejected' ? 'Verificação rejeitada' : 'Verifique sua identidade'}
      text={st === 'pending' ? 'A administração está conferindo seus documentos. Você poderá publicar vagas assim que for aprovado.' : 'Para evitar golpes, só publicam vagas contratantes com identidade verificada pela administração.'}
      action={<Button to="/perfil-contratante">{st === 'pending' ? 'Ver situação' : 'Enviar documentos'}</Button>} />;
  }
  if (existing && !['aberta', 'pausada', 'em_negociacao'].includes(existing.status)) {
    return <EmptyState title="Vaga não editável" text="Vagas preenchidas, encerradas ou canceladas não podem ser editadas." action={<Button to="/minhas-vagas">Minhas vagas</Button>} />;
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const input: JobInput = {
      title: f.title, description: f.description, category: f.category, date: f.date, startTime: f.startTime, endTime: f.endTime,
      city: f.city, state: f.state, address: f.address, value: Number(f.value.replace(',', '.')), valueUnit: f.valueUnit,
      paymentMethod: f.paymentMethod, requirements: linesToList(f.requirements), benefits: linesToList(f.benefits), positions: Number(f.positions),
    };
    try {
      const job = existing ? await jobService.update(user.id, existing.id, input) : await jobService.create(user.id, input);
      toast.success(existing ? 'Vaga atualizada.' : 'Vaga publicada! Ela já aparece para os freelancers.');
      nav(`/vagas/${job.id}`);
    } catch (err) {
      setErrors(err instanceof AppError && err.fields ? err.fields : {});
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title={existing ? 'Editar vaga' : 'Publicar vaga'} back={{ to: '/minhas-vagas', label: 'Minhas vagas' }}
        subtitle="Quanto mais completa a vaga, melhores os candidatos. Campos com * são obrigatórios." />
      {!planService.limits(user.id).anyRegion && (
        <p className="mb-4 rounded-xl bg-signal-50 px-4 py-3 text-sm text-ink-700">Plano gratuito: vagas apenas na sua cidade de cadastro e até {planService.limits(user.id).maxActiveJobs} ativas. <Link to="/plano" className="font-semibold text-brand-700 underline">Conheça o plano mensal</Link>.</p>
      )}
      <form onSubmit={submit} noValidate className="space-y-6">
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">O serviço</h2>
          <Input label="Título" required value={f.title} maxLength={80} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="Ex.: Garçom para evento corporativo" />
          <Select label="Categoria" required value={f.category} onChange={(e) => set('category', e.target.value)} error={errors.category}>
            <option value="">Selecione…</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Textarea label="Descrição" required rows={5} value={f.description} onChange={(e) => set('description', e.target.value)} error={errors.description} placeholder="O que será feito, contexto, dress code…" />
          <Input label="Profissionais necessários" required type="number" min={1} value={f.positions} onChange={(e) => set('positions', e.target.value)} error={errors.positions}
            hint="Nesta versão, cada vaga resulta em uma única contratação." wrapperClassName="sm:max-w-xs" />
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Data, horário e local</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Data do serviço" required type="date" value={f.date} min={existing ? undefined : addDays(0)} onChange={(e) => set('date', e.target.value)} error={errors.date} />
            <Input label="Início" required type="time" value={f.startTime} onChange={(e) => set('startTime', e.target.value)} error={errors.startTime} />
            <Input label="Término" required type="time" value={f.endTime} onChange={(e) => set('endTime', e.target.value)} error={errors.endTime} />
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <Input label="Cidade" required value={f.city} onChange={(e) => set('city', e.target.value)} error={errors.city} />
            <Select label="UF" required value={f.state} onChange={(e) => set('state', e.target.value)} error={errors.state}>
              {STATES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          </div>
          <Input label="Endereço / ponto de referência" value={f.address} onChange={(e) => set('address', e.target.value)} placeholder="Rua, número, bairro" />
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Pagamento</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Valor oferecido (R$)" required inputMode="decimal" value={f.value} onChange={(e) => set('value', e.target.value)} error={errors.value} placeholder="180,00" />
            <Select label="Unidade" value={f.valueUnit} onChange={(e) => set('valueUnit', e.target.value as ValueUnit)}>
              {(Object.keys(VALUE_UNIT) as ValueUnit[]).map((k) => <option key={k} value={k}>{VALUE_UNIT[k]}</option>)}
            </Select>
            <Select label="Forma de pagamento" required value={f.paymentMethod} onChange={(e) => set('paymentMethod', e.target.value as PaymentMethod)} error={errors.paymentMethod}>
              {(Object.keys(PAYMENT_METHOD) as PaymentMethod[]).map((k) => <option key={k} value={k}>{PAYMENT_METHOD[k]}</option>)}
            </Select>
          </div>
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Requisitos e benefícios</h2>
          <Textarea label="Requisitos" required rows={4} value={f.requirements} onChange={(e) => set('requirements', e.target.value)} error={errors.requirements} hint="Um item por linha." placeholder={'Experiência anterior\nDisponibilidade no horário'} />
          <Textarea label="Benefícios" rows={3} value={f.benefits} onChange={(e) => set('benefits', e.target.value)} hint="Um item por linha (opcional)." placeholder={'Refeição no local\nVale-transporte'} />
        </section>

        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => nav('/minhas-vagas')}>Cancelar</Button>
          <Button type="submit" variant="accent" size="lg" loading={busy}>{existing ? 'Salvar alterações' : 'Publicar vaga'}</Button>
        </div>
      </form>
    </>
  );
}
