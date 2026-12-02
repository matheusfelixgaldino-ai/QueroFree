import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, LogIn, Menu, X } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../contexts/AuthContext';

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }: { isActive: boolean }) => `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? 'text-brand-700' : 'text-ink-700 hover:text-brand-700'}`;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-ink-100 bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Principal">
            <NavLink to="/vagas" className={link}>Vagas</NavLink>
            <Link to="/" state={{ scrollTo: 'como-funciona' }} className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-700 hover:text-brand-700">Como funciona</Link>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <Button to="/painel" icon={<LayoutDashboard className="h-4 w-4" />}>Meu painel</Button>
            ) : (
              <>
                <Button to="/entrar" variant="ghost" icon={<LogIn className="h-4 w-4" />}>Entrar</Button>
                <Button to="/cadastro" variant="accent">Criar conta</Button>
              </>
            )}
          </div>
          <button className="rounded-lg p-2 md:hidden" aria-label={open ? 'Fechar menu' : 'Abrir menu'} onClick={() => setOpen((o) => !o)}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="border-t border-ink-100 bg-paper px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
            <div className="flex flex-col gap-1">
              <Link to="/vagas" className="rounded-lg px-3 py-2.5 font-semibold">Vagas</Link>
              <Link to="/" state={{ scrollTo: 'como-funciona' }} className="rounded-lg px-3 py-2.5 font-semibold">Como funciona</Link>
              {user ? <Button to="/painel" block>Meu painel</Button> : (
                <div className="mt-2 grid grid-cols-2 gap-2"><Button to="/entrar" variant="secondary">Entrar</Button><Button to="/cadastro" variant="accent">Criar conta</Button></div>
              )}
            </div>
          </div>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-ink-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-ink-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div><Logo /><p className="mt-2 max-w-sm">Plataforma de conexão entre freelancers e contratantes. Protótipo acadêmico — USJT, 2026.</p></div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li><Link to="/vagas" className="hover:text-brand-700">Vagas</Link></li>
            <li><Link to="/cadastro" className="hover:text-brand-700">Criar conta</Link></li>
            <li><Link to="/termos" className="hover:text-brand-700">Termos e privacidade</Link></li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
