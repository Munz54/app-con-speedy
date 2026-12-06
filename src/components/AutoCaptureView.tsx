import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { AutoAppConfig, Transaction, TransactionSource, WalletKey } from '../types';
import { WALLET_META } from '../data/initialData';
import { parseNotificationText } from '../utils/parser';
import { exportTransactionsCSV, formatMoney, parseMoneyInput } from '../utils/format';
import { extractReceiptFromFile } from '../utils/receiptOcr';

interface Props {
  autoApps: AutoAppConfig[];
  transactions: Transaction[];
  onBack: () => void;
  onOpenSettings: () => void;
  onToggleApp: (id: string) => void;
  onSimulateAuto: (
    appLabel: string,
    short: string,
    rawNotif: string,
    source: TransactionSource
  ) => void;
  onAddParsedReceipt: (title: string, amount: number, date?: string) => void;
  onResetDemo: () => void;
}

export const AutoCaptureView: React.FC<Props> = ({
  autoApps,
  transactions,
  onBack,
  onOpenSettings,
  onToggleApp,
  onSimulateAuto,
  onAddParsedReceipt,
  onResetDemo,
}) => {
  const [customNotif, setCustomNotif] = useState('Pagaste $11.500 en Supermercado Día');
  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<{
    fileName: string;
    merchant: string;
    amount: string;
    date?: string;
    previewUrl?: string;
    detected: boolean;
  } | null>(null);

  const hasAndroidBridge =
    typeof window !== 'undefined' && Boolean(window.ClarityNative?.openNotificationAccessSettings);
  const [notifAccessGranted, setNotifAccessGranted] = useState(false);

  useEffect(() => {
    const checkAccess = () => {
      if (window.ClarityNative?.isNotificationAccessEnabled) {
        try {
          setNotifAccessGranted(Boolean(window.ClarityNative.isNotificationAccessEnabled()));
        } catch {
          setNotifAccessGranted(false);
        }
      }
    };
    checkAccess();
    document.addEventListener('visibilitychange', checkAccess);
    return () => document.removeEventListener('visibilitychange', checkAccess);
  }, []);

  function handleCustomParse() {
    const parsed = parseNotificationText(customNotif, 'Auto · MP');
    if (!parsed) return;
    onSimulateAuto('Mercado Pago', 'MP', customNotif, 'Auto · MP');
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setScanning(true);
    setScanStatus('Analizando comprobante...');
    try {
      const res = await extractReceiptFromFile(file, setScanStatus);
      const parsed = res.parsed;
      if (parsed && parsed.amount > 0) {
        onAddParsedReceipt(parsed.title || 'Comprobante', parsed.amount, parsed.date);
        setReceiptPreview(null);
      } else {
        setReceiptPreview({
          fileName: file.name,
          merchant: parsed?.title || 'Comprobante',
          amount: '',
          previewUrl: res.previewDataUrl,
          detected: false,
        });
      }
    } catch {
      setReceiptPreview({
        fileName: file.name,
        merchant: 'Comprobante',
        amount: '',
        detected: false,
      });
    } finally {
      setScanning(false);
      setScanStatus('');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onBack}
            className="w-9 h-9 rounded-full flex items-center justify-center app-card"
            aria-label="Volver"
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <h1 className="text-lg font-bold">Captura automática</h1>
            <p className="text-xs" style={{ color: 'var(--muted)' }}>
              Notificaciones y Comprobantes
            </p>
          </div>
        </div>
        <button
          onClick={onOpenSettings}
          className="w-9 h-9 rounded-full flex items-center justify-center app-card"
          aria-label="Ajustes"
        >
          <Settings size={16} />
        </button>
      </div>

      {/* Privacidad */}
      <div
        className="rounded-2xl p-3.5 border flex items-start gap-3"
        style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}
      >
        <ShieldCheck size={18} className="shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
        <div className="text-xs leading-relaxed">
          <div className="font-semibold" style={{ color: 'var(--accent)' }}>
            100% local y privado
          </div>
          <p style={{ color: 'var(--muted)' }}>
            Tus datos quedan guardados en tu dispositivo. Solo se analizan notificaciones de las billeteras activadas abajo.
          </p>
        </div>
      </div>

      {/* Permiso nativo de Android (cuando corre como APK) */}
      {hasAndroidBridge && (
        <div className="rounded-2xl p-4 space-y-2.5 app-card">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs">
              <div className="font-semibold">Permiso de notificaciones en Android</div>
              <div style={{ color: 'var(--muted)' }}>
                {notifAccessGranted
                  ? 'Activo: Clarity captura tus gastos automáticamente'
                  : 'Activalo una sola vez para leer avisos de Mercado Pago, Cuenta DNI, BNA+ y MODO'}
              </div>
            </div>
            {notifAccessGranted ? (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0"
                style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
              >
                <CheckCircle2 size={13} />
                Activo
              </span>
            ) : (
              <button
                onClick={() => window.ClarityNative?.openNotificationAccessSettings?.()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold shrink-0"
                style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
              >
                <Settings size={13} />
                Activar
              </button>
            )}
          </div>
        </div>
      )}

      {/* Idea 1: Apps financieras */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
          Billeteras escuchadas (Android)
        </div>
        {autoApps.map((app) => {
          const wMeta = WALLET_META[app.name as WalletKey];
          return (
            <div
              key={app.id}
              className="flex items-center justify-between p-3 rounded-2xl app-card"
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold"
                  style={{
                    backgroundColor: wMeta ? wMeta.softBg : 'var(--accent-soft)',
                    color: wMeta ? wMeta.color : 'var(--accent)',
                  }}
                >
                  {app.short}
                </div>
                <div>
                  <div className="text-xs font-semibold">{app.name}</div>
                  <div className="text-xs" style={{ color: 'var(--muted)' }}>
                    {app.active ? 'Escuchando notificaciones' : 'Desactivado'}
                  </div>
                </div>
              </div>
              <button
                onClick={() => onToggleApp(app.id)}
                className="w-11 h-6 rounded-full p-0.5 transition"
                style={{
                  backgroundColor: app.active ? (wMeta ? wMeta.color : 'var(--accent)') : 'var(--border)',
                }}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    app.active ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      {/* Idea 3: Compartir / Subir comprobante con OCR real */}
      <div className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <FileText size={15} style={{ color: 'var(--accent)' }} />
          <span>Subir comprobante (detecta y agrega solo)</span>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          Subí una captura o PDF de tu comprobante (o tocá <strong>Compartir comprobante</strong> desde Mercado Pago, Cuenta DNI, BNA+ o MODO). Si detecta el monto, lo guarda automáticamente.
        </p>

        <label
          className={`cursor-pointer w-full py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 ${
            scanning ? 'opacity-70 pointer-events-none' : ''
          }`}
          style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
        >
          {scanning ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>{scanStatus || 'Leyendo comprobante...'}</span>
            </>
          ) : (
            <>
              <Upload size={15} />
              <span>Seleccionar imagen o PDF</span>
            </>
          )}
          <input
            type="file"
            accept="image/*,application/pdf,.pdf"
            className="hidden"
            disabled={scanning}
            onChange={handleFileUpload}
          />
        </label>

        {receiptPreview && (
          <div
            className="rounded-xl border border-dashed p-3 space-y-2 text-xs"
            style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg)' }}
          >
            {receiptPreview.previewUrl && (
              <img
                src={receiptPreview.previewUrl}
                alt="Comprobante"
                className="w-full max-h-32 object-contain rounded-lg app-subcard"
              />
            )}
            <div style={{ color: 'var(--warning)' }} className="font-semibold">
              No se pudo leer el monto con claridad. Ingresalo abajo:
            </div>
            <div className="flex justify-between items-center gap-2">
              <span style={{ color: 'var(--muted)' }}>Comercio:</span>
              <input
                type="text"
                value={receiptPreview.merchant}
                onChange={(e) =>
                  setReceiptPreview({ ...receiptPreview, merchant: e.target.value })
                }
                className="px-2 py-1 rounded-lg border text-xs font-semibold text-right outline-none w-44"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              />
            </div>
            <div className="flex justify-between items-center gap-2">
              <span style={{ color: 'var(--muted)' }}>
                Monto {parseMoneyInput(receiptPreview.amount) > 0 ? `(${formatMoney(parseMoneyInput(receiptPreview.amount))})` : ''}:
              </span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="$ 0,00"
                value={receiptPreview.amount}
                onChange={(e) =>
                  setReceiptPreview({
                    ...receiptPreview,
                    amount: e.target.value,
                  })
                }
                className="px-2 py-1 rounded-lg border text-xs font-bold text-right outline-none w-28 tabular-nums"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              />
            </div>
            <button
              onClick={() => {
                const num = parseMoneyInput(receiptPreview.amount);
                if (!num || num <= 0) return;
                onAddParsedReceipt(receiptPreview.merchant, num, receiptPreview.date);
                setReceiptPreview(null);
              }}
              className="w-full py-2 rounded-xl font-semibold"
              style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
            >
              Confirmar y guardar gasto
            </button>
          </div>
        )}
      </div>

      {/* Probador en vivo del motor de texto */}
      <div className="rounded-2xl p-4 space-y-3 app-card">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <BellRing size={15} style={{ color: 'var(--accent)' }} />
          <span>Pegar texto de aviso o comprobante</span>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={customNotif}
            onChange={(e) => setCustomNotif(e.target.value)}
            placeholder="Ej. Pagaste $11.500 en Supermercado Día"
            className="flex-1 px-3 py-2 rounded-xl border text-xs outline-none"
            style={{
              backgroundColor: 'var(--bg)',
              borderColor: 'var(--border)',
              color: 'var(--text)',
            }}
          />
          <button
            onClick={handleCustomParse}
            className="px-3 py-2 rounded-xl text-xs font-semibold shrink-0 inline-flex items-center gap-1"
            style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
          >
            <Sparkles size={13} />
            Detectar
          </button>
        </div>
      </div>

      {/* Respaldo y herramientas */}
      <div className="rounded-2xl p-4 space-y-2.5 app-card">
        <div className="text-xs font-semibold">Respaldo y datos</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => exportTransactionsCSV(transactions)}
            className="py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <Download size={14} />
            Exportar CSV
          </button>
          <button
            onClick={onResetDemo}
            className="py-2.5 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--muted)' }}
          >
            <RotateCcw size={14} />
            Reiniciar en $0
          </button>
        </div>
      </div>
    </div>
  );
};
