import type { CategoryKey, TransactionSource, TransactionType } from '../types';
import { getTodayIso } from './format';

export interface ParsedMovement {
  title: string;
  amount: number;
  type: TransactionType;
  category: CategoryKey;
  source: TransactionSource;
  date: string;
}

const KEYWORD_CATEGORIES: Array<{ category: CategoryKey; words: string[] }> = [
  {
    category: 'Transporte',
    words: [
      'sube', 'ypf', 'shell', 'axion', 'puma energy', 'nafta', 'combustible',
      'uber', 'cabify', 'didi', 'peaje', 'telepase', 'estacionamiento', 'colectivo', 'subte', 'tren',
    ],
  },
  {
    category: 'Salud',
    words: [
      'farmacia', 'farmacity', 'simplicity', 'medico', 'médico', 'consulta',
      'obra social', 'osde', 'swiss', 'galeno', 'omint', 'odontologo', 'odontólogo', 'clinica', 'clínica', 'laboratorio', 'optica', 'óptica',
    ],
  },
  {
    category: 'Comida',
    words: [
      'supermercado', 'súper', 'carrefour', 'dia', 'día', 'coto', 'jumbo', 'disco', 'vea', 'changomas',
      'pedidosya', 'pedidos ya', 'rappi', 'cafe', 'café', 'martinez', 'martínez', 'havanna',
      'starbucks', 'mcdonalds', 'burger', 'mostaza', 'pizza', 'empanada', 'empanadas', 'panaderia', 'panadería',
      'verduleria', 'verdulería', 'carniceria', 'carnicería', 'almacen', 'almacén',
      'kiosco', 'resto', 'restaurante', 'heladeria', 'heladería', 'comida', 'gastronomia',
    ],
  },
  {
    category: 'Ocio',
    words: [
      'cine', 'hoyts', 'cinemark', 'netflix', 'spotify', 'youtube', 'disney', 'max', 'prime video',
      'steam', 'playstation', 'xbox', 'bar', 'cerveceria', 'boliche', 'teatro', 'recital', 'entrada', 'gimnasio', 'sportclub', 'megatlon',
    ],
  },
  {
    category: 'Compras',
    words: [
      'mercado libre', 'mercadolibre', 'meli', 'zara', 'nike', 'adidas', 'puma',
      'ropa', 'zapatillas', 'indumentaria', 'ferreteria', 'ferretería', 'easy', 'sodimac',
      'electro', 'fravega', 'frávega', 'musimundo', 'libreria', 'librería', 'shopping', 'bazar',
    ],
  },
  {
    category: 'Servicios',
    words: [
      'alquiler', 'expensas', 'edesur', 'edenor', 'metrogas', 'camuzzi', 'aysa',
      'fibertel', 'flow', 'personal', 'movistar', 'claro', 'telecentro', 'internet', 'luz', 'gas', 'agua',
    ],
  },
];

const SPANISH_MONTHS: Record<string, string> = {
  enero: '01', ene: '01',
  febrero: '02', feb: '02',
  marzo: '03', mar: '03',
  abril: '04', abr: '04',
  mayo: '05', may: '05',
  junio: '06', jun: '06',
  julio: '07', jul: '07',
  agosto: '08', ago: '08',
  septiembre: '09', setiembre: '09', sep: '09', set: '09',
  octubre: '10', oct: '10',
  noviembre: '11', nov: '11',
  diciembre: '12', dic: '12',
};

