export type Label =
  | 'Bills'
  | 'Food'
  | 'UN Food'
  | 'Giveaway'
  | 'Home'
  | 'Travel'
  | 'Personal care'
  | 'Supplements'
  | 'Clothing'
  | 'Utensils';

export const LABELS: Label[] = [
  'Bills',
  'Food',
  'UN Food',
  'Giveaway',
  'Home',
  'Travel',
  'Personal care',
  'Supplements',
  'Clothing',
  'Utensils',
];

export const LABEL_COLORS: Record<Label, string> = {
  Bills: '#F5A623',
  Food: '#4CAF50',
  'UN Food': '#26C6DA',
  Giveaway: '#E040FB',
  Home: '#5C6BC0',
  Travel: '#FF5252',
  'Personal care': '#F06292',
  Supplements: '#9CCC65',
  Clothing: '#A1887F',
  Utensils: '#78909C',
};

// Colours for labels this version does not define. Data tagged by an older or newer
// build must still render and still be counted, so an unknown label gets a stable
// colour of its own rather than being treated as missing.
const UNKNOWN_LABEL_COLORS = [
  '#FF8A65', '#9CCC65', '#BA68C8', '#4DD0E1', '#FFD54F', '#7986CB', '#F06292',
];

const UNTAGGED_COLOR = '#5A5A5A';

export function colorForLabel(label: string | null): string {
  if (!label) return UNTAGGED_COLOR;
  const known = (LABEL_COLORS as Record<string, string>)[label];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  }
  return UNKNOWN_LABEL_COLORS[hash % UNKNOWN_LABEL_COLORS.length];
}

export function isKnownLabel(label: string | null): label is Label {
  return !!label && (LABELS as string[]).includes(label);
}
