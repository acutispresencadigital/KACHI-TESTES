import { useEffect, useState } from 'react';
import { Target, DollarSign, TrendingUp, Clock, Zap, RotateCcw, BarChart3, PieChart, Building2, Lock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, salesRef, lotesRef, productsRef } from '../lib/db';
import { Sale, Lote, Product, PlanTier, lucroLiquido, margemLucro, estoqueRestante } from '../lib/types';
import { getPlanLimits } from '../lib/plan';

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [allSales, setAllSales] = useState<Sale[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [plan, setPlan] = useState<PlanTier>('start');

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeCollection<Sale>(salesRef(user.uid), setAllSales);
    const u2 = subscribeCollection<Lote>(lotesRef(user.uid), setLotes);
    const u3 = subscribeCollection<Product>(productsRef(user.uid), setProducts);
    getUserProfile(user.uid).then(profile => setPlan(profile?.plan || 'start'));
    return () => { u1(); u2(); u3(); };
  }, [user]);

  const activeProductIds = new Set(products.map(p => p.id));
  const activeLotes = lotes.filter(l => activeProductIds.has(l.productId));

  // Vendas canceladas têm impacto zero em todas as métricas de Analytics
  const sales = allSales.filter(s => s.status !== 'Cancelado');

  const limits = getPlanLimits(user?.email, plan);

  const totalUnidades = sales.reduce((a, s) => a + s.quantity, 0);
  const faturamento = sales.reduce((a, s) => a + s.sellPrice * s.quantity, 0);
  const lucroTotal = sales.reduce((a, s) => a + lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity, 0);

  const ticketMedio = sales.length > 0 ? faturamento / sales.length : 0;
  const lucroMedio = totalUnidades > 0 ? lucroTotal / totalUnidades : 0;
  // Margem de Lucro = lucro sobre faturamento (diferente do Markup, que é lucro sobre custo)
  const margemGlobal = margemLucro(faturamento, faturamento - lucroTotal);

  // Tempo médio de giro: data da venda - data de compra do lote
  const tempoMedio = (() => {
    const diffs = sales.map(s => {
      const lote = activeLotes.find(l => l.id === s.loteId);
      if (!lote || !lote.buyDate || !s.saleDate) return null;
      return (new Date(s.saleDate).getTime() - new Date(lote.buyDate).getTime()) / 86400000;
    }).filter((d): d is number => d !== null && d >= 0);
    if (diffs.length === 0) return 0;
    return Math.round(diffs.reduce((a, d) => a + d, 0) / diffs.length);
  })();

  // Vendas mais rápidas
  const vendasRapidas = sales
    .map(s => {
      const lote = activeLotes.find(l => l.id === s.loteId);
      if (!lote || !lote.buyDate || !s.saleDate) return null;
      const dias = Math.round((new Date(s.saleDate).getTime() - new Date(lote.buyDate).getTime()) / 86400000);
      return { name: s.productName, dias, lucro: lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity };
    })
    .filter((v): v is { name: string; dias: number; lucro: number } => v !== null && v.dias >= 0)
    .sort((a, b) => a.dias - b.dias)
    .slice(0, 5);

  // Lotes parados (estoque com idade, usando buyDate) — só de produtos ativos
  const now = Date.now();
  const lotesParados = activeLotes
    .filter(l => estoqueRestante(l) > 0)
    .map(l => ({
      name: l.productName,
      dias: Math.round((now - new Date(l.buyDate).getTime()) / 86400000),
      restante: estoqueRestante(l),
      valor: estoqueRestante(l) * l.buyPrice,
    }))
    .sort((a, b) => b.dias - a.dias)
    .slice(0, 5);

  const valorParadoTotal = activeLotes
    .filter(l => estoqueRestante(l) > 0 && (now - new Date(l.buyDate).getTime()) > 30 * 86400000)
    .reduce((a, l) => a + estoqueRestante(l) * l.buyPrice, 0);

  // Rentabilidade por produto
  const rentabilidade = Object.values(
    sales.reduce((acc: Record<string, { name: string; lucro: number; qtd: number }>, s) => {
      if (!acc[s.productName]) acc[s.productName] = { name: s.productName, lucro: 0, qtd: 0 };
      acc[s.productName].lucro += lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity;
      acc[s.productName].qtd += s.quantity;
      return acc;
    }, {})
  ).sort((a: any, b: any) => b.lucro - a.lucro).slice(0, 8);

  // Performance por plataforma
  const byPlatform = Object.values(
    sales.reduce((acc: Record<string, { name: string; fat: number; lucro: number }>, s) => {
      if (!acc[s.platform]) acc[s.platform] = { name: s.platform, fat: 0, lucro: 0 };
      acc[s.platform].fat += s.sellPrice * s.quantity;
      acc[s.platform].lucro += lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity;
      return acc;
    }, {})
  ).sort((a: any, b: any) => b.fat - a.fat);

  // Lucro por fornecedor — cruza Sale.loteId -> Lote.supplierName — Premium
  const bySupplier = Object.values(
    sales.reduce((acc: Record<string, { name: string; lucro: number; fat: number; qtd: number }>, s) => {
      const lote = activeLotes.find(l => l.id === s.loteId);
      const supplierName = lote?.supplierName || 'Sem fornecedor';
      if (!acc[supplierName]) acc[supplierName] = { name: supplierName, lucro: 0, fat: 0, qtd: 0 };
      acc[supplierName].lucro += lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity;
      acc[supplierName].fat += s.sellPrice * s.quantity;
      acc[supplierName].qtd += s.quantity;
      return acc;
    }, {})
  ).sort((a: any, b: any) => b.lucro - a.lucro);

  const COLORS = ['#3483fa', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#f97316', '#84cc16'];

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-black text-[var(--text-main)]">
          Analytics <span className="text-[#3b82f6]">&</span> Insights
        </h1>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">Visão estratégica e inteligência de dados.</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Ticket médio', value: fmt(ticketMedio), icon: Target, color: 'text-[#3b82f6] bg-[#3b82f6]/10' },
          { label: 'Lucro médio/unidade', value: fmt(lucroMedio), icon: DollarSign, color: 'text-emerald-500 bg-emerald-500/10' },
          { label: 'Margem de lucro', value: `${margemGlobal.toFixed(1)}%`, icon: TrendingUp, color: 'text-amber-500 bg-amber-500/10' },
          { label: 'Tempo médio giro', value: `${tempoMedio} dias`, icon: Clock, color: 'text-purple-500 bg-purple-500/10' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">{label}</p>
              <p className="text-xl font-black text-[var(--text-main)]">{value}</p>
            </div>
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0 ${color}`}>
              <Icon size={20} />
            </div>
          </div>
        ))}
      </div>

      {/* Insights + Giro */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <Zap size={18} className="text-[#facc15]" />
            <h3 className="font-black text-[var(--text-main)]">Insights Inteligentes</h3>
          </div>
          {sales.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Registre mais vendas para gerar insights.</p>
          ) : (
            <div className="space-y-3">
              {margemGlobal < 20 && (
                <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                  <p className="text-xs font-bold text-amber-500">⚠️ Margem de lucro baixa — {margemGlobal.toFixed(1)}%</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Considere aumentar o preço de venda ou negociar melhor na compra.</p>
                </div>
              )}
              {valorParadoTotal > 0 && (
                <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl">
                  <p className="text-xs font-bold text-red-500">🔴 {fmt(valorParadoTotal)} parados há mais de 30 dias</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Lote mais antigo: {lotesParados[0]?.name} ({lotesParados[0]?.dias}d)</p>
                </div>
              )}
              {margemGlobal >= 20 && (
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                  <p className="text-xs font-bold text-emerald-500">✅ Margem de lucro saudável — {margemGlobal.toFixed(1)}%</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Sua lucratividade está acima de 20%. Continue assim!</p>
                </div>
              )}
              {ticketMedio > 0 && (
                <div className="p-3.5 bg-[#3b82f6]/10 border border-[#3b82f6]/20 rounded-xl">
                  <p className="text-xs font-bold text-[#3b82f6]">💡 Ticket médio: {fmt(ticketMedio)}</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Baseado em {sales.length} venda(s), {totalUnidades} unidade(s) no total.</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-4">
            <RotateCcw size={18} className="text-[#3b82f6]" />
            <h3 className="font-black text-[var(--text-main)]">Giro de Estoque</h3>
          </div>
          <div className="space-y-4">
            <div>
              <p className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Vendas mais rápidas</p>
              {vendasRapidas.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">Nenhuma venda ainda.</p>
              ) : vendasRapidas.map((v, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
                  <p className="text-sm font-bold text-[var(--text-main)] truncate flex-1">{v.name}</p>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="text-xs text-[var(--text-muted)]">{v.dias}d</span>
                    <span className="text-xs font-bold text-emerald-500">{fmt(v.lucro)}</span>
                  </div>
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Lotes parados (em estoque)</p>
              {lotesParados.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">Nenhum lote em estoque.</p>
              ) : lotesParados.map((p, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-[var(--border)] last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[var(--text-main)] truncate">{p.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{p.restante} unid. · {fmt(p.valor)}</p>
                  </div>
                  <span className={`text-xs font-bold flex-shrink-0 ${p.dias > 30 ? 'text-red-500' : 'text-amber-500'}`}>{p.dias} dias</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-5">
            <BarChart3 size={18} className="text-[#3b82f6]" />
            <h3 className="font-black text-[var(--text-main)]">Rentabilidade por Produto</h3>
          </div>
          {rentabilidade.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhum dado disponível.</p>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={rentabilidade} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} tickFormatter={v => `R$${v}`} />
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10, fontSize: 12 }} formatter={(v: number) => [fmt(v), 'Lucro']} />
                <Bar dataKey="lucro" radius={[6, 6, 0, 0]}>
                  {rentabilidade.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-5">
            <PieChart size={18} className="text-[#3b82f6]" />
            <h3 className="font-black text-[var(--text-main)]">Performance por Plataforma</h3>
          </div>
          {byPlatform.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhum dado disponível.</p>
          ) : (
            <div className="space-y-3">
              {byPlatform.map((p: any, i) => (
                <div key={p.name} className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                  <p className="text-sm font-bold text-[var(--text-main)] flex-1">{p.name}</p>
                  <div className="text-right">
                    <p className="text-xs font-bold text-[var(--text-main)]">{fmt(p.fat)}</p>
                    <p className="text-xs text-emerald-500">{fmt(p.lucro)} lucro</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Lucro por Fornecedor — Premium */}
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 lg:col-span-2">
          <div className="flex items-center gap-2 mb-5">
            <Building2 size={18} className="text-[#3b82f6]" />
            <h3 className="font-black text-[var(--text-main)]">Lucro por Fornecedor</h3>
          </div>
          {!limits.hasSuppliers ? (
            <div className="flex flex-col items-center text-center py-6">
              <p className="text-sm text-[var(--text-muted)] max-w-md">
                Vincule fornecedores aos seus lotes (na página Produtos) e veja aqui qual fornecedor te traz mais lucro.
              </p>
              <span className="mt-3 px-4 py-2 bg-[#facc15] text-[#07070f] rounded-xl text-xs font-black flex items-center gap-1.5">
                <Lock size={12} /> Disponível no plano Premium
              </span>
            </div>
          ) : bySupplier.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhuma venda registrada ainda.</p>
          ) : (
            <div className="space-y-3">
              {bySupplier.map((s: any, i) => (
                <div key={s.name} className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[var(--text-main)] truncate">{s.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{s.qtd} unid. vendidas · {fmt(s.fat)} faturado</p>
                  </div>
                  <p className={`text-sm font-black flex-shrink-0 ${s.lucro >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{fmt(s.lucro)}</p>
                </div>
              ))}
              {bySupplier.some((s: any) => s.name === 'Sem fornecedor') && (
                <p className="text-xs text-[var(--text-muted)] pt-1">"Sem fornecedor" agrupa vendas de lotes sem fornecedor vinculado.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
