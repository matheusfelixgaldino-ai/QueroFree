import { useRef, useState } from 'react';
import { Camera, FileText, ImageUp } from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { errorMessage } from '../services/errors';
import { prepareProofImage, readFileAsDataUrl } from '../utils/image';
import { formatBytes } from '../utils/format';
import { Button } from './ui/Button';
import type { StoredDocument } from '../types';

/** Envio de foto de comprovação (documento, selfie) com validação de imagem; opcionalmente aceita PDF. */
export function ProofUpload({ label, hint, value, onChange, error, allowPdf, capture }: {
  label: string; hint?: string; value?: StoredDocument; onChange: (d: StoredDocument | undefined) => void; error?: string; allowPdf?: boolean; capture?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [localErr, setLocalErr] = useState('');

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true); setLocalErr('');
    try {
      let dataUrl: string; let mime = 'image/jpeg'; let size = file.size;
      if (file.type === 'application/pdf') {
        if (!allowPdf) throw new Error('Envie uma imagem JPG ou PNG.');
        if (file.size > 1024 * 1024) throw new Error('O PDF excede 1 MB. Envie uma foto ou um arquivo menor.');
        dataUrl = await readFileAsDataUrl(file); mime = 'application/pdf';
      } else {
        const img = await prepareProofImage(file);
        dataUrl = img.dataUrl; size = img.size;
      }
      onChange({ id: `doc_${Math.random().toString(36).slice(2, 10)}`, name: file.name, mime, size, dataUrl, uploadedAt: new Date().toISOString() });
    } catch (e) {
      const msg = errorMessage(e); setLocalErr(msg); toast.error(msg);
    } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  };

  const err = localErr || error;
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-ink-700">{label}</p>
      <div className={`flex items-center gap-3 rounded-xl border-2 border-dashed p-3 ${err ? 'border-danger-500' : 'border-ink-200'}`}>
        <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-ink-100 text-ink-400">
          {value ? (value.mime === 'application/pdf' ? <FileText className="h-6 w-6" /> : <img src={value.dataUrl} alt={`Pré-visualização: ${label}`} className="h-full w-full object-cover" />) : <ImageUp className="h-6 w-6" />}
        </div>
        <div className="min-w-0 flex-1 text-sm">
          {value ? <p className="truncate font-medium">{value.name} <span className="font-normal text-ink-500">· {formatBytes(value.size)}</span></p> : <p className="text-ink-500">{hint ?? 'Nenhum arquivo enviado.'}</p>}
          <input ref={ref} type="file" accept={allowPdf ? 'image/png,image/jpeg,application/pdf' : 'image/png,image/jpeg'} {...(capture ? { capture: 'user' as const } : {})} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <div className="mt-2 flex gap-2">
            <Button type="button" size="sm" variant="secondary" loading={busy} icon={<Camera className="h-3.5 w-3.5" />} onClick={() => ref.current?.click()}>{value ? 'Trocar' : 'Enviar'}</Button>
            {value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange(undefined)}>Remover</Button>}
          </div>
        </div>
      </div>
      {err && <p role="alert" className="mt-1 text-xs text-danger-700">{err}</p>}
    </div>
  );
}
