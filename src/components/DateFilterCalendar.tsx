import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { DateFilterMode, DateFilterState } from '../types';
import { FULL_MONTHS, getCurrentYearMonth, getTodayIso } from '../utils/format';

interface Props {
  value: DateFilterState;
  onApply: (next: DateFilterState) => void;
  onClose: () => void;
}

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export const DateFilterCalendar: React.FC<Props> = ({ value, onApply, onClose }) => {
  const now = new Date();
  const todayIso = getTodayIso();
  const currentYM = getCurrentYearMonth();
  const firstOfMonthIso = `${currentYM}-01`;

  const [mode, setMode] = useState<DateFilterMode>(value.mode === 'all' ? 'day' : value.mode);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const [day, setDay] = useState(value.day || todayIso);
  const [rangeStart, setRangeStart] = useState(value.rangeStart || firstOfMonthIso);
  const [rangeEnd, setRangeEnd] = useState(value.rangeEnd || todayIso);
  const [month, setMonth] = useState(value.month || currentYM);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;

  const cells: Array<string | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${viewYear}-${pad(viewMonth + 1)}-${pad(d)}`);
  }

  function handleDayClick(iso: string) {
    if (mode === 'day') {
      setDay(iso);
    } else if (mode === 'range') {
      if (!rangeStart || (rangeStart && rangeEnd)) {
        setRangeStart(iso);
        setRangeEnd('');
      } else if (iso < rangeStart) {
        setRangeEnd(rangeStart);
        setRangeStart(iso);
      } else {
        setRangeEnd(iso);
      }
    }
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleApply() {
    if (mode === 'range' && rangeStart && !rangeEnd) {
      onApply({ mode: 'day', day: rangeStart, rangeStart, rangeEnd: rangeStart, month });
    } else {
      onApply({ mode, day, rangeStart, rangeEnd, month });
    }
    onClose();
  }

  function handleClear() {
    onApply({ ...value, mode: 'all' });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-4 space-y-4 animate-slide-up app-card">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold">Filtrar por fecha</h3>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Elegí un día, una cadena de días o un mes
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
          >
            <X size={16} />
          </button>
        </div>

        {/* Selector de modo */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl text-xs font-semibold app-subcard">
          {(
            [
              ['day', 'Un día'],
              ['range', 'Cadena de días'],
              ['month', 'Un mes'],
            ] as Array<[DateFilterMode, string]>
          ).map(([m, label]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className="py-2 rounded-lg transition"
              style={
                mode === m
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                      border: '1px solid var(--accent-border)',
                    }
                  : { color: 'var(--muted)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        {/* Vista Calendario */}
        {(mode === 'day' || mode === 'range') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <button
                onClick={prevMonth}
                className="w-8 h-8 rounded-xl flex items-center justify-center app-subcard"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-sm font-bold">
                {FULL_MONTHS[viewMonth]} {viewYear}
              </span>
              <button
                onClick={nextMonth}
                className="w-8 h-8 rounded-xl flex items-center justify-center app-subcard"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {mode === 'range' && (
              <div className="text-xs px-3 py-2 rounded-xl flex items-center justify-between app-subcard">
                <span style={{ color: 'var(--muted)' }}>Rango seleccionado:</span>
                <span className="font-semibold tabular-nums">
                  {rangeStart || '—'} {rangeEnd ? `→ ${rangeEnd}` : '(elegí fin)'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium" style={{ color: 'var(--muted)' }}>
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((iso, i) => {
                if (!iso) return <div key={`empty-${i}`} />;
                const dayNum = Number(iso.split('-')[2]);
                const isSelectedDay = mode === 'day' && iso === day;
                const isStart = mode === 'range' && iso === rangeStart;
                const isEnd = mode === 'range' && iso === rangeEnd;
                const isInRange =
                  mode === 'range' &&
                  rangeStart &&
                  rangeEnd &&
                  iso > rangeStart &&
                  iso < rangeEnd;

                let style: React.CSSProperties = {};
                if (isSelectedDay || isStart || isEnd) {
                  style = { backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)', fontWeight: 700 };
                } else if (isInRange) {
                  style = {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    fontWeight: 600,
                  };
                }

                return (
                  <button
                    key={iso}
                    onClick={() => handleDayClick(iso)}
                    className="h-9 rounded-xl text-xs transition hover:opacity-80 tabular-nums"
                    style={style}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Vista Mes */}
        {mode === 'month' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <button
                onClick={() => setViewYear((y) => y - 1)}
                className="w-8 h-8 rounded-xl flex items-center justify-center app-subcard"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-sm font-bold tabular-nums">{viewYear}</span>
              <button
                onClick={() => setViewYear((y) => y + 1)}
                className="w-8 h-8 rounded-xl flex items-center justify-center app-subcard"
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FULL_MONTHS.map((mName, idx) => {
                const ym = `${viewYear}-${pad(idx + 1)}`;
                const active = month === ym;
                return (
                  <button
                    key={ym}
                    onClick={() => setMonth(ym)}
                    className="py-2.5 rounded-xl text-xs font-semibold border transition"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--fab-bg)',
                            color: 'var(--fab-fg)',
                            borderColor: 'var(--fab-bg)',
                          }
                        : { backgroundColor: 'var(--surface-alt)', borderColor: 'var(--border)' }
                    }
                  >
                    {mName.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Acciones */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            onClick={handleClear}
            className="py-2.5 rounded-xl text-xs font-semibold app-subcard"
          >
            Ver todas las fechas
          </button>
          <button
            onClick={handleApply}
            className="py-2.5 rounded-xl text-xs font-semibold"
            style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
          >
            Aplicar filtro
          </button>
        </div>
      </div>
    </div>
  );
};
