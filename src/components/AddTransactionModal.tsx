import React, { useState } from 'react';
import { Check, FileUp, Loader2, Sparkles, X } from 'lucide-react';
import type {
  CategoryKey,
  ExpenseCategory,
  ExpenseKind,
  InstallmentPlan,
  Transaction,
  TransactionSource,
  TransactionType,
} from '../types';
import { CATEGORY_META, EXPENSE_CATEGORIES } from '../data/initialData';
import { formatMoney, getTodayIso, parseMoneyInput, roundMoney } from '../utils/format';
import { extractReceiptFromFile } from '../utils/receiptOcr';

interface Props {
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id'>) => void;
  onSavePlan: (plan: Omit<InstallmentPlan, 'id'>) => void;
  onAutoSavedReceipt?: (title: string, amount: number) => void;
}

const INSTALLMENT_OPTIONS = [1, 3, 6, 9, 12];

export const AddTransactionModal: React.FC<Props> = ({
  onClose,
  onSave,
  onSavePlan,
  onAutoSavedReceipt,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [expenseKind, setExpenseKind] = useState<ExpenseKind>('variable');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryKey>('Comida');
  const [date, setDate] = useState(getTodayIso());
  const [source, setSource] = useState<TransactionSource>('Manual');
  const [installments, setInstallments] = useState<number>(1);
  const [interestPct, setInterestPct] = useState<number>(0);

  // Estado de lectura de comprobante
  const [autoAddOnDetect, setAutoAddOnDetect] = useState<boolean>(true);
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanStatus, setScanStatus] = useState<string>('');
  const [scanFeedback, setScanFeedback] = useState<{
    ok: boolean;
    message: string;
    previewUrl?: string;
  } | null>(null);

  const baseAmount = parseMoneyInput(amount);
  const totalWithInterest =
    installments > 1 ? roundMoney(baseAmount * (1 + Math.max(0, interestPct) / 100)) : baseAmount;
  const perInstallment = installments > 1 ? roundMoney(totalWithInterest / installments) : baseAmount;
  const interestExtra = roundMoney(Math.max(0, totalWithInterest - baseAmount));

  function handleTypeChange(next: TransactionType) {
    setType(next);
    setCategory(next === 'income' ? 'Ingreso' : 'Comida');
    if (next === 'income') {
      setInstallments(1);
      setInterestPct(0);
    }
  }

  async function handleReceiptSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanning(true);
    setScanFeedback(null);
    setScanStatus('Analizando comprobante...');

    try {
      const result = await extractReceiptFromFile(file, setScanStatus);
      const parsed = result.parsed;

      if (parsed && parsed.amount > 0) {
        const detectedType = parsed.type;
        const detectedCat: CategoryKey =
          detectedType === 'income'
            ? 'Ingreso'
            : EXPENSE_CATEGORIES.includes(parsed.category as ExpenseCategory)
            ? parsed.category
            : 'Otros';
        const detectedTitle = parsed.title || 'Comprobante';
        const detectedDate = parsed.date || getTodayIso();

        setType(detectedType);
        setAmount(String(parsed.amount).replace('.', ','));
        setTitle(detectedTitle);
        setCategory(detectedCat);
        setDate(detectedDate);
        setSource('Comprobante');

        // Si tiene activado "Agregar solo al detectar" y es en 1 pago, guarda directo sin pasos extra
        if (autoAddOnDetect && installments === 1) {
          onSave({
            title: detectedTitle,
            amount: parsed.amount,
            type: detectedType,
            expenseKind: detectedType === 'expense' ? expenseKind : undefined,
            category: detectedCat,
            source: 'Comprobante',
            date: detectedDate,
          });
          onAutoSavedReceipt?.(detectedTitle, parsed.amount);
          setScanning(false);
          onClose();
          return;
        }

        setScanFeedback({
          ok: true,
          message: `Monto detectado: ${formatMoney(parsed.amount)} (${detectedTitle})`,
          previewUrl: result.previewDataUrl,
        });
      } else {
        setSource('Comprobante');
        setScanFeedback({
          ok: false,
          message: 'No pudimos detectar el monto con claridad. Escribilo abajo para guardar.',
          previewUrl: result.previewDataUrl,
        });
      }
    } catch {
      setScanFeedback({
        ok: false,
        message: 'No se pudo leer el archivo. Ingresá el monto manualmente.',
      });
    } finally {
      setScanning(false);
      setScanStatus('');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!baseAmount || baseAmount <= 0) return;

    const finalTitle = title.trim() || (type === 'income' ? 'Ingreso manual' : category);

    if (type === 'expense' && installments > 1) {
      onSave({
        title: `${finalTitle} (Cuota 1/${installments})`,
        amount: perInstallment,
        type: 'expense',
        expenseKind: 'fixed',
        category: category as ExpenseCategory,
        source,
        date,
      });
      onSavePlan({
        title: finalTitle,
        category: category as ExpenseCategory,
        baseAmount,
        interestPct: Math.max(0, interestPct),
        totalWithInterest,
        installments,
        monthlyAmount: perInstallment,
        paidCount: 1,
        startDate: date,
      });
    } else {
      onSave({
        title: finalTitle,
        amount: baseAmount,
        type,
        expenseKind: type === 'expense' ? expenseKind : undefined,
        category: type === 'income' ? 'Ingreso' : category,
        source,
        date,
      });
    }

    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-slide-up app-card"
      >
        <div
          className="w-10 h-1 rounded-full mx-auto sm:hidden"
          style={{ backgroundColor: 'var(--border)' }}
        />

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Nuevo movimiento</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
          >
            <X size={16} />
          </button>
        </div>

        {/* APARTADO: SUBIR COMPROBANTE Y DETECTAR MONTO SOLO */}
        <div
          className="rounded-2xl p-3 space-y-2.5 border border-dashed"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <label
              className={`flex-1 cursor-pointer py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition ${
                scanning ? 'opacity-70 pointer-events-none' : ''
              }`}
              style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
            >
              {scanning ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span className="truncate">{scanStatus || 'Leyendo...'}</span>
                </>
              ) : (
                <>
                  <FileUp size={15} />
                  <span>Subir comprobante (imagen o PDF)</span>
                </>
              )}
              <input
                type="file"
                accept="image/*,application/pdf,.pdf"
                className="hidden"
                disabled={scanning}
                onChange={handleReceiptSelected}
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] px-0.5">
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--muted)' }}>
              <Sparkles size={12} style={{ color: 'var(--accent)' }} />
              Detecta monto y guarda solo
            </span>
            <button
              type="button"
              onClick={() => setAutoAddOnDetect((v) => !v)}
              className="w-9 h-5 rounded-full p-0.5 transition shrink-0"
              style={{ backgroundColor: autoAddOnDetect ? 'var(--accent)' : 'var(--border)' }}
              title="Guardar automáticamente al detectar el monto"
            >
              <div
                className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  autoAddOnDetect ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {scanFeedback && (
            <div className="rounded-xl p-2.5 space-y-2 text-xs app-card">
              {scanFeedback.previewUrl && (
                <img
                  src={scanFeedback.previewUrl}
                  alt="Vista previa comprobante"
                  className="w-full max-h-28 object-contain rounded-lg app-subcard"
                />
              )}
              <div
                className="flex items-center gap-1.5 font-semibold"
                style={{ color: scanFeedback.ok ? 'var(--success)' : 'var(--warning)' }}
              >
                {scanFeedback.ok && <Check size={14} />}
                <span>{scanFeedback.message}</span>
              </div>
            </div>
          )}
        </div>

        {/* Gasto vs Ingreso */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl text-xs font-semibold app-subcard">
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            className="py-2 rounded-lg transition"
            style={
              type === 'expense'
                ? { backgroundColor: 'var(--danger-soft)', color: 'var(--danger)' }
                : { color: 'var(--muted)' }
            }
          >
            Gasto
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            className="py-2 rounded-lg transition"
            style={
              type === 'income'
                ? { backgroundColor: 'var(--success-soft)', color: 'var(--success)' }
                : { color: 'var(--muted)' }
            }
          >
            Ingreso
          </button>
        </div>

        {/* Monto */}
        <div className="space-y-1">
          <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
            Monto {installments > 1 ? 'contado / precio lista' : ''}
          </label>
          <input
            type="text"
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="$ 0,00"
            className="w-full px-4 py-3 rounded-2xl border text-2xl font-bold outline-none tabular-nums"
            style={{
              backgroundColor: 'var(--surface-alt)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
        </div>

        {/* Forma de pago (1, 3, 6, 9, 12 cuotas) + Interés (%) */}
        {type === 'expense' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--muted)' }}>Forma de pago:</span>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['variable', 'Variable'],
                    ['fixed', 'Fijo'],
                  ] as const
                ).map(([kind, label]) => (
                  <button
                    type="button"
                    key={kind}
                    onClick={() => setExpenseKind(kind)}
                    className="px-2.5 py-0.5 rounded-full text-xs font-semibold border transition"
                    style={
                      expenseKind === kind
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
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {INSTALLMENT_OPTIONS.map((n) => (
                <button
                  type="button"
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

                {baseAmount > 0 && (
                  <div
                    className="pt-2 border-t grid grid-cols-2 gap-2"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div>
                      <div style={{ color: 'var(--muted)' }}>Total final</div>
                      <div className="font-bold text-sm tabular-nums">
                        {formatMoney(totalWithInterest)}
                      </div>
                      {interestExtra > 0 && (
                        <div className="text-[11px] tabular-nums" style={{ color: 'var(--danger)' }}>
                          +{formatMoney(interestExtra)} interés
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <div style={{ color: 'var(--muted)' }}>Cada cuota ({installments}x)</div>
                      <div
                        className="font-bold text-sm tabular-nums"
                        style={{ color: 'var(--accent)' }}
                      >
                        {formatMoney(perInstallment)} / mes
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Descripción y Fecha */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Descripción
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Café, Auriculares..."
              className="w-full px-3 py-2.5 rounded-xl border text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-alt)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Fecha
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border text-xs outline-none"
              style={{
                backgroundColor: 'var(--surface-alt)',
                borderColor: 'var(--border)',
                color: 'var(--text)',
              }}
            />
          </div>
        </div>

        {/* Categorías */}
        {type === 'expense' && (
          <div className="space-y-1.5">
            <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Categoría
            </label>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_CATEGORIES.map((c) => {
                const active = category === c;
                return (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setCategory(c)}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium border transition"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                            borderColor: 'var(--accent-border)',
                          }
                        : {
                            backgroundColor: 'var(--surface-alt)',
                            borderColor: 'var(--border)',
                            color: 'var(--text)',
                          }
                    }
                  >
                    {CATEGORY_META[c].emoji} {c}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full py-3 rounded-2xl text-sm font-bold transition"
          style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
        >
          {type === 'expense' && installments > 1
            ? `Guardar en ${installments} cuotas`
            : `Guardar ${type === 'income' ? 'ingreso' : 'gasto'}`}
        </button>
      </form>
    </div>
  );
};
