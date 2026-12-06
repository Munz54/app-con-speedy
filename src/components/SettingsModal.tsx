import React from 'react';
import { motion } from 'framer-motion';
import { Bell, Check, Moon, Palette, Smartphone, Sun, X } from 'lucide-react';
import type { ThemeId } from '../types';
import { THEME_OPTIONS } from '../data/initialData';

interface Props {
  themeId: ThemeId;
  weeklyNotifEnabled: boolean;
  weeklyNotifDay: string;
  onSelectTheme: (id: ThemeId) => void;
  onToggleWeeklyNotif: () => void;
  onChangeWeeklyNotifDay: (day: string) => void;
  onTestWeeklyNotif: () => void;
  onOpenAutoCapture: () => void;
  onClose: () => void;
}

const WEEK_DAYS = ['Domingo', 'Lunes', 'Viernes', 'Sábado'];

export const SettingsModal: React.FC<Props> = ({
  themeId,
  weeklyNotifEnabled,
  weeklyNotifDay,
  onSelectTheme,
  onToggleWeeklyNotif,
  onChangeWeeklyNotifDay,
  onTestWeeklyNotif,
  onOpenAutoCapture,
  onClose,
}) => {
  const darkThemes = THEME_OPTIONS.filter((t) => t.mode === 'dark');
  const lightThemes = THEME_OPTIONS.filter((t) => t.mode === 'light');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl p-5 space-y-5 app-card"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palette size={18} style={{ color: 'var(--accent)' }} />
            <h3 className="text-sm font-bold">Ajustes y temas</h3>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
            aria-label="Cerrar ajustes"
          >
            <X size={16} />
          </button>
        </div>

        {/* 3 Temas Modo Oscuro */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            <Moon size={13} />
            <span>Modo Oscuro (3 paletas)</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {darkThemes.map((t) => {
              const active = themeId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelectTheme(t.id)}
                  className="w-full p-3 rounded-2xl border flex items-center justify-between transition text-left"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--surface-alt)',
                          borderColor: 'var(--border)',
                        }
                  }
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl border flex items-center justify-center gap-1 shrink-0"
                      style={{ backgroundColor: t.bg, borderColor: 'rgba(255,255,255,0.12)' }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.accent }} />
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.spend }} />
                    </div>
                    <div>
                      <div className="text-xs font-bold">{t.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        Oscuro suave · sin negro puro
                      </div>
                    </div>
                  </div>
                  {active && (
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--fab-fg)' }}
                    >
                      <Check size={13} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 Temas Modo Claro */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--muted)' }}>
            <Sun size={13} />
            <span>Modo Claro (3 paletas)</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {lightThemes.map((t) => {
              const active = themeId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelectTheme(t.id)}
                  className="w-full p-3 rounded-2xl border flex items-center justify-between transition text-left"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--surface-alt)',
                          borderColor: 'var(--border)',
                        }
                  }
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl border flex items-center justify-center gap-1 shrink-0"
                      style={{ backgroundColor: t.bg, borderColor: 'rgba(0,0,0,0.12)' }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.accent }} />
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: t.spend }} />
                    </div>
                    <div>
                      <div className="text-xs font-bold">{t.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        Claro suave · sin blanco clínico
                      </div>
                    </div>
                  </div>
                  {active && (
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--fab-fg)' }}
                    >
                      <Check size={13} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notificación de resumen semanal */}
        <div className="rounded-2xl p-3.5 space-y-3 app-subcard">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Bell size={15} />
              </div>
              <div className="text-xs">
                <div className="font-bold">Notificación semanal</div>
                <div style={{ color: 'var(--muted)' }}>
                  Te avisa para ver tu resumen de la semana
                </div>
              </div>
            </div>
            <button
              onClick={onToggleWeeklyNotif}
              className="w-11 h-6 rounded-full p-0.5 transition shrink-0"
              style={{ backgroundColor: weeklyNotifEnabled ? 'var(--accent)' : 'var(--border)' }}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  weeklyNotifEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {weeklyNotifEnabled && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                {WEEK_DAYS.map((day) => (
                  <button
                    key={day}
                    onClick={() => onChangeWeeklyNotifDay(day)}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold border transition"
                    style={
                      weeklyNotifDay === day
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
                    {day}
                  </button>
                ))}
              </div>
              <button
                onClick={onTestWeeklyNotif}
                className="w-full py-2 rounded-xl text-xs font-semibold border transition"
                style={{
                  backgroundColor: 'var(--surface)',
                  color: 'var(--accent)',
                  borderColor: 'var(--accent-border)',
                }}
              >
                Probar notificación semanal ahora
              </button>
            </div>
          )}
        </div>

        {/* Acceso rápido a Captura Automática */}
        <button
          onClick={() => {
            onClose();
            onOpenAutoCapture();
          }}
          className="w-full py-2.5 px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-between app-subcard"
        >
          <span className="inline-flex items-center gap-2">
            <Smartphone size={15} style={{ color: 'var(--accent)' }} />
            Captura automática y billeteras (Android)
          </span>
          <span style={{ color: 'var(--accent)' }}>Abrir →</span>
        </button>
      </motion.div>
    </motion.div>
  );
};
