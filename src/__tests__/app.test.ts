import { describe, expect, it } from 'vitest';
import {
  detectWalletFromText,
  extractBestAmount,
  extractReceiptDate,
  findDuplicateTransaction,
  getDuplicateTransactionIds,
  guessCategory,
  parseFlexibleAmount,
  parseNotificationText,
  parseReceiptText,
  parseVoiceExpense,
} from '../utils/parser';
import { calculateMeetingSplit } from '../utils/splitCalculator';
import {
  formatCompact,
  formatDateFull,
  formatDateShort,
  formatMoney,
  parseMoneyInput,
} from '../utils/format';
import {
  EXPENSE_CATEGORIES,
  INITIAL_AUTO_APPS,
  INITIAL_BUDGETS,
  INITIAL_INSTALLMENT_PLANS,
  INITIAL_RECURRING,
  INITIAL_TRANSACTIONS,
  THEME_OPTIONS,
  resolveTransactionWallet,
} from '../data/initialData';

describe('Estado inicial limpio en $0 y billeteras Android', () => {
  it('arranca sin gastos, fijos ni cuotas precargadas y con las 4 billeteras pedidas', () => {
    expect(INITIAL_TRANSACTIONS).toHaveLength(0);
    expect(INITIAL_RECURRING).toHaveLength(0);
    expect(INITIAL_INSTALLMENT_PLANS).toHaveLength(0);
    for (const cat of EXPENSE_CATEGORIES) {
      expect(INITIAL_BUDGETS[cat]).toBe(0);
    }
    expect(INITIAL_AUTO_APPS.map((a) => a.name)).toEqual([
      'Mercado Pago',
      'Cuenta DNI',
      'BNA+',
      'MODO',
    ]);
  });
});

describe('parseFlexibleAmount — formatos numéricos argentinos e internacionales', () => {
  it('parsea miles con punto y decimales con coma (incluyendo centavos como 6,7 y superíndice "$ 6 70")', () => {
    expect(parseFlexibleAmount('18.500')).toBe(18500);
    expect(parseFlexibleAmount('18.500,00')).toBe(18500);
    expect(parseFlexibleAmount('14.250,60')).toBe(14250.6);
    expect(parseFlexibleAmount('6,7')).toBe(6.7);
    expect(parseFlexibleAmount('6,70')).toBe(6.7);
    expect(parseFlexibleAmount('6.7')).toBe(6.7);
    expect(parseFlexibleAmount('6 70')).toBe(6.7);
    expect(parseFlexibleAmount('1.250 50')).toBe(1250.5);
    expect(parseFlexibleAmount('1.250.000')).toBe(1250000);
    expect(parseFlexibleAmount('1.250.000,00')).toBe(1250000);
  });

  it('parsea formato internacional con coma de miles y punto decimal', () => {
    expect(parseFlexibleAmount('18,500.00')).toBe(18500);
    expect(parseFlexibleAmount('24,900')).toBe(24900);
  });

  it('parsea montos planos y rechaza valores inválidos o CBU gigantes', () => {
    expect(parseFlexibleAmount('8500')).toBe(8500);
    expect(parseFlexibleAmount('0')).toBe(0);
    expect(parseFlexibleAmount('')).toBe(0);
    expect(parseFlexibleAmount('0000003100049281726354')).toBe(0);
  });
});

