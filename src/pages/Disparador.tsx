import { useEffect, useRef, useState } from 'react';
import { UserPlus, Trash2, Send, X, Users, CheckSquare, Square, Trophy, Clock, ShoppingBag, Lock, Megaphone } from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, clientsRef, lotesRef, salesRef, productsRef, addClient, updateClient, deleteClient } from '../lib/db';
import { Client, Lote, Sale, Product, PlanTier, estoqueRestante } from '../lib/types';
import { getPlanLimits } from '../lib/plan';

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, '');
  if (digits.startsWith('55')) return digits;
  return '55' + digits;
}

const inputCls = "w-full px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all";
const labelCls = "block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1.5";

// ── Locked feature placeholder ─────────────────────────────
function LockedFeature({ icon: Icon, title, description, planName }: {
  icon: typeof Megaphone;
  title: string;
  description: string;
  planName: string;
}) {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-10 flex flex-col items-center text-center">
      <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
        <Icon size={24} className="text-[var(--text-muted)]" />
      </div>
      <h3 className="font-black text-[var(--text-main)] flex items-center gap-2">
        <Lock size={14} className="text-[var(--text-muted)]" /> {title}
      </h3>
      <p className="text-sm text-[var(--text-muted)] mt-2 max-w-md">{description}</p>
      <span className="mt-4 px-4 py-2 bg-[#facc15] text-[#07070f] rounded-xl text-xs font-black">Disponível no plano {planName}</span>
    </div>
  );
}

