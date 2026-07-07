import { useEffect, useState } from 'react';
import { Plus, Trash2, Pencil, X, Receipt } from 'lucide-react';
import { useAuth } from '../lib/firebase';
import { subscribeCollection, expensesRef, addExpense, updateExpense, deleteExpense } from '../lib/db';
import { Expense, ExpenseCategory } from '../lib/types';

const CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'Embalagem/Logística', label: '📦 Embalagem / Logística' },
  { value: 'Frete/Entrega', label: '🚚 Frete / Entrega' },
  { value: 'Anúncios/Marketing', label: '📢 Anúncios / Marketing' },
  { value: 'Ferramentas/Estrutura', label: '⚙️ Ferramentas / Estrutura' },
  { value: 'Outros', label: '🛠️ Outros' },
];

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(d: string) {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

const inputCls = "w-full px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all";
const labelCls = "block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1.5";

function ExpenseModal({ initial, onClose, onSave }: {
  initial?: Expense;
  onClose: () => void;
  onSave: (data: { description: string; amount: number; category: ExpenseCategory; date: string }) => Promise<void>;
}) {
  const [description, setDescription] = useState(initial?.description || '');
  const [amount, setAmount] = useState(initial?.amount || 0);
  const [category, setCategory] = useState<ExpenseCategory>(initial?.category || 'Outros');
  const [date, setDate] = useState(initial?.date || new Date().toISOString().split('T')[0]);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ description, amount, category, date });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-sm shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <h2 className="font-black text-[var(--text-main)]">{initial ? 'Editar gasto' : 'Novo gasto'}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={labelCls}>Descrição</label>
            <input type="text" required value={description} onChange={e => setDescription(e.target.value)} placeholder="Ex: Caixas de papelão, frete do lote..." className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Valor</label>
              <input type="number" min="0" step="0.01" required value={amount} onChange={e => setAmount(+e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Data</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Categoria</label>
            <select value={category} onChange={e => setCategory(e.target.value as ExpenseCategory)} className={inputCls}>
              {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
            <button type="submit" disabled={saving} className="flex-1 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-50">{saving ? 'Salvando...' : 'Salvar'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ExpensesPage() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [modal, setModal] = useState<Expense | 'new' | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeCollection<Expense>(expensesRef(user.uid), setExpenses);
  }, [user]);

  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0,0,0,0);
  const expensesMes = expenses.filter(e => new Date(e.date).getTime() >= inicioMes.getTime());
  const totalMes = expensesMes.reduce((a, e) => a + e.amount, 0);

  const byCategory = CATEGORIES.map(c => ({
    ...c,
    total: expensesMes.filter(e => e.category === c.value).reduce((a, e) => a + e.amount, 0),
  })).filter(c => c.total > 0).sort((a, b) => b.total - a.total);

  const handleSave = async (data: { description: string; amount: number; category: ExpenseCategory; date: string }) => {
    if (!user) return;
    if (modal === 'new') {
      await addExpense({ ...data, userId: user.uid, createdAt: Date.now() });
    } else if (modal) {
      await updateExpense(modal.id, data);
    }
    setModal(null);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-main)]">Gastos</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">Frete, embalagem, anúncios e outras despesas do seu negócio.</p>
        </div>
        <button onClick={() => setModal('new')} className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
          <Plus size={15} /> Novo gasto
        </button>
      </div>

      {/* Resumo do mês */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[var(--text-muted)] mb-1">Total de gastos este mês</p>
          <p className="text-2xl font-black text-red-500">{fmt(totalMes)}</p>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-5">
          <p className="text-xs font-semibold text-[var(--text-muted)] mb-2">Por categoria</p>
          {byCategory.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)]">Nenhum gasto este mês.</p>
          ) : (
            <div className="space-y-1.5">
              {byCategory.map(c => (
                <div key={c.value} className="flex items-center justify-between text-sm">
                  <span className="text-[var(--text-main)]">{c.label}</span>
                  <span className="font-bold text-[var(--text-main)]">{fmt(c.total)} <span className="text-[var(--text-muted)] font-normal">({((c.total / totalMes) * 100).toFixed(0)}%)</span></span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Lista */}
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
        {expenses.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
              <Receipt size={24} className="text-[var(--text-muted)]" />
            </div>
            <p className="font-bold text-[var(--text-main)]">Nenhum gasto registrado.</p>
            <p className="text-sm text-[var(--text-muted)] mt-1">Registre frete, embalagens e outros custos pra ver o lucro real.</p>
            <button onClick={() => setModal('new')} className="mt-4 px-5 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors">+ Novo gasto</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)]">
                  {['Descrição', 'Categoria', 'Valor', 'Data', ''].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {[...expenses].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(e => (
                  <tr key={e.id} className="hover:bg-[var(--bg-main)] transition-colors">
                    <td className="px-4 py-3 font-bold text-sm text-[var(--text-main)]">{e.description}</td>
                    <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{CATEGORIES.find(c => c.value === e.category)?.label || e.category}</td>
                    <td className="px-4 py-3 text-sm font-bold text-red-500">{fmt(e.amount)}</td>
                    <td className="px-4 py-3 text-sm text-[var(--text-muted)]">{fmtDate(e.date)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => setModal(e)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => setDeleting(e.id)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
          </div>
        )}
      </div>

      {modal && <ExpenseModal initial={modal === 'new' ? undefined : modal} onClose={() => setModal(null)} onSave={handleSave} />}

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-black text-[var(--text-main)]">Excluir gasto?</h3>
            <p className="text-sm text-[var(--text-muted)]">Esta ação não pode ser desfeita.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
              <button onClick={async () => { await deleteExpense(deleting); setDeleting(null); }} className="flex-1 py-3 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
