import { Pencil } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLive } from '../../hooks/useLive';
import { userService } from '../../services/client';
import { Button } from '../../components/ui/Button';
import { EmptyState, PageHeader, ReputationBadge } from '../../components/ui/Misc';
import { reviewService } from '../../services/client';
import { ResumeView } from '../../components/ResumeView';
import { VerificationCard } from '../../components/VerificationCard';

export default function MyResume() {
  const { user } = useAuth();
  const profile = useLive(() => (user ? userService.getFreelancerProfile(user.id) : undefined), [user?.id]);
  const rep = useLive(() => (user ? reviewService.reputation(user.id) : { average: 0, count: 0, byCriterion: {} }), [user?.id]);
  if (!user) return null;
  if (!profile) return <EmptyState title="Currículo ainda não criado" action={<Button to="/curriculo/editar">Criar currículo</Button>} />;
  const pct = userService.profileCompleteness(profile);
  return (
    <>
      <PageHeader title="Meu currículo" subtitle={<span className="inline-flex items-center gap-3">Perfil {pct}% completo <ReputationBadge average={rep.average} count={rep.count} /></span>}
        actions={<><Button variant="secondary" to={`/perfil/${user.id}`}>Ver como público</Button><Button to="/curriculo/editar" icon={<Pencil className="h-4 w-4" />}>Editar currículo</Button></>} />
      <div className="mb-5"><VerificationCard userId={user.id} role="freelancer" /></div>
      <div className="mb-5 h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} /></div>
      <div className="card p-6"><ResumeView profile={profile} canSeePrivate /></div>
    </>
  );
}
