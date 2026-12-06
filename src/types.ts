export type ExpenseCategory =
  | 'Comida'
  | 'Transporte'
  | 'Servicios'
  | 'Ocio'
  | 'Compras'
  | 'Salud'
  | 'Otros';

export type CategoryKey = ExpenseCategory;

export type ExpenseKind = 'fixed' | 'variable';

export type ThemeId =
  | 'dark-blue-orange'
  | 'dark-teal'
  | 'dark-plum'
  | 'light-mist-red'
  | 'light-ice-teal'
  | 'light-stone-plum';

export type WalletKey =
  | 'Mercado Pago'
  | 'Cuenta DNI'
  | 'BNA+'
  | 'MODO'
  | 'Efectivo'
  | 'Tarjeta';

export type TransactionSource =
  | 'Manual'
  | 'Auto · MP'
  | 'Auto · Cuenta DNI'
  | 'Auto · BNA+'
  | 'Auto · MODO'
  | 'Comprobante'
  | 'Recurrente';

export interface Transaction {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseKind?: ExpenseKind;
  wallet?: WalletKey;
  source: TransactionSource;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface InstallmentPlan {
  id: string;
  title: string;
  category: ExpenseCategory;
  baseAmount: number;
  interestPct: number;
  totalWithInterest: number;
  installments: number;
  monthlyAmount: number;
  paidCount: number;
  startDate: string; // YYYY-MM-DD
}

export interface CategoryMeta {
  key: ExpenseCategory;
  label: string;
  emoji: string;
  color: string;
}

export interface WalletMeta {
  key: WalletKey;
  label: string;
  short: string;
  color: string;
  softBg: string;
}

export type BudgetMap = Record<ExpenseCategory, number>;

export interface RecurringBill {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  dayOfMonth: number;
  paidThisMonth: boolean;
}

export interface AutoAppConfig {
  id: string;
  name: string;
  short: string;
  sourceTag: TransactionSource;
  active: boolean;
}

export type DateFilterMode = 'all' | 'day' | 'range' | 'month';

export interface DateFilterState {
  mode: DateFilterMode;
  day: string;
  rangeStart: string;
  rangeEnd: string;
  month: string;
}

export type TabKey = 'home' | 'movements' | 'analysis' | 'decide' | 'auto';
