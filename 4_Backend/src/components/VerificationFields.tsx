import { maskDocument } from '../utils/format';
import { Input, Select } from './ui/Form';
import { ProofUpload } from './ProofUpload';
import type { ContractorType, VerificationProofs } from '../types';

export interface VerificationState { type: ContractorType; document: string; legalName: string; proofs: VerificationProofs }
export const emptyVerification = (type: ContractorType = 'pf'): VerificationState => ({ type, document: '', legalName: '', proofs: {} });

/** Campos de verificação de identidade: tipo, CPF/CNPJ, razão social e provas (documento, selfie, comprovante da empresa). */
export function VerificationFields({ role, value, onChange, errors, lockType }: {
  role: 'freelancer' | 'contractor'; value: VerificationState; onChange: (v: VerificationState) => void; errors: Record<string, string>; lockType?: boolean;
}) {
  const set = <K extends keyof VerificationState>(k: K, v: VerificationState[K]) => onChange({ ...value, [k]: v });
  const setProof = (k: keyof VerificationProofs, d: VerificationProofs[typeof k]) => onChange({ ...value, proofs: { ...value.proofs, [k]: d } });
  const pj = role === 'contractor' && value.type === 'pj';
  return (
    <div className="space-y-4">
      {role === 'contractor' && (
        <Select label="Você contrata como" value={value.type} disabled={lockType} onChange={(e) => onChange({ ...value, type: e.target.value as ContractorType, document: '' })}>
          <option value="pf">Pessoa física (CPF)</option><option value="pj">Empresa (CNPJ)</option>
        </Select>
      )}
      <div className={pj ? 'grid gap-4 sm:grid-cols-2' : ''}>
        <Input label={pj ? 'CNPJ' : 'CPF'} inputMode="numeric" required value={maskDocument(pj ? 'pj' : 'pf', value.document)} onChange={(e) => set('document', e.target.value.replace(/\D/g, ''))}
          error={errors.document} placeholder={pj ? '00.000.000/0000-00' : '000.000.000-00'} hint="Validamos os dígitos verificadores. A administração confere o documento enviado." />
        {pj && <Input label="Razão social" required value={value.legalName} onChange={(e) => set('legalName', e.target.value)} error={errors.legalName} />}
      </div>
      <div className="rounded-xl bg-paper p-4">
        <p className="text-sm font-semibold">Prova de existência</p>
        <p className="mb-3 text-xs text-ink-500">Para proteger a plataforma contra golpes, só liberamos o uso após conferir que você existe. Envie fotos nítidas, sem cortes, em JPG ou PNG.</p>
        <div className="space-y-3">
          <ProofUpload label="1. Documento oficial com foto (RG ou CNH)" hint="Foto da frente do documento, legível." value={value.proofs.idDoc} onChange={(d) => setProof('idDoc', d)} error={errors.idDoc} />
          <ProofUpload label="2. Selfie segurando o documento" hint="Seu rosto e o documento aparecendo juntos." capture value={value.proofs.selfie} onChange={(d) => setProof('selfie', d)} error={errors.selfie} />
          {pj && <ProofUpload label="3. Cartão CNPJ ou contrato social" hint="Foto ou PDF (até 1 MB)." allowPdf value={value.proofs.companyDoc} onChange={(d) => setProof('companyDoc', d)} error={errors.companyDoc} />}
        </div>
      </div>
    </div>
  );
}