describe('parseReceiptText — comprobantes reales (Mercado Pago, Bancos, Tickets)', () => {
  it('extrae monto, comercio, categoría y fecha de un PDF/imagen de Mercado Pago sin confundirse con el año 2026 ni CVU/CUIT', () => {
    const mpReceipt = `
      Mercado Pago
      Comprobante de transferencia
      Sábado 6 de diciembre de 2026 a las 01:25 hs
      $ 18.500
      Costo de transferencia: $ 0
      De
      Valentín
      CVU: 0000003100049281726354
      Para
      Panadería La Espiga
      CUIT/CUIL: 30-71234567-9
      Número de operación de Mercado Pago
      89402918273
    `;
    const parsed = parseReceiptText(mpReceipt);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(18500);
    expect(parsed!.title).toBe('Panadería La Espiga');
    expect(parsed!.category).toBe('Comida');
    expect(parsed!.date).toBe('2026-12-06');
  });

  it('extrae centavos exactos (6,7 / $ 6 70 / $ 6,70) en comprobantes sin multiplicarlos por 100', () => {
    const mpSuperscript = `
      Mercado Pago
      Comprobante de pago
      06/12/2026
      $ 6 70
      Para
      Kiosco El Paso
    `;
    const p1 = parseReceiptText(mpSuperscript);
    expect(p1).not.toBeNull();
    expect(p1!.amount).toBe(6.7);
    expect(p1!.title).toBe('Kiosco El Paso');

    const mpComma = parseReceiptText('Total pagado: $ 6,7');
    expect(mpComma!.amount).toBe(6.7);

    expect(parseMoneyInput('6,7')).toBe(6.7);
    expect(parseMoneyInput('6.7')).toBe(6.7);
    expect(formatMoney(6.7)).toBe('$6,7');
    expect(formatMoney(6.75)).toBe('$6,75');
    expect(formatCompact(6.7)).toBe('$6,7');
  });

  it('extrae 500,67 (y no 50067) y 1.500,67 de un comprobante real de Mercado Pago con fecha 5/diciembre/2026', () => {
    const realMpScreenshot = `
      mercado pago
      Comprobante de transferencia
      5/diciembre/2026 a las 17:13.
      $ 50067
      Motivo: Varios
      Origen y destino
      Valentino Ariel Munxxoz
      Mercado Pago
      CVU: 0000003100087839959042
      CUIT/CUIL: 20-47221862-0
      Cristian Daniel Dib
      Mercado Pago
      CVU: 0000003100004897923291
      CUIT/CUIL: 23-25576787-9
      N.° de operación de Mercado Pago
      192455316221
      Mago, tu asistente
      Transferí $ 3.00 para Alejandra
    `;
    const parsed = parseReceiptText(realMpScreenshot);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(500.67);
    expect(parsed!.date).toBe('2026-12-05');

    const mpThousands = parseReceiptText('mercado pago\nComprobante de pago\n$ 1.50067');
    expect(mpThousands!.amount).toBe(1500.67);
  });

  it('extrae el TOTAL correcto en un ticket de supermercado con varios ítems, fecha y CUIT', () => {
    const ticket = `
      CARREFOUR EXPRESS
      CUIT 30-68731043-4
      FECHA: 05/11/2026 19:42
      LECHE DESCREMADA     2.100,00
      CAFE MOLIDO          9.400,00
      PAN LACTAL           3.400,00
      SUBTOTAL            14.900,00
      TOTAL              $14.900,00
    `;
    const parsed = parseReceiptText(ticket);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(14900);
    expect(parsed!.category).toBe('Comida');
    expect(parsed!.date).toBe('2026-11-05');
  });

  it('detecta el monto cuando el OCR omitió el símbolo $ pero leyó Importe Total', () => {
    const ocrNoDollar = `
      YPF ESTACION DE SERVICIO
      14/10/2026 08:15
      NAFTA SUPER
      Importe Total: 32.500,00
    `;
    const parsed = parseReceiptText(ocrNoDollar);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(32500);
    expect(parsed!.category).toBe('Transporte');
    expect(parsed!.date).toBe('2026-10-14');
  });

  it('detecta comprobantes de servicios e ignora números de cliente y códigos largos', () => {
    const billReceipt = `
      Comprobante de pago
      20/09/2026
      Destinatario: Fibertel Personal
      Nro Referencia: 993847561029
      Importe pagado: ARS 29.800,00
    `;
    const parsed = parseReceiptText(billReceipt);
    expect(parsed).not.toBeNull();
    expect(parsed!.amount).toBe(29800);
    expect(parsed!.title).toBe('Fibertel Personal');
    expect(parsed!.category).toBe('Servicios');
    expect(parsed!.date).toBe('2026-09-20');
  });
});

