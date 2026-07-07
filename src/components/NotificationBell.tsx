import { useEffect, useRef, useState } from 'react';
import { Bell, Package, Clock, X } from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, productsRef, lotesRef } from '../lib/db';
import { Product, Lote, estoqueRestante } from '../lib/types';
import { ADMIN_EMAILS } from '../lib/plan';

interface Notification {
  id: string;
  type: 'stock' | 'trial' | 'admin';
  title: string;
  message: string;
  createdAt: number;
  read: boolean;
}

const STORAGE_KEY = 'kachi-notifications-read';

function getReadIds(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); }
  catch { return new Set(); }
}

function markRead(ids: string[]) {
  const current = getReadIds();
  ids.forEach(id => current.add(id));
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...current]));
}

export function NotificationBell() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;

    let products: Product[] = [];
    let lotes: Lote[] = [];
    let trialStart: number | null = null;
    let isAdmin = ADMIN_EMAILS.includes(user.email || '');

    const build = () => {
      const readIds = getReadIds();
      const notifs: Notification[] = [];

      // Estoque baixo
      products.forEach(p => {
        if ((p.status || 'ativo') !== 'ativo') return;
        const total = lotes
          .filter(l => l.productId === p.id)
          .reduce((a, l) => a + estoqueRestante(l), 0);
        const minStock = p.minStock ?? 2;
        if (total > 0 && total <= minStock) {
          const id = `stock-low-${p.id}`;
          notifs.push({
            id, type: 'stock', read: readIds.has(id),
            title: 'Estoque baixo',
            message: `${p.name} — ${total} ${p.unit || 'un'} restante(s)`,
            createdAt: Date.now() - 1000,
          });
        }
        if (total === 0) {
          const id = `stock-out-${p.id}`;
          notifs.push({
            id, type: 'stock', read: readIds.has(id),
            title: 'Produto esgotado',
            message: `${p.name} está sem estoque.`,
            createdAt: Date.now() - 2000,
          });
        }
      });

      // Aviso de vencimento
      if (!isAdmin && trialStart) {
        const days30 = 30 * 86400000;
        const elapsed = Date.now() - trialStart;
        const remaining = Math.max(0, Math.ceil((days30 - elapsed) / 86400000));

        if (remaining <= 7 && remaining > 0) {
          const id = `trial-${remaining}d`;
          notifs.push({
            id, type: 'trial', read: readIds.has(id),
            title: 'Período se encerrando',
            message: `Faltam ${remaining} dia(s) para encerrar seu período. Fale com o suporte para continuar.`,
            createdAt: Date.now() - 500,
          });
        }
      }

      setNotifications(notifs.sort((a, b) => b.createdAt - a.createdAt));
    };

    const u1 = subscribeCollection<Product>(productsRef(user.uid), p => { products = p; build(); });
    const u2 = subscribeCollection<Lote>(lotesRef(user.uid), l => { lotes = l; build(); });

    getUserProfile(user.uid).then(profile => {
      trialStart = profile?.trialStart || null;
      build();
    });

    return () => { u1(); u2(); };
  }, [user]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const unread = notifications.filter(n => !n.read).length;

  const handleOpen = () => {
    setOpen(o => !o);
    // Marca todas como lidas ao abrir
    if (!open) {
      markRead(notifications.map(n => n.id));
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }
  };

  return (
    <div className="relative">
      <button onClick={handleOpen}
        className="w-9 h-9 rounded-xl bg-[var(--bg-main)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors relative">
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-black rounded-full flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div ref={panelRef}
          className="absolute top-full right-0 mt-2 w-80 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
            <p className="text-sm font-black text-[var(--text-main)]">Notificações</p>
            <button onClick={() => setOpen(false)} className="text-[var(--text-muted)] hover:text-[var(--text-main)]">
              <X size={14} />
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center px-4">
              <Bell size={22} className="text-[var(--text-muted)] mb-2" />
              <p className="text-sm font-bold text-[var(--text-main)]">Nada por aqui</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Quando houver avisos de estoque ou plano, aparecerão aqui.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] max-h-80 overflow-y-auto">
              {notifications.map(n => (
                <div key={n.id} className={`flex items-start gap-3 px-4 py-3 transition-colors ${n.read ? '' : 'bg-[#3b82f6]/5'}`}>
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5 ${n.type === 'stock' ? 'bg-amber-500/10 text-amber-500' : 'bg-[#3b82f6]/10 text-[#3b82f6]'}`}>
                    {n.type === 'stock' ? <Package size={14} /> : <Clock size={14} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[var(--text-main)]">{n.title}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">{n.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
