import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  LineChart,
  Maximize2,
  PieChart,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ExpenseCategory, Transaction } from '../types';
import { CATEGORY_META, EXPENSE_CATEGORIES } from '../data/initialData';
import {
  formatCompact,
  formatDateShort,
  formatMoney,
  getCurrentYearMonth,
  getDaysInCurrentMonth,
  roundMoney,
  toIsoDate,
} from '../utils/format';

interface Props {
  transactions: Transaction[];
  onOpenSettings: () => void;
  onGoBudgets: () => void;
}

type ChartType = 'bar' | 'line' | 'donut';
type RangeType = 'month' | 'week' | 'year';

const WEEKDAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

export const StatsView: React.FC<Props> = ({
  transactions,
  onOpenSettings,
  onGoBudgets,
}) => {
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [range, setRange] = useState<RangeType>('month');
  const [selectedCat, setSelectedCat] = useState<'Todos' | ExpenseCategory>('Todos');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

  // Zoom y desplazamiento para el gráfico de línea
  const [zoomLevel, setZoomLevel] = useState(1); // 1x a 2.5x
  const [panPct, setPanPct] = useState(100); // 0..100 (100 = extremo más reciente)

  const expensesOnly = transactions;

  const currentYM = getCurrentYearMonth();
  const SHORT_M = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const { prevYM, prevMonthLabel } = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return {
      prevYM: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      prevMonthLabel: SHORT_M[d.getMonth()],
    };
  }, []);

  // Comparativa Mes actual vs Mes anterior
  const monthComparison = useMemo(() => {
    const cur = expensesOnly
      .filter((t) => t.date.startsWith(currentYM))
      .reduce((s, t) => s + t.amount, 0);
    const prev = expensesOnly
      .filter((t) => t.date.startsWith(prevYM))
      .reduce((s, t) => s + t.amount, 0);
    const diffPct = prev > 0 ? Math.round(((cur - prev) / prev) * 100) : 0;
    return { dec: cur, nov: prev, diffPct };
  }, [expensesOnly, currentYM, prevYM]);

  // Gastos del período activo (para Fijos/Variables, Ranking y Dona)
  const scopedExpenses = useMemo(() => {
    const now = new Date();
    if (range === 'week') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      const startIso = toIsoDate(start);
      const endIso = toIsoDate(now);
      return expensesOnly.filter((t) => t.date >= startIso && t.date <= endIso);
    }
    if (range === 'month') {
      return expensesOnly.filter((t) => t.date.startsWith(currentYM));
    }
    const yearStart = new Date(now);
    yearStart.setMonth(now.getMonth() - 5);
    return expensesOnly.filter((t) => t.date >= toIsoDate(yearStart));
  }, [expensesOnly, range, currentYM]);

  // Series temporales reales (Barras por semana en vista mensual; Línea con los 30/31 días del mes)
  const { barSeries, lineSeries } = useMemo(() => {
    const filterCat = (list: Transaction[]) =>
      selectedCat === 'Todos' ? list : list.filter((t) => t.category === selectedCat);
    const list = filterCat(expensesOnly);
    const now = new Date();

    if (range === 'week') {
      const weekPts = Array.from({ length: 7 }).map((_, idx) => {
        const d = new Date(now);
        d.setDate(now.getDate() - (6 - idx));
        const iso = toIsoDate(d);
        const lbl = idx === 6 ? 'Hoy' : WEEKDAY_NAMES[d.getDay()].slice(0, 3);
        return {
          label: lbl,
          fullLabel: `${lbl} (${formatDateShort(iso)})`,
          value: roundMoney(list.filter((t) => t.date === iso).reduce((s, t) => s + t.amount, 0)),
        };
      });
      return { barSeries: weekPts, lineSeries: weekPts };
    }

    if (range === 'month') {
      const weeks = [
        { label: 'Sem 1', start: 1, end: 7 },
        { label: 'Sem 2', start: 8, end: 14 },
        { label: 'Sem 3', start: 15, end: 21 },
        { label: 'Sem 4', start: 22, end: 31 },
      ];
      const weeklyPts = weeks.map((w) => {
        const sIso = `${currentYM}-${String(w.start).padStart(2, '0')}`;
        const eIso = `${currentYM}-${String(w.end).padStart(2, '0')}`;
        return {
          label: w.label,
          fullLabel: w.label,
          value: roundMoney(
            list
              .filter((t) => t.date >= sIso && t.date <= eIso)
              .reduce((s, t) => s + t.amount, 0)
          ),
        };
      });

      // Gráfico de línea mensual: día por día (los 30/31 días del mes)
      const daysCount = getDaysInCurrentMonth();
      const dailyPts = Array.from({ length: daysCount }).map((_, idx) => {
        const dayNum = idx + 1;
        const iso = `${currentYM}-${String(dayNum).padStart(2, '0')}`;
        return {
          label: String(dayNum),
          fullLabel: formatDateShort(iso),
          value: roundMoney(list.filter((t) => t.date === iso).reduce((s, t) => s + t.amount, 0)),
        };
      });

      return { barSeries: weeklyPts, lineSeries: dailyPts };
    }

    const shortM = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const yearPts = Array.from({ length: 6 }).map((_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const lbl = shortM[d.getMonth()];
      return {
        label: lbl,
        fullLabel: `${lbl} ${d.getFullYear()}`,
        value: roundMoney(list.filter((t) => t.date.startsWith(ym)).reduce((s, t) => s + t.amount, 0)),
      };
    });
    return { barSeries: yearPts, lineSeries: yearPts };
  }, [expensesOnly, range, selectedCat, currentYM]);

  const series = chartType === 'line' ? lineSeries : barSeries;

  // Ranking por categoría (para Barras y Dona)
  const categoryRanking = useMemo(() => {
    const total = scopedExpenses.reduce((s, t) => s + t.amount, 0) || 1;
    return EXPENSE_CATEGORIES.map((c) => {
      const value = scopedExpenses
        .filter((t) => t.category === c)
        .reduce((s, t) => s + t.amount, 0);
      return {
        cat: c,
        value,
        pct: Math.round((value / total) * 100),
      };
    })
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [scopedExpenses]);

  // Fijos vs Variables
  const fixedVsVariable = useMemo(() => {
    let fixed = 0;
    let variable = 0;
    scopedExpenses.forEach((t) => {
      const kind = t.expenseKind ?? (t.source === 'Recurrente' ? 'fixed' : 'variable');
      if (kind === 'fixed') fixed += t.amount;
      else variable += t.amount;
    });
    const total = fixed + variable || 1;
    return {
      fixed,
      variable,
      fixedPct: Math.round((fixed / total) * 100),
      variablePct: Math.round((variable / total) * 100),
    };
  }, [scopedExpenses]);

  // Patrón de días (día más caro + promedio de ese día de la semana + días sin gastos en el mes actual)
  const dayPatterns = useMemo(() => {
    const curMonthExpenses = expensesOnly.filter((t) => t.date.startsWith(currentYM));
    const byDate: Record<string, number> = {};
    curMonthExpenses.forEach((t) => {
      byDate[t.date] = (byDate[t.date] || 0) + t.amount;
    });

    let topDate = '';
    let topAmount = 0;
    Object.entries(byDate).forEach(([d, amt]) => {
      if (amt > topAmount) {
        topAmount = amt;
        topDate = d;
      }
    });

    const weekdayTotals: Record<number, { sum: number; days: Set<string> }> = {};
    expensesOnly.forEach((t) => {
      const [y, m, d] = t.date.split('-').map(Number);
      if (!y || !m || !d) return;
      const wd = new Date(y, m - 1, d).getDay();
      if (!weekdayTotals[wd]) weekdayTotals[wd] = { sum: 0, days: new Set() };
      weekdayTotals[wd].sum += t.amount;
      weekdayTotals[wd].days.add(t.date);
    });

    let priciestWd = -1;
    let priciestAvg = 0;
    Object.entries(weekdayTotals).forEach(([wdStr, info]) => {
      const avg = info.days.size > 0 ? Math.round(info.sum / info.days.size) : 0;
      if (avg > priciestAvg) {
        priciestAvg = avg;
        priciestWd = Number(wdStr);
      }
    });

    const todayNum = new Date().getDate();
    const zeroDays: string[] = [];
    for (let d = 1; d <= todayNum; d++) {
      const iso = `${currentYM}-${String(d).padStart(2, '0')}`;
      if (!byDate[iso]) zeroDays.push(iso);
    }

    return {
      topDate,
      topAmount,
      priciestWeekdayName: priciestWd >= 0 ? WEEKDAY_NAMES[priciestWd] : '',
      priciestWeekdayAvg: priciestAvg,
      zeroDays,
    };
  }, [expensesOnly, currentYM]);

  const totalPeriod = series.reduce((s, item) => s + item.value, 0);
  const maxVal = Math.max(...series.map((s) => s.value), 1);
  const rawDonutTotal = categoryRanking.reduce((s, x) => s + x.value, 0);
  const donutTotal = rawDonutTotal || 1;
  const lineColor = selectedCat === 'Todos' ? 'var(--accent)' : CATEGORY_META[selectedCat].color;

  const defaultLineIdx =
    chartType === 'line' && range === 'month'
      ? Math.min(series.length - 1, Math.max(0, new Date().getDate() - 1))
      : series.length - 1;

  const safeIdx =
    chartType === 'donut'
      ? activeIndex !== null && activeIndex < categoryRanking.length
        ? activeIndex
        : 0
      : activeIndex !== null && activeIndex < series.length
      ? activeIndex
      : defaultLineIdx;

  const rangeLabel =
    range === 'month' ? 'Este mes' : range === 'week' ? 'Últimos 7 días' : 'Último año';

  function renderChartBody(isLarge: boolean) {
    if (chartType === 'bar') {
      return (
        <div className={`flex items-end justify-between gap-2 ${isLarge ? 'h-64' : 'h-44'} pt-4 px-1`}>
          {series.map((item, i) => {
            const heightPct = item.value === 0 ? 4 : Math.max(12, Math.round((item.value / maxVal) * 100));
            const isSel = i === safeIdx;
            return (
              <button
                key={item.label}
                onClick={() => setActiveIndex(i)}
                className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 focus:outline-none"
              >
                <span
                  className="text-xs font-bold tabular-nums transition-opacity"
                  style={{ opacity: isSel || isLarge ? 1 : 0.7, color: isSel ? 'var(--text)' : 'var(--muted)' }}
                >
                  {item.value > 0 ? formatCompact(item.value) : '$0'}
                </span>
                <div
                  className="w-full max-w-[38px] rounded-t-xl transition-all duration-200"
                  style={{
                    height: `${heightPct}%`,
                    background: isSel
                      ? `linear-gradient(180deg, ${lineColor}, var(--spend))`
                      : lineColor,
                    opacity: isSel ? 1 : 0.68,
                    boxShadow: isSel ? '0 4px 14px rgba(232,122,72,0.28)' : 'none',
                  }}
                />
                <span
                  className="text-xs"
                  style={{
                    color: isSel ? 'var(--text)' : 'var(--muted)',
                    fontWeight: isSel ? 700 : 500,
                  }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      );
    }

    if (chartType === 'line') {
      const W = isLarge ? 420 : 310;
      const H = isLarge ? 230 : 165;
      const padX = 28;
      const padTop = 18;
      const padBottom = 28;
      const plotH = H - padTop - padBottom;

      // Zoom real modificando el viewBox horizontal manteniendo etiquetas alineadas dentro del SVG
      const viewW = W / zoomLevel;
      const maxOffset = Math.max(0, W - viewW);
      const viewX = (panPct / 100) * maxOffset;

      const pts = series.map((item, i) => {
        const x = padX + (i * (W - padX * 2)) / Math.max(1, series.length - 1);
        const y = padTop + plotH - (item.value / maxVal) * plotH;
        return { x, y, ...item };
      });
      const poly = pts.map((p) => `${p.x},${p.y}`).join(' ');
      const baselineY = padTop + plotH;
      const area = `${padX},${baselineY} ${poly} ${pts[pts.length - 1]?.x ?? padX},${baselineY}`;

      return (
        <div className="space-y-2.5">
          {/* Controles de Zoom para gráfico de línea */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              Zoom: <strong style={{ color: 'var(--text)' }}>{zoomLevel.toFixed(1)}x</strong>
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setZoomLevel((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                className="p-1.5 rounded-lg app-subcard"
                title="Alejar"
              >
                <ZoomOut size={14} />
              </button>
              <button
                onClick={() => setZoomLevel((z) => Math.min(3.0, Number((z + 0.5).toFixed(1))))}
                className="p-1.5 rounded-lg app-subcard"
                title="Acercar"
              >
                <ZoomIn size={14} />
              </button>
              {zoomLevel > 1 && (
                <button
                  onClick={() => {
                    setZoomLevel(1);
                    setPanPct(100);
                  }}
                  className="p-1.5 rounded-lg app-subcard"
                  title="Restablecer zoom"
                >
                  <RotateCcw size={14} />
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl p-2 overflow-hidden app-subcard">
            <svg viewBox={`${viewX} 0 ${viewW} ${H}`} className={`w-full ${isLarge ? 'h-60' : 'h-40'}`}>
              <defs>
                <linearGradient id="lineFillGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.34" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const gy = baselineY - frac * plotH;
                return (
                  <line
                    key={frac}
                    x1={padX}
                    y1={gy}
                    x2={W - padX}
                    y2={gy}
                    stroke="var(--border)"
                    strokeDasharray="3 3"
                  />
                );
              })}
              <polygon points={area} fill="url(#lineFillGrad)" />
              <polyline
                points={poly}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {pts.map((p, i) => {
                const isSel = i === safeIdx;
                const isDense = pts.length > 12;
                const dayNum = i + 1;
                const nearSelected = Math.abs(i - safeIdx) === 1;
                const isThirtyBeforeLast = dayNum === 30 && pts.length === 31;
                const showTickLabel =
                  !isDense ||
                  isSel ||
                  (zoomLevel >= 2.5
                    ? true
                    : zoomLevel >= 1.5
                    ? !nearSelected && (dayNum % 2 === 1 || i === pts.length - 1)
                    : !nearSelected &&
                      (dayNum === 1 ||
                        (dayNum % 5 === 0 && !isThirtyBeforeLast) ||
                        i === pts.length - 1));
                const dotRadius = isSel ? 5.5 : isDense ? (p.value > 0 ? 3.2 : 2) : 4;
                return (
                  <g
                    key={p.label}
                    onClick={() => setActiveIndex(i)}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle cx={p.x} cy={p.y} r={isDense ? 8 : 14} fill="transparent" />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={dotRadius}
                      fill={isSel ? 'var(--spend)' : p.value > 0 ? 'var(--accent)' : 'var(--border)'}
                      stroke="var(--surface)"
                      strokeWidth={isDense && !isSel ? 1.2 : 2}
                    />
                    {showTickLabel && (
                      <text
                        x={p.x}
                        y={H - 7}
                        textAnchor="middle"
                        fill={isSel ? 'var(--text)' : 'var(--muted)'}
                        fontSize={isDense ? 9 : 10}
                        fontWeight={isSel ? 700 : 500}
                      >
                        {p.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {zoomLevel > 1 && (
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
              <span>Mover:</span>
              <input
                type="range"
                min={0}
                max={100}
                value={panPct}
                onChange={(e) => setPanPct(Number(e.target.value))}
                className="flex-1 accent-[#E87A48]"
              />
            </div>
          )}
        </div>
      );
    }

    // DONA
    const size = isLarge ? 180 : 132;
    const center = size / 2;
    const r = isLarge ? 64 : 46;
    const circ = 2 * Math.PI * r;
    let offset = 0;

    return (
      <div className={`flex ${isLarge ? 'flex-col sm:flex-row' : 'flex-row'} items-center gap-4 py-1`}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
          <circle
            cx={center}
            cy={center}
            r={r}
            fill="transparent"
            stroke="var(--surface-alt)"
            strokeWidth={isLarge ? 18 : 14}
          />
          {categoryRanking.map((item, i) => {
            const dash = (item.value / donutTotal) * circ;
            const isSel = i === safeIdx;
            const el = (
              <circle
                key={item.cat}
                onClick={() => setActiveIndex(i)}
                cx={center}
                cy={center}
                r={r}
                fill="transparent"
                stroke={CATEGORY_META[item.cat].color}
                strokeWidth={isSel ? (isLarge ? 22 : 18) : isLarge ? 16 : 13}
                strokeDasharray={`${Math.max(0, dash - 2)} ${circ}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${center} ${center})`}
                style={{ cursor: 'pointer', transition: 'stroke-width 0.15s' }}
              />
            );
            offset += dash;
            return el;
          })}
          <text x={center} y={center - 4} textAnchor="middle" fill="var(--muted)" fontSize="12">
            Total
          </text>
          <text
            x={center}
            y={center + 14}
            textAnchor="middle"
            fill="var(--text)"
            fontSize="13"
            fontWeight="700"
          >
            {formatCompact(rawDonutTotal)}
          </text>
        </svg>

        <div className="flex-1 w-full space-y-1.5 min-w-0">
          {categoryRanking.map((item, i) => (
            <button
              key={item.cat}
              onClick={() => setActiveIndex(i)}
              className="w-full flex items-center justify-between text-xs px-2.5 py-1.5 rounded-xl transition"
              style={
                i === safeIdx
                  ? { backgroundColor: 'var(--surface-alt)', fontWeight: 700 }
                  : {}
              }
            >
              <span className="flex items-center gap-2 truncate">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: CATEGORY_META[item.cat].color }}
                />
                <span className="truncate">{item.cat}</span>
              </span>
              <span className="tabular-nums">{item.pct}%</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Header con botón de filtro compacto */}
      <header className="flex items-center justify-between pt-0.5">
        <div>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            Resumen general · {rangeLabel}
          </p>
          <h1 className="text-xl font-bold tracking-tight">Análisis</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFiltersOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition"
            style={
              filtersOpen || range !== 'month' || selectedCat !== 'Todos'
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    border: '1px solid var(--accent-border)',
                  }
                : {
                    backgroundColor: 'var(--surface)',
                    color: 'var(--text)',
                    border: '1px solid var(--border)',
                  }
            }
          >
            <SlidersHorizontal size={13} />
            <span>{rangeLabel}</span>
          </button>
          <button
            onClick={onOpenSettings}
            className="w-9 h-9 rounded-full flex items-center justify-center app-card"
            aria-label="Ajustes"
          >
            <Settings size={16} />
          </button>
        </div>
      </header>

      {/* Panel de filtro desplegable (solo se muestra cuando lo abrís) */}
      {filtersOpen && (
        <div className="rounded-2xl p-3.5 space-y-3 animate-slide-up app-card">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Período a mostrar
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl text-xs font-semibold app-subcard">
              {(
                [
                  ['month', 'Este mes'],
                  ['week', '7 días'],
                  ['year', 'Último año'],
                ] as Array<[RangeType, string]>
              ).map(([r, label]) => (
                <button
                  key={r}
                  onClick={() => {
                    setRange(r);
                    setActiveIndex(null);
                  }}
                  className="py-1.5 rounded-lg transition"
                  style={
                    range === r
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
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              Categoría específica
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['Todos', ...EXPENSE_CATEGORIES] as const).map((cat) => {
                const active = selectedCat === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => {
                      setSelectedCat(cat);
                      setActiveIndex(null);
                    }}
                    className="px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition"
                    style={
                      active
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
                    {cat === 'Todos' ? 'Todos' : `${CATEGORY_META[cat].emoji} ${cat}`}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tarjeta principal del gráfico */}
      <section className="rounded-3xl p-4 space-y-3.5 app-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs" style={{ color: 'var(--muted)' }}>
              {range === 'month' && selectedCat === 'Todos'
                ? 'Gastado este mes'
                : `${rangeLabel} · ${selectedCat}`}
            </div>
            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
              <span className="text-2xl font-bold tabular-nums">
                {formatMoney(chartType === 'donut' ? rawDonutTotal : totalPeriod)}
              </span>
              {monthComparison.nov > 0 ? (
                <span
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-semibold tabular-nums"
                  style={{
                    backgroundColor:
                      monthComparison.diffPct > 0 ? 'var(--spend-soft)' : 'var(--success-soft)',
                    color: monthComparison.diffPct > 0 ? 'var(--spend)' : 'var(--success)',
                  }}
                  title={`Mes pasado (${prevMonthLabel}): ${formatMoney(monthComparison.nov)}`}
                >
                  {monthComparison.diffPct > 0 ? (
                    <TrendingUp size={11} />
                  ) : (
                    <TrendingDown size={11} />
                  )}
                  {monthComparison.diffPct > 0 ? '+' : ''}
                  {monthComparison.diffPct}% vs {prevMonthLabel}
                </span>
              ) : (
                <span
                  className="px-2 py-0.5 rounded-full text-xs font-medium tabular-nums app-subcard"
                  style={{ color: 'var(--muted)' }}
                >
                  {prevMonthLabel}: $0
                </span>
              )}
            </div>
          </div>

          {/* Selector tipo de gráfico + botón expandir */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-0.5 p-1 rounded-xl app-subcard">
              {(
                [
                  ['bar', BarChart3, 'Barras'],
                  ['line', LineChart, 'Línea con zoom'],
                  ['donut', PieChart, 'Dona'],
                ] as const
              ).map(([t, Icon, title]) => (
                <button
                  key={t}
                  onClick={() => {
                    setChartType(t);
                    setActiveIndex(null);
                  }}
                  className="p-1.5 rounded-lg transition"
                  style={
                    chartType === t
                      ? { backgroundColor: 'var(--surface)', color: 'var(--accent)' }
                      : { color: 'var(--muted)' }
                  }
                  title={title}
                >
                  <Icon size={15} />
                </button>
              ))}
            </div>
            <button
              onClick={() => setExpanded(true)}
              className="p-2 rounded-xl app-subcard"
              title="Expandir gráfico en grande"
              style={{ color: 'var(--accent)' }}
            >
              <Maximize2 size={15} />
            </button>
          </div>
        </div>

        {/* Detalle del punto seleccionado */}
        {chartType !== 'donut' && series[safeIdx] && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl text-xs app-subcard">
            <span style={{ color: 'var(--muted)' }}>
              <strong style={{ color: 'var(--text)' }}>
                {series[safeIdx].fullLabel || series[safeIdx].label}
              </strong>{' '}
              · {selectedCat}
            </span>
            <span className="font-bold text-sm tabular-nums">
              {formatMoney(series[safeIdx].value)}
            </span>
          </div>
        )}

        {chartType === 'donut' && categoryRanking[safeIdx] && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl text-xs app-subcard">
            <span>
              {CATEGORY_META[categoryRanking[safeIdx].cat].emoji}{' '}
              <strong>{categoryRanking[safeIdx].cat}</strong> ({categoryRanking[safeIdx].pct}%)
            </span>
            <span className="font-bold text-sm tabular-nums">
              {formatMoney(categoryRanking[safeIdx].value)}
            </span>
          </div>
        )}

        {renderChartBody(false)}
      </section>

      {/* Ranking de categorías con más gasto */}
      {categoryRanking.length > 0 && (
        <section className="rounded-2xl p-4 space-y-3 app-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">Ranking de gastos por categoría</span>
            <span className="text-xs" style={{ color: 'var(--muted)' }}>
              {rangeLabel}
            </span>
          </div>
          <div className="space-y-2.5">
            {categoryRanking.map((item, idx) => {
              const meta = CATEGORY_META[item.cat];
              return (
                <div key={item.cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-1.5">
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold app-subcard"
                        style={{ color: idx === 0 ? 'var(--accent)' : 'var(--muted)' }}
                      >
                        {idx + 1}
                      </span>
                      <span>
                        {meta.emoji} {item.cat}
                      </span>
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatMoney(item.value)}{' '}
                      <span className="font-normal" style={{ color: 'var(--muted)' }}>
                        ({item.pct}%)
                      </span>
                    </span>
                  </div>
                  <div
                    className="w-full h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--surface-alt)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${item.pct}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Gastos Fijos vs Variables */}
      <section className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold">Gastos fijos vs. variables</span>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            {rangeLabel}
          </span>
        </div>

        <div
          className="w-full h-3 rounded-full overflow-hidden flex"
          style={{ backgroundColor: 'var(--surface-alt)' }}
        >
          <div
            className="h-full transition-all"
            style={{ width: `${fixedVsVariable.fixedPct}%`, backgroundColor: 'var(--accent)' }}
          />
          <div
            className="h-full transition-all"
            style={{ width: `${fixedVsVariable.variablePct}%`, backgroundColor: 'var(--danger)' }}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl p-2.5 app-subcard">
            <div className="flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
              <span>Fijos ({fixedVsVariable.fixedPct}%)</span>
            </div>
            <div className="text-sm font-bold mt-1 tabular-nums">
              {formatMoney(fixedVsVariable.fixed)}
            </div>
          </div>
          <div className="rounded-xl p-2.5 app-subcard">
            <div className="flex items-center gap-1.5" style={{ color: 'var(--muted)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--danger)' }} />
              <span>Variables ({fixedVsVariable.variablePct}%)</span>
            </div>
            <div className="text-sm font-bold mt-1 tabular-nums">
              {formatMoney(fixedVsVariable.variable)}
            </div>
          </div>
        </div>
      </section>

      {/* Patrón de días (Día más caro + promedio + Días sin gasto) */}
      <section className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <CalendarDays size={15} style={{ color: 'var(--accent)' }} />
          <span>Patrón de días</span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl p-3 space-y-1 app-subcard">
            <div style={{ color: 'var(--muted)' }}>Día más caro (mes)</div>
            <div className="text-sm font-bold tabular-nums" style={{ color: dayPatterns.topDate ? 'var(--danger)' : 'var(--muted)' }}>
              {dayPatterns.topDate ? formatDateShort(dayPatterns.topDate) : 'Sin gastos'}
            </div>
            <div className="font-semibold tabular-nums">{formatMoney(dayPatterns.topAmount)}</div>
          </div>

          <div className="rounded-xl p-3 space-y-1 app-subcard">
            <div style={{ color: 'var(--muted)' }}>
              {dayPatterns.priciestWeekdayName ? `Promedio ${dayPatterns.priciestWeekdayName}` : 'Promedio diario'}
            </div>
            <div className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent)' }}>
              {formatMoney(dayPatterns.priciestWeekdayAvg)}
            </div>
            <div style={{ color: 'var(--muted)' }}>
              {dayPatterns.priciestWeekdayName ? 'Día con mayor gasto' : 'Aún sin historial'}
            </div>
          </div>
        </div>

        <div className="rounded-xl p-3 flex items-center justify-between gap-2 text-xs app-subcard">
          <div className="flex items-center gap-2">
            <Sparkles size={15} style={{ color: 'var(--success)' }} />
            <div>
              <div className="font-semibold">
                {dayPatterns.zeroDays.length}{' '}
                {dayPatterns.zeroDays.length === 1 ? 'día sin gastar nada' : 'días sin gastar nada'}
              </div>
              <div style={{ color: 'var(--muted)' }}>
                {dayPatterns.zeroDays.length > 0
                  ? `Días en $0: ${dayPatterns.zeroDays.slice(0, 6).map(formatDateShort).join(', ')}${dayPatterns.zeroDays.length > 6 ? '...' : ''}`
                  : 'Tuviste gastos todos los días del mes'}
              </div>
            </div>
          </div>
        </div>
      </section>

      <button
        onClick={onGoBudgets}
        className="w-full py-3 px-4 rounded-2xl text-xs font-semibold flex items-center justify-between app-card"
      >
        <span>Configurar límites de gasto</span>
        <span style={{ color: 'var(--accent)' }}>Editar →</span>
      </button>

      {/* MODAL EXPANDIDO DE GRÁFICO EN GRANDE */}
      {expanded && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-lg rounded-3xl p-5 space-y-4 animate-slide-up app-card">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">
                  {chartType === 'bar'
                    ? 'Gráfico de barras'
                    : chartType === 'line'
                    ? 'Evolución (con zoom)'
                    : 'Distribución por categoría'}
                </h3>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>
                  {rangeLabel} · {selectedCat}
                </p>
              </div>
              <button
                onClick={() => setExpanded(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center app-subcard"
              >
                <X size={16} />
              </button>
            </div>

            {chartType !== 'donut' && series[safeIdx] && (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl text-xs app-subcard">
                <span style={{ color: 'var(--muted)' }}>
                  {series[safeIdx].fullLabel || series[safeIdx].label}
                </span>
                <span className="font-bold text-base tabular-nums">
                  {formatMoney(series[safeIdx].value)}
                </span>
              </div>
            )}

            {renderChartBody(true)}
          </div>
        </div>
      )}
    </div>
  );
};
