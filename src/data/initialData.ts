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

export const INITIAL_BUDGETS: BudgetMap = {
  Comida: 180000,
  Transporte: 65000,
  Servicios: 360000,
  Ocio: 75000,
  Compras: 100000,
  Salud: 50000,
  Otros: 40000,
};

export const INITIAL_AUTO_APPS: AutoAppConfig[] = [
  { id: 'mp', name: 'Mercado Pago', short: 'MP', sourceTag: 'Auto · MP', active: true },
  { id: 'uala', name: 'Ualá', short: 'U', sourceTag: 'Auto · Ualá', active: true },
  { id: 'brubank', name: 'Brubank', short: 'B', sourceTag: 'Auto · Brubank', active: true },
  { id: 'modo', name: 'MODO', short: 'M', sourceTag: 'Auto · MODO', active: false },
  { id: 'banco', name: 'Banco Galicia / BBVA', short: 'BK', sourceTag: 'Auto · Banco', active: false },
];

export const INITIAL_GOALS: SavingsGoal[] = [
  { id: 'g1', name: 'Fondo de emergencia', emoji: '🛡️', current: 320000, target: 600000 },
  { id: 'g2', name: 'Vacaciones verano', emoji: '🏖️', current: 185000, target: 450000 },
];

export const INITIAL_RECURRING: RecurringBill[] = [
  { id: 'r1', title: 'Alquiler + Expensas', category: 'Servicios', amount: 320000, dayOfMonth: 2, paidThisMonth: true },
  { id: 'r2', title: 'Internet Fibra', category: 'Servicios', amount: 26500, dayOfMonth: 10, paidThisMonth: false },
  { id: 'r3', title: 'Gimnasio', category: 'Salud', amount: 29000, dayOfMonth: 12, paidThisMonth: false },
  { id: 'r4', title: 'Spotify + Streaming', category: 'Ocio', amount: 11800, dayOfMonth: 15, paidThisMonth: false },
];

const NOW = Date.now();
export const INITIAL_IMPULSES: ImpulseItem[] = [
  {
    id: 'imp-1',
    title: 'Auriculares Bluetooth',
    amount: 68000,
    category: 'Compras',
    createdAt: NOW - 30 * 60 * 60 * 1000, // Hace 30 hs (faltan 18 hs)
    hoursWait: 48,
  },
  {
    id: 'imp-2',
    title: 'Campera urbana',
    amount: 95000,
    category: 'Compras',
    createdAt: NOW - 52 * 60 * 60 * 1000, // Ya pasaron 48 hs!
    hoursWait: 48,
  },
];

export const INITIAL_INSTALLMENT_PLANS: InstallmentPlan[] = [
  {
    id: 'plan-1',
    title: 'Zapatillas Sport',
    category: 'Compras',
    baseAmount: 156000,
    interestPct: 0,
    totalWithInterest: 156000,
    installments: 3,
    monthlyAmount: 52000,
    paidCount: 1,
    startDate: '2026-12-04',
  },
  {
    id: 'plan-2',
    title: 'Celular nuevo',
    category: 'Compras',
    baseAmount: 420000,
    interestPct: 15,
    totalWithInterest: 483000,
    installments: 6,
    monthlyAmount: 80500,
    paidCount: 2,
    startDate: '2026-11-05',
  },
];

