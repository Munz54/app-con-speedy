import type { CategoryKey, TransactionSource, TransactionType } from '../types';

export interface ParsedMovement {
  title: string;
  amount: number;
  type: TransactionType;
  category: CategoryKey;
  source: TransactionSource;
}

const KEYWORD_CATEGORIES: Array<{ category: CategoryKey; words: string[] }> = [
  {
    category: 'Comida',
    words: [
      'super', 'carrefour', 'dia', 'coto', 'jumbo', 'pedidosya', 'rappi',
      'cafe', 'café', 'starbucks', 'mcdonalds', 'burger', 'pizza', 'panaderia',
      'verduleria', 'carniceria', 'almacen', 'kiosco', 'resto', 'heladeria', 'comida',
    ],
  },
  {
    category: 'Transporte',
    words: ['sube', 'ypf', 'shell', 'axion', 'nafta', 'uber', 'cabify', 'didi', 'peaje', 'estacionamiento', 'colectivo', 'subte'],
  },
  {
    category: 'Servicios',
    words: ['alquiler', 'expensas', 'edesur', 'edenor', 'metrogas', 'aysa', 'fibertel', 'personal', 'movistar', 'claro', 'internet', 'luz', 'gas'],
  },
  {
    category: 'Ocio',
    words: ['cine', 'hoyts', 'cinemark', 'netflix', 'spotify', 'steam', 'playstation', 'bar', 'boliche', 'teatro', 'recital', 'gimnasio'],
  },
  {
    category: 'Compras',
    words: ['mercado libre', 'mercadolibre', 'zara', 'nike', 'adidas', 'ropa', 'zapatillas', 'ferreteria', 'electro', 'libreria', 'shopping'],
  },
  {
    category: 'Salud',
    words: ['farmacia', 'farmacity', 'medico', 'médico', 'obra social', 'osde', 'swiss', 'odontologo', 'clinica', 'laboratorio'],
  },
];

export function guessCategory(text: string, type: TransactionType): CategoryKey {
  if (type === 'income') return 'Ingreso';
  const lower = text.toLowerCase();
  for (const item of KEYWORD_CATEGORIES) {
    if (item.words.some((w) => lower.includes(w))) {
      return item.category;
    }
  }
  return 'Otros';
}

export function parseNotificationText(
  rawText: string,
  source: TransactionSource = 'Auto · MP'
): ParsedMovement | null {
  const clean = rawText.trim();
  if (!clean) return null;

  // Detecta montos en formato argentino/latam: $14.200, $ 6.850,50, ARS 12000, 8500
  const amountMatch = clean.match(/(?:\$|ARS\s*)\s*([\d.]+(?:,\d{1,2})?)|\b(\d{3,}(?:\.\d{3})*(?:,\d{1,2})?)\b/i);
  if (!amountMatch) return null;

  const rawNum = (amountMatch[1] || amountMatch[2] || '').replace(/\./g, '').replace(',', '.');
  const amount = Math.round(parseFloat(rawNum));
  if (!amount || Number.isNaN(amount)) return null;

  const lower = clean.toLowerCase();
  const isIncome =
    lower.includes('recibiste') ||
    lower.includes('te transfirieron') ||
    lower.includes('te envió') ||
    lower.includes('acreditó') ||
    lower.includes('deposito') ||
    lower.includes('depósito') ||
    lower.includes('cobro') ||
    lower.includes('sueldo');

  const type: TransactionType = isIncome ? 'income' : 'expense';

  // Extrae comercio/destinatario después de "en " o "a " o "de "
  let title = '';
  const merchantMatch = clean.match(/\b(?:en|a|de)\s+([A-ZÁÉÍÓÚÑa-z0-9][A-Za-zÁÉÍÓÚáéíóúÑñ0-9 .&-]{2,32})/);
  if (merchantMatch && merchantMatch[1]) {
    title = merchantMatch[1].replace(/[.,;]+$/, '').trim();
  } else {
    title = isIncome ? 'Transferencia recibida' : 'Compra detectada';
  }

  const category = guessCategory(clean + ' ' + title, type);

  return {
    title,
    amount,
    type,
    category,
    source,
  };
}