function matchesWholeWord(lowerText: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^a-záéíóúüñ0-9])${escaped}(?:$|[^a-záéíóúüñ0-9])`, 'i');
  return re.test(lowerText);
}

export function guessCategory(text: string, type: TransactionType): CategoryKey {
  if (type === 'income') return 'Ingreso';
  const lower = text.toLowerCase();
  for (const item of KEYWORD_CATEGORIES) {
    if (item.words.some((w) => matchesWholeWord(lower, w))) {
      return item.category;
    }
  }
  return 'Otros';
}

export function parseFlexibleAmount(raw: string): number {
  let trimmed = raw.trim();
  if (!trimmed) return 0;

  // Centavos en superíndice leídos con espacio por OCR (ej. "$ 6 70" -> "6,70", "$ 1.250 50" -> "1.250,50")
  trimmed = trimmed.replace(/^(\d{1,3}(?:\.\d{3})*|\d+)\s+(\d{2})$/, '$1,$2');

  // Centavos pegados después de miles con punto (ej. Mercado Pago "$ 1.500⁶⁷" -> "1.50067" -> "1.500,67")
  trimmed = trimmed.replace(/^(\d{1,3}(?:\.\d{3})+)(\d{2})$/, '$1,$2');

  let s = trimmed.replace(/\s+/g, '');
  if (!s) return 0;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    if (lastComma > lastDot) {
      // Formato AR/ES: 18.500,50
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // Formato US: 18,500.50
      s = s.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const parts = s.split(',');
    const after = parts[parts.length - 1];
    if (parts.length === 2 && after.length <= 2) {
      s = s.replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const parts = s.split('.');
    const after = parts[parts.length - 1];
    if (parts.length > 2 || after.length === 3) {
      s = s.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(s);
  const val = Math.round(parsed * 100) / 100;
  // Descarta montos inválidos o números gigantes tipo CBU/CVU (> 500 millones)
  if (!Number.isFinite(val) || val <= 0 || val > 500_000_000) return 0;
  return val;
}

export function extractReceiptDate(rawText: string): string {
  // 1) Formato YYYY-MM-DD
  const isoMatch = rawText.match(/\b(20\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;

  // 2) Formato DD/MM/YYYY o DD-MM-YYYY o DD/MM/YY
  const dmyMatch = rawText.match(/\b(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](20\d{2}|\d{2})\b/);
  if (dmyMatch) {
    const d = dmyMatch[1].padStart(2, '0');
    const m = dmyMatch[2].padStart(2, '0');
    const y = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    return `${y}-${m}-${d}`;
  }

  // 3) Formato en texto: "6 de diciembre de 2026", "5/diciembre/2026" o "06 dic 2026"
  const textDate = rawText.match(
    /\b(0?[1-9]|[12]\d|3[01])(?:\s+de\s+|\s*\/\s*|\s+)(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre|ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)(?:\s+de\s+|\s+del\s+|\s*\/\s*|\s+)(20\d{2})\b/i
  );
  if (textDate) {
    const d = textDate[1].padStart(2, '0');
    const m = SPANISH_MONTHS[textDate[2].toLowerCase()];
    if (m) return `${textDate[3]}-${m}-${d}`;
  }

  return getTodayIso();
}

function cleanTextForAmounts(text: string): string {
  return (
    text
      // Quitar CUIT/CUIL (XX-XXXXXXXX-X)
      .replace(/\b\d{2}-\d{7,8}-\d\b/g, ' ')
      // Quitar fechas DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD
      .replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g, ' ')
      .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, ' ')
      // Quitar años precedidos por "de 2026" / "del 2026"
      .replace(/\b(?:de|del)\s+20\d{2}\b/gi, ' ')
      // Quitar horas HH:MM(:SS)
      .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ')
      // Quitar CBU/CVU y números de operación largos sin separador de miles (8+ dígitos seguidos)
      .replace(/\b\d{8,}\b/g, ' ')
      // Quitar porcentajes
      .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
  );
}

export function extractBestAmount(rawText: string): number {
  // Cortar banners promocionales al pie de Mercado Pago ("Mago, tu asistente... Transferí $ 3.00")
  const mainBody = rawText.split(/mago,\s*tu\s*asistente/i)[0] || rawText;
  const isMercadoPagoReceipt = /mercado\s*pago/i.test(mainBody) && /comprobante/i.test(mainBody);

  const cleaned = cleanTextForAmounts(mainBody);
  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // En comprobantes de Mercado Pago, los montos >= 1.000 SIEMPRE llevan punto de miles (ej. "$ 50.067").
  // Si OCR leyó "$ 50067" (4 o 5 dígitos seguidos SIN punto ni coma), son centavos en superíndice ("500,67").
  const normalizeMpRawToken = (token: string): string => {
    const t = token.trim();
    if (isMercadoPagoReceipt && /^\d{4,5}$/.test(t)) {
      return `${t.slice(0, -2)},${t.slice(-2)}`;
    }
    return t;
  };

  // 1) Líneas con palabras clave de TOTAL / IMPORTE / PAGASTE / TRANSFERISTE
  const totalKeywordRegex =
    /(?:importe\s+total|total\s+a\s+pagar|total|pagaste|transferiste|enviaste|monto\s+total|monto|importe)[^$\d]{0,18}(?:\$|ARS|USD|U\$S)?\s*([\d]{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2}|\s+\d{2}|\d{2})?|\d+(?:[.,]\d{1,2}|\s+\d{2})?)/i;

  const totalCandidates: number[] = [];
  for (const line of lines) {
    if (/subtotal|comisi[oó]n|costo\s+financiero|inter[eé]s/i.test(line) && !/total\s+a\s+pagar|importe\s+total/i.test(line)) {
      continue;
    }
    const m = line.match(totalKeywordRegex);
    if (m && m[1]) {
      const val = parseFlexibleAmount(normalizeMpRawToken(m[1]));
      if (val > 0) totalCandidates.push(val);
    }
  }
  if (totalCandidates.length > 0) {
    return Math.max(...totalCandidates);
  }

  // 2) Cualquier monto con símbolo explícito ($ o ARS) en todo el texto (incluye superíndice "$ 6 70" o "$ 50067" en MP)
  const currencyRegex = /(?:\$|ARS\s*)\s*([\d]{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2}|\s+\d{2}|\d{2})?|\d+(?:[.,]\d{1,2}|\s+\d{2})?)/gi;
  const currencyAmounts: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = currencyRegex.exec(cleaned)) !== null) {
    const val = parseFlexibleAmount(normalizeMpRawToken(match[1]));
    if (val > 0) currencyAmounts.push(val);
  }
  if (currencyAmounts.length > 0) {
    return Math.max(...currencyAmounts);
  }

  // 3) Montos con separador de miles o decimales con coma (ej. 14.200 o 6,70) cuando el OCR omitió el signo $
  const formattedNumRegex = /\b(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d{1,6},\d{1,2})\b/g;
  const formattedAmounts: number[] = [];
  while ((match = formattedNumRegex.exec(cleaned)) !== null) {
    const val = parseFlexibleAmount(match[1]);
    if (val > 0) formattedAmounts.push(val);
  }
  if (formattedAmounts.length > 0) {
    return Math.max(...formattedAmounts);
  }

  // 4) Número simple de 3 a 7 dígitos (ej. notificación corta "Gasté 8500 en café"), evitando años 2020-2035
  const plainRegex = /\b(\d{3,7}(?:,\d{1,2})?)\b/g;
  while ((match = plainRegex.exec(cleaned)) !== null) {
    const val = parseFlexibleAmount(match[1]);
    if (val >= 2020 && val <= 2035) continue;
    if (val > 0) return val;
  }

  return 0;
}

const IGNORED_MERCHANT_PHRASES = /^(?:pago|transferencia|envío|envio|dinero|operación|operacion|comprobante|mercado\s*pago|brubank|ualá|uala|modo|las\s+\d|el\s+acto|cuenta|caja\s+de\s+ahorro|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i;

function extractMerchantTitle(rawText: string, isIncome: boolean): string {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1) Patrón multilínea típico de comprobante Mercado Pago / Bancos:
  // Línea "Para" o "Destinatario" o "Comercio" seguida en la próxima línea por el nombre
  for (let i = 0; i < lines.length - 1; i++) {
    if (/^(?:para|destinatario|beneficiario|comercio|establecimiento|tienda)\s*:?$/i.test(lines[i])) {
      const next = lines[i + 1].replace(/^[:\-•\s]+/, '').trim();
      if (next.length >= 2 && next.length <= 42 && !/^(?:cuit|cuil|cvu|cbu|\$|\d)/i.test(next)) {
        return next;
      }
    }
    const inlineLabel = lines[i].match(
      /^(?:para|destinatario|beneficiario|comercio|establecimiento)\s*:\s*([A-Za-zÁÉÍÓÚáéíóúÑñ0-9 .&-]{2,40})/i
    );
    if (inlineLabel && inlineLabel[1]) {
      return inlineLabel[1].trim();
    }
  }

  // 2) Patrón de notificación en una línea: "Pagaste $8.900 en Carrefour Express", "Transferiste a Juan Pérez"
  const inlineRegex =
    /\b(?:pagaste\s+[^a-z]*?(?:en|a)|compra\s+[^a-z]*?en|transferiste\s+[^a-z]*?a|enviaste\s+[^a-z]*?a|recibiste\s+[^a-z]*?de|\ben|\ba|\bde)\s+([A-ZÁÉÍÓÚÑa-z0-9][A-Za-zÁÉÍÓÚáéíóúÑñ0-9 .&-]{2,34})/gi;
  let m: RegExpExecArray | null;
  while ((m = inlineRegex.exec(rawText)) !== null) {
    const candidate = m[1].replace(/[.,;]+$/, '').trim();
    if (!IGNORED_MERCHANT_PHRASES.test(candidate) && !/^\d+$/.test(candidate)) {
      return candidate;
    }
  }

  // 3) Si es un ticket fiscal, la primera línea con letras (que no sea "Comprobante" ni "Mercado Pago") suele ser el comercio
  for (const line of lines.slice(0, 4)) {
    if (
      line.length >= 3 &&
      line.length <= 34 &&
      /[A-Za-zÁÉÍÓÚáéíóúÑñ]{3,}/.test(line) &&
      !IGNORED_MERCHANT_PHRASES.test(line) &&
      !/comprobante|factura|ticket|fecha|cuit|iva|consumidor/i.test(line)
    ) {
      return line;
    }
  }

  return isIncome ? 'Transferencia recibida' : 'Comprobante de gasto';
}

export function parseNotificationText(
  rawText: string,
  source: TransactionSource = 'Auto · MP'
): ParsedMovement | null {
  const clean = rawText.trim();
  if (!clean) return null;

  const amount = extractBestAmount(clean);
  if (!amount) return null;

  const lower = clean.toLowerCase();
  const isIncome =
    lower.includes('recibiste') ||
    lower.includes('te transfirieron') ||
    lower.includes('te envió') ||
    lower.includes('te envio') ||
    lower.includes('acreditó') ||
    lower.includes('acredito') ||
    lower.includes('depósito recibido') ||
    lower.includes('cobro recibido') ||
    lower.includes('sueldo');

  const type: TransactionType = isIncome ? 'income' : 'expense';
  const title = extractMerchantTitle(clean, isIncome);
  const category = guessCategory(clean + ' ' + title, type);
  const date = extractReceiptDate(clean);

  return {
    title,
    amount,
    type,
    category,
    source,
    date,
  };
}

export function parseReceiptText(rawText: string): ParsedMovement | null {
  return parseNotificationText(rawText, 'Comprobante');
}
