import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CreditCard,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  BudgetMap,
  ExpenseCategory,
  InstallmentPlan,
  Transaction,
} from '../types';
import { CATEGORY_META, EXPENSE_CATEGORIES } from '../data/initialData';
import {
  formatMoney,
  getCurrentYearMonth,
  parseMoneyInput,
  roundMoney,
} from '../utils/format';
import { MeetingSplitView } from './MeetingSplitView';

interface Props {
  transactions: Transaction[];
  budgets: BudgetMap;
  installmentPlans: InstallmentPlan[];
  onOpenSettings: () => void;
  onRegisterSimulated: (
    title: string,
    baseAmount: number,
    interestPct: number,
    category: ExpenseCategory,
    installments: number
  ) => void;
  onRegisterMeetingShare: (title: string, amount: number) => void;
  onDeletePlan: (id: string) => void;
  onAdvancePlan: (id: string) => void;
}

const ALL_SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const INSTALLMENT_OPTIONS = [1, 3, 6, 9, 12];
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const DecideView: React.FC<Props> = ({
  transactions,
  budgets,
  installmentPlans,
  onOpenSettings,
  onRegisterSimulated,
  onRegisterMeetingShare,
  onDeletePlan,
  onAdvancePlan,
}) => {
  const [subTab, setSubTab] = useState<'simulate' | 'radar' | 'split'>('simulate');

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

  const currentYM = getCurrentYearMonth();
  const monthTxs = useMemo(
    () => transactions.filter((t) => t.date.startsWith(currentYM)),
    [transactions, currentYM]
  );

  const monthlySpent = useMemo(
    () => roundMoney(monthTxs.reduce((s, t) => s + t.amount, 0)),
    [monthTxs]
  );

  const parsedSimAmount = parseMoneyInput(simAmount);
  const totalWithInterest =
    installments > 1
      ? roundMoney(parsedSimAmount * (1 + Math.max(0, interestPct) / 100))
      : parsedSimAmount;
  const monthlyImpact =
    installments > 1 ? roundMoney(totalWithInterest / installments) : parsedSimAmount;
  const interestExtra = roundMoney(Math.max(0, totalWithInterest - parsedSimAmount));

  const nextMonthlySpent = roundMoney(monthlySpent + monthlyImpact);

  const totalBudget = roundMoney(EXPENSE_CATEGORIES.reduce((s, c) => s + budgets[c], 0));
  const currentCatSpent = roundMoney(
    monthTxs.filter((t) => t.category === simCategory).reduce((s, t) => s + t.amount, 0)
  );
  const hasCatLimit = budgets[simCategory] > 0;
  const catLimit = hasCatLimit ? budgets[simCategory] : 0;
  const currentCatPct = hasCatLimit ? Math.round((currentCatSpent / catLimit) * 100) : 0;
  const nextCatPct = hasCatLimit ? Math.round(((currentCatSpent + monthlyImpact) / catLimit) * 100) : 0;

  const radarMonthlyTotals = useMemo(() => {
    return futureMonthsLabels.map((label, monthOffset) => {
      const total = roundMoney(
        installmentPlans.reduce((sum, plan) => {
          const remaining = Math.max(0, plan.installments - plan.paidCount);
          return monthOffset < remaining ? sum + plan.monthlyAmount : sum;
        }, 0)
      );
      return { label, total };
    });
  }, [installmentPlans, futureMonthsLabels]);

  const maxRadarMonth = Math.max(...radarMonthlyTotals.map((m) => m.total), 1);
  const totalCommittedFuture = roundMoney(
    installmentPlans.reduce(
      (s, p) => s + Math.max(0, p.installments - p.paidCount) * p.monthlyAmount,
      0
    )
  );

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-0.5">
        <div>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Cuotas, interés y reuniones
          </p>
          <h1 className="text-xl font-bold tracking-tight">Calculadoras</h1>
        </div>
        <button
          onClick={onOpenSettings}
          className="w-9 h-9 rounded-full flex items-center justify-center app-card"
          aria-label="Ajustes"
          title="Ajustes y temas"
        >
          <Settings size={16} />
        </button>
      </header>

      {/* Selector interno 3 vistas limpias */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl text-xs font-semibold app-card">
        <button
          onClick={() => setSubTab('simulate')}
          className="relative py-2 px-1 rounded-xl transition-colors flex items-center justify-center gap-1"
          style={{ color: subTab === 'simulate' ? 'var(--accent)' : 'var(--muted)' }}
        >
          {subTab === 'simulate' && (
            <motion.span
              layoutId="decideSubPill"
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="absolute inset-0 rounded-xl"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
              }}
            />
          )}
          <span className="relative z-10 flex items-center justify-center gap-1">
            <Sparkles size={13} />
            <span>Simular</span>
          </span>
        </button>
        <button
          onClick={() => setSubTab('radar')}
          className="relative py-2 px-1 rounded-xl transition-colors flex items-center justify-center gap-1"
          style={{ color: subTab === 'radar' ? 'var(--accent)' : 'var(--muted)' }}
        >
          {subTab === 'radar' && (
            <motion.span
              layoutId="decideSubPill"
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="absolute inset-0 rounded-xl"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
              }}
            />
          )}
          <span className="relative z-10 flex items-center justify-center gap-1">
            <CreditCard size={13} />
            <span>Cuotas ({installmentPlans.length})</span>
          </span>
        </button>
        <button
          onClick={() => setSubTab('split')}
          className="relative py-2 px-1 rounded-xl transition-colors flex items-center justify-center gap-1"
          style={{ color: subTab === 'split' ? 'var(--accent)' : 'var(--muted)' }}
        >
          {subTab === 'split' && (
            <motion.span
              layoutId="decideSubPill"
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className="absolute inset-0 rounded-xl"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-border)',
              }}
            />
          )}
          <span className="relative z-10 flex items-center justify-center gap-1">
            <Users size={13} />
            <span>Reuniones</span>
          </span>
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: EASE_OUT }}
        >
          {/* ================= SUB-VISTA 1: SIMULADOR CON INTERÉS ================= */}
          {subTab === 'simulate' && (
        <div className="space-y-4">
          <section className="rounded-3xl p-4 space-y-3.5 app-hero">
            <div className="space-y-2">
              <label className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                ¿Qué gasto querés simular?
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
                          <div className="text-[11px] tabular-nums" style={{ color: 'var(--spend)' }}>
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

            {/* Categoría */}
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
            <section className="rounded-3xl p-4 space-y-3.5 app-hero">
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                Impacto en tu gasto mensual
              </span>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-2xl p-3 space-y-1 app-subcard">
                  <div style={{ color: 'var(--muted)' }}>Gastado este mes</div>
                  <div className="text-xs line-through tabular-nums" style={{ color: 'var(--muted)' }}>
                    {formatMoney(monthlySpent)}
                  </div>
                  <div className="text-base font-bold tabular-nums" style={{ color: 'var(--spend)' }}>
                    {formatMoney(nextMonthlySpent)}
                  </div>
                </div>

                <div className="rounded-2xl p-3 space-y-1 app-subcard">
                  <div style={{ color: 'var(--muted)' }}>
                    {totalBudget > 0 ? 'Tope mensual' : 'Impacto mensual'}
                  </div>
                  <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                    {totalBudget > 0 ? `Tope: ${formatMoney(totalBudget)}` : `${installments === 1 ? 'Pago único' : `${installments} cuotas`}`}
                  </div>
                  <div className="text-base font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
                    +{formatMoney(monthlyImpact)}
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
                className="w-full py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2"
                style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
              >
                <ShoppingBag size={15} />
                Registrar este gasto hoy
              </button>
            </section>
          )}
        </div>
      )}

      {/* ================= SUB-VISTA 2: RADAR DE CUOTAS ================= */}
      {subTab === 'radar' && (
        <div className="space-y-4">
          <section className="rounded-3xl p-4 space-y-3.5 app-hero">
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

          {/* ================= SUB-VISTA 3: CALCULADORA DE REUNIONES ================= */}
          {subTab === 'split' && (
            <MeetingSplitView onRegisterMyShare={onRegisterMeetingShare} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
