import { Route, Routes } from 'react-router-dom';
import { PublicLayout } from './layouts/PublicLayout';
import { AppLayout } from './layouts/AppLayout';
import { RequireAuth, RequireRole } from './components/Guards';
import Home from './pages/Home';
import Jobs from './pages/Jobs';
import JobDetail from './pages/JobDetail';
import { ForgotPassword, Login, Register, RegisterContractor, ResetPassword } from './pages/Auth';
import { NotFound, Terms } from './pages/Static';
import Dashboard from './pages/shared/Dashboard';
import Profile from './pages/shared/Profile';
import Negotiations from './pages/shared/Negotiations';
import NegotiationRoom from './pages/shared/NegotiationRoom';
import Contracts from './pages/shared/Contracts';
import ContractDetail from './pages/shared/ContractDetail';
import Reputation from './pages/shared/Reputation';
import Notifications from './pages/shared/Notifications';
import Settings from './pages/shared/Settings';
import Applications from './pages/freelancer/Applications';
import MyResume from './pages/freelancer/MyResume';
import ResumeEdit from './pages/freelancer/ResumeEdit';
import MyJobs from './pages/contractor/MyJobs';
import JobForm from './pages/contractor/JobForm';
import JobCandidates from './pages/contractor/JobCandidates';
import ContractorProfileEdit from './pages/contractor/ContractorProfileEdit';
import Plan from './pages/contractor/Plan';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminJobs from './pages/admin/AdminJobs';
import AdminContracts from './pages/admin/AdminContracts';
import AdminReports from './pages/admin/AdminReports';
import AdminVerifications from './pages/admin/AdminVerifications';
import AdminReportsExport from './pages/admin/AdminReportsExport';

export default function App() {
  return (
    <Routes>
      {/* Páginas públicas */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/vagas" element={<Jobs />} />
        <Route path="/vagas/:id" element={<JobDetail />} />
        <Route path="/perfil/:userId" element={<Profile />} />
        <Route path="/termos" element={<Terms />} />
      </Route>

      {/* Autenticação */}
      <Route path="/entrar" element={<Login />} />
      <Route path="/cadastro" element={<Register />} />
      <Route path="/cadastro-contratante" element={<RegisterContractor />} />
      <Route path="/recuperar-senha" element={<ForgotPassword />} />
      <Route path="/redefinir-senha/:token" element={<ResetPassword />} />

      {/* Área logada */}
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="/painel" element={<Dashboard />} />
          <Route path="/notificacoes" element={<Notifications />} />
          <Route path="/configuracoes" element={<Settings />} />
          <Route path="/avaliacoes" element={<Reputation />} />

          <Route path="/negociacoes" element={<Negotiations />} />
          <Route path="/negociacoes/:id" element={<NegotiationRoom />} />
          <Route path="/contratos" element={<Contracts />} />
          <Route path="/contratos/:id" element={<ContractDetail />} />

          <Route element={<RequireRole role="freelancer" />}>
            <Route path="/candidaturas" element={<Applications />} />
            <Route path="/curriculo" element={<MyResume />} />
            <Route path="/curriculo/editar" element={<ResumeEdit />} />
          </Route>

          <Route element={<RequireRole role="contractor" />}>
            <Route path="/minhas-vagas" element={<MyJobs />} />
            <Route path="/minhas-vagas/nova" element={<JobForm />} />
            <Route path="/minhas-vagas/:id/editar" element={<JobForm />} />
            <Route path="/minhas-vagas/:id/candidatos" element={<JobCandidates />} />
            <Route path="/plano" element={<Plan />} />
            <Route path="/perfil-contratante" element={<ContractorProfileEdit />} />
          </Route>

          <Route element={<RequireRole role="admin" />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/usuarios" element={<AdminUsers />} />
            <Route path="/admin/vagas" element={<AdminJobs />} />
            <Route path="/admin/contratos" element={<AdminContracts />} />
            <Route path="/admin/verificacoes" element={<AdminVerifications />} />
            <Route path="/admin/denuncias" element={<AdminReports />} />
            <Route path="/admin/relatorios" element={<AdminReportsExport />} />
          </Route>
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
