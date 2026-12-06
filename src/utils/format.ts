import type { Transaction } from '../types';

export function roundMoney(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100) / 100;
}

export function parseMoneyInput(raw: string | number): number {
  if (typeof raw === 'number') return raw > 0 ? roundMoney(raw) : 0;
  let s = String(raw || '')
    .trim()
    .replace(/[$\sA-Za-z]/g, '');
  if (!s) return 0;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    if (lastComma > lastDot) {
      // 14.250,50 -> 14250.50
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // 14,250.50 -> 14250.50
      s = s.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const parts = s.split(',');
    const after = parts[parts.length - 1];
    if (parts.length === 2 && after.length <= 2) {
      // 6,7 o 6,70 -> decimal
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const parts = s.split('.');
    const after = parts[parts.length - 1];
    if (parts.length > 2 || after.length === 3) {
      // 14.250 o 1.250.000 -> miles
      s = s.replace(/\./g, '');
    }
    // Si tiene 1 o 2 dígitos después de un único punto (ej. 6.7 o 6.75), queda como decimal
  }

  const val = parseFloat(s);
  return Number.isFinite(val) && val > 0 ? roundMoney(val) : 0;
}

export function formatMoney(amount: number): string {
  const abs = roundMoney(Math.abs(amount));
  const hasDecimals = Math.abs(abs % 1) > 0.001;
  return (
    '$' +
    abs.toLocaleString(
      'es-AR',
      hasDecimals
        ? { minimumFractionDigits: 1, maximumFractionDigits: 2 }
        : { maximumFractionDigits: 0 }
    )
  );
}

export function formatCompact(amount: number): string {
  const abs = roundMoney(Math.abs(amount));
  if (abs >= 1_000_000) return '$' + (abs / 1_000_000).toFixed(1) + 'M';
  if (abs >= 1_000) return '$' + Math.round(abs / 1_000) + 'k';
  const hasDecimals = Math.abs(abs % 1) > 0.001;
  return (
    '$' +
    abs.toLocaleString(
      'es-AR',
      hasDecimals
        ? { minimumFractionDigits: 1, maximumFractionDigits: 2 }
        : { maximumFractionDigits: 0 }
    )
  );
}

export function formatWorkHours(
  amount: number,
  monthlyIncome: number,
  hoursPerWeek: number
): string {
  const monthlyHours = Math.max(1, hoursPerWeek * 4.33);
  const hourlyRate = monthlyIncome > 0 ? monthlyIncome / monthlyHours : 5000;
  const totalHours = Math.abs(amount) / hourlyRate;
  const h = Math.floor(totalHours);
  const m = Math.round((totalHours - h) * 60);
  if (h === 0) return `${Math.max(1, m)} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

const SHORT_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const FULL_MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export function formatDateShort(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${String(d).padStart(2, '0')} ${SHORT_MONTHS[m - 1]}`;
}

export function formatDateFull(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${String(d).padStart(2, '0')} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return `${FULL_MONTHS[m - 1]} ${y}`;
}

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getDaysInCurrentMonth(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

export function exportTransactionsCSV(transactions: Transaction[]): void {
  const header = ['Fecha', 'Descripción', 'Categoría', 'Tipo', 'Monto', 'Origen'];
  const rows = transactions.map((t) => [
    t.date,
    `"${t.title.replace(/"/g, '""')}"`,
    t.category,
    t.type === 'income' ? 'Ingreso' : 'Gasto',
    t.type === 'income' ? roundMoney(t.amount) : -roundMoney(t.amount),
    t.source,
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `clarity-gastos-${toIsoDate(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
