import React from 'react';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Coffee,
  Search,
  Settings,
  TrendingDown,
  TrendingUp,
  Undo2,
  Wallet,
} from 'lucide-react';
import type {
  AutoAppConfig,
  BudgetMap,
  RecurringBill,
  TabKey,
  Transaction,
  WalletKey,
} from '../types';
import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  WALLET_KEYS,
  WALLET_META,
  resolveTransactionWallet,
} from '../data/initialData';
import {
  formatCompact,
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  getCurrentYearMonth,
  getDaysInCurrentMonth,
  getTodayIso,
  roundMoney,
  toIsoDate,
} from '../utils/format';

interface Props {
  transactions: Transaction[];
  budgets: BudgetMap;
  autoApps: AutoAppConfig[];
  recurring: RecurringBill[];
  alertEnabled: boolean;
  alertThreshold: number;
  resetDay: number;
  onOpenSettings: () => void;
  onOpenWeeklySummary: () => void;
  onUndoLastExpense: () => void;
  onNavigate: (tab: TabKey, subTab?: 'stats' | 'budgets') => void;
  onPayBill: (billId: string) => void;
}

export const HomeView: React.FC<Props> = ({
  transactions,
  budgets,
  autoApps,
  recurring,
  alertEnabled,
  alertThreshold,
  resetDay,
  onOpenSettings,
  onOpenWeeklySummary,
  onUndoLastExpense,
  onNavigate,
  onPayBill,
}) => {
  const currentMonth = getCurrentYearMonth();
  const todayIso = getTodayIso();
  const todayDay = new Date().getDate();
  const totalDaysInMonth = getDaysInCurrentMonth();

  const daysElapsed =
    todayDay >= resetDay
      ? todayDay - resetDay + 1
      : totalDaysInMonth - resetDay + todayDay + 1;
  const daysLeft = Math.max(1, totalDaysInMonth - daysElapsed);
  const monthProgressPct = Math.min(100, Math.max(2, Math.round((daysElapsed / totalDaysInMonth) * 100)));

  const monthTxs = transactions.filter((t) => t.date.startsWith(currentMonth));
  const totalSpent = roundMoney(monthTxs.reduce((sum, t) => sum + t.amount, 0));
  const spentToday = roundMoney(
    monthTxs.filter((t) => t.date === todayIso).reduce((sum, t) => sum + t.amount, 0)
  );
  const dailyAvg = roundMoney(totalSpent / Math.max(1, daysElapsed));

  // Comparativa con el mes anterior
  const prevDate = new Date();
  prevDate.setDate(1);
  prevDate.setMonth(prevDate.getMonth() - 1);
  const prevYM = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
  const prevSpent = roundMoney(
    transactions.filter((t) => t.date.startsWith(prevYM)).reduce((s, t) => s + t.amount, 0)
  );
  const diffPct = prevSpent > 0 ? Math.round(((totalSpent - prevSpent) / prevSpent) * 100) : 0;

  const activeAppsCount = autoApps.filter((a) => a.active).length;

  const totalBudget = roundMoney(EXPENSE_CATEGORIES.reduce((s, c) => s + budgets[c], 0));
  const budgetPct = totalBudget > 0 ? Math.min(100, Math.round((totalSpent / totalBudget) * 100)) : 0;
  const remainingBudget = roundMoney(totalBudget - totalSpent);
  const dailyAllowance = totalBudget > 0 ? roundMoney(Math.max(0, remainingBudget / daysLeft)) : 0;

  const warnings = alertEnabled
    ? EXPENSE_CATEGORIES.map((c) => {
        const spent = monthTxs
          .filter((t) => t.category === c)
          .reduce((s, t) => s + t.amount, 0);
        const pct = budgets[c] > 0 ? Math.round((spent / budgets[c]) * 100) : 0;
        return { cat: c, pct };
      }).filter((x) => x.pct >= alertThreshold)
    : [];

  const antExpenses = monthTxs.filter((t) => t.amount < 10000);
  const antTotal = roundMoney(antExpenses.reduce((s, t) => s + t.amount, 0));

  const pendingBills = recurring.filter((r) => !r.paidThisMonth);

  const lastTx = transactions[0];

  // Resumen por billetera del mes actual (siempre muestra las 4 principales + Efectivo/Tarjeta si tienen gastos)
  const walletBreakdown = WALLET_KEYS.map((wKey) => {
    const amount = roundMoney(
      monthTxs
        .filter((t) => resolveTransactionWallet(t) === wKey)
        .reduce((s, t) => s + t.amount, 0)
    );
    const count = monthTxs.filter((t) => resolveTransactionWallet(t) === wKey).length;
    const pct = totalSpent > 0 ? Math.round((amount / totalSpent) * 100) : 0;
    return { key: wKey as WalletKey, amount, count, pct, meta: WALLET_META[wKey] };
  }).filter(
    (w) =>
      w.key === 'Mercado Pago' ||
      w.key === 'Cuenta DNI' ||
      w.key === 'BNA+' ||
      w.key === 'MODO' ||
      w.amount > 0
  );

  // Ritmo de los últimos 7 días
  const SHORT_WEEKDAYS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const last7Days = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const iso = toIsoDate(d);
    const val = roundMoney(
      transactions.filter((t) => t.date === iso).reduce((s, t) => s + t.amount, 0)
    );
    return {
      iso,
      label: idx === 6 ? 'Hoy' : SHORT_WEEKDAYS[d.getDay()],
      value: val,
      isToday: idx === 6,
    };
  });
  const max7Day = Math.max(...last7Days.map((d) => d.value), 1);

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
            onClick={onOpenSettings}
            className="w-9 h-9 rounded-full flex items-center justify-center transition app-card"
            aria-label="Ajustes y temas"
            title="Ajustes y temas de color"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Tarjeta Principal: Solo Gastos */}
      <section className="rounded-3xl p-5 space-y-4 app-hero">
        <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
          <span>Gastado este mes</span>
          <span>Quedan {daysLeft} días</span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="text-3xl font-bold tracking-tight tabular-nums" style={{ color: 'var(--text)' }}>
            {formatMoney(totalSpent)}
          </div>
          {prevSpent > 0 ? (
            <span
              className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums"
              style={{
                backgroundColor: diffPct > 0 ? 'var(--spend-soft)' : 'var(--success-soft)',
                color: diffPct > 0 ? 'var(--spend)' : 'var(--success)',
              }}
            >
              {diffPct > 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
              {diffPct > 0 ? '+' : ''}
              {diffPct}% vs mes ant. ({formatMoney(prevSpent)})
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium tabular-nums app-subcard"
              style={{ color: 'var(--muted)' }}
            >
              vs mes ant.: $0
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl p-3 app-subcard">
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              Gastado hoy
            </div>
            <div className="text-sm font-bold mt-1 tabular-nums" style={{ color: 'var(--spend)' }}>
              {formatMoney(spentToday)}
            </div>
          </div>
          <div className="rounded-2xl p-3 app-subcard">
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              Promedio diario
            </div>
            <div className="text-sm font-bold mt-1 tabular-nums" style={{ color: 'var(--accent)' }}>
              {formatMoney(dailyAvg)} / día
            </div>
          </div>
        </div>

        {totalBudget > 0 && (
          <div
            className="pt-3 border-t flex items-center justify-between text-xs"
            style={{ borderColor: 'var(--border)' }}
          >
            <span style={{ color: 'var(--muted)' }}>Margen según tu tope</span>
            <span
              className="font-bold tabular-nums"
              style={{ color: remainingBudget >= 0 ? 'var(--accent)' : 'var(--danger)' }}
            >
              {remainingBudget >= 0
                ? `${formatMoney(dailyAllowance)} / día`
                : `Excedido ${formatMoney(Math.abs(remainingBudget))}`}
            </span>
          </div>
        )}
      </section>

      {/* Resumen por billetera */}
      <section className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wallet size={15} style={{ color: 'var(--accent)' }} />
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Resumen por billetera
            </span>
          </div>
          <button
            onClick={() => onNavigate('auto')}
            className="text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            Configurar →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {walletBreakdown.map((w) => (
            <div key={w.key} className="rounded-2xl p-3 space-y-2 app-subcard">
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0"
                    style={{ backgroundColor: w.meta.softBg, color: w.meta.color }}
                  >
                    {w.meta.short}
                  </span>
                  <span className="text-xs font-semibold truncate">{w.meta.label}</span>
                </div>
                <span className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--muted)' }}>
                  {w.pct}%
                </span>
              </div>

              <div className="text-sm font-bold tabular-nums" style={{ color: w.amount > 0 ? 'var(--spend)' : 'var(--text)' }}>
                {formatMoney(w.amount)}
              </div>

              <div
                className="w-full h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--surface)' }}
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${w.amount > 0 ? Math.max(8, w.pct) : 0}%`,
                    backgroundColor: w.meta.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ritmo de los últimos 7 días + acceso al Resumen Semanal */}
      <section className="rounded-2xl p-4 space-y-2.5 app-card">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Últimos 7 días
          </span>
          <button
            onClick={onOpenWeeklySummary}
            className="inline-flex items-center gap-1 font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            <CalendarDays size={13} />
            Resumen semanal →
          </button>
        </div>
        <div className="flex items-end justify-between gap-1.5 h-20 pt-2">
          {last7Days.map((d) => {
            const hPct = d.value === 0 ? 12 : Math.max(22, Math.round((d.value / max7Day) * 100));
            return (
              <div key={d.iso} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                  {d.value > 0 ? formatCompact(d.value) : ''}
                </span>
                <div
                  className="w-full max-w-[26px] rounded-t-lg transition-all"
                  style={{
                    height: `${hPct}%`,
                    background: d.isToday
                      ? 'linear-gradient(180deg, var(--accent), var(--accent-2))'
                      : d.value > 0
                      ? 'var(--spend)'
                      : 'var(--surface-alt)',
                    opacity: d.isToday || d.value > 0 ? 0.92 : 0.7,
                  }}
                />
                <span
                  className="text-[11px]"
                  style={{
                    color: d.isToday ? 'var(--accent)' : 'var(--muted)',
                    fontWeight: d.isToday ? 700 : 500,
                  }}
                >
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Último gasto + botón Ver todos */}
      <section className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
            Último gasto
          </span>
          <div className="flex items-center gap-2">
            {lastTx && (
              <>
                <span className="text-xs" style={{ color: 'var(--muted)' }}>
                  {formatDateShort(lastTx.date)}
                </span>
                <button
                  onClick={onUndoLastExpense}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold app-subcard"
                  style={{ color: 'var(--accent)' }}
                  title="Deshacer último gasto"
                >
                  <Undo2 size={11} />
                  Deshacer
                </button>
              </>
            )}
          </div>
        </div>

        {lastTx ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0"
                style={{
                  backgroundColor: `${CATEGORY_META[lastTx.category].color}22`,
                  border: `1px solid ${CATEGORY_META[lastTx.category].color}44`,
                }}
              >
                {CATEGORY_META[lastTx.category].emoji}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{lastTx.title}</div>
                <div className="text-xs mt-0.5 flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
                  <span>{lastTx.category}</span>
                  <span>·</span>
                  <span
                    className="font-semibold"
                    style={{ color: WALLET_META[resolveTransactionWallet(lastTx)].color }}
                  >
                    {resolveTransactionWallet(lastTx)}
                  </span>
                </div>
              </div>
            </div>
            <div className="text-sm font-bold shrink-0 tabular-nums" style={{ color: 'var(--spend)' }}>
              -{formatMoney(lastTx.amount)}
            </div>
          </div>
        ) : (
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Todavía no anotaste gastos. Tocá el botón <strong>+</strong> abajo para cargar tu primer gasto o subir un comprobante.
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
            Ver todos los gastos ({transactions.length})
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
            {pendingBills.slice(0, 3).map((bill) => (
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
    </div>
  );
};
