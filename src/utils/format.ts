import type { Transaction } from '../types';

export function formatMoney(amount: number): string {
  return '$' + Math.abs(Math.round(amount)).toLocaleString('es-AR');
}

export function formatCompact(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return '$' + (abs / 1_000_000).toFixed(1) + 'M';
  if (abs >= 1_000) return '$' + Math.round(abs / 1_000) + 'k';
  return '$' + Math.round(abs);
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
    t.type === 'income' ? t.amount : -t.amount,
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
