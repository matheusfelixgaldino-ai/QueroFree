import { useParams } from 'react-router-dom';
import { Building2, Calendar, MapPin } from 'lucide-react';
import { useLive } from '../../hooks/useLive';
import { useAuth } from '../../contexts/AuthContext';
import { userService } from '../../services/client';
import { reviewService } from '../../services/client';
import { CRITERIA } from '../../data/constants';
import { formatDate } from '../../utils/date';
import { Avatar, Badge, EmptyState, ReputationBadge, Section } from '../../components/ui/Misc';
import { Button } from '../../components/ui/Button';
import { ResumeView } from '../../components/ResumeView';
import { ReviewList } from '../../components/ReviewList';
import { ReportButton } from '../../components/ReportModal';
import type { CriterionKey } from '../../types';

export default function Profile() {
  const { userId = '' } = useParams();
  const { user: viewer } = useAuth();
  const target = useLive(() => userService.get(userId), [userId]);
  const rep = useLive(() => reviewService.reputation(userId), [userId]);
  const reviews = useLive(() => reviewService.listReceived(userId), [userId]);
  const fp = useLive(() => userService.getFreelancerProfile(userId), [userId]);
  const cp = useLive(() => userService.getContractorProfile(userId), [userId]);
  const priv = useLive(() => userService.canViewPrivate(viewer?.id, userId), [viewer?.id, userId]);

  if (!target || target.kind === 'admin' || target.status === 'deleted') {
    return <div className="mx-auto max-w-3xl px-4 py-12"><EmptyState title="Perfil não disponível" text="Este usuário não existe ou removeu a conta." action={<Button to="/vagas">Ver vagas</Button>} /></div>;
  }
  const isFreelancer = target.roles.includes('freelancer');
  const isContractor = target.roles.includes('contractor');
  const name = isContractor && !isFreelancer ? userService.displayName(userId, 'contractor') : target.name;
  const photo = userService.photo(userId, isFreelancer ? 'freelancer' : 'contractor');
  const blocked = target.status !== 'active';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-5">
          <Avatar name={name} photo={photo} size={80} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold sm:text-3xl">{name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {isFreelancer && <Badge tone="brand">Freelancer</Badge>}
              {isContractor && <Badge tone="ok">Contratante</Badge>}
              {((isFreelancer && userService.isVerifiedFreelancer(userId)) || (isContractor && userService.isVerifiedContractor(userId))) && <Badge tone="ok">Identidade verificada</Badge>}
              {blocked && <Badge tone="danger">Conta {target.status === 'blocked' ? 'bloqueada' : 'suspensa'}</Badge>}
              <span className="text-xs text-ink-400">Membro desde {formatDate(target.createdAt)}</span>
            </div>
            <div className="mt-2"><ReputationBadge average={rep.average} count={rep.count} /></div>
          </div>
          {viewer?.id === userId ? <Button to={isFreelancer ? '/curriculo/editar' : '/perfil-contratante'} variant="secondary">Editar perfil</Button> : <ReportButton targetType="user" targetId={userId} label="Denunciar usuário" />}
        </div>
      </div>

      <div className="mt-6 space-y-8">
        {isFreelancer && fp && <Section title="Currículo"><div className="card p-6"><ResumeView profile={fp} canSeePrivate={priv} /></div></Section>}
        {isContractor && cp && (
          <Section title={isFreelancer ? 'Como contratante' : 'Sobre o contratante'}>
            <div className="card space-y-3 p-6 text-sm">
              <p className="flex items-center gap-2 font-semibold"><Building2 className="h-4 w-4 text-brand-600" />{cp.displayName} <Badge>{cp.type === 'pj' ? 'Empresa' : 'Pessoa física'}</Badge></p>
              {cp.segment && <p className="text-ink-500">{cp.segment}</p>}
              {cp.description && <p className="max-w-prose text-ink-700">{cp.description}</p>}
              <p className="flex items-center gap-2 text-ink-500"><MapPin className="h-4 w-4" />{cp.city ? `${cp.city}/${cp.state}` : 'Local não informado'}</p>
              <p className="flex items-center gap-2 text-ink-500"><Calendar className="h-4 w-4" />Perfil criado em {formatDate(cp.createdAt)}</p>
            </div>
          </Section>
        )}
        <Section title={`Avaliações recebidas (${reviews.length})`}>
          <div className="card p-6">
            {rep.count > 0 && (
              <dl className="mb-5 grid grid-cols-2 gap-3 border-b border-ink-100 pb-5 sm:grid-cols-3">
                {(Object.keys(rep.byCriterion) as CriterionKey[]).map((k) => <div key={k}><dt className="text-xs text-ink-500">{CRITERIA[k]}</dt><dd className="font-display text-lg font-bold">{rep.byCriterion[k]!.toFixed(1).replace('.', ',')}</dd></div>)}
              </dl>
            )}
            <ReviewList reviews={reviews} />
          </div>
        </Section>
      </div>
    </div>
  );
}
