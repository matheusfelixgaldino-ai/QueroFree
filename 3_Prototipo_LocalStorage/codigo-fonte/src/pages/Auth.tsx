import { useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Briefcase, Check, Mail, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { authService } from '../services/client';
import { userService } from '../services/client';
import { AppError, errorMessage } from '../services/errors';
import { DEMO_ACCOUNTS } from '../data/seed';
import { API_MODE } from '../services/mode';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { Checkbox, Input, Select } from '../components/ui/Form';
import { VerificationFields, emptyVerification } from '../components/VerificationFields';
import type { VerificationState } from '../components/VerificationFields';
import { STATES } from '../data/constants';
import { maskPhoneInput } from '../utils/format';
import { toDateInput } from '../utils/date';

function AuthShell({ title, subtitle, children, wide }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-paper px-4 py-8">
      <Logo />
      <div className={`card mt-8 w-full p-6 sm:p-8 ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const toast = useToast();
  const from = (loc.state as { from?: string } | null)?.from;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from ?? (user.kind === 'admin' ? '/admin' : '/painel')} replace />;

  const submit = async (e?: FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    setBusy(true); setError('');
    try {
      const u = await login(creds?.email ?? email, creds?.password ?? password);
      toast.success(`Bem-vindo(a), ${u.name.split(' ')[0]}!`);
      nav(from ?? (u.kind === 'admin' ? '/admin' : '/painel'), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Entrar" subtitle="Acesse sua conta para candidatar-se, publicar vagas ou administrar.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Input label="Senha" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm font-medium text-danger-700">{error}</p>}
        <Button type="submit" block size="lg" loading={busy}>Entrar</Button>
        <p className="text-center text-sm"><Link to="/recuperar-senha" className="font-semibold text-brand-600 hover:underline">Esqueci minha senha</Link></p>
      </form>
      <p className="mt-6 border-t border-ink-100 pt-5 text-center text-sm text-ink-500">Ainda não tem conta? <Link to="/cadastro" className="font-semibold text-brand-600 hover:underline">Cadastre-se</Link></p>

      {!API_MODE && <details className="mt-5 rounded-xl bg-paper p-3 text-sm" open>
        <summary className="cursor-pointer font-semibold">Contas de demonstração</summary>
        <p className="mt-2 text-xs text-ink-500">Clique para entrar. Senha dos usuários: <code className="rounded bg-white px-1">Demo@123</code> · Admin: <code className="rounded bg-white px-1">Admin@123</code></p>
        <ul className="mt-2 space-y-1.5">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a.email}>
              <button type="button" disabled={busy} onClick={() => submit(undefined, a)} className="w-full rounded-lg border border-ink-100 bg-white px-3 py-2 text-left transition hover:border-brand-400">
                <span className="block text-sm font-semibold">{a.label}</span>
                <span className="block text-xs text-ink-500">{a.email} — {a.desc}</span>
              </button>
            </li>
          ))}
        </ul>
      </details>}
    </AuthShell>
  );
}

function RoleChooser({ current }: { current: 'freelancer' | 'contractor' | null }) {
  const nav = useNavigate();
  const card = (r: 'freelancer' | 'contractor', title: string, desc: string, icon: ReactNode, to: string) => {
    const on = current === r;
    return (
      <button type="button" aria-pressed={on} onClick={() => nav(to)} className={`relative flex flex-1 flex-col items-start gap-2 rounded-2xl border-2 p-4 text-left transition ${on ? 'border-brand-600 bg-brand-50' : 'border-ink-100 bg-white hover:border-brand-200'}`}>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${on ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700'}`}>{icon}</span>
        <span className="font-display text-lg font-bold">{title}</span>
        <span className="text-sm text-ink-500">{desc}</span>
        {on && <Check className="absolute right-3 top-3 h-5 w-5 text-brand-600" />}
      </button>
    );
  };
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      {card('freelancer', 'Sou freelancer', 'Quero encontrar vagas, me candidatar e negociar meus serviços.', <UserRound className="h-5 w-5" />, '/cadastro?perfil=freelancer')}
      {card('contractor', 'Quero contratar', 'Sou empresa ou pessoa física e quero publicar vagas. Exige verificação de identidade.', <Briefcase className="h-5 w-5" />, '/cadastro-contratante')}
    </div>
  );
}

const SAFETY_NOTE = 'Para evitar golpes, todo cadastro passa por verificação: validamos o CPF/CNPJ e a administração confere seus documentos antes de liberar vagas ou candidaturas.';

