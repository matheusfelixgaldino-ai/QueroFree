import { Briefcase, FileSignature, Flag, ShieldBan, Users, UserSquare, Building2, ShieldCheck, Wallet, TrendingUp } from 'lucide-react';
import { useLive } from '../../hooks/useLive';
import { adminService } from '../../services/client';
import { CONTRACT_STATUS, JOB_STATUS, REPORT_STATUS } from '../../data/constants';
import { BarList, Donut, PageHeader, Section, StatCard } from '../../components/ui/Misc';
import { formatMoney } from '../../utils/format';
import { PLATFORM_FEE_LABEL } from '../../data/constants';
import type { ContractStatus, JobStatus, ReportStatus } from '../../types';

const COLORS = ['#2F47E0', '#FFC82C', '#14A06B', '#E0443E', '#7C86A8', '#E88A00'];

export default function AdminDashboard() {
  const s = useLive(() => adminService.stats());
  const jobsByStatus = (Object.keys(JOB_STATUS) as JobStatus[]).map((k, i) => ({ label: JOB_STATUS[k].label, value: s.jobsByStatus[k] ?? 0, color: COLORS[i % COLORS.length] }));
  const contractsByStatus = (Object.keys(CONTRACT_STATUS) as ContractStatus[]).map((k, i) => ({ label: CONTRACT_STATUS[k].label, value: s.contractsByStatus[k] ?? 0, color: COLORS[i % COLORS.length] }));
  const reportsByStatus = (Object.keys(REPORT_STATUS) as ReportStatus[]).map((k, i) => ({ label: REPORT_STATUS[k].label, value: s.reportsByStatus[k] ?? 0, color: COLORS[i % COLORS.length] }));
  const byCategory = Object.entries(s.jobsByCategory).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 8);
  return (
    <>
      <PageHeader title="Painel administrativo" subtitle="Indicadores gerais da plataforma." />
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label={`Receita do site (taxas 5% + 5% = ${PLATFORM_FEE_LABEL} · contratos concluídos)`} value={formatMoney(s.revenueRealized)} icon={<Wallet className="h-5 w-5" />} tone="ok" to="/admin/relatorios" />
        <StatCard label="Receita prevista (agendados e em andamento)" value={formatMoney(s.revenueForecast)} icon={<TrendingUp className="h-5 w-5" />} tone="signal" to="/admin/relatorios" />
        <StatCard label={`Volume concluído (${s.concludedContracts} contratos)`} value={formatMoney(s.volumeConcluded)} icon={<FileSignature className="h-5 w-5" />} />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-3">
        <StatCard label="Receita de planos mensais" value={formatMoney(s.planRevenue)} icon={<Wallet className="h-5 w-5" />} tone="ok" />
        <StatCard label="Planos ativos" value={s.activePlans} icon={<Building2 className="h-5 w-5" />} tone="signal" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Total de usuários" value={s.totalUsers} icon={<Users className="h-5 w-5" />} to="/admin/usuarios" />
        <StatCard label="Freelancers" value={s.totalFreelancers} icon={<UserSquare className="h-5 w-5" />} tone="signal" />
        <StatCard label="Contratantes" value={s.totalContractors} icon={<Building2 className="h-5 w-5" />} tone="ok" />
        <StatCard label="Usuários bloqueados/suspensos" value={s.blockedUsers} icon={<ShieldBan className="h-5 w-5" />} tone="danger" to="/admin/usuarios" />
        <StatCard label="Total de vagas" value={s.totalJobs} icon={<Briefcase className="h-5 w-5" />} to="/admin/vagas" />
        <StatCard label="Vagas abertas" value={s.openJobs} icon={<Briefcase className="h-5 w-5" />} tone="ok" to="/admin/vagas" />
        <StatCard label="Total de contratos" value={s.totalContracts} icon={<FileSignature className="h-5 w-5" />} to="/admin/contratos" />
        <StatCard label="Verificações pendentes" value={s.pendingVerifications} icon={<ShieldCheck className="h-5 w-5" />} tone="signal" to="/admin/verificacoes" />
        <StatCard label="Denúncias pendentes" value={s.pendingReports} icon={<Flag className="h-5 w-5" />} tone="danger" to="/admin/denuncias" />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Section title="Vagas por status"><div className="card p-5"><Donut data={jobsByStatus} /></div></Section>
        <Section title="Contratos por status"><div className="card p-5"><Donut data={contractsByStatus} /></div></Section>
        <Section title="Vagas por categoria"><div className="card p-5"><BarList data={byCategory} /></div></Section>
        <Section title="Denúncias por status"><div className="card p-5"><Donut data={reportsByStatus} /></div></Section>
      </div>
    </>
  );
}
