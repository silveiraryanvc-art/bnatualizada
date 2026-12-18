import type {
  CountryCode,
  FormationDefinition,
  MatchMode,
  PlayerPosition,
  PlayerStats,
} from './types';

export type OverallTier = 'silver' | 'gold' | 'diamond' | 'purple';

export const ALL_PLAYER_POSITIONS: PlayerPosition[] = [
  'Rua',
  'Atacante',
  'Meia',
  'Zagueiro',
  'Goleiro',
];

export function normalizePlayerPosition(raw: string | undefined): PlayerPosition {
  if (raw === 'Rua' || raw === 'Atacante' || raw === 'Meia' || raw === 'Zagueiro' || raw === 'Goleiro') {
    return raw;
  }
  if (raw === 'Ponta') return 'Atacante';
  if (raw === 'Volante') return 'Rua';
  return 'Rua';
}

export function getOverallTier(overall: number): OverallTier {
  if (overall <= 79) return 'silver';
  if (overall <= 83) return 'gold';
  if (overall <= 89) return 'diamond';
  return 'purple';
}

export function getOverallTierLabel(tier: OverallTier): string {
  switch (tier) {
    case 'silver':
      return 'Prata';
    case 'gold':
      return 'Ouro';
    case 'diamond':
      return 'Diamante';
    case 'purple':
      return 'Roxo';
  }
}

export function getPositionShort(position: PlayerPosition): string {
  switch (position) {
    case 'Rua':
      return 'RUA';
    case 'Atacante':
      return 'ATA';
    case 'Meia':
      return 'MEI';
    case 'Zagueiro':
      return 'ZAG';
    case 'Goleiro':
      return 'GOL';
  }
}

export function getPositionFullLabel(position: PlayerPosition): string {
  switch (position) {
    case 'Rua':
      return 'Rua (Sem posição fixa)';
    case 'Atacante':
      return 'Atacante';
    case 'Meia':
      return 'Meia';
    case 'Zagueiro':
      return 'Defensor / Fixo';
    case 'Goleiro':
      return 'Goleiro';
  }
}

export const POSITION_WEIGHTS: Record<PlayerPosition, Record<keyof PlayerStats, number>> = {
  Rua: {
    vel: 0.1,
    chu: 0.2,
    pas: 0.2,
    dri: 0.25,
    def: 0.15,
    fis: 0.1,
  },
  Atacante: {
    vel: 0.2,
    chu: 0.35,
    pas: 0.1,
    dri: 0.25,
    def: 0.0,
    fis: 0.1,
  },
  Meia: {
    vel: 0.1,
    chu: 0.15,
    pas: 0.3,
    dri: 0.3,
    def: 0.1,
    fis: 0.05,
  },
  Zagueiro: {
    vel: 0.1,
    chu: 0.05,
    pas: 0.15,
    dri: 0.05,
    def: 0.4,
    fis: 0.25,
  },
  Goleiro: {
    vel: 0.21, // Elasticidade
    chu: 0.17, // Manejo
    pas: 0.08, // Chute
    dri: 0.21, // Reflexos
    def: 0.12, // Velocidade
    fis: 0.21, // Posicionamento
  },
};

export interface PositionAttributeMeta {
  key: keyof PlayerStats;
  label: string;
  code: string;
  weightPercent: number;
}

