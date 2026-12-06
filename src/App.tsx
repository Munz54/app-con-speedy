import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, Check, Compass, Home, Plus, Undo2, X } from 'lucide-react';
import type {
  AutoAppConfig,
  BudgetMap,
  ExpenseCategory,
  InstallmentPlan,
  RecurringBill,
  TabKey,
  ThemeId,
  Transaction,
  TransactionSource,
  WalletKey,
} from './types';
import {
  CATEGORY_META,
  EXPENSE_CATEGORIES,
  INITIAL_AUTO_APPS,
  INITIAL_BUDGETS,
  INITIAL_INSTALLMENT_PLANS,
  INITIAL_RECURRING,
  INITIAL_TRANSACTIONS,
  THEME_OPTIONS,
  WALLET_KEYS,
  WALLET_META,
} from './data/initialData';
import { detectWalletFromText, guessCategory, parseNotificationText } from './utils/parser';
import { HomeView } from './components/HomeView';
import { MovementsView } from './components/MovementsView';
import { StatsView } from './components/StatsView';
import { BudgetsView } from './components/BudgetsView';
import { DecideView } from './components/DecideView';
import { AutoCaptureView } from './components/AutoCaptureView';
import { AddTransactionModal } from './components/AddTransactionModal';
import { SettingsModal } from './components/SettingsModal';
import { WeeklySummaryModal } from './components/WeeklySummaryModal';

import { formatMoney, getTodayIso, parseMoneyInput, roundMoney } from './utils/format';

const STORAGE_KEY = 'clarity_gastos_state_v6';
const EASE_OUT = [0.22, 1, 0.36, 1] as const;

interface SavedState {
  transactions: Transaction[];
  budgets: BudgetMap;
  autoApps: AutoAppConfig[];
  recurring: RecurringBill[];
  installmentPlans: InstallmentPlan[];
  themeId: ThemeId;
  alertEnabled: boolean;
  alertThreshold: number;
  resetDay: number;
  weeklyNotifEnabled: boolean;
  weeklyNotifDay: string;
}

function loadInitialState(): SavedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('clarity_gastos_state_v5');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedState>;
      const validTheme = THEME_OPTIONS.some((t) => t.id === parsed.themeId)
        ? (parsed.themeId as ThemeId)
        : 'dark-blue-orange';
      return {
        transactions: parsed.transactions ?? INITIAL_TRANSACTIONS,
        budgets: parsed.budgets ?? INITIAL_BUDGETS,
        autoApps: parsed.autoApps ?? INITIAL_AUTO_APPS,
        recurring: parsed.recurring ?? INITIAL_RECURRING,
        installmentPlans: parsed.installmentPlans ?? INITIAL_INSTALLMENT_PLANS,
        themeId: validTheme,
        alertEnabled: parsed.alertEnabled ?? true,
        alertThreshold: parsed.alertThreshold ?? 80,
        resetDay: parsed.resetDay ?? 1,
        weeklyNotifEnabled: parsed.weeklyNotifEnabled ?? true,
        weeklyNotifDay: parsed.weeklyNotifDay ?? 'Domingo',
      };
    }
  } catch {
    // Fallback
  }
  return {
    transactions: INITIAL_TRANSACTIONS,
    budgets: INITIAL_BUDGETS,
    autoApps: INITIAL_AUTO_APPS,
    recurring: INITIAL_RECURRING,
    installmentPlans: INITIAL_INSTALLMENT_PLANS,
    themeId: 'dark-blue-orange',
    alertEnabled: true,
    alertThreshold: 80,
    resetDay: 1,
    weeklyNotifEnabled: true,
    weeklyNotifDay: 'Domingo',
  };
}

