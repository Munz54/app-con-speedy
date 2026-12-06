import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  CreditCard,
  Hourglass,
  Moon,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import type {
  BudgetMap,
  ExpenseCategory,
  ImpulseItem,
  InstallmentPlan,
  SavingsGoal,
  Transaction,
} from '../types';
import { CATEGORY_META, EXPENSE_CATEGORIES } from '../data/initialData';
import {
  formatMoney,
  formatWorkHours,
  getCurrentYearMonth,
  getDaysInCurrentMonth,
  parseMoneyInput,
  roundMoney,
} from '../utils/format';

interface Props {
  transactions: Transaction[];
  budgets: BudgetMap;
  impulses: ImpulseItem[];
  installmentPlans: InstallmentPlan[];
  savedByImpulse: number;
  goals: SavingsGoal[];
  workHoursEnabled: boolean;
  workHoursPerWeek: number;
  resetDay: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onToggleWorkHours: () => void;
  onChangeWorkHoursPerWeek: (h: number) => void;
  onAddImpulse: (title: string, amount: number, category: ExpenseCategory) => void;
  onSkipImpulse: (id: string) => void;
  onBuyImpulse: (id: string) => void;
  onRegisterSimulated: (
    title: string,
    baseAmount: number,
    interestPct: number,
    category: ExpenseCategory,
    installments: number
  ) => void;
  onDeletePlan: (id: string) => void;
  onAdvancePlan: (id: string) => void;
  onSendSavedToGoal: (goalId: string) => void;
}

const ALL_SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const INSTALLMENT_OPTIONS = [1, 3, 6, 9, 12];

