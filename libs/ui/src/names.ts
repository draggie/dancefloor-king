import type { CharacterId, ColorId } from '@krol/protocol';

export const CHARACTER_NAMES: Record<CharacterId, string> = {
  bear: 'Niedźwiedź',
  fox: 'Lis',
  owl: 'Sowa',
  frog: 'Żaba',
  cat: 'Kot',
  beaver: 'Bóbr',
  goose: 'Gęś',
  hedgehog: 'Jeż',
};

export const INSTRUMENT_NAMES: Record<CharacterId, string> = {
  bear: 'kontrabas',
  fox: 'saksofon',
  owl: 'talerze',
  frog: 'tamburyn',
  cat: 'klawisze',
  beaver: 'perkusja',
  goose: 'trąbka',
  hedgehog: 'gitara',
};

export const COLOR_NAMES: Record<ColorId, string> = {
  red: 'czerwony',
  orange: 'pomarańczowy',
  yellow: 'żółty',
  green: 'zielony',
  teal: 'turkusowy',
  blue: 'niebieski',
  violet: 'fioletowy',
  pink: 'różowy',
};

export const colorVar = (color: ColorId): string => `var(--${color})`;
