import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, query, where, onSnapshot, runTransaction, getDocs, getDoc, deleteField
} from 'firebase/firestore';
import { db } from './firebase';
import { Product, Lote, LoteStatus, Sale, SaleStatus, Client, PaymentMethod, Expense, Supplier, estoqueRestante } from './types';

/**
 * O Firestore lança erro ao receber `undefined` em qualquer campo
 * (addDoc/setDoc/updateDoc/transações), e isso não está configurado para ser
 * ignorado. Como o app usa o padrão `campo: valor || undefined` em vários
 * formulários (campos opcionais), esses dois helpers limpam o objeto antes de
 * enviar ao Firestore:
 *
 * - `omitUndefined`: para CRIAÇÃO (addDoc/tx.set) — remove a chave por
 *   completo, equivalente a "campo não existe".
 * - `withDeletes`: para EDIÇÃO (updateDoc) — troca `undefined` por
 *   `deleteField()`, removendo o campo do documento existente (ex: usuário
 *   limpou o campo "Marca" ou "Preço na loja").
 */
function omitUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k in obj) {
    if (obj[k] !== undefined) out[k] = obj[k];
  }
  return out;
}

function withDeletes<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const k in obj) {
    out[k] = obj[k] === undefined ? deleteField() : obj[k];
  }
  return out;
}

// ── Products (ficha do item) ─────────────────────────────
export const productsRef = (userId: string) =>
  query(collection(db, 'products'), where('userId', '==', userId));

export const addProduct = (data: Omit<Product, 'id'>) =>
  addDoc(collection(db, 'products'), omitUndefined(data));

export const updateProduct = (id: string, data: Partial<Product>) =>
  updateDoc(doc(db, 'products', id), withDeletes(data));

export async function deleteProduct(id: string) {
  // Deleta todos os lotes filhos antes de deletar o produto
  const snap = await getDocs(lotesByProductRef(id));
  const deletePromises = snap.docs.map(d => deleteDoc(d.ref));
  await Promise.all(deletePromises);
  await deleteDoc(doc(db, 'products', id));
}

// ── Lotes (compras/estoque) ───────────────────────────────
export const lotesRef = (userId: string) =>
  query(collection(db, 'lotes'), where('userId', '==', userId));

const lotesByProductRef = (productId: string) =>
  query(collection(db, 'lotes'), where('productId', '==', productId));

/**
 * Recalcula os campos denormalizados do produto (totalStock/lotePrice) a
 * partir dos lotes atuais. Chamado sempre que um lote é criado, editado,
 * excluído, ou quando uma venda/cancelamento altera quantitySold. Mantém a
 * loja pública funcionando sem precisar ler 'lotes' diretamente.
 */
export async function recomputeProductStock(productId: string) {
  try {
    const snap = await getDocs(lotesByProductRef(productId));
    const lotesArr = snap.docs.map(d => d.data() as Lote);
    const totalStock = lotesArr.reduce((a, l) => a + estoqueRestante(l), 0);
    const lastWithStock = lotesArr
      .filter(l => estoqueRestante(l) > 0)
      .sort((a, b) => b.createdAt - a.createdAt)[0];
    await updateDoc(doc(db, 'products', productId), withDeletes({
      totalStock,
      lotePrice: lastWithStock?.sellPrice,
    }));
  } catch (err) {
    // Best-effort: não deve interromper a operação principal (ex: produto
    // já excluído, mas o lote permanece órfão).
    console.warn('recomputeProductStock falhou para', productId, err);
  }
}

export async function addLote(data: Omit<Lote, 'id'>) {
  const ref = await addDoc(collection(db, 'lotes'), omitUndefined(data));
  await recomputeProductStock(data.productId);
  return ref;
}

export async function updateLote(id: string, productId: string, data: Partial<Lote>) {
  await updateDoc(doc(db, 'lotes', id), withDeletes(data));
  await recomputeProductStock(productId);
}

export async function deleteLote(id: string, productId: string) {
  await deleteDoc(doc(db, 'lotes', id));
  await recomputeProductStock(productId);
}

