import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DollarSign, TrendingUp, TrendingDown, Wallet, Percent, Package,
  ShoppingCart, AlertTriangle, Receipt, CreditCard, Settings2, X, Check
} from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, lotesRef, salesRef, productsRef, expensesRef } from '../lib/db';
import { Lote, Sale, Product, Expense, PlanTier, lucroLiquido, estoqueRestante } from '../lib/types';
import { getPlanLimits } from '../lib/plan';
import { PeriodSelector, CustomRange } from '../components/PeriodSelector';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(d: string) {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

type PeriodKey = 'hoje' | '7d' | '30d' | 'mes' | 'custom';

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: 'hoje', label: 'Hoje' },
  { key: '7d', label: '7 dias' },
  { key: '30d', label: '30 dias' },
  { key: 'mes', label: 'Este mês' },
];

// ── Cards configuráveis ──────────────────────────────────
const CARD_DEFS = [
  { key: 'totalVendas', label: 'Total em vendas' },
  { key: 'custosProdutos', label: 'Custo dos produtos vendidos' },
  { key: 'taxas', label: 'Taxas de pagamento' },
  { key: 'gastos', label: 'Gastos operacionais' },
  { key: 'lucroLiquido', label: 'Lucro líquido' },
  { key: 'margem', label: 'Margem de lucro' },
  { key: 'valorEstoque', label: 'Valor em estoque (custo)' },
  { key: 'lucroEstoque', label: 'Lucro estimado no estoque' },
  { key: 'contasReceber', label: 'Contas a receber (pendente)' },
] as const;

type CardKey = typeof CARD_DEFS[number]['key'];
type VisibleCards = Record<CardKey, boolean>;

const DEFAULT_VISIBLE: VisibleCards = {
  totalVendas: true,
  custosProdutos: true,
  taxas: true,
  gastos: true,
  lucroLiquido: true,
  margem: true,
  valorEstoque: true,
  lucroEstoque: true,
  contasReceber: true,
};

