export type Platform = 'OLX' | 'Shopee' | 'Mercado Livre' | 'Facebook Marketplace' | 'Instagram' | 'WhatsApp' | 'Outro';
export type LoteStatus = 'Em Estoque' | 'Esgotado';
export type SaleStatus = 'Vendido' | 'Enviado' | 'Pendente' | 'Cancelado';
export type Plan = 'start' | 'pro' | 'premium';
export type PlanTier = Plan;

// Produto = "ficha" do item (nome, preço de venda padrão)
export type ProductStatus = 'ativo' | 'inativo';

export interface Product {
  id: string;
  userId: string;
  name: string;
  brand?: string; // marca
  status: ProductStatus; // ativo/inativo — produtos inativos não aparecem em "Novo lote"
  category?: string;
  description?: string;
  sellPrice: number; // preço de venda padrão / varejo (sugestão para novos lotes)
  wholesalePrice?: number; // preço de atacado (sugestão)
  storePrice?: number;
  minStock: number;  // estoque mínimo — abaixo disso, alerta de "estoque baixo"
  unit?: string; // unidade de medida (ex: un, kg, par, cx)
  sku?: string; // código interno
  inCatalog?: boolean;
  imageUrl?: string; // URL de uma imagem (ex: postimages.org, imgur, etc.)
  // Campos denormalizados — recalculados automaticamente sempre que um lote
  // muda (ver recomputeProductStock em db.ts).
  // poder ler estoque/preço SEM precisar de acesso público à coleção 'lotes'
  // (que contém custo/fornecedor — dados sensíveis do negócio).
  totalStock?: number; // soma de estoqueRestante de todos os lotes do produto
  lotePrice?: number; // sellPrice do lote mais recente com estoque
  createdAt: number;
}

// Lote = uma compra/remessa específica de um produto
export interface Lote {
  id: string;
  userId: string;
  productId: string;
  productName: string;
  quantity: number;       // quantidade comprada
  quantitySold: number;   // quantidade já vendida deste lote
  buyPrice: number;       // custo unitário deste lote
  sellPrice: number;      // preço de venda unitário deste lote
  platform: Platform;
  status: LoteStatus;
  buyDate: string;
  supplierId?: string;
  supplierName?: string;
  notes?: string;
  createdAt: number;
}

// Venda = movimentação de um lote
export interface Sale {
  id: string;
  userId: string;
  loteId: string;
  productId: string;
  productName: string;
  quantity: number;
  buyPrice: number;
  sellPrice: number;
  platform: Platform;
  status: SaleStatus;
  saleDate: string;
  clientId?: string;
  clientName?: string;
  paymentMethodId?: string;
  paymentMethodName?: string;
  feePercent?: number; // % travada no momento da venda
  notes?: string;
  createdAt: number;
  // Contas a Receber (Premium) — ausente/'pago' = recebido à vista normalmente
  paymentStatus?: 'pago' | 'pendente';
  installments?: Installment[];
}

// ── Contas a Receber (Premium) ────────────────────────────
export interface Installment {
  id: string;
  number: number; // 1, 2, 3...
  total: number;  // total de parcelas
  amount: number;
  dueDate: string; // YYYY-MM-DD
  status: 'pendente' | 'pago';
  paidAt?: number;
}

export interface Client {
  id: string;
  userId: string;
  name: string;
  phone: string;
  notes?: string;
  createdAt: number;
}

export interface PaymentMethod {
  id: string;
  userId: string;
  name: string;
  feePercent: number; // ex: 3.2 = 3.2%
  createdAt: number;
}

export type ExpenseCategory = 'Embalagem/Logística' | 'Frete/Entrega' | 'Anúncios/Marketing' | 'Ferramentas/Estrutura' | 'Outros';

export interface Expense {
  id: string;
  userId: string;
  description: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  createdAt: number;
}

export interface UserProfileData {
  name: string;
  email: string;
  whatsapp: string;
  plan: Plan;
}

// ── Helpers de cálculo ────────────────────────────────────
export const lucroUnitario = (sellPrice: number, buyPrice: number) => sellPrice - buyPrice;

// Markup = lucro sobre o custo (usado na ficha de produto/lote)
export const markup = (sellPrice: number, buyPrice: number) =>
  buyPrice > 0 ? ((sellPrice - buyPrice) / buyPrice) * 100 : 0;

// Margem de lucro = lucro sobre o valor de venda (usado em dashboard/analytics)
export const margemLucro = (sellPrice: number, buyPrice: number) =>
  sellPrice > 0 ? ((sellPrice - buyPrice) / sellPrice) * 100 : 0;

// Lucro líquido = lucro bruto - taxa do meio de pagamento (sobre o valor da venda)
export const lucroLiquido = (sellPrice: number, buyPrice: number, feePercent: number = 0) => {
  const taxa = sellPrice * (feePercent / 100);
  return (sellPrice - buyPrice) - taxa;
};

export const estoqueRestante = (lote: Lote) => lote.quantity - lote.quantitySold;

// ── Fornecedores (Premium) ────────────────────────────────
export type SupplierStatus = 'Ativo' | 'Pendente' | 'Inativo';

export interface Supplier {
  id: string;
  userId: string;
  name: string;
  cnpj?: string;
  category?: string;
  city?: string;
  state?: string;
  status: SupplierStatus;
  notes?: string;
  platform?: string; // onde este fornecedor opera (Shopee, WhatsApp, etc.)
  favorite?: boolean; // marcado como favorito
  createdAt: number;
}
