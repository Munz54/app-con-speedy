import type {
  AutoAppConfig,
  BudgetMap,
  CategoryMeta,
  ExpenseCategory,
  InstallmentPlan,
  RecurringBill,
  ThemeId,
  Transaction,
  WalletKey,
  WalletMeta,
} from '../types';

export interface ThemeOption {
  id: ThemeId;
  mode: 'dark' | 'light';
  name: string;
  bg: string;
  surface: string;
  accent: string;
  spend: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'dark-blue-orange',
    mode: 'dark',
    name: 'Azul Noche & Naranja',
    bg: '#121824',
    surface: '#1A2232',
    accent: '#E87A48',
    spend: '#E07072',
  },
  {
    id: 'dark-teal',
    mode: 'dark',
    name: 'Pizarra & Turquesa',
    bg: '#121B1E',
    surface: '#1A262A',
    accent: '#2DD4BF',
    spend: '#E28179',
  },
  {
    id: 'dark-plum',
    mode: 'dark',
    name: 'Grafito & Violeta',
    bg: '#181522',
    surface: '#221E30',
    accent: '#A78BFA',
    spend: '#E6818D',
  },
  {
    id: 'light-mist-red',
    mode: 'light',
    name: 'Niebla & Rojo Calmo',
    bg: '#ECEEF2',
    surface: '#F7F8FA',
    accent: '#C8555A',
    spend: '#C2595E',
  },
  {
    id: 'light-ice-teal',
    mode: 'light',
    name: 'Hielo & Petróleo',
    bg: '#E9EFF1',
    surface: '#F5F9FA',
    accent: '#0F766E',
    spend: '#B85C5C',
  },
  {
    id: 'light-stone-plum',
    mode: 'light',
    name: 'Piedra & Ciruela',
    bg: '#EEEBF2',
    surface: '#F8F6FA',
    accent: '#7C4DDB',
    spend: '#B95872',
  },
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Comida',
  'Transporte',
  'Servicios',
  'Ocio',
  'Compras',
  'Salud',
  'Otros',
];

export const CATEGORY_META: Record<ExpenseCategory, CategoryMeta> = {
  Comida:     { key: 'Comida', label: 'Comida', emoji: '🍔', color: '#E87A48' },
  Transporte: { key: 'Transporte', label: 'Transporte', emoji: '🚌', color: '#38BDF8' },
  Servicios:  { key: 'Servicios', label: 'Servicios', emoji: '⚡', color: '#D96B52' },
  Ocio:       { key: 'Ocio', label: 'Ocio', emoji: '🎬', color: '#C084FC' },
  Compras:    { key: 'Compras', label: 'Compras', emoji: '🛍️', color: '#E06C75' },
  Salud:      { key: 'Salud', label: 'Salud', emoji: '💊', color: '#2DD4BF' },
  Otros:      { key: 'Otros', label: 'Otros', emoji: '📌', color: '#94A3B8' },
};

export const WALLET_KEYS: WalletKey[] = [
  'Mercado Pago',
  'Cuenta DNI',
  'BNA+',
  'MODO',
  'Efectivo',
  'Tarjeta',
];

export const WALLET_META: Record<WalletKey, WalletMeta> = {
  'Mercado Pago': {
    key: 'Mercado Pago',
    label: 'Mercado Pago',
    short: 'MP',
    color: '#00A6E8',
    softBg: 'rgba(0, 166, 232, 0.14)',
  },
  'Cuenta DNI': {
    key: 'Cuenta DNI',
    label: 'Cuenta DNI',
    short: 'DNI',
    color: '#10B981',
    softBg: 'rgba(16, 185, 129, 0.14)',
  },
  'BNA+': {
    key: 'BNA+',
    label: 'BNA+',
    short: 'BNA',
    color: '#3B82F6',
    softBg: 'rgba(59, 130, 246, 0.14)',
  },
  MODO: {
    key: 'MODO',
    label: 'MODO',
    short: 'MD',
    color: '#A855F7',
    softBg: 'rgba(168, 85, 247, 0.14)',
  },
  Efectivo: {
    key: 'Efectivo',
    label: 'Efectivo',
    short: 'EF',
    color: '#E87A48',
    softBg: 'rgba(232, 122, 72, 0.14)',
  },
  Tarjeta: {
    key: 'Tarjeta',
    label: 'Tarjeta',
    short: 'TC',
    color: '#EC4899',
    softBg: 'rgba(236, 72, 153, 0.14)',
  },
};

export function resolveTransactionWallet(tx: Pick<Transaction, 'wallet' | 'source'>): WalletKey {
  if (tx.wallet) return tx.wallet;
  if (tx.source === 'Auto · MP') return 'Mercado Pago';
  if (tx.source === 'Auto · Cuenta DNI') return 'Cuenta DNI';
  if (tx.source === 'Auto · BNA+') return 'BNA+';
  if (tx.source === 'Auto · MODO') return 'MODO';
  if (tx.source === 'Comprobante') return 'Mercado Pago';
  return 'Efectivo';
}

export const INITIAL_BUDGETS: BudgetMap = {
  Comida: 0,
  Transporte: 0,
  Servicios: 0,
  Ocio: 0,
  Compras: 0,
  Salud: 0,
  Otros: 0,
};

export const INITIAL_AUTO_APPS: AutoAppConfig[] = [
  { id: 'mp', name: 'Mercado Pago', short: 'MP', sourceTag: 'Auto · MP', active: true },
  { id: 'cuentadni', name: 'Cuenta DNI', short: 'DNI', sourceTag: 'Auto · Cuenta DNI', active: true },
  { id: 'bnaplus', name: 'BNA+', short: 'BNA', sourceTag: 'Auto · BNA+', active: true },
  { id: 'modo', name: 'MODO', short: 'MD', sourceTag: 'Auto · MODO', active: true },
];

export const INITIAL_RECURRING: RecurringBill[] = [];
export const INITIAL_INSTALLMENT_PLANS: InstallmentPlan[] = [];
export const INITIAL_TRANSACTIONS: Transaction[] = [];
