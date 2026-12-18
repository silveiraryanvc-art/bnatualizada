export type MatchMode = '1v1' | '2v2' | '3v3';
export type AppView = 'tournament' | 'roster';
export type PlayerPosition = 'Rua' | 'Atacante' | 'Meia' | 'Zagueiro' | 'Goleiro';
export type CapStyle = 'forward' | 'backward' | 'none';
export type HairStyle = 'fade' | 'topete-barba' | 'raspado' | 'crespo';
export type ClubLeague = 'Brasil' | 'Europa';
export type ClubPoolOption = 'all' | 'brasil' | 'europa';

export type CountryCode =
  | 'BR'
  | 'AR'
  | 'UY'
  | 'PY'
  | 'CO'
  | 'EC'
  | 'NL'
  | 'FR'
  | 'EN'
  | 'ES'
  | 'PL'
  | 'PT'
  | 'MA'
  | 'US'
  | 'EG'
  | 'NO'
  | 'BE'
  | 'DE'
  | 'EU';

export interface FormationDefinition {
  id: string;
  name: string;
  mode: MatchMode;
  style: 'attack' | 'balanced' | 'defense';
  attackBias: number;
  widthSpread: number;
  roles: Array<'striker' | 'support' | 'keeper'>;
  previewDots: Array<{ x: number; y: number }>;
}

export interface PlayerStats {
  vel: number; // Ritmo / GOL: Elasticidade (40-99)
  chu: number; // Chute / GOL: Manejo (40-99)
  pas: number; // Passe / GOL: Chute (40-99)
  dri: number; // Drible / GOL: Reflexos (40-99)
  def: number; // Defesa / GOL: Velocidade (40-99)
  fis: number; // Físico / GOL: Posicionamento (40-99)
}

export interface PlayerAppearance {
  skinColor: string;
  hairColor: string;
  hairStyle?: HairStyle;
  photoUrl?: string;
  capStyle: CapStyle;
  capColor: string;
  shortsColor: string;
  shoeColor: string;
  heightScale: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  number: number;
  position: PlayerPosition;
  nationality?: CountryCode;
  craqueBonus?: number; // Bônus opcional de craque: 0 a +3 pontos (limite 99)
  stats: PlayerStats;
  appearance: PlayerAppearance;
  bio: string;
}

export interface LegendaryClub {
  id: string;
  name: string;
  shortName: string;
  league: ClubLeague;
  primaryColor: string;
  secondaryColor: string;
}

/* -------------------------------------------------------------------------- */
/* TOURNAMENT TYPES                                                           */
/* -------------------------------------------------------------------------- */

export interface TournamentTeam {
  id: string;
  clubId?: string;
  name: string;
  shortName: string;
  color: string;
  trimColor?: string;
  playerIds: string[];
  isUser: boolean;
}

export interface TournamentMatchGoal {
  playerId: string;
  assistPlayerId?: string;
  teamId: string;
}

export interface TournamentFixture {
  id: string;
  round: number; // 1-indexed
  isFinal?: boolean;
  stageLabel?: string;
  bracketSlot?: number;
  nextFixtureId?: string;
  nextSlotSide?: 'home' | 'away';
  isBye?: boolean;
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  penaltyWinnerTeamId?: string;
  goals: TournamentMatchGoal[];
  ratings: Record<string, number>; // playerId -> match rating
}

export interface TournamentManualStatEntry {
  id: string;
  playerId: string;
  round: number;
  matchLabel: string;
  goals: number;
  assists: number;
}

export interface TournamentPlayerMatchLog {
  id: string;
  source: 'fixture' | 'manual';
  fixtureId?: string;
  manualEntryId?: string;
  round: number;
  matchLabel: string;
  goals: number;
  assists: number;
}

export type TournamentFormat = 'league' | 'knockout';
export type TournamentStage = 'group' | 'final' | 'completed';
export type TournamentVariant = 'legendary';

export interface TournamentState {
  id: string;
  name: string;
  mode: MatchMode;
  format: TournamentFormat;
  variant?: TournamentVariant;
  stage?: TournamentStage;
  championTeamId?: string | null;
  teams: TournamentTeam[];
  fixtures: TournamentFixture[];
  manualStatEntries?: TournamentManualStatEntry[];
  currentRound: number;
  totalRounds: number;
  completed: boolean;
}

export interface TournamentStandingRow {
  teamId: string;
  teamName: string;
  shortName: string;
  color: string;
  isUser: boolean;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: Array<'V' | 'E' | 'D'>;
}

export interface TournamentPlayerLeaderboardRow {
  playerId: string;
  playerName: string;
  teamName: string; // shortName
  teamFullName: string;
  teamId: string;
  teamColor: string;
  teamTrimColor?: string;
  goals: number;
  assists: number;
  matches: number;
  avgRating: number;
  matchLogs: TournamentPlayerMatchLog[];
}
