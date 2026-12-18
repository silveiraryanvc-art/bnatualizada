import type { ClubLeague, LegendaryClub } from './types';

/**
 * All 19 official clubs (9 Brasil + 10 Europa) kept with their crests & colors.
 * Real-world pro players were intentionally removed per user request so only Elenco players compete.
 */
export const LEGENDARY_CLUBS: LegendaryClub[] = [
  // Brasil (9)
  {
    id: 'flamengo',
    name: 'Flamengo',
    shortName: 'FLA',
    league: 'Brasil',
    primaryColor: '#C8102E',
    secondaryColor: '#121214',
  },
  {
    id: 'palmeiras',
    name: 'Palmeiras',
    shortName: 'PAL',
    league: 'Brasil',
    primaryColor: '#006437',
    secondaryColor: '#F4F4F5',
  },
  {
    id: 'corinthians',
    name: 'Corinthians',
    shortName: 'COR',
    league: 'Brasil',
    primaryColor: '#EAECEF',
    secondaryColor: '#141416',
  },
  {
    id: 'vasco',
    name: 'Vasco da Gama',
    shortName: 'VAS',
    league: 'Brasil',
    primaryColor: '#F5F7FA',
    secondaryColor: '#14161A',
  },
  {
    id: 'santos',
    name: 'Santos',
    shortName: 'SAN',
    league: 'Brasil',
    primaryColor: '#F5F7FA',
    secondaryColor: '#141416',
  },
  {
    id: 'fluminense',
    name: 'Fluminense',
    shortName: 'FLU',
    league: 'Brasil',
    primaryColor: '#7A1228',
    secondaryColor: '#106B3E',
  },
  {
    id: 'cruzeiro',
    name: 'Cruzeiro',
    shortName: 'CRU',
    league: 'Brasil',
    primaryColor: '#0044A8',
    secondaryColor: '#F5F7FA',
  },
  {
    id: 'sao-paulo',
    name: 'São Paulo',
    shortName: 'SAO',
    league: 'Brasil',
    primaryColor: '#D61F26',
    secondaryColor: '#141416',
  },
  {
    id: 'atletico-mg',
    name: 'Atlético Mineiro',
    shortName: 'CAM',
    league: 'Brasil',
    primaryColor: '#161A20',
    secondaryColor: '#F5F7FA',
  },

  // Europa (10)
  {
    id: 'real-madrid',
    name: 'Real Madrid',
    shortName: 'RMA',
    league: 'Europa',
    primaryColor: '#F5F7FA',
    secondaryColor: '#C9A23F',
  },
  {
    id: 'barcelona',
    name: 'Barcelona',
    shortName: 'BAR',
    league: 'Europa',
    primaryColor: '#004D98',
    secondaryColor: '#A50044',
  },
  {
    id: 'atletico-madrid',
    name: 'Atlético de Madrid',
    shortName: 'ATM',
    league: 'Europa',
    primaryColor: '#CB3524',
    secondaryColor: '#1A3468',
  },
  {
    id: 'arsenal',
    name: 'Arsenal',
    shortName: 'ARS',
    league: 'Europa',
    primaryColor: '#DB0007',
    secondaryColor: '#F5F7FA',
  },
  {
    id: 'psg',
    name: 'PSG',
    shortName: 'PSG',
    league: 'Europa',
    primaryColor: '#004170',
    secondaryColor: '#DA291C',
  },
  {
    id: 'milan',
    name: 'Milan',
    shortName: 'MIL',
    league: 'Europa',
    primaryColor: '#B81424',
    secondaryColor: '#161618',
  },
  {
    id: 'liverpool',
    name: 'Liverpool',
    shortName: 'LIV',
    league: 'Europa',
    primaryColor: '#C8102E',
    secondaryColor: '#F3F4F6',
  },
  {
    id: 'chelsea',
    name: 'Chelsea',
    shortName: 'CHE',
    league: 'Europa',
    primaryColor: '#034694',
    secondaryColor: '#F3F4F6',
  },
  {
    id: 'man-city',
    name: 'Manchester City',
    shortName: 'MCI',
    league: 'Europa',
    primaryColor: '#6CABDD',
    secondaryColor: '#1C2C5B',
  },
  {
    id: 'bayern',
    name: 'Bayern de Munique',
    shortName: 'BAY',
    league: 'Europa',
    primaryColor: '#DC052D',
    secondaryColor: '#F3F4F6',
  },
];

export function getLegendaryClubById(clubId: string): LegendaryClub | undefined {
  return LEGENDARY_CLUBS.find((c) => c.id === clubId);
}

export function getClubsByLeague(league: ClubLeague): LegendaryClub[] {
  return LEGENDARY_CLUBS.filter((c) => c.league === league);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padStart(6, '0');
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, tInput: number) => {
    let t = tInput;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hn = (((h % 360) + 360) % 360) / 360;
  return [
    hue2rgb(p, q, hn + 1 / 3) * 255,
    hue2rgb(p, q, hn) * 255,
    hue2rgb(p, q, hn - 1 / 3) * 255,
  ];
}

/**
 * Returns a vivid, WCAG-legible club color suitable for text on dark Broadcast Carbon surfaces
 * while keeping the club's true hue identity.
 */
export function getReadableClubColor(primaryHex: string, secondaryHex?: string): string {
  const [r, g, b] = hexToRgb(primaryHex);
  const [h, s, l] = rgbToHsl(r, g, b);

  if (l >= 0.88) {
    return rgbToHex(r, g, b);
  }

  if (s < 0.14 || l <= 0.16) {
    if (l >= 0.62) return rgbToHex(r, g, b);
    if (secondaryHex) {
      const [sr, sg, sb] = hexToRgb(secondaryHex);
      const [, ss, sl] = rgbToHsl(sr, sg, sb);
      if (ss >= 0.2 || sl >= 0.62) {
        return getReadableClubColor(secondaryHex);
      }
    }
    return '#F1F5F9';
  }

  const isBlueBand = h >= 195 && h <= 258;
  const minLightness = isBlueBand ? 0.66 : 0.61;
  const nextL = l < minLightness ? minLightness : l;
  const nextS = l < minLightness ? Math.max(s, 0.72) : s;
  const [nr, ng, nb] = hslToRgb(h, Math.min(0.95, nextS), Math.min(0.92, nextL));
  return rgbToHex(nr, ng, nb);
}