describe('parseNotificationText — notificaciones push de billeteras', () => {
  it('detecta gasto de Mercado Pago', () => {
    const res = parseNotificationText('Pagaste $8.900 en Carrefour Express', 'Auto · MP');
    expect(res).not.toBeNull();
    expect(res!.amount).toBe(8900);
    expect(res!.title).toBe('Carrefour Express');
    expect(res!.category).toBe('Comida');
  });

  it('ignora transferencias recibidas (solo registra gastos)', () => {
    const res = parseNotificationText('Recibiste una transferencia de $45.000 de Lucas', 'Auto · MODO');
    expect(res).toBeNull();
  });

  it('detecta gasto en SUBE / Transporte desde Cuenta DNI y BNA+', () => {
    const res = parseNotificationText('Compra aprobada por $4.500 en SUBE', 'Auto · Cuenta DNI');
    expect(res).not.toBeNull();
    expect(res!.amount).toBe(4500);
    expect(res!.category).toBe('Transporte');

    const bna = parseNotificationText('Pagaste $12.300 en YPF', 'Auto · BNA+');
    expect(bna).not.toBeNull();
    expect(bna!.amount).toBe(12300);
    expect(bna!.category).toBe('Transporte');
  });

  it('detecta gasto en Farmacity / Salud y no confunde "Pagaste" con "gas"', () => {
    const res = parseNotificationText('Pagaste $16.800 en Farmacity', 'Auto · MP');
    expect(res).not.toBeNull();
    expect(res!.amount).toBe(16800);
    expect(res!.category).toBe('Salud');

    const nike = parseNotificationText('Pagaste $89.000 en Nike Alto Palermo', 'Auto · MP');
    expect(nike!.category).toBe('Compras');

    const cine = parseNotificationText('Pagaste $18.500 en Cine Hoyts', 'Auto · MODO');
    expect(cine!.category).toBe('Ocio');

    const unknown = parseNotificationText('Pagaste $12.000 en Estudio Jurídico', 'Auto · MP');
    expect(unknown!.category).toBe('Otros');
  });

  it('no confunde un texto sin montos válidos', () => {
    expect(parseNotificationText('Tu código de seguridad es de uso único')).toBeNull();
    expect(extractBestAmount('Año 2026 a las 18:30')).toBe(0);
  });
});

describe('Utilidades de formato, fechas y cálculos', () => {
  it('formatea dinero y compactos correctamente incluso en $0', () => {
    expect(formatMoney(0)).toBe('$0');
    expect(formatCompact(0)).toBe('$0');
    expect(formatCompact(15000)).toBe('$15k');
    expect(formatCompact(1500000)).toBe('$1.5M');
  });

  it('formatea fechas cortas y completas', () => {
    expect(formatDateShort('2026-12-06')).toBe('06 Dic');
    expect(formatDateFull('2026-12-06')).toBe('06 Dic 2026');
    expect(extractReceiptDate('15/03/26')).toBe('2026-03-15');
  });

  it('categoriza palabras clave principales', () => {
    expect(guessCategory('PedidosYa Hamburguesas')).toBe('Comida');
    expect(guessCategory('Cine Hoyts')).toBe('Ocio');
    expect(guessCategory('Zapatillas Nike')).toBe('Compras');
    expect(guessCategory('Farmacity')).toBe('Salud');
  });
});