export const DecideView: React.FC<Props> = ({
  transactions,
  budgets,
  impulses,
  installmentPlans,
  savedByImpulse,
  goals,
  workHoursEnabled,
  workHoursPerWeek,
  resetDay,
  theme,
  onToggleTheme,
  onToggleWorkHours,
  onChangeWorkHoursPerWeek,
  onAddImpulse,
  onSkipImpulse,
  onBuyImpulse,
  onRegisterSimulated,
  onDeletePlan,
  onAdvancePlan,
  onSendSavedToGoal,
}) => {
  const [subTab, setSubTab] = useState<'simulate' | 'radar' | 'pause'>('simulate');

  // Simulador (arranca limpio en vacío)
  const [simTitle, setSimTitle] = useState('');
  const [simAmount, setSimAmount] = useState('');
  const [simCategory, setSimCategory] = useState<ExpenseCategory>('Compras');
  const [installments, setInstallments] = useState<number>(1);
  const [interestPct, setInterestPct] = useState<number>(0);

  const curMonthIdx = new Date().getMonth();
  const nextMonthsLabels = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ALL_SHORT_MONTHS[(curMonthIdx + i) % 12]),
    [curMonthIdx]
  );
  const futureMonthsLabels = useMemo(
    () => Array.from({ length: 6 }, (_, i) => ALL_SHORT_MONTHS[(curMonthIdx + 1 + i) % 12]),
    [curMonthIdx]
  );

  // Formulario rápido 48hs
  const [newImpTitle, setNewImpTitle] = useState('');
  const [newImpAmount, setNewImpAmount] = useState('');
  const [newImpCat, setNewImpCat] = useState<ExpenseCategory>('Compras');

  const currentYM = getCurrentYearMonth();
  const monthTxs = useMemo(
    () => transactions.filter((t) => t.date.startsWith(currentYM)),
    [transactions, currentYM]
  );

  const monthlyIncome = useMemo(
    () =>
      monthTxs
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0),
    [monthTxs]
  );
  const monthlyExpense = useMemo(
    () =>
      monthTxs
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0),
    [monthTxs]
  );

  const todayDay = new Date().getDate();
  const totalDays = getDaysInCurrentMonth();
  const daysElapsed =
    todayDay >= resetDay
      ? todayDay - resetDay + 1
      : totalDays - resetDay + todayDay + 1;
  const daysLeft = Math.max(1, totalDays - daysElapsed);

  const currentBalance = monthlyIncome - monthlyExpense;
  const currentDaily = Math.max(0, Math.floor(currentBalance / daysLeft));

  const parsedSimAmount = parseMoneyInput(simAmount);
  const totalWithInterest =
    installments > 1
      ? roundMoney(parsedSimAmount * (1 + Math.max(0, interestPct) / 100))
      : parsedSimAmount;
  const monthlyImpact =
    installments > 1 ? roundMoney(totalWithInterest / installments) : parsedSimAmount;
  const interestExtra = roundMoney(Math.max(0, totalWithInterest - parsedSimAmount));

  const nextBalance = currentBalance - monthlyImpact;
  const nextDaily = Math.max(0, Math.floor(nextBalance / daysLeft));

  const currentCatSpent = monthTxs
    .filter((t) => t.type === 'expense' && t.category === simCategory)
    .reduce((s, t) => s + t.amount, 0);
  const hasCatLimit = budgets[simCategory] > 0;
  const catLimit = hasCatLimit ? budgets[simCategory] : 0;
  const currentCatPct = hasCatLimit ? Math.round((currentCatSpent / catLimit) * 100) : 0;
  const nextCatPct = hasCatLimit ? Math.round(((currentCatSpent + monthlyImpact) / catLimit) * 100) : 0;

  const hoursCost = formatWorkHours(totalWithInterest, monthlyIncome, workHoursPerWeek);
  const hourlyRate = Math.round((monthlyIncome || 0) / Math.max(1, workHoursPerWeek * 4.33));

  // Proyección consolidada del Radar de Cuotas para los próximos 6 meses
  const radarMonthlyTotals = useMemo(() => {
    return futureMonthsLabels.map((label, monthOffset) => {
      const total = installmentPlans.reduce((sum, plan) => {
        const remaining = Math.max(0, plan.installments - plan.paidCount);
        return monthOffset < remaining ? sum + plan.monthlyAmount : sum;
      }, 0);
      return { label, total };
    });
  }, [installmentPlans, futureMonthsLabels]);

  const maxRadarMonth = Math.max(...radarMonthlyTotals.map((m) => m.total), 1);
  const totalCommittedFuture = installmentPlans.reduce(
    (s, p) => s + Math.max(0, p.installments - p.paidCount) * p.monthlyAmount,
    0
  );

  function handleSaveTo48h() {
    if (!parsedSimAmount) return;
    onAddImpulse(
      simTitle.trim() || `Compra en ${simCategory}`,
      totalWithInterest,
      simCategory
    );
    setSubTab('pause');
  }

  function handleAddQuickImpulse(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseMoneyInput(newImpAmount);
    if (!amt || amt <= 0) return;
    onAddImpulse(newImpTitle.trim() || 'Compra por pensar', amt, newImpCat);
    setNewImpTitle('');
    setNewImpAmount('');
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex items-center justify-between pt-0.5">
        <div>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Gastos futuros y cuotas
          </p>
          <h1 className="text-xl font-bold tracking-tight">Decidir</h1>
        </div>
        <button
          onClick={onToggleTheme}
          className="w-9 h-9 rounded-full flex items-center justify-center app-card"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </header>

      {/* Selector interno 3 vistas limpias */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl text-xs font-semibold app-card">
        {(
          [
            ['simulate', Sparkles, 'Simular'],
            ['radar', CreditCard, `Cuotas (${installmentPlans.length})`],
            ['pause', Hourglass, `48 hs (${impulses.length})`],
          ] as const
        ).map(([key, Icon, label]) => (
          <button
            key={key}
            onClick={() => setSubTab(key)}
            className="py-2 rounded-xl transition flex items-center justify-center gap-1"
            style={
              subTab === key
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    border: '1px solid var(--accent-border)',
                  }
                : { color: 'var(--muted)' }
            }
          >
            <Icon size={13} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ================= SUB-VISTA 1: SIMULADOR CON INTERÉS ================= */}
      {subTab === 'simulate' && (
        <div className="space-y-4">
          <section className="rounded-3xl p-4 space-y-3.5 app-card">
            <div className="space-y-2">
              <label className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                ¿Qué compra querés simular?
              </label>
              <div className="grid grid-cols-5 gap-2">
                <input
                  type="text"
                  value={simTitle}
                  onChange={(e) => setSimTitle(e.target.value)}
                  placeholder="Ej. Notebook, Viaje..."
                  className="col-span-3 px-3 py-2.5 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={simAmount}
                  onChange={(e) => setSimAmount(e.target.value)}
                  placeholder="$ Monto"
                  className="col-span-2 px-3 py-2.5 rounded-xl border text-sm font-bold outline-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
              </div>
            </div>

            {/* Cuotas: 1, 3, 6, 9, 12 */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span style={{ color: 'var(--muted)' }}>Forma de pago:</span>
                {installments > 1 && parsedSimAmount > 0 && (
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                    {installments}x {formatMoney(monthlyImpact)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {INSTALLMENT_OPTIONS.map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      setInstallments(n);
                      if (n === 1) setInterestPct(0);
                    }}
                    className="py-2 rounded-xl text-xs font-semibold border transition"
                    style={
                      installments === n
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                            borderColor: 'var(--accent-border)',
                          }
                        : {
                            backgroundColor: 'var(--surface-alt)',
                            color: 'var(--muted)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    {n === 1 ? '1 pago' : `${n} c.`}
                  </button>
                ))}
              </div>

              {/* Interés total (%) en tiempo real */}
              {installments > 1 && (
                <div className="rounded-2xl p-3 space-y-2.5 text-xs app-subcard">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">Interés total (%)</span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={interestPct}
                        onChange={(e) => setInterestPct(Math.max(0, Number(e.target.value) || 0))}
                        className="w-16 px-2 py-1 rounded-lg border text-xs font-bold text-center outline-none tabular-nums"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--text)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setInterestPct((v) => v + 5)}
                        className="px-2 py-1 rounded-lg border font-semibold"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--accent)',
                        }}
                      >
                        +5%
                      </button>
                      <button
                        type="button"
                        onClick={() => setInterestPct((v) => v + 10)}
                        className="px-2 py-1 rounded-lg border font-semibold"
                        style={{
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--accent)',
                        }}
                      >
                        +10%
                      </button>
                    </div>
                  </div>

                  {parsedSimAmount > 0 && (
                    <div
                      className="pt-2 border-t grid grid-cols-2 gap-2"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div>
                        <div style={{ color: 'var(--muted)' }}>Total final con interés</div>
                        <div className="font-bold text-sm tabular-nums">
                          {formatMoney(totalWithInterest)}
                        </div>
                        {interestExtra > 0 && (
                          <div className="text-[11px] tabular-nums" style={{ color: 'var(--danger)' }}>
                            +{formatMoney(interestExtra)} extra de interés
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div style={{ color: 'var(--muted)' }}>Valor de cada cuota</div>
                        <div
                          className="font-bold text-sm tabular-nums"
                          style={{ color: 'var(--accent)' }}
                        >
                          {formatMoney(monthlyImpact)} / mes
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Categoría (todas visibles sin scroll oculto) */}
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setSimCategory(c)}
                  className="px-2.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition"
                  style={
                    simCategory === c
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                          borderColor: 'var(--accent-border)',
                        }
                      : {
                          backgroundColor: 'var(--surface-alt)',
                          color: 'var(--muted)',
                          borderColor: 'var(--border)',
                        }
                  }
                >
                  {CATEGORY_META[c].emoji} {c}
                </button>
              ))}
            </div>
          </section>

          {/* Tarjeta de Impacto en Vivo */}
          {parsedSimAmount > 0 && (
            <section className="rounded-3xl p-4 space-y-3.5 app-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                  Así quedaría tu mes
                </span>
                {workHoursEnabled && (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                      border: '1px solid var(--accent-border)',
                    }}
                  >
                    <Clock size={12} />
                    {hoursCost} de trabajo
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-2xl p-3 space-y-1 app-subcard">
                  <div style={{ color: 'var(--muted)' }}>Margen diario</div>
                  <div className="text-xs line-through tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatMoney(currentDaily)} / día
                  </div>
                  <div
                    className="text-base font-bold tabular-nums"
                    style={{
                      color: nextDaily < currentDaily * 0.65 ? 'var(--danger)' : 'var(--accent)',
                    }}
                  >
                    {formatMoney(nextDaily)} / día
                  </div>
                </div>

                <div className="rounded-2xl p-3 space-y-1 app-subcard">
                  <div style={{ color: 'var(--muted)' }}>Disponible mes</div>
                  <div className="text-xs line-through tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatMoney(currentBalance)}
                  </div>
                  <div
                    className="text-base font-bold tabular-nums"
                    style={{ color: nextBalance < 0 ? 'var(--danger)' : 'var(--text)' }}
                  >
                    {nextBalance < 0 ? '-' : ''}
                    {formatMoney(nextBalance)}
                  </div>
                </div>
              </div>

              {/* Impacto en categoría */}
              {hasCatLimit ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      {CATEGORY_META[simCategory].emoji} Límite de {simCategory}
                    </span>
                    <span
                      className="font-bold tabular-nums"
                      style={{ color: nextCatPct > 100 ? 'var(--danger)' : 'var(--accent)' }}
                    >
                      {currentCatPct}% → {nextCatPct}%
                    </span>
                  </div>
                  <div
                    className="w-full h-2.5 rounded-full overflow-hidden flex"
                    style={{ backgroundColor: 'var(--surface-alt)' }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, currentCatPct)}%`,
                        backgroundColor: 'var(--muted)',
                      }}
                    />
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.min(
                          100 - Math.min(100, currentCatPct),
                          Math.max(0, nextCatPct - currentCatPct)
                        )}%`,
                        backgroundColor: nextCatPct > 100 ? 'var(--danger)' : 'var(--accent)',
                      }}
                    />
                  </div>
                  <p
                    className="text-xs"
                    style={{ color: nextCatPct > 100 ? 'var(--danger)' : 'var(--muted)' }}
                  >
                    {nextCatPct > 100
                      ? `Excederías tu tope de ${simCategory} por ${formatMoney(
                          currentCatSpent + monthlyImpact - catLimit
                        )}.`
                      : `Te seguirían quedando ${formatMoney(
                          catLimit - (currentCatSpent + monthlyImpact)
                        )} en ${simCategory}.`}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl p-2.5 text-xs app-subcard" style={{ color: 'var(--muted)' }}>
                  {CATEGORY_META[simCategory].emoji} Aún no definiste un tope mensual para <strong>{simCategory}</strong> en Límites.
                </div>
              )}

              {/* Mapa de cuotas */}
              {installments > 1 && (
                <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    <CreditCard size={14} style={{ color: 'var(--accent)' }} />
                    <span>Distribución en los próximos {installments} meses</span>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {Array.from({ length: installments }).map((_, idx) => (
                      <div
                        key={idx}
                        className="px-3 py-2 rounded-xl text-center shrink-0 min-w-[74px] app-subcard"
                      >
                        <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                          {nextMonthsLabels[idx % 12]}
                        </div>
                        <div
                          className="text-xs font-bold mt-0.5 tabular-nums"
                          style={{ color: 'var(--accent)' }}
                        >
                          {formatMoney(monthlyImpact)}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          {idx + 1}/{installments}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Acciones */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={handleSaveTo48h}
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  <Hourglass size={14} />
                  Pensarlo 48 hs
                </button>
                <button
                  onClick={() =>
                    onRegisterSimulated(
                      simTitle.trim() || `Compra ${simCategory}`,
                      parsedSimAmount,
                      interestPct,
                      simCategory,
                      installments
                    )
                  }
                  className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
                >
                  <ShoppingBag size={14} />
                  Registrar hoy
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ================= SUB-VISTA 2: RADAR DE CUOTAS ================= */}
      {subTab === 'radar' && (
        <div className="space-y-4">
          <section className="rounded-3xl p-4 space-y-3.5 app-card">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs" style={{ color: 'var(--muted)' }}>
                  Comprometido en cuotas futuras
                </div>
                <div className="text-2xl font-bold mt-0.5 tabular-nums">
                  {formatMoney(totalCommittedFuture)}
                </div>
              </div>
              <span
                className="px-2.5 py-1 rounded-full text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  border: '1px solid var(--accent-border)',
                }}
              >
                Próximos 6 meses
              </span>
            </div>

            {/* Barras de compromisos mensuales */}
            <div className="flex items-end justify-between gap-2 h-32 pt-3 px-1">
              {radarMonthlyTotals.map((m) => {
                const hPct =
                  m.total === 0 ? 5 : Math.max(14, Math.round((m.total / maxRadarMonth) * 100));
                return (
                  <div key={m.label} className="flex-1 h-full flex flex-col items-center justify-end gap-1.5">
                    <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                      {m.total > 0 ? `$${Math.round(m.total / 1000)}k` : '$0'}
                    </span>
                    <div
                      className="w-full max-w-[32px] rounded-t-xl transition-all"
                      style={{
                        height: `${hPct}%`,
                        backgroundColor: m.total > 0 ? 'var(--accent)' : 'var(--surface-alt)',
                      }}
                    />
                    <span className="text-xs font-semibold" style={{ color: 'var(--text)' }}>
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider px-0.5" style={{ color: 'var(--muted)' }}>
              Planes en cuotas activos
            </div>

            {installmentPlans.length === 0 ? (
              <div className="rounded-2xl p-6 text-center space-y-1 app-card">
                <div className="text-xl">💳</div>
                <div className="text-xs font-semibold">No tenés cuotas activas</div>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Cuando cargues un gasto en 3, 6, 9 o 12 cuotas, aparecerá acá.
                </p>
              </div>
            ) : (
              installmentPlans.map((plan) => {
                const remaining = Math.max(0, plan.installments - plan.paidCount);
                const pct = Math.round((plan.paidCount / plan.installments) * 100);
                return (
                  <div key={plan.id} className="rounded-2xl p-4 space-y-2.5 app-card">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">
                          {CATEGORY_META[plan.category].emoji} {plan.title}
                        </div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                          Cuota {plan.paidCount} de {plan.installments} ·{' '}
                          {plan.interestPct > 0 ? `${plan.interestPct}% interés` : 'Sin interés'}
                        </div>
                      </div>
                      <button
                        onClick={() => onDeletePlan(plan.id)}
                        className="p-1.5 rounded-lg app-subcard"
                        style={{ color: 'var(--muted)' }}
                        title="Eliminar plan"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>

                    <div
                      className="w-full h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--surface-alt)' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span style={{ color: 'var(--muted)' }}>
                        {remaining > 0
                          ? `Restan ${remaining} cuotas (${formatMoney(remaining * plan.monthlyAmount)})`
                          : '¡Plan completado!'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold" style={{ color: 'var(--accent)' }}>
                          {formatMoney(plan.monthlyAmount)} / mes
                        </span>
                        {remaining > 0 && (
                          <button
                            onClick={() => onAdvancePlan(plan.id)}
                            className="px-2 py-1 rounded-lg font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                              border: '1px solid var(--accent-border)',
                            }}
                          >
                            Pagar cuota
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= SUB-VISTA 3: LO PIENSO 48 HS ================= */}
      {subTab === 'pause' && (
        <div className="space-y-4">
          <section className="rounded-3xl p-4 space-y-3 app-card">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                >
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>
                    Plata salvada de impulsos
                  </div>
                  <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--success)' }}>
                    {formatMoney(savedByImpulse)}
                  </div>
                </div>
              </div>

              {savedByImpulse > 0 && goals[0] && (
                <button
                  onClick={() => onSendSavedToGoal(goals[0].id)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  Pasar a meta →
                </button>
              )}
            </div>
          </section>

          <form onSubmit={handleAddQuickImpulse} className="rounded-2xl p-3.5 space-y-2.5 app-card">
            <div className="text-xs font-semibold">Poner una compra en pausa (48 hs)</div>
            <div className="grid grid-cols-5 gap-2">
              <input
                type="text"
                value={newImpTitle}
                onChange={(e) => setNewImpTitle(e.target.value)}
                placeholder="Qué querés comprar..."
                className="col-span-3 px-3 py-2 rounded-xl border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              <input
                type="text"
                inputMode="decimal"
                value={newImpAmount}
                onChange={(e) => setNewImpAmount(e.target.value)}
                placeholder="$ Monto"
                className="col-span-2 px-3 py-2 rounded-xl border text-xs font-bold outline-none tabular-nums"
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                value={newImpCat}
                onChange={(e) => setNewImpCat(e.target.value as ExpenseCategory)}
                className="px-3 py-2 rounded-xl border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].emoji} {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
              >
                <Plus size={14} />
                Pausar 48 hs
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {impulses.length === 0 ? (
              <div className="rounded-2xl p-6 text-center space-y-1 app-card">
                <div className="text-xl">🧘</div>
                <div className="text-xs font-semibold">Nada en pausa por ahora</div>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  Cuando te tiente comprar algo, anotalo acá 48 hs antes de decidir.
                </p>
              </div>
            ) : (
              impulses.map((item) => {
                const elapsedH = Math.floor((Date.now() - item.createdAt) / (1000 * 60 * 60));
                const remainingH = Math.max(0, item.hoursWait - elapsedH);
                const ready = remainingH === 0;
                return (
                  <div key={item.id} className="rounded-2xl p-4 space-y-3 app-card">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">
                          {CATEGORY_META[item.category].emoji} {item.title}
                        </div>
                        <div className="text-xs mt-0.5 flex items-center gap-2" style={{ color: 'var(--muted)' }}>
                          <span>{ready ? '✓ Ya pasaron 48 hs' : `⏳ Faltan ${remainingH} hs`}</span>
                          {workHoursEnabled && (
                            <span>
                              · {formatWorkHours(item.amount, monthlyIncome, workHoursPerWeek)}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-sm font-bold tabular-nums">
                        {formatMoney(item.amount)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => onSkipImpulse(item.id)}
                        className="py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1"
                        style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                      >
                        <Check size={14} />
                        No lo compré
                      </button>
                      <button
                        onClick={() => onBuyImpulse(item.id)}
                        className="py-2 rounded-xl text-xs font-semibold app-subcard"
                        style={{ color: 'var(--text)' }}
                      >
                        Sí, lo compré
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= CONFIGURACIÓN: HORAS DE TU VIDA ================= */}
      <section className="rounded-2xl p-4 space-y-3 app-card">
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
              <Clock size={16} />
            </div>
            <div className="text-xs">
              <div className="font-semibold">Ver costo en "Horas de trabajo"</div>
              <div style={{ color: 'var(--muted)' }}>
                Valor estimado: {formatMoney(hourlyRate)} / hora
              </div>
            </div>
          </div>
          <button
            onClick={onToggleWorkHours}
            className="w-11 h-6 rounded-full p-0.5 transition shrink-0"
            style={{ backgroundColor: workHoursEnabled ? 'var(--accent)' : 'var(--border)' }}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                workHoursEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {workHoursEnabled && (
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs app-subcard">
            <span style={{ color: 'var(--muted)' }}>Horas/semana:</span>
            <input
              type="range"
              min={15}
              max={60}
              step={5}
              value={workHoursPerWeek}
              onChange={(e) => onChangeWorkHoursPerWeek(Number(e.target.value))}
              className="flex-1 accent-[#14B8A6]"
            />
            <span
              className="font-bold tabular-nums w-10 text-right"
              style={{ color: 'var(--accent)' }}
            >
              {workHoursPerWeek} hs
            </span>
          </div>
        )}
      </section>
    </div>
  );
};