function loadVisibleCards(): VisibleCards {
  try {
    const raw = localStorage.getItem('kachi-dashboard-cards');
    if (!raw) return DEFAULT_VISIBLE;
    return { ...DEFAULT_VISIBLE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_VISIBLE;
  }
}

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [period, setPeriod] = useState<PeriodKey>('7d');
  const [customRange, setCustomRange] = useState<CustomRange | null>(null);
  const [visibleCards, setVisibleCards] = useState<VisibleCards>(loadVisibleCards);
  const [showCardMenu, setShowCardMenu] = useState(false);
  const [plan, setPlan] = useState<PlanTier>('start');

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Usuário';

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeCollection<Lote>(lotesRef(user.uid), setLotes);
    const u2 = subscribeCollection<Sale>(salesRef(user.uid), setSales);
    const u3 = subscribeCollection<Product>(productsRef(user.uid), setProducts);
    const u4 = subscribeCollection<Expense>(expensesRef(user.uid), setExpenses);
    getUserProfile(user.uid).then(profile => setPlan(profile?.plan || 'start'));
    return () => { u1(); u2(); u3(); u4(); };
  }, [user]);

  useEffect(() => {
    localStorage.setItem('kachi-dashboard-cards', JSON.stringify(visibleCards));
  }, [visibleCards]);

  // ── 1. Filtro de data dinâmico ───────────────────────────
  const { startDate, endDate } = (() => {
    if (period === 'custom' && customRange) {
      return { startDate: new Date(customRange.start), endDate: new Date(customRange.end) };
    }
    const now = new Date();
    const end = new Date(now); end.setHours(23, 59, 59, 999);
    let start = new Date(now); start.setHours(0, 0, 0, 0);

    if (period === '7d') start.setDate(start.getDate() - 6);
    else if (period === '30d') start.setDate(start.getDate() - 29);
    else if (period === 'mes') start.setDate(1);
    // 'hoje' já está correto

    return { startDate: start, endDate: end };
  })();

  const inRange = (dateStr: string) => {
    const t = new Date(dateStr).getTime();
    return t >= startDate.getTime() && t <= endDate.getTime();
  };

  const salesInPeriod = sales.filter(s => inRange(s.saleDate) && s.status !== 'Cancelado');
  const expensesInPeriod = expenses.filter(e => inRange(e.date));

  // ── 2. Cálculos das métricas (fórmulas exatas) ───────────
  const totalVendas = salesInPeriod.reduce((a, s) => a + s.sellPrice * s.quantity, 0);
  const custosProdutos = salesInPeriod.reduce((a, s) => a + s.buyPrice * s.quantity, 0);
  const taxas = salesInPeriod.reduce((a, s) => a + (s.sellPrice * s.quantity) * ((s.feePercent || 0) / 100), 0);
  const gastosOperacionais = expensesInPeriod.reduce((a, e) => a + e.amount, 0);
  const lucroLiquidoTotal = totalVendas - custosProdutos - taxas - gastosOperacionais;
  const margemGlobal = totalVendas > 0 ? (lucroLiquidoTotal / totalVendas) * 100 : 0;
  const qtdVendida = salesInPeriod.reduce((a, s) => a + s.quantity, 0);

  // ── 3. Indicadores de capital (independentes de data) ───
  const activeProductIds = new Set(products.map(p => p.id));
  const activeLotes = lotes.filter(l => activeProductIds.has(l.productId));
  const valorEstoque = activeLotes.reduce((a, l) => a + estoqueRestante(l) * l.buyPrice, 0);
  const lucroEstoque = activeLotes.reduce((a, l) => a + estoqueRestante(l) * (l.sellPrice - l.buyPrice), 0);
  const limits = getPlanLimits(user?.email, plan);
  const totalContasAReceber = limits.advancedFinance
    ? sales
        .filter(s => s.status !== 'Cancelado')
        .flatMap(s => s.installments || [])
        .filter(i => i.status === 'pendente')
        .reduce((a, i) => a + i.amount, 0)
    : 0;

  // Cards visíveis ao plano do usuário (Contas a Receber é Premium)
  const availableCardDefs = CARD_DEFS.filter(c => c.key !== 'contasReceber' || limits.advancedFinance);

  // ── 5. Vendas recentes (últimas 5) ────────────────────────
  const vendasRecentes = [...sales].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);

  // ── Estoque baixo: agrupa estoque restante por produto e compara com minStock ──
  const estoquePorProduto = activeLotes.reduce((acc: Record<string, number>, l) => {
    acc[l.productId] = (acc[l.productId] || 0) + estoqueRestante(l);
    return acc;
  }, {});
  const estoqueBaixo = products
    .filter(p => p.minStock > 0 && (estoquePorProduto[p.id] || 0) <= p.minStock)
    .map(p => ({ ...p, restante: estoquePorProduto[p.id] || 0 }))
    .sort((a, b) => a.restante - b.restante);

  const toggleCard = (key: CardKey) => setVisibleCards(prev => ({ ...prev, [key]: !prev[key] }));

  const CARD_RENDER: Record<CardKey, { value: string; icon: any; color: string }> = {
    totalVendas: { value: fmt(totalVendas), icon: DollarSign, color: 'text-[#3b82f6] bg-[#3b82f6]/10' },
    custosProdutos: { value: fmt(custosProdutos), icon: Package, color: 'text-amber-500 bg-amber-500/10' },
    taxas: { value: fmt(taxas), icon: CreditCard, color: 'text-orange-500 bg-orange-500/10' },
    gastos: { value: fmt(gastosOperacionais), icon: Receipt, color: 'text-red-500 bg-red-500/10' },
    lucroLiquido: { value: fmt(lucroLiquidoTotal), icon: lucroLiquidoTotal >= 0 ? TrendingUp : TrendingDown, color: lucroLiquidoTotal >= 0 ? 'text-emerald-500 bg-emerald-500/10' : 'text-red-500 bg-red-500/10' },
    margem: { value: `${margemGlobal.toFixed(1)}%`, icon: Percent, color: 'text-purple-500 bg-purple-500/10' },
    valorEstoque: { value: fmt(valorEstoque), icon: Wallet, color: 'text-blue-500 bg-blue-500/10' },
    lucroEstoque: { value: fmt(lucroEstoque), icon: TrendingUp, color: 'text-emerald-500 bg-emerald-500/10' },
    contasReceber: { value: fmt(totalContasAReceber), icon: Wallet, color: 'text-amber-500 bg-amber-500/10' },
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-widest mb-1">Visão Geral</p>
          <h1 className="text-2xl sm:text-4xl font-black text-[var(--text-main)] tracking-tight">
            {greeting()}, <span className="text-[#3b82f6]">{displayName}</span> 👋
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            No período selecionado: <strong className="text-[var(--text-main)]">{fmt(totalVendas)}</strong> em vendas
            {qtdVendida > 0 && <> ({qtdVendida} unid.)</>}, sobrou <strong className={lucroLiquidoTotal >= 0 ? 'text-emerald-500' : 'text-red-500'}>{fmt(lucroLiquidoTotal)}</strong> de lucro líquido.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Filtro de período */}
          <PeriodSelector
            options={PERIODS}
            activeKey={period}
            onSelect={setPeriod}
            customRange={customRange}
            onCustomRange={range => { setCustomRange(range); if (range) setPeriod('custom'); }}
          />

          {/* Customizar cards */}
          <div className="relative">
            <button onClick={() => setShowCardMenu(s => !s)} className="w-9 h-9 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
              <Settings2 size={16} />
            </button>
            {showCardMenu && (
              <div className="absolute right-0 top-11 z-20 w-64 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-xl p-3">
                <div className="flex items-center justify-between mb-2 px-1">
                  <p className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest">Cards visíveis</p>
                  <button onClick={() => setShowCardMenu(false)} className="text-[var(--text-muted)] hover:text-[var(--text-main)]"><X size={14} /></button>
                </div>
                <div className="space-y-1">
                  {availableCardDefs.map(c => (
                    <button key={c.key} onClick={() => toggleCard(c.key)} className="w-full flex items-center justify-between px-2 py-2 rounded-lg hover:bg-[var(--bg-main)] transition-colors text-left">
                      <span className="text-sm text-[var(--text-main)]">{c.label}</span>
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 ${visibleCards[c.key] ? 'bg-[#3b82f6] border-[#3b82f6]' : 'border-[var(--border-strong)]'}`}>
                        {visibleCards[c.key] && <Check size={12} className="text-white" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {availableCardDefs.filter(c => visibleCards[c.key]).map(c => {
          const { value, icon: Icon, color } = CARD_RENDER[c.key];
          return (
            <div key={c.key} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 sm:p-5">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${color}`}><Icon size={18} /></div>
              <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">{c.label}</p>
              <p className="text-lg sm:text-xl font-black text-[var(--text-main)]">{value}</p>
            </div>
          );
        })}
      </div>

      {/* Vendas recentes + Estoque baixo */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Vendas recentes */}
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <ShoppingCart size={18} className="text-[#3b82f6]" />
            <h2 className="text-lg font-black text-[var(--text-main)]">Vendas Recentes</h2>
          </div>
          {vendasRecentes.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhuma venda registrada ainda.</p>
          ) : (
            <div className="space-y-2">
              {vendasRecentes.map(s => {
                const lucro = lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity;
                return (
                  <div key={s.id} className="flex items-center justify-between p-3 bg-[var(--bg-main)] rounded-xl">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--text-main)] truncate">{s.productName} {s.quantity > 1 && `(${s.quantity}x)`}</p>
                      <p className="text-xs text-[var(--text-muted)]">{fmtDate(s.saleDate)} · {s.platform}{s.clientName ? ` · ${s.clientName}` : ''}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-[var(--text-main)]">{fmt(s.sellPrice * s.quantity)}</p>
                      <p className={`text-xs font-semibold ${lucro >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{fmt(lucro)} líquido</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button onClick={() => navigate('/vendas')} className="w-full mt-3 py-2.5 border border-[var(--border)] rounded-xl text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all">
            Ver todas as vendas
          </button>
        </div>

        {/* Estoque baixo */}
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={18} className="text-amber-500" />
            <h2 className="text-lg font-black text-[var(--text-main)]">Estoque Baixo</h2>
          </div>
          {estoqueBaixo.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhum produto abaixo do estoque mínimo. 🎉</p>
          ) : (
            <div className="space-y-2">
              {estoqueBaixo.map(p => (
                <div key={p.id} className="flex items-center justify-between p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[var(--text-main)] truncate">{p.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">Mínimo configurado: {p.minStock} unid.</p>
                  </div>
                  <span className={`text-sm font-black flex-shrink-0 ${p.restante === 0 ? 'text-red-500' : 'text-amber-500'}`}>
                    {p.restante} restante{p.restante !== 1 ? 's' : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
          <button onClick={() => navigate('/produtos')} className="w-full mt-3 py-2.5 border border-[var(--border)] rounded-xl text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all">
            Ver produtos e lotes
          </button>
        </div>
      </div>
    </div>
  );
}