describe('Nuevas funciones: Voz, Reuniones, Duplicados y 6 Temas', () => {
  it('parsea gastos dictados por voz con monto, descripción, categoría y billetera', () => {
    const v1 = parseVoiceExpense('Gasté 5000 en café con Mercado Pago');
    expect(v1).not.toBeNull();
    expect(v1!.amount).toBe(5000);
    expect(v1!.title.toLowerCase()).toContain('café');
    expect(v1!.category).toBe('Comida');
    expect(v1!.wallet).toBe('Mercado Pago');

    const v2 = parseVoiceExpense('Pagué 15 mil en nafta con Cuenta DNI');
    expect(v2).not.toBeNull();
    expect(v2!.amount).toBe(15000);
    expect(v2!.category).toBe('Transporte');
    expect(v2!.wallet).toBe('Cuenta DNI');

    const v3 = parseVoiceExpense('Gasté 6,50 en kiosco');
    expect(v3).not.toBeNull();
    expect(v3!.amount).toBe(6.5);
  });

  it('divide gastos de reunión correctamente (50 + 30 + tres en 0 = 80 / 5 = 16 c/u)', () => {
    const res = calculateMeetingSplit([
      { id: '1', name: 'Juan', paid: 50 },
      { id: '2', name: 'Pedro', paid: 30 },
      { id: '3', name: 'Ana', paid: 0 },
      { id: '4', name: 'Luis', paid: 0 },
      { id: '5', name: 'Sofi', paid: 0 },
    ]);
    expect(res.total).toBe(80);
    expect(res.count).toBe(5);
    expect(res.perPerson).toBe(16);
    const totalToJuan = res.transfers
      .filter((t) => t.to === 'Juan')
      .reduce((s, t) => s + t.amount, 0);
    const totalToPedro = res.transfers
      .filter((t) => t.to === 'Pedro')
      .reduce((s, t) => s + t.amount, 0);
    expect(totalToJuan).toBe(34);
    expect(totalToPedro).toBe(14);
  });

  it('detecta gastos duplicados (mismo monto y fecha)', () => {
    const txs = [
      {
        id: 'tx-1',
        title: 'Café',
        category: 'Comida' as const,
        amount: 4500,
        source: 'Manual' as const,
        date: '2026-12-06',
      },
      {
        id: 'tx-2',
        title: 'Café',
        category: 'Comida' as const,
        amount: 4500,
        source: 'Manual' as const,
        date: '2026-12-06',
      },
    ];
    expect(findDuplicateTransaction([txs[0]], { amount: 4500, date: '2026-12-06', title: 'Café' })).not.toBeNull();
    expect(findDuplicateTransaction([txs[0]], { amount: 9000, date: '2026-12-06', title: 'Súper' })).toBeNull();
    expect(getDuplicateTransactionIds(txs).size).toBe(2);
  });

  it('ofrece exactamente 3 temas oscuros y 3 temas claros', () => {
    expect(THEME_OPTIONS.filter((t) => t.mode === 'dark')).toHaveLength(3);
    expect(THEME_OPTIONS.filter((t) => t.mode === 'light')).toHaveLength(3);
  });

  it('detecta billeteras en comprobantes compartidos y resuelve billetera por fuente', () => {
    expect(detectWalletFromText('Comprobante de Cuenta DNI Banco Provincia')).toBe('Cuenta DNI');
    expect(detectWalletFromText('Transferencia BNA+ Banco Nación')).toBe('BNA+');
    expect(detectWalletFromText('Pagaste con MODO en Coto')).toBe('MODO');
    expect(detectWalletFromText('Mercado Pago Comprobante')).toBe('Mercado Pago');
    expect(resolveTransactionWallet({ source: 'Auto · Cuenta DNI' })).toBe('Cuenta DNI');
    expect(resolveTransactionWallet({ source: 'Auto · BNA+' })).toBe('BNA+');
    expect(resolveTransactionWallet({ source: 'Auto · MODO' })).toBe('MODO');
    expect(resolveTransactionWallet({ source: 'Manual', wallet: 'Tarjeta' })).toBe('Tarjeta');
  });

  it('maneja casos borde en divisor de reuniones (todos iguales o vacío)', () => {
    const equal = calculateMeetingSplit([
      { id: '1', name: 'A', paid: 100 },
      { id: '2', name: 'B', paid: 100 },
    ]);
    expect(equal.total).toBe(200);
    expect(equal.perPerson).toBe(100);
    expect(equal.transfers).toHaveLength(0);

    const empty = calculateMeetingSplit([]);
    expect(empty.total).toBe(0);
    expect(empty.transfers).toHaveLength(0);
  });
});
