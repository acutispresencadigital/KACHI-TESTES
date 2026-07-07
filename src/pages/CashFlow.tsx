import { useEffect, useState } from 'react';
import { ArrowDownCircle, ArrowUpCircle, Wallet, Lock, Receipt, Package, CreditCard, ShoppingCart, HandCoins } from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, salesRef, lotesRef, expensesRef, productsRef } from '../lib/db';
import { Sale, Lote, Expense, Product, PlanTier } from '../lib/types';
import { getPlanLimits } from '../lib/plan';
import { PeriodSelector, CustomRange } from '../components/PeriodSelector';

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(d: string) {
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

type Period = 'hoje' | '7d' | '30d' | 'mes' | 'total' | 'custom';

type MovementType = 'entrada' | 'saida';

interface Movement {
  date: string; // YYYY-MM-DD
  type: MovementType;
  description: string;
  category: string;
  value: number;
}

const CATEGORY_ICONS: Record<string, any> = {
  'Venda': ShoppingCart,
  'Conta a receber': HandCoins,
  'Taxas de pagamento': CreditCard,
  'Compra de estoque': Package,
};

export default function CashFlowPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [plan, setPlan] = useState<PlanTier>('start');
  const [planLoaded, setPlanLoaded] = useState(false);
  const [period, setPeriod] = useState<Period>('30d');
  const [customRange, setCustomRange] = useState<CustomRange | null>(null);

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeCollection<Sale>(salesRef(user.uid), setSales);
    const u2 = subscribeCollection<Lote>(lotesRef(user.uid), setLotes);
    const u3 = subscribeCollection<Expense>(expensesRef(user.uid), setExpenses);
    const u4 = subscribeCollection<Product>(productsRef(user.uid), setProducts);
    getUserProfile(user.uid).then(profile => { setPlan(profile?.plan || 'start'); setPlanLoaded(true); });
    return () => { u1(); u2(); u3(); u4(); };
  }, [user]);

  const limits = getPlanLimits(user?.email, plan);

  const now = Date.now();
  const getStart = (): number => {
    if (period === 'custom' && customRange) return customRange.start;
    if (period === 'hoje') { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
    if (period === '7d') return now - 7 * 86400000;
    if (period === '30d') return now - 30 * 86400000;
    if (period === 'mes') { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d.getTime(); }
    return 0;
  };
  const getEnd = (): number => {
    if (period === 'custom' && customRange) return customRange.end;
    return now;
  };

  // ── Monta todas as movimentações de caixa ─────────────────
  const movements: Movement[] = [];

  sales.filter(s => s.status !== 'Cancelado').forEach(s => {
    if (s.paymentStatus === 'pendente' && s.installments && s.installments.length > 0) {
      // Venda a prazo: cada parcela paga é uma entrada na data do pagamento
      s.installments.filter(i => i.status === 'pago' && i.paidAt).forEach(i => {
        movements.push({
          date: new Date(i.paidAt!).toISOString().split('T')[0],
          type: 'entrada',
          description: `Recebimento ${i.number}/${i.total} — ${s.productName}`,
          category: 'Conta a receber',
          value: i.amount,
        });
      });
    } else {
      // Venda à vista: entrada na data da venda
      const total = s.sellPrice * s.quantity;
      movements.push({
        date: s.saleDate,
        type: 'entrada',
        description: `Venda: ${s.productName}${s.quantity > 1 ? ` (${s.quantity}x)` : ''}`,
        category: 'Venda',
        value: total,
      });
      const fee = total * ((s.feePercent || 0) / 100);
      if (fee > 0) {
        movements.push({
          date: s.saleDate,
          type: 'saida',
          description: `Taxa ${s.paymentMethodName || ''} — ${s.productName}`,
          category: 'Taxas de pagamento',
          value: fee,
        });
      }
    }
  });

  const activeProductIds = new Set(products.map(p => p.id));

  lotes.filter(l => activeProductIds.has(l.productId)).forEach(l => {
    movements.push({
      date: l.buyDate,
      type: 'saida',
      description: `Compra de estoque: ${l.productName} (${l.quantity}x)`,
      category: 'Compra de estoque',
      value: l.buyPrice * l.quantity,
    });
  });

  expenses.forEach(e => {
    movements.push({
      date: e.date,
      type: 'saida',
      description: e.description,
      category: e.category,
      value: e.amount,
    });
  });

  const start = getStart();
  const end = getEnd();
  const filtered = movements
    .filter(m => { const t = new Date(m.date).getTime(); return t >= start && t <= end; })
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalEntradas = filtered.filter(m => m.type === 'entrada').reduce((a, m) => a + m.value, 0);
  const totalSaidas = filtered.filter(m => m.type === 'saida').reduce((a, m) => a + m.value, 0);
  const saldo = totalEntradas - totalSaidas;

  // Breakdown por categoria
  const breakdown = (type: MovementType) => {
    const map: Record<string, number> = {};
    filtered.filter(m => m.type === type).forEach(m => { map[m.category] = (map[m.category] || 0) + m.value; });
    const total = type === 'entrada' ? totalEntradas : totalSaidas;
    return Object.entries(map)
      .map(([category, value]) => ({ category, value, pct: total > 0 ? (value / total) * 100 : 0 }))
      .sort((a, b) => b.value - a.value);
  };
  const entradasBreakdown = breakdown('entrada');
  const saidasBreakdown = breakdown('saida');

  const PERIODS: { key: Period; label: string }[] = [
    { key: 'hoje', label: 'Hoje' },
    { key: '7d', label: 'Últimos 7 dias' },
    { key: '30d', label: 'Últimos 30 dias' },
    { key: 'mes', label: 'Mês Atual' },
    { key: 'total', label: 'Total' },
  ];

  if (!planLoaded) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-3 border-[#3b82f6]/30 border-t-[#3b82f6] rounded-full animate-spin" />
      </div>
    );
  }

  if (!limits.advancedFinance) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-10 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
            <Wallet size={24} className="text-[var(--text-muted)]" />
          </div>
          <h3 className="font-black text-[var(--text-main)] flex items-center gap-2">
            <Lock size={14} className="text-[var(--text-muted)]" /> Fluxo de Caixa
          </h3>
          <p className="text-sm text-[var(--text-muted)] mt-2 max-w-md">
            Veja todo o dinheiro que entra e sai do seu negócio em um só lugar: vendas recebidas, parcelas recebidas, compras de estoque e gastos operacionais — com saldo do período.
          </p>
          <span className="mt-4 px-4 py-2 bg-[#facc15] text-[#07070f] rounded-xl text-xs font-black">Disponível no plano Premium</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-main)]">Fluxo de Caixa</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">Entradas e saídas reais do seu negócio, consolidadas.</p>
        </div>
        <PeriodSelector
          options={PERIODS}
          activeKey={period}
          onSelect={setPeriod}
          customRange={customRange}
          onCustomRange={range => { setCustomRange(range); if (range) setPeriod('custom'); }}
        />
      </div>

      {/* Resumo */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">Entradas</p>
            <p className="text-xl font-black text-emerald-500">{fmt(totalEntradas)}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center"><ArrowUpCircle size={20} /></div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">Saídas</p>
            <p className="text-xl font-black text-red-500">{fmt(totalSaidas)}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center"><ArrowDownCircle size={20} /></div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">Saldo do período</p>
            <p className={`text-xl font-black ${saldo >= 0 ? 'text-[var(--text-main)]' : 'text-red-500'}`}>{fmt(saldo)}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#3b82f6]/10 text-[#3b82f6] flex items-center justify-center"><Wallet size={20} /></div>
        </div>
      </div>

      {/* Breakdown por categoria */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <ArrowUpCircle size={18} className="text-emerald-500" />
            <h3 className="font-black text-[var(--text-main)]">Entradas por categoria</h3>
          </div>
          {entradasBreakdown.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhuma entrada no período.</p>
          ) : (
            <div className="space-y-3">
              {entradasBreakdown.map(b => {
                const Icon = CATEGORY_ICONS[b.category] || ArrowUpCircle;
                return (
                  <div key={b.category} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center flex-shrink-0"><Icon size={14} /></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--text-main)] truncate">{b.category}</p>
                      <div className="w-full h-1.5 bg-[var(--bg-main)] rounded-full overflow-hidden mt-1">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${b.pct}%` }} />
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-black text-[var(--text-main)]">{fmt(b.value)}</p>
                      <p className="text-xs text-[var(--text-muted)]">{b.pct.toFixed(0)}%</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <ArrowDownCircle size={18} className="text-red-500" />
            <h3 className="font-black text-[var(--text-main)]">Saídas por categoria</h3>
          </div>
          {saidasBreakdown.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhuma saída no período.</p>
          ) : (
            <div className="space-y-3">
              {saidasBreakdown.map(b => {
                const Icon = CATEGORY_ICONS[b.category] || Receipt;
                return (
                  <div key={b.category} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-red-500/10 text-red-500 flex items-center justify-center flex-shrink-0"><Icon size={14} /></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--text-main)] truncate">{b.category}</p>
                      <div className="w-full h-1.5 bg-[var(--bg-main)] rounded-full overflow-hidden mt-1">
                        <div className="h-full bg-red-500 rounded-full" style={{ width: `${b.pct}%` }} />
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-black text-[var(--text-main)]">{fmt(b.value)}</p>
                      <p className="text-xs text-[var(--text-muted)]">{b.pct.toFixed(0)}%</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Movimentações */}
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--border)]">
          <h3 className="font-black text-[var(--text-main)]">Movimentações</h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{filtered.length} movimento(s) no período.</p>
        </div>
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm text-[var(--text-muted)]">Nenhuma movimentação no período selecionado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  {['Data', 'Descrição', 'Categoria', 'Tipo', 'Valor'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((m, i) => (
                  <tr key={i} className="hover:bg-[var(--bg-main)] transition-colors">
                    <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{fmtDate(m.date)}</td>
                    <td className="px-4 py-3 text-sm font-bold text-[var(--text-main)]">{m.description}</td>
                    <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{m.category}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${m.type === 'entrada' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
                        {m.type === 'entrada' ? 'Entrada' : 'Saída'}
                      </span>
                    </td>
                    <td className={`px-4 py-3 text-sm font-black ${m.type === 'entrada' ? 'text-emerald-500' : 'text-red-500'}`}>
                      {m.type === 'entrada' ? '+' : '-'} {fmt(m.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
