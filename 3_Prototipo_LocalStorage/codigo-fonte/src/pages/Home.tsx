import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BadgeCheck, FileSignature, Flag, HandCoins, MessagesSquare, Search, Send, ShieldCheck, Star, UserPlus } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { JobCard } from '../components/JobCard';
import { useLive } from '../hooks/useLive';
import { jobService } from '../services/client';
import { CATEGORIES } from '../data/constants';
import { useAuth } from '../contexts/AuthContext';

const STEPS = [
  { icon: UserPlus, title: 'Cadastro', text: 'Freelancers e contratantes criam o perfil. Só maiores de 18 anos.' },
  { icon: Send, title: 'Publicação da vaga', text: 'O contratante informa data, horário, local, valor e requisitos.' },
  { icon: Search, title: 'Candidatura', text: 'O freelancer encontra a vaga, filtra e envia a apresentação.' },
  { icon: MessagesSquare, title: 'Negociação', text: 'Proposta, contraproposta e conversa ficam registradas.' },
  { icon: FileSignature, title: 'Contratação', text: 'Com o aceite das duas partes, o contrato é gerado.' },
  { icon: HandCoins, title: 'Execução', text: 'Acompanhe o serviço e confirme a conclusão dos dois lados.' },
  { icon: Star, title: 'Avaliação', text: 'Os dois se avaliam e a reputação cresce.' },
];

export default function Home() {
  const { user } = useAuth();
  const loc = useLocation();
  const jobs = useLive(() => jobService.search().slice(0, 3));
  const total = useLive(() => jobService.search().length);

  useEffect(() => {
    const target = (loc.state as { scrollTo?: string } | null)?.scrollTo;
    if (target) setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth' }), 50);
  }, [loc.state]);

  return (
    <>
      <section className="relative overflow-hidden border-b border-ink-100 bg-white">
        <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-signal-100 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:py-20">
          <div>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-6xl">Precisa de reforço amanhã? Ache quem está livre hoje.</h1>
            <p className="mt-5 max-w-xl text-lg text-ink-500">
              O QueroFree conecta contratantes a profissionais para diárias, eventos e serviços pontuais. Negocie o valor, feche o contrato e avalie — tudo registrado em um só lugar.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button to="/vagas" size="lg" variant="accent" icon={<Search className="h-5 w-5" />}>Ver {total} vagas abertas</Button>
              {!user && <Button to="/cadastro?perfil=contractor" size="lg" variant="secondary">Quero contratar</Button>}
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-500"><BadgeCheck className="h-4 w-4 text-ok-500" />Cadastro gratuito · Dados de demonstração prontos para testar</p>
          </div>
          <div className="space-y-3 lg:pl-6" aria-label="Vagas recentes">
            {jobs.map((j, i) => <div key={j.id} className={i === 1 ? 'lg:-translate-x-6' : i === 2 ? 'lg:translate-x-3' : ''}><JobCard job={j} /></div>)}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold sm:text-3xl">Procure por tipo de serviço</h2>
        <div className="mt-5 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => <Link key={c} to={`/vagas?categoria=${encodeURIComponent(c)}`} className="rounded-full border border-ink-200 bg-white px-4 py-2 text-sm font-semibold text-ink-700 transition hover:border-brand-500 hover:text-brand-700">{c}</Link>)}
        </div>
      </section>

      <section id="como-funciona" className="border-y border-ink-100 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="max-w-2xl text-2xl font-bold sm:text-3xl">Da vaga à avaliação, em sete etapas</h2>
          <ol className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative">
                <div className="mb-3 flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 text-white"><s.icon className="h-5 w-5" /></span>
                  <span className="font-display text-sm font-bold text-ink-300">Etapa {i + 1}</span>
                </div>
                <h3 className="text-lg font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-500">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: ShieldCheck, t: 'Acordo que não some', d: 'Propostas, contrapropostas e mensagens ficam em histórico imutável. O contrato registra valor, horário e condições.' },
            { icon: Star, t: 'Reputação por critério', d: 'Pontualidade, qualidade, comunicação, organização, cumprimento e pagamento — só após o serviço concluído.' },
            { icon: Flag, t: 'Moderação ativa', d: 'Qualquer usuário, vaga ou avaliação pode ser denunciado. A administração analisa e pode suspender contas.' },
          ].map((c) => (
            <div key={c.t} className="card p-6"><c.icon className="mb-3 h-6 w-6 text-brand-600" /><h3 className="text-lg font-semibold">{c.t}</h3><p className="mt-1.5 text-sm text-ink-500">{c.d}</p></div>
          ))}
        </div>
      </section>

      {!user && (
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-ink p-8 text-white sm:flex-row sm:items-center sm:p-10">
            <div><h2 className="text-2xl font-bold text-white sm:text-3xl">Comece pelo seu perfil</h2><p className="mt-1.5 text-white/70">Crie uma conta como freelancer, contratante ou os dois.</p></div>
            <div className="flex flex-wrap gap-3"><Button to="/cadastro" variant="accent" size="lg">Criar conta grátis</Button><Button to="/entrar" variant="secondary" size="lg">Já tenho conta</Button></div>
          </div>
        </section>
      )}
    </>
  );
}
