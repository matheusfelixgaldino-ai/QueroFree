import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, Search, SearchX } from 'lucide-react';
import { useLive } from '../hooks/useLive';
import { jobService } from '../services/client';
import type { JobFilters } from '../services/jobService';
import { CATEGORIES, PAYMENT_METHOD } from '../data/constants';
import { JobCard } from '../components/JobCard';
import { Input, Select } from '../components/ui/Form';
import { Button } from '../components/ui/Button';
import { EmptyState, PageHeader } from '../components/ui/Misc';
import { plural } from '../utils/format';

export default function Jobs() {
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const get = (k: string) => params.get(k) ?? '';
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };
  const filters: JobFilters = {
    q: get('q'), category: get('categoria'), city: get('cidade'), date: get('data'),
    minValue: get('min') ? Number(get('min')) : undefined, maxValue: get('max') ? Number(get('max')) : undefined, paymentMethod: get('pagamento'),
  };
  const jobs = useLive(() => jobService.search(filters), [params.toString()]);
  const active = Array.from(params.keys()).length > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader title="Oportunidades" subtitle="Vagas abertas para candidatura. Qualquer pessoa pode visualizar; para se candidatar é preciso estar logado como freelancer." />
      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
        <div>
          <Button variant="secondary" block className="mb-3 lg:hidden" icon={<Filter className="h-4 w-4" />} onClick={() => setShowFilters((s) => !s)}>{showFilters ? 'Ocultar filtros' : 'Filtrar vagas'}</Button>
          <form onSubmit={(e) => e.preventDefault()} className={`card space-y-4 p-4 ${showFilters ? '' : 'hidden lg:block'}`} aria-label="Filtros">
            <Input label="Palavra-chave" value={get('q')} onChange={(e) => set('q', e.target.value)} placeholder="Ex.: garçom, evento" />
            <Select label="Categoria" value={get('categoria')} onChange={(e) => set('categoria', e.target.value)}>
              <option value="">Todas</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
            <Input label="Cidade" value={get('cidade')} onChange={(e) => set('cidade', e.target.value)} placeholder="Ex.: São Paulo" />
            <Input label="Data do serviço" type="date" value={get('data')} onChange={(e) => set('data', e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Valor mín. (R$)" type="number" min={0} value={get('min')} onChange={(e) => set('min', e.target.value)} />
              <Input label="Valor máx. (R$)" type="number" min={0} value={get('max')} onChange={(e) => set('max', e.target.value)} />
            </div>
            <Select label="Forma de pagamento" value={get('pagamento')} onChange={(e) => set('pagamento', e.target.value)}>
              <option value="">Todas</option>{Object.entries(PAYMENT_METHOD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            {active && <Button variant="ghost" block onClick={() => setParams({}, { replace: true })}>Limpar filtros</Button>}
          </form>
        </div>
        <section aria-live="polite">
          <p className="mb-3 text-sm text-ink-500">{plural(jobs.length, 'vaga encontrada', 'vagas encontradas')}</p>
          {jobs.length === 0 ? (
            <EmptyState icon={active ? <SearchX className="h-6 w-6" /> : <Search className="h-6 w-6" />} title="Nenhuma vaga encontrada" text="Tente remover algum filtro ou buscar por outra palavra." action={active ? <Button variant="secondary" onClick={() => setParams({}, { replace: true })}>Limpar filtros</Button> : undefined} />
          ) : (
            <div className="space-y-3">{jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
          )}
        </section>
      </div>
    </div>
  );
}
