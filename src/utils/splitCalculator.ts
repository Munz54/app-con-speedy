import { roundMoney } from './format';

export interface SplitParticipant {
  id: string;
  name: string;
  paid: number;
}

export interface SplitTransfer {
  from: string;
  to: string;
  amount: number;
}

export interface SplitResult {
  total: number;
  perPerson: number;
  count: number;
  balances: Array<{ id: string; name: string; paid: number; balance: number }>;
  transfers: SplitTransfer[];
}

/**
 * Calcula quién le tiene que pagar a quién y cuánto en una reunión,
 * minimizando la cantidad de transferencias.
 * Ej: Juan pagó $50, Pedro $30 y 3 personas $0 -> total $80, $16 c/u.
 * Devuelve las transferencias exactas para saldar todo.
 */
export function calculateMeetingSplit(participants: SplitParticipant[]): SplitResult {
  const valid = participants.filter((p) => p.name.trim().length > 0 || p.paid > 0);
  const count = valid.length;
  if (count === 0) {
    return { total: 0, perPerson: 0, count: 0, balances: [], transfers: [] };
  }

  const total = roundMoney(valid.reduce((sum, p) => sum + Math.max(0, p.paid), 0));
  const perPerson = roundMoney(total / count);

  const balances = valid.map((p, idx) => {
    const cleanName = p.name.trim() || `Persona ${idx + 1}`;
    const paid = roundMoney(Math.max(0, p.paid));
    return {
      id: p.id,
      name: cleanName,
      paid,
      balance: roundMoney(paid - perPerson),
    };
  });

  // Deudores (balance < 0) y acreedores (balance > 0)
  const debtors = balances
    .filter((b) => b.balance < -0.01)
    .map((b) => ({ name: b.name, remaining: roundMoney(-b.balance) }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = balances
    .filter((b) => b.balance > 0.01)
    .map((b) => ({ name: b.name, remaining: b.balance }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers: SplitTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const amt = roundMoney(Math.min(debtor.remaining, creditor.remaining));

    if (amt >= 0.01) {
      transfers.push({
        from: debtor.name,
        to: creditor.name,
        amount: amt,
      });
    }

    debtor.remaining = roundMoney(debtor.remaining - amt);
    creditor.remaining = roundMoney(creditor.remaining - amt);

    if (debtor.remaining < 0.01) i++;
    if (creditor.remaining < 0.01) j++;
  }

  return {
    total,
    perPerson,
    count,
    balances,
    transfers,
  };
}