export function Register() {
  const { user, register } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const pre = params.get('perfil');
  const [f, setF] = useState({ name: '', email: '', password: '', birthDate: '', phone: '', consent: false });
  const [v, setV] = useState<VerificationState>(emptyVerification('pf'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/painel" replace />;
  if (pre === 'contractor') return <Navigate to="/cadastro-contratante" replace />;
  const set = (k: keyof typeof f, val: string | boolean) => setF((s) => ({ ...s, [k]: val }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const vErr = userService.verificationErrors({ type: 'pf', document: v.document, legalName: f.name, proofs: v.proofs });
      const rErr = authService.registerErrors({ ...f, roles: ['freelancer'] });
      if (Object.keys(vErr).length || Object.keys(rErr).length) throw new AppError('Revise os campos destacados.', { ...rErr, ...vErr });
      const u = await register({ ...f, roles: ['freelancer'] });
      await userService.submitFreelancerVerification(u.id, { document: v.document, proofs: v.proofs });
      toast.success('Conta criada! Seus documentos foram enviados para análise.');
      nav('/curriculo/editar', { replace: true });
    } catch (err) {
      if (err instanceof AppError && err.fields) setErrors(err.fields);
      else toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Criar conta" subtitle={pre === 'freelancer' ? 'Cadastro de freelancer. Só maiores de 18 anos podem se cadastrar.' : 'Primeiro, como você quer usar o QueroFree?'} wide>
      {pre !== 'freelancer' ? (
        <>
          <RoleChooser current={null} />
          <p className="mt-3 flex items-start gap-2 text-sm text-ink-500"><Users className="mt-0.5 h-4 w-4 shrink-0" />Depois você pode habilitar o outro perfil em Configurações, também com verificação.</p>
        </>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <p className="flex flex-wrap items-center gap-2 text-sm">Perfil: <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">Freelancer</span><Link to="/cadastro" className="text-xs font-semibold text-brand-600 hover:underline">alterar</Link></p>
          <p className="flex items-start gap-2 rounded-xl bg-signal-50 p-3 text-sm text-signal-700"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />{SAFETY_NOTE}</p>
          <Input label="Nome completo (igual ao documento)" autoComplete="name" required value={f.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="E-mail" type="email" autoComplete="email" required value={f.email} onChange={(e) => set('email', e.target.value)} error={errors.email} />
            <Input label="Telefone" inputMode="tel" autoComplete="tel" required value={f.phone} onChange={(e) => set('phone', maskPhoneInput(e.target.value))} error={errors.phone} placeholder="(11) 99999-0000" />
            <Input label="Data de nascimento" type="date" required max={toDateInput(new Date())} value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} error={errors.birthDate} />
            <Input label="Senha" type="password" autoComplete="new-password" required value={f.password} onChange={(e) => set('password', e.target.value)} error={errors.password} hint="Mínimo de 6 caracteres, com letras e números." />
          </div>
          <VerificationFields role="freelancer" value={v} onChange={setV} errors={errors} />
          <Checkbox checked={f.consent} onChange={(val) => set('consent', val)} error={errors.consent}
            label={<>Declaro ter 18 anos ou mais, que os documentos enviados são meus e aceito os <Link to="/termos" target="_blank" className="font-semibold text-brand-600 underline">termos de uso e o aviso de privacidade</Link>.</>} />
          <Button type="submit" block size="lg" loading={busy}>Criar conta e enviar para análise</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-ink-500">Já tem conta? <Link to="/entrar" className="font-semibold text-brand-600 hover:underline">Entrar</Link></p>
    </AuthShell>
  );
}

export function RegisterContractor() {
  const { user, registerContractor } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '', birthDate: '', phone: '', consent: false, tradeName: '', city: '', state: 'SP' });
  const [v, setV] = useState<VerificationState>(emptyVerification('pj'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/painel" replace />;
  const set = (k: keyof typeof f, val: string | boolean) => setF((s) => ({ ...s, [k]: val }));
  const pj = v.type === 'pj';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      await registerContractor({ ...f, type: v.type, document: v.document, legalName: v.legalName, proofs: v.proofs });
      toast.success('Cadastro enviado! A administração vai analisar seus documentos.');
      nav('/perfil-contratante', { replace: true });
    } catch (err) {
      if (err instanceof AppError && err.fields) setErrors(err.fields);
      else toast.error(errorMessage(err));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Cadastro de contratante" subtitle="Empresas e pessoas físicas passam por verificação antes de publicar vagas." wide>
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="flex flex-wrap items-center gap-2 text-sm">Perfil: <span className="rounded-full bg-brand-50 px-2.5 py-0.5 font-semibold text-brand-700">Contratante</span><Link to="/cadastro" className="text-xs font-semibold text-brand-600 hover:underline">alterar</Link></p>
        <p className="flex items-start gap-2 rounded-xl bg-signal-50 p-3 text-sm text-signal-700"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />{SAFETY_NOTE}</p>
        <VerificationFields role="contractor" value={v} onChange={(nv) => setV(nv)} errors={errors} />
        <h2 className="pt-2 font-display text-base font-bold">{pj ? 'Responsável pela conta' : 'Seus dados'}</h2>
        <Input label={pj ? 'Nome completo do responsável' : 'Nome completo (igual ao documento)'} autoComplete="name" required value={f.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
        {pj && <Input label="Nome fantasia (opcional)" value={f.tradeName} onChange={(e) => set('tradeName', e.target.value)} hint="Nome exibido nas suas vagas. Se vazio, usamos a razão social." />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="E-mail" type="email" autoComplete="email" required value={f.email} onChange={(e) => set('email', e.target.value)} error={errors.email} />
          <Input label="Telefone" inputMode="tel" autoComplete="tel" required value={f.phone} onChange={(e) => set('phone', maskPhoneInput(e.target.value))} error={errors.phone} placeholder="(11) 99999-0000" />
          <Input label="Data de nascimento do responsável" type="date" required max={toDateInput(new Date())} value={f.birthDate} onChange={(e) => set('birthDate', e.target.value)} error={errors.birthDate} />
          <Input label="Senha" type="password" autoComplete="new-password" required value={f.password} onChange={(e) => set('password', e.target.value)} error={errors.password} hint="Mínimo de 6 caracteres, com letras e números." />
          <Input label="Cidade" required value={f.city} onChange={(e) => set('city', e.target.value)} error={errors.city} />
          <Select label="UF" required value={f.state} onChange={(e) => set('state', e.target.value)} error={errors.state}>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
        </div>
        <Checkbox checked={f.consent} onChange={(val) => set('consent', val)} error={errors.consent}
          label={<>Declaro ter 18 anos ou mais, que os dados e documentos enviados são verdadeiros e aceito os <Link to="/termos" target="_blank" className="font-semibold text-brand-600 underline">termos de uso e o aviso de privacidade</Link>.</>} />
        <Button type="submit" block size="lg" loading={busy}>Enviar cadastro para análise</Button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-500">Já tem conta? <Link to="/entrar" className="font-semibold text-brand-600 hover:underline">Entrar</Link></p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ token: string | null } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const r = await authService.requestPasswordReset(email);
      setSent({ token: r?.token ?? null });
    } catch (err) { setError(errorMessage(err)); }
  };

  return (
    <AuthShell title="Recuperar senha" subtitle="Enviaremos um link temporário (válido por 30 minutos e de uso único).">
      {!sent ? (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Input label="E-mail cadastrado" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={error} required />
          <Button type="submit" block size="lg">Enviar link</Button>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="flex items-start gap-2 rounded-xl bg-ok-50 p-3 text-sm text-ok-700"><Mail className="mt-0.5 h-4 w-4 shrink-0" />Se o e-mail estiver cadastrado, o link de redefinição foi enviado.</p>
          {sent.token ? (
            <div className="rounded-xl border border-dashed border-signal-500 bg-signal-50 p-4 text-sm">
              <p className="font-semibold text-signal-700">Simulação de e-mail</p>
              <p className="mt-1 text-ink-700">Como o protótipo não envia e-mails reais, o link que chegaria na sua caixa de entrada aparece aqui:</p>
              <Button to={`/redefinir-senha/${sent.token}`} className="mt-3" variant="accent" block>Redefinir minha senha</Button>
            </div>
          ) : (
            <p className="text-sm text-ink-500">Nenhuma conta foi encontrada com esse e-mail (nesta simulação nenhum link é exibido).</p>
          )}
        </div>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/entrar" className="font-semibold text-brand-600 hover:underline">Voltar ao login</Link></p>
    </AuthShell>
  );
}

export function ResetPassword() {
  const { token = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [valid, setValid] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    authService.validateResetToken(token).then((ok) => alive && setValid(ok), () => alive && setValid(false));
    return () => { alive = false; };
  }, [token]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await authService.resetPassword(token, pw);
      setDone(true);
      toast.success('Senha redefinida. Faça login com a nova senha.');
      setTimeout(() => nav('/entrar'), 1200);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Nova senha">
      {done ? <p className="text-sm text-ok-700">Senha alterada! Redirecionando para o login…</p>
        : valid === null ? <p className="text-sm text-ink-500">Verificando o link…</p>
        : !valid ? (<><p className="rounded-xl bg-danger-50 p-3 text-sm text-danger-700">Este link é inválido, já foi utilizado ou expirou.</p><Button to="/recuperar-senha" className="mt-4" block>Solicitar novo link</Button></>)
        : (
          <form onSubmit={submit} noValidate className="space-y-4">
            <Input label="Nova senha" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} error={error} hint="Mínimo de 6 caracteres, com letras e números." required />
            <Button type="submit" block size="lg" loading={busy}>Salvar nova senha</Button>
          </form>
        )}
    </AuthShell>
  );
}
