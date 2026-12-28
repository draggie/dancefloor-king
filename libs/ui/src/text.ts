const rules = new Intl.PluralRules('pl');

/** Polish needs three forms: 1 płytka, 2 płytki, 5 płytek. */
export function plural(count: number, one: string, few: string, many: string): string {
  const rule = rules.select(count);
  return `${count} ${rule === 'one' ? one : rule === 'few' ? few : many}`;
}

export const tilesText = (count: number): string => plural(count, 'płytka', 'płytki', 'płytek');
export const pointsText = (count: number): string => plural(count, 'punkt', 'punkty', 'punktów');

const list = new Intl.ListFormat('pl', { type: 'conjunction' });
export const listText = (items: string[]): string => list.format(items);

export const LETTERS = ['A', 'B', 'C', 'D'];
