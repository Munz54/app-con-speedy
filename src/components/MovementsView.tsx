import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Download,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { CategoryKey, DateFilterState, Transaction, WorthItRating } from '../types';
import { CATEGORY_META, EXPENSE_CATEGORIES } from '../data/initialData';
import {
  exportTransactionsCSV,
  formatDateFull,
  formatDateShort,
  formatMoney,
  formatMonthLabel,
  formatWorkHours,
  getCurrentYearMonth,
  getTodayIso,
} from '../utils/format';
import { DateFilterCalendar } from './DateFilterCalendar';

interface Props {
  transactions: Transaction[];
  monthlyIncome: number;
  workHoursEnabled: boolean;
  workHoursPerWeek: number;
  onBack: () => void;
  onDelete: (id: string) => void;
  onUpdateCategory: (id: string, category: CategoryKey) => void;
  onUpdateWorthIt: (id: string, rating: WorthItRating | undefined) => void;
}

export const MovementsView: React.FC<Props> = ({
  transactions,
  monthlyIncome,
  workHoursEnabled,
  workHoursPerWeek,
  onBack,
  onDelete,
  onUpdateCategory,
  onUpdateWorthIt,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [worthFilter, setWorthFilter] = useState<'all' | 'worth' | 'regret'>('all');
  const [catFilter, setCatFilter] = useState<'Todos' | CategoryKey>('Todos');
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const qDigits = q.replace(/[$. ,]/g, '');

    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (worthFilter !== 'all' && t.worthIt !== worthFilter) return false;
      if (catFilter !== 'Todos' && t.category !== catFilter) return false;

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
  }, [transactions, search, typeFilter, worthFilter, catFilter, dateFilter]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    filtered.forEach((t) => {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    });
    return { income, expense };
  }, [filtered]);

  function getDateBadge(): string {
    if (dateFilter.mode === 'day') return formatDateShort(dateFilter.day);
    if (dateFilter.mode === 'range') {
      return `${formatDateShort(dateFilter.rangeStart)} - ${formatDateShort(dateFilter.rangeEnd)}`;
    }
    if (dateFilter.mode === 'month') return formatMonthLabel(dateFilter.month);
    return 'Fecha';
  }

  const allCats: Array<'Todos' | CategoryKey> = ['Todos', ...EXPENSE_CATEGORIES, 'Ingreso'];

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
            <h1 className="text-lg font-bold">Movimientos</h1>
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
            placeholder="Buscar nombre o monto (ej. 34500)..."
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

      {/* Filtro rápido Tipo + Valoración ("Valió la pena" / "Evitables") */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            ['all', 'Todos'],
            ['expense', 'Gastos'],
            ['income', 'Ingresos'],
          ] as const
        ).map(([val, lbl]) => (
          <button
            key={val}
            onClick={() => setTypeFilter(val)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition"
            style={
              typeFilter === val
                ? {
                    backgroundColor: 'var(--fab-bg)',
                    color: 'var(--fab-fg)',
                    borderColor: 'var(--fab-bg)',
                  }
                : {
                    backgroundColor: 'var(--surface)',
                    color: 'var(--muted)',
                    borderColor: 'var(--border)',
                  }
            }
          >
            {lbl}
          </button>
        ))}

        <span className="h-4 w-[1px] shrink-0" style={{ backgroundColor: 'var(--border)' }} />

        <button
          onClick={() => setWorthFilter((w) => (w === 'worth' ? 'all' : 'worth'))}
          className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition"
          style={
            worthFilter === 'worth'
              ? {
                  backgroundColor: 'var(--success-soft)',
                  color: 'var(--success)',
                  borderColor: 'var(--success)',
                }
              : {
                  backgroundColor: 'var(--surface)',
                  color: 'var(--muted)',
                  borderColor: 'var(--border)',
                }
          }
        >
          ✓ Valió la pena
        </button>

        <button
          onClick={() => setWorthFilter((w) => (w === 'regret' ? 'all' : 'regret'))}
          className="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition"
          style={
            worthFilter === 'regret'
              ? {
                  backgroundColor: 'var(--danger-soft)',
                  color: 'var(--danger)',
                  borderColor: 'var(--danger)',
                }
              : {
                  backgroundColor: 'var(--surface)',
                  color: 'var(--muted)',
                  borderColor: 'var(--border)',
                }
          }
        >
          ↻ Evitables
        </button>
      </div>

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

      {/* Resumen de la selección actual */}
      <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl text-xs app-card">
        <div>
          <span style={{ color: 'var(--muted)' }}>Ingresos filtrados</span>
          <div className="font-bold text-sm mt-0.5 tabular-nums" style={{ color: 'var(--success)' }}>
            +{formatMoney(filteredTotals.income)}
          </div>
        </div>
        <div className="text-right">
          <span style={{ color: 'var(--muted)' }}>Gastos filtrados</span>
          <div className="font-bold text-sm mt-0.5 tabular-nums" style={{ color: 'var(--danger)' }}>
            -{formatMoney(filteredTotals.expense)}
          </div>
        </div>
      </div>

      {/* Lista de movimientos */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl p-8 text-center space-y-1.5 app-card">
            <div className="text-2xl">🔎</div>
            <div className="text-sm font-semibold">No se encontraron movimientos</div>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Probá ajustando la búsqueda, el filtro o el rango de fechas.
            </p>
          </div>
        ) : (
          filtered.map((t) => {
            const meta = CATEGORY_META[t.category];
            const isInc = t.type === 'income';
            return (
              <button
                key={t.id}
                onClick={() => setSelectedTx(t)}
                className="w-full text-left flex items-center justify-between gap-3 p-3 rounded-2xl transition app-card"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-base shrink-0 app-subcard">
                    {meta.emoji}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate flex items-center gap-1.5">
                      <span className="truncate">{t.title}</span>
                      {t.worthIt === 'worth' && (
                        <span
                          className="text-[11px] font-bold shrink-0"
                          style={{ color: 'var(--success)' }}
                          title="Valió la pena"
                        >
                          ✓
                        </span>
                      )}
                      {t.worthIt === 'regret' && (
                        <span
                          className="text-[11px] font-bold shrink-0"
                          style={{ color: 'var(--danger)' }}
                          title="Evitable"
                        >
                          ↻
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-xs" style={{ color: 'var(--muted)' }}>
                        {formatDateShort(t.date)}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[11px] app-subcard"
                        style={{ color: 'var(--muted)' }}
                      >
                        {t.source}
                      </span>
                      {workHoursEnabled && !isInc && (
                        <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                          · {formatWorkHours(t.amount, monthlyIncome, workHoursPerWeek)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div
                  className="text-xs font-bold shrink-0 tabular-nums"
                  style={{ color: isInc ? 'var(--success)' : 'var(--text)' }}
                >
                  {isInc ? '+' : '-'}
                  {formatMoney(t.amount)}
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

      {/* Modal Detalle / Valoración / Editar Categoría / Eliminar */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-slide-up app-card">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{CATEGORY_META[selectedTx.category].emoji}</span>
                <div>
                  <h3 className="text-sm font-bold">{selectedTx.title}</h3>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>
                    {formatDateFull(selectedTx.date)} · {selectedTx.source}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedTx(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
              >
                <X size={16} />
              </button>
            </div>

            <div className="text-center py-3 rounded-2xl space-y-1 app-subcard">
              <div
                className="text-2xl font-bold tabular-nums"
                style={{
                  color: selectedTx.type === 'income' ? 'var(--success)' : 'var(--text)',
                }}
              >
                {selectedTx.type === 'income' ? '+' : '-'}
                {formatMoney(selectedTx.amount)}
              </div>
              {workHoursEnabled && selectedTx.type === 'expense' && (
                <div
                  className="inline-flex items-center gap-1 text-xs font-medium"
                  style={{ color: 'var(--accent)' }}
                >
                  <Clock size={12} />
                  Equivale a {formatWorkHours(selectedTx.amount, monthlyIncome, workHoursPerWeek)} de tu trabajo
                </div>
              )}
            </div>

            {/* Valoración sutil y constructiva: ¿Valió la pena? */}
            {selectedTx.type === 'expense' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  ¿Cómo sentís este gasto? (opcional)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      const next = selectedTx.worthIt === 'worth' ? undefined : 'worth';
                      onUpdateWorthIt(selectedTx.id, next);
                      setSelectedTx({ ...selectedTx, worthIt: next });
                    }}
                    className="py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition"
                    style={
                      selectedTx.worthIt === 'worth'
                        ? {
                            backgroundColor: 'var(--success-soft)',
                            color: 'var(--success)',
                            borderColor: 'var(--success)',
                          }
                        : {
                            backgroundColor: 'var(--surface-alt)',
                            color: 'var(--muted)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    <Check size={14} />
                    Valió la pena
                  </button>
                  <button
                    onClick={() => {
                      const next = selectedTx.worthIt === 'regret' ? undefined : 'regret';
                      onUpdateWorthIt(selectedTx.id, next);
                      setSelectedTx({ ...selectedTx, worthIt: next });
                    }}
                    className="py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition"
                    style={
                      selectedTx.worthIt === 'regret'
                        ? {
                            backgroundColor: 'var(--danger-soft)',
                            color: 'var(--danger)',
                            borderColor: 'var(--danger)',
                          }
                        : {
                            backgroundColor: 'var(--surface-alt)',
                            color: 'var(--muted)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    <RotateCcw size={14} />
                    Era evitable
                  </button>
                </div>
              </div>
            )}

            {selectedTx.type === 'expense' && (
              <div className="space-y-2">
                <label className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
                  Categoría:
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {EXPENSE_CATEGORIES.map((c) => (
                    <button
                      key={c}
                      onClick={() => {
                        onUpdateCategory(selectedTx.id, c);
                        setSelectedTx({ ...selectedTx, category: c });
                      }}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-medium border"
                      style={
                        selectedTx.category === c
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
            )}

            <button
              onClick={() => {
                onDelete(selectedTx.id);
                setSelectedTx(null);
              }}
              className="w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }}
            >
              <Trash2 size={14} />
              <span>Eliminar movimiento</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
