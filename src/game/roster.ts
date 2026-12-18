import type { HairStyle, PlayerProfile } from './types';

export interface SkinTonePreset {
  id: 'claro' | 'medio' | 'bronzeado' | 'escuro';
  label: string;
  hex: string;
  shadowHex: string;
}

export const SKIN_TONE_PRESETS: SkinTonePreset[] = [
  { id: 'claro', label: 'Claro (Branco)', hex: '#F0C6A0', shadowHex: '#D7A37A' },
  { id: 'medio', label: 'Médio (Pardo)', hex: '#C88F60', shadowHex: '#A66F42' },
  { id: 'bronzeado', label: 'Bronzeado', hex: '#9E663D', shadowHex: '#7B4B27' },
  { id: 'escuro', label: 'Escuro (Negro)', hex: '#6C4228', shadowHex: '#4E2D1A' },
];

export const SKIN_WHITE = SKIN_TONE_PRESETS[0].hex;
export const SKIN_PARDO = SKIN_TONE_PRESETS[1].hex;
export const SKIN_NEGRO = SKIN_TONE_PRESETS[3].hex;

export const SKIN_PALETTE = SKIN_TONE_PRESETS.map((preset) => preset.hex);

export const HAIR_STYLE_OPTIONS: Array<{ id: HairStyle; label: string }> = [
  { id: 'fade', label: 'Fade Moderno' },
  { id: 'topete-barba', label: 'Topete + Barba' },
  { id: 'raspado', label: 'Raspado Pro' },
  { id: 'crespo', label: 'Crespo Estilizado' },
];

export function getSkinShadowHex(skinHex: string): string {
  const normalized = skinHex.trim().toUpperCase();
  const match = SKIN_TONE_PRESETS.find((p) => p.hex.toUpperCase() === normalized);
  if (match) return match.shadowHex;
  // Darken arbitrary hex by ~18% for natural facial contour shading
  const clean = normalized.replace('#', '');
  if (clean.length === 6) {
    const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * 0.82));
    const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * 0.8));
    const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * 0.78));
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
  return '#8C5B38';
}

/**
 * Elenco oficial de 12 jogadores calibrado no motor de Overall ponderado do FIFA.
 * Média geral do elenco: 78,5.
 * Tons de pele exatos:
 * - Branca: Ryan, Vito, Natan
 * - Pardo: Liardson, Edu, Voice (Voz)
 * - Negro: Arthur, Vinícius, Tetê, Bruno, Wasber, Ruan
 */
