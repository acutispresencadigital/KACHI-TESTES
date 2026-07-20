import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Pencil, Trash2, Package, Package2, ChevronDown, ChevronUp, PackagePlus, X } from 'lucide-react';
import { useAuth } from '../lib/firebase';
import { subscribeCollection, productsRef, lotesRef, suppliersRef, addProduct, updateProduct, deleteProduct, addLote, updateLote, deleteLote } from '../lib/db';
import { Product, ProductStatus, Lote, Platform, LoteStatus, Supplier, markup, lucroUnitario, estoqueRestante } from '../lib/types';

const PLATFORMS: Platform[] = ['OLX', 'Shopee', 'Mercado Livre', 'Facebook Marketplace', 'Instagram', 'WhatsApp', 'Outro'];
const LOTE_STATUS_COLORS: Record<LoteStatus, string> = {
  'Em Estoque': 'bg-blue-500/10 text-blue-500',
  'Esgotado': 'bg-neutral-400/10 text-neutral-400',
};
const UNITS = ['un', 'par', 'kg', 'g', 'L', 'ml', 'cx', 'pct', 'm'];

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDate(d: string) {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

const inputCls = "w-full px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all";
const labelCls = "block text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate mb-1.5";

// ── Tipos de dados salvos pelo modal ───────────────────────
interface ProductSaveData {
  name: string;
  brand?: string;
  status: ProductStatus;
  category?: string;
  description?: string;
  sellPrice: number;
  wholesalePrice?: number;
  minStock: number;
  unit?: string;
  sku?: string;
}

interface LoteSaveData {
  quantity: number;
  buyPrice: number;
  sellPrice: number;
  platform: Platform;
  buyDate: string;
  supplierId?: string;
  supplierName?: string;
  notes?: string;
}


// ── Modal de Produto por Abas ──────────────────────────────
function ProductFormModal({ initial, onClose, onSave, suppliers }: {
  initial?: Product;
  onClose: () => void;
  onSave: (product: ProductSaveData, lote?: LoteSaveData) => Promise<void>;
  suppliers: Supplier[];
}) {
  const isEdit = !!initial;
  const [saving, setSaving] = useState(false);

  // Produto
  const [name, setName] = useState(initial?.name || '');
  const [brand, setBrand] = useState(initial?.brand || '');
  const [category, setCategory] = useState(initial?.category || '');
  const [sellPrice, setSellPrice] = useState(initial?.sellPrice || 0);
  const [unit, setUnit] = useState(initial?.unit || 'un');
  const [minStock, setMinStock] = useState(initial?.minStock ?? 2);
  const [sku, setSku] = useState(initial?.sku || '');

  // Compra inicial (lote) — só no cadastro novo
  const [quantity, setQuantity] = useState(1);
  const [totalPago, setTotalPago] = useState(0);
  const [buyDate, setBuyDate] = useState(new Date().toISOString().split('T')[0]);
  const [supplierId, setSupplierId] = useState('');

  const buyPrice = quantity > 0 ? totalPago / quantity : 0;
  const lucroUnit = lucroUnitario(sellPrice, buyPrice);
  const mk = markup(sellPrice, buyPrice);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const productData: ProductSaveData = {
        name, brand: brand.trim() || undefined, status: "ativo",
        category: category.trim() || undefined,
        sellPrice, minStock, unit: unit || undefined,
        sku: sku.trim() || undefined,
      };
      let loteData: LoteSaveData | undefined;
      if (!isEdit && quantity > 0) {
        const supplier = suppliers.find(s => s.id === supplierId);
        loteData = {
          quantity, buyPrice, sellPrice, platform: 'WhatsApp', buyDate,
          supplierId: supplierId || undefined,
          supplierName: supplier?.name,
        };
      }
      await onSave(productData, loteData);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl w-full max-w-lg shadow-2xl max-h-[92vh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] flex-shrink-0">
          <div>
            <h2 className="font-black text-[var(--text-main)] text-lg">
              {isEdit ? 'Editar produto' : 'Novo produto'}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {isEdit ? initial!.name : 'Preencha os dados e a primeira compra'}
            </p>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">

          {/* SEÇÃO 1: O produto */}
          <div className="space-y-4">
            <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate">O produto</p>

            <div>
              <label className={labelCls}>Nome do produto *</label>
              <input type="text" required value={name} onChange={e => setName(e.target.value)}
                placeholder="Ex: Headset Gamer RGB" className={inputCls} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Marca (opcional)</label>
                <input type="text" value={brand} onChange={e => setBrand(e.target.value)}
                  placeholder="Ex: Redragon" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Categoria (opcional)</label>
                <input type="text" value={category} onChange={e => setCategory(e.target.value)}
                  placeholder="Ex: Eletrônicos" className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Preço de venda (R$) *</label>
                <input type="number" min="0" step="0.01" required value={sellPrice || ''}
                  onChange={e => setSellPrice(+e.target.value)}
                  placeholder="0,00" className={inputCls} />
                <p className="text-xs text-[var(--text-muted)] mt-1">Por quanto você revende</p>
              </div>
              <div>
                <label className={labelCls}>Unidade</label>
                <input list="kachi-units" value={unit} onChange={e => setUnit(e.target.value)}
                  placeholder="un" className={inputCls} />
                <datalist id="kachi-units">
                  {UNITS.map(u => <option key={u} value={u} />)}
                </datalist>
              </div>
            </div>
          </div>

          {/* SEÇÃO 2: Compra inicial — só no cadastro novo */}
          {!isEdit && (
            <div className="space-y-4 border-t border-[var(--border)] pt-5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Quantidade comprada</label>
                  <input type="number" min="1" value={quantity}
                    onChange={e => setQuantity(Math.max(1, +e.target.value))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Total que você pagou (R$)</label>
                  <input type="number" min="0" step="0.01" value={totalPago || ''}
                    onChange={e => setTotalPago(+e.target.value)}
                    placeholder="0,00" className={inputCls} />
                  <p className="text-xs text-[var(--text-muted)] mt-1">
                    {quantity > 1 && totalPago > 0
                      ? `= ${fmt(buyPrice)} por unidade`
                      : 'Total da compra, não por unidade'}
                  </p>
                </div>
              </div>

              <div>
                <label className={labelCls}>Data da compra</label>
                <input type="date" value={buyDate} onChange={e => setBuyDate(e.target.value)}
                  className={inputCls} />
              </div>

              {/* Preview de lucro */}
              {buyPrice > 0 && sellPrice > 0 && (
                <div className="grid grid-cols-3 gap-3">
                  <div className="px-3 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                    <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate mb-1">Lucro/un</p>
                    <p className={`text-sm font-black ${lucroUnit >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{fmt(lucroUnit)}</p>
                  </div>
                  <div className="px-3 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                    <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate mb-1">Markup</p>
                    <p className={`text-sm font-black ${lucroUnit >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{mk.toFixed(1)}%</p>
                  </div>
                  <div className="px-3 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
                    <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate mb-1">Lucro total</p>
                    <p className={`text-sm font-black ${lucroUnit * quantity >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{fmt(lucroUnit * quantity)}</p>
                  </div>
                </div>
              )}

              <div>
                <label className={labelCls}>Fornecedor (opcional)</label>
                {suppliers.length > 0 ? (
                  <select value={supplierId} onChange={e => setSupplierId(e.target.value)} className={inputCls}>
                    <option value="">Não informado</option>
                    {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}{s.platform ? ` — ${s.platform}` : ''}</option>)}
                  </select>
                ) : (
                  <div className="px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-muted)]">
                    Nenhum fornecedor ainda. <a href="/fornecedores" className="text-[#3b82f6] font-bold hover:underline">Cadastrar agora</a>
                  </div>
                )}
              </div>

              <div className="p-3.5 bg-[#3b82f6]/5 border border-[#3b82f6]/15 rounded-xl">
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  💡 <strong className="text-[var(--text-main)]">Comprou mais depois?</strong> Depois de cadastrar, clique em <strong className="text-[var(--text-main)]">"Nova compra"</strong> no produto para registrar novas compras com quantidades e custos diferentes.
                </p>
              </div>
            </div>
          )}

          {/* SEÇÃO 3: Configurações extras (colapsável no edit) */}
          {isEdit && (
            <div className="space-y-4 border-t border-[var(--border)] pt-5">
              <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate">Configurações</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Alerta de estoque mínimo</label>
                  <input type="number" min="0" step="1" value={minStock}
                    onChange={e => setMinStock(+e.target.value)} className={inputCls} />
                  <p className="text-xs text-[var(--text-muted)] mt-1">Avisa quando o estoque ficar abaixo desse número</p>
                </div>
                <div>
                  <label className={labelCls}>SKU / código (opcional)</label>
                  <input type="text" value={sku} onChange={e => setSku(e.target.value)}
                    placeholder="Ex: FN-001" className={inputCls} />
                </div>
              </div>

            </div>
          )}

          {/* Botões */}
          <div className="flex gap-3 pt-2 sticky bottom-0 bg-[var(--bg-card)] pb-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20 disabled:opacity-50">
              {saving ? 'Salvando...' : isEdit ? 'Salvar alterações' : 'Cadastrar produto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Lote form (registra uma compra/remessa) ────────────────
function LoteForm({ product, initial, onSave, onCancel, suppliers }: {
  product: Product;
  initial?: Lote;
  onSave: (data: Omit<Lote, 'id' | 'userId' | 'createdAt' | 'productId' | 'productName' | 'quantitySold' | 'status'>) => void;
  onCancel: () => void;
  suppliers: Supplier[];
}) {
  const [quantity, setQuantity] = useState(initial?.quantity || 1);
  // totalPago = quanto pagou no total pela compra (usuário informa)
  // buyPrice = custo por unidade (calculado automaticamente)
  const [totalPago, setTotalPago] = useState(
    initial ? +(initial.buyPrice * initial.quantity).toFixed(2) : 0
  );
  const [platform, setPlatform] = useState<Platform>(initial?.platform || 'WhatsApp');
  const [buyDate, setBuyDate] = useState(initial?.buyDate || new Date().toISOString().split('T')[0]);
  const [supplierId, setSupplierId] = useState(initial?.supplierId || '');
  const [notes, setNotes] = useState(initial?.notes || '');
  const [sellPrice, setSellPrice] = useState(initial?.sellPrice || product.sellPrice);

  // Custo por unidade calculado automaticamente
  const buyPrice = quantity > 0 ? totalPago / quantity : 0;
  const lucro = lucroUnitario(sellPrice, buyPrice);
  const mk = markup(sellPrice, buyPrice);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const supplier = suppliers.find(s => s.id === supplierId);
    onSave({
      quantity, buyPrice, sellPrice, platform, buyDate, notes,
      supplierId: supplierId || undefined,
      supplierName: supplier?.name,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">

      {/* Campos principais */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Quantidade comprada</label>
          <input type="number" min="1" required value={quantity}
            onChange={e => setQuantity(Math.max(1, +e.target.value))}
            className={inputCls} disabled={!!initial} />
          {initial && <p className="text-xs text-[var(--text-muted)] mt-1">Não editável após cadastro.</p>}
        </div>
        <div>
          <label className={labelCls}>Total que você pagou (R$)</label>
          <input type="number" min="0" step="0.01" required value={totalPago || ''}
            onChange={e => setTotalPago(+e.target.value)}
            placeholder="0,00" className={inputCls} />
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {quantity > 1 && totalPago > 0
              ? `= ${fmt(buyPrice)} por unidade (calculado automaticamente)`
              : 'Quanto pagou no total pela compra'}
          </p>
        </div>
      </div>

      {/* Preview de lucro — só aparece quando tem valores */}
      {totalPago > 0 && sellPrice > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
            <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate mb-0.5">Custo/un</p>
            <p className="text-sm font-black text-[var(--text-main)]">{fmt(buyPrice)}</p>
          </div>
          <div className="px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
            <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate mb-0.5">Lucro/un</p>
            <p className={`text-sm font-black ${lucro >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{fmt(lucro)}</p>
          </div>
          <div className="px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl">
            <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate mb-0.5">Markup</p>
            <p className={`text-sm font-black ${lucro >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{mk.toFixed(1)}%</p>
          </div>
        </div>
      )}

      {/* Preço de venda por lote */}
      <div>
        <label className={labelCls}>Preço de venda (R$) *</label>
        <input type="number" min="0" step="0.01" required value={sellPrice || ''}
          onChange={e => setSellPrice(+e.target.value)}
          placeholder="0,00" className={inputCls} />
        <p className="text-xs text-[var(--text-muted)] mt-1">Padrão do produto: {fmt(product.sellPrice)}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Data da compra</label>
          <input type="date" value={buyDate} onChange={e => setBuyDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Onde comprou</label>
          <select value={platform} onChange={e => setPlatform(e.target.value as Platform)} className={inputCls}>
            {PLATFORMS.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
      </div>

      <div>
        <label className={labelCls}>Fornecedor (opcional)</label>
        {suppliers.length > 0 ? (
          <select value={supplierId} onChange={e => setSupplierId(e.target.value)} className={inputCls}>
            <option value="">Não informado</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}{s.platform ? ` — ${s.platform}` : ''}</option>)}
          </select>
        ) : (
          <div className="px-4 py-3 bg-[var(--bg-main)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-muted)]">
            Nenhum fornecedor cadastrado ainda. <a href="/fornecedores" className="text-[#3b82f6] font-bold hover:underline">Cadastrar agora</a>
          </div>
        )}
      </div>

      <div>
        <label className={labelCls}>Observações (opcional)</label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)}
          placeholder="Ex: produto veio com desconto, promoção relâmpago, etc." rows={2}
          className={inputCls + ' resize-none'} />
      </div>

      <div className="flex gap-3 pt-2">
        <button type="button" onClick={onCancel}
          className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
          Cancelar
        </button>
        <button type="submit"
          className="flex-1 py-3 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
          {initial ? 'Salvar alterações' : 'Registrar compra'}
        </button>
      </div>
    </form>
  );
}

// ── Main page ───────────────────────────────────────────────
export default function ProductsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'todos' | 'baixo' | 'esgotado'>('todos');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const [productForm, setProductForm] = useState<'new' | Product | null>(
    searchParams.get('novo') === '1' ? 'new' : null
  );
  const [loteForm, setLoteForm] = useState<{ product: Product; lote?: Lote } | null>(null);
  const [deleting, setDeleting] = useState<{ type: 'product' | 'lote'; id: string; productId?: string } | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  useEffect(() => {
    if (!user) return;
  }, [user]);

  const limitReached = false; // ambos os planos têm produtos ilimitados

  useEffect(() => {
    if (searchParams.get('novo') === '1') {
      setProductForm('new');
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeCollection<Product>(productsRef(user.uid), setProducts);
    const u2 = subscribeCollection<Lote>(lotesRef(user.uid), setLotes);
    const u3 = subscribeCollection<Supplier>(suppliersRef(user.uid), setSuppliers);
    return () => { u1(); u2(); u3(); };
  }, [user]);

  const lotesOf = (productId: string) => lotes.filter(l => l.productId === productId);
  const totalEstoqueOf = (productId: string) => lotesOf(productId).reduce((a, l) => a + estoqueRestante(l), 0);

  const filtered = products.filter(p => {
    const q = search.toLowerCase();
    const matchesSearch = !q ||
      p.name.toLowerCase().includes(q) ||
      (p.brand || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q);
    if (!matchesSearch) return false;


    if (stockFilter !== 'todos') {
      const totalEstoque = totalEstoqueOf(p.id);
      if (stockFilter === 'esgotado' && totalEstoque > 0) return false;
      if (stockFilter === 'baixo' && !(totalEstoque > 0 && p.minStock > 0 && totalEstoque <= p.minStock)) return false;
    }

    return true;
  });

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const handleSaveProduct = async (productData: ProductSaveData, loteData?: LoteSaveData) => {
    if (!user) return;
    if (productForm && productForm !== 'new') {
      await updateProduct(productForm.id, productData);
    } else {
      const ref = await addProduct({ ...productData, userId: user.uid, createdAt: Date.now() });
      if (loteData) {
        await addLote({
          ...loteData,
          userId: user.uid,
          productId: ref.id,
          productName: productData.name,
          quantitySold: 0,
          status: 'Em Estoque',
          createdAt: Date.now(),
        });
      }
    }
    setProductForm(null);
  };

  const handleSaveLote = async (data: Omit<Lote, 'id' | 'userId' | 'createdAt' | 'productId' | 'productName' | 'quantitySold' | 'status'>) => {
    if (!user || !loteForm) return;
    if (loteForm.lote) {
      await updateLote(loteForm.lote.id, loteForm.product.id, data);
    } else {
      await addLote({
        ...data,
        userId: user.uid,
        productId: loteForm.product.id,
        productName: loteForm.product.name,
        quantitySold: 0,
        status: 'Em Estoque',
        createdAt: Date.now(),
      });
    }
    setLoteForm(null);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    if (deleting.type === 'product') await deleteProduct(deleting.id);
    else await deleteLote(deleting.id, deleting.productId!);
    setDeleting(null);
  };

  // ── Lote form view ──────────────────────────────────────
  if (loteForm) {
    return (
      <div className="p-6 max-w-xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-black text-[var(--text-main)]">{loteForm.lote ? 'Editar lote' : 'Nova compra'}</h1>
            <p className="text-sm text-[var(--text-muted)]">{loteForm.product.name}</p>
          </div>
          <button onClick={() => setLoteForm(null)} className="w-9 h-9 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors">
            <X size={16} />
          </button>
        </div>
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6">
          <LoteForm product={loteForm.product} initial={loteForm.lote} onSave={handleSaveLote} onCancel={() => setLoteForm(null)} suppliers={suppliers} />
        </div>
      </div>
    );
  }

  // ── List view ───────────────────────────────────────────
  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-main)]">Produtos</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {products.length} produto(s) cadastrado(s)
          </p>
        </div>
        {limitReached ? (
          <a href="/configuracoes" className="flex items-center gap-2 px-4 py-2.5 bg-[#facc15] text-[#07070f] rounded-xl text-sm font-bold hover:bg-yellow-300 transition-colors shadow-lg shadow-yellow-400/20">
            ⚡ Limite atingido — Upgrade PRO
          </a>
        ) : products.length > 0 ? (
          <button onClick={() => setProductForm('new')} className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
            + Novo produto
          </button>
        ) : null}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl px-4 py-2.5 flex-1 sm:max-w-md">
          <Search size={15} className="text-[var(--text-muted)]" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar por nome, marca, categoria ou SKU..." className="flex-1 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none" />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {([
            { key: 'todos', label: 'Todo estoque' },
            { key: 'baixo', label: 'Estoque baixo' },
            { key: 'esgotado', label: 'Esgotado' },
          ] as const).map(o => (
            <button key={o.key} onClick={() => setStockFilter(o.key)}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${stockFilter === o.key ? 'bg-[#3b82f6] text-white' : 'bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-main)]'}`}>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl flex flex-col items-center justify-center py-20 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
            <Package size={24} className="text-[var(--text-muted)]" />
          </div>
          <p className="font-bold text-[var(--text-main)]">
            {products.length === 0 ? 'Nenhum produto ainda.' : 'Nenhum produto corresponde ao filtro.'}
          </p>
          {products.length === 0 ? (
            <>
              <p className="text-sm text-[var(--text-muted)] mt-1">Cadastre seu primeiro produto para começar.</p>
              <button onClick={() => setProductForm('new')} className="mt-4 px-5 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors">+ Novo produto</button>
            </>
          ) : (
            <p className="text-sm text-[var(--text-muted)] mt-1">Tente ajustar a busca ou os filtros acima.</p>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(p => {
            const pLotes = lotesOf(p.id);
            const totalEstoque = pLotes.reduce((a, l) => a + estoqueRestante(l), 0);
            const valorInvestido = pLotes.reduce((a, l) => a + estoqueRestante(l) * l.buyPrice, 0);
            const lucroPotencial = pLotes.reduce((a, l) => a + estoqueRestante(l) * lucroUnitario(l.sellPrice, l.buyPrice), 0);
            const isOpen = expanded.has(p.id);
            const estoqueBaixo = totalEstoque > 0 && p.minStock > 0 && totalEstoque <= p.minStock;
            const esgotado = totalEstoque === 0;

            return (
              <div key={p.id} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
                {/* Product header */}
                <div className="flex items-center gap-4 p-4 cursor-pointer hover:bg-[var(--bg-main)] transition-colors" onClick={() => toggleExpand(p.id)}>
                  <button className="text-[var(--text-muted)]">
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  <div className="w-11 h-11 rounded-xl bg-[var(--bg-main)] border border-[var(--border)] flex items-center justify-center flex-shrink-0">
                    <Package2 size={18} className="text-[var(--text-muted)]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-[var(--text-main)]">{p.name}</p>
                      {esgotado && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-neutral-400/10 text-neutral-400">Esgotado</span>
                      )}
                      {!esgotado && estoqueBaixo && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-500">Estoque baixo</span>
                      )}
                      {p.brand && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bg-main)] text-[var(--text-muted)] border border-[var(--border)]">{p.brand}</span>
                      )}
                      {p.category && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#3b82f6]/10 text-[#3b82f6]">{p.category}</span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {pLotes.length} compra(s) · {totalEstoque} {p.unit || 'un'} em estoque · Venda padrão {fmt(p.sellPrice)}
                      {p.sku && <> · SKU {p.sku}</>}
                    </p>
                  </div>
                  <div className="text-right hidden sm:block">
                    <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate">Lucro potencial</p>
                    <p className={`text-sm font-black ${lucroPotencial >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{fmt(lucroPotencial)}</p>
                  </div>
                  <div className="text-right hidden sm:block">
                    <p className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate">Investido</p>
                    <p className="text-sm font-black text-[var(--text-main)]">{fmt(valorInvestido)}</p>
                  </div>
                  <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                    <button onClick={() => setLoteForm({ product: p })} className="flex items-center gap-1.5 px-2 sm:px-3 py-2 bg-[#3b82f6]/10 text-[#3b82f6] rounded-lg text-xs font-bold hover:bg-[#3b82f6]/20 transition-colors flex-shrink-0">
                      <PackagePlus size={14} /> <span className="hidden sm:inline">Nova compra</span>
                    </button>
                    <button onClick={() => setProductForm(p)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => setDeleting({ type: 'product', id: p.id })} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Lotes */}
                {isOpen && (
                  <div className="border-t border-[var(--border)]">
                    {pLotes.length === 0 ? (
                      <div className="p-6 text-center">
                        <p className="text-sm text-[var(--text-muted)]">Nenhuma compra cadastrada ainda.</p>
                        <button onClick={() => setLoteForm({ product: p })} className="mt-2 text-sm font-bold text-[#3b82f6] hover:underline">+ Adicionar primeira compra</button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-[var(--border)]">
                              {['Data', 'Qtd', 'Restante', 'Custo unit.', 'Venda unit.', 'Lucro unit.', 'Markup', 'Plataforma', 'Fornecedor', 'Status', ''].map(h => (
                                <th key={h} className="px-4 py-2.5 text-left text-[9px] font-black text-[var(--text-muted)] uppercase tracking-[.08em] truncate">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border)]">
                            {pLotes.sort((a, b) => b.createdAt - a.createdAt).map(l => {
                              const lucro = lucroUnitario(l.sellPrice, l.buyPrice);
                              const mk = markup(l.sellPrice, l.buyPrice);
                              const restante = estoqueRestante(l);
                              return (
                                <tr key={l.id} className="hover:bg-[var(--bg-main)] transition-colors">
                                  <td className="px-4 py-2.5 text-sm text-[var(--text-muted)]">{fmtDate(l.buyDate)}</td>
                                  <td className="px-4 py-2.5 text-sm font-semibold text-[var(--text-main)]">{l.quantity}</td>
                                  <td className="px-4 py-2.5 text-sm font-bold text-[var(--text-main)]">{restante}</td>
                                  <td className="px-4 py-2.5 text-sm text-[var(--text-main)]">{fmt(l.buyPrice)}</td>
                                  <td className="px-4 py-2.5 text-sm text-[var(--text-main)]">{fmt(l.sellPrice)}</td>
                                  <td className="px-4 py-2.5 text-sm font-bold"><span className={lucro >= 0 ? 'text-emerald-500' : 'text-red-500'}>{fmt(lucro)}</span></td>
                                  <td className="px-4 py-2.5 text-sm font-bold"><span className={lucro >= 0 ? 'text-emerald-500' : 'text-red-500'}>{mk.toFixed(0)}%</span></td>
                                  <td className="px-4 py-2.5 text-sm text-[var(--text-muted)]">{l.platform}</td>
                                  <td className="px-4 py-2.5 text-sm text-[var(--text-muted)]">{l.supplierName || '—'}</td>
                                  <td className="px-4 py-2.5"><span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${LOTE_STATUS_COLORS[l.status]}`}>{l.status}</span></td>
                                  <td className="px-4 py-2.5">
                                    <div className="flex items-center gap-1">
                                      <button onClick={() => setLoteForm({ product: p, lote: l })} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors">
                                        <Pencil size={14} />
                                      </button>
                                      <button onClick={() => setDeleting({ type: 'lote', id: l.id, productId: p.id })} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 transition-colors">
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
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Product modal */}
      {productForm && (
        <ProductFormModal
          initial={productForm === 'new' ? undefined : productForm}
          onClose={() => setProductForm(null)}
          onSave={handleSaveProduct}
          suppliers={suppliers}
         
        />
      )}

      {/* Delete confirm */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 w-full max-w-sm space-y-4">
            <h3 className="font-black text-[var(--text-main)]">{deleting.type === 'product' ? 'Excluir produto?' : 'Excluir lote?'}</h3>
            <p className="text-sm text-[var(--text-muted)]">
              {deleting.type === 'product' ? 'Todos os lotes vinculados também serão excluídos. Vendas registradas não serão alteradas. Esta ação não pode ser desfeita.' : 'Vendas registradas deste lote não serão alteradas. Esta ação não pode ser desfeita.'}
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleting(null)} className="flex-1 py-3 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)]">Cancelar</button>
              <button onClick={handleDelete} className="flex-1 py-3 bg-red-500 text-white rounded-xl text-sm font-bold hover:bg-red-600 transition-colors">Excluir</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
