import { useEffect, useState } from 'react';
import { Plus, Trash2, Pencil, X, Building2, Lock, Search } from 'lucide-react';
import { useAuth, getUserProfile } from '../lib/firebase';
import { subscribeCollection, suppliersRef, addSupplier, updateSupplier, deleteSupplier } from '../lib/db';
import { Supplier, SupplierStatus, PlanTier } from '../lib/types';
import { getPlanLimits } from '../lib/plan';

const STATUS_OPTIONS: SupplierStatus[] = ['Ativo', 'Pendente', 'Inativo'];
const STATUS_STYLES: Record<SupplierStatus, string> = {
  Ativo: 'bg-emerald-500/10 text-emerald-500',
  Pendente: 'bg-amber-500/10 text-amber-500',
  Inativo: 'bg-[var(--bg-main)] text-[var(--text-muted)]',
};

const PLATFORMS = [
  'Shopee', 'AliExpress', 'Mercado Livre', 'Facebook Marketplace',
  'OLX', 'Instagram', 'WhatsApp', 'Amazon', 'Loja Física', 'Site', 'Outros',
];

const inputCls = "w-full px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all";
const labelCls = "block text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-1.5";

function SupplierModal({ initial, onClose, onSave }: {
  initial?: Supplier;
  onClose: () => void;
  onSave: (data: Omit<Supplier, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name || '');
  const [platform, setPlatform] = useState(initial?.platform || '');
  const [cnpj, setCnpj] = useState(initial?.cnpj || '');
  const [category, setCategory] = useState(initial?.category || '');
  const [city, setCity] = useState(initial?.city || '');
  const [state, setState] = useState(initial?.state || '');
  const [status, setStatus] = useState<SupplierStatus>(initial?.status || 'Ativo');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ name, platform: platform || undefined, cnpj, category, city, state, status, notes, favorite: false });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <h2 className="font-black text-[var(--text-main)]">{initial ? 'Editar fornecedor' : 'Novo fornecedor'}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)]">
            <X size={16} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className={labelCls}>Nome do fornecedor *</label>
            <input required value={name} onChange={e => setName(e.target.value)}
              placeholder="Ex: Distribuidora Silva, João do Shopee..." className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Onde fica / plataforma</label>
            <select value={platform} onChange={e => setPlatform(e.target.value)} className={inputCls}>
              <option value="">Não informado</option>
              {PLATFORMS.map(p => <option key={p}>{p}</option>)}
            </select>
            <p className="text-xs text-[var(--text-muted)] mt-1">Canal onde você compra deste fornecedor.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Categoria (opcional)</label>
              <input value={category} onChange={e => setCategory(e.target.value)}
                placeholder="Ex: Eletrônicos" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>CNPJ (opcional)</label>
              <input value={cnpj} onChange={e => setCnpj(e.target.value)}
                placeholder="00.000.000/0001-00" className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Cidade (opcional)</label>
              <input value={city} onChange={e => setCity(e.target.value)}
                placeholder="Ex: São Paulo" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Estado (opcional)</label>
              <input value={state} onChange={e => setState(e.target.value)}
                placeholder="Ex: SP" maxLength={2} className={inputCls} />
            </div>
          </div>

          <div>
            <label className={labelCls}>Status</label>
            <div className="flex gap-2">
              {STATUS_OPTIONS.map(s => (
                <button key={s} type="button" onClick={() => setStatus(s)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors ${status === s ? STATUS_STYLES[s] + ' border-current/30' : 'border-[var(--border)] text-[var(--text-muted)]'}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls}>Observações (opcional)</label>
            <textarea value={notes} onChange={e => setNotes(e.target.value)}
              placeholder="Prazo de entrega, condições, contato..." rows={2}
              className={inputCls + ' resize-none'} />
          </div>


          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-50">
              {saving ? 'Salvando...' : initial ? 'Salvar' : 'Adicionar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function SuppliersPage() {
  const { user } = useAuth();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [platformFilter, setPlatformFilter] = useState<string>('Todos');
  const [plan, setPlan] = useState<PlanTier>('start');
  const [planLoaded, setPlanLoaded] = useState(false);
  const [modal, setModal] = useState<Supplier | 'new' | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeCollection<Supplier>(suppliersRef(user.uid), setSuppliers);
    getUserProfile(user.uid).then(profile => { setPlan(profile?.plan || 'start'); setPlanLoaded(true); });
    return () => unsub();
  }, [user]);

  const limits = getPlanLimits(user?.email, plan);

  const handleSave = async (data: Omit<Supplier, 'id' | 'userId' | 'createdAt'>) => {
    if (!user) return;
    if (modal === 'new') {
      await addSupplier({ ...data, userId: user.uid, createdAt: Date.now() });
    } else if (modal) {
      await updateSupplier(modal.id, data);
    }
    setModal(null);
  };

  const filtered = suppliers
    .filter(s => {
      if (platformFilter === 'Todos') return true;
      return s.platform === platformFilter;
    })
    .filter(s =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      (s.category || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.city || '').toLowerCase().includes(search.toLowerCase()) ||
      (s.platform || '').toLowerCase().includes(search.toLowerCase())
    );

  if (!planLoaded) return (
    <div className="flex items-center justify-center py-20">
      <div className="w-8 h-8 border-2 border-[#3b82f6]/30 border-t-[#3b82f6] rounded-full animate-spin" />
    </div>
  );

  if (!limits.hasSuppliers) return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-10 flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
          <Building2 size={24} className="text-[var(--text-muted)]" />
        </div>
        <h3 className="font-black text-[var(--text-main)] flex items-center gap-2">
          <Lock size={14} className="text-[var(--text-muted)]" /> Fornecedores
        </h3>
        <p className="text-sm text-[var(--text-muted)] mt-2 max-w-md">
          Cadastre seus fornecedores e organize de onde você compra. Disponível no plano Pro.
        </p>
        <span className="mt-4 px-4 py-2 bg-[#facc15] text-[#07070f] rounded-xl text-xs font-black">Disponível no plano Pro</span>
      </div>
    </div>
  );

  const FILTER_TABS = ['Todos', ...PLATFORMS];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-main)]">Fornecedores</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">{suppliers.length} fornecedor(es) cadastrado(s).</p>
        </div>
        <button onClick={() => setModal('new')}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
          <Plus size={15} /> Novo fornecedor
        </button>
      </div>

      {/* Busca */}
      <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl px-4 py-2.5">
        <Search size={15} className="text-[var(--text-muted)]" />
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar por nome, categoria, plataforma ou cidade..."
          className="flex-1 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none" />
      </div>

      {/* Filtro por plataforma */}
      <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
        {FILTER_TABS.map(tab => (
          <button key={tab} onClick={() => setPlatformFilter(tab)}
            className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex-shrink-0 ${
              platformFilter === tab
                ? 'bg-[#3b82f6] text-white'
                : 'bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
            }`}>
            {tab === 'Favoritos' ? '⭐ Favoritos' : tab}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtered.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
            <Building2 size={24} className="text-[var(--text-muted)]" />
          </div>
          <p className="font-bold text-[var(--text-main)]">
            {suppliers.length === 0 ? 'Nenhum fornecedor ainda.' : 'Nenhum resultado para esse filtro.'}
          </p>
          {suppliers.length === 0 && (
            <button onClick={() => setModal('new')}
              className="mt-4 px-5 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors">
              + Adicionar primeiro fornecedor
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map(s => (
            <div key={s.id} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 flex items-start gap-3 hover:border-[#3b82f6]/30 transition-colors">
              <div className="w-10 h-10 rounded-xl bg-[#3b82f6]/10 flex items-center justify-center flex-shrink-0">
                <Building2 size={18} className="text-[#3b82f6]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-bold text-[var(--text-main)] truncate">{s.name}</p>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_STYLES[s.status]}`}>{s.status}</span>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                  {s.platform && <p className="text-xs text-[#3b82f6] font-semibold">{s.platform}</p>}
                  {s.category && <p className="text-xs text-[var(--text-muted)]">{s.category}</p>}
                  {s.city && <p className="text-xs text-[var(--text-muted)]">{s.city}{s.state ? `, ${s.state}` : ''}</p>}
                </div>
                {s.notes && <p className="text-xs text-[var(--text-muted)] mt-1 truncate">{s.notes}</p>}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <button onClick={() => setModal(s)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                  <Pencil size={14} />
                </button>
                <button onClick={() => setDeleting(s.id)}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal cadastro/edição */}
      {modal && (
        <SupplierModal
          initial={modal === 'new' ? undefined : modal}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}

      {/* Confirmação de exclusão */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h3 className="font-black text-[var(--text-main)]">Remover fornecedor?</h3>
            <p className="text-sm text-[var(--text-muted)]">Essa ação não pode ser desfeita.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)}
                className="flex-1 py-2.5 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">
                Cancelar
              </button>
              <button onClick={async () => { await deleteSupplier(deleting); setDeleting(null); }}
                className="flex-1 py-2.5 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">
                Remover
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
