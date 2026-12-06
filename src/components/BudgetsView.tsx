import React, { useState } from 'react';
import { Bell, Calendar, CheckCircle2, Minus, Moon, Plus, Sun, Trash2 } from 'lucide-react';
import type { BudgetMap, ExpenseCategory, RecurringBill, Transaction } from '../types';
import { CATEGORY_META, EXPENSE_CATEGORIES } from '../data/initialData';
import {
  formatMoney,
  getCurrentYearMonth,
  getDaysInCurrentMonth,
  parseMoneyInput,
  roundMoney,
} from '../utils/format';

interface Props {
  transactions: Transaction[];
  budgets: BudgetMap;
  recurring: RecurringBill[];
  alertEnabled: boolean;
  alertThreshold: number;
  resetDay: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onUpdateBudget: (cat: ExpenseCategory, nextVal: number) => void;
  onToggleAlert: () => void;
  onChangeAlertThreshold: (val: number) => void;
  onChangeResetDay: (day: number) => void;
  onPayBill: (billId: string) => void;
  onCreateBill: (title: string, amount: number, dayOfMonth: number, category: ExpenseCategory) => void;
  onDeleteBill: (billId: string) => void;
}

export const BudgetsView: React.FC<Props> = ({
  transactions,
  budgets,
  recurring,
  alertEnabled,
  alertThreshold,
  resetDay,
  theme,
  onToggleTheme,
  onUpdateBudget,
  onToggleAlert,
  onChangeAlertThreshold,
  onChangeResetDay,
  onPayBill,
  onCreateBill,
  onDeleteBill,
}) => {
  const [billFormOpen, setBillFormOpen] = useState(false);
  const [billTitle, setBillTitle] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDay, setBillDay] = useState('10');
  const [billCat, setBillCat] = useState<ExpenseCategory>('Servicios');
  const monthExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.date.startsWith(getCurrentYearMonth())
  );

  // Cálculo del porcentaje del mes transcurrido según el día de reinicio
  const todayDay = new Date().getDate();
  const totalDays = getDaysInCurrentMonth();
  const daysElapsed =
    todayDay >= resetDay
      ? todayDay - resetDay + 1
      : totalDays - resetDay + todayDay + 1;
  const monthMarkerPct = Math.min(98, Math.max(3, Math.round((daysElapsed / totalDays) * 100)));

  const totalBudget = roundMoney(EXPENSE_CATEGORIES.reduce((s, c) => s + budgets[c], 0));
  const totalSpent = roundMoney(monthExpenses.reduce((s, t) => s + t.amount, 0));
  const totalRemaining = roundMoney(totalBudget - totalSpent);
  const totalPct = totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;

  return (
    <div className="space-y-3.5">
      <header className="flex items-center justify-between pt-0.5">
        <div>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Control mensual
          </p>
          <h1 className="text-xl font-bold tracking-tight">Límites</h1>
        </div>
        <button
          onClick={onToggleTheme}
          className="w-9 h-9 rounded-full flex items-center justify-center app-card"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </header>

      {/* Resumen global con rayita del día del mes */}
      <section className="rounded-3xl p-4 space-y-3 app-card">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              Presupuesto total mensual
            </div>
            <div className="text-2xl font-bold mt-0.5 tabular-nums">{formatMoney(totalBudget)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              {totalBudget === 0
                ? 'Estado'
                : totalRemaining >= 0
                ? 'Disponible total'
                : 'Excedido por'}
            </div>
            <div
              className="text-sm font-bold tabular-nums"
              style={{
                color:
                  totalBudget === 0
                    ? 'var(--muted)'
                    : totalRemaining >= 0
                    ? 'var(--accent)'
                    : 'var(--danger)',
              }}
            >
              {totalBudget === 0 ? 'Sin topes aún' : formatMoney(Math.abs(totalRemaining))}
            </div>
          </div>
        </div>

        {/* Barra con rayita vertical del día del mes */}
        <div className="space-y-1.5">
          <div
            className="relative w-full h-2.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--surface-alt)' }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${totalPct}%`,
                backgroundColor: totalPct >= 100 ? 'var(--danger)' : 'var(--accent)',
              }}
            />
            <div
              className="absolute top-0 bottom-0 w-[2px] opacity-80"
              style={{ left: `${monthMarkerPct}%`, backgroundColor: 'var(--text)' }}
              title={`Progreso del ciclo: ${monthMarkerPct}%`}
            />
          </div>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span className="tabular-nums">Gastado: {formatMoney(totalSpent)} ({totalPct}%)</span>
            <span>│ Hoy: {monthMarkerPct}% del mes</span>
          </div>
        </div>
      </section>

      {/* Configuración de % de alerta + Día de reinicio del mes */}
      <section className="rounded-2xl p-3.5 space-y-3 app-card">
        {/* Toggle y % de alerta configurable */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--accent-border)',
              }}
            >
              <Bell size={16} />
            </div>
            <div className="text-xs">
              <div className="font-semibold">Alertarme al llegar al {alertThreshold}%</div>
              <div style={{ color: 'var(--muted)' }}>Aviso preventivo en cada categoría</div>
            </div>
          </div>
          <button
            onClick={onToggleAlert}
            className="w-11 h-6 rounded-full p-0.5 transition shrink-0"
            style={{ backgroundColor: alertEnabled ? 'var(--accent)' : 'var(--border)' }}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                alertEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {alertEnabled && (
          <div className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-xs app-subcard">
            <span style={{ color: 'var(--muted)' }}>Umbral:</span>
            <input
              type="range"
              min={50}
              max={95}
              step={5}
              value={alertThreshold}
              onChange={(e) => onChangeAlertThreshold(Number(e.target.value))}
              className="flex-1 accent-[#14B8A6]"
            />
            <span className="font-bold tabular-nums w-9 text-right" style={{ color: 'var(--accent)' }}>
              {alertThreshold}%
            </span>
          </div>
        )}

        {/* Día de reinicio del presupuesto */}
        <div
          className="pt-2.5 border-t flex items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2">
            <Calendar size={15} style={{ color: 'var(--accent)' }} />
            <span className="font-semibold">Reinicio del mes:</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onChangeResetDay(resetDay <= 1 ? 28 : resetDay - 1)}
              className="w-7 h-7 rounded-lg flex items-center justify-center app-subcard"
            >
              <Minus size={12} />
            </button>
            <span className="font-bold tabular-nums px-2">Día {resetDay}</span>
            <button
              onClick={() => onChangeResetDay(resetDay >= 28 ? 1 : resetDay + 1)}
              className="w-7 h-7 rounded-lg flex items-center justify-center app-subcard"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>
      </section>

      {/* Topes por categoría con "Quedan $X" / "Excedido por $X" + rayita del día */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Topes por categoría
          </span>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            │ marca día {todayDay}
          </span>
        </div>

        {EXPENSE_CATEGORIES.map((cat) => {
          const meta = CATEGORY_META[cat];
          const spent = monthExpenses
            .filter((t) => t.category === cat)
            .reduce((s, t) => s + t.amount, 0);
          const limit = budgets[cat];
          const diff = limit - spent;
          const pct = limit > 0 ? Math.min(100, Math.round((spent / limit) * 100)) : 0;
          const rawPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
          const barColor =
            rawPct >= 100
              ? 'var(--danger)'
              : rawPct >= alertThreshold
              ? 'var(--warning)'
              : 'var(--accent)';

          return (
            <div key={cat} className="rounded-2xl p-3.5 space-y-2.5 app-card">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold">
                  {meta.emoji} {cat}
                </span>
                <span className="font-bold tabular-nums" style={{ color: barColor }}>
                  {formatMoney(spent)} · {rawPct}%
                </span>
              </div>

              {/* Barra con rayita del día del mes */}
              <div
                className="relative w-full h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--surface-alt)' }}
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${pct}%`, backgroundColor: barColor }}
                />
                <div
                  className="absolute top-0 bottom-0 w-[2px] opacity-75"
                  style={{ left: `${monthMarkerPct}%`, backgroundColor: 'var(--text)' }}
                />
              </div>

              {/* Cuánto te queda o cuánto te pasaste + controles de tope */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: limit === 0 ? 'var(--muted)' : diff >= 0 ? 'var(--muted)' : 'var(--danger)' }}
                >
                  {limit === 0
                    ? 'Sin tope definido'
                    : diff >= 0
                    ? `Quedan ${formatMoney(diff)}`
                    : `Excedido por ${formatMoney(Math.abs(diff))}`}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onUpdateBudget(cat, Math.max(0, limit - 10000))}
                    className="w-7 h-7 rounded-lg flex items-center justify-center app-subcard"
                  >
                    <Minus size={12} />
                  </button>
                  <input
                    type="number"
                    value={limit}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val) && val >= 0) onUpdateBudget(cat, val);
                    }}
                    className="w-22 text-center py-1 rounded-lg border text-xs font-bold outline-none tabular-nums"
                    style={{
                      backgroundColor: 'var(--surface-alt)',
                      borderColor: 'var(--border)',
                      color: 'var(--text)',
                    }}
                  />
                  <button
                    onClick={() => onUpdateBudget(cat, limit + 10000)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center app-subcard"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Gastos fijos mensuales */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Gastos fijos del mes
          </span>
          <button
            onClick={() => setBillFormOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <Plus size={12} />
            Agregar fijo
          </button>
        </div>

        {billFormOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const amt = parseMoneyInput(billAmount);
              const d = Math.min(31, Math.max(1, parseInt(billDay, 10) || 1));
              if (!billTitle.trim() || !amt || amt <= 0) return;
              onCreateBill(billTitle.trim(), amt, d, billCat);
              setBillTitle('');
              setBillAmount('');
              setBillFormOpen(false);
            }}
            className="rounded-2xl p-3.5 space-y-2.5 app-card"
          >
            <div className="grid grid-cols-5 gap-2">
              <input
                type="text"
                required
                value={billTitle}
                onChange={(e) => setBillTitle(e.target.value)}
                placeholder="Ej. Alquiler, Internet..."
                className="col-span-3 px-2.5 py-2 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--surface-alt)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
              <input
                type="text"
                inputMode="decimal"
                required
                value={billAmount}
                onChange={(e) => setBillAmount(e.target.value)}
                placeholder="$ Monto"
                className="col-span-2 px-2.5 py-2 rounded-xl border text-xs font-bold outline-none tabular-nums"
                style={{ backgroundColor: 'var(--surface-alt)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
            <div className="grid grid-cols-5 gap-2 items-center">
              <div className="col-span-2 flex items-center gap-1.5 text-xs">
                <span style={{ color: 'var(--muted)' }}>Día:</span>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={billDay}
                  onChange={(e) => setBillDay(e.target.value)}
                  className="w-14 px-2 py-1.5 rounded-xl border text-xs font-bold text-center outline-none tabular-nums"
                  style={{ backgroundColor: 'var(--surface-alt)', borderColor: 'var(--border)', color: 'var(--text)' }}
                />
              </div>
              <select
                value={billCat}
                onChange={(e) => setBillCat(e.target.value as ExpenseCategory)}
                className="col-span-3 px-2.5 py-1.5 rounded-xl border text-xs outline-none"
                style={{ backgroundColor: 'var(--surface-alt)', borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].emoji} {c}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-xl text-xs font-semibold"
              style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
            >
              Guardar gasto fijo
            </button>
          </form>
        )}

        {recurring.length === 0 ? (
          <div className="rounded-2xl p-4 text-xs app-card" style={{ color: 'var(--muted)' }}>
            No tenés gastos fijos cargados. Tocá <strong>+ Agregar fijo</strong> para sumar alquiler, servicios o suscripciones.
          </div>
        ) : (
          recurring.map((bill) => (
            <div
              key={bill.id}
              className="rounded-2xl p-3.5 flex items-center justify-between gap-2 app-card"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">
                  {CATEGORY_META[bill.category].emoji} {bill.title}
                </div>
                <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                  Vence día {bill.dayOfMonth} · {formatMoney(bill.amount)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {bill.paidThisMonth ? (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold"
                    style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                  >
                    <CheckCircle2 size={13} />
                    Pagado
                  </span>
                ) : (
                  <button
                    onClick={() => onPayBill(bill.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    Pagar
                  </button>
                )}
                <button
                  onClick={() => onDeleteBill(bill.id)}
                  className="p-1.5 rounded-lg app-subcard"
                  style={{ color: 'var(--muted)' }}
                  title="Eliminar gasto fijo"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