// ── Client Modal ──────────────────────────────────────────
function ClientModal({ onClose, onSave, initial }: {
  onClose: () => void;
  onSave: (data: Omit<Client, 'id' | 'userId' | 'createdAt'>) => void;
  initial?: Client;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [phone, setPhone] = useState(initial?.phone || '');
  const [notes, setNotes] = useState(initial?.notes || '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-sm shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <h2 className="font-black text-[var(--text-main)]">{initial ? 'Editar cliente' : 'Novo cliente'}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={e => { e.preventDefault(); onSave({ name, phone, notes }); }} className="p-6 space-y-4">
          <div>
            <label className={labelCls}>Nome</label>
            <input type="text" required value={name} onChange={e => setName(e.target.value)} placeholder="Nome do cliente" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>WhatsApp (com DDD)</label>
            <input type="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="(11) 99999-9999" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Observações</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Ex: cliente frequente, prefere..." rows={2} className={inputCls + ' resize-none'} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
            <button type="submit" className="flex-1 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors">Salvar</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Client Detail Modal (purchase history) ─────────────────
function ClientDetailModal({ client, sales, onClose }: { client: Client; sales: Sale[]; onClose: () => void }) {
  const clientSales = sales.filter(s => s.clientId === client.id).sort((a, b) => b.createdAt - a.createdAt);
  const totalGasto = clientSales.reduce((a, s) => a + s.sellPrice * s.quantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-md shadow-2xl max-h-[85vh] overflow-y-auto scrollbar-thin">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <div>
            <h2 className="font-black text-[var(--text-main)]">{client.name}</h2>
            <p className="text-xs text-[var(--text-muted)] font-mono">{client.phone}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
              <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">Total gasto</p>
              <p className="text-lg font-black text-emerald-500">{fmt(totalGasto)}</p>
            </div>
            <div className="px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
              <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">Compras</p>
              <p className="text-lg font-black text-[var(--text-main)]">{clientSales.length}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Histórico de compras</p>
            {clientSales.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">Nenhuma compra registrada ainda.</p>
            ) : (
              <div className="space-y-2">
                {clientSales.map(s => (
                  <div key={s.id} className="flex items-center justify-between p-3 bg-[var(--bg-main)] rounded-xl">
                    <div>
                      <p className="text-sm font-bold text-[var(--text-main)]">{s.productName} {s.quantity > 1 && `(${s.quantity}x)`}</p>
                      <p className="text-xs text-[var(--text-muted)]">{s.saleDate}</p>
                    </div>
                    <p className="text-sm font-bold text-[var(--text-main)]">{fmt(s.sellPrice * s.quantity)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {client.notes && (
            <div>
              <p className="text-xs font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Observações</p>
              <p className="text-sm text-[var(--text-main)] bg-[var(--bg-main)] rounded-xl p-3">{client.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────
export default function DisparadorPage() {
  const { user } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [tab, setTab] = useState<'clientes' | 'disparar' | 'insights'>('clientes');
  const [plan, setPlan] = useState<PlanTier>('start');
  const [planLoaded, setPlanLoaded] = useState(false);

  const limits = getPlanLimits(user?.email, plan);
  const crmLevel = limits.crmLevel; // 'none' | 'basic' | 'complete'

  const [clientModal, setClientModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [detailClient, setDetailClient] = useState<Client | null>(null);
  const [deletingClient, setDeletingClient] = useState<string | null>(null);
  const [searchClient, setSearchClient] = useState('');

  // Disparador state
  const [selectedClients, setSelectedClients] = useState<Set<string>>(new Set());
  const [selectedLote, setSelectedLote] = useState('');
  const [customMsg, setCustomMsg] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [sentCount, setSentCount] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [queue, setQueue] = useState<Client[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [delaySeconds, setDelaySeconds] = useState(40);
  const [countdown, setCountdown] = useState(0);
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeCollection<Client>(clientsRef(user.uid), setClients);
    const u2 = subscribeCollection<Lote>(lotesRef(user.uid), setLotes);
    const u3 = subscribeCollection<Sale>(salesRef(user.uid), setSales);
    const u4 = subscribeCollection<Product>(productsRef(user.uid), setProducts);
    getUserProfile(user.uid).then(profile => {
      setPlan(profile?.plan || 'start');
      setPlanLoaded(true);
    });
    return () => { u1(); u2(); u3(); u4(); };
  }, [user]);

  // Lotes de produtos que ainda existem (filtra excluídos)
  const activeProductIds = new Set(products.map(p => p.id));
  const activeLotes = lotes.filter(l => activeProductIds.has(l.productId) && estoqueRestante(l) > 0);

  // Quando os lotes carregam, seleciona o primeiro disponível por padrão
  useEffect(() => {
    const aindaValido = activeLotes.some(l => l.id === selectedLote);
    if (!aindaValido) {
      setSelectedLote(activeLotes[0]?.id || '');
    }
  }, [lotes, products]);

  const filteredClients = clients.filter(c =>
    c.name.toLowerCase().includes(searchClient.toLowerCase()) || c.phone.includes(searchClient)
  );

  const selectedLote_ = activeLotes.find(l => l.id === selectedLote);

  // ── Client purchase stats ────────────────────────────────
  const clientStats = (clientId: string) => {
    const cSales = sales.filter(s => s.clientId === clientId);
    const total = cSales.reduce((a, s) => a + s.sellPrice * s.quantity, 0);
    const lastPurchase = cSales.length > 0 ? Math.max(...cSales.map(s => new Date(s.saleDate).getTime())) : null;
    const diasSemComprar = lastPurchase ? Math.round((Date.now() - lastPurchase) / 86400000) : null;
    return { total, count: cSales.length, lastPurchase, diasSemComprar };
  };

  // Ranking de clientes
  const ranking = [...clients]
    .map(c => ({ client: c, ...clientStats(c.id) }))
    .filter(c => c.count > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  // Clientes inativos (compraram antes, mas há +60 dias sem comprar)
  const inativos = [...clients]
    .map(c => ({ client: c, ...clientStats(c.id) }))
    .filter(c => c.count > 0 && c.diasSemComprar !== null && c.diasSemComprar >= 60)
    .sort((a, b) => (b.diasSemComprar || 0) - (a.diasSemComprar || 0));

  const buildMessage = (client: Client) => {
    const productName = selectedLote_?.productName || '';
    if (useCustom) {
      return customMsg
        .replace(/{nome}/g, client.name.split(' ')[0])
        .replace(/{produto}/g, productName)
    }
    if (!selectedLote_) return `Olá ${client.name.split(' ')[0]}! Tudo bem? 😊`;
    return `Olá ${client.name.split(' ')[0]}! 👋\n\nTenho disponível: *${selectedLote_.productName}*\n💰 Por apenas *${fmt(selectedLote_.sellPrice)}*\n\nTem interesse? Me chama aqui! 😊`;
  };

  const toggleClient = (id: string) => {
    if (crmLevel === 'basic') {
      // Disparo individual (Pro): seleção única — clicar troca o destinatário
      setSelectedClients(prev => (prev.has(id) ? new Set() : new Set([id])));
      return;
    }
    setSelectedClients(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const toggleAll = () => {
    if (selectedClients.size === filteredClients.length) setSelectedClients(new Set());
    else setSelectedClients(new Set(filteredClients.map(c => c.id)));
  };

  const getDelay = () => {
    return delaySeconds * 1000;
  };

  const startCountdown = (seconds: number) => {
    setCountdown(seconds);
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timer); countdownTimerRef.current = null; return 0; }
        return prev - 1;
      });
    }, 1000);
    countdownTimerRef.current = timer;
  };

  const handleStartDisparo = () => {
    const targets = clients.filter(c => selectedClients.has(c.id));
    if (targets.length === 0) return;

    // Disparo individual: abre o WhatsApp direto, sem tela de progresso
    if (crmLevel === 'basic') {
      const client = targets[0];
      const msg = encodeURIComponent(buildMessage(client));
      const phone = normalizePhone(client.phone);
      window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
      setSelectedClients(new Set());
      return;
    }

    setQueue(targets);
    setQueueIndex(0);
    setSentCount(0);
    setIsSending(true);
    setCountdown(0);
  };

  const handleSendNext = () => {
    const client = queue[queueIndex];
    if (!client) return;
    const msg = encodeURIComponent(buildMessage(client));
    const phone = normalizePhone(client.phone);
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
    setSentCount(c => c + 1);
    setQueueIndex(i => i + 1);

    // Inicia countdown para o próximo (se houver)
    if (queueIndex + 1 < queue.length) {
      const delay = getDelay();
      startCountdown(Math.round(delay / 1000));
    }
  };

  const handleStopDisparo = () => {
    setIsSending(false);
    setQueue([]);
    setQueueIndex(0);
    setCountdown(0);
    if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
    countdownTimerRef.current = null;
  };

  const handleSaveClient = async (data: Omit<Client, 'id' | 'userId' | 'createdAt'>) => {
    if (!user) return;
    if (editingClient) {
      await updateClient(editingClient.id, data);
      setEditingClient(null);
    } else {
      await addClient({ ...data, userId: user.uid, createdAt: Date.now() });
      setClientModal(false);
    }
  };

  const handleDeleteClient = async (id: string) => {
    await deleteClient(id);
    setDeletingClient(null);
  };

  const selectClientForDisparo = (clientId: string) => {
    setSelectedClients(new Set([clientId]));
    setTab('disparar');
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-main)]">Clientes & Disparador</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">Organize clientes, histórico de compras e dispare ofertas.</p>
        </div>
        <div className="flex bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-1 overflow-x-auto max-w-full">
          {([
            { key: 'clientes', label: '👥 Clientes', locked: false },
            { key: 'disparar', label: '🚀 Disparar', locked: planLoaded && crmLevel === 'none' },
            { key: 'insights', label: '📊 Insights', locked: planLoaded && crmLevel !== 'complete' },
          ] as const).map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap flex-shrink-0 transition-all ${tab === t.key ? 'bg-[#3b82f6] text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
              {t.label}
              {t.locked && <Lock size={11} />}
            </button>
          ))}
        </div>
      </div>

      {/* Tab: Clientes */}
      {tab === 'clientes' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex-1 flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl px-4 py-2.5">
              <Users size={15} className="text-[var(--text-muted)]" />
              <input value={searchClient} onChange={e => setSearchClient(e.target.value)} placeholder="Buscar cliente..." className="flex-1 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none" />
            </div>
            <button onClick={() => setClientModal(true)} className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
              <UserPlus size={15} /> Novo cliente
            </button>
          </div>

          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
            {filteredClients.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
                  <Users size={24} className="text-[var(--text-muted)]" />
                </div>
                <p className="font-bold text-[var(--text-main)]">Nenhum cliente cadastrado.</p>
                <p className="text-sm text-[var(--text-muted)] mt-1">Adicione clientes para acompanhar compras e disparar mensagens.</p>
                <button onClick={() => setClientModal(true)} className="mt-4 px-5 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors">+ Novo cliente</button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      {['Nome', 'WhatsApp', 'Compras', 'Total gasto', 'Última compra', ''].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filteredClients.map(c => {
                      const stats = clientStats(c.id);
                      return (
                        <tr key={c.id} className="hover:bg-[var(--bg-main)] transition-colors cursor-pointer" onClick={() => setDetailClient(c)}>
                          <td className="px-4 py-3 font-bold text-sm text-[var(--text-main)]">{c.name}</td>
                          <td className="px-4 py-3 text-sm text-[var(--text-muted)] font-mono">{c.phone}</td>
                          <td className="px-4 py-3 text-sm text-[var(--text-main)] font-semibold">{stats.count}</td>
                          <td className="px-4 py-3 text-sm font-bold text-emerald-500">{stats.total > 0 ? fmt(stats.total) : '—'}</td>
                          <td className="px-4 py-3 text-sm text-[var(--text-muted)]">
                            {stats.diasSemComprar !== null ? `há ${stats.diasSemComprar}d` : '—'}
                          </td>
                          <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center gap-1">
                              <button onClick={() => setEditingClient(c)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                                ✎
                              </button>
                              <button onClick={() => setDeletingClient(c.id)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
                                <Trash2 size={14} />
                              </button>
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
        </div>
      )}

      {/* Tab: Disparar */}
      {tab === 'disparar' && !planLoaded && (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-3 border-[#3b82f6]/30 border-t-[#3b82f6] rounded-full animate-spin" />
        </div>
      )}
      {tab === 'disparar' && planLoaded && crmLevel === 'none' && (
        <LockedFeature
          icon={Megaphone}
          title="Disparador WhatsApp"
          description="Envie uma mensagem personalizada (com o nome do cliente e o produto) direto pro WhatsApp de um contato — ótimo pra divulgar produtos pra quem já é seu cliente."
          planName="Pro"
        />
      )}
      {tab === 'disparar' && planLoaded && crmLevel !== 'none' && (
        <div className="grid lg:grid-cols-[1fr_360px] gap-5">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border)]">
              <div>
                <h3 className="font-black text-[var(--text-main)]">{crmLevel === 'basic' ? 'Selecionar destinatário' : 'Selecionar destinatários'}</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {crmLevel === 'basic'
                    ? (selectedClients.size > 0 ? '1 selecionado' : 'Nenhum selecionado')
                    : `${selectedClients.size} de ${clients.length} selecionado(s)`}
                </p>
              </div>
              {crmLevel === 'complete' && (
                <button onClick={toggleAll} className="flex items-center gap-2 text-xs font-bold text-[#3b82f6] hover:underline">
                  {selectedClients.size === filteredClients.length && filteredClients.length > 0 ? <CheckSquare size={15} /> : <Square size={15} />}
                  {selectedClients.size === filteredClients.length && filteredClients.length > 0 ? 'Desmarcar todos' : 'Selecionar todos'}
                </button>
              )}
            </div>

            {clients.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <p className="font-bold text-[var(--text-main)]">Nenhum cliente cadastrado.</p>
                <button onClick={() => setTab('clientes')} className="mt-3 text-sm font-bold text-[#3b82f6] hover:underline">Cadastrar clientes →</button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] max-h-96 overflow-y-auto scrollbar-thin">
                {filteredClients.map(c => (
                  <div key={c.id} onClick={() => toggleClient(c.id)} className="flex items-center gap-3 px-5 py-3.5 hover:bg-[var(--bg-main)] cursor-pointer transition-colors">
                    {crmLevel === 'basic' ? (
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selectedClients.has(c.id) ? 'border-[#3b82f6]' : 'border-[var(--border-strong)]'}`}>
                        {selectedClients.has(c.id) && <div className="w-2.5 h-2.5 rounded-full bg-[#3b82f6]" />}
                      </div>
                    ) : (
                      <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selectedClients.has(c.id) ? 'bg-[#3b82f6] border-[#3b82f6]' : 'border-[var(--border-strong)]'}`}>
                        {selectedClients.has(c.id) && <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-[var(--text-main)]">{c.name}</p>
                      <p className="text-xs text-[var(--text-muted)] font-mono">{c.phone}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: message config */}
          <div className="space-y-4">
            <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 space-y-4">
              <h3 className="font-black text-[var(--text-main)]">Configurar mensagem</h3>

              <div>
                <label className={labelCls}>Produto</label>
                <select value={selectedLote} onChange={e => setSelectedLote(e.target.value)} className={inputCls}>
                  {activeLotes.length === 0 && (
                    <option value="">Nenhum produto com estoque</option>
                  )}
                  {activeLotes.map(l => (
                    <option key={l.id} value={l.id}>{l.productName} — {fmt(l.sellPrice)} ({estoqueRestante(l)} disp.)</option>
                  ))}
                </select>
              </div>

              {/* Mensagem: toggle entre automática e personalizada */}
              <div className="flex items-center gap-2">
                <button onClick={() => setUseCustom(c => !c)}
                  className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 ${useCustom ? 'bg-[#3b82f6]' : 'bg-[var(--bg-main)] border border-[var(--border-strong)]'}`}>
                  <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all shadow ${useCustom ? 'left-6' : 'left-1'}`} />
                </button>
                <label className="text-sm font-semibold text-[var(--text-muted)]">Mensagem personalizada</label>
              </div>

              {/* Área única: se personalizada → textarea editável; se automática → preview não-editável */}
              {useCustom ? (
                <div>
                  <textarea
                    value={customMsg}
                    onChange={e => setCustomMsg(e.target.value)}
                    placeholder={"Olá {nome}! Tenho disponível: {produto}.\nUse {nome} e {produto} para personalizar."}
                    rows={5}
                    className={inputCls + ' resize-none'}
                  />
                  <p className="text-[10px] text-[var(--text-muted)] mt-1.5">Use <code className="text-[#3b82f6]">{'{nome}'}</code> e <code className="text-[#3b82f6]">{'{produto}'}</code> para personalizar automaticamente.</p>
                </div>
              ) : (
                <div className="bg-[var(--bg-main)] rounded-xl p-4 border border-[var(--border)]">
                  <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2">Mensagem automática</p>
                  <p className="text-sm text-[var(--text-main)] whitespace-pre-line leading-relaxed">
                    {buildMessage({ id: '', userId: '', name: 'João Silva', phone: '', createdAt: 0 })}
                  </p>
                </div>
              )}
            </div>

            {/* Delay */}
            {crmLevel === 'complete' && (
              <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 space-y-3">
                <h3 className="font-black text-[var(--text-main)]">Delay entre envios</h3>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={10} max={120} step={5}
                    value={delaySeconds}
                    onChange={e => setDelaySeconds(+e.target.value)}
                    className="flex-1 accent-emerald-500"
                  />
                  <span className="text-sm font-black text-[var(--text-main)] w-10 text-right">{delaySeconds}s</span>
                </div>
                <p className="text-[10px] text-[var(--text-muted)]">Recomendado: mínimo 30s para evitar bloqueio</p>
              </div>
            )}

            {!isSending ? (
              <button onClick={handleStartDisparo} disabled={selectedClients.size === 0}
                className="w-full py-4 bg-emerald-500 text-white rounded-2xl font-black text-sm uppercase tracking-wider hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                <Send size={16} /> {crmLevel === 'basic' ? 'Enviar mensagem' : `Iniciar disparo (${selectedClients.size})`}
              </button>
            ) : (
              <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-black text-[var(--text-main)]">Disparo em andamento</p>
                    <p className="text-xs text-[var(--text-muted)]">{sentCount} de {queue.length} enviados</p>
                  </div>
                  <button onClick={handleStopDisparo} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 transition-colors">
                    <X size={16} />
                  </button>
                </div>
                <div className="w-full h-2 bg-[var(--bg-main)] rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${(sentCount / queue.length) * 100}%` }} />
                </div>
                {queueIndex < queue.length ? (
                  <div className="space-y-2">
                    <div className="px-4 py-3 bg-[var(--bg-main)] rounded-xl">
                      <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-0.5">Próximo</p>
                      <p className="font-bold text-sm text-[var(--text-main)]">{queue[queueIndex].name}</p>
                      <p className="text-xs text-[var(--text-muted)] font-mono">{queue[queueIndex].phone}</p>
                    </div>
                    {countdown > 0 ? (
                      <div className="w-full py-3.5 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-center">
                        <p className="text-xs text-[var(--text-muted)] mb-0.5">Aguarde antes do próximo</p>
                        <p className="text-2xl font-black text-emerald-500">{countdown}s</p>
                      </div>
                    ) : (
                      <button onClick={handleSendNext} className="w-full py-3.5 bg-emerald-500 text-white rounded-xl font-black text-sm hover:bg-emerald-600 transition-colors flex items-center justify-center gap-2">
                        <Send size={15} /> Abrir WhatsApp e enviar
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-3">
                    <p className="text-2xl mb-2">🎉</p>
                    <p className="font-black text-[var(--text-main)]">Disparo concluído!</p>
                    <p className="text-xs text-[var(--text-muted)]">{sentCount} {sentCount === 1 ? 'mensagem enviada' : 'mensagens enviadas'}.</p>
                    <button onClick={handleStopDisparo} className="mt-3 px-5 py-2 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">Fechar</button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: Insights (CRM) */}
      {tab === 'insights' && !planLoaded && (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-3 border-[#3b82f6]/30 border-t-[#3b82f6] rounded-full animate-spin" />
        </div>
      )}
      {tab === 'insights' && planLoaded && crmLevel !== 'complete' && (
        <LockedFeature
          icon={Trophy}
          title="CRM Filtrado"
          description="Filtre seus clientes por comportamento — quem comprou um produto específico, quem está há mais de 60 dias sem comprar — e gere uma lista pra disparar a mesma mensagem em lote pra todos eles de uma vez."
          planName="Premium"
        />
      )}
      {tab === 'insights' && planLoaded && crmLevel === 'complete' && (
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Ranking */}
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Trophy size={18} className="text-[#facc15]" />
              <h3 className="font-black text-[var(--text-main)]">Ranking de Clientes</h3>
            </div>
            {ranking.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">Nenhuma venda vinculada a clientes ainda.</p>
            ) : (
              <div className="space-y-2">
                {ranking.map((r, i) => (
                  <div key={r.client.id} className="flex items-center gap-3 p-3 bg-[var(--bg-main)] rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-[#3b82f6]/10 text-[#3b82f6] flex items-center justify-center text-xs font-black flex-shrink-0">{i + 1}</div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--text-main)] truncate">{r.client.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{r.count} compra(s) · ticket médio {fmt(r.total / r.count)}</p>
                    </div>
                    <p className="text-sm font-black text-emerald-500 flex-shrink-0">{fmt(r.total)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Inativos */}
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock size={18} className="text-amber-500" />
              <h3 className="font-black text-[var(--text-main)]">Clientes Inativos (+60 dias)</h3>
            </div>
            {inativos.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">Nenhum cliente inativo. 🎉</p>
            ) : (
              <div className="space-y-2">
                {inativos.map(r => (
                  <div key={r.client.id} className="flex items-center gap-3 p-3 bg-[var(--bg-main)] rounded-xl">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--text-main)] truncate">{r.client.name}</p>
                      <p className="text-xs text-amber-500">Há {r.diasSemComprar} dias sem comprar · {fmt(r.total)} no total</p>
                    </div>
                    <button onClick={() => selectClientForDisparo(r.client.id)} className="flex items-center gap-1.5 px-3 py-2 bg-[#3b82f6]/10 text-[#3b82f6] rounded-lg text-xs font-bold hover:bg-[#3b82f6]/20 transition-colors flex-shrink-0">
                      <Send size={12} /> Oferecer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lotes disponíveis pra ofertar */}
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <ShoppingBag size={18} className="text-[#3b82f6]" />
              <h3 className="font-black text-[var(--text-main)]">Estoque disponível para oferta</h3>
            </div>
            {activeLotes.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)]">Nenhum estoque disponível.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeLotes.map(l => (
                  <div key={l.id} className="p-3 bg-[var(--bg-main)] rounded-xl">
                    <p className="text-sm font-bold text-[var(--text-main)] truncate">{l.productName}</p>
                    <p className="text-xs text-[var(--text-muted)]">{estoqueRestante(l)} disp. · {fmt(l.sellPrice)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      {(clientModal || editingClient) && (
        <ClientModal onClose={() => { setClientModal(false); setEditingClient(null); }} onSave={handleSaveClient} initial={editingClient || undefined} />
      )}

      {detailClient && <ClientDetailModal client={detailClient} sales={sales} onClose={() => setDetailClient(null)} />}

      {deletingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-black text-[var(--text-main)]">Excluir cliente?</h3>
            <p className="text-sm text-[var(--text-muted)]">O histórico de vendas vinculado a este cliente será mantido, mas sem referência ao cliente.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeletingClient(null)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
              <button onClick={() => handleDeleteClient(deletingClient)} className="flex-1 py-3 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
