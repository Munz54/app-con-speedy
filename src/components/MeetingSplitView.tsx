import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Plus, RotateCcw, ShoppingBag, Trash2, Users } from 'lucide-react';
import { calculateMeetingSplit } from '../utils/splitCalculator';
import { formatMoney, parseMoneyInput } from '../utils/format';

interface PersonRow {
  id: string;
  name: string;
  paidStr: string;
}

interface Props {
  onRegisterMyShare?: (title: string, amount: number) => void;
}

export const MeetingSplitView: React.FC<Props> = ({ onRegisterMyShare }) => {
  const [eventTitle, setEventTitle] = useState('Asado / Reunión');
  const [rows, setRows] = useState<PersonRow[]>([
    { id: 'p-1', name: 'Persona 1', paidStr: '' },
    { id: 'p-2', name: 'Persona 2', paidStr: '' },
  ]);
  const [extraZeroCount, setExtraZeroCount] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const allParticipants = useMemo(() => {
    const list = rows.map((r, idx) => ({
      id: r.id,
      name: r.name.trim() || `Persona ${idx + 1}`,
      paid: parseMoneyInput(r.paidStr),
    }));
    for (let i = 0; i < extraZeroCount; i++) {
      list.push({
        id: `zero-${i}`,
        name: `Invitado ${i + 1}`,
        paid: 0,
      });
    }
    return list;
  }, [rows, extraZeroCount]);

  const result = useMemo(() => calculateMeetingSplit(allParticipants), [allParticipants]);

  function handleAddRow(paidStr = '') {
    setRows((prev) => [
      ...prev,
      { id: 'p-' + Date.now() + '-' + prev.length, name: `Persona ${prev.length + 1}`, paidStr },
    ]);
  }

  function handleRemoveRow(id: string) {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function handleCopySummary() {
    if (result.total <= 0) return;
    const lines = [
      `🧾 *${eventTitle || 'Reunión'}*`,
      `Total: ${formatMoney(result.total)} (${result.count} personas · ${formatMoney(result.perPerson)} c/u)`,
      '',
      '💸 *Quién le paga a quién:*',
      ...result.transfers.map((t) => `• ${t.from} → ${t.to}: ${formatMoney(t.amount)}`),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function handleReset() {
    setEventTitle('Asado / Reunión');
    setRows([
      { id: 'p-1', name: 'Persona 1', paidStr: '' },
      { id: 'p-2', name: 'Persona 2', paidStr: '' },
    ]);
    setExtraZeroCount(0);
  }

  return (
    <div className="space-y-4">
      <section className="rounded-3xl p-4 space-y-3.5 app-card">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users size={16} style={{ color: 'var(--accent)' }} />
            <span className="text-xs font-bold">Dividir gastos de reunión</span>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs app-subcard"
            style={{ color: 'var(--muted)' }}
          >
            <RotateCcw size={12} />
            Limpiar
          </button>
        </div>

        <input
          type="text"
          value={eventTitle}
          onChange={(e) => setEventTitle(e.target.value)}
          placeholder="Nombre de la reunión (ej. Asado, Pizza...)"
          className="w-full px-3 py-2 rounded-xl border text-xs font-semibold outline-none"
          style={{
            backgroundColor: 'var(--surface-alt)',
            borderColor: 'var(--border)',
            color: 'var(--text)',
          }}
        />

        {/* Lista de participantes con lo que pagó cada uno */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--muted)' }}>
            <span>Quiénes pusieron plata (o con nombre)</span>
            <span>Pagó ($)</span>
          </div>

          {rows.map((row) => (
            <div key={row.id} className="flex items-center gap-2">
              <input
                type="text"
                value={row.name}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r))
                  )
                }
                placeholder="Nombre"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs outline-none"
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              <input
                type="text"
                inputMode="decimal"
                value={row.paidStr}
                onChange={(e) =>
                  setRows((prev) =>
                    prev.map((r) => (r.id === row.id ? { ...r, paidStr: e.target.value } : r))
                  )
                }
                placeholder="$ 0"
                className="w-24 px-2.5 py-2 rounded-xl border text-xs font-bold text-right outline-none tabular-nums"
                style={{
                  backgroundColor: 'var(--surface-alt)',
                  borderColor: 'var(--border)',
                  color: 'var(--text)',
                }}
              />
              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveRow(row.id)}
                  className="p-2 rounded-xl app-subcard shrink-0"
                  style={{ color: 'var(--muted)' }}
                  aria-label="Quitar persona"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}

          <button
            type="button"
            onClick={() => handleAddRow('')}
            className="w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border transition"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <Plus size={14} />
            Agregar persona
          </button>
        </div>

        {/* Atajo rápido para sumar personas que no pagaron nada ($0) */}
        <div
          className="pt-2.5 border-t flex items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--border)' }}
        >
          <div>
            <div className="font-semibold">Extras que no pagaron nada ($0)</div>
            <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Para sumar rápido al resto del grupo
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setExtraZeroCount((c) => Math.max(0, c - 1))}
              className="w-7 h-7 rounded-lg font-bold app-subcard"
            >
              -
            </button>
            <span className="w-7 text-center font-bold tabular-nums">{extraZeroCount}</span>
            <button
              type="button"
              onClick={() => setExtraZeroCount((c) => Math.min(30, c + 1))}
              className="w-7 h-7 rounded-lg font-bold app-subcard"
            >
              +
            </button>
          </div>
        </div>
      </section>

      {/* Resultado de la división */}
      {result.total > 0 && (
        <section className="rounded-3xl p-4 space-y-3.5 app-hero">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl p-2.5 app-subcard">
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Total
              </div>
              <div className="text-sm font-bold tabular-nums mt-0.5">
                {formatMoney(result.total)}
              </div>
            </div>
            <div className="rounded-2xl p-2.5 app-subcard">
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Personas
              </div>
              <div className="text-sm font-bold tabular-nums mt-0.5">{result.count}</div>
            </div>
            <div className="rounded-2xl p-2.5 app-subcard">
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                Cada uno
              </div>
              <div className="text-sm font-bold tabular-nums mt-0.5" style={{ color: 'var(--accent)' }}>
                {formatMoney(result.perPerson)}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              Quién le paga a quién ({result.transfers.length}{' '}
              {result.transfers.length === 1 ? 'pago' : 'pagos'})
            </div>

            {result.transfers.length === 0 ? (
              <div className="rounded-2xl p-3 text-xs text-center app-subcard" style={{ color: 'var(--success)' }}>
                ¡Están todos a mano! Nadie le debe nada a nadie.
              </div>
            ) : (
              <div className="space-y-1.5">
                {result.transfers.map((tr, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl p-3 flex items-center justify-between gap-2 text-xs app-card"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 font-semibold">
                      <span className="truncate">{tr.from}</span>
                      <ArrowRight size={13} className="shrink-0" style={{ color: 'var(--accent)' }} />
                      <span className="truncate" style={{ color: 'var(--accent)' }}>
                        {tr.to}
                      </span>
                    </div>
                    <span className="font-bold text-sm tabular-nums shrink-0" style={{ color: 'var(--spend)' }}>
                      {formatMoney(tr.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopySummary}
              className="py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 app-card"
            >
              {copied ? <Check size={14} style={{ color: 'var(--success)' }} /> : <Copy size={14} />}
              <span>{copied ? '¡Copiado!' : 'Copiar resumen'}</span>
            </button>

            {onRegisterMyShare && (
              <button
                type="button"
                onClick={() => onRegisterMyShare(eventTitle.trim() || 'Reunión', result.perPerson)}
                className="py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
              >
                <ShoppingBag size={14} />
                <span>Anotar mi parte</span>
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