export const DEFAULT_ROSTER: PlayerProfile[] = [
  {
    id: 'arthur',
    name: 'Arthur',
    number: 10,
    position: 'Atacante',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 84, chu: 86, pas: 80, dri: 85, def: 64, fis: 81 }, // OVR 84 (Diamante)
    appearance: {
      skinColor: SKIN_NEGRO,
      hairColor: '#161311',
      hairStyle: 'crespo',
      capStyle: 'none',
      capColor: '#1D3557',
      shortsColor: '#192231',
      shoeColor: '#F3F4F6',
      heightScale: 1.02,
    },
    bio: 'Camisa 10 nato. Bate forte de fora e decide no último minuto.',
  },
  {
    id: 'vinicius',
    name: 'Vinícius',
    number: 7,
    position: 'Atacante',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 85, chu: 85, pas: 81, dri: 84, def: 63, fis: 82 }, // OVR 84 (Diamante)
    appearance: {
      skinColor: SKIN_NEGRO,
      hairColor: '#161311',
      hairStyle: 'crespo',
      capStyle: 'none',
      capColor: '#0F172A',
      shortsColor: '#1F2937',
      shoeColor: '#F8FAFC',
      heightScale: 1.02,
    },
    bio: 'Faro de gol apurado. Velocidade e finalização letal na área.',
  },
  {
    id: 'voice',
    name: 'Voice',
    number: 9,
    position: 'Atacante',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 81, chu: 84, pas: 79, dri: 82, def: 66, fis: 80 }, // OVR 82 (Ouro)
    appearance: {
      skinColor: SKIN_PARDO,
      hairColor: '#181513',
      hairStyle: 'fade',
      capStyle: 'none',
      capColor: '#D62828',
      shortsColor: '#1D3557',
      shoeColor: '#111827',
      heightScale: 1.0,
    },
    bio: 'Artilheiro frio. Aparece livre na área e guarda no cantinho.',
  },
  {
    id: 'natan',
    name: 'Natan',
    number: 11,
    position: 'Atacante',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 80, chu: 83, pas: 75, dri: 80, def: 75, fis: 85 }, // OVR 81 (Ouro) - exato
    appearance: {
      skinColor: SKIN_WHITE,
      hairColor: '#221A14',
      hairStyle: 'fade',
      capStyle: 'none',
      capColor: '#EA580C',
      shortsColor: '#111827',
      shoeColor: '#FB923C',
      heightScale: 0.99,
    },
    bio: 'Potência física e finalização firme. Difícil de parar na arrancada.',
  },
  {
    id: 'ryan',
    name: 'Ryan',
    number: 6,
    position: 'Rua',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 79, chu: 79, pas: 80, dri: 80, def: 77, fis: 78 }, // OVR 79 (Prata)
    appearance: {
      skinColor: SKIN_WHITE,
      hairColor: '#231A13',
      hairStyle: 'fade',
      capStyle: 'none',
      capColor: '#166534',
      shortsColor: '#1E293B',
      shoeColor: '#FACC15',
      heightScale: 1.01,
    },
    bio: 'Motor da rua. Marca em cima, dribla curto e chega batendo colocado.',
  },
  {
    id: 'tete',
    name: 'Tetê',
    number: 17,
    position: 'Atacante',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 80, chu: 80, pas: 76, dri: 79, def: 64, fis: 77 }, // OVR 79 (Prata)
    appearance: {
      skinColor: SKIN_NEGRO,
      hairColor: '#14110F',
      hairStyle: 'fade',
      capStyle: 'none',
      capColor: '#DC2626',
      shortsColor: '#1F2937',
      shoeColor: '#EF4444',
      heightScale: 1.0,
    },
    bio: 'Ligeiro na diagonal. Corta pra dentro e solta a bomba.',
  },
  {
    id: 'bruno',
    name: 'Bruno',
    number: 5,
    position: 'Rua',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 76, chu: 76, pas: 77, dri: 77, def: 79, fis: 78 }, // OVR 77 (Prata)
    appearance: {
      skinColor: SKIN_NEGRO,
      hairColor: '#161311',
      hairStyle: 'raspado',
      capStyle: 'none',
      capColor: '#1F2937',
      shortsColor: '#171717',
      shoeColor: '#E5E7EB',
      heightScale: 1.04,
    },
    bio: 'Versátil na quadra e na rua. Fecha atrás e sai jogando limpo.',
  },
  {
    id: 'wasber',
    name: 'Wasber',
    number: 19,
    position: 'Rua',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 75, chu: 75, pas: 78, dri: 77, def: 74, fis: 75 }, // OVR 76 (Prata)
    appearance: {
      skinColor: SKIN_NEGRO,
      hairColor: '#151210',
      hairStyle: 'crespo',
      capStyle: 'none',
      capColor: '#374151',
      shortsColor: '#171B22',
      shoeColor: '#A3E635',
      heightScale: 1.0,
    },
    bio: 'Maestro da rua. Encontra o passe limpo no meio da marcação.',
  },
  {
    id: 'vito',
    name: 'Vito',
    number: 20,
    position: 'Rua',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 76, chu: 78, pas: 75, dri: 76, def: 74, fis: 77 }, // OVR 76 (Prata)
    appearance: {
      skinColor: SKIN_WHITE,
      hairColor: '#251C14',
      hairStyle: 'topete-barba',
      capStyle: 'none',
      capColor: '#8B1E5C',
      shortsColor: '#1E293B',
      shoeColor: '#F59E0B',
      heightScale: 1.03,
    },
    bio: 'Bate forte de qualquer lugar e não foge da dividida.',
  },
  {
    id: 'edu',
    name: 'Edu',
    number: 8,
    position: 'Meia',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 74, chu: 74, pas: 76, dri: 76, def: 73, fis: 73 }, // OVR 75 (Prata)
    appearance: {
      skinColor: SKIN_PARDO,
      hairColor: '#1C1714',
      hairStyle: 'topete-barba',
      capStyle: 'none',
      capColor: '#15803D',
      shortsColor: '#1E242B',
      shoeColor: '#22C55E',
      heightScale: 0.98,
    },
    bio: 'Rei do drible curto e da tabela rápida no meio.',
  },
  {
    id: 'liardson',
    name: 'Liardson',
    number: 14,
    position: 'Meia',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 77, chu: 74, pas: 75, dri: 76, def: 72, fis: 73 }, // OVR 75 (Prata)
    appearance: {
      skinColor: SKIN_PARDO,
      hairColor: '#191411',
      hairStyle: 'fade',
      capStyle: 'none',
      capColor: '#1E293B',
      shortsColor: '#181C24',
      shoeColor: '#38BDF8',
      heightScale: 0.99,
    },
    bio: 'Ágil na armação. Quebra a linha adversária com condução leve.',
  },
  {
    id: 'ruan',
    name: 'Ruan',
    number: 22,
    position: 'Meia',
    nationality: 'BR',
    craqueBonus: 0,
    stats: { vel: 74, chu: 73, pas: 75, dri: 75, def: 72, fis: 72 }, // OVR 74 (Prata)
    appearance: {
      skinColor: SKIN_NEGRO,
      hairColor: '#161311',
      hairStyle: 'fade',
      capStyle: 'none',
      capColor: '#1F2937',
      shortsColor: '#18181B',
      shoeColor: '#E2E8F0',
      heightScale: 1.0,
    },
    bio: 'Organizador calmo. Cadencia o jogo e distribui com precisão.',
  },
];