export function getPositionAttributeMeta(position: PlayerPosition): PositionAttributeMeta[] {
  const weights = POSITION_WEIGHTS[normalizePlayerPosition(position)];
  if (position === 'Goleiro') {
    return [
      { key: 'vel', label: 'Elasticidade', code: 'ELA', weightPercent: Math.round(weights.vel * 100) },
      { key: 'dri', label: 'Reflexos', code: 'REF', weightPercent: Math.round(weights.dri * 100) },
      { key: 'fis', label: 'Posicionamento', code: 'POS', weightPercent: Math.round(weights.fis * 100) },
      { key: 'chu', label: 'Manejo', code: 'MAN', weightPercent: Math.round(weights.chu * 100) },
      { key: 'def', label: 'Velocidade', code: 'VEL', weightPercent: Math.round(weights.def * 100) },
      { key: 'pas', label: 'Chute', code: 'CHU', weightPercent: Math.round(weights.pas * 100) },
    ];
  }
  return [
    { key: 'vel', label: 'Ritmo', code: 'RIT', weightPercent: Math.round(weights.vel * 100) },
    { key: 'chu', label: 'Chute', code: 'CHU', weightPercent: Math.round(weights.chu * 100) },
    { key: 'pas', label: 'Passe', code: 'PAS', weightPercent: Math.round(weights.pas * 100) },
    { key: 'dri', label: 'Drible', code: 'DRI', weightPercent: Math.round(weights.dri * 100) },
    { key: 'def', label: 'Defesa', code: 'DEF', weightPercent: Math.round(weights.def * 100) },
    { key: 'fis', label: 'Físico', code: 'FIS', weightPercent: Math.round(weights.fis * 100) },
  ];
}

export function clampStat(value: number): number {
  if (!Number.isFinite(value)) return 70;
  return Math.max(40, Math.min(99, Math.round(value)));
}

export function clampCraqueBonus(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(3, Math.round(value)));
}

export function calculateOverall(
  stats: PlayerStats,
  position: PlayerPosition,
  craqueBonus = 0,
): number {
  const s = {
    vel: clampStat(stats.vel),
    chu: clampStat(stats.chu),
    pas: clampStat(stats.pas),
    dri: clampStat(stats.dri),
    def: clampStat(stats.def),
    fis: clampStat(stats.fis),
  };

  const w = POSITION_WEIGHTS[normalizePlayerPosition(position)];
  const weighted =
    s.vel * w.vel +
    s.chu * w.chu +
    s.pas * w.pas +
    s.dri * w.dri +
    s.def * w.def +
    s.fis * w.fis;

  const bonus = clampCraqueBonus(craqueBonus);
  return Math.max(40, Math.min(99, Math.round(weighted) + bonus));
}

export function getModeTeamSize(mode: MatchMode): number {
  if (mode === '1v1') return 1;
  if (mode === '2v2') return 2;
  return 3;
}

export function calculatePlayerMatchRating(params: {
  goals: number;
  assists?: number;
  teamResult: 'win' | 'draw' | 'loss';
}): number {
  const base = 6.3;
  const resultBonus = params.teamResult === 'win' ? 0.6 : params.teamResult === 'draw' ? 0.15 : -0.35;
  const raw = base + resultBonus + params.goals * 1.25 + (params.assists ?? 0) * 0.8;
  const clamped = Math.max(4.5, Math.min(10.0, raw));
  return Math.round(clamped * 10) / 10;
}

export const COUNTRY_META: Record<CountryCode, { name: string; short: string }> = {
  BR: { name: 'Brasil', short: 'BRA' },
  AR: { name: 'Argentina', short: 'ARG' },
  UY: { name: 'Uruguai', short: 'URU' },
  PY: { name: 'Paraguai', short: 'PAR' },
  CO: { name: 'Colômbia', short: 'COL' },
  EC: { name: 'Equador', short: 'EQU' },
  NL: { name: 'Holanda', short: 'HOL' },
  FR: { name: 'França', short: 'FRA' },
  EN: { name: 'Inglaterra', short: 'ING' },
  ES: { name: 'Espanha', short: 'ESP' },
  PL: { name: 'Polônia', short: 'POL' },
  PT: { name: 'Portugal', short: 'POR' },
  MA: { name: 'Marrocos', short: 'MAR' },
  US: { name: 'Estados Unidos', short: 'EUA' },
  EG: { name: 'Egito', short: 'EGI' },
  NO: { name: 'Noruega', short: 'NOR' },
  BE: { name: 'Bélgica', short: 'BEL' },
  DE: { name: 'Alemanha', short: 'ALE' },
  EU: { name: 'Europa', short: 'EUR' },
};

