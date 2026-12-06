import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CalendarDays, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import type { Transaction, WalletKey } from '../types';
import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  WALLET_KEYS,
  WALLET_META,
  resolveTransactionWallet,
} from '../data/initialData';
import { formatCompact, formatDateShort, formatMoney, roundMoney, toIsoDate } from '../utils/format';

interface Props {
  transactions: Transaction[];
  onClose: () => void;
}

const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export const WeeklySummaryModal: React.FC<Props> = ({ transactions, onClose }) => {
  const stats = useMemo(() => {
    const now = new Date();
    const days = Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(now);
      d.setDate(now.getDate() - (6 - idx));
      const iso = toIsoDate(d);
      const dayTxs = transactions.filter((t) => t.date === iso);
      const total = roundMoney(dayTxs.reduce((s, t) => s + t.amount, 0));
      return {
        iso,
        label: idx === 6 ? 'Hoy' : WEEKDAY_SHORT[d.getDay()],
        total,
        count: dayTxs.length,
      };
    });

    const startCur = days[0].iso;
    const endCur = days[6].iso;
    const prevStartD = new Date(now);
    prevStartD.setDate(now.getDate() - 13);
    const prevEndD = new Date(now);
    prevEndD.setDate(now.getDate() - 7);
    const startPrev = toIsoDate(prevStartD);
    const endPrev = toIsoDate(prevEndD);

    const curTxs = transactions.filter((t) => t.date >= startCur && t.date <= endCur);
    const prevTxs = transactions.filter((t) => t.date >= startPrev && t.date <= endPrev);

    const curTotal = roundMoney(curTxs.reduce((s, t) => s + t.amount, 0));
    const prevTotal = roundMoney(prevTxs.reduce((s, t) => s + t.amount, 0));
    const diffPct = prevTotal > 0 ? Math.round(((curTotal - prevTotal) / prevTotal) * 100) : 0;

    const topCategory = EXPENSE_CATEGORIES.map((c) => ({
      cat: c,
      amount: roundMoney(curTxs.filter((t) => t.category === c).reduce((s, t) => s + t.amount, 0)),
    }))
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount)[0];

    const topWallet = WALLET_KEYS.map((w) => ({
      wallet: w as WalletKey,
      amount: roundMoney(
        curTxs.filter((t) => resolveTransactionWallet(t) === w).reduce((s, t) => s + t.amount, 0)
      ),
    }))
      .filter((x) => x.amount > 0)
      .sort((a, b) => b.amount - a.amount)[0];

    const priciestDay = [...days].sort((a, b) => b.total - a.total)[0];
    const maxVal = Math.max(...days.map((d) => d.total), 1);

    return {
      days,
      startCur,
      endCur,
      curTotal,
      prevTotal,
      diffPct,
      count: curTxs.length,
      dailyAvg: roundMoney(curTotal / 7),
      topCategory,
      topWallet,
      priciestDay,
      maxVal,
    };
  }, [transactions]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl p-5 space-y-4 app-card"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarDays size={18} style={{ color: 'var(--accent)' }} />
            <div>
              <h3 className="text-sm font-bold">Resumen semanal</h3>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {formatDateShort(stats.startCur)} al {formatDateShort(stats.endCur)}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        {/* Total semanal + comparativa vs semana anterior */}
        <div className="rounded-2xl p-4 space-y-2 app-hero">
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            Total gastado en los últimos 7 días
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-2xl font-bold tabular-nums">{formatMoney(stats.curTotal)}</span>
            {stats.prevTotal > 0 ? (
              <span
                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums"
                style={{
                  backgroundColor: stats.diffPct > 0 ? 'var(--spend-soft)' : 'var(--success-soft)',
                  color: stats.diffPct > 0 ? 'var(--spend)' : 'var(--success)',
                }}
              >
                {stats.diffPct > 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                {stats.diffPct > 0 ? '+' : ''}
                {stats.diffPct}% vs sem. ant.
              </span>
            ) : (
              <span className="text-xs" style={{ color: 'var(--muted)' }}>
                Semana ant.: $0
              </span>
            )}
          </div>
          <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
            {stats.count} {stats.count === 1 ? 'gasto' : 'gastos'} · Promedio {formatMoney(stats.dailyAvg)} / día
          </div>
        </div>

        {/* Barras de los 7 días */}
        <div className="rounded-2xl p-3.5 space-y-2 app-subcard">
          <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            Día por día
          </div>
          <div className="flex items-end justify-between gap-1.5 h-24 pt-2">
            {stats.days.map((d) => {
              const hPct = d.total === 0 ? 10 : Math.max(20, Math.round((d.total / stats.maxVal) * 100));
              return (
                <div key={d.iso} className="flex-1 h-full flex flex-col items-center justify-end gap-1">
                  <span className="text-[10px] font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                    {d.total > 0 ? formatCompact(d.total) : ''}
                  </span>
                  <div
                    className="w-full max-w-[28px] rounded-t-lg"
                    style={{
                      height: `${hPct}%`,
                      backgroundColor: d.total > 0 ? 'var(--accent)' : 'var(--border)',
                    }}
                  />
                  <span className="text-[11px] font-medium" style={{ color: 'var(--text)' }}>
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Destacados de la semana */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl p-3 space-y-1 app-subcard">
            <div style={{ color: 'var(--muted)' }}>Categoría principal</div>
            {stats.topCategory ? (
              <>
                <div className="font-bold truncate">
                  {CATEGORY_META[stats.topCategory.cat].emoji} {stats.topCategory.cat}
                </div>
                <div className="tabular-nums font-semibold" style={{ color: 'var(--spend)' }}>
                  {formatMoney(stats.topCategory.amount)}
                </div>
              </>
            ) : (
              <div style={{ color: 'var(--muted)' }}>Sin gastos aún</div>
            )}
          </div>

          <div className="rounded-2xl p-3 space-y-1 app-subcard">
            <div className="flex items-center gap-1" style={{ color: 'var(--muted)' }}>
              <Wallet size={12} />
              <span>Billetera más usada</span>
            </div>
            {stats.topWallet ? (
              <>
                <div
                  className="font-bold truncate"
                  style={{ color: WALLET_META[stats.topWallet.wallet].color }}
                >
                  {stats.topWallet.wallet}
                </div>
                <div className="tabular-nums font-semibold" style={{ color: 'var(--spend)' }}>
                  {formatMoney(stats.topWallet.amount)}
                </div>
              </>
            ) : (
              <div style={{ color: 'var(--muted)' }}>Sin gastos aún</div>
            )}
          </div>
        </div>

        {stats.priciestDay && stats.priciestDay.total > 0 && (
          <div className="rounded-2xl p-3 flex items-center justify-between text-xs app-subcard">
            <span style={{ color: 'var(--muted)' }}>
              Día con más gasto: <strong style={{ color: 'var(--text)' }}>{stats.priciestDay.label}</strong> ({formatDateShort(stats.priciestDay.iso)})
            </span>
            <span className="font-bold tabular-nums" style={{ color: 'var(--spend)' }}>
              {formatMoney(stats.priciestDay.total)}
            </span>
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-2xl text-xs font-bold"
          style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
        >
          Cerrar resumen
        </button>
      </motion.div>
    </motion.div>
  );
};