export default function App() {
  const initial = loadInitialState();
  const [tab, setTab] = useState<TabKey>('home');
  const [analysisSub, setAnalysisSub] = useState<'stats' | 'budgets'>('stats');

  const [transactions, setTransactions] = useState<Transaction[]>(initial.transactions);
  const [budgets, setBudgets] = useState<BudgetMap>(initial.budgets);
  const [autoApps, setAutoApps] = useState<AutoAppConfig[]>(initial.autoApps);
  const [recurring, setRecurring] = useState<RecurringBill[]>(initial.recurring);
  const [installmentPlans, setInstallmentPlans] = useState<InstallmentPlan[]>(
    initial.installmentPlans
  );
  const [themeId, setThemeId] = useState<ThemeId>(initial.themeId);
  const [alertEnabled, setAlertEnabled] = useState<boolean>(initial.alertEnabled);
  const [alertThreshold, setAlertThreshold] = useState<number>(initial.alertThreshold);
  const [resetDay, setResetDay] = useState<number>(initial.resetDay);
  const [weeklyNotifEnabled, setWeeklyNotifEnabled] = useState<boolean>(initial.weeklyNotifEnabled);
  const [weeklyNotifDay, setWeeklyNotifDay] = useState<string>(initial.weeklyNotifDay);
  const [addOpen, setAddOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weeklySummaryOpen, setWeeklySummaryOpen] = useState(false);

  const [sharedReceipt, setSharedReceipt] = useState<{
    title: string;
    amount: string;
    category: ExpenseCategory;
    wallet: WalletKey;
    fileName: string;
    previewDataUrl: string;
    rawText: string;
  } | null>(null);

  useEffect(() => {
    function openFromShare(detail: {
      text?: string;
      subject?: string;
      fileName?: string;
      previewDataUrl?: string;
    }) {
      if (!detail) return;
      const combined = [detail.subject, detail.text, detail.fileName].filter(Boolean).join(' ');
      const parsed = parseNotificationText(combined, 'Comprobante');
      const suggestedCat = parsed ? parsed.category : guessCategory(combined);
      const suggestedWallet = detectWalletFromText(combined) ?? 'Mercado Pago';
      setSharedReceipt({
        title: parsed?.title || detail.subject || 'Comprobante recibido',
        amount: parsed?.amount ? String(parsed.amount).replace('.', ',') : '',
        category: EXPENSE_CATEGORIES.includes(suggestedCat) ? suggestedCat : 'Otros',
        wallet: suggestedWallet,
        fileName: detail.fileName || '',
        previewDataUrl: detail.previewDataUrl || '',
        rawText: detail.text || '',
      });
    }

    const win = window as unknown as {
      __CLARITY_PENDING_SHARE__?: {
        text?: string;
        subject?: string;
        fileName?: string;
        previewDataUrl?: string;
      };
    };
    if (win.__CLARITY_PENDING_SHARE__) {
      openFromShare(win.__CLARITY_PENDING_SHARE__);
      win.__CLARITY_PENDING_SHARE__ = undefined;
    }

    const listener = (e: Event) => {
      const ce = e as CustomEvent;
      if (ce.detail) {
        openFromShare(ce.detail);
        win.__CLARITY_PENDING_SHARE__ = undefined;
      }
    };
    window.addEventListener('clarity-shared-receipt', listener);
    return () => window.removeEventListener('clarity-shared-receipt', listener);
  }, []);

  useEffect(() => {
    function syncAndroidCapturedNotifications() {
      if (!window.ClarityNative?.consumeCapturedNotifications) return;
      try {
        const raw = window.ClarityNative.consumeCapturedNotifications();
        if (!raw || raw === '[]') return;
        const items = JSON.parse(raw) as Array<{ source?: TransactionSource; text?: string }>;
        if (!Array.isArray(items) || items.length === 0) return;

        const activeSources = new Set(
          autoApps.filter((a) => a.active).map((a) => a.sourceTag)
        );

        const toAdd: Transaction[] = [];
        for (const item of items) {
          const src = item.source || 'Auto · MP';
          if (!activeSources.has(src)) continue;
          const parsed = parseNotificationText(item.text || '', src);
          if (parsed && parsed.amount > 0) {
            toAdd.push({
              id: 'tx-auto-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
              title: parsed.title,
              amount: parsed.amount,
              expenseKind: 'variable',
              category: parsed.category,
              source: src,
              date: parsed.date || getTodayIso(),
            });
          }
        }

        if (toAdd.length > 0) {
          setTransactions((prev) => [...toAdd.reverse(), ...prev]);
          showBanner(
            'Captura automática',
            '⚡',
            `Se registraron ${toAdd.length} gasto(s) detectados`
          );
        }
      } catch {
        // Ignorar errores de parseo
      }
    }

    syncAndroidCapturedNotifications();
    document.addEventListener('visibilitychange', syncAndroidCapturedNotifications);
    return () => document.removeEventListener('visibilitychange', syncAndroidCapturedNotifications);
  }, [autoApps]);

  const [pushBanner, setPushBanner] = useState<{
    app: string;
    short: string;
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);
  const bannerTimerRef = useRef<number | null>(null);

  const isDark = themeId.startsWith('dark-');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, analysisSub]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId);
    document.documentElement.classList.toggle('dark', isDark);
    const opt = THEME_OPTIONS.find((t) => t.id === themeId);
    if (opt) {
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', opt.bg);
    }
  }, [themeId, isDark]);

  useEffect(() => {
    try {
      const payload: SavedState = {
        transactions,
        budgets,
        autoApps,
        recurring,
        installmentPlans,
        themeId,
        alertEnabled,
        alertThreshold,
        resetDay,
        weeklyNotifEnabled,
        weeklyNotifDay,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    transactions,
    budgets,
    autoApps,
    recurring,
    installmentPlans,
    themeId,
    alertEnabled,
    alertThreshold,
    resetDay,
    weeklyNotifEnabled,
    weeklyNotifDay,
  ]);

  function showBanner(
    app: string,
    short: string,
    text: string,
    action?: { label: string; onClick: () => void },
    durationMs = 4500
  ) {
    if (bannerTimerRef.current) {
      window.clearTimeout(bannerTimerRef.current);
    }
    setPushBanner({
      app,
      short,
      text,
      actionLabel: action?.label,
      onAction: action?.onClick,
    });
    bannerTimerRef.current = window.setTimeout(() => {
      setPushBanner(null);
      bannerTimerRef.current = null;
    }, durationMs);
  }

  function triggerWeeklyNotification() {
    setSettingsOpen(false);
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        const n = new Notification('Clarity · Resumen semanal', {
          body: 'Tocá para ver cuánto gastaste esta semana y tus estadísticas.',
        });
        n.onclick = () => {
          window.focus();
          setWeeklySummaryOpen(true);
        };
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().catch(() => {});
      }
    }
    showBanner(
      'Resumen semanal listo',
      '📊',
      'Tocá "Ver resumen" para revisar tus gastos de los últimos 7 días',
      {
        label: 'Ver resumen',
        onClick: () => {
          setPushBanner(null);
          setWeeklySummaryOpen(true);
        },
      },
      7000
    );
  }

  // Disparar aviso semanal automático si hoy coincide con el día elegido (una vez por día)
  useEffect(() => {
    if (!weeklyNotifEnabled) return;
    const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const todayName = dayNames[new Date().getDay()];
    const todayKey = `clarity_weekly_notified_${getTodayIso()}`;
    if (todayName === weeklyNotifDay && !localStorage.getItem(todayKey)) {
      localStorage.setItem(todayKey, '1');
      showBanner(
        'Resumen semanal',
        '📊',
        'Ya está listo tu resumen de gastos de la semana',
        {
          label: 'Ver resumen',
          onClick: () => {
            setPushBanner(null);
            setWeeklySummaryOpen(true);
          },
        },
        7000
      );
    }
  }, [weeklyNotifEnabled, weeklyNotifDay]);

  function handleNavigate(nextTab: TabKey, subTab?: 'stats' | 'budgets') {
    setTab(nextTab);
    if (nextTab === 'analysis' && subTab) {
      setAnalysisSub(subTab);
    }
  }

  function handleAddTransaction(tx: Omit<Transaction, 'id'>, silentUndo = false) {
    const created: Transaction = { ...tx, id: 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5) };
    setTransactions((prev) => [created, ...prev]);
    if (!silentUndo) {
      showBanner(
        'Gasto guardado',
        '✓',
        `${created.title} (-${formatMoney(created.amount)})`,
        {
          label: 'Deshacer',
          onClick: () => {
            setTransactions((prev) => prev.filter((item) => item.id !== created.id));
            setPushBanner(null);
          },
        },
        5500
      );
    }
  }

  function handleDeleteTransaction(id: string) {
    const removed = transactions.find((t) => t.id === id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    if (removed) {
      showBanner(
        'Gasto eliminado',
        '↺',
        `${removed.title} (${formatMoney(removed.amount)})`,
        {
          label: 'Deshacer',
          onClick: () => {
            setTransactions((prev) => [removed, ...prev]);
            setPushBanner(null);
          },
        },
        5500
      );
    }
  }

  function handleUndoLastExpense() {
    const last = transactions[0];
    if (!last) return;
    handleDeleteTransaction(last.id);
  }

  function handleUpdateTransaction(
    id: string,
    patch: Partial<Pick<Transaction, 'title' | 'amount' | 'category' | 'wallet' | 'date'>>
  ) {
    setTransactions((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
    );
    showBanner('Gasto actualizado', '✓', 'Se guardaron los cambios');
  }

  function handleUpdateBudget(cat: ExpenseCategory, nextVal: number) {
    setBudgets((prev) => ({ ...prev, [cat]: nextVal }));
  }

  function handleToggleApp(id: string) {
    setAutoApps((prev) =>
      prev.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  }

  function handlePayBill(billId: string) {
    const bill = recurring.find((b) => b.id === billId);
    if (!bill || bill.paidThisMonth) return;
    setRecurring((prev) =>
      prev.map((b) => (b.id === billId ? { ...b, paidThisMonth: true } : b))
    );
    handleAddTransaction({
      title: bill.title,
      category: bill.category,
      amount: bill.amount,
      expenseKind: 'fixed',
      source: 'Recurrente',
      date: getTodayIso(),
    });
    showBanner('Gasto fijo', '✓', `Registrado: ${bill.title}`);
  }

  function handleCreateBill(
    title: string,
    amount: number,
    dayOfMonth: number,
    category: ExpenseCategory
  ) {
    setRecurring((prev) => [
      ...prev,
      { id: 'r-' + Date.now(), title, amount, dayOfMonth, category, paidThisMonth: false },
    ]);
  }

  function handleDeleteBill(billId: string) {
    setRecurring((prev) => prev.filter((b) => b.id !== billId));
  }

  function handleAddPlan(plan: Omit<InstallmentPlan, 'id'>) {
    setInstallmentPlans((prev) => [{ ...plan, id: 'plan-' + Date.now() }, ...prev]);
  }

  function handleDeletePlan(id: string) {
    setInstallmentPlans((prev) => prev.filter((p) => p.id !== id));
  }

  function handleAdvancePlan(id: string) {
    const plan = installmentPlans.find((p) => p.id === id);
    if (!plan || plan.paidCount >= plan.installments) return;
    const nextNum = plan.paidCount + 1;
    setInstallmentPlans((prev) =>
      prev.map((p) => (p.id === id ? { ...p, paidCount: nextNum } : p))
    );
    handleAddTransaction({
      title: `${plan.title} (Cuota ${nextNum}/${plan.installments})`,
      amount: plan.monthlyAmount,
      category: plan.category,
      expenseKind: 'fixed',
      source: 'Recurrente',
      date: getTodayIso(),
    });
    showBanner('Cuota registrada', '💳', `Pagaste cuota ${nextNum}/${plan.installments} de ${plan.title}`);
  }

  function handleRegisterSimulated(
    title: string,
    baseAmount: number,
    interestPct: number,
    category: ExpenseCategory,
    installments: number
  ) {
    const totalWithInterest =
      installments > 1 ? roundMoney(baseAmount * (1 + Math.max(0, interestPct) / 100)) : baseAmount;
    const monthlyImpact =
      installments > 1 ? roundMoney(totalWithInterest / installments) : baseAmount;

    handleAddTransaction({
      title: installments > 1 ? `${title} (Cuota 1/${installments})` : title,
      amount: monthlyImpact,
      category,
      expenseKind: installments > 1 ? 'fixed' : 'variable',
      source: 'Manual',
      date: getTodayIso(),
    });

    if (installments > 1) {
      handleAddPlan({
        title,
        category,
        baseAmount,
        interestPct: Math.max(0, interestPct),
        totalWithInterest,
        installments,
        monthlyAmount: monthlyImpact,
        paidCount: 1,
        startDate: getTodayIso(),
      });
    }

    showBanner('Gasto registrado', '✓', `Se anotó ${title} en tus gastos`);
  }

  function handleSimulateAuto(
    appLabel: string,
    short: string,
    rawNotif: string,
    source: TransactionSource
  ) {
    const parsed = parseNotificationText(rawNotif, source);
    if (!parsed) return;
    handleAddTransaction({
      title: parsed.title,
      amount: parsed.amount,
      expenseKind: 'variable',
      category: parsed.category,
      source: parsed.source,
      date: getTodayIso(),
    });
    showBanner(appLabel, short, rawNotif);
  }

  function handleAddParsedReceipt(title: string, amount: number, date?: string) {
    if (!amount || amount <= 0) return;
    handleAddTransaction({
      title: title || 'Comprobante',
      amount,
      expenseKind: 'variable',
      category: guessCategory(title),
      source: 'Comprobante',
      date: date || getTodayIso(),
    });
    showBanner('Comprobante detectado', '📄', `Guardado: ${title} (-${formatMoney(amount)})`);
  }

  function handleRegisterMeetingShare(title: string, amount: number) {
    if (!amount || amount <= 0) return;
    handleAddTransaction({
      title: `${title} (Mi parte)`,
      amount,
      category: 'Ocio',
      expenseKind: 'variable',
      source: 'Manual',
      date: getTodayIso(),
    });
  }

  function handleResetDemo() {
    setTransactions(INITIAL_TRANSACTIONS);
    setBudgets(INITIAL_BUDGETS);
    setAutoApps(INITIAL_AUTO_APPS);
    setRecurring(INITIAL_RECURRING);
    setInstallmentPlans(INITIAL_INSTALLMENT_PLANS);
    setAlertThreshold(80);
    setResetDay(1);
    showBanner('Clarity', '↺', 'App reiniciada en $0');
  }

  return (
    <div
      className="min-h-screen flex justify-center sm:py-4"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <div
        className="w-full max-w-[430px] min-h-screen sm:min-h-[820px] sm:rounded-[38px] sm:border relative flex flex-col overflow-x-hidden"
        style={{
          backgroundColor: 'var(--bg)',
          borderColor: 'var(--border)',
          boxShadow: isDark
            ? '0 24px 60px rgba(0,0,0,0.55)'
            : '0 20px 50px rgba(24,23,22,0.08)',
        }}
      >
        {/* Snackbar flotante inferior con botón de Deshacer o Ver resumen */}
        <AnimatePresence>
          {pushBanner && (
            <motion.div
              key="push-banner"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="fixed bottom-20 inset-x-0 mx-auto w-[calc(100%-28px)] max-w-[398px] z-40"
            >
              <div className="rounded-2xl shadow-2xl p-3 flex items-center gap-3 app-card">
                <div
                  onClick={() => setPushBanner(null)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    border: '1px solid var(--accent-border)',
                  }}
                >
                  {pushBanner.short}
                </div>
                <div onClick={() => setPushBanner(null)} className="min-w-0 flex-1 cursor-pointer">
                  <div className="text-xs font-bold truncate">{pushBanner.app}</div>
                  <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--muted)' }}>
                    {pushBanner.text}
                  </p>
                </div>
                {pushBanner.actionLabel && pushBanner.onAction ? (
                  <button
                    onClick={pushBanner.onAction}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold shrink-0"
                    style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
                  >
                    {pushBanner.actionLabel === 'Deshacer' && <Undo2 size={12} />}
                    <span>{pushBanner.actionLabel}</span>
                  </button>
                ) : (
                  <span
                    onClick={() => setPushBanner(null)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer"
                    style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                  >
                    <Check size={11} />
                    Listo
                  </span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pantalla activa */}
        <main className="flex-1 px-4 safe-top pb-28">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.17, ease: EASE_OUT }}
            >
              {tab === 'home' && (
                <HomeView
                  transactions={transactions}
                  budgets={budgets}
                  autoApps={autoApps}
                  recurring={recurring}
                  alertEnabled={alertEnabled}
                  alertThreshold={alertThreshold}
                  resetDay={resetDay}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onOpenWeeklySummary={() => setWeeklySummaryOpen(true)}
                  onUndoLastExpense={handleUndoLastExpense}
                  onNavigate={handleNavigate}
                  onPayBill={handlePayBill}
                />
              )}

              {tab === 'movements' && (
                <MovementsView
                  transactions={transactions}
                  onBack={() => setTab('home')}
                  onDelete={handleDeleteTransaction}
                  onUpdateTransaction={handleUpdateTransaction}
                />
              )}

              {tab === 'analysis' && (
                <div className="space-y-4">
                  {/* Selector limpio Resumen | Límites */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl text-xs font-semibold app-card">
                    <button
                      onClick={() => setAnalysisSub('stats')}
                      className="relative py-2 rounded-xl transition-colors"
                      style={{
                        color: analysisSub === 'stats' ? 'var(--accent)' : 'var(--muted)',
                      }}
                    >
                      {analysisSub === 'stats' && (
                        <motion.span
                          layoutId="analysisSubPill"
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                          className="absolute inset-0 rounded-xl"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            border: '1px solid var(--accent-border)',
                          }}
                        />
                      )}
                      <span className="relative z-10">Resumen y gráficos</span>
                    </button>
                    <button
                      onClick={() => setAnalysisSub('budgets')}
                      className="relative py-2 rounded-xl transition-colors"
                      style={{
                        color: analysisSub === 'budgets' ? 'var(--accent)' : 'var(--muted)',
                      }}
                    >
                      {analysisSub === 'budgets' && (
                        <motion.span
                          layoutId="analysisSubPill"
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                          className="absolute inset-0 rounded-xl"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            border: '1px solid var(--accent-border)',
                          }}
                        />
                      )}
                      <span className="relative z-10">Límites y topes</span>
                    </button>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={analysisSub}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: EASE_OUT }}
                    >
                      {analysisSub === 'stats' ? (
                        <StatsView
                          transactions={transactions}
                          onOpenSettings={() => setSettingsOpen(true)}
                          onGoBudgets={() => setAnalysisSub('budgets')}
                        />
                      ) : (
                        <BudgetsView
                          transactions={transactions}
                          budgets={budgets}
                          recurring={recurring}
                          alertEnabled={alertEnabled}
                          alertThreshold={alertThreshold}
                          resetDay={resetDay}
                          onOpenSettings={() => setSettingsOpen(true)}
                          onUpdateBudget={handleUpdateBudget}
                          onToggleAlert={() => setAlertEnabled((v) => !v)}
                          onChangeAlertThreshold={setAlertThreshold}
                          onChangeResetDay={setResetDay}
                          onPayBill={handlePayBill}
                          onCreateBill={handleCreateBill}
                          onDeleteBill={handleDeleteBill}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}

              {tab === 'decide' && (
                <DecideView
                  transactions={transactions}
                  budgets={budgets}
                  installmentPlans={installmentPlans}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onRegisterSimulated={handleRegisterSimulated}
                  onRegisterMeetingShare={handleRegisterMeetingShare}
                  onDeletePlan={handleDeletePlan}
                  onAdvancePlan={handleAdvancePlan}
                />
              )}

              {tab === 'auto' && (
                <AutoCaptureView
                  autoApps={autoApps}
                  transactions={transactions}
                  onBack={() => setTab('home')}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onToggleApp={handleToggleApp}
                  onSimulateAuto={handleSimulateAuto}
                  onAddParsedReceipt={handleAddParsedReceipt}
                  onResetDemo={handleResetDemo}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Barra de navegación inferior: súper limpia (3 pilares + botón "+") */}
        <nav
          className="fixed sm:sticky bottom-0 left-1/2 sm:left-0 -translate-x-1/2 sm:translate-x-0 w-full max-w-[430px] border-t px-5 pt-2.5 safe-bottom flex items-center justify-between z-30"
          style={{ backgroundColor: 'var(--nav-bg)', borderColor: 'var(--border)' }}
        >
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setTab('home')}
            className="relative flex flex-col items-center gap-1 text-xs font-medium py-1.5 px-3.5 rounded-xl"
            style={{
              color:
                tab === 'home' || tab === 'movements' || tab === 'auto'
                  ? 'var(--accent)'
                  : 'var(--muted)',
            }}
          >
            {(tab === 'home' || tab === 'movements' || tab === 'auto') && (
              <motion.span
                layoutId="bottomNavIndicator"
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="absolute inset-0 rounded-xl"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              />
            )}
            <Home size={20} className="relative z-10" />
            <span className="relative z-10">Inicio</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setTab('analysis')}
            className="relative flex flex-col items-center gap-1 text-xs font-medium py-1.5 px-3.5 rounded-xl"
            style={{ color: tab === 'analysis' ? 'var(--accent)' : 'var(--muted)' }}
          >
            {tab === 'analysis' && (
              <motion.span
                layoutId="bottomNavIndicator"
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="absolute inset-0 rounded-xl"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              />
            )}
            <BarChart3 size={20} className="relative z-10" />
            <span className="relative z-10">Análisis</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setTab('decide')}
            className="relative flex flex-col items-center gap-1 text-xs font-medium py-1.5 px-3.5 rounded-xl"
            style={{ color: tab === 'decide' ? 'var(--accent)' : 'var(--muted)' }}
          >
            {tab === 'decide' && (
              <motion.span
                layoutId="bottomNavIndicator"
                transition={{ duration: 0.18, ease: EASE_OUT }}
                className="absolute inset-0 rounded-xl"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              />
            )}
            <Compass size={20} className="relative z-10" />
            <span className="relative z-10">Cuotas</span>
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setAddOpen(true)}
            className="w-11 h-11 rounded-2xl shadow-md flex items-center justify-center transition hover:scale-105"
            style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
            aria-label="Agregar gasto"
          >
            <Plus size={22} strokeWidth={2.5} />
          </motion.button>
        </nav>

        {/* Modal Agregar Gasto */}
        <AnimatePresence>
          {addOpen && (
            <AddTransactionModal
              key="add-modal"
              existingTransactions={transactions}
              onClose={() => setAddOpen(false)}
              onSave={(tx) => handleAddTransaction(tx)}
              onSavePlan={handleAddPlan}
            />
          )}
        </AnimatePresence>

        {/* Modal Ajustes y Temas (6 paletas + notificación semanal) */}
        <AnimatePresence>
          {settingsOpen && (
            <SettingsModal
              key="settings-modal"
              themeId={themeId}
              weeklyNotifEnabled={weeklyNotifEnabled}
              weeklyNotifDay={weeklyNotifDay}
              onSelectTheme={setThemeId}
              onToggleWeeklyNotif={() => setWeeklyNotifEnabled((v) => !v)}
              onChangeWeeklyNotifDay={setWeeklyNotifDay}
              onTestWeeklyNotif={triggerWeeklyNotification}
              onOpenAutoCapture={() => setTab('auto')}
              onClose={() => setSettingsOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Modal Resumen Semanal */}
        <AnimatePresence>
          {weeklySummaryOpen && (
            <WeeklySummaryModal
              key="weekly-modal"
              transactions={transactions}
              onClose={() => setWeeklySummaryOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Modal Comprobante Compartido desde Mercado Pago / Android */}
        <AnimatePresence>
          {sharedReceipt && (
            <motion.div
              key="shared-receipt-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            >
              <motion.form
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 16 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = parseMoneyInput(sharedReceipt.amount);
                  if (!amt || amt <= 0) return;
                  handleAddTransaction({
                    title: sharedReceipt.title.trim() || 'Comprobante',
                    amount: amt,
                    expenseKind: 'variable',
                    category: sharedReceipt.category,
                    wallet: sharedReceipt.wallet,
                    source: 'Comprobante',
                    date: getTodayIso(),
                  });
                  setSharedReceipt(null);
                }}
                className="w-full max-w-md max-h-[90vh] overflow-y-auto no-scrollbar rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 app-card"
              >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold">Comprobante recibido</h3>
                  {sharedReceipt.fileName && (
                    <p className="text-xs truncate max-w-[240px]" style={{ color: 'var(--muted)' }}>
                      {sharedReceipt.fileName}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSharedReceipt(null)}
                  className="w-8 h-8 rounded-full flex items-center justify-center app-subcard"
                >
                  <X size={16} />
                </button>
              </div>

              {sharedReceipt.previewDataUrl && (
                <img
                  src={sharedReceipt.previewDataUrl}
                  alt="Comprobante compartido"
                  className="w-full max-h-44 object-contain rounded-2xl app-subcard"
                />
              )}

              {sharedReceipt.amount && parseMoneyInput(sharedReceipt.amount) > 0 && (
                <div
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                  style={{ backgroundColor: 'var(--success-soft)', color: 'var(--success)' }}
                >
                  <Check size={14} />
                  Monto detectado automáticamente ({formatMoney(parseMoneyInput(sharedReceipt.amount))})
                </div>
              )}

              <div className="space-y-2">
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  autoFocus
                  value={sharedReceipt.amount}
                  onChange={(e) =>
                    setSharedReceipt({ ...sharedReceipt, amount: e.target.value })
                  }
                  placeholder="$ Monto (ej. 14500 o 6,70)"
                  className="w-full px-4 py-3 rounded-2xl border text-xl font-bold outline-none tabular-nums"
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
                <input
                  type="text"
                  value={sharedReceipt.title}
                  onChange={(e) =>
                    setSharedReceipt({ ...sharedReceipt, title: e.target.value })
                  }
                  placeholder="Comercio / descripción"
                  className="w-full px-3 py-2.5 rounded-xl border text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--surface-alt)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {WALLET_KEYS.map((wKey) => {
                  const w = WALLET_META[wKey];
                  const active = sharedReceipt.wallet === wKey;
                  return (
                    <button
                      type="button"
                      key={wKey}
                      onClick={() => setSharedReceipt({ ...sharedReceipt, wallet: wKey })}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5"
                      style={
                        active
                          ? { backgroundColor: w.softBg, color: w.color, borderColor: w.color }
                          : { backgroundColor: 'var(--surface-alt)', borderColor: 'var(--border)' }
                      }
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: w.color }} />
                      {w.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setSharedReceipt({ ...sharedReceipt, category: c })}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-medium border"
                    style={
                      sharedReceipt.category === c
                        ? {
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                            borderColor: 'var(--accent-border)',
                          }
                        : {
                            backgroundColor: 'var(--surface-alt)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    {CATEGORY_META[c].emoji} {c}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl text-sm font-bold"
                style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-fg)' }}
              >
                Guardar gasto
              </button>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
