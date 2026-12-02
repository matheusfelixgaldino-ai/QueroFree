import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, FileUp, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useLive } from '../../hooks/useLive';
import { userService } from '../../services/client';
import { AppError, errorMessage } from '../../services/errors';
import { AVAILABILITY, CATEGORIES, DOC_MIMES, MAX_DOC_BYTES, STATES } from '../../data/constants';
import { formatBytes, maskPhoneInput } from '../../utils/format';
import { resizeImage, readFileAsDataUrl } from '../../utils/image';
import { uid } from '../../utils/id';
import { Avatar, PageHeader } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { ChipSelect, Input, Select, TagInput, Textarea } from '../../components/ui/Form';
import type { AvailabilityKey, Education, Experience, PortfolioItem, RateType } from '../../types';

export default function ResumeEdit() {
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const photoRef = useRef<HTMLInputElement>(null);
  const docRef = useRef<HTMLInputElement>(null);
  const cur = useLive(() => (user ? userService.getFreelancerProfile(user.id) : undefined), [user?.id]);
  const [f, setF] = useState(() => ({
    photo: cur?.photo as string | undefined,
    headline: cur?.headline ?? '', description: cur?.description ?? '', city: cur?.city ?? '', state: cur?.state || 'SP',
    phone: cur?.phone ?? user?.phone ?? '', skills: cur?.skills ?? [], experiences: cur?.experiences ?? ([] as Experience[]),
    education: cur?.education ?? ([] as Education[]), availability: cur?.availability ?? ([] as AvailabilityKey[]),
    availabilityNote: cur?.availabilityNote ?? '', categories: cur?.categories ?? ([] as string[]),
    rate: cur?.rate !== undefined ? String(cur.rate) : '', rateType: (cur?.rateType ?? 'daily') as RateType,
    portfolio: cur?.portfolio ?? ([] as PortfolioItem[]),
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  if (!user) return null;

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    try { set('photo', await resizeImage(file)); } catch (e) { toast.error(errorMessage(e)); }
  };

  const addDoc = async (file?: File) => {
    if (!file) return;
    if (!DOC_MIMES.includes(file.type)) return void toast.error('Formato inválido. Envie PDF, JPG, JPEG ou PNG.');
    if (file.size > MAX_DOC_BYTES) return void toast.error('O arquivo excede 5 MB.');
    try {
      await userService.ensureFreelancerProfile(user.id);
      await userService.addDocument(user.id, { name: file.name, mime: file.type, size: file.size, dataUrl: await readFileAsDataUrl(file) });
      toast.success('Documento adicionado.');
    } catch (e) { toast.error(errorMessage(e)); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const rate = f.rate.trim() === '' ? undefined : Number(f.rate.replace(',', '.'));
      await userService.saveFreelancerProfile(user.id, {
        photo: f.photo, headline: f.headline.trim(), description: f.description, city: f.city, state: f.state, phone: f.phone,
        skills: f.skills, experiences: f.experiences.filter((x) => x.role.trim()), education: f.education.filter((x) => x.course.trim()),
        availability: f.availability, availabilityNote: f.availabilityNote, categories: f.categories, rate, rateType: f.rateType,
        portfolio: f.portfolio.filter((x) => x.title.trim()),
      });
      toast.success('Currículo salvo com sucesso.');
      nav('/curriculo');
    } catch (err) {
      setErrors(err instanceof AppError && err.fields ? err.fields : {});
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  const updList = <T extends { id: string }>(key: 'experiences' | 'education' | 'portfolio', id: string, patch: Partial<T>) =>
    set(key, (f[key] as unknown as T[]).map((x) => (x.id === id ? { ...x, ...patch } : x)) as never);
  const rmList = (key: 'experiences' | 'education' | 'portfolio', id: string) => set(key, (f[key] as { id: string }[]).filter((x) => x.id !== id) as never);

  return (
    <>
      <PageHeader title="Editar currículo" back={{ to: '/curriculo', label: 'Meu currículo' }} subtitle="Um currículo completo aumenta suas chances de ser aceito." />
      <form onSubmit={submit} noValidate className="space-y-6">
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Dados profissionais</h2>
          <div className="flex items-center gap-4">
            <Avatar name={user.name} photo={f.photo} size={72} />
            <input ref={photoRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            <Button type="button" variant="secondary" icon={<Camera className="h-4 w-4" />} onClick={() => photoRef.current?.click()}>Foto de perfil</Button>
            {f.photo && <Button type="button" variant="ghost" onClick={() => set('photo', undefined)}>Remover</Button>}
          </div>
          <Input label="Título profissional" value={f.headline} onChange={(e) => set('headline', e.target.value)} placeholder="Ex.: Garçonete com 5 anos de experiência em eventos" maxLength={90} />
          <Textarea label="Descrição profissional" required rows={4} value={f.description} onChange={(e) => set('description', e.target.value)} error={errors.description} />
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem_12rem]">
            <Input label="Cidade" required value={f.city} onChange={(e) => set('city', e.target.value)} error={errors.city} />
            <Select label="UF" required value={f.state} onChange={(e) => set('state', e.target.value)} error={errors.state}>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
            <Input label="Telefone" inputMode="tel" value={f.phone} onChange={(e) => set('phone', maskPhoneInput(e.target.value))} error={errors.phone} />
          </div>
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Habilidades e categorias</h2>
          <TagInput label="Habilidades" value={f.skills} onChange={(v) => set('skills', v)} error={errors.skills} placeholder="Ex.: Atendimento, Bandeja, Inglês básico" />
          <ChipSelect label="Categorias de serviço" value={f.categories} onChange={(v) => set('categories', v)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} error={errors.categories} />
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Disponibilidade e valor</h2>
          <ChipSelect<AvailabilityKey> label="Quando você pode trabalhar" value={f.availability} onChange={(v) => set('availability', v)}
            options={(Object.keys(AVAILABILITY) as AvailabilityKey[]).map((k) => ({ value: k, label: AVAILABILITY[k] }))} />
          <Input label="Observações de disponibilidade" value={f.availabilityNote} onChange={(e) => set('availabilityNote', e.target.value)} placeholder="Ex.: não trabalho às segundas" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Valor pretendido (R$, opcional)" inputMode="decimal" value={f.rate} onChange={(e) => set('rate', e.target.value)} error={errors.rate} />
            <Select label="Cobrança" value={f.rateType} onChange={(e) => set('rateType', e.target.value as RateType)}><option value="daily">Por diária</option><option value="service">Por serviço</option></Select>
          </div>
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Experiências</h2>
            <Button type="button" size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set('experiences', [...f.experiences, { id: uid('exp'), role: '', company: '', period: '', description: '' }])}>Adicionar</Button></div>
          {f.experiences.length === 0 && <p className="text-sm text-ink-500">Nenhuma experiência adicionada.</p>}
          {f.experiences.map((x) => (
            <div key={x.id} className="space-y-3 rounded-xl border border-ink-100 p-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input label="Função" value={x.role} onChange={(e) => updList<Experience>('experiences', x.id, { role: e.target.value })} />
                <Input label="Empresa" value={x.company} onChange={(e) => updList<Experience>('experiences', x.id, { company: e.target.value })} />
                <Input label="Período" value={x.period} placeholder="2022 – 2024" onChange={(e) => updList<Experience>('experiences', x.id, { period: e.target.value })} />
              </div>
              <Textarea label="Descrição" rows={2} value={x.description} onChange={(e) => updList<Experience>('experiences', x.id, { description: e.target.value })} />
              <Button type="button" size="sm" variant="ghost" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => rmList('experiences', x.id)}>Remover</Button>
            </div>
          ))}
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Formação</h2>
            <Button type="button" size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set('education', [...f.education, { id: uid('edu'), course: '', institution: '', year: '' }])}>Adicionar</Button></div>
          {f.education.length === 0 && <p className="text-sm text-ink-500">Nenhuma formação adicionada.</p>}
          {f.education.map((x) => (
            <div key={x.id} className="grid items-end gap-3 rounded-xl border border-ink-100 p-4 sm:grid-cols-[1fr_1fr_7rem_auto]">
              <Input label="Curso" value={x.course} onChange={(e) => updList<Education>('education', x.id, { course: e.target.value })} />
              <Input label="Instituição" value={x.institution} onChange={(e) => updList<Education>('education', x.id, { institution: e.target.value })} />
              <Input label="Ano" value={x.year} onChange={(e) => updList<Education>('education', x.id, { year: e.target.value })} />
              <Button type="button" variant="ghost" aria-label="Remover formação" icon={<Trash2 className="h-4 w-4" />} onClick={() => rmList('education', x.id)} />
            </div>
          ))}
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Portfólio</h2>
            <Button type="button" size="sm" variant="secondary" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => set('portfolio', [...f.portfolio, { id: uid('pf'), title: '', url: '', description: '' }])}>Adicionar</Button></div>
          {f.portfolio.length === 0 && <p className="text-sm text-ink-500">Nenhum item de portfólio.</p>}
          {f.portfolio.map((x) => (
            <div key={x.id} className="grid items-end gap-3 rounded-xl border border-ink-100 p-4 sm:grid-cols-[1fr_1fr_auto]">
              <Input label="Título" value={x.title} onChange={(e) => updList<PortfolioItem>('portfolio', x.id, { title: e.target.value })} />
              <Input label="Link" value={x.url} placeholder="https://" onChange={(e) => updList<PortfolioItem>('portfolio', x.id, { url: e.target.value })} />
              <Button type="button" variant="ghost" aria-label="Remover item" icon={<Trash2 className="h-4 w-4" />} onClick={() => rmList('portfolio', x.id)} />
            </div>
          ))}
        </section>

        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => nav('/curriculo')}>Cancelar</Button>
          <Button type="submit" size="lg" loading={busy}>Salvar currículo</Button>
        </div>
      </form>

      <section className="card mt-6 space-y-3 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="text-lg font-semibold">Documentos e certificados</h2><p className="text-xs text-ink-500">PDF, JPG ou PNG, até 5 MB. Visíveis apenas para você, a administração e contratantes com relação direta (candidatura aceita, negociação ou contrato).</p></div>
          <input ref={docRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { addDoc(e.target.files?.[0]); e.target.value = ''; }} />
          <Button variant="secondary" icon={<FileUp className="h-4 w-4" />} onClick={() => docRef.current?.click()}>Enviar documento</Button>
        </div>
        {(cur?.documents ?? []).length === 0 ? <p className="text-sm text-ink-500">Nenhum documento enviado. Os documentos são salvos imediatamente.</p> : (
          <ul className="divide-y divide-ink-100">
            {cur!.documents.map((d) => (
              <li key={d.id} className="flex items-center gap-3 py-2.5 text-sm">
                <a href={d.dataUrl} download={d.name} className="min-w-0 flex-1 truncate font-medium text-brand-700 hover:underline">{d.name}</a>
                <span className="text-xs text-ink-400">{formatBytes(d.size)}</span>
                <Button type="button" size="sm" variant="ghost" aria-label={`Remover ${d.name}`} icon={<Trash2 className="h-3.5 w-3.5" />} onClick={async () => { await userService.removeDocument(user.id, d.id); toast.info('Documento removido.'); }} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
