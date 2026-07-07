import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShoppingCart, Plus, Minus, X, Package, Send } from 'lucide-react';
import { getUserByUsername, UserProfileData } from '../lib/firebase';
import { getPublicCatalog } from '../lib/db';
import { getPlanLimits } from '../lib/plan';
import { Product } from '../lib/types';

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, '');
  if (digits.startsWith('55')) return digits;
  return '55' + digits;
}

interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  maxQty: number;
}

export default function CatalogPage() {
  const { username } = useParams<{ username: string }>();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [storeUnavailable, setStoreUnavailable] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!username) return;
    (async () => {
      const result = await getUserByUsername(username);
      if (!result) { setNotFound(true); setLoading(false); return; }
      setProfile(result.profile);
      // Free não tem loja (hasStore: false) — mesmo que o usuário tenha
      // catálogo configurado de quando era Pro/Premium, a loja fica indisponível.
      if (!getPlanLimits(result.profile.email, result.profile.plan).hasStore) {
        setStoreUnavailable(true);
        setLoading(false);
        return;
      }
      const { products } = await getPublicCatalog(result.uid);
      setProducts(products.filter(p => (p.status || 'ativo') !== 'inativo'));
      setLoading(false);
    })();
  }, [username]);

  // Estoque/preço vêm denormalizados do produto (totalStock/lotePrice),
  // evitando leitura pública de 'lotes' (que tem custo/fornecedor).
  const productStock = (product: Product) => {
    const restante = product.totalStock ?? 0;
    const price = product.storePrice ?? product.lotePrice;
    return { restante, price };
  };

  const available = products
    .map(p => ({ product: p, ...productStock(p) }))
    .filter(p => p.restante > 0 && p.price !== undefined)
    .filter(p => p.product.name.toLowerCase().includes(search.toLowerCase()));

  const accentColor = profile?.storeColor || '#3483fa';

  const addToCart = (product: Product, price: number, maxQty: number) => {
    setCart(prev => {
      const existing = prev.find(c => c.productId === product.id);
      if (existing) {
        if (existing.qty >= maxQty) return prev;
        return prev.map(c => c.productId === product.id ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { productId: product.id, name: product.name, price, qty: 1, maxQty }];
    });
  };

  const changeQty = (productId: string, delta: number) => {
    setCart(prev => prev
      .map(c => c.productId === productId ? { ...c, qty: Math.min(c.maxQty, Math.max(1, c.qty + delta)) } : c)
    );
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(c => c.productId !== productId));
  };

  const cartTotal = cart.reduce((a, c) => a + c.price * c.qty, 0);
  const cartCount = cart.reduce((a, c) => a + c.qty, 0);

  const handleSendOrder = () => {
    if (!profile?.whatsapp || cart.length === 0) return;
    const lines = cart.map(c => `• ${c.qty}x ${c.name} — ${fmt(c.price * c.qty)}`).join('\n');
    const msg = encodeURIComponent(
      `Olá! Gostaria de fazer um pedido:\n\n${lines}\n\n*Total: ${fmt(cartTotal)}*`
    );
    const phone = normalizePhone(profile.whatsapp);
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-main)]">
        <div className="w-10 h-10 border-3 border-[#3b82f6]/30 border-t-[#3b82f6] rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-main)] p-6 text-center">
        <Package size={40} className="text-[var(--text-muted)] mb-4" />
        <h1 className="text-xl font-black text-[var(--text-main)]">Loja não encontrada</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">Verifique se o link está correto.</p>
      </div>
    );
  }

  if (storeUnavailable) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-main)] p-6 text-center">
        <Package size={40} className="text-[var(--text-muted)] mb-4" />
        <h1 className="text-xl font-black text-[var(--text-main)]">Loja indisponível</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">Esta loja não está disponível no momento.</p>
      </div>
    );
  }

  if (profile.storeActive === false) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-main)] p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center mb-4">
          <Package size={24} className="text-[var(--text-muted)]" />
        </div>
        <h1 className="text-xl font-black text-[var(--text-main)]">{profile.storeName || profile.name} está temporariamente fechada</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">Volte em breve!</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-main)]">
      {/* Header */}
      <header className="bg-[var(--bg-card)] border-b border-[var(--border)] sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ backgroundColor: profile.storeLogoUrl ? 'transparent' : accentColor }}>
            {profile.storeLogoUrl ? (
              <img src={profile.storeLogoUrl} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = 'none')} />
            ) : (
              <Package size={20} className="text-white" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-black text-[var(--text-main)] truncate">{profile.storeName || profile.name || 'Loja'}</p>
            <p className="text-xs text-[var(--text-muted)] truncate">{profile.storeDescription || 'Catálogo de produtos'}</p>
          </div>
          <button onClick={() => setCartOpen(true)} className="relative w-10 h-10 rounded-xl text-white flex items-center justify-center flex-shrink-0" style={{ backgroundColor: accentColor }}>
            <ShoppingCart size={18} />
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center">{cartCount}</span>
            )}
          </button>
        </div>
        {profile.storeBanner && (
          <div className="text-center text-xs font-bold text-white py-1.5 px-4" style={{ backgroundColor: accentColor }}>
            {profile.storeBanner}
          </div>
        )}
      </header>

      {/* Search */}
      <div className="max-w-5xl mx-auto px-4 pt-4">
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar produto..."
          className="w-full px-4 py-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#3b82f6]"
        />
      </div>

      {/* Products grid */}
      <div className="max-w-5xl mx-auto px-4 py-4">
        {available.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Package size={32} className="text-[var(--text-muted)] mb-3" />
            <p className="font-bold text-[var(--text-main)]">Nenhum produto disponível agora.</p>
            <p className="text-sm text-[var(--text-muted)] mt-1">Volte em breve!</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {available.map(({ product, price, restante }) => {
              const inCart = cart.find(c => c.productId === product.id);
              return (
                <div key={product.id} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-4 flex flex-col">
                  <div className="w-full aspect-square bg-[var(--bg-main)] rounded-xl flex items-center justify-center mb-3 overflow-hidden">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = 'none')} />
                    ) : (
                      <Package size={32} className="text-[var(--text-muted)]" />
                    )}
                  </div>
                  <p className="text-sm font-bold text-[var(--text-main)] flex-1">{product.name}</p>
                  <p className="text-lg font-black mt-1" style={{ color: accentColor }}>{fmt(price!)}</p>
                  <button
                    onClick={() => addToCart(product, price!, restante)}
                    disabled={!!inCart && inCart.qty >= restante}
                    className="w-full mt-2 py-2.5 text-white rounded-xl text-sm font-bold transition-opacity hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: accentColor }}
                  >
                    <Plus size={14} /> {inCart ? `No carrinho (${inCart.qty})` : 'Adicionar'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cart drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4">
          <div className="bg-[var(--bg-card)] w-full sm:max-w-md sm:rounded-2xl rounded-t-3xl shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
              <h2 className="font-black text-[var(--text-main)]">Seu pedido</h2>
              <button onClick={() => setCartOpen(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-main)]">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-2">
              {cart.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)] text-center py-8">Seu carrinho está vazio.</p>
              ) : cart.map(c => (
                <div key={c.productId} className="flex items-center gap-3 p-3 bg-[var(--bg-main)] rounded-xl">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[var(--text-main)] truncate">{c.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">{fmt(c.price)} cada</p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button onClick={() => changeQty(c.productId, -1)} className="w-7 h-7 rounded-lg bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center text-[var(--text-main)]"><Minus size={12} /></button>
                    <span className="text-sm font-bold text-[var(--text-main)] w-5 text-center">{c.qty}</span>
                    <button onClick={() => changeQty(c.productId, 1)} disabled={c.qty >= c.maxQty} className="w-7 h-7 rounded-lg bg-[var(--bg-card)] border border-[var(--border)] flex items-center justify-center text-[var(--text-main)] disabled:opacity-40"><Plus size={12} /></button>
                  </div>
                  <p className="text-sm font-black text-[var(--text-main)] w-20 text-right flex-shrink-0">{fmt(c.price * c.qty)}</p>
                  <button onClick={() => removeFromCart(c.productId)} className="text-[var(--text-muted)] hover:text-red-500 flex-shrink-0"><X size={14} /></button>
                </div>
              ))}
            </div>

            {cart.length > 0 && (
              <div className="p-4 border-t border-[var(--border)] space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-black text-[var(--text-main)]">Total</p>
                  <p className="text-xl font-black text-[var(--text-main)]">{fmt(cartTotal)}</p>
                </div>
                <button onClick={handleSendOrder} className="w-full py-3.5 bg-emerald-500 text-white rounded-xl font-black text-sm hover:bg-emerald-600 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20">
                  <Send size={16} /> Enviar Pedido pelo WhatsApp
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