// ── Sales (vendas) ────────────────────────────────────────
export const salesRef = (userId: string) =>
  query(collection(db, 'sales'), where('userId', '==', userId));

/**
 * Registra uma venda E atualiza o estoque do lote dentro de uma transação,
 * garantindo que quantitySold nunca passe de quantity.
 */
export async function registerSale(
  lote: Lote,
  saleData: Omit<Sale, 'id' | 'loteId' | 'productId' | 'productName' | 'buyPrice'>
) {
  const loteRef = doc(db, 'lotes', lote.id);
  const saleRef = doc(collection(db, 'sales'));

  await runTransaction(db, async (tx) => {
    const loteSnap = await tx.get(loteRef);
    if (!loteSnap.exists()) throw new Error('Lote não encontrado');
    const currentLote = loteSnap.data() as Lote;
    const restante = estoqueRestante(currentLote);

    if (saleData.quantity > restante) {
      throw new Error(`Estoque insuficiente. Disponível: ${restante}`);
    }

    const newQtySold = currentLote.quantitySold + saleData.quantity;
    const newStatus = newQtySold >= currentLote.quantity ? 'Esgotado' : 'Em Estoque';

    tx.update(loteRef, { quantitySold: newQtySold, status: newStatus });
    tx.set(saleRef, omitUndefined({
      ...saleData,
      loteId: lote.id,
      productId: lote.productId,
      productName: lote.productName,
      buyPrice: lote.buyPrice,
    }));
  });

  await recomputeProductStock(lote.productId);
  return saleRef.id;
}

/**
 * Cancela uma venda: estorna a quantidade pro lote de origem (revertendo o
 * status do lote pra "Em Estoque" se necessário) e marca a venda como
 * "Cancelado" — o registro permanece visível no histórico, mas com impacto
 * zero em faturamento/lucro (cálculos no front-end ignoram vendas Canceladas).
 */
export async function cancelSale(sale: Sale) {
  const loteRef = doc(db, 'lotes', sale.loteId);
  const saleRef = doc(db, 'sales', sale.id);

  await runTransaction(db, async (tx) => {
    if (sale.status === 'Cancelado') return;

    const loteSnap = await tx.get(loteRef);
    if (loteSnap.exists()) {
      const currentLote = loteSnap.data() as Lote;
      const newQtySold = Math.max(0, currentLote.quantitySold - sale.quantity);
      const newStatus = newQtySold >= currentLote.quantity ? 'Esgotado' : 'Em Estoque';
      tx.update(loteRef, { quantitySold: newQtySold, status: newStatus });
    }
    tx.update(saleRef, { status: 'Cancelado' });
  });

  await recomputeProductStock(sale.productId);
}

/**
 * Restaura uma venda cancelada: volta o status pro anterior e re-desconta
 * a quantidade no lote de origem.
 */
export async function restoreSale(sale: Sale, previousStatus: SaleStatus = 'Vendido') {
  const loteRef = doc(db, 'lotes', sale.loteId);
  const saleRef = doc(db, 'sales', sale.id);

  await runTransaction(db, async (tx) => {
    if (sale.status !== 'Cancelado') return;

    const loteSnap = await tx.get(loteRef);
    if (loteSnap.exists()) {
      const currentLote = loteSnap.data() as Lote;
      const newQtySold = currentLote.quantitySold + sale.quantity;
      const newStatus = newQtySold >= currentLote.quantity ? 'Esgotado' : 'Em Estoque';
      tx.update(loteRef, { quantitySold: newQtySold, status: newStatus });
    }
    tx.update(saleRef, { status: previousStatus });
  });

  await recomputeProductStock(sale.productId);
}

/**
 * Exclui uma venda permanentemente. Se não estava cancelada, devolve o
 * estoque ao lote antes de deletar.
 */
