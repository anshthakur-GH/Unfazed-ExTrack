export type Bank = 'IDFC' | 'KOTAK' | 'BOB' | 'IPPB' | 'OTHER';

// Capture only ever records a debit; 'credit' exists because an entry can be
// re-marked by hand, and because older rows in the database carry it.
export type TxnType = 'debit' | 'credit';

export interface ParsedTransaction {
  bank: Bank;
  type: TxnType;
  amount: number;
  accountLast4: string | null;
  balance: number | null;
  rawText: string;
  source: string;
}

interface BankRule {
  bank: Bank;
  idKeywords: RegExp;
}

const BANK_RULES: BankRule[] = [
  { bank: 'IDFC', idKeywords: /idfc/i },
  { bank: 'KOTAK', idKeywords: /kotak/i },
  { bank: 'BOB', idKeywords: /bank of baroda|\bbob\b/i },
  { bank: 'IPPB', idKeywords: /ippb|india post payments bank/i },
];

const AMOUNT = String.raw`([\d,]+(?:\.\d{1,2})?)`;
const CUR = String.raw`(?:inr|rs\.?)`;

const DEBIT_RULES: RegExp[] = [
  // verb first: "debited by Rs.450", "debited INR 2,500", "spent Rs.300"
  new RegExp(String.raw`debited\s+by\s+${CUR}\s*${AMOUNT}`, 'i'),
  new RegExp(String.raw`debited\s+${CUR}\s*${AMOUNT}`, 'i'),
  new RegExp(String.raw`sent\s+${CUR}\s*${AMOUNT}`, 'i'),
  new RegExp(String.raw`(?:spent|paid|withdrawn)\s+${CUR}\s*${AMOUNT}`, 'i'),
  new RegExp(String.raw`debit\s+${CUR}\s*${AMOUNT}\s*for`, 'i'),
  // amount first: "Rs.349.00 debited from A/c", "INR 75 has been deducted",
  // "Rs.99.50 Dr. from". Alerts phrased this way were never captured before.
  new RegExp(String.raw`${CUR}\s*${AMOUNT}\s*dr\.?\s*from`, 'i'),
  new RegExp(
    String.raw`${CUR}\s*${AMOUNT}\s*(?:has\s+been\s+|is\s+|was\s+)?(?:debited|deducted|withdrawn|spent|paid)`,
    'i'
  ),
];

// Money coming in is ignored outright. These are checked only after the explicit
// debit rules have had their turn, because a UPI debit routinely says the payee was
// credited and must not be thrown away for saying so.
const CREDIT_HINTS: RegExp[] = [
  /credited\s+with\s+(?:inr|rs\.?)/i,
  /received\s+(?:a\s+payment\s+of\s+)?rs\.?/i,
  /(?:inr|rs\.?)\s*[\d,]+(?:\.\d{1,2})?\s*(?:has\s+been\s+|is\s+|was\s+)?credited/i,
];

// Words that mean money left the account. The native listener already decided this
// notification is a bank transaction; if one of these appears and no credit wording
// does, it is spending even when the exact phrasing is one we have never seen.
const DEBIT_HINTS: RegExp[] = [
  /debited/i,
  /\bdebit\b/i,
  /\bdr\.?\b/i,
  /\bsent\b/i,
  /\bspent\b/i,
  /\bpaid\b/i,
  /withdrawn/i,
  /withdrawal/i,
  /deducted/i,
  /\btxn\b/i,
  /\btransfer(?:red)?\b/i,
];

const BALANCE_REGEX = /(?:avl\.?\s*bal(?:ance)?|available\s+balance|new\s+balance|total\s+bal(?:ance)?|avlbl\s+amt)[^0-9]{0,15}(?:is\s+)?(?:inr|rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i;

const ACCOUNT_REGEX = /[xX]{2,}\s*(\d{3,6})/;

function toNumber(raw: string): number {
  return parseFloat(raw.replace(/,/g, ''));
}

/**
 * Last resort when no rule matches: take the first currency amount that is not the
 * closing balance. The alert said money moved and the native listener already told the
 * user so; recording a best guess the user can correct beats dropping it silently.
 */
function fallbackAmount(text: string): number | null {
  const balance = BALANCE_REGEX.exec(text);
  const balStart = balance ? balance.index : -1;
  const balEnd = balance ? balance.index + balance[0].length : -1;

  const scan = /(?:inr|rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/gi;
  let m: RegExpExecArray | null;
  while ((m = scan.exec(text)) !== null) {
    if (balStart >= 0 && m.index >= balStart && m.index < balEnd) continue;
    const value = toNumber(m[1]);
    if (Number.isFinite(value) && value > 0) return value;
  }
  return null;
}

export function parseBankNotification(rawText: string, source = ''): ParsedTransaction | null {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text) return null;

  const bankMatch = BANK_RULES.find((r) => r.idKeywords.test(text) || r.idKeywords.test(source));
  if (!bankMatch) return null;

  // 1. An explicit debit phrasing wins outright, and gives the exact amount.
  let amount: number | null = null;
  for (const regex of DEBIT_RULES) {
    const m = text.match(regex);
    if (m) {
      amount = toNumber(m[1]);
      break;
    }
  }

  // 2. No debit wording matched, so now decide whether this is money coming in.
  if (amount === null && CREDIT_HINTS.some((r) => r.test(text))) return null;

  // 3. Money went out but in wording we do not have a rule for. Keep it rather than
  //    lose it: the amount is editable, an absent entry is not.
  if (amount === null && DEBIT_HINTS.some((r) => r.test(text))) {
    amount = fallbackAmount(text);
  }

  if (amount === null) return null;

  const accountMatch = text.match(ACCOUNT_REGEX);
  const accountLast4 = accountMatch ? accountMatch[1].slice(-4) : null;

  const balanceMatch = text.match(BALANCE_REGEX);
  const balance = balanceMatch ? toNumber(balanceMatch[1]) : null;

  return {
    bank: bankMatch.bank,
    type: 'debit',
    amount,
    accountLast4,
    balance,
    rawText: text,
    source,
  };
}
