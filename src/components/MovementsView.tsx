import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Download,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DateFilterState,
  ExpenseCategory,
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
  exportTransactionsCSV,
  formatDateFull,
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  getCurrentYearMonth,
  getTodayIso,
  parseMoneyInput,
  roundMoney,
} from '../utils/format';
import { getDuplicateTransactionIds } from '../utils/parser';
import { DateFilterCalendar } from './DateFilterCalendar';

interface Props {
  transactions: Transaction[];
  onBack: () => void;
  onDelete: (id: string) => void;
  onUpdateTransaction: (
    id: string,
    patch: Partial<Pick<Transaction, 'title' | 'amount' | 'category' | 'wallet' | 'date'>>
  ) => void;
}

export const MovementsView: React.FC<Props> = ({
  transactions,
  onBack,
  onDelete,
  onUpdateTransaction,
}) => {
  const [search, setSearch] = useState('');
  const [onlyDuplicates, setOnlyDuplicates] = useState(false);
  const [catFilter, setCatFilter] = useState<'Todos' | ExpenseCategory>('Todos');
  const [walletFilter, setWalletFilter] = useState<'Todas' | WalletKey>('Todas');
  const todayIso = getTodayIso();
  const currentYM = getCurrentYearMonth();
  const [dateFilter, setDateFilter] = useState<DateFilterState>({
    mode: 'all',
    day: todayIso,
    rangeStart: `${currentYM}-01`,
    rangeEnd: todayIso,
    month: currentYM,
  });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState<ExpenseCategory>('Otros');
  const [editWallet, setEditWallet] = useState<WalletKey>('Mercado Pago');

  function openDetail(tx: Transaction) {
    setSelectedTx(tx);
    setEditTitle(tx.title);
    setEditAmount(String(tx.amount).replace('.', ','));
    setEditDate(tx.date);
    setEditCategory(tx.category);
    setEditWallet(resolveTransactionWallet(tx));
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTx) return;
    const amt = parseMoneyInput(editAmount);
    if (!amt || amt <= 0) return;
    onUpdateTransaction(selectedTx.id, {
      title: editTitle.trim() || editCategory,
      amount: amt,
      date: editDate || selectedTx.date,
      category: editCategory,
      wallet: editWallet,
    });
    setSelectedTx(null);
  }

  const duplicateIds = useMemo(() => getDuplicateTransactionIds(transactions), [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = q.replace(/[$. ,]/g, '');

    return transactions.filter((t) => {
      if (onlyDuplicates && !duplicateIds.has(t.id)) return false;
      if (catFilter !== 'Todos' && t.category !== catFilter) return false;
      const txWallet = resolveTransactionWallet(t);
      if (walletFilter !== 'Todas' && txWallet !== walletFilter) return false;

      if (dateFilter.mode === 'day' && t.date !== dateFilter.day) return false;
      if (dateFilter.mode === 'range') {
        if (dateFilter.rangeStart && t.date < dateFilter.rangeStart) return false;
        if (dateFilter.rangeEnd && t.date > dateFilter.rangeEnd) return false;
      }
      if (dateFilter.mode === 'month' && !t.date.startsWith(dateFilter.month)) return false;

      if (q) {
        const matchText =
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          txWallet.toLowerCase().includes(q) ||
          t.source.toLowerCase().includes(q);
        const amountComma = String(t.amount).replace('.', ',');
        const matchAmount =
          (qDigits.length > 0 && String(t.amount).replace('.', '').includes(qDigits)) ||
          amountComma.includes(q) ||
          String(t.amount).includes(q) ||
          formatMoney(t.amount).toLowerCase().includes(q);
        if (!matchText && !matchAmount) return false;
      }
      return true;
    });
  }, [transactions, search, onlyDuplicates, duplicateIds, catFilter, walletFilter, dateFilter]);

  const filteredTotal = useMemo(
    () => roundMoney(filtered.reduce((s, t) => s + t.amount, 0)),
    [filtered]
  );

  function getDateBadge(): string {
    if (dateFilter.mode === 'day') return formatDateShort(dateFilter.day);
    if (dateFilter.mode === 'range') {
      return `${formatDateShort(dateFilter.rangeStart)} - ${formatDateShort(dateFilter.rangeEnd)}`;
    }
    if (dateFilter.mode === 'month') return formatMonthLabel(dateFilter.month);
    return 'Fecha';
  }

  const allCats: Array<'Todos' | ExpenseCategory> = ['Todos', ...EXPENSE_CATEGORIES];

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <header className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBack}
            className="w-9 h-9 rounded-full flex items-center justify-center app-card"
            aria-label="Volver"
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <h1 className="text-lg font-bold">Gastos</h1>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              {filtered.length} {filtered.length === 1 ? 'resultado' : 'resultados'}
            </p>
          </div>
        </div>

        <button
          onClick={() => exportTransactionsCSV(filtered)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold app-card"
          title="Exportar resultados a Excel/CSV"
        >
          <Download size={14} />
          <span>CSV</span>
        </button>
      </header>

      {/* Buscador con lupa + Botón Calendario */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nombre o monto..."
            className="w-full pl-9 pr-8 py-2.5 rounded-xl border text-xs outline-none"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--muted)' }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        <button
          onClick={() => setCalendarOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold shrink-0 transition"
          style={
            dateFilter.mode !== 'all'
              ? {
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  borderColor: 'var(--accent-border)',
                }
              : { backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }
          }
        >
          <Calendar size={14} />
          <span>{getDateBadge()}</span>
        </button>
      </div>

      {/* Alerta si hay gastos duplicados detectados */}
      {duplicateIds.size > 0 && (
        <button
          onClick={() => setOnlyDuplicates((v) => !v)}
          className="w-full rounded-2xl p-3 border flex items-center justify-between gap-2 text-xs transition"
          style={{
            backgroundColor: 'var(--warning-soft)',
            borderColor: 'var(--warning-border)',
            color: 'var(--warning)',
          }}
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <AlertTriangle size={15} />
            {duplicateIds.size} gastos posibles duplicados detectados
          </span>
          <span className="font-bold underline">
            {onlyDuplicates ? 'Ver todos' : 'Revisar'}
          </span>
        </button>
      )}

      {/* Chips de categoría */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {allCats.map((cat) => {
          const active = catFilter === cat;
          return (
            <button
              key={cat}
              onClick={() => setCatFilter(cat)}
              className="px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition"
              style={
                active
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                      borderColor: 'var(--accent-border)',
                    }
                  : {
                      backgroundColor: 'var(--surface)',
                      color: 'var(--muted)',
                      borderColor: 'var(--border)',
                    }
              }
            >
              {cat === 'Todos' ? 'Todas las categorías' : `${CATEGORY_META[cat].emoji} ${cat}`}
            </button>
          );
        })}
      </div>

      {/* Chips de billetera */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(['Todas', ...WALLET_KEYS] as const).map((wKey) => {
          const active = walletFilter === wKey;
          const wMeta = wKey === 'Todas' ? null : WALLET_META[wKey];
          return (
            <button
              key={wKey}
              onClick={() => setWalletFilter(wKey)}
              className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition inline-flex items-center gap-1.5"
              style={
                active
                  ? wMeta
                    ? {
                        backgroundColor: wMeta.softBg,
                        color: wMeta.color,
                        borderColor: wMeta.color,
                      }
                    : {
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent)',
                        borderColor: 'var(--accent-border)',
                      }
                  : {
                      backgroundColor: 'var(--surface)',
                      color: 'var(--muted)',
                      borderColor: 'var(--border)',
                    }
              }
            >
              {wMeta && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: wMeta.color }}
                />
              )}
              {wKey === 'Todas' ? 'Todas las billeteras' : wKey}
            </button>
          );
        })}
      </div>

      {/* Total gastado en la selección */}
      <div className="flex items-center justify-between p-3.5 rounded-2xl text-xs app-card">
        <span style={{ color: 'var(--muted)' }}>Total gastado (selección)</span>
        <span className="font-bold text-base tabular-nums" style={{ color: 'var(--spend)' }}>
          -{formatMoney(filteredTotal)}
        </span>
      </div>

      {/* Lista de gastos */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl p-8 text-center space-y-1.5 app-card">
            <div className="text-2xl">🔎</div>
            <div className="text-sm font-semibold">No se encontraron gastos</div>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Probá ajustando la búsqueda, el filtro o el rango de fechas.
            </p>
          </div>
        ) : (
          filtered.map((t) => {
            const meta = CATEGORY_META[t.category];
            const wMeta = WALLET_META[resolveTransactionWallet(t)];
            return (
              <button
                key={t.id}
                onClick={() => openDetail(t)}
                className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-2xl transition app-card"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0"
                    style={{
                      backgroundColor: `${meta.color}22`,
                      border: `1px solid ${meta.color}44`,
                    }}
                  >
                    {meta.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                      <span className="truncate">{t.title}</span>
                      {duplicateIds.has(t.id) && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0"
                          style={{ backgroundColor: 'var(--warning-soft)', color: 'var(--warning)' }}
                        >
                          Duplicado
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-xs" style={{ color: 'var(--muted)' }}>
                        {formatDateShort(t.date)}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[11px] font-semibold inline-flex items-center gap-1"
                        style={{ backgroundColor: wMeta.softBg, color: wMeta.color }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: wMeta.color }} />
                        {wMeta.label}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-xs font-bold shrink-0 tabular-nums" style={{ color: 'var(--spend)' }}>
                  -{formatMoney(t.amount)}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Modal Calendario */}
      {calendarOpen && (
        <DateFilterCalendar
          value={dateFilter}
          onApply={setDateFilter}
          onClose={() => setCalendarOpen(false)}
        />
      )}

      {/* Modal Detalle / Editar Gasto / Eliminar */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-slide-up app-card"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{CATEGORY_META[editCategory].emoji}</span>
                <div>
                  <h3 className="text-sm font-bold">Editar gasto</h3>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    {formatDateFull(selectedTx.date)} · {selectedTx.source}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                inputMode="decimal"
                required
                value={editAmount}
                onChange={(e) => setEditAmount(e.target.value)}
                placeholder="$ Monto"
                className="w-full px-4 py-2.5 rounded-2xl border text-xl font-bold text-center outline-none tabular-nums"
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  borderColor: 'var(--border)',
                  color: 'var(--spend)',
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Descripción"
                  className="px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                Billetera / Medio de pago:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WALLET_KEYS.map((wKey) => {
                  const w = WALLET_META[wKey];
                  const active = editWallet === wKey;
                  return (
                    <button
                      type="button"
                      key={wKey}
                      onClick={() => setEditWallet(wKey)}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5"
                      style={
                        active
                          ? {
                              backgroundColor: w.softBg,
                              color: w.color,
                              borderColor: w.color,
                            }
                          : {
                              backgroundColor: 'var(--surface-alt)',
                              borderColor: 'var(--border)',
                              color: 'var(--text)',
                            }
                      }
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: w.color }} />
                      {w.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                Categoría:
              </label>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setEditCategory(c)}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-medium border"
                    style={
                      editCategory === c
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                            borderColor: 'var(--accent-border)',
                          }
                        : {
                            backgroundColor: 'var(--surface-alt)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    {CATEGORY_META[c].emoji} {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onDelete(selectedTx.id);
                  setSelectedTx(null);
                }}
                className="py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
              >
                <Trash2 size={14} />
                <span>Eliminar</span>
              </button>
              <button
                type="submit"
                className="py-2.5 rounded-xl text-xs font-bold"
                style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
              >
                Guardar cambios
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
