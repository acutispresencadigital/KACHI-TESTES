import { useEffect, useState } from 'react';
import { CheckCircle2, Wallet, AlertTriangle, Lock, Calendar } from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, salesRef, markInstallmentPaid } from '../lib/db';
import { Sale, PlanTier, Installment } from '../lib/types';
import { getPlanLimits } from '../lib/plan';

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(d: string) {
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

type Row = {
  sale: Sale;
  installment: Installment;
  isLate: boolean;
};

type StatusFilter = 'todos' | 'pendente' | 'atrasado' | 'pago';

export default function ReceivablesPage() {
  const { user } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [plan, setPlan] = useState<PlanTier>('start');
  const [planLoaded, setPlanLoaded] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pendente');
  const [marking, setMarking] = useState<Row | null>(null);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeCollection<Sale>(salesRef(user.uid), setSales);
    getUserProfile(user.uid).then(profile => { setPlan(profile?.plan || 'start'); setPlanLoaded(true); });
    return () => unsub();
  }, [user]);

  const limits = getPlanLimits(user?.email, plan);

  const today = new Date().toISOString().split('T')[0];

  const rows: Row[] = sales
    .filter(s => s.status !== 'Cancelado' && s.installments && s.installments.length > 0)
    .flatMap(s => (s.installments || []).map(installment => ({
      sale: s,
      installment,
      isLate: installment.status === 'pendente' && installment.dueDate < today,
    })));

  const filtered = rows.filter(r => {
    if (statusFilter === 'todos') return true;
    if (statusFilter === 'pendente') return r.installment.status === 'pendente' && !r.isLate;
    if (statusFilter === 'atrasado') return r.isLate;
    if (statusFilter === 'pago') return r.installment.status === 'pago';
    return true;
  }).sort((a, b) => a.installment.dueDate.localeCompare(b.installment.dueDate));

  // Resumo (sobre todas as linhas, não só as filtradas)
  const totalAReceber = rows.filter(r => r.installment.status === 'pendente').reduce((a, r) => a + r.installment.amount, 0);
  const totalAtrasado = rows.filter(r => r.isLate).reduce((a, r) => a + r.installment.amount, 0);
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
  const recebidoMes = rows
    .filter(r => r.installment.status === 'pago' && (r.installment.paidAt || 0) >= inicioMes.getTime())
    .reduce((a, r) => a + r.installment.amount, 0);

  const handleConfirmReceive = async () => {
    if (!marking) return;
    await markInstallmentPaid(marking.sale, marking.installment.id);
    setMarking(null);
  };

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
            <Lock size={14} className="text-[var(--text-muted)]" /> Contas a Receber
          </h3>
          <p className="text-sm text-[var(--text-muted)] mt-2 max-w-md">
            Venda parcelado sem perder o controle: registre vendas com vencimento futuro, acompanhe o que está pendente, atrasado ou já recebido — tudo em um só lugar.
          </p>
          <span className="mt-4 px-4 py-2 bg-[#facc15] text-[#07070f] rounded-xl text-xs font-black">Disponível no plano Premium</span>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-3xl font-black text-[var(--text-main)]">Contas a Receber</h1>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">Vendas parceladas com vencimento futuro.</p>
      </div>

      {/* Resumo */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">A receber (total)</p>
            <p className="text-xl font-black text-[var(--text-main)]">{fmt(totalAReceber)}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#3b82f6]/10 text-[#3b82f6] flex items-center justify-center"><Wallet size={20} /></div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">Atrasado</p>
            <p className="text-xl font-black text-red-500">{fmt(totalAtrasado)}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center"><AlertTriangle size={20} /></div>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">Recebido este mês</p>
            <p className="text-xl font-black text-emerald-500">{fmt(recebidoMes)}</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center"><CheckCircle2 size={20} /></div>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-2">
        {([
          { key: 'pendente', label: 'Pendentes' },
          { key: 'atrasado', label: 'Atrasados' },
          { key: 'pago', label: 'Recebidos' },
          { key: 'todos', label: 'Todos' },
        ] as const).map(o => (
          <button key={o.key} onClick={() => setStatusFilter(o.key)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${statusFilter === o.key ? 'bg-[#3b82f6] text-white' : 'bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
            {o.label}
          </button>
        ))}
      </div>

      {/* Tabela */}
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
              <Calendar size={24} className="text-[var(--text-muted)]" />
            </div>
            <p className="font-bold text-[var(--text-main)]">Nenhuma parcela encontrada.</p>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              {statusFilter === 'pendente' ? 'Nenhuma parcela pendente — tudo em dia!' : 'Tente outro filtro, ou registre uma venda "a receber" na tela de Vendas.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  {['Produto', 'Cliente', 'Parcela', 'Valor', 'Vencimento', 'Status', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map(r => (
                  <tr key={`${r.sale.id}-${r.installment.id}`} className="hover:bg-[var(--bg-main)] transition-colors">
                    <td className="px-4 py-3 font-bold text-sm text-[var(--text-main)]">{r.sale.productName}</td>
                    <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{r.sale.clientName || '—'}</td>
                    <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{r.installment.number}/{r.installment.total}</td>
                    <td className="px-4 py-3 text-sm font-bold text-[var(--text-main)]">{fmt(r.installment.amount)}</td>
                    <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{fmtDate(r.installment.dueDate)}</td>
                    <td className="px-4 py-3">
                      {r.installment.status === 'pago' ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-500">Recebido</span>
                      ) : r.isLate ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-500/10 text-red-500">Atrasado</span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-500">Pendente</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.installment.status === 'pendente' && (
                        <button onClick={() => setMarking(r)} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-500/10 text-emerald-500 rounded-lg text-xs font-bold hover:bg-emerald-500/20 transition-colors">
                          <CheckCircle2 size={14} /> Marcar recebido
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {marking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-black text-[var(--text-main)]">Marcar parcela como recebida?</h3>
            <p className="text-sm text-[var(--text-muted)]">
              Parcela {marking.installment.number}/{marking.installment.total} de <strong>{marking.sale.productName}</strong> — {fmt(marking.installment.amount)}, vencimento {fmtDate(marking.installment.dueDate)}.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setMarking(null)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
              <button onClick={handleConfirmReceive} className="flex-1 py-3 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 transition-colors">Confirmar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
