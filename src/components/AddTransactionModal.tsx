import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Check, FileUp, Loader2, Mic, MicOff, Sparkles, X } from 'lucide-react';
import type {
  ExpenseCategory,
  ExpenseKind,
  InstallmentPlan,
  Transaction,
  TransactionSource,
  WalletKey,
} from '../types';
import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  WALLET_KEYS,
  WALLET_META,
} from '../data/initialData';
import { formatDateShort, formatMoney, getTodayIso, parseMoneyInput, roundMoney } from '../utils/format';
import { extractReceiptFromFile } from '../utils/receiptOcr';
import { findDuplicateTransaction, parseVoiceExpense } from '../utils/parser';

interface Props {
  existingTransactions: Transaction[];
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id'>) => void;
  onSavePlan: (plan: Omit<InstallmentPlan, 'id'>) => void;
  onAutoSavedReceipt?: (title: string, amount: number) => void;
  onAutoSavedVoice?: (title: string, amount: number) => void;
}

const INSTALLMENT_OPTIONS = [1, 3, 6, 9, 12];

export const AddTransactionModal: React.FC<Props> = ({
  existingTransactions,
  onClose,
  onSave,
  onSavePlan,
  onAutoSavedReceipt,
  onAutoSavedVoice,
}) => {
  const [expenseKind, setExpenseKind] = useState<ExpenseKind>('variable');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Comida');
  const [wallet, setWallet] = useState<WalletKey>('Mercado Pago');
  const [date, setDate] = useState(getTodayIso());
  const [source, setSource] = useState<TransactionSource>('Manual');
  const [installments, setInstallments] = useState<number>(1);
  const [interestPct, setInterestPct] = useState<number>(0);

  const [autoAddOnDetect, setAutoAddOnDetect] = useState<boolean>(true);
  const [scanning, setScanning] = useState<boolean>(false);
  const [scanStatus, setScanStatus] = useState<string>('');
  const [scanFeedback, setScanFeedback] = useState<{
    ok: boolean;
    message: string;
    previewUrl?: string;
  } | null>(null);

  // Ingreso por voz
  const [listening, setListening] = useState<boolean>(false);
  const [voiceTranscript, setVoiceTranscript] = useState<string>('');
  const [voiceError, setVoiceError] = useState<string>('');
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState<boolean>(false);

  const baseAmount = parseMoneyInput(amount);
  const totalWithInterest =
    installments > 1 ? roundMoney(baseAmount * (1 + Math.max(0, interestPct) / 100)) : baseAmount;
  const perInstallment = installments > 1 ? roundMoney(totalWithInterest / installments) : baseAmount;
  const interestExtra = roundMoney(Math.max(0, totalWithInterest - baseAmount));

  const potentialDuplicate = useMemo(
    () =>
      findDuplicateTransaction(existingTransactions, {
        amount: installments > 1 ? perInstallment : baseAmount,
        date,
        title,
      }),
    [existingTransactions, installments, perInstallment, baseAmount, date, title]
  );

  const handleVoiceTextResultRef = useRef<(text: string) => void>(() => {});
  handleVoiceTextResultRef.current = (text: string) => {
    setListening(false);
    if (!text.trim()) {
      setVoiceError('No se escuchó ningún gasto. Intentá de nuevo.');
      return;
    }
    setVoiceTranscript(text);
    const parsed = parseVoiceExpense(text);
    if (!parsed) {
      setVoiceError('No detecté un monto claro. Probá decir: "Gasté 5000 en café".');
      return;
    }

    const chosenWallet = parsed.wallet ?? wallet;
    setAmount(String(parsed.amount).replace('.', ','));
    setTitle(parsed.title);
    setCategory(parsed.category);
    if (parsed.wallet) setWallet(parsed.wallet);

    const isDup = findDuplicateTransaction(existingTransactions, {
      amount: parsed.amount,
      date,
      title: parsed.title,
    });

    if (autoAddOnDetect && installments === 1 && !isDup) {
      onSave({
        title: parsed.title,
        amount: parsed.amount,
        expenseKind,
        category: parsed.category,
        wallet: chosenWallet,
        source: 'Manual',
        date,
      });
      onAutoSavedVoice?.(parsed.title, parsed.amount);
      onClose();
    }
  };

  useEffect(() => {
    const onNativeVoice = (e: Event) => {
      const ce = e as CustomEvent<{ text?: string }>;
      handleVoiceTextResultRef.current(ce.detail?.text || '');
    };
    window.addEventListener('clarity-voice-result', onNativeVoice);
    return () => window.removeEventListener('clarity-voice-result', onNativeVoice);
  }, []);

  function handleStartVoice() {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setVoiceError('');
    setVoiceTranscript('');
    setDuplicateConfirmed(false);

    // En Android APK, usar el diálogo nativo de voz de Google (100% confiable en WebView)
    if (typeof window !== 'undefined' && window.ClarityNative?.startVoiceRecognition) {
      try {
        const started = window.ClarityNative.startVoiceRecognition();
        if (started) {
          setListening(true);
          return;
        }
      } catch {
        // Si falla el puente nativo, probar Web Speech API
      }
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((ev: { error: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: ((ev: { error: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Tu navegador no soporta dictado por voz. Probá desde Chrome o el APK Android.');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'es-AR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;
      setListening(true);

      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript || '';
        handleVoiceTextResultRef.current(text);
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setVoiceError('Necesitás permitir el acceso al micrófono para dictar gastos.');
        } else if (ev.error !== 'no-speech') {
          setVoiceError('No se pudo escuchar bien. Intentá de nuevo.');
        }
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
      };

      rec.start();
    } catch {
      setVoiceError('No se pudo iniciar el micrófono.');
      setListening(false);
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
        const detectedCat: ExpenseCategory = EXPENSE_CATEGORIES.includes(parsed.category)
          ? parsed.category
          : 'Otros';
        const detectedTitle = parsed.title || 'Comprobante';
        const detectedDate = parsed.date || getTodayIso();

        setAmount(String(parsed.amount).replace('.', ','));
        setTitle(detectedTitle);
        setCategory(detectedCat);
        setDate(detectedDate);
        setSource('Comprobante');

        const dup = findDuplicateTransaction(existingTransactions, {
          amount: parsed.amount,
          date: detectedDate,
          title: detectedTitle,
        });

        if (autoAddOnDetect && installments === 1 && !dup) {
          onSave({
            title: detectedTitle,
            amount: parsed.amount,
            expenseKind,
            category: detectedCat,
            wallet,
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

    if (potentialDuplicate && !duplicateConfirmed) {
      setDuplicateConfirmed(true);
      return;
    }

    const finalTitle = title.trim() || category;

    if (installments > 1) {
      onSave({
        title: `${finalTitle} (Cuota 1/${installments})`,
        amount: perInstallment,
        expenseKind: 'fixed',
        category,
        wallet,
        source,
        date,
      });
      onSavePlan({
        title: finalTitle,
        category,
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
        expenseKind,
        category,
        wallet,
        source,
        date,
      });
    }

    onClose();
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.form
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onSubmit={handleSubmit}
        className="w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl p-5 space-y-4 app-card"
      >
        <div
          className="w-10 h-1 rounded-full mx-auto sm:hidden"
          style={{ backgroundColor: 'var(--border)' }}
        />

        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">Nuevo gasto</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
          >
            <X size={16} />
          </button>
        </div>

        {/* Ingreso rápido: Dictar por voz o Subir comprobante */}
        <div
          className="rounded-2xl p-3 space-y-2.5 border border-dashed"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleStartVoice}
              className={`py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                listening ? 'animate-pulse' : ''
              }`}
              style={
                listening
                  ? { backgroundColor: 'var(--danger)', color: '#FFFFFF' }
                  : { backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }
              }
            >
              {listening ? (
                <>
                  <MicOff size={15} />
                  <span>Escuchando...</span>
                </>
              ) : (
                <>
                  <Mic size={15} />
                  <span>Dictar gasto</span>
                </>
              )}
            </button>

            <label
              className={`cursor-pointer py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition border ${
                scanning ? 'opacity-70 pointer-events-none' : ''
              }`}
              style={{
                backgroundColor: 'var(--surface)',
                color: 'var(--text)',
                borderColor: 'var(--border)',
              }}
            >
              {scanning ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span className="truncate">{scanStatus || 'Leyendo...'}</span>
                </>
              ) : (
                <>
                  <FileUp size={15} style={{ color: 'var(--accent)' }} />
                  <span>Comprobante</span>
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
              Guardar solo al detectar (voz o ticket)
            </span>
            <button
              type="button"
              onClick={() => setAutoAddOnDetect((v) => !v)}
              className="w-9 h-5 rounded-full p-0.5 transition shrink-0"
              style={{ backgroundColor: autoAddOnDetect ? 'var(--accent)' : 'var(--border)' }}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  autoAddOnDetect ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {listening && (
            <div className="text-[11px] px-2 py-1.5 rounded-lg app-card" style={{ color: 'var(--muted)' }}>
              Decí por ejemplo: <strong style={{ color: 'var(--text)' }}>"Gasté 5000 en café con Mercado Pago"</strong>
            </div>
          )}

          {voiceTranscript && !listening && (
            <div className="text-[11px] px-2 py-1.5 rounded-lg app-card" style={{ color: 'var(--muted)' }}>
              Escuché: <strong style={{ color: 'var(--text)' }}>"{voiceTranscript}"</strong>
            </div>
          )}

          {voiceError && (
            <div className="text-[11px] font-semibold px-2 py-1.5 rounded-lg app-card" style={{ color: 'var(--warning)' }}>
              {voiceError}
            </div>
          )}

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

        {/* Alerta de posible gasto duplicado */}
        {potentialDuplicate && (
          <div
            className="rounded-2xl p-3 border flex items-start gap-2.5 text-xs"
            style={{
              backgroundColor: 'var(--warning-soft)',
              borderColor: 'var(--warning-border)',
            }}
          >
            <AlertTriangle size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--warning)' }} />
            <div className="space-y-0.5">
              <div className="font-bold" style={{ color: 'var(--warning)' }}>
                Posible gasto duplicado
              </div>
              <div style={{ color: 'var(--text)' }}>
                Ya anotaste <strong>{potentialDuplicate.title}</strong> por{' '}
                <strong>{formatMoney(potentialDuplicate.amount)}</strong> el{' '}
                {formatDateShort(potentialDuplicate.date)}.
              </div>
            </div>
          </div>
        )}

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
            onChange={(e) => {
              setAmount(e.target.value);
              setDuplicateConfirmed(false);
            }}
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
                      <div className="text-[11px] tabular-nums" style={{ color: 'var(--spend)' }}>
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
              placeholder="Ej. Café, Súper..."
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

        {/* Billetera / Medio de pago */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
            Billetera / Medio de pago
          </label>
          <div className="flex flex-wrap gap-1.5">
            {WALLET_KEYS.map((wKey) => {
              const w = WALLET_META[wKey];
              const active = wallet === wKey;
              return (
                <button
                  type="button"
                  key={wKey}
                  onClick={() => setWallet(wKey)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition inline-flex items-center gap-1.5"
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
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: w.color }}
                  />
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Categorías */}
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

        <button
          type="submit"
          className="w-full py-3 rounded-2xl text-sm font-bold transition"
          style={{
            backgroundColor: potentialDuplicate && duplicateConfirmed ? 'var(--warning)' : 'var(--fab-bg)',
            color: 'var(--fab-fg)',
          }}
        >
          {potentialDuplicate && duplicateConfirmed
            ? 'Confirmar y guardar igual'
            : installments > 1
            ? `Guardar en ${installments} cuotas`
            : 'Guardar gasto'}
        </button>
      </motion.form>
    </motion.div>
  );
};