export async function deleteSale(sale: Sale) {
  const saleRef = doc(db, 'sales', sale.id);

  if (sale.status !== 'Cancelado') {
    // Devolve estoque antes de deletar
    const loteRef = doc(db, 'lotes', sale.loteId);
    const loteSnap = await getDoc(loteRef);
    if (loteSnap.exists()) {
      await runTransaction(db, async (tx) => {
        const lote = (await tx.get(loteRef)).data() as Lote;
        const newQtySold = Math.max(0, lote.quantitySold - sale.quantity);
        const newStatus = newQtySold >= lote.quantity ? 'Esgotado' : 'Em Estoque';
        tx.update(loteRef, { quantitySold: newQtySold, status: newStatus });
        tx.delete(saleRef);
      });
      await recomputeProductStock(sale.productId);
      return;
    }
  }

  await deleteDoc(saleRef);
}

/**
 * Campos editáveis: sellPrice, platform, status, saleDate, clientId,
 * clientName, paymentMethodId, paymentMethodName, feePercent, notes.
 */
export async function updateSale(saleId: string, data: Partial<Sale>, originalSale?: Sale) {
  const saleRef = doc(db, 'sales', saleId);

  const hasOriginalLote = originalSale && !!originalSale.loteId;
  const loteChanged = hasOriginalLote && data.loteId && data.loteId !== originalSale.loteId;
  const qtyChanged = hasOriginalLote && data.quantity !== undefined && data.quantity !== originalSale.quantity;

  // Se a venda não tinha lote original, apenas salva os campos sem mexer em estoque
  if (!hasOriginalLote) {
    // Se agora tem um lote selecionado, desconta o estoque
    if (data.loteId) {
      const newLoteRef = doc(db, 'lotes', data.loteId);
      const newQty = data.quantity ?? 1;
      await runTransaction(db, async (tx) => {
        const newLoteSnap = await tx.get(newLoteRef);
        if (!newLoteSnap.exists()) throw new Error('Lote não encontrado');
        const newLote = newLoteSnap.data() as Lote;
        const newQtySold = newLote.quantitySold + newQty;
        if (newQtySold > newLote.quantity) throw new Error(`Estoque insuficiente. Disponível: ${estoqueRestante(newLote)}`);
        const newStatus = newQtySold >= newLote.quantity ? 'Esgotado' : 'Em Estoque';
        tx.update(newLoteRef, { quantitySold: newQtySold, status: newStatus });
        const updatedData = { ...data, productId: newLote.productId, productName: newLote.productName, buyPrice: newLote.buyPrice };
        tx.update(saleRef, withDeletes(updatedData));
      });
      await recomputeProductStock((await getDoc(newLoteRef)).data()?.productId || '');
    } else {
      await updateDoc(saleRef, withDeletes(data));
    }
    return;
  }

  if (originalSale && (loteChanged || qtyChanged)) {
    const originalLoteRef = doc(db, 'lotes', originalSale.loteId);
    const newLoteId = data.loteId || originalSale.loteId;
    const newLoteRef = doc(db, 'lotes', newLoteId);
    const newQty = data.quantity ?? originalSale.quantity;

    // Verifica se o lote original ainda existe antes de tentar a transação
    const originalLoteCheck = await getDoc(originalLoteRef);
    if (!originalLoteCheck.exists()) {
      await updateDoc(saleRef, withDeletes(data));
      return;
    }

    await runTransaction(db, async (tx) => {
      const originalLoteSnap = await tx.get(originalLoteRef);
      if (!originalLoteSnap.exists()) throw new Error('Lote original não encontrado');
      const originalLote = originalLoteSnap.data() as Lote;

      if (loteChanged) {
        const restoredQtySold = Math.max(0, originalLote.quantitySold - originalSale.quantity);
        const restoredStatus = restoredQtySold >= originalLote.quantity ? 'Esgotado' : 'Em Estoque';
        tx.update(originalLoteRef, { quantitySold: restoredQtySold, status: restoredStatus });

        const newLoteSnap = await tx.get(newLoteRef);
        if (!newLoteSnap.exists()) throw new Error('Novo lote não encontrado');
        const newLote = newLoteSnap.data() as Lote;
        const newQtySold = newLote.quantitySold + newQty;
        if (newQtySold > newLote.quantity) throw new Error(`Estoque insuficiente no lote selecionado. Disponível: ${estoqueRestante(newLote)}`);
        const newStatus = newQtySold >= newLote.quantity ? 'Esgotado' : 'Em Estoque';
        tx.update(newLoteRef, { quantitySold: newQtySold, status: newStatus });

        const updatedData = { ...data, productId: newLote.productId, productName: newLote.productName, buyPrice: newLote.buyPrice };
        tx.update(saleRef, withDeletes(updatedData));
      } else {
        const diff = newQty - originalSale.quantity;
        const newQtySold = originalLote.quantitySold + diff;
        if (newQtySold > originalLote.quantity) throw new Error(`Estoque insuficiente. Disponível: ${estoqueRestante(originalLote)}`);
        if (newQtySold < 0) throw new Error('Quantidade inválida.');
        const newStatus = newQtySold >= originalLote.quantity ? 'Esgotado' : 'Em Estoque';
        tx.update(originalLoteRef, { quantitySold: newQtySold, status: newStatus });
        tx.update(saleRef, withDeletes(data));
      }
    });

    if (loteChanged) {
      await recomputeProductStock(originalSale.productId);
      const newLoteSnap = await getDoc(doc(db, 'lotes', newLoteId));
      if (newLoteSnap.exists()) {
        const newProductId = (newLoteSnap.data() as Lote).productId;
        if (newProductId !== originalSale.productId) await recomputeProductStock(newProductId);
      }
    } else {
      await recomputeProductStock(originalSale.productId);
    }
    return;
  }

  await updateDoc(saleRef, withDeletes(data));
}
/**
 * Contas a Receber (Premium): marca uma parcela específica de uma venda como
 * paga. Se for a última parcela pendente, atualiza sale.paymentStatus pra
 * 'pago'.
 */
