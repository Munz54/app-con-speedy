import { describe, expect, it } from 'vitest';
import {
  extractBestAmount,
  extractReceiptDate,
  guessCategory,
  parseFlexibleAmount,
  parseNotificationText,
  parseReceiptText,
} from '../utils/parser';
import {
  formatCompact,
  formatDateFull,
  formatDateShort,
  formatMoney,
  formatWorkHours,
  parseMoneyInput,
} from '../utils/format';
import {
  EXPENSE_CATEGORIES,
  INITIAL_BUDGETS,
  INITIAL_GOALS,
  INITIAL_IMPULSES,
  INITIAL_INSTALLMENT_PLANS,
  INITIAL_RECURRING,
  INITIAL_TRANSACTIONS,
} from '../data/initialData';

describe('Estado inicial limpio en $0', () => {
  it('arranca sin gastos, ingresos, metas, cuotas ni impulsos precargados', () => {
    expect(INITIAL_TRANSACTIONS).toHaveLength(0);
    expect(INITIAL_GOALS).toHaveLength(0);
    expect(INITIAL_RECURRING).toHaveLength(0);
    expect(INITIAL_IMPULSES).toHaveLength(0);
    expect(INITIAL_INSTALLMENT_PLANS).toHaveLength(0);
    for (const cat of EXPENSE_CATEGORIES) {
      expect(INITIAL_BUDGETS[cat]).toBe(0);
    }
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
    expect(parsed!.type).toBe('expense');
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
    expect(res!.type).toBe('expense');
  });

  it('detecta transferencia recibida como ingreso', () => {
    const res = parseNotificationText('Recibiste una transferencia de $45.000 de Lucas', 'Auto · Brubank');
    expect(res).not.toBeNull();
    expect(res!.amount).toBe(45000);
    expect(res!.type).toBe('income');
    expect(res!.category).toBe('Ingreso');
  });

  it('detecta gasto en SUBE / Transporte desde Ualá', () => {
    const res = parseNotificationText('Compra aprobada por $4.500 en SUBE', 'Auto · Ualá');
    expect(res).not.toBeNull();
    expect(res!.amount).toBe(4500);
    expect(res!.category).toBe('Transporte');
  });

  it('detecta gasto en Farmacity / Salud y no confunde "Pagaste" con "gas"', () => {
    const res = parseNotificationText('Pagaste $16.800 en Farmacity', 'Auto · MP');
    expect(res).not.toBeNull();
    expect(res!.amount).toBe(16800);
    expect(res!.category).toBe('Salud');

    const nike = parseNotificationText('Pagaste $89.000 en Nike Alto Palermo', 'Auto · MP');
    expect(nike!.category).toBe('Compras');

    const cine = parseNotificationText('Pagaste $18.500 en Cine Hoyts', 'Auto · Ualá');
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

  it('calcula horas de trabajo sin dividir por cero cuando ingreso es $0', () => {
    expect(formatWorkHours(25000, 0, 40)).toBe('5 h');
    expect(formatWorkHours(50000, 866000, 40)).toBe('10 h');
  });

  it('categoriza palabras clave principales', () => {
    expect(guessCategory('PedidosYa Hamburguesas', 'expense')).toBe('Comida');
    expect(guessCategory('Cine Hoyts', 'expense')).toBe('Ocio');
    expect(guessCategory('Zapatillas Nike', 'expense')).toBe('Compras');
    expect(guessCategory('Sueldo', 'income')).toBe('Ingreso');
  });
});