export const INITIAL_TRANSACTIONS: Transaction[] = [
  // Diciembre 2026
  { id: 't1', title: 'Café Martínez', category: 'Comida', amount: 7400, type: 'expense', expenseKind: 'variable', worthIt: 'worth', source: 'Auto · MP', date: '2026-12-05' },
  { id: 't2', title: 'Farmacity', category: 'Salud', amount: 16800, type: 'expense', expenseKind: 'variable', worthIt: 'worth', source: 'Auto · MP', date: '2026-12-05' },
  { id: 't3', title: 'Zapatillas Sport', category: 'Compras', amount: 52000, type: 'expense', expenseKind: 'variable', worthIt: 'worth', source: 'Auto · MP', date: '2026-12-04' },
  { id: 't4', title: 'Cine Hoyts', category: 'Ocio', amount: 18500, type: 'expense', expenseKind: 'variable', worthIt: 'regret', source: 'Auto · Ualá', date: '2026-12-04' },
  { id: 't5', title: 'YPF Nafta', category: 'Transporte', amount: 28000, type: 'expense', expenseKind: 'variable', worthIt: 'worth', source: 'Comprobante', date: '2026-12-03' },
  { id: 't6', title: 'Carrefour Express', category: 'Comida', amount: 34500, type: 'expense', expenseKind: 'variable', worthIt: 'worth', source: 'Auto · MP', date: '2026-12-03' },
  { id: 't7', title: 'Alquiler + Expensas', category: 'Servicios', amount: 320000, type: 'expense', expenseKind: 'fixed', source: 'Recurrente', date: '2026-12-02' },
  { id: 't8', title: 'Carga SUBE', category: 'Transporte', amount: 4500, type: 'expense', expenseKind: 'fixed', source: 'Auto · MP', date: '2026-12-02' },
  { id: 't9', title: 'Sueldo Diciembre', category: 'Ingreso', amount: 920000, type: 'income', source: 'Manual', date: '2026-12-01' },

  // Fin de Noviembre 2026
  { id: 't11', title: 'PedidosYa Cena', category: 'Comida', amount: 16900, type: 'expense', expenseKind: 'variable', worthIt: 'regret', source: 'Comprobante', date: '2026-11-30' },
  { id: 't12', title: 'Uber vuelta', category: 'Transporte', amount: 6800, type: 'expense', expenseKind: 'variable', worthIt: 'worth', source: 'Auto · Brubank', date: '2026-11-29' },

  // Noviembre 2026
  { id: 't13', title: 'Supermercado Día', category: 'Comida', amount: 48200, type: 'expense', expenseKind: 'variable', source: 'Auto · MP', date: '2026-11-22' },
  { id: 't14', title: 'Salida con amigos', category: 'Ocio', amount: 31000, type: 'expense', expenseKind: 'variable', source: 'Auto · MP', date: '2026-11-18' },
  { id: 't15', title: 'Internet Fibra', category: 'Servicios', amount: 25500, type: 'expense', expenseKind: 'fixed', source: 'Recurrente', date: '2026-11-10' },
  { id: 't16', title: 'Alquiler Noviembre', category: 'Servicios', amount: 310000, type: 'expense', expenseKind: 'fixed', source: 'Recurrente', date: '2026-11-02' },
  { id: 't17', title: 'Sueldo Noviembre', category: 'Ingreso', amount: 890000, type: 'income', source: 'Manual', date: '2026-11-01' },

  // Octubre 2026
  { id: 't18', title: 'Supermercado Coto', category: 'Comida', amount: 64000, type: 'expense', expenseKind: 'variable', source: 'Auto · MP', date: '2026-10-20' },
  { id: 't19', title: 'Ropa primavera', category: 'Compras', amount: 68000, type: 'expense', expenseKind: 'variable', source: 'Auto · Ualá', date: '2026-10-14' },
  { id: 't20', title: 'Alquiler Octubre', category: 'Servicios', amount: 300000, type: 'expense', expenseKind: 'fixed', source: 'Recurrente', date: '2026-10-02' },
  { id: 't21', title: 'Sueldo Octubre', category: 'Ingreso', amount: 870000, type: 'income', source: 'Manual', date: '2026-10-01' },

  // Septiembre 2026
  { id: 't22', title: 'Compras mes', category: 'Comida', amount: 59000, type: 'expense', expenseKind: 'variable', source: 'Auto · MP', date: '2026-09-18' },
  { id: 't23', title: 'Nafta + SUBE', category: 'Transporte', amount: 34000, type: 'expense', expenseKind: 'variable', source: 'Auto · MP', date: '2026-09-11' },
  { id: 't24', title: 'Alquiler Septiembre', category: 'Servicios', amount: 295000, type: 'expense', expenseKind: 'fixed', source: 'Recurrente', date: '2026-09-02' },
  { id: 't25', title: 'Sueldo Septiembre', category: 'Ingreso', amount: 850000, type: 'income', source: 'Manual', date: '2026-09-01' },

  // Agosto 2026
  { id: 't26', title: 'Supermercado', category: 'Comida', amount: 55000, type: 'expense', expenseKind: 'variable', source: 'Auto · MP', date: '2026-08-19' },
  { id: 't27', title: 'Recital / Salida', category: 'Ocio', amount: 44000, type: 'expense', expenseKind: 'variable', source: 'Auto · Ualá', date: '2026-08-12' },
  { id: 't28', title: 'Alquiler Agosto', category: 'Servicios', amount: 290000, type: 'expense', expenseKind: 'fixed', source: 'Recurrente', date: '2026-08-02' },
  { id: 't29', title: 'Sueldo Agosto', category: 'Ingreso', amount: 840000, type: 'income', source: 'Manual', date: '2026-08-01' },
];