export async function markInstallmentPaid(sale: Sale, installmentId: string) {
  const saleRef = doc(db, 'sales', sale.id);
  const installments = (sale.installments || []).map(i =>
    i.id === installmentId ? { ...i, status: 'pago' as const, paidAt: Date.now() } : i
  );
  const allPaid = installments.every(i => i.status === 'pago');
  await updateDoc(saleRef, { installments, paymentStatus: allPaid ? 'pago' : 'pendente' });
}

// ── Clients ───────────────────────────────────────────────
export const clientsRef = (userId: string) =>
  query(collection(db, 'clients'), where('userId', '==', userId));

export const addClient = (data: Omit<Client, 'id'>) =>
  addDoc(collection(db, 'clients'), data);

export const updateClient = (id: string, data: Partial<Client>) =>
  updateDoc(doc(db, 'clients', id), data);

export const deleteClient = (id: string) =>
  deleteDoc(doc(db, 'clients', id));

// ── Payment Methods (formas de pagamento e taxas) ─────────
export const paymentMethodsRef = (userId: string) =>
  query(collection(db, 'paymentMethods'), where('userId', '==', userId));

export const addPaymentMethod = (data: Omit<PaymentMethod, 'id'>) =>
  addDoc(collection(db, 'paymentMethods'), data);

export const updatePaymentMethod = (id: string, data: Partial<PaymentMethod>) =>
  updateDoc(doc(db, 'paymentMethods', id), data);

export const deletePaymentMethod = (id: string) =>
  deleteDoc(doc(db, 'paymentMethods', id));

const DEFAULT_PAYMENT_METHODS: Array<{ name: string; feePercent: number }> = [
  { name: 'Pix', feePercent: 0 },
  { name: 'Dinheiro', feePercent: 0 },
  { name: 'Cartão de Débito', feePercent: 2 },
  { name: 'Cartão de Crédito', feePercent: 4 },
];

/**
 * Cria métodos de pagamento padrão se o usuário ainda não tiver nenhum.
 * Idempotente: só cria se a coleção estiver vazia.
 */
export async function seedDefaultPaymentMethods(userId: string) {
  const snap = await getDocs(query(collection(db, 'paymentMethods'), where('userId', '==', userId)));
  if (!snap.empty) return;
  await Promise.all(DEFAULT_PAYMENT_METHODS.map(m =>
    addDoc(collection(db, 'paymentMethods'), { ...m, userId, createdAt: Date.now() })
  ));
}

