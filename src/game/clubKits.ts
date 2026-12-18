export type KitPattern =
  | 'hoops'
  | 'vertical-stripes'
  | 'tricolor-stripes'
  | 'sash'
  | 'chest-band'
  | 'center-stripe'
  | 'contrast-sleeves'
  | 'solid-trim'
  | 'gold-trim';

export interface ClubKitStyle {
  pattern: KitPattern;
  base: string;
  secondary: string;
  tertiary?: string;
  collar: string;
  shoulderTrim: string;
  sleeveColor?: string;
}

export const CLUB_KIT_STYLES: Record<string, ClubKitStyle> = {
  // Brasil (9)
  flamengo: {
    pattern: 'hoops',
    base: '#C8102E',
    secondary: '#17171A',
    collar: '#C8102E',
    shoulderTrim: '#17171A',
  },
  palmeiras: {
    pattern: 'solid-trim',
    base: '#006437',
    secondary: '#004E2B',
    collar: '#F5F7FA',
    shoulderTrim: '#E8F5EC',
  },
  corinthians: {
    pattern: 'contrast-sleeves',
    base: '#F3F5F8',
    secondary: '#18191D',
    collar: '#18191D',
    shoulderTrim: '#18191D',
    sleeveColor: '#1A1C21',
  },
  vasco: {
    pattern: 'sash',
    base: '#F4F6F9',
    secondary: '#17181C',
    collar: '#17181C',
    shoulderTrim: '#17181C',
  },
  santos: {
    pattern: 'gold-trim',
    base: '#F5F7FA',
    secondary: '#D9DCE2',
    collar: '#1C1E24',
    shoulderTrim: '#C9A23F',
  },
  fluminense: {
    pattern: 'tricolor-stripes',
    base: '#7A1228',
    secondary: '#0E6B3D',
    tertiary: '#F4F6F8',
    collar: '#F4F6F8',
    shoulderTrim: '#7A1228',
  },
  cruzeiro: {
    pattern: 'solid-trim',
    base: '#0047AB',
    secondary: '#003580',
    collar: '#F4F7FB',
    shoulderTrim: '#E2ECFA',
  },
  'sao-paulo': {
    pattern: 'chest-band',
    base: '#F5F7FA',
    secondary: '#D61F26',
    tertiary: '#15161A',
    collar: '#D61F26',
    shoulderTrim: '#15161A',
  },
  'atletico-mg': {
    pattern: 'vertical-stripes',
    base: '#16181D',
    secondary: '#F3F5F8',
    collar: '#16181D',
    shoulderTrim: '#F3F5F8',
  },

  // Europa (10)
  'real-madrid': {
    pattern: 'gold-trim',
    base: '#F6F7F9',
    secondary: '#E2E6EC',
    collar: '#C9A23F',
    shoulderTrim: '#D4B04C',
  },
  barcelona: {
    pattern: 'vertical-stripes',
    base: '#004D98',
    secondary: '#A50044',
    collar: '#D9A726',
    shoulderTrim: '#A50044',
  },
  'atletico-madrid': {
    pattern: 'vertical-stripes',
    base: '#CF2B24',
    secondary: '#F5F7FA',
    collar: '#1A3468',
    shoulderTrim: '#1A3468',
  },
  arsenal: {
    pattern: 'contrast-sleeves',
    base: '#DB0007',
    secondary: '#F5F7FA',
    collar: '#F5F7FA',
    shoulderTrim: '#F5F7FA',
    sleeveColor: '#F5F7FA',
  },
  psg: {
    pattern: 'center-stripe',
    base: '#002E5D',
    secondary: '#D9241C',
    tertiary: '#F5F7FA',
    collar: '#D9241C',
    shoulderTrim: '#F5F7FA',
  },
  milan: {
    pattern: 'vertical-stripes',
    base: '#C41626',
    secondary: '#16171B',
    collar: '#16171B',
    shoulderTrim: '#16171B',
  },
  liverpool: {
    pattern: 'solid-trim',
    base: '#C8102E',
    secondary: '#9E0B23',
    collar: '#F5F7FA',
    shoulderTrim: '#F5F7FA',
  },
  chelsea: {
    pattern: 'solid-trim',
    base: '#034694',
    secondary: '#023570',
    collar: '#F5F7FA',
    shoulderTrim: '#D4AF37',
  },
  'man-city': {
    pattern: 'solid-trim',
    base: '#6CABDD',
    secondary: '#5293C8',
    collar: '#F5F7FA',
    shoulderTrim: '#1C2C5B',
  },
  bayern: {
    pattern: 'solid-trim',
    base: '#DC052D',
    secondary: '#B30323',
    collar: '#F5F7FA',
    shoulderTrim: '#F5F7FA',
  },
};

export const DEFAULT_ARENA_KIT: ClubKitStyle = {
  pattern: 'center-stripe',
  base: '#18212D',
  secondary: '#16A34A',
  tertiary: '#E5F7EC',
  collar: '#1CE86B',
  shoulderTrim: '#28364A',
};

export function getClubKitStyle(
  clubId?: string,
  fallbackPrimary?: string,
  fallbackSecondary?: string,
): ClubKitStyle {
  if (clubId && CLUB_KIT_STYLES[clubId]) {
    return CLUB_KIT_STYLES[clubId];
  }
  if (fallbackPrimary) {
    return {
      pattern: 'solid-trim',
      base: fallbackPrimary,
      secondary: fallbackSecondary ?? '#1E293B',
      collar: fallbackSecondary ?? '#F4F6F9',
      shoulderTrim: fallbackSecondary ?? '#F4F6F9',
    };
  }
  return DEFAULT_ARENA_KIT;
}
