import React, { useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Download,
  FileText,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import type { AutoAppConfig, Transaction, TransactionSource } from '../types';
import { parseNotificationText } from '../utils/parser';
import { exportTransactionsCSV, formatMoney } from '../utils/format';

interface Props {
  autoApps: AutoAppConfig[];
  transactions: Transaction[];
  theme: 'light' | 'dark';
  onBack: () => void;
  onToggleTheme: () => void;
  onToggleApp: (id: string) => void;
  onSimulateAuto: (
    appLabel: string,
    short: string,
    rawNotif: string,
    source: TransactionSource
  ) => void;
  onAddParsedReceipt: (title: string, amount: number) => void;
  onResetDemo: () => void;
}

export const AutoCaptureView: React.FC<Props> = ({
  autoApps,
  transactions,
  theme,
  onBack,
  onToggleTheme,
  onToggleApp,
  onSimulateAuto,
  onAddParsedReceipt,
  onResetDemo,
}) => {
  const [customNotif, setCustomNotif] = useState('Pagaste $11.500 en Supermercado Día');
  const [receiptPreview, setReceiptPreview] = useState<{
    fileName: string;
    merchant: string;
    amount: number;
  } | null>(null);

  function handleCustomParse() {
    const parsed = parseNotificationText(customNotif, 'Auto · MP');
    if (!parsed) return;
    onSimulateAuto('Mercado Pago', 'MP', customNotif, 'Auto · MP');
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Extrae datos desde nombre o muestra vista previa editable lista para OCR
    const parsed = parseNotificationText(file.name, 'Comprobante');
    setReceiptPreview({
      fileName: file.name,
      merchant: parsed?.title || 'Comprobante Mercado Pago',
      amount: parsed?.amount || 14200,
    });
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
          onClick={onToggleTheme}
          className="w-9 h-9 rounded-full flex items-center justify-center app-card"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>

      {/* Privacidad */}
      <div
        className="rounded-2xl p-3.5 border flex items-start gap-3"
        style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'transparent' }}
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

      {/* Idea 1: Apps financieras */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
          Billeteras y bancos escuchados
        </div>
        {autoApps.map((app) => (
          <div
            key={app.id}
            className="flex items-center justify-between p-3 rounded-2xl border"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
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
              style={{ backgroundColor: app.active ? 'var(--accent)' : 'var(--border)' }}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  app.active ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      {/* Probador en vivo del motor de notificaciones */}
      <div
        className="rounded-2xl p-4 border space-y-3"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <BellRing size={15} style={{ color: 'var(--accent)' }} />
          <span>Probar detección automática ahora</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() =>
              onSimulateAuto(
                'Mercado Pago',
                'MP',
                'Pagaste $8.900 en Carrefour Express',
                'Auto · MP'
              )
            }
            className="p-2.5 rounded-xl border text-left text-xs transition hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="font-semibold">Mercado Pago</div>
            <div style={{ color: 'var(--muted)' }}>Carrefour -$8.900</div>
          </button>
          <button
            onClick={() =>
              onSimulateAuto(
                'Brubank',
                'B',
                'Recibiste una transferencia de $45.000 de Lucas',
                'Auto · Brubank'
              )
            }
            className="p-2.5 rounded-xl border text-left text-xs transition hover:opacity-85"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <div className="font-semibold" style={{ color: 'var(--success)' }}>
              Brubank Ingreso
            </div>
            <div style={{ color: 'var(--muted)' }}>Transferencia +$45k</div>
          </button>
        </div>

        <div className="space-y-2 pt-1">
          <label className="text-xs" style={{ color: 'var(--muted)' }}>
            O pegá cualquier texto de notificación real:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={customNotif}
              onChange={(e) => setCustomNotif(e.target.value)}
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
      </div>

      {/* Idea 3: Compartir / Subir comprobante */}
      <div
        className="rounded-2xl p-4 border space-y-3"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center gap-2 text-xs font-semibold">
          <FileText size={15} style={{ color: 'var(--accent)' }} />
          <span>Cargar o compartir comprobante (Idea 3)</span>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
          Al instalar la app en tu celular, aparece en el menú <strong>Compartir comprobante</strong> de Mercado Pago. También podés subir una captura aquí:
        </p>

        <div className="grid grid-cols-2 gap-2">
          <label
            className="cursor-pointer py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
          >
            <Upload size={14} />
            <span>Subir imagen/PDF</span>
            <input type="file" accept="image/*,.pdf" className="hidden" onChange={handleFileUpload} />
          </label>
          <button
            onClick={() =>
              setReceiptPreview({
                fileName: 'comprobante-mp.pdf',
                merchant: 'PedidosYa · Hamburguesas',
                amount: 14200,
              })
            }
            className="py-2.5 px-3 rounded-xl text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            Probar ejemplo
          </button>
        </div>

        {receiptPreview && (
          <div
            className="rounded-xl border border-dashed p-3 space-y-2 text-xs"
            style={{ borderColor: 'var(--accent)', backgroundColor: 'var(--bg)' }}
          >
            <div className="flex justify-between">
              <span style={{ color: 'var(--muted)' }}>Archivo:</span>
              <span className="font-medium truncate max-w-[160px]">{receiptPreview.fileName}</span>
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
              <span style={{ color: 'var(--muted)' }}>Monto ({formatMoney(receiptPreview.amount)}):</span>
              <input
                type="number"
                value={receiptPreview.amount}
                onChange={(e) =>
                  setReceiptPreview({
                    ...receiptPreview,
                    amount: parseInt(e.target.value, 10) || 0,
                  })
                }
                className="px-2 py-1 rounded-lg border text-xs font-bold text-right outline-none w-28"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              />
            </div>
            <button
              onClick={() => {
                onAddParsedReceipt(receiptPreview.merchant, receiptPreview.amount);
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

      {/* Respaldo y herramientas */}
      <div
        className="rounded-2xl p-4 border space-y-2.5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="text-xs font-semibold">Respaldo de datos</div>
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
            Restaurar demo
          </button>
        </div>
      </div>
    </div>
  );
};
