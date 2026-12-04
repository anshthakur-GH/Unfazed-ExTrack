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

// Money coming in is ignored outright, so a message that reads as a credit is dropped
// before the debit rules get a chance to misfire on it.
const CREDIT_HINTS: RegExp[] = [
  /credited\s+with\s+(?:inr|rs\.?)/i,
  /received\s+(?:a\s+payment\s+of\s+)?rs\.?/i,
  /(?:inr|rs\.?)\s*[\d,]+(?:\.\d{1,2})?\s*(?:is\s+)?credited/i,
  /\bcr\.?\s*(?:to|in)\b/i,
];

const BALANCE_REGEX = /(?:avl\.?\s*bal(?:ance)?|available\s+balance|new\s+balance|total\s+bal(?:ance)?|avlbl\s+amt)[^0-9]{0,15}(?:is\s+)?(?:inr|rs\.?)\s*([\d,]+(?:\.\d{1,2})?)/i;

const ACCOUNT_REGEX = /[xX]{2,}\s*(\d{3,6})/;

function toNumber(raw: string): number {
  return parseFloat(raw.replace(/,/g, ''));
}

export function parseBankNotification(rawText: string, source = ''): ParsedTransaction | null {
  const text = rawText.replace(/\s+/g, ' ').trim();
  if (!text) return null;

  const bankMatch = BANK_RULES.find((r) => r.idKeywords.test(text) || r.idKeywords.test(source));
  if (!bankMatch) return null;

  if (CREDIT_HINTS.some((r) => r.test(text))) return null;

  let amount: number | null = null;
  for (const regex of DEBIT_RULES) {
    const m = text.match(regex);
    if (m) {
      amount = toNumber(m[1]);
      break;
    }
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
