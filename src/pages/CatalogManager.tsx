import { useEffect, useState } from 'react';
import { Search, Package2, Lock, Store, ExternalLink, Copy, MessageCircle } from 'lucide-react';
import { useAuth, getUserProfile, UserProfileData } from '../lib/firebase';
import { subscribeCollection, productsRef, lotesRef, updateProduct, recomputeProductStock } from '../lib/db';
import { Product, Lote, PlanTier, estoqueRestante } from '../lib/types';
import { getPlanLimits } from '../lib/plan';

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const inputCls = "w-full px-3 py-2 bg-[var(--bg-main)] border border-[var(--border)] rounded-lg text-sm text-[var(--text-main)] focus:outline-none focus:border-[#3b82f6] focus:ring-2 focus:ring-[#3b82f6]/10 transition-all";

export default function CatalogManagerPage() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [lotes, setLotes] = useState<Lote[]>([]);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [plan, setPlan] = useState<PlanTier>('start');
  const [planLoaded, setPlanLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [limitNotice, setLimitNotice] = useState(false);

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeCollection<Product>(productsRef(user.uid), setProducts);
    const u2 = subscribeCollection<Lote>(lotesRef(user.uid), setLotes);
    getUserProfile(user.uid).then(p => { setProfile(p); setPlan(p?.plan || 'start'); setPlanLoaded(true); });
    return () => { u1(); u2(); };
  }, [user]);

  const limits = getPlanLimits(user?.email, plan);
  const inStoreCount = products.filter(p => p.inCatalog).length;

  const totalEstoque = (productId: string) => lotes.filter(l => l.productId === productId).reduce((a, l) => a + estoqueRestante(l), 0);

  const filtered = products
    .filter(p => (p.status || 'ativo') === 'ativo')
    .filter(p => p.name.toLowerCase().includes(search.toLowerCase()));

  const toggleInCatalog = async (p: Product) => {
    const turningOn = !p.inCatalog;
    if (turningOn && inStoreCount >= limits.maxProductsInStore) {
      setLimitNotice(true);
      return;
    }
    await updateProduct(p.id, { inCatalog: turningOn });
    if (turningOn) {
      // Garante que totalStock/lotePrice estejam atualizados (backfill para
      // produtos cadastrados antes da denormalização).
      await recomputeProductStock(p.id);
    }
  };

  const handleStorePriceChange = async (p: Product, value: string) => {
    const num = value === '' ? undefined : Math.max(0, +value);
    await updateProduct(p.id, { storePrice: num });
  };

  const storeUrl = profile?.username ? `${window.location.origin}/loja/${profile.username}` : '';
  const accentColor = profile?.storeColor || '#3483fa';
  const previewProducts = products.filter(p => p.inCatalog).slice(0, 100);

  if (!planLoaded) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-3 border-[#3b82f6]/30 border-t-[#3b82f6] rounded-full animate-spin" />
      </div>
    );
  }

  if (!limits.hasStore) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-10 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
            <Store size={24} className="text-[var(--text-muted)]" />
          </div>
          <h3 className="font-black text-[var(--text-main)] flex items-center gap-2">
            <Lock size={14} className="text-[var(--text-muted)]" /> Catálogo Online
          </h3>
          <p className="text-sm text-[var(--text-muted)] mt-2 max-w-md">
            Tenha uma vitrine pública (link próprio) com seus produtos, onde o cliente monta o carrinho e finaliza o pedido direto no seu WhatsApp — sem custo de plataforma.
          </p>
          <span className="mt-4 px-4 py-2 bg-[#facc15] text-[#07070f] rounded-xl text-xs font-black">Disponível nos planos Pro e Premium</span>
        </div>
      </div>
    );
  }

  if (!profile?.username) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-10 flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--bg-main)] flex items-center justify-center mb-4">
            <Store size={24} className="text-[var(--text-muted)]" />
          </div>
          <h3 className="font-black text-[var(--text-main)]">Defina o link da sua loja primeiro</h3>
          <p className="text-sm text-[var(--text-muted)] mt-2 max-w-md">
            Antes de escolher os produtos do catálogo, configure o nome de usuário da sua loja em Configurações.
          </p>
          <a href="/configuracoes" className="mt-4 px-5 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors">Ir para Configurações</a>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-main)]">Catálogo Online</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {inStoreCount}/{limits.maxProductsInStore} produto(s) na sua loja virtual.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href={storeUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 px-4 py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors shadow-lg shadow-blue-500/20">
            <ExternalLink size={15} /> Ver loja
          </a>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`Olha minha loja online! 🛍️\n${storeUrl}`)}`}
            target="_blank" rel="noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 text-white rounded-xl text-sm font-bold hover:bg-emerald-600 transition-colors shadow-lg shadow-emerald-500/20">
            <MessageCircle size={15} /> Compartilhar no WhatsApp
          </a>
          <button onClick={() => navigator.clipboard.writeText(storeUrl)} className="flex items-center gap-2 px-4 py-2.5 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors">
            <Copy size={15} /> Copiar link
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-5 items-start">
        {/* Lado esquerdo: lista + toggles */}
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl px-4 py-2.5">
            <Search size={15} className="text-[var(--text-muted)]" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar produto..." className="flex-1 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none" />
          </div>

          <div className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl overflow-hidden">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Package2 size={24} className="text-[var(--text-muted)] mb-3" />
                <p className="font-bold text-[var(--text-main)]">
                  {products.length === 0 ? 'Nenhum produto cadastrado.' : 'Nenhum produto ativo encontrado.'}
                </p>
                <p className="text-sm text-[var(--text-muted)] mt-1">Cadastre produtos (ativos) em Produtos pra disponibilizá-los aqui.</p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {filtered.map(p => {
                  const estoque = totalEstoque(p.id);
                  return (
                    <div key={p.id} className="flex items-center gap-3 p-4">
                      <div className="w-11 h-11 rounded-xl bg-[var(--bg-main)] border border-[var(--border)] flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = 'none')} />
                        ) : (
                          <Package2 size={18} className="text-[var(--text-muted)]" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm text-[var(--text-main)] truncate">{p.name}</p>
                        <p className="text-xs text-[var(--text-muted)]">
                          Padrão {fmt(p.sellPrice)} · {estoque} {p.unit || 'un'} em estoque
                          {estoque === 0 && <span className="text-amber-500"> · sem estoque (não aparece na loja)</span>}
                        </p>
                      </div>
                      {p.inCatalog && (
                        <div className="w-28 flex-shrink-0">
                          <input type="number" min="0" step="0.01" placeholder={fmt(p.sellPrice)} value={p.storePrice ?? ''} onChange={e => handleStorePriceChange(p, e.target.value)} className={inputCls} />
                          <p className="text-[10px] text-[var(--text-muted)] mt-0.5 text-center">Preço na loja</p>
                        </div>
                      )}
                      <button type="button" onClick={() => toggleInCatalog(p)}
                        className={`w-11 h-6 rounded-full transition-colors relative flex-shrink-0 ${p.inCatalog ? 'bg-[#3b82f6]' : 'bg-[var(--bg-main)] border border-[var(--border-strong)]'}`}>
                        <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all shadow ${p.inCatalog ? 'left-6' : 'left-1'}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {limitNotice && (
            <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-sm text-amber-600">
              Limite de {limits.maxProductsInStore} produtos no catálogo do seu plano atingido.
              {limits.maxProductsInStore < 100 && <> Faça upgrade pra liberar mais espaço — <a href="/configuracoes" className="font-bold underline">ver planos</a>.</>}
              <button onClick={() => setLimitNotice(false)} className="ml-2 font-bold underline">Fechar</button>
            </div>
          )}
        </div>

        {/* Lado direito: preview ao vivo */}
        <div className="lg:sticky lg:top-6">
          <p className="text-[10px] font-black text-[var(--text-muted)] uppercase tracking-widest mb-2 text-center">Preview da sua loja</p>
          <div className="bg-black rounded-[2rem] p-2 shadow-2xl mx-auto w-full" style={{ maxWidth: 320 }}>
            <div className="bg-[var(--bg-main)] rounded-[1.6rem] overflow-hidden h-[600px] flex flex-col">
              {/* Header da loja */}
              <div className="bg-[var(--bg-card)] border-b border-[var(--border)] p-4 flex items-center gap-3 flex-shrink-0">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden" style={{ backgroundColor: profile?.storeLogoUrl ? 'transparent' : accentColor }}>
                  {profile?.storeLogoUrl ? (
                    <img src={profile.storeLogoUrl} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = 'none')} />
                  ) : (
                    <Store size={18} className="text-white" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-black text-sm text-[var(--text-main)] truncate">{profile?.storeName || profile?.name || 'Sua loja'}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">{profile?.storeDescription || 'Catálogo de produtos'}</p>
                </div>
              </div>
              {profile?.storeBanner && (
                <div className="text-center text-[11px] font-bold text-white py-1.5 px-3 flex-shrink-0" style={{ backgroundColor: accentColor }}>
                  {profile.storeBanner}
                </div>
              )}
              {/* Produtos */}
              <div className="flex-1 overflow-y-auto scrollbar-thin p-3">
                {previewProducts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-center px-6">
                    <Package2 size={28} className="text-[var(--text-muted)] mb-2" />
                    <p className="text-xs text-[var(--text-muted)]">Nenhum produto ativo no catálogo ainda. Use os toggles à esquerda.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {previewProducts.map(p => (
                      <div key={p.id} className="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl overflow-hidden">
                        <div className="aspect-square bg-[var(--bg-main)] flex items-center justify-center overflow-hidden">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt="" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = 'none')} />
                          ) : (
                            <Package2 size={20} className="text-[var(--text-muted)]" />
                          )}
                        </div>
                        <div className="p-2">
                          <p className="text-[11px] font-bold text-[var(--text-main)] truncate">{p.name}</p>
                          <p className="text-xs font-black" style={{ color: accentColor }}>{fmt(p.storePrice ?? p.sellPrice)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Botão de carrinho fictício */}
              <div className="p-3 border-t border-[var(--border)] flex-shrink-0">
                <div className="w-full py-2.5 rounded-xl text-center text-xs font-black text-white" style={{ backgroundColor: accentColor }}>
                  Ver carrinho
                </div>
              </div>
            </div>
          </div>
          <p className="text-xs text-[var(--text-muted)] text-center mt-3">
            Esse é só um preview — abra <a href={storeUrl} target="_blank" rel="noreferrer" className="text-[#3b82f6] font-bold hover:underline">{storeUrl.replace('https://', '')}</a> pra ver a loja real.
          </p>
        </div>
      </div>
    </div>
  );
}