// ── Expenses (gastos operacionais) ────────────────────────
export const expensesRef = (userId: string) =>
  query(collection(db, 'expenses'), where('userId', '==', userId));

export const addExpense = (data: Omit<Expense, 'id'>) =>
  addDoc(collection(db, 'expenses'), data);

export const updateExpense = (id: string, data: Partial<Expense>) =>
  updateDoc(doc(db, 'expenses', id), data);

export const deleteExpense = (id: string) =>
  deleteDoc(doc(db, 'expenses', id));

// ── Fornecedores (Premium) ────────────────────────────────
export const suppliersRef = (userId: string) =>
  query(collection(db, 'suppliers'), where('userId', '==', userId));

export const addSupplier = (data: Omit<Supplier, 'id'>) =>
  addDoc(collection(db, 'suppliers'), data);

export const updateSupplier = (id: string, data: Partial<Supplier>) =>
  updateDoc(doc(db, 'suppliers', id), data);

export const deleteSupplier = (id: string) =>
  deleteDoc(doc(db, 'suppliers', id));

// ── Catálogo público (loja virtual) ──────────────────────
/**
 * Busca os produtos públicos do usuário (inCatalog == true). Lê SOMENTE
 * 'products' — propositalmente NÃO lê 'lotes', que contém custo/fornecedor
 * (dados sensíveis do negócio do revendedor). Estoque/preço vêm dos campos
 * denormalizados totalStock/lotePrice (ver recomputeProductStock).
 */
export async function getPublicCatalog(userId: string): Promise<{ products: Product[] }> {
  const productsSnap = await getDocs(
    query(collection(db, 'products'), where('userId', '==', userId), where('inCatalog', '==', true))
  );
  const products = productsSnap.docs.map(d => ({ id: d.id, ...(d.data() as object) })) as unknown as Product[];
  return { products };
}

/**
 * Recalcula o quantitySold de TODOS os lotes do usuário com base nas vendas
 * reais registradas (não canceladas). Corrige inconsistências causadas por
 * edições, cancelamentos ou registros manuais incorretos.
 */
export async function recalculateAllStock(userId: string): Promise<void> {
  // 1. Busca todos os lotes do usuário
  const lotesSnap = await getDocs(lotesRef(userId));
  const allLotes = lotesSnap.docs.map(d => ({ id: d.id, ...(d.data() as object) })) as unknown as Lote[];

  // 2. Busca todas as vendas ativas (não canceladas)
  const salesSnap = await getDocs(query(
    collection(db, 'sales'),
    where('userId', '==', userId)
  ));
  const allSales = salesSnap.docs.map(d => ({ id: d.id, ...(d.data() as object) })) as unknown as Sale[];
  const activeSales = allSales.filter(s => s.status !== 'Cancelado');

  // 3. Agrupa quantidades vendidas por loteId
  const qtdByLote: Record<string, number> = {};
  activeSales.forEach(s => {
    if (s.loteId) {
      qtdByLote[s.loteId] = (qtdByLote[s.loteId] || 0) + s.quantity;
    }
  });

  // 4. Atualiza cada lote com o quantitySold correto
  const updates = allLotes.map(async (lote) => {
    const correctQtySold = qtdByLote[lote.id] || 0;
    if (correctQtySold === lote.quantitySold) return; // já está correto

    const newStatus: LoteStatus = correctQtySold >= lote.quantity ? 'Esgotado' : 'Em Estoque';
    await updateDoc(doc(db, 'lotes', lote.id), {
      quantitySold: correctQtySold,
      status: newStatus,
    });
  });

  await Promise.all(updates);

  // 5. Recalcula totalStock de todos os produtos afetados
  const productIds = [...new Set(allLotes.map(l => l.productId))];
  await Promise.all(productIds.map(id => recomputeProductStock(id)));
}
export function subscribeCollection<T extends { createdAt?: number }>(
  q: ReturnType<typeof query>,
  callback: (items: T[]) => void
) {
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map(d => ({ id: d.id, ...(d.data() as object) })) as unknown as T[];
    items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    callback(items);
  }, (error) => {
    console.error('Firestore subscription error:', error);
  });
}
