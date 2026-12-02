import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Camera } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { userService } from '../../services/client';
import { AppError, errorMessage } from '../../services/errors';
import { STATES } from '../../data/constants';
import { maskPhoneInput } from '../../utils/format';
import { resizeImage } from '../../utils/image';
import { Avatar, PageHeader } from '../../components/ui/Misc';
import { VerificationCard } from '../../components/VerificationCard';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Form';
import type { ContractorType } from '../../types';

export default function ContractorProfileEdit() {
  const { user } = useAuth();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const cur = user ? userService.getContractorProfile(user.id) : undefined;
  const [f, setF] = useState(() => ({
    type: (cur?.type ?? 'pf') as ContractorType, displayName: cur?.displayName ?? '', segment: cur?.segment ?? '',
    description: cur?.description ?? '', city: cur?.city ?? '', state: cur?.state || 'SP', phone: cur?.phone ?? '', photo: cur?.photo,
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    try { set('photo', await resizeImage(file)); } catch (e) { toast.error(errorMessage(e)); }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await userService.saveContractorProfile(user.id, f);
      setErrors({});
      toast.success('Perfil do contratante salvo.');
    } catch (err) {
      setErrors(err instanceof AppError && err.fields ? err.fields : {});
      toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Perfil do contratante" subtitle="Estas informações aparecem nas suas vagas e para quem se candidata." actions={<Button variant="secondary" to={`/perfil/${user.id}`}>Ver perfil público</Button>} />
      <div className="mb-5 max-w-3xl"><VerificationCard userId={user.id} role="contractor" /></div>
      <form onSubmit={submit} noValidate className="card max-w-3xl space-y-5 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <Avatar name={f.displayName || user.name} photo={f.photo} size={72} />
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => pickPhoto(e.target.files?.[0])} />
            <Button type="button" variant="secondary" icon={<Camera className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>Foto / logo</Button>
            {f.photo && <Button type="button" variant="ghost" onClick={() => set('photo', undefined)}>Remover</Button>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Tipo" value={f.type === 'pj' ? 'Empresa (CNPJ)' : 'Pessoa física (CPF)'} readOnly disabled hint="Definido na verificação de identidade." />
          <Input label={f.type === 'pj' ? 'Razão social / nome fantasia' : 'Nome de exibição'} required value={f.displayName} onChange={(e) => set('displayName', e.target.value)} error={errors.displayName} />
        </div>
        <Input label="Segmento" value={f.segment} onChange={(e) => set('segment', e.target.value)} placeholder="Ex.: Restaurantes, Eventos, Logística" />
        <Textarea label="Sobre" rows={4} value={f.description} onChange={(e) => set('description', e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-[1fr_8rem_12rem]">
          <Input label="Cidade" required value={f.city} onChange={(e) => set('city', e.target.value)} error={errors.city} />
          <Select label="UF" required value={f.state} onChange={(e) => set('state', e.target.value)} error={errors.state}>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
          <Input label="Telefone" value={f.phone} inputMode="tel" onChange={(e) => set('phone', maskPhoneInput(e.target.value))} error={errors.phone} />
        </div>
        <div className="flex justify-end"><Button type="submit" loading={busy}>Salvar perfil</Button></div>
      </form>
    </>
  );
}