export const COUNTRY_CODES = (Object.keys(COUNTRY_META) as CountryCode[]).filter(
  (c) => c !== 'EU',
);

/* -------------------------------------------------------------------------- */
/* TACTICAL FORMATIONS CATALOG (1v1, 2v2, 3v3)                                */
/* -------------------------------------------------------------------------- */

export const TACTICAL_FORMATIONS: FormationDefinition[] = [
  // 3v3 Formations (9 tactical shapes)
  {
    id: '1-2-attack',
    name: '1-2 Attack',
    mode: '3v3',
    style: 'attack',
    attackBias: 1.24,
    widthSpread: 1.05,
    roles: ['striker', 'support', 'keeper'],
    previewDots: [
      { x: 0.34, y: 0.2 },
      { x: 0.66, y: 0.2 },
      { x: 0.5, y: 0.72 },
    ],
  },
  {
    id: '2-1-defense',
    name: '2-1 Defense',
    mode: '3v3',
    style: 'defense',
    attackBias: 0.74,
    widthSpread: 0.95,
    roles: ['striker', 'support', 'keeper'],
    previewDots: [
      { x: 0.5, y: 0.22 },
      { x: 0.3, y: 0.72 },
      { x: 0.7, y: 0.72 },
    ],
  },
  {
    id: '1-1-1-diamond',
    name: '1-1-1 Diamond',
    mode: '3v3',
    style: 'balanced',
    attackBias: 1.0,
    widthSpread: 1.0,
    roles: ['striker', 'support', 'keeper'],
    previewDots: [
      { x: 0.5, y: 0.18 },
      { x: 0.5, y: 0.48 },
      { x: 0.5, y: 0.78 },
    ],
  },
  {
    id: '1-2-wide',
    name: '1-2 Wide',
    mode: '3v3',
    style: 'attack',
    attackBias: 1.16,
    widthSpread: 1.26,
    roles: ['striker', 'support', 'keeper'],
    previewDots: [
      { x: 0.19, y: 0.26 },
      { x: 0.81, y: 0.26 },
      { x: 0.5, y: 0.76 },
    ],
  },
  {
    id: '2-1-counter',
    name: '2-1 Counter',
    mode: '3v3',
    style: 'defense',
    attackBias: 0.86,
    widthSpread: 1.1,
    roles: ['striker', 'support', 'keeper'],
    previewDots: [
      { x: 0.5, y: 0.16 },
      { x: 0.25, y: 0.66 },
      { x: 0.75, y: 0.78 },
    ],
  },
  {
    id: '1-2-narrow',
    name: '1-2 Narrow',
    mode: '3v3',
    style: 'attack',
    attackBias: 1.12,
    widthSpread: 0.76,
    roles: ['striker', 'support', 'keeper'],
    previewDots: [
      { x: 0.4, y: 0.22 },
      { x: 0.6, y: 0.36 },
      { x: 0.5, y: 0.76 },
    ],
  },
  {
    id: '2-1-press',
    name: '2-1 Press',
    mode: '3v3',
    style: 'balanced',
    attackBias: 0.96,
    widthSpread: 1.05,
    roles: ['striker', 'support', 'keeper'],
    previewDots: [
      { x: 0.5, y: 0.24 },
      { x: 0.28, y: 0.52 },
      { x: 0.72, y: 0.56 },
    ],
  },
  {
    id: '0-3-blitz',
    name: '0-3 Blitz',
    mode: '3v3',
    style: 'attack',
    attackBias: 1.36,
    widthSpread: 1.22,
    roles: ['striker', 'support', 'support'],
    previewDots: [
      { x: 0.5, y: 0.16 },
      { x: 0.22, y: 0.3 },
      { x: 0.78, y: 0.3 },
    ],
  },
  {
    id: '3-0-wall',
    name: '3-0 Wall',
    mode: '3v3',
    style: 'defense',
    attackBias: 0.6,
    widthSpread: 1.08,
    roles: ['support', 'support', 'keeper'],
    previewDots: [
      { x: 0.25, y: 0.62 },
      { x: 0.75, y: 0.62 },
      { x: 0.5, y: 0.8 },
    ],
  },

  // 2v2 Formations (6 tactical shapes)
  {
    id: '1-1-balanced',
    name: '1-1 Balanced',
    mode: '2v2',
    style: 'balanced',
    attackBias: 1.0,
    widthSpread: 1.0,
    roles: ['striker', 'keeper'],
    previewDots: [
      { x: 0.44, y: 0.26 },
      { x: 0.56, y: 0.74 },
    ],
  },
  {
    id: '0-2-attack',
    name: '0-2 Attack',
    mode: '2v2',
    style: 'attack',
    attackBias: 1.28,
    widthSpread: 1.12,
    roles: ['striker', 'support'],
    previewDots: [
      { x: 0.32, y: 0.2 },
      { x: 0.68, y: 0.24 },
    ],
  },
  {
    id: '2-0-defense',
    name: '2-0 Defense',
    mode: '2v2',
    style: 'defense',
    attackBias: 0.7,
    widthSpread: 0.96,
    roles: ['support', 'keeper'],
    previewDots: [
      { x: 0.32, y: 0.64 },
      { x: 0.68, y: 0.76 },
    ],
  },
  {
    id: '1-1-wide',
    name: '1-1 Wide',
    mode: '2v2',
    style: 'attack',
    attackBias: 1.12,
    widthSpread: 1.25,
    roles: ['striker', 'keeper'],
    previewDots: [
      { x: 0.22, y: 0.26 },
      { x: 0.76, y: 0.66 },
    ],
  },
  {
    id: '1-1-press',
    name: '1-1 Press',
    mode: '2v2',
    style: 'balanced',
    attackBias: 1.08,
    widthSpread: 0.92,
    roles: ['striker', 'support'],
    previewDots: [
      { x: 0.5, y: 0.2 },
      { x: 0.54, y: 0.5 },
    ],
  },
  {
    id: '1-1-counter',
    name: '1-1 Counter',
    mode: '2v2',
    style: 'defense',
    attackBias: 0.85,
    widthSpread: 1.0,
    roles: ['striker', 'keeper'],
    previewDots: [
      { x: 0.5, y: 0.16 },
      { x: 0.5, y: 0.8 },
    ],
  },

  // 1v1 Tactical Styles (3 shapes)
  {
    id: '1-0-attack',
    name: '1-0 Attack',
    mode: '1v1',
    style: 'attack',
    attackBias: 1.25,
    widthSpread: 1.0,
    roles: ['striker'],
    previewDots: [{ x: 0.5, y: 0.22 }],
  },
  {
    id: '1-0-balanced',
    name: '1-0 Balanced',
    mode: '1v1',
    style: 'balanced',
    attackBias: 1.0,
    widthSpread: 1.0,
    roles: ['striker'],
    previewDots: [{ x: 0.5, y: 0.45 }],
  },
  {
    id: '0-1-defense',
    name: '0-1 Defense',
    mode: '1v1',
    style: 'defense',
    attackBias: 0.72,
    widthSpread: 1.0,
    roles: ['striker'],
    previewDots: [{ x: 0.5, y: 0.74 }],
  },
];

export function getFormationsForMode(mode: MatchMode): FormationDefinition[] {
  return TACTICAL_FORMATIONS.filter((f) => f.mode === mode);
}

export function getDefaultFormationForMode(mode: MatchMode): FormationDefinition {
  return getFormationsForMode(mode)[0] ?? TACTICAL_FORMATIONS[0];
}

export function getFormationById(
  id: string | null | undefined,
  mode: MatchMode,
): FormationDefinition {
  const modeFormations = getFormationsForMode(mode);
  if (id) {
    const exact = modeFormations.find((f) => f.id === id);
    if (exact) return exact;
  }
  return modeFormations[0] ?? TACTICAL_FORMATIONS[0];
}
