import type {
  AutoAppConfig,
  BudgetMap,
  CategoryKey,
  CategoryMeta,
  ExpenseCategory,
  ImpulseItem,
  InstallmentPlan,
  RecurringBill,
  SavingsGoal,
  Transaction,
} from '../types';

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Comida',
  'Transporte',
  'Servicios',
  'Ocio',
  'Compras',
  'Salud',
  'Otros',
];

export const CATEGORY_META: Record<CategoryKey, CategoryMeta> = {
  Comida:     { key: 'Comida', label: 'Comida', emoji: '🍔', color: '#E07A5F' },
  Transporte: { key: 'Transporte', label: 'Transporte', emoji: '🚌', color: '#4EA8DE' },
  Servicios:  { key: 'Servicios', label: 'Servicios', emoji: '⚡', color: '#E9B44C' },
  Ocio:       { key: 'Ocio', label: 'Ocio', emoji: '🎬', color: '#D4728C' },
  Compras:    { key: 'Compras', label: 'Compras', emoji: '🛍️', color: '#D2B48C' },
  Salud:      { key: 'Salud', label: 'Salud', emoji: '💊', color: '#52B788' },
  Otros:      { key: 'Otros', label: 'Otros', emoji: '📌', color: '#9C978E' },
  Ingreso:    { key: 'Ingreso', label: 'Ingreso', emoji: '💰', color: '#52B788' },
};

// Todo arranca limpio desde $0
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
  { id: 'uala', name: 'Ualá', short: 'U', sourceTag: 'Auto · Ualá', active: true },
  { id: 'brubank', name: 'Brubank', short: 'B', sourceTag: 'Auto · Brubank', active: true },
  { id: 'modo', name: 'MODO', short: 'M', sourceTag: 'Auto · MODO', active: false },
  { id: 'banco', name: 'Banco Galicia / BBVA', short: 'BK', sourceTag: 'Auto · Banco', active: false },
];

export const INITIAL_GOALS: SavingsGoal[] = [];
export const INITIAL_RECURRING: RecurringBill[] = [];
export const INITIAL_IMPULSES: ImpulseItem[] = [];
export const INITIAL_INSTALLMENT_PLANS: InstallmentPlan[] = [];
export const INITIAL_TRANSACTIONS: Transaction[] = [];
