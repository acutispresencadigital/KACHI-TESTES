import { useEffect, useState } from 'react';
import { TrendingUp, DollarSign, ShoppingBag, Target, ShoppingCart, Search, Ban, Lock, X, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, lotesRef, salesRef, clientsRef, paymentMethodsRef, productsRef, registerSale, cancelSale, restoreSale, updateSale, deleteSale } from '../lib/db';
import { isProUser, getPlanLimits } from '../lib/plan';
import { Lote, Sale, Client, Product, PaymentMethod, PlanTier, Platform, SaleStatus, Installment, lucroUnitario, lucroLiquido, estoqueRestante } from '../lib/types';
import { PeriodSelector, CustomRange } from '../components/PeriodSelector';

const PLATFORMS: Platform[] = ['OLX', 'Shopee', 'Mercado Livre', 'Facebook Marketplace', 'Instagram', 'WhatsApp', 'Outro'];
const STATUSES: SaleStatus[] = ['Vendido', 'Enviado', 'Pendente', 'Cancelado'];
const STATUS_COLORS: Record<SaleStatus, string> = {
  Vendido: 'bg-emerald-500/10 text-emerald-500',
  Enviado: 'bg-blue-500/10 text-blue-500',
  Pendente: 'bg-amber-500/10 text-amber-500',
  Cancelado: 'bg-red-500/10 text-red-500',
};

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(d: string) {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

type Period = 'hoje' | 'ontem' | '7d' | '30d' | 'mes' | 'total' | 'custom';

const inputCls = "w-full px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all";
const labelCls = "block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1.5";

function Modal({ onClose, onSave, lotes, clients, paymentMethods, advancedFinance, initial }: {
  onClose: () => void;
  onSave: (data: { loteId: string; quantity: number; sellPrice: number; platform: Platform; status: SaleStatus; saleDate: string; clientId?: string; clientName?: string; paymentMethodId?: string; paymentMethodName?: string; feePercent?: number; notes?: string; paymentStatus?: 'pago' | 'pendente'; installments?: Installment[] }) => Promise<void>;
  lotes: Lote[];
  clients: Client[];
  paymentMethods: PaymentMethod[];
  advancedFinance: boolean;
  initial?: Sale;
}) {
  const isEdit = !!initial;
  const [loteId, setLoteId] = useState(initial?.loteId || '');
  const [quantity, setQuantity] = useState(initial?.quantity || 1);
  const [platform, setPlatform] = useState<Platform>(initial?.platform || 'OLX');
  const [status, setStatus] = useState<SaleStatus>(initial?.status || 'Vendido');
  const [saleDate, setSaleDate] = useState(initial?.saleDate || new Date().toISOString().split('T')[0]);
  const [clientId, setClientId] = useState(initial?.clientId || '');
  const [paymentMethodId, setPaymentMethodId] = useState(initial?.paymentMethodId || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Contas a Receber (Premium)
  const [aReceber, setAReceber] = useState(false);
  const [numInstallments, setNumInstallments] = useState(1);
  const [firstDueDate, setFirstDueDate] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  });

  // Em modo edição: todos os lotes com estoque + o lote original (mesmo esgotado)
  const availableLotes = isEdit
    ? lotes.filter(l => estoqueRestante(l) > 0 || l.id === initial?.loteId)
    : lotes.filter(l => estoqueRestante(l) > 0);
  const selectedLote = availableLotes.find(l => l.id === loteId);
  // maxQty: se for o mesmo lote da venda original, devolve a qtd original ao calcular disponível
  const isSameLote = loteId === initial?.loteId;
  const maxQty = selectedLote
    ? (isEdit && isSameLote
        ? estoqueRestante(selectedLote) + (initial?.quantity || 0)
        : estoqueRestante(selectedLote))
    : 1;
  const selectedClient = clients.find(c => c.id === clientId);
  const selectedPM = paymentMethods.find(p => p.id === paymentMethodId);
  const feePercent = selectedPM?.feePercent ?? 0;
  const [sellPrice, setSellPrice] = useState(initial?.sellPrice || 0);

  // Atualiza preço de venda quando troca o lote, mas só se o usuário não editou ainda
  const [sellPriceTouched, setSellPriceTouched] = useState(isEdit);
  const effectiveSellPrice = sellPriceTouched ? sellPrice : (selectedLote?.sellPrice ?? 0);
  const totalVenda = effectiveSellPrice * quantity;

  const buildInstallments = (): Installment[] => {
    const n = Math.max(1, numInstallments);
    const base = Math.floor((totalVenda / n) * 100) / 100;
    const installments: Installment[] = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const isLast = i === n - 1;
      const amount = isLast ? Math.round((totalVenda - sum) * 100) / 100 : base;
      sum += amount;
      const due = new Date(firstDueDate);
      due.setMonth(due.getMonth() + i);
      installments.push({
        id: `${Date.now()}-${i}`,
        number: i + 1,
        total: n,
        amount,
        dueDate: due.toISOString().split('T')[0],
        status: 'pendente',
      });
    }
    return installments;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLote) return;
    if (quantity > maxQty) {
      setError(`Estoque insuficiente. Disponível: ${maxQty}`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        loteId, quantity, sellPrice: effectiveSellPrice, platform, status, saleDate,
        clientId: clientId || undefined,
        clientName: selectedClient?.name,
        paymentMethodId: paymentMethodId || undefined,
        paymentMethodName: selectedPM?.name,
        feePercent: paymentMethodId ? feePercent : 0,
        notes,
        paymentStatus: advancedFinance && aReceber ? 'pendente' : 'pago',
        installments: advancedFinance && aReceber ? buildInstallments() : undefined,
      });
    } catch (err: any) {
      setError(err?.message || 'Erro ao registrar venda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto scrollbar-thin">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <div>
            <h2 className="font-black text-[var(--text-main)]">{isEdit ? 'Editar Venda' : 'Registrar Nova Venda'}</h2>
            <p className="text-xs text-[var(--text-muted)]">{isEdit ? 'Altere os dados da venda.' : 'Selecione o lote e a quantidade vendida.'}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={labelCls}>Lote / Produto</label>
            <select required value={loteId} onChange={e => { setLoteId(e.target.value); setSellPriceTouched(false); }} className={inputCls}>
              <option value="">Selecionar lote...</option>
              {availableLotes.map(l => (
                <option key={l.id} value={l.id}>
                  {l.productName} — {fmt(l.sellPrice)} ({estoqueRestante(l)} disp. · {fmtDate(l.buyDate)})
                </option>
              ))}
            </select>
            {availableLotes.length === 0 && (
              <p className="text-xs text-amber-500 mt-1.5">Nenhum lote com estoque disponível. Cadastre um lote em Produtos.</p>
            )}
          </div>

          {selectedLote && (
            <div className="grid grid-cols-3 gap-3">
              <div className="px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">Disponível</p>
                <p className="text-sm font-black text-[var(--text-main)]">{maxQty} unid.</p>
              </div>
              <div className="px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">Lucro bruto unit.</p>
                <p className="text-sm font-black text-[var(--text-main)]">{fmt(lucroUnitario(effectiveSellPrice, selectedLote.buyPrice))}</p>
              </div>
              <div className="px-3 py-2.5 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">Lucro líquido total</p>
                <p className="text-sm font-black text-emerald-500">{fmt(lucroLiquido(effectiveSellPrice, selectedLote.buyPrice, feePercent) * quantity)}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Quantidade vendida</label>
              <input type="number" min="1" max={maxQty} required value={quantity} onChange={e => setQuantity(+e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Preço de venda (R$)</label>
              <input
                type="number" min="0" step="0.01"
                value={sellPriceTouched ? sellPrice : (selectedLote?.sellPrice ?? '')}
                onChange={e => { setSellPrice(+e.target.value); setSellPriceTouched(true); }}
                placeholder={selectedLote ? fmt(selectedLote.sellPrice) : '0,00'}
                className={inputCls}
              />
              {sellPriceTouched && selectedLote && effectiveSellPrice !== selectedLote.sellPrice && (
                <p className="text-[10px] text-amber-500 mt-1">
                  Padrão: {fmt(selectedLote.sellPrice)} · só esta venda
                </p>
              )}
            </div>
            <div>
              <label className={labelCls}>Data da venda</label>
              <input type="date" value={saleDate} onChange={e => setSaleDate(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Plataforma</label>
              <select value={platform} onChange={e => setPlatform(e.target.value as Platform)} className={inputCls}>
                {PLATFORMS.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as SaleStatus)} className={inputCls}>
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Cliente (opcional)</label>
              <select value={clientId} onChange={e => setClientId(e.target.value)} className={inputCls}>
                <option value="">Sem cliente vinculado</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Forma de pagamento</label>
              <select value={paymentMethodId} onChange={e => setPaymentMethodId(e.target.value)} className={inputCls}>
                <option value="">Não informado</option>
                {paymentMethods.map(pm => <option key={pm.id} value={pm.id}>{pm.name} {pm.feePercent > 0 ? `(taxa ${pm.feePercent}%)` : ''}</option>)}
              </select>
            </div>
          </div>

          {advancedFinance && (
            <div className="border border-[var(--border)] rounded-xl p-4 space-y-3">
              <button type="button" onClick={() => setAReceber(v => !v)}
                className="w-full flex items-center justify-between text-left">
                <div>
                  <p className="text-sm font-bold text-[var(--text-main)]">Venda a receber (parcelado)</p>
                  <p className="text-xs text-[var(--text-muted)]">{aReceber ? 'Gera parcelas com vencimento futuro em Contas a Receber.' : 'Desligado = recebido à vista normalmente.'}</p>
                </div>
                <div className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 ${aReceber ? 'bg-[#3b82f6]' : 'bg-[var(--bg-main)] border border-[var(--border-strong)]'}`}>
                  <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all shadow ${aReceber ? 'left-6' : 'left-1'}`} />
                </div>
              </button>

              {aReceber && (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className={labelCls}>Nº de parcelas</label>
                    <input type="number" min="1" max="12" value={numInstallments} onChange={e => setNumInstallments(Math.min(12, Math.max(1, +e.target.value)))} className={inputCls} />
                    <p className="text-xs text-[var(--text-muted)] mt-1.5">1 = pagamento único (1 vencimento).</p>
                  </div>
                  <div>
                    <label className={labelCls}>1º vencimento</label>
                    <input type="date" value={firstDueDate} onChange={e => setFirstDueDate(e.target.value)} className={inputCls} />
                  </div>
                  {totalVenda > 0 && (
                    <p className="col-span-2 text-xs text-[var(--text-muted)]">
                      {numInstallments}x de {fmt(Math.floor((totalVenda / numInstallments) * 100) / 100)} — total {fmt(totalVenda)}.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <label className={labelCls}>Observações</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Algum detalhe importante..." rows={2} className={inputCls + ' resize-none'} />
          </div>

          {error && <div className="p-3.5 bg-red-500/10 border border-red-500/20 rounded-xl text-red-500 text-xs font-semibold">{error}</div>}

          <button type="submit" disabled={(!isEdit && !selectedLote) || saving} className="w-full py-3.5 bg-[#3b82f6] text-white rounded-xl font-bold text-sm hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50">
            {saving ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Registrar Venda'}
          </button>
          <p className="text-center text-xs text-[var(--text-muted)]">O estoque do lote será reduzido automaticamente.</p>
        </form>
      </div>
    </div>
  );
}

export default function SalesPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [period, setPeriod] = useState<Period>('7d');
  const [customRange, setCustomRange] = useState<CustomRange | null>(null);
  const [filterPlatform, setFilterPlatform] = useState('Todas Plataformas');
  const [filterStatus, setFilterStatus] = useState('Todos Status');
  const [filterPaymentMethod, setFilterPaymentMethod] = useState('Todos Pagamentos');
  const [search, setSearch] = useState('');
  const [plan, setPlan] = useState<PlanTier>('start');
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Sale | null>(null);
  const [cancelling, setCancelling] = useState<Sale | null>(null);
  const [deleting, setDeleting] = useState<Sale | null>(null);

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeCollection<Sale>(salesRef(user.uid), setSales);
    const u2 = subscribeCollection<Lote>(lotesRef(user.uid), setLotes);
    const u3 = subscribeCollection<Client>(clientsRef(user.uid), setClients);
    const u4 = subscribeCollection<PaymentMethod>(paymentMethodsRef(user.uid), setPaymentMethods);
    const u5 = subscribeCollection<Product>(productsRef(user.uid), setProducts);
    getUserProfile(user.uid).then(profile => setPlan(profile?.plan || 'start'));
    return () => { u1(); u2(); u3(); u4(); u5(); };
  }, [user]);

  const isPro = isProUser(user?.email, plan);
  // Free: limita histórico a 7 dias. Períodos abaixo disso continuam liberados.
  const LOCKED_PERIODS: Period[] = ['30d', 'mes', 'total'];

  const now = Date.now();
  const getStart = (): number => {
    if (period === 'custom' && customRange) return customRange.start;
    if (period === 'hoje') { const d = new Date(); d.setHours(0,0,0,0); return d.getTime(); }
    if (period === 'ontem') { const d = new Date(); d.setDate(d.getDate()-1); d.setHours(0,0,0,0); return d.getTime(); }
    if (period === '7d') return now - 7*86400000;
    if (period === '30d') return now - 30*86400000;
    if (period === 'mes') { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); return d.getTime(); }
    return 0;
  };
  const getEnd = (): number => {
    if (period === 'custom' && customRange) return customRange.end;
    if (period === 'ontem') { const d = new Date(); d.setDate(d.getDate()-1); d.setHours(23,59,59,999); return d.getTime(); }
    return now;
  };

  // filteredForMetrics: aplica período — usado só nos cards de métricas
  const filteredForMetrics = sales.filter(s => {
    const t = new Date(s.saleDate).getTime();
    return t >= getStart() && t <= getEnd();
  });

  // filteredForTable: aplica todos os filtros exceto período para que botões de editar/cancelar
  // sempre apareçam independente do período selecionado
  const filtered = sales.filter(s => {
    const t = new Date(s.saleDate).getTime();
    const inPeriod = t >= getStart() && t <= getEnd();
    const matchP = filterPlatform === 'Todas Plataformas' || s.platform === filterPlatform;
    const matchS = filterStatus === 'Todos Status' || s.status === filterStatus;
    const matchPay = filterPaymentMethod === 'Todos Pagamentos' || s.paymentMethodName === filterPaymentMethod;
    const q = search.trim().toLowerCase();
    const matchSearch = !q || s.productName.toLowerCase().includes(q) || (s.clientName || '').toLowerCase().includes(q);
    return inPeriod && matchP && matchS && matchPay && matchSearch;
  });

  // Cálculos de caixa ignoram vendas Canceladas (impacto zero)
  const ativos = filteredForMetrics.filter(s => s.status !== 'Cancelado');
  const faturamento = ativos.reduce((a, s) => a + s.sellPrice * s.quantity, 0);
  const lucroTotal = ativos.reduce((a, s) => a + lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity, 0);
  const qtdVendida = ativos.reduce((a, s) => a + s.quantity, 0);
  const ticketMedio = ativos.length > 0 ? faturamento / ativos.length : 0;

  const handleSave = async (data: { loteId: string; quantity: number; sellPrice: number; platform: Platform; status: SaleStatus; saleDate: string; clientId?: string; clientName?: string; paymentMethodId?: string; paymentMethodName?: string; feePercent?: number; notes?: string; paymentStatus?: 'pago' | 'pendente'; installments?: Installment[] }) => {
    if (!user) return;
    if (editing) {
      await updateSale(editing.id, {
        loteId: data.loteId,
        quantity: data.quantity,
        sellPrice: data.sellPrice,
        platform: data.platform,
        status: data.status,
        saleDate: data.saleDate,
        clientId: data.clientId,
        clientName: data.clientName,
        paymentMethodId: data.paymentMethodId,
        paymentMethodName: data.paymentMethodName,
        feePercent: data.feePercent,
        notes: data.notes,
      }, editing);
      setEditing(null);
      return;
    }
    const lote = lotes.find(l => l.id === data.loteId);
    if (!lote) return;
    await registerSale(lote, {
      ...data,
      userId: user.uid,
      sellPrice: data.sellPrice,
      createdAt: Date.now(),
    });
    setModal(false);
  };

  const handleCancel = async () => {
    if (!cancelling) return;
    await cancelSale(cancelling);
    setCancelling(null);
  };

  const handleRestore = async (sale: Sale) => {
    await restoreSale(sale, 'Vendido');
  };

  const handleDelete = async () => {
    if (!deleting) return;
    await deleteSale(deleting);
    setDeleting(null);
  };

  const handlePeriodChange = (p: Period) => {
    if (!isPro && LOCKED_PERIODS.includes(p)) {
      setShowUpgradeModal(true);
      return;
    }
    setPeriod(p);
  };

  const handleCustomRange = (range: CustomRange | null) => {
    if (!isPro) {
      setShowUpgradeModal(true);
      return;
    }
    setCustomRange(range);
    if (range) setPeriod('custom');
  };

  const PERIODS: { key: Period; label: string }[] = [
    { key: 'hoje', label: 'Hoje' },
    { key: 'ontem', label: 'Ontem' },
    { key: '7d', label: 'Últimos 7 dias' },
    { key: '30d', label: 'Últimos 30 dias' },
    { key: 'mes', label: 'Mês Atual' },
    { key: 'total', label: 'Total' },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-main)]">Vendas</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">Acompanhe todas as suas vendas e resultados.</p>
        </div>
        <button onClick={() => setModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
          + Nova Venda
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Faturamento total', value: fmt(faturamento), icon: TrendingUp, color: 'text-[#3b82f6] bg-[#3b82f6]/10' },
          { label: 'Lucro líquido total', value: fmt(lucroTotal), icon: DollarSign, color: 'text-emerald-500 bg-emerald-500/10' },
          { label: 'Unidades vendidas', value: String(qtdVendida), icon: ShoppingBag, color: 'text-purple-500 bg-purple-500/10' },
          { label: 'Ticket médio', value: fmt(ticketMedio), icon: Target, color: 'text-amber-500 bg-amber-500/10' },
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

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <PeriodSelector
          options={PERIODS.map(p => ({ ...p, locked: !isPro && LOCKED_PERIODS.includes(p.key) }))}
          activeKey={period}
          onSelect={handlePeriodChange}
          customRange={customRange}
          onCustomRange={handleCustomRange}
          customLocked={!isPro}
          onLockedClick={() => setShowUpgradeModal(true)}
        />
        <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl px-3 py-2 flex-1 min-w-[220px]">
          <Search size={14} className="text-[var(--text-muted)] flex-shrink-0" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por produto ou cliente..." className="flex-1 min-w-0 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none" />
        </div>
        <select value={filterPlatform} onChange={e => setFilterPlatform(e.target.value)}
          className="px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none">
          <option>Todas Plataformas</option>
          {PLATFORMS.map(p => <option key={p}>{p}</option>)}
        </select>
        <select value={filterPaymentMethod} onChange={e => setFilterPaymentMethod(e.target.value)}
          className="px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none">
          <option>Todos Pagamentos</option>
          {paymentMethods.map(pm => <option key={pm.id}>{pm.name}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="px-3 py-2 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none">
          <option>Todos Status</option>
          {STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
      </div>

      {!isPro && (
        <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
          <Lock size={11} /> Plano Free: histórico limitado aos últimos 7 dias. <a href="/configuracoes" className="text-[#3b82f6] font-bold hover:underline">Faça upgrade</a> pra ver períodos maiores.
        </p>
      )}

      {/* Table */}
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
              <ShoppingCart size={24} className="text-[var(--text-muted)]" />
            </div>
            <p className="font-bold text-[var(--text-main)]">Nenhuma venda registrada ainda.</p>
            <p className="text-sm text-[var(--text-muted)] mt-1">Suas vendas e lucros aparecerão aqui.</p>
            <button onClick={() => setModal(true)} className="mt-4 px-5 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors">
              Registrar primeira venda
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  {['Produto', 'Qtd', 'Venda unit.', 'Total', 'Lucro líquido', 'Cliente', 'Pagamento', 'Plataforma', 'Status', 'Data', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map(s => {
                  const lucro = lucroLiquido(s.sellPrice, s.buyPrice, s.feePercent || 0) * s.quantity;
                  const total = s.sellPrice * s.quantity;
                  const isCancelled = s.status === 'Cancelado';
                  return (
                    <tr key={s.id} className={`hover:bg-[var(--bg-main)] transition-colors ${isCancelled ? 'opacity-50' : ''}`}>
                      <td className={`px-4 py-3 font-bold text-sm text-[var(--text-main)] ${isCancelled ? 'line-through' : ''}`}>{s.productName}</td>
                      <td className="px-4 py-3 text-sm text-[var(--text-main)] font-semibold">{s.quantity}</td>
                      <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{fmt(s.sellPrice)}</td>
                      <td className="px-4 py-3 text-sm font-bold text-[var(--text-main)]">{fmt(total)}</td>
                      <td className="px-4 py-3 text-sm font-bold">
                        {isCancelled ? (
                          <span className="text-[var(--text-muted)]">{fmt(0)}</span>
                        ) : (
                          <span className={lucro >= 0 ? 'text-emerald-500' : 'text-red-500'}>{fmt(lucro)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{s.clientName || '—'}</td>
                      <td className="px-4 py-3 text-sm text-[var(--text-muted)]">
                        {s.paymentMethodName || '—'}{s.feePercent ? ` (${s.feePercent}%)` : ''}
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{s.platform}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${STATUS_COLORS[s.status]}`}>{s.status}</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{fmtDate(s.saleDate)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {!isCancelled && (
                            <button onClick={() => setEditing(s)} title="Editar venda" className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                              <Pencil size={14} />
                            </button>
                          )}
                          {isCancelled ? (
                            <>
                              <button onClick={() => handleRestore(s)} title="Restaurar venda" className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors">
                                <RotateCcw size={14} />
                              </button>
                              <button onClick={() => setDeleting(s)} title="Excluir venda" className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
                                <Trash2 size={14} />
                              </button>
                            </>
                          ) : (
                            <button onClick={() => setCancelling(s)} title="Cancelar venda" className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
                              <Ban size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && <Modal onClose={() => setModal(false)} onSave={handleSave} lotes={lotes.filter(l => products.some(p => p.id === l.productId))} clients={clients} paymentMethods={paymentMethods} advancedFinance={getPlanLimits(user?.email, plan).advancedFinance} />}

      {editing && <Modal onClose={() => setEditing(null)} onSave={handleSave} lotes={lotes.filter(l => products.some(p => p.id === l.productId))} clients={clients} paymentMethods={paymentMethods} advancedFinance={getPlanLimits(user?.email, plan).advancedFinance} initial={editing} />}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-black text-[var(--text-main)]">Excluir venda?</h3>
            <p className="text-sm text-[var(--text-muted)]">
              A venda de <strong className="text-[var(--text-main)]">{deleting.productName}</strong> será removida permanentemente do histórico. Esta ação não pode ser desfeita.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Voltar</button>
              <button onClick={handleDelete} className="flex-1 py-3 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}
      {cancelling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-black text-[var(--text-main)]">Cancelar venda?</h3>
            <p className="text-sm text-[var(--text-muted)]">
              A quantidade ({cancelling.quantity}) será devolvida ao estoque. O registro ficará marcado como "Cancelado" — você pode restaurá-lo depois clicando no botão <RotateCcw size={12} className="inline" />.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setCancelling(null)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Voltar</button>
              <button onClick={handleCancel} className="flex-1 py-3 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">Cancelar venda</button>
            </div>
          </div>
        </div>
      )}

      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#facc15]/20 text-[#facc15] flex items-center justify-center mx-auto">
              <Lock size={20} />
            </div>
            <div>
              <h3 className="font-black text-[var(--text-main)]">Histórico estendido é PRO</h3>
              <p className="text-sm text-[var(--text-muted)] mt-1">No plano Free, o histórico de vendas fica limitado aos últimos 7 dias. Faça upgrade pra ver 30 dias, o mês atual ou todo o histórico.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setShowUpgradeModal(false)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Fechar</button>
              <a href="/configuracoes" className="flex-1 py-3 bg-[#facc15] text-[#07070f] rounded-xl text-sm font-bold hover:bg-yellow-300 transition-colors text-center">Ver planos</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
