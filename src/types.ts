export type ExpenseCategory =
  | 'Comida'
  | 'Transporte'
  | 'Servicios'
  | 'Ocio'
  | 'Compras'
  | 'Salud'
  | 'Otros';

export type CategoryKey = ExpenseCategory | 'Ingreso';

export type TransactionType = 'expense' | 'income';

export type ExpenseKind = 'fixed' | 'variable';

export type WorthItRating = 'worth' | 'regret';

export type TransactionSource =
  | 'Manual'
  | 'Auto · MP'
  | 'Auto · Ualá'
  | 'Auto · Brubank'
  | 'Auto · MODO'
  | 'Auto · Banco'
  | 'Comprobante'
  | 'Recurrente';

export interface Transaction {
  id: string;
  title: string;
  category: CategoryKey;
  amount: number;
  type: TransactionType;
  expenseKind?: ExpenseKind;
  worthIt?: WorthItRating;
  source: TransactionSource;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface ImpulseItem {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  createdAt: number; // timestamp ms
  hoursWait: number; // default 48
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
  paidCount: number; // ej. 1 de 6 pagada
  startDate: string; // YYYY-MM-DD
}

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  emoji: string;
  color: string;
}

export type BudgetMap = Record<ExpenseCategory, number>;

export interface SavingsGoal {
  id: string;
  name: string;
  emoji: string;
  current: number;
  target: number;
}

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
