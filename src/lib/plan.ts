import type { PlanTier } from './types';

export const ADMIN_EMAILS = ['natguelalves@gmail.com'];

// Contatos do suporte
export const SUPORTE_WHATSAPP = 'https://wa.me/5553999728023';
export const PIX_KEY = 'a072116d-ecb4-4fad-bd70-931251c26926';

export type { PlanTier };

/**
 * Níveis de CRM/Disparador:
 * - 'none': sem acesso
 * - 'basic': disparo individual por cliente
 * - 'complete': disparo em lote + CRM filtrado (Pro)
 */
export type CrmLevel = 'none' | 'basic' | 'complete';

export interface PlanLimits {
  maxProducts: number;
  crmLevel: CrmLevel;
  advancedFinance: boolean;
  hasSuppliers: boolean;
  // Loja virtual — desativada temporariamente (módulo em revisão)
  hasStore: boolean;
  maxProductsInStore: number;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
  start: {
    maxProducts: Infinity,
    crmLevel: 'complete',
    advancedFinance: true,
    hasSuppliers: true,
    hasStore: false,
    maxProductsInStore: 0,
  },
  pro: {
    maxProducts: Infinity,
    crmLevel: 'complete',
    advancedFinance: true,
    hasSuppliers: true,
    hasStore: false,
    maxProductsInStore: 0,
  },
  premium: {
    maxProducts: Infinity,
    crmLevel: 'complete',
    advancedFinance: true,
    hasSuppliers: true,
    hasStore: false,
    maxProductsInStore: 0,
  },
};

export function getEffectivePlan(email: string | null | undefined, plan: PlanTier | undefined): PlanTier {
  if (email && ADMIN_EMAILS.includes(email)) return 'pro';
  return plan || 'start';
}

export function getPlanLimits(email: string | null | undefined, plan: PlanTier | undefined): PlanLimits {
  return PLAN_LIMITS[getEffectivePlan(email, plan)];
}

export function isProUser(email: string | null | undefined, plan: PlanTier | undefined): boolean {
  const effective = getEffectivePlan(email, plan);
  return effective === 'pro' || effective === 'premium';
}
