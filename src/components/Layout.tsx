import { ReactNode, useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Package, ShoppingCart, BarChart2,
  Settings, MessageCircle, Menu, X, Receipt,
  Building2, Wallet, ArrowLeftRight, Search, Lock,
} from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { NotificationBell } from './NotificationBell';
import { Aurora } from './Aurora';
import { isProUser, ADMIN_EMAILS } from '../lib/plan';

const NAV = [
  { label: 'Visão Geral',      icon: LayoutDashboard, path: '/',                   proOnly: false },
  { label: 'Produtos',         icon: Package,         path: '/produtos',           proOnly: false },
  { label: 'Vendas',           icon: ShoppingCart,    path: '/vendas',             proOnly: false },
  { label: 'Gastos',           icon: Receipt,         path: '/gastos',             proOnly: false },
  { label: 'Contas a Receber', icon: Wallet,          path: '/contas-a-receber',   proOnly: true  },
  { label: 'Fluxo de Caixa',   icon: ArrowLeftRight,  path: '/fluxo-de-caixa',     proOnly: true  },
  { label: 'Fornecedores',     icon: Building2,       path: '/fornecedores',       proOnly: true  },
  { label: 'Disparador',       icon: MessageCircle,   path: '/disparador',         proOnly: true  },
  { label: 'Analytics',        icon: BarChart2,       path: '/analytics',          proOnly: true  },
  { label: 'Configurações',    icon: Settings,        path: '/configuracoes',      proOnly: false },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userPlan, setUserPlan] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then(p => setUserPlan(p?.plan));
  }, [user]);

  const isPro = isProUser(user?.email, userPlan as any) || ADMIN_EMAILS.includes(user?.email || '');

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Usuário';
  const initial = displayName.slice(0, 1).toUpperCase();

  return (
    <div className="relative flex h-screen overflow-hidden" style={{ background: 'var(--bg-main)' }}>

      {/* ── Aurora ── */}
      <Aurora />

      {/* ── Mobile overlay ── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 lg:hidden"
          style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)' }}
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        className={`
          fixed top-0 left-0 h-full z-30 flex flex-col w-52
          transition-transform duration-300
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0 lg:static lg:z-10
        `}
        style={{
          background: 'rgba(13,13,20,0.90)',
          borderRight: '1px solid rgba(255,255,255,0.05)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
        }}
      >
        {/* Logo */}
        <div
          className="flex items-center gap-2.5 px-4 py-[18px]"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}
        >
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: '#facc15' }}
          >
            <Package size={14} color="#07070f" />
          </div>
          <span className="text-white font-black text-base tracking-tighter italic uppercase select-none">
            KACHI
          </span>
          <button
            className="ml-auto lg:hidden"
            style={{ color: 'var(--text-muted)' }}
            onClick={() => setMobileOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-2 py-3 space-y-0.5 overflow-y-auto scrollbar-thin">
          {NAV.map(({ label, icon: Icon, path, proOnly }) => {
            const active = location.pathname === path;
            const locked = proOnly && !isPro;
            return (
              <button
                key={path}
                onClick={() => {
                  if (locked) { navigate('/configuracoes'); setMobileOpen(false); return; }
                  navigate(path); setMobileOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-all text-left"
                style={locked ? {
                  color: 'var(--text-dim)',
                  border: '1px solid transparent',
                  opacity: 0.45,
                  cursor: 'default',
                } : active ? {
                  background: 'rgba(59,130,246,0.14)',
                  color: '#3b82f6',
                  border: '1px solid rgba(59,130,246,0.20)',
                } : {
                  color: 'var(--text-muted)',
                  border: '1px solid transparent',
                }}
              >
                <Icon size={15} />
                <span className="flex-1">{label}</span>
                {locked && <Lock size={11} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />}
              </button>
            );
          })}
        </nav>

        {/* Support */}
        <div
          className="px-2 py-2"
          style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
        >
          <p
            className="text-[9px] font-black uppercase tracking-[0.2em] px-3 py-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            Suporte
          </p>
          <a
            href="https://wa.me/5553999728023?text=Ol%C3%A1%2C+preciso+de+ajuda+com+o+KACHI"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-colors"
            style={{ color: 'var(--text-muted)' }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{ background: '#10b981' }}
            />
            Entrar em contato
          </a>
        </div>

        {/* User block */}
        <div
          className="p-2"
          style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}
        >
          <div
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl mb-1"
            style={{ background: 'rgba(255,255,255,0.04)' }}
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-black flex-shrink-0"
              style={{ background: '#3b82f6' }}
            >
              {initial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-bold truncate" style={{ color: 'var(--text-main)' }}>
                {displayName}
              </p>
              <p className="text-[10px] truncate" style={{ color: 'var(--text-dim)' }}>
                {user?.email}
              </p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full px-3 py-2 text-[11px] font-medium text-left rounded-xl transition-colors hover:text-red-500"
            style={{ color: 'var(--text-muted)' }}
          >
            Sair da conta
          </button>
        </div>
      </aside>

      {/* ── Main content ── */}
      <div className="relative flex-1 flex flex-col min-w-0 overflow-hidden" style={{ zIndex: 1 }}>

        {/* Topbar */}
        <header
          className="flex items-center gap-3 px-4 sm:px-6 py-3 flex-shrink-0"
          style={{
            background: 'rgba(13,13,20,0.75)',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
          }}
        >
          {/* Mobile menu */}
          <button
            className="lg:hidden flex-shrink-0"
            style={{ color: 'var(--text-muted)' }}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={18} />
          </button>

          {/* Search bar */}
          <div
            className="hidden sm:flex flex-1 items-center gap-2.5 px-4 py-2 rounded-xl max-w-xs"
            style={{
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <Search size={13} style={{ color: 'var(--text-dim)', flexShrink: 0 }} />
            <span className="text-sm" style={{ color: 'var(--text-dim)' }}>Busca rápida...</span>
          </div>

          <div className="ml-auto">
            <NotificationBell />
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 overflow-y-auto scrollbar-thin">
          {children}
        </main>
      </div>
    </div>
  );
}
