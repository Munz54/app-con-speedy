import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Coffee,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type {
  AutoAppConfig,
  BudgetMap,
  RecurringBill,
  SavingsGoal,
  TabKey,
  Transaction,
} from '../types';
import { CATEGORY_META, EXPENSE_CATEGORIES } from '../data/initialData';
import {
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  getCurrentYearMonth,
  getDaysInCurrentMonth,
  parseMoneyInput,
  roundMoney,
} from '../utils/format';

interface Props {
  transactions: Transaction[];
  budgets: BudgetMap;
  autoApps: AutoAppConfig[];
  goals: SavingsGoal[];
  recurring: RecurringBill[];
  theme: 'light' | 'dark';
  alertEnabled: boolean;
  alertThreshold: number;
  resetDay: number;
  onToggleTheme: () => void;
  onNavigate: (tab: TabKey, subTab?: 'stats' | 'budgets') => void;
  onPayBill: (billId: string) => void;
  onAddToGoal: (goalId: string, amount: number) => void;
  onCreateGoal: (name: string, target: number) => void;
  onDeleteGoal: (goalId: string) => void;
}

export const HomeView: React.FC<Props> = ({
  transactions,
  budgets,
  autoApps,
  goals,
  recurring,
  theme,
  alertEnabled,
  alertThreshold,
  resetDay,
  onToggleTheme,
  onNavigate,
  onPayBill,
  onAddToGoal,
  onCreateGoal,
  onDeleteGoal,
}) => {
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const currentMonth = getCurrentYearMonth();
  const todayDay = new Date().getDate();
  const totalDaysInMonth = getDaysInCurrentMonth();

  // Días transcurridos y restantes según el día de reinicio del ciclo
  const daysElapsed =
    todayDay >= resetDay
      ? todayDay - resetDay + 1
      : totalDaysInMonth - resetDay + todayDay + 1;
  const daysLeft = Math.max(1, totalDaysInMonth - daysElapsed);
  const monthProgressPct = Math.min(100, Math.max(2, Math.round((daysElapsed / totalDaysInMonth) * 100)));

  const monthTxs = transactions.filter((t) => t.date.startsWith(currentMonth));

  const income = roundMoney(
    monthTxs.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0)
  );
  const expense = roundMoney(
    monthTxs.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0)
  );
  const balance = roundMoney(income - expense);

  const dailySuggested = Math.max(0, Math.floor(balance / daysLeft));
  const activeAppsCount = autoApps.filter((a) => a.active).length;

  const totalBudget = EXPENSE_CATEGORIES.reduce((s, c) => s + budgets[c], 0);
  const budgetPct = totalBudget > 0 ? Math.min(100, Math.round((expense / totalBudget) * 100)) : 0;

  const warnings = alertEnabled
    ? EXPENSE_CATEGORIES.map((c) => {
        const spent = monthTxs
          .filter((t) => t.type === 'expense' && t.category === c)
          .reduce((s, t) => s + t.amount, 0);
        const pct = budgets[c] > 0 ? Math.round((spent / budgets[c]) * 100) : 0;
        return { cat: c, pct };
      }).filter((x) => x.pct >= alertThreshold)
    : [];

  const antExpenses = monthTxs.filter((t) => t.type === 'expense' && t.amount < 10000);
  const antTotal = antExpenses.reduce((s, t) => s + t.amount, 0);

  const pendingBills = recurring.filter((r) => !r.paidThisMonth);
  const pendingBillsTotal = pendingBills.reduce((s, b) => s + b.amount, 0);

  // Proyección real de fin de mes ("¿Cómo llegás?")
  const variableSpentMonth = monthTxs
    .filter((t) => t.type === 'expense' && (t.expenseKind ?? (t.source === 'Recurrente' ? 'fixed' : 'variable')) === 'variable')
    .reduce((s, t) => s + t.amount, 0);
  const dailyVariableRate = Math.round(variableSpentMonth / Math.max(1, daysElapsed));
  // Proyección moderada (ritmo variable restante + gastos fijos que faltan vencer)
  const projectedRemainingVariable = Math.round(dailyVariableRate * daysLeft * 0.55);
  const projectedEndBalance = balance - pendingBillsTotal - projectedRemainingVariable;

  const lastTx = transactions[0];

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <header className="flex items-center justify-between pt-0.5 pb-0.5">
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
            {formatMonthLabel(currentMonth)}
          </p>
          <h1 className="text-xl font-bold tracking-tight">Clarity</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('auto')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
            Auto ({activeAppsCount})
          </button>
          <button
            onClick={onToggleTheme}
            className="w-9 h-9 rounded-full flex items-center justify-center transition app-card"
            aria-label="Cambiar modo día u oscuro"
            title={theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>
      </header>

      {/* Tarjeta Balance Principal — Piedra, Tinta y Champán */}
      <section className="rounded-3xl p-5 space-y-4 app-card">
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
          <span>Disponible este mes</span>
          <span>Quedan {daysLeft} días</span>
        </div>

        <div
          className="text-3xl font-bold tracking-tight tabular-nums"
          style={{ color: balance < 0 ? 'var(--danger)' : 'var(--text)' }}
        >
          {balance < 0 ? '-' : ''}
          {formatMoney(balance)}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl p-3 app-subcard">
            <div className="flex items-center gap-1 text-xs" style={{ color: 'var(--muted)' }}>
              <ArrowUpRight size={14} style={{ color: 'var(--success)' }} />
              <span>Ingresos</span>
            </div>
            <div className="text-sm font-bold mt-1 tabular-nums" style={{ color: 'var(--success)' }}>
              {formatMoney(income)}
            </div>
          </div>
          <div className="rounded-2xl p-3 app-subcard">
            <div className="flex items-center gap-1 text-xs" style={{ color: 'var(--muted)' }}>
              <ArrowDownRight size={14} style={{ color: 'var(--danger)' }} />
              <span>Gastos</span>
            </div>
            <div className="text-sm font-bold mt-1 tabular-nums" style={{ color: 'var(--danger)' }}>
              {formatMoney(expense)}
            </div>
          </div>
        </div>

        <div
          className="pt-3 border-t flex items-center justify-between text-xs"
          style={{ borderColor: 'var(--border)' }}
        >
          <span style={{ color: 'var(--muted)' }}>Podés gastar por día</span>
          <span className="font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
            {formatMoney(dailySuggested)} / día
          </span>
        </div>

        {/* Proyección real de fin de mes ("¿Cómo llegás?") */}
        <div className="rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs app-subcard">
          <div>
            <div className="font-semibold" style={{ color: 'var(--text)' }}>
              Proyección a fin de mes
            </div>
            <div className="text-xs mt-0.5 opacity-80" style={{ color: 'var(--text)' }}>
              Incluye {formatMoney(pendingBillsTotal)} de fijos pendientes
            </div>
          </div>
          <div className="text-right shrink-0">
            <div
              className="text-sm font-bold tabular-nums"
              style={{ color: projectedEndBalance >= 0 ? 'var(--success)' : 'var(--danger)' }}
            >
              {projectedEndBalance >= 0 ? '+' : '-'}
              {formatMoney(projectedEndBalance)}
            </div>
            <div className="text-xs opacity-80" style={{ color: 'var(--text)' }}>
              {projectedEndBalance >= 0 ? 'Llegás holgado' : 'Ajustar ritmo'}
            </div>
          </div>
        </div>
      </section>

      {/* Último movimiento + botón Ver todos */}
      <section className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Último movimiento
          </span>
          {lastTx && (
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              {formatDateShort(lastTx.date)}
            </span>
          )}
        </div>

        {lastTx ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0 app-subcard">
                {CATEGORY_META[lastTx.category].emoji}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{lastTx.title}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                  {lastTx.category} · {lastTx.source}
                </div>
              </div>
            </div>
            <div
              className="text-sm font-bold shrink-0 tabular-nums"
              style={{ color: lastTx.type === 'income' ? 'var(--success)' : 'var(--text)' }}
            >
              {lastTx.type === 'income' ? '+' : '-'}
              {formatMoney(lastTx.amount)}
            </div>
          </div>
        ) : (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Todavía no cargaste movimientos. Tocá el botón <strong>+</strong> abajo para registrar tu primer ingreso o gasto.
          </p>
        )}

        <button
          onClick={() => onNavigate('movements')}
          className="w-full py-2.5 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between transition"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
            border: '1px solid var(--accent-border)',
          }}
        >
          <span className="inline-flex items-center gap-2">
            <Search size={14} />
            Ver todos los movimientos ({transactions.length})
          </span>
          <ArrowRight size={15} />
        </button>
      </section>

      {/* Límite mes + Gastos hormiga */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={() => onNavigate('analysis', 'budgets')}
          className="text-left rounded-2xl p-3.5 space-y-2 transition app-card"
        >
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: 'var(--muted)' }}>Límite mes</span>
            <span
              className="font-bold tabular-nums"
              style={{ color: budgetPct >= alertThreshold ? 'var(--danger)' : 'var(--accent)' }}
            >
              {budgetPct}%
            </span>
          </div>
          <div
            className="relative w-full h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--surface-alt)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${budgetPct}%`,
                backgroundColor: budgetPct >= alertThreshold ? 'var(--danger)' : 'var(--accent)',
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-[2px] opacity-70"
              style={{ left: `${monthProgressPct}%`, backgroundColor: 'var(--text)' }}
              title={`Día ${todayDay} del mes`}
            />
          </div>
          <div className="text-xs font-semibold truncate tabular-nums">
            {warnings.length > 0 ? (
              <span style={{ color: 'var(--warning)' }}>
                {warnings.length} {warnings.length === 1 ? 'categoría al límite' : 'categorías al límite'}
              </span>
            ) : totalBudget > 0 ? (
              `${formatMoney(totalBudget)} tope`
            ) : (
              <span style={{ color: 'var(--muted)' }}>Definir topes →</span>
            )}
          </div>
        </button>

        <button
          onClick={() => onNavigate('movements')}
          className="text-left rounded-2xl p-3.5 space-y-1.5 transition app-card"
        >
          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted)' }}>
            <Coffee size={13} />
            <span>Gastos hormiga</span>
          </div>
          <div className="text-sm font-bold tabular-nums">{formatMoney(antTotal)}</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            {antExpenses.length} compras &lt; $10k
          </div>
        </button>
      </div>

      {/* Próximos gastos fijos */}
      {pendingBills.length > 0 && (
        <section className="rounded-2xl p-4 space-y-2.5 app-card">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <CalendarClock size={15} style={{ color: 'var(--accent)' }} />
              <span>Próximos gastos fijos</span>
            </div>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              {pendingBills.length} pendientes
            </span>
          </div>
          <div className="space-y-2">
            {pendingBills.slice(0, 2).map((bill) => (
              <div
                key={bill.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl app-subcard"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{bill.title}</div>
                  <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                    Día {bill.dayOfMonth} · {formatMoney(bill.amount)}
                  </div>
                </div>
                <button
                  onClick={() => onPayBill(bill.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  <CheckCircle2 size={13} />
                  Pagar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Metas de ahorro */}
      <section className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold">Metas de ahorro</span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setGoalFormOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Plus size={12} />
              Nueva
            </button>
            <button
              onClick={() => onNavigate('analysis', 'stats')}
              className="inline-flex items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              <TrendingUp size={13} />
              Gráficos
            </button>
          </div>
        </div>

        {goalFormOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const t = parseMoneyInput(goalTarget);
              if (!goalName.trim() || !t || t <= 0) return;
              onCreateGoal(goalName.trim(), t);
              setGoalName('');
              setGoalTarget('');
              setGoalFormOpen(false);
            }}
            className="grid grid-cols-5 gap-2 p-2.5 rounded-xl app-subcard"
          >
            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="Ej. Vacaciones"
              className="col-span-3 px-2.5 py-1.5 rounded-lg border text-xs outline-none"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <input
              type="number"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="$ Meta"
              className="col-span-2 px-2.5 py-1.5 rounded-lg border text-xs font-bold outline-none tabular-nums"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="submit"
              className="col-span-5 py-1.5 rounded-lg text-xs font-semibold"
              style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
            >
              Crear meta
            </button>
          </form>
        )}

        {goals.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Todavía no creaste metas de ahorro. Tocá <strong>+ Nueva</strong> para agregar tu primer objetivo.
          </p>
        ) : (
          <div className="space-y-3">
            {goals.map((g) => {
              const pct = Math.min(100, Math.round((g.current / g.target) * 100));
              return (
                <div key={g.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      {g.emoji} {g.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onAddToGoal(g.id, 10000)}
                        className="px-2 py-0.5 rounded-lg font-semibold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                          border: '1px solid var(--accent-border)',
                        }}
                      >
                        + $10k
                      </button>
                      <button
                        onClick={() => onDeleteGoal(g.id)}
                        className="p-1 rounded-lg app-subcard"
                        style={{ color: 'var(--muted)' }}
                        title="Eliminar meta"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  <div
                    className="w-full h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--surface-alt)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                    <span>{formatMoney(g.current)}</span>
                    <span>
                      {pct}% de {formatMoney(g.target)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
