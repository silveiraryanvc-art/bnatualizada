import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getReadableClubColor, LEGENDARY_CLUBS } from '../game/legendary';
import { getModeTeamSize } from '../game/rules';
import {
  addFixtureToRound,
  addRoundToTournament,
  assignOrSwapDraftPlayer,
  computeAutoTeamCount,
  computeSeasonSummary,
  computeStandings,
  computeTournamentPlayerStats,
  createOrRefreshLeagueFinal,
  createTeamsFromSelectedClubs,
  createTournament,
  getFinalFixture,
  getKnockoutStagesPreview,
  getKnockoutStartPhaseOptions,
  getMaxTeamsForMode,
  getTeamRoundOutcome,
  recordFixtureResult,
  removeDraftPlayer,
  removeRoundFromTournament,
  shuffleKnockoutBracket,
  swapKnockoutRound1Slots,
} from '../game/tournament';
import type {
  ClubLeague,
  MatchMode,
  PlayerProfile,
  TournamentFixture,
  TournamentFormat,
  TournamentMatchGoal,
  TournamentState,
  TournamentTeam,
} from '../game/types';
import arenaHeroBanner from '../assets/images/arena_bn_hero_banner_1797612322624.jpg';
import { ArtilhariaBoard } from './ArtilhariaBoard';
import { AttendancePanel } from './AttendancePanel';
import { BracketDrawModal } from './BracketDrawModal';
import { BracketView } from './BracketView';
import { ClubSquadModal } from './ClubSquadModal';
import { ClubSquadPitchCard } from './ClubSquadPitchCard';
import { FixtureScoreModal } from './FixtureScoreModal';
import {
  CheckMarkIcon,
  CloseCrossIcon,
  ClubShieldBadge,
  CountryFlagIcon,
  LockMiniIcon,
  PlayCleanIcon,
  PlusCleanIcon,
  ResetArcIcon,
  ShuffleCleanIcon,
  SoccerBallMiniIcon,
  TrophyBracketIcon,
} from './GameIcons';
import { SeasonSummaryView } from './SeasonSummaryView';
import { SquadDrawRevealModal } from './SquadDrawRevealModal';

interface TournamentViewProps {
  roster: PlayerProfile[];
  mode: MatchMode;
  tournament: TournamentState | null;
  onChangeMode: (nextMode: MatchMode) => void;
  onUpdateTournament: (next: TournamentState | null) => void;
  onSaveRoster: (nextRoster: PlayerProfile[]) => void;
}

type HubTab = 'summary' | 'primary' | 'fixtures' | 'stats';

const DEFAULT_SELECTED_CLUB_IDS = [
  'flamengo',
  'real-madrid',
  'corinthians',
  'barcelona',
  'palmeiras',
  'psg',
  'liverpool',
  'milan',
];
const ATTENDANCE_STORAGE_KEY = 'arena_bn_attendance_v1';

function fitClubIdsToCount(currentIds: string[], targetCount: number): string[] {
  const safeTarget = Math.max(2, Math.min(LEGENDARY_CLUBS.length, targetCount));
  const unique = currentIds.filter((id, idx, arr) => arr.indexOf(id) === idx);
  if (unique.length >= safeTarget) {
    return unique.slice(0, safeTarget);
  }
  const preferredPool = [
    ...DEFAULT_SELECTED_CLUB_IDS,
    ...LEGENDARY_CLUBS.map((c) => c.id),
  ];
  const next = [...unique];
  for (const id of preferredPool) {
    if (next.length >= safeTarget) break;
    if (!next.includes(id)) next.push(id);
  }
  return next;
}

function loadSavedPresentIds(roster: PlayerProfile[]): string[] {
  const validIds = new Set(roster.map((p) => p.id));
  try {
    const raw = localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id));
      }
    }
  } catch {
    // Fallback to all roster players confirmed
  }
  return roster.map((p) => p.id);
}

export const TournamentView: React.FC<TournamentViewProps> = ({
  roster,
  mode,
  tournament,
  onChangeMode,
  onUpdateTournament,
  onSaveRoster,
}) => {
  /* ------------------------------ Setup State ------------------------------ */
  const [setupFormat, setSetupFormat] = useState<TournamentFormat>('league');
  const [leagueFilter, setLeagueFilter] = useState<'Todos' | ClubLeague>('Todos');
  const [seedCounter, setSeedCounter] = useState(19);
  const [presentPlayerIds, setPresentPlayerIds] = useState<string[]>(() =>
    loadSavedPresentIds(roster),
  );
  const [selectedClubIds, setSelectedClubIds] = useState<string[]>(() => {
    const initialPresent = loadSavedPresentIds(roster);
    const autoCount = computeAutoTeamCount(initialPresent.length, mode, 'all');
    return fitClubIdsToCount(DEFAULT_SELECTED_CLUB_IDS, autoCount);
  });
  const [userClubId, setUserClubId] = useState<string>(DEFAULT_SELECTED_CLUB_IDS[0]);
  const [draftTeams, setDraftTeams] = useState<TournamentTeam[]>(() => {
    const initialPresentSet = new Set(loadSavedPresentIds(roster));
    const initialPresentRoster = roster.filter((p) => initialPresentSet.has(p.id));
    const autoCount = computeAutoTeamCount(initialPresentRoster.length, mode, 'all');
    const initialClubs = fitClubIdsToCount(DEFAULT_SELECTED_CLUB_IDS, autoCount);
    return createTeamsFromSelectedClubs(
      initialClubs,
      initialPresentRoster,
      mode,
      19,
      initialClubs[0] ?? '',
    );
  });
  // Dedicated Club Squad Picker modal state
  const [squadModalState, setSquadModalState] = useState<{
    teamId: string;
    replacePlayerId?: string;
  } | null>(null);
  // Dramatic rapid "Sortear Elenco" reveal overlay
  const [drawRevealTeams, setDrawRevealTeams] = useState<TournamentTeam[] | null>(null);

  const lastSyncedModeRef = useRef<MatchMode>(mode);

  /* ----------------------------- Active Hub State ---------------------------- */
  const [activeTab, setActiveTab] = useState<HubTab>('primary');
  const [selectedRoundFilter, setSelectedRoundFilter] = useState<'overall' | number>('overall');
  const [editingFixtureId, setEditingFixtureId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [bracketDrawSession, setBracketDrawSession] = useState<number | null>(null);

  // Inline "Adicionar Jogo" state inside Rodadas & Jogos
  const [addingToRound, setAddingToRound] = useState<number | null>(null);
  const [newHomeTeamId, setNewHomeTeamId] = useState<string>('');
  const [newAwayTeamId, setNewAwayTeamId] = useState<string>('');

  const rosterMap = useMemo(() => {
    const m = new Map<string, PlayerProfile>();
    for (const p of roster) m.set(p.id, p);
    return m;
  }, [roster]);

  const presentIdSet = useMemo(() => new Set(presentPlayerIds), [presentPlayerIds]);

  const presentRoster = useMemo(
    () => roster.filter((p) => presentIdSet.has(p.id)),
    [roster, presentIdSet],
  );

  const persistPresentIds = (nextIds: string[]) => {
    setPresentPlayerIds(nextIds);
    try {
      localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(nextIds));
    } catch {
      // Ignore storage quota errors
    }
  };

  const maxTeams = useMemo(
    () => Math.max(2, getMaxTeamsForMode(presentRoster.length, mode, 'all')),
    [presentRoster.length, mode],
  );
  const autoTeamCount = useMemo(
    () => computeAutoTeamCount(presentRoster.length, mode, 'all'),
    [presentRoster.length, mode],
  );
  const teamSize = getModeTeamSize(mode);

  const visibleCatalogClubs = useMemo(() => {
    if (leagueFilter === 'Todos') return LEGENDARY_CLUBS;
    return LEGENDARY_CLUBS.filter((c) => c.league === leagueFilter);
  }, [leagueFilter]);

  const brasilCount = useMemo(
    () => LEGENDARY_CLUBS.filter((c) => c.league === 'Brasil').length,
    [],
  );
  const europaCount = useMemo(
    () => LEGENDARY_CLUBS.filter((c) => c.league === 'Europa').length,
    [],
  );

  // Sync attendance & draft teams if players are deleted from Elenco
  useEffect(() => {
    if (tournament) return;
    const validRosterIds = new Set(roster.map((p) => p.id));
    setPresentPlayerIds((prev) => {
      const cleaned = prev.filter((id) => validRosterIds.has(id));
      if (cleaned.length !== prev.length) {
        try {
          localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(cleaned));
        } catch {
          // Ignore storage errors
        }
        return cleaned;
      }
      return prev;
    });
    setDraftTeams((prev) =>
      prev.map((t) => ({
        ...t,
        playerIds: t.playerIds.filter((pid) => validRosterIds.has(pid)),
      })),
    );
  }, [roster, tournament]);

  const rebuildDraftTeams = (
    nextClubIds: string[],
    nextMode: MatchMode,
    nextSeed: number,
    preferredUserClubId: string,
    sourceRoster: PlayerProfile[] = presentRoster,
  ): TournamentTeam[] => {
    const resolvedUser = nextClubIds.includes(preferredUserClubId)
      ? preferredUserClubId
      : nextClubIds[0] ?? '';
    const built = createTeamsFromSelectedClubs(
      nextClubIds,
      sourceRoster,
      nextMode,
      nextSeed,
      resolvedUser,
    );
    setSelectedClubIds(nextClubIds);
    setUserClubId(resolvedUser);
    setDraftTeams(built);
    setSquadModalState(null);
    return built;
  };

  const applyAttendanceChange = (nextIds: string[]) => {
    persistPresentIds(nextIds);
    const nextSet = new Set(nextIds);
    const nextPresent = roster.filter((p) => nextSet.has(p.id));
    const nextAutoCount = computeAutoTeamCount(nextPresent.length, mode, 'all');
    const nextClubIds = fitClubIdsToCount(selectedClubIds, nextAutoCount);
    rebuildDraftTeams(nextClubIds, mode, seedCounter, userClubId, nextPresent);
  };

  const handleToggleAttendance = (playerId: string) => {
    const exists = presentIdSet.has(playerId);
    const nextIds = exists
      ? presentPlayerIds.filter((id) => id !== playerId)
      : [...presentPlayerIds, playerId];
    applyAttendanceChange(nextIds);
  };

  const handleSetAllAttendance = (present: boolean) => {
    const nextIds = present ? roster.map((p) => p.id) : [];
    applyAttendanceChange(nextIds);
  };

  const handleQuickAddFriend = (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed) return;
    const maxNum = roster.reduce((m, p) => Math.max(m, p.number), 0);
    const newPlayer: PlayerProfile = {
      id: `friend-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      number: Math.min(99, maxNum + 1),
      nationality: 'BR',
      position: 'Rua',
      craqueBonus: 0,
      bio: 'Convidado da pelada',
      stats: {
        vel: 75,
        chu: 75,
        pas: 75,
        dri: 75,
        def: 75,
        fis: 75,
      },
      appearance: {
        skinColor: '#C88F60',
        hairColor: '#181513',
        hairStyle: 'fade',
        capStyle: 'none',
        capColor: '#1CE86B',
        shortsColor: '#181C24',
        shoeColor: '#FFFFFF',
        heightScale: 1,
      },
    };
    // Enters roster in OFF state (not added to presentPlayerIds) so user toggles ON when ready
    onSaveRoster([...roster, newPlayer]);
  };

  useEffect(() => {
    if (tournament) return;
    if (lastSyncedModeRef.current !== mode) {
      lastSyncedModeRef.current = mode;
      const nextSeed = seedCounter + 3;
      setSeedCounter(nextSeed);
      const nextAutoCount = computeAutoTeamCount(presentRoster.length, mode, 'all');
      const fittedClubs = fitClubIdsToCount(selectedClubIds, nextAutoCount);
      setSelectedClubIds(fittedClubs);
      setDraftTeams(
        createTeamsFromSelectedClubs(fittedClubs, presentRoster, mode, nextSeed, userClubId),
      );
      setSquadModalState(null);
    }
  }, [mode, tournament, presentRoster, selectedClubIds, userClubId, seedCounter]);

  const handleModeSwitch = (nextMode: MatchMode) => {
    lastSyncedModeRef.current = nextMode;
    onChangeMode(nextMode);
    const nextSeed = seedCounter + 7;
    setSeedCounter(nextSeed);
    const nextAutoCount = computeAutoTeamCount(presentRoster.length, nextMode, 'all');
    const fittedClubs = fitClubIdsToCount(selectedClubIds, nextAutoCount);
    rebuildDraftTeams(fittedClubs, nextMode, nextSeed, userClubId);
  };

  const handleToggleClubSelection = (clubId: string) => {
    const exists = selectedClubIds.includes(clubId);
    const targetCap = setupFormat === 'knockout' ? maxTeams : autoTeamCount;
    let nextIds: string[];
    if (exists) {
      if (selectedClubIds.length <= 2) return;
      nextIds = selectedClubIds.filter((id) => id !== clubId);
    } else if (selectedClubIds.length < targetCap) {
      nextIds = [...selectedClubIds, clubId];
    } else {
      // Smoothly swap out the last selected club when tapping a new club at automatic team count
      nextIds = [...selectedClubIds.slice(0, Math.max(1, targetCap - 1)), clubId];
    }
    const nextSeed = seedCounter + 5;
    setSeedCounter(nextSeed);
    rebuildDraftTeams(nextIds, mode, nextSeed, userClubId);
  };

  const handleAdjustTeamCount = (targetCount: number) => {
    const clamped = Math.max(2, Math.min(maxTeams, targetCount));
    if (clamped === selectedClubIds.length) return;
    const nextIds = fitClubIdsToCount(selectedClubIds, clamped);
    const nextSeed = seedCounter + 9;
    setSeedCounter(nextSeed);
    rebuildDraftTeams(nextIds, mode, nextSeed, userClubId);
  };

  const handleRandomizeClubs = () => {
    const nextSeed = seedCounter + 17;
    setSeedCounter(nextSeed);
    const pool = [...LEGENDARY_CLUBS];
    let s = nextSeed * 97 + 13;
    for (let i = pool.length - 1; i > 0; i--) {
      s = (s * 48271) % 2147483647;
      const j = s % (i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const count = Math.max(
      2,
      Math.min(setupFormat === 'knockout' ? selectedClubIds.length : autoTeamCount, maxTeams),
    );
    const nextIds = pool.slice(0, count).map((c) => c.id);
    rebuildDraftTeams(nextIds, mode, nextSeed, nextIds[0]);
  };

  const handleReshufflePlayers = () => {
    const nextSeed = seedCounter + 13;
    setSeedCounter(nextSeed);
    const drawn = rebuildDraftTeams(selectedClubIds, mode, nextSeed, userClubId);
    if (drawn.length > 0) {
      setDrawRevealTeams(drawn);
    }
  };

  const handleRemovePlayerFromClub = (teamId: string, playerId: string) => {
    setDraftTeams((prev) => removeDraftPlayer(prev, teamId, playerId));
  };

  const handleAssignOrSwapPlayer = (
    targetTeamId: string,
    incomingPlayerId: string,
    replacePlayerId?: string,
  ) => {
    setDraftTeams((prev) =>
      assignOrSwapDraftPlayer(prev, targetTeamId, incomingPlayerId, teamSize, replacePlayerId),
    );
  };

  const knockoutStagesPreview = useMemo(
    () => getKnockoutStagesPreview(selectedClubIds.length),
    [selectedClubIds.length],
  );

  const knockoutStartPhaseOptions = useMemo(
    () => getKnockoutStartPhaseOptions(maxTeams),
    [maxTeams],
  );

  const emptyDraftTeams = useMemo(
    () => draftTeams.filter((t) => t.playerIds.length === 0),
    [draftTeams],
  );

  const canStartTournament =
    presentRoster.length >= 2 && draftTeams.length >= 2 && emptyDraftTeams.length === 0;

  const handleStartTournament = () => {
    if (!canStartTournament) return;
    const defaultTitle = setupFormat === 'knockout' ? 'Copa Mata-Mata' : 'Torneio Arena BN';
    const created = createTournament(defaultTitle, mode, draftTeams, setupFormat);
    setActiveTab('primary');
    setSelectedRoundFilter('overall');
    setConfirmReset(false);
    setAddingToRound(null);
    setSquadModalState(null);
    setDrawRevealTeams(null);
    onUpdateTournament(created);
  };

  /* --------------------------- Active Hub Helpers -------------------------- */
  const teamMap = useMemo(() => {
    const m = new Map<string, TournamentTeam>();
    if (tournament) {
      for (const t of tournament.teams) m.set(t.id, t);
    }
    return m;
  }, [tournament]);

  const standings = useMemo(() => {
    if (!tournament || tournament.format === 'knockout') return [];
    if (selectedRoundFilter === 'overall') {
      return computeStandings(tournament, undefined, true);
    }
    return computeStandings(tournament, selectedRoundFilter, true);
  }, [tournament, selectedRoundFilter]);

  const playerStats = useMemo(() => {
    if (!tournament) return [];
    return computeTournamentPlayerStats(tournament, roster);
  }, [tournament, roster]);

  const finalFixture = useMemo(
    () => (tournament ? getFinalFixture(tournament) : null),
    [tournament],
  );

  const championTeam = useMemo(() => {
    if (!tournament?.championTeamId) return null;
    return teamMap.get(tournament.championTeamId) ?? null;
  }, [tournament, teamMap]);

  const seasonSummary = useMemo(() => {
    if (!tournament) return null;
    return computeSeasonSummary(tournament, roster);
  }, [tournament, roster]);

  const allRoundsList = useMemo(() => {
    if (!tournament) return [] as Array<{ round: number; label: string; fixtures: TournamentFixture[] }>;
    if (tournament.format === 'knockout') {
      const list: Array<{ round: number; label: string; fixtures: TournamentFixture[] }> = [];
      for (let r = 1; r <= tournament.totalRounds; r++) {
        const fxs = tournament.fixtures
          .filter((f) => f.round === r && !f.isBye)
          .sort((a, b) => (a.bracketSlot ?? 0) - (b.bracketSlot ?? 0));
        if (fxs.length > 0) {
          list.push({
            round: r,
            label: fxs[0].stageLabel ?? `Fase ${r}`,
            fixtures: fxs,
          });
        }
      }
      return list;
    }

    const groupFixtures = tournament.fixtures.filter((f) => !f.isFinal);
    const count = Math.max(
      1,
      tournament.totalRounds,
      groupFixtures.reduce((m, f) => Math.max(m, f.round), 1),
    );
    const list: Array<{ round: number; label: string; fixtures: TournamentFixture[] }> = [];
    for (let r = 1; r <= count; r++) {
      list.push({
        round: r,
        label: `Rodada ${r}`,
        fixtures: groupFixtures.filter((f) => f.round === r),
      });
    }
    return list;
  }, [tournament]);

  const hasAnyGroupMatchPlayed = useMemo(() => {
    if (!tournament || tournament.format !== 'league') return false;
    return tournament.fixtures.some((f) => !f.isFinal && f.played);
  }, [tournament]);

  const editingFixture = useMemo(() => {
    if (!tournament || !editingFixtureId) return null;
    return tournament.fixtures.find((f) => f.id === editingFixtureId) ?? null;
  }, [tournament, editingFixtureId]);

  const handleSaveFixtureScore = (result: {
    homeGoals: number;
    awayGoals: number;
    goals: TournamentMatchGoal[];
    penaltyWinnerTeamId?: string;
  }) => {
    if (!tournament || !editingFixture) return;
    const wasCompleted = Boolean(tournament.completed && tournament.championTeamId);
    const updated = recordFixtureResult(tournament, editingFixture.id, result);
    onUpdateTournament(updated);
    setEditingFixtureId(null);

    if (!wasCompleted && updated.completed && updated.championTeamId) {
      setActiveTab('summary');
      document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleTriggerBracketDraw = () => {
    if (!tournament || tournament.format !== 'knockout') return;
    const prevOrder = tournament.teams.map((t) => t.id).join(',');
    const seed = (Date.now() % 100000) + ((bracketDrawSession ?? 0) + 1) * 37;
    let shuffled = shuffleKnockoutBracket(tournament, seed);
    if (
      tournament.teams.length >= 3 &&
      shuffled.teams.map((t) => t.id).join(',') === prevOrder
    ) {
      shuffled = shuffleKnockoutBracket(tournament, seed + 173);
    }
    onUpdateTournament(shuffled);
    setBracketDrawSession((prev) => (prev ?? 0) + 1);
  };

  const openAddMatchForm = (roundNum: number) => {
    if (!tournament) return;
    if (addingToRound === roundNum) {
      setAddingToRound(null);
      return;
    }
    setAddingToRound(roundNum);
    setNewHomeTeamId(tournament.teams[0]?.id ?? '');
    setNewAwayTeamId(tournament.teams[1]?.id ?? '');
  };

  const handleConfirmAddMatch = (roundNum: number) => {
    if (!tournament || !newHomeTeamId || !newAwayTeamId || newHomeTeamId === newAwayTeamId) return;
    const updated = addFixtureToRound(tournament, roundNum, newHomeTeamId, newAwayTeamId);
    onUpdateTournament(updated);
    setAddingToRound(null);
  };

  const getTeamScorers = (
    fixture: TournamentFixture,
    teamId: string,
  ): Array<{ playerId: string; name: string; count: number }> => {
    if (!fixture.played || fixture.goals.length === 0 || !teamId) return [];
    const grouped = new Map<string, { playerId: string; name: string; count: number }>();
    for (const g of fixture.goals) {
      if (g.teamId !== teamId) continue;
      const existing = grouped.get(g.playerId);
      if (existing) {
        existing.count += 1;
      } else {
        grouped.set(g.playerId, {
          playerId: g.playerId,
          name: rosterMap.get(g.playerId)?.name ?? 'Jogador',
          count: 1,
        });
      }
    }
    return Array.from(grouped.values());
  };

  const renderTeamScorers = (
    scorers: Array<{ playerId: string; name: string; count: number }>,
    testId: string,
  ) => {
    if (scorers.length === 0) return null;
    return (
      <div
        data-testid={testId}
        className="mt-1 flex w-full flex-col items-center gap-0.5"
      >
        {scorers.map((scorer) => (
          <div
            key={scorer.playerId}
            className="inline-flex max-w-full flex-wrap items-center justify-center gap-1 text-[11px] leading-tight text-[#C6CFD9]"
          >
            <span className="max-w-full truncate font-medium">{scorer.name}</span>
            <span
              className="inline-flex shrink-0 flex-wrap items-center gap-0.5 text-[#1CE86B]"
              aria-label={`${scorer.count} ${scorer.count === 1 ? 'gol' : 'gols'}`}
            >
              {Array.from({ length: scorer.count }).map((_, ballIdx) => (
                <SoccerBallMiniIcon
                  key={ballIdx}
                  className="h-3.5 w-3.5 shrink-0"
                />
              ))}
            </span>
          </div>
        ))}
      </div>
    );
  };

  /* ========================================================================= */
  /* RENDER 1: TOURNAMENT SETUP (Tabela / Chaveamento + Brasil & Europa Clubs) */
  /* ========================================================================= */
  if (!tournament) {
    return (
      <section
        data-testid="tournament-setup-view"
        aria-label="Configurar Torneio"
        className="mx-auto flex w-full max-w-5xl flex-col gap-5 sm:gap-6"
      >
        {/* Cinematic Floodlit Arena Hero Banner */}
        <div
          data-testid="setup-hero-banner"
          className="relative overflow-hidden rounded-3xl border border-white/[0.1] bg-[#080C14] shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
        >
          <img
            src={arenaHeroBanner}
            alt="Campo de futebol Society iluminado à noite na Arena BN"
            className="absolute inset-0 h-full w-full object-cover object-[center_72%]"
          />
          {/* Deep Left & Bottom Broadcast Gradient Scrim for AAA Text Contrast */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#060A11]/92 via-[#060A11]/62 to-[#060A11]/12"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#060A11]/85 via-transparent to-transparent"
          />

          <div className="relative z-10 flex min-h-[190px] flex-col justify-between gap-5 p-5 sm:min-h-[228px] sm:flex-row sm:items-end sm:p-8">
            <div className="flex max-w-xl flex-col gap-2">
              <div className="inline-flex w-fit items-center gap-2 font-mono-num text-xs font-bold tracking-[0.14em] text-[#1CE86B] uppercase">
                <TrophyBracketIcon className="h-4 w-4" />
                <span>Arena BN · Dia de Pelada</span>
              </div>
              <h1 className="font-display text-[30px] font-black leading-[1.02] tracking-tight text-white uppercase drop-shadow-[0_2px_16px_rgba(0,0,0,0.65)] sm:text-[42px]">
                Monte o Torneio
              </h1>
              <p className="font-mono-num text-[13px] font-medium text-[#D6DFE9] sm:text-sm">
                {presentRoster.length} confirmados · {selectedClubIds.length} clubes ·{' '}
                {mode.toUpperCase()}
              </p>
            </div>

            <button
              type="button"
              data-testid="start-tournament-btn"
              disabled={!canStartTournament}
              onClick={handleStartTournament}
              className={`flex min-h-[50px] w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 font-display text-[15px] font-extrabold tracking-[0.04em] uppercase whitespace-nowrap transition-transform active:scale-[0.98] sm:w-auto sm:px-7 ${
                canStartTournament
                  ? 'btn-emerald shadow-[0_10px_28px_rgba(28,232,107,0.38)]'
                  : 'cursor-not-allowed bg-[#1A2029]/90 text-[#6B7A72]'
              }`}
            >
              <PlayCleanIcon className="h-4 w-4" />
              Iniciar Campeonato
            </button>
          </div>
        </div>

        {/* Clean 2-Column Configuration Bar: Modo & Formato (Teams auto-computed from ON players) */}
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4 sm:grid-cols-2 sm:gap-5 sm:p-5">
          {/* Sistema: Tabela (+ Final) vs Chaveamento (Mata-Mata) */}
          <div className="flex flex-col gap-2">
            <span className="font-display text-xs font-bold tracking-[0.08em] text-[#9AA4B2] uppercase">
              Modo
            </span>
            <div className="inline-flex h-12 items-center gap-1 rounded-xl border border-white/[0.07] bg-[#0D1015] p-1">
              <button
                type="button"
                data-testid="setup-format-league"
                onClick={() => setSetupFormat('league')}
                className={`h-full flex-1 cursor-pointer rounded-lg px-3.5 text-[13px] font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                  setupFormat === 'league'
                    ? 'border border-[#1CE86B]/60 bg-[#0A2518] text-[#1CE86B]'
                    : 'text-[#9AA4B2] hover:text-white'
                }`}
              >
                Tabela
              </button>
              <button
                type="button"
                data-testid="setup-format-knockout"
                onClick={() => setSetupFormat('knockout')}
                className={`h-full flex-1 cursor-pointer rounded-lg px-3.5 text-[13px] font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                  setupFormat === 'knockout'
                    ? 'border border-[#1CE86B]/60 bg-[#0A2518] text-[#1CE86B]'
                    : 'text-[#9AA4B2] hover:text-white'
                }`}
              >
                Chaveamento
              </button>
            </div>
          </div>

          {/* Formato: 1v1 | 2v2 | 3v3 */}
          <div className="flex flex-col gap-2">
            <span className="font-display text-xs font-bold tracking-[0.08em] text-[#9AA4B2] uppercase">
              Formato
            </span>
            <div className="inline-flex h-12 items-center gap-1 rounded-xl border border-white/[0.07] bg-[#0D1015] p-1">
              {(['1v1', '2v2', '3v3'] as MatchMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`setup-mode-${m}`}
                  onClick={() => handleModeSwitch(m)}
                  className={`h-full flex-1 cursor-pointer rounded-lg px-3 font-mono-num text-[13px] font-bold transition-colors whitespace-nowrap sm:text-sm ${
                    mode === m
                      ? 'border border-[#1CE86B]/60 bg-[#0A2518] text-[#1CE86B]'
                      : 'text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Knockout Starting Phase Selector (Final / Semifinal / Quartas / Oitavas) */}
          {setupFormat === 'knockout' && (
            <div
              data-testid="knockout-phase-selector"
              className="flex flex-col gap-3 border-t border-white/[0.07] pt-4 sm:col-span-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-xs font-bold tracking-[0.08em] text-[#F5B31A] uppercase">
                  Começar a partir de
                </span>
                <span
                  data-testid="knockout-stages-preview"
                  className="font-mono-num text-xs text-[#9AA4B2]"
                >
                  {knockoutStagesPreview.join(' → ')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {knockoutStartPhaseOptions.map((phase) => {
                  const isActive =
                    selectedClubIds.length >= phase.minClubs &&
                    selectedClubIds.length <= phase.maxClubs;
                  return (
                    <button
                      key={phase.id}
                      type="button"
                      data-testid={`knockout-phase-${phase.id}`}
                      disabled={!phase.enabled}
                      onClick={() => handleAdjustTeamCount(phase.targetClubs)}
                      className={`flex min-h-[46px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                        isActive
                          ? 'border-[#F5B31A] bg-[#261D0B] text-[#FDE68A]'
                          : 'border-white/[0.08] bg-[#0D1015] text-[#C6CFD9] hover:border-[#F5B31A]/45 hover:text-white'
                      }`}
                    >
                      <span>{phase.label}</span>
                      <span className="font-mono-num text-[11px] opacity-85">
                        {phase.targetClubs} {phase.targetClubs === 1 ? 'time' : 'times'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Lista de Presença (Cartinhas + ON/OFF + Chegou um amigo novo?) */}
        <AttendancePanel
          roster={roster}
          presentIds={presentIdSet}
          autoTeamCount={autoTeamCount}
          onTogglePlayer={handleToggleAttendance}
          onSetAll={handleSetAllAttendance}
          onQuickAddFriend={handleQuickAddFriend}
        />

        {/* Direct Interactive Club Selector — Brasil & Europa */}
        <div
          data-testid="club-selector-panel"
          className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4 sm:p-6"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg font-extrabold tracking-[0.03em] text-[#F4F6F9] uppercase sm:text-xl">
                Brasil & Europa
              </h2>
              <span className="rounded-full border border-[#1CE86B]/35 bg-[#0A2518] px-3 py-1 font-mono-num text-xs font-bold text-[#1CE86B]">
                {selectedClubIds.length} {selectedClubIds.length === 1 ? 'clube' : 'clubes'}
              </span>
            </div>

            <div className="street-scroll flex items-center gap-2 overflow-x-auto pb-0.5">
              {(
                [
                  ['Todos', `Todos (${LEGENDARY_CLUBS.length})`],
                  ['Brasil', `Brasil (${brasilCount})`],
                  ['Europa', `Europa (${europaCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  data-testid={`catalog-filter-${key.toLowerCase()}`}
                  onClick={() => setLeagueFilter(key)}
                  className={`inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                    leagueFilter === key
                      ? 'border border-[#1CE86B]/50 bg-[#0A2518] text-[#1CE86B]'
                      : 'border border-white/[0.08] bg-[#0D1015] text-[#9AA4B2] hover:text-white'
                  }`}
                >
                  {key === 'Brasil' && <CountryFlagIcon code="BR" size="xs" />}
                  {key === 'Europa' && <CountryFlagIcon code="EU" size="xs" />}
                  <span>{label}</span>
                </button>
              ))}

              <button
                type="button"
                data-testid="randomize-clubs-btn"
                onClick={handleRandomizeClubs}
                className="btn-carbon inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold whitespace-nowrap"
              >
                <ShuffleCleanIcon className="h-4 w-4 text-[#1CE86B]" />
                Sortear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7">
            {visibleCatalogClubs.map((club) => {
              const isSelected = selectedClubIds.includes(club.id);
              const readableColor = getReadableClubColor(club.primaryColor, club.secondaryColor);
              return (
                <button
                  key={club.id}
                  type="button"
                  data-testid={`catalog-club-${club.id}`}
                  aria-pressed={isSelected}
                  onClick={() => handleToggleClubSelection(club.id)}
                  className={`relative flex min-h-[88px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border p-2.5 text-center transition-all active:scale-[0.97] ${
                    isSelected
                      ? 'border-[#1CE86B] bg-[#0A2518] shadow-[0_0_16px_rgba(28,232,107,0.14)]'
                      : 'border-white/[0.08] bg-[#0D1015] hover:border-white/25 hover:bg-[#161B23]'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#1CE86B] text-[#06130B]">
                      <CheckMarkIcon className="h-3 w-3" />
                    </span>
                  )}
                  <ClubShieldBadge
                    shortName={club.shortName}
                    clubName={club.name}
                    color={club.primaryColor}
                    size="sm"
                  />
                  <span
                    className="w-full truncate font-display text-xs font-bold leading-tight"
                    style={{ color: isSelected ? readableColor : '#CFD7E2' }}
                  >
                    {club.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Clubs & Distinct-Color Squad Management */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <h2 className="font-display text-lg font-extrabold tracking-[0.03em] text-[#F4F6F9] uppercase sm:text-xl">
            Times & Jogadores
          </h2>

          <button
            type="button"
            data-testid="reshuffle-teams-btn"
            onClick={handleReshufflePlayers}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#1CE86B]/50 bg-[#0A2518] px-4 text-[13px] font-bold text-[#1CE86B] transition-colors hover:bg-[#1CE86B] hover:text-[#06130B] whitespace-nowrap"
          >
            <ShuffleCleanIcon className="h-4 w-4" />
            Sortear Elenco
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {draftTeams.map((team) => (
            <ClubSquadPitchCard
              key={team.id}
              team={team}
              teamSize={teamSize}
              rosterMap={rosterMap}
              canRemoveClub={selectedClubIds.length > 2 && Boolean(team.clubId)}
              onClickPlayerCard={(pid) =>
                setSquadModalState({ teamId: team.id, replacePlayerId: pid })
              }
              onClickAddSlot={() => setSquadModalState({ teamId: team.id })}
              onRemoveClub={
                team.clubId ? () => handleToggleClubSelection(team.clubId!) : undefined
              }
            />
          ))}
        </div>

        {/* Clear Inline Validation Notice if Too Few Players Are ON or Any Club Has 0 Players */}
        {presentRoster.length < 2 ? (
          <div
            data-testid="attendance-min-warning"
            className="rounded-xl border border-[#F5B400]/45 bg-[#251E0A] px-4 py-3 text-xs font-medium text-[#FDE68A]"
          >
            Ligue pelo menos <strong className="text-white">2 jogadores em ON</strong> na lista de
            presença acima para montar os times.
          </div>
        ) : (
          emptyDraftTeams.length > 0 && (
            <div
              data-testid="empty-clubs-warning"
              className="rounded-xl border border-[#F87171]/40 bg-[#261216] px-4 py-3 text-xs font-medium text-[#FCA5A5]"
            >
              Adicione pelo menos 1 jogador em:{' '}
              <strong className="text-white">
                {emptyDraftTeams.map((t) => t.name).join(', ')}
              </strong>
            </div>
          )
        )}

        {/* Mobile Primary CTA */}
        <div className="pt-1 sm:hidden">
          <button
            type="button"
            data-testid="start-tournament-btn-mobile"
            disabled={!canStartTournament}
            onClick={handleStartTournament}
            className={`flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 font-display text-sm font-bold tracking-[0.04em] uppercase ${
              canStartTournament
                ? 'btn-emerald'
                : 'cursor-not-allowed bg-[#1A2029] text-[#5B6961]'
            }`}
          >
            <PlayCleanIcon className="h-4 w-4" />
            Iniciar Campeonato
          </button>
        </div>

        {/* Dedicated Club Squad Manager Modal / Bottom Sheet (Only Confirmed ON Players) */}
        {squadModalState &&
          draftTeams.find((t) => t.id === squadModalState.teamId) && (
            <ClubSquadModal
              team={draftTeams.find((t) => t.id === squadModalState.teamId)!}
              allTeams={draftTeams}
              roster={presentRoster}
              teamSize={teamSize}
              initialReplacePlayerId={squadModalState.replacePlayerId}
              onAssignOrSwap={(incomingId, replaceId) =>
                handleAssignOrSwapPlayer(squadModalState.teamId, incomingId, replaceId)
              }
              onRemovePlayer={(playerId) =>
                handleRemovePlayerFromClub(squadModalState.teamId, playerId)
              }
              onClose={() => setSquadModalState(null)}
            />
          )}

        {/* High-Impact Fast Squad Draw Reveal Animation */}
        {drawRevealTeams && (
          <SquadDrawRevealModal
            teams={drawRevealTeams}
            rosterMap={rosterMap}
            onFinish={() => setDrawRevealTeams(null)}
          />
        )}
      </section>
    );
  }

  /* ========================================================================= */
  /* RENDER 2: ACTIVE TOURNAMENT HUB (Tabela + Final OR Chaveamento Mata-Mata) */
  /* ========================================================================= */
  const isKnockout = tournament.format === 'knockout';
  const hasSeasonSummary = Boolean(seasonSummary?.completed);
  const effectiveTab: HubTab =
    activeTab === 'summary' && !hasSeasonSummary ? 'primary' : activeTab;

  const handleSelectHubTab = (tabKey: HubTab) => {
    setActiveTab(tabKey);
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hubTabs: Array<{
    key: HubTab;
    testId: string;
    mobileLabel: string;
    desktopLabel: string;
    isSummary?: boolean;
  }> = [
    ...(hasSeasonSummary
      ? [
          {
            key: 'summary' as HubTab,
            testId: 'tourney-tab-summary',
            mobileLabel: 'Resumo',
            desktopLabel: 'Resumo',
            isSummary: true,
          },
        ]
      : []),
    {
      key: 'primary',
      testId: `tourney-tab-${isKnockout ? 'bracket' : 'table'}`,
      mobileLabel: isKnockout ? 'Chave' : hasSeasonSummary ? 'Tabela' : 'Classificação',
      desktopLabel: isKnockout ? 'Chaveamento' : 'Classificação',
    },
    {
      key: 'fixtures',
      testId: 'tourney-tab-fixtures',
      mobileLabel: isKnockout ? 'Jogos' : 'Rodadas',
      desktopLabel: isKnockout ? 'Jogos' : 'Rodadas & Jogos',
    },
    {
      key: 'stats',
      testId: 'tourney-tab-stats',
      mobileLabel: hasSeasonSummary ? 'Gols' : 'Artilharia',
      desktopLabel: 'Artilharia',
    },
  ];

  const renderFinalCard = (fx: TournamentFixture) => {
    const home = teamMap.get(fx.homeTeamId);
    const away = teamMap.get(fx.awayTeamId);
    if (!home || !away) return null;
    const homeColor = getReadableClubColor(home.color, home.trimColor);
    const awayColor = getReadableClubColor(away.color, away.trimColor);
    const homeScorers = getTeamScorers(fx, fx.homeTeamId);
    const awayScorers = getTeamScorers(fx, fx.awayTeamId);

    return (
      <div
        data-testid="grand-final-card"
        className="flex flex-col gap-4 rounded-2xl border border-[#D9F928]/45 bg-gradient-to-b from-[#171C13] to-[#12161E] p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrophyBracketIcon className="h-4 w-4 shrink-0 text-[#D9F928]" />
            <span className="font-display text-[15px] font-extrabold tracking-[0.05em] text-[#D9F928] uppercase sm:text-base">
              Rodada da Final · 1º × 2º
            </span>
          </div>
          <button
            type="button"
            data-testid="open-grand-final-btn"
            onClick={() => setEditingFixtureId(fx.id)}
            className="btn-emerald min-h-[42px] cursor-pointer rounded-xl px-4 text-[13px] font-extrabold uppercase whitespace-nowrap"
          >
            {fx.played ? 'Editar' : 'Lançar Placar'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setEditingFixtureId(fx.id)}
          className="grid w-full cursor-pointer grid-cols-[1fr_auto_1fr] items-start gap-3 py-1 text-center sm:gap-5"
        >
          <div className="flex flex-col items-center gap-2 min-w-0">
            <ClubShieldBadge
              shortName={home.shortName}
              clubName={home.name}
              color={home.color}
              size="md"
            />
            <span className="rounded-full bg-[#FACC15]/15 px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-[0.06em] text-[#FACC15] uppercase">
              1º Lugar
            </span>
            <span
              className="max-w-full truncate font-display text-[15px] font-extrabold uppercase sm:text-lg"
              style={{ color: homeColor }}
            >
              {home.name}
            </span>
            {renderTeamScorers(homeScorers, `home-scorers-${fx.id}`)}
          </div>

          {fx.played ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <div className="flex items-center gap-2 rounded-xl border border-[#D9F928]/40 bg-[#0D1015] px-4 py-2 font-mono-num text-xl font-extrabold text-[#F4F6F9] sm:text-2xl">
                <span>{fx.homeGoals}</span>
                <span className="text-xs text-[#6B7685]">×</span>
                <span>{fx.awayGoals}</span>
              </div>
              {fx.penaltyWinnerTeamId && (
                <span className="font-mono-num text-[11px] font-bold text-[#FDE047] uppercase">
                  Pênaltis: {teamMap.get(fx.penaltyWinnerTeamId)?.shortName}
                </span>
              )}
            </div>
          ) : (
            <div className="mt-2 flex h-12 w-12 items-center justify-center rounded-full border border-[#D9F928]/40 bg-[#1B2012] font-mono-num text-xs font-extrabold text-[#D9F928]">
              VS
            </div>
          )}

          <div className="flex flex-col items-center gap-2 min-w-0">
            <ClubShieldBadge
              shortName={away.shortName}
              clubName={away.name}
              color={away.color}
              size="md"
            />
            <span className="rounded-full bg-[#1CE86B]/15 px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-[0.06em] text-[#1CE86B] uppercase">
              2º Lugar
            </span>
            <span
              className="max-w-full truncate font-display text-[15px] font-extrabold uppercase sm:text-lg"
              style={{ color: awayColor }}
            >
              {away.name}
            </span>
            {renderTeamScorers(awayScorers, `away-scorers-${fx.id}`)}
          </div>
        </button>
      </div>
    );
  };

  return (
    <section
      data-testid="tournament-hub-view"
      aria-label="Campeonato Ativo"
      className="mx-auto flex w-full max-w-5xl flex-col gap-5 sm:gap-6"
    >
      {/* Sticky Tournament Bar (Header + Tabs follow user smoothly while scrolling) */}
      <div
        data-testid="tournament-sticky-bar"
        className="sticky -top-5 z-20 -mx-4 -mt-5 flex flex-col gap-2.5 border-b border-white/[0.08] bg-[#0B0D10]/95 px-4 pt-3.5 pb-3 backdrop-blur-md sm:-top-7 sm:-mx-6 sm:-mt-7 sm:gap-3 sm:px-6 sm:pt-4 sm:pb-3.5"
      >
        {/* Row 1: Compact Hub Header */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1CE86B]/14 text-[#1CE86B] sm:h-10 sm:w-10">
              <TrophyBracketIcon className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <h1 className="truncate font-display text-[19px] font-extrabold tracking-tight text-[#F4F6F9] uppercase leading-none sm:text-2xl">
              {tournament.name}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            {confirmReset ? (
              <>
                <button
                  type="button"
                  data-testid="confirm-new-tournament-btn"
                  onClick={() => {
                    setConfirmReset(false);
                    onUpdateTournament(null);
                  }}
                  className="min-h-[40px] cursor-pointer rounded-xl border border-[#F87171]/45 bg-[#2A1215] px-3.5 text-xs font-bold text-[#FCA5A5] hover:bg-[#3A171C] whitespace-nowrap sm:min-h-[42px] sm:px-4 sm:text-[13px]"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="btn-carbon min-h-[40px] cursor-pointer rounded-xl px-3 text-xs font-medium whitespace-nowrap sm:min-h-[42px] sm:px-3.5 sm:text-[13px]"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="button"
                data-testid="new-tournament-btn"
                onClick={() => setConfirmReset(true)}
                className="btn-carbon inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold whitespace-nowrap sm:min-h-[42px] sm:gap-2 sm:px-4"
              >
                <ResetArcIcon className="h-4 w-4 text-[#1CE86B]" />
                Novo
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Tab Switcher (3 tabs in progress, 4 tabs with Resumo when finished) */}
        <div
          role="tablist"
          aria-label="Seções do campeonato"
          className={`grid gap-1 rounded-2xl border border-white/[0.08] bg-[#101318] p-1 ${
            hasSeasonSummary ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {hubTabs.map((tab) => {
            const isActive = effectiveTab === tab.key;
            const activeClasses = tab.isSummary
              ? 'border border-[#FACC15]/55 bg-[#221D0B] font-bold text-[#FACC15]'
              : 'border border-[#1CE86B]/50 bg-[#0A2518] font-bold text-[#1CE86B]';
            const inactiveClasses = tab.isSummary
              ? 'text-[#FDE68A]/85 hover:text-[#FACC15]'
              : 'text-[#9AA4B2] hover:text-white';

            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={tab.testId}
                onClick={() => handleSelectHubTab(tab.key)}
                className={`flex min-h-[42px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-1.5 text-center text-[12px] font-semibold transition-colors sm:min-h-[44px] sm:px-3 sm:text-sm ${
                  isActive ? activeClasses : inactiveClasses
                }`}
              >
                {tab.isSummary && (
                  <TrophyBracketIcon className="hidden h-3.5 w-3.5 shrink-0 sm:inline-block" />
                )}
                <span className="truncate sm:hidden">{tab.mobileLabel}</span>
                <span className="hidden truncate sm:inline">{tab.desktopLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 0: RESUMO DA TEMPORADA (Unlocked when tournament finishes)      */}
      {/* =================================================================== */}
      {effectiveTab === 'summary' && seasonSummary?.completed && (
        <SeasonSummaryView
          summary={seasonSummary}
          tournamentName={tournament.name}
          teams={tournament.teams}
          rosterMap={rosterMap}
          onStartNewSeason={() => onUpdateTournament(null)}
          onNavigateTab={(nextTab) => handleSelectHubTab(nextTab)}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 1A: CHAVEAMENTO (Knockout Mode)                                 */}
      {/* =================================================================== */}
      {effectiveTab === 'primary' && isKnockout && (
        <BracketView
          tournament={tournament}
          teamMap={teamMap}
          onOpenFixture={(fxId) => setEditingFixtureId(fxId)}
          onShuffleBracket={handleTriggerBracketDraw}
          onSwapTeams={(teamAId, teamBId) =>
            onUpdateTournament(swapKnockoutRound1Slots(tournament, teamAId, teamBId))
          }
        />
      )}

      {/* =================================================================== */}
      {/* TAB 1B: CLASSIFICAÇÃO + GRANDE FINAL (League Mode)                  */}
      {/* =================================================================== */}
      {effectiveTab === 'primary' && !isKnockout && (
        <div className="flex flex-col gap-4">
          {/* Champion Celebration Banner */}
          {championTeam && (
            <div
              data-testid="tournament-champion-banner"
              className="flex flex-wrap items-center justify-between gap-3.5 rounded-2xl border border-[#D9F928]/45 bg-gradient-to-r from-[#1A2013] via-[#13171F] to-[#1A2013] p-4 sm:p-5"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <ClubShieldBadge
                  shortName={championTeam.shortName}
                  clubName={championTeam.name}
                  color={championTeam.color}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-bold tracking-[0.12em] text-[#D9F928] uppercase">
                    <TrophyBracketIcon className="h-4 w-4" />
                    Campeão
                  </div>
                  <div className="mt-0.5 truncate font-display text-2xl font-black text-white uppercase sm:text-3xl">
                    {championTeam.name}
                  </div>
                </div>
              </div>

              {hasSeasonSummary && (
                <button
                  type="button"
                  data-testid="champion-banner-summary-btn"
                  onClick={() => handleSelectHubTab('summary')}
                  className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-[#FACC15]/50 bg-[#221D0B] px-4 font-display text-xs font-extrabold tracking-[0.04em] text-[#FACC15] uppercase transition-colors hover:bg-[#FACC15] hover:text-[#090B0E]"
                >
                  <TrophyBracketIcon className="h-4 w-4" />
                  Ver Resumo
                </button>
              )}
            </div>
          )}

          {/* Round Filter Pills + Early Final Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="street-scroll flex flex-1 items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                data-testid="standings-filter-overall"
                onClick={() => setSelectedRoundFilter('overall')}
                className={`min-h-[42px] shrink-0 cursor-pointer rounded-full px-5 text-[13px] font-bold transition-colors whitespace-nowrap ${
                  selectedRoundFilter === 'overall'
                    ? 'bg-[#1CE86B] text-[#06130B] shadow-[0_0_16px_rgba(28,232,107,0.28)]'
                    : 'border border-white/[0.08] bg-[#13171F] text-[#9AA4B2] hover:text-white'
                }`}
              >
                Geral
              </button>

              {allRoundsList.map(({ round: roundNum, fixtures: roundFixtures }) => {
                const hasPlayed = roundFixtures.some((f) => f.played);
                const isSelected = selectedRoundFilter === roundNum;
                return (
                  <button
                    key={roundNum}
                    type="button"
                    data-testid={`standings-filter-r${roundNum}`}
                    disabled={!hasPlayed}
                    onClick={() => setSelectedRoundFilter(roundNum)}
                    className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#1CE86B] font-bold text-[#06130B]'
                        : hasPlayed
                          ? 'cursor-pointer border border-white/[0.1] bg-[#13171F] text-[#CFD7E2] hover:border-white/25 hover:text-white'
                          : 'cursor-not-allowed border border-white/[0.06] bg-[#101318] text-[#5B6673]'
                    }`}
                  >
                    <span>Rodada {roundNum}</span>
                    {!hasPlayed && <LockMiniIcon className="h-3.5 w-3.5 opacity-60" />}
                  </button>
                );
              })}
            </div>

            {!finalFixture && hasAnyGroupMatchPlayed && (
              <button
                type="button"
                data-testid="trigger-grand-final-btn"
                onClick={() => onUpdateTournament(createOrRefreshLeagueFinal(tournament))}
                className="btn-carbon inline-flex min-h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border-[#D9F928]/35 px-4 text-[13px] font-bold text-[#D9F928] whitespace-nowrap"
              >
                <TrophyBracketIcon className="h-4 w-4" />
                Final (1º × 2º)
              </button>
            )}
          </div>

          {/* Pure Standings Table */}
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#13171F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[330px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] font-bold tracking-[0.06em] text-[#8F99A8] uppercase">
                    <th className="w-10 py-3.5 pl-3 text-center sm:w-12 sm:pl-4">#</th>
                    <th className="py-3.5 pr-2">Clube</th>
                    <th className="w-9 py-3.5 text-center font-extrabold text-[#F4F6F9] sm:w-12">P</th>
                    <th className="w-8 py-3.5 text-center sm:w-10">J</th>
                    <th className="w-8 py-3.5 text-center sm:w-10">V</th>
                    <th className="w-8 py-3.5 text-center sm:w-10">E</th>
                    <th className="w-8 py-3.5 text-center sm:w-10">D</th>
                    <th className="w-10 py-3.5 pr-3 text-center sm:w-12 sm:pr-4">SG</th>
                    <th className="hidden py-3.5 pr-4 text-right sm:table-cell">
                      {selectedRoundFilter === 'overall' ? 'Últimos' : `R${selectedRoundFilter}`}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {standings.map((row, index) => {
                    const team = teamMap.get(row.teamId);
                    const readableColor = getReadableClubColor(row.color, team?.trimColor);
                    const isFirst = index === 0;
                    const isSecond = index === 1;
                    const roundOutcome =
                      typeof selectedRoundFilter === 'number'
                        ? getTeamRoundOutcome(tournament, row.teamId, selectedRoundFilter)
                        : null;

                    return (
                      <tr
                        key={row.teamId}
                        className={`transition-colors ${
                          isFirst
                            ? 'bg-[#0C1E15]/80'
                            : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="py-3.5 pl-3 text-center sm:py-4 sm:pl-4">
                          <span
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-mono-num text-xs font-extrabold ${
                              isFirst
                                ? 'bg-[#FACC15] text-[#090B0E]'
                                : isSecond
                                  ? 'border border-[#1CE86B]/60 bg-[#0A2518] text-[#1CE86B]'
                                  : 'text-[#8F99A8]'
                            }`}
                          >
                            {index + 1}
                          </span>
                        </td>

                        <td className="py-3.5 pr-2 sm:py-4">
                          <div className="flex items-center gap-2 min-w-0 sm:gap-2.5">
                            <ClubShieldBadge
                              shortName={row.shortName}
                              clubName={row.teamName}
                              color={row.color}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div
                                className="truncate font-display text-[13px] font-bold leading-tight sm:text-[15px]"
                                style={{ color: readableColor }}
                              >
                                {row.teamName}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 text-center font-mono-num text-[15px] font-extrabold text-[#F4F6F9] sm:py-4 sm:text-base">
                          {row.points}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#A8B3C2] sm:py-4 sm:text-sm">
                          {row.played}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#A8B3C2] sm:py-4 sm:text-sm">
                          {row.wins}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#A8B3C2] sm:py-4 sm:text-sm">
                          {row.draws}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#A8B3C2] sm:py-4 sm:text-sm">
                          {row.losses}
                        </td>
                        <td
                          className={`py-3.5 pr-3 text-center font-mono-num text-[13px] font-bold sm:py-4 sm:pr-4 sm:text-sm ${
                            row.goalDiff > 0
                              ? 'text-[#1CE86B]'
                              : row.goalDiff < 0
                                ? 'text-[#F87171]'
                                : 'text-[#A8B3C2]'
                          }`}
                        >
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>

                        <td className="hidden py-3.5 pr-4 text-right sm:table-cell">
                          {selectedRoundFilter === 'overall' ? (
                            <div className="inline-flex items-center gap-1">
                              {row.form.length === 0 ? (
                                <span className="font-mono-num text-[11px] text-[#5E6875]">—</span>
                              ) : (
                                row.form.map((res, idx) => (
                                  <span
                                    key={idx}
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono-num text-[10px] font-bold ${
                                      res === 'V'
                                        ? 'bg-[#0A2518] text-[#1CE86B]'
                                        : res === 'E'
                                          ? 'bg-[#262B36] text-[#C6CFD9]'
                                          : 'bg-[#2A1418] text-[#F87171]'
                                    }`}
                                  >
                                    {res}
                                  </span>
                                ))
                              )}
                            </div>
                          ) : roundOutcome && roundOutcome.played ? (
                            <span className="font-mono-num text-xs text-[#C6CFD9]">
                              {roundOutcome.goalsFor}×{roundOutcome.goalsAgainst} vs{' '}
                              {roundOutcome.opponentShortName}
                            </span>
                          ) : (
                            <span className="font-mono-num text-[11px] text-[#5E6875]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Rodada da Final (1º × 2º) automatically appears right below the standings table once all rounds finish */}
          {finalFixture && renderFinalCard(finalFixture)}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: RODADAS & JOGOS (League: +/- Rounds, Order, Matches; KO: All)*/}
      {/* =================================================================== */}
      {effectiveTab === 'fixtures' && (
        <div data-testid="fixtures-list" className="flex flex-col gap-5">

          {/* Clean Compact Round Stepper (− [ N Rodadas ] +) for League mode — NO filler copy */}
          {!isKnockout && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#13171F] px-4 py-3">
              <span className="font-display text-sm font-bold text-[#F4F6F9] uppercase">
                Rodadas
              </span>
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0D1015] p-1">
                <button
                  type="button"
                  data-testid="remove-round-stepper-btn"
                  aria-label="Diminuir rodadas"
                  disabled={allRoundsList.length <= 1}
                  onClick={() =>
                    onUpdateTournament(
                      removeRoundFromTournament(tournament, tournament.totalRounds),
                    )
                  }
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/[0.08] bg-[#161B23] font-mono-num text-base text-[#E4ECE7] hover:border-white/25 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  −
                </button>
                <span
                  data-testid="rounds-count-value"
                  className="min-w-[82px] text-center font-mono-num text-xs font-bold text-[#1CE86B]"
                >
                  {allRoundsList.length} {allRoundsList.length === 1 ? 'Rodada' : 'Rodadas'}
                </span>
                <button
                  type="button"
                  data-testid="add-round-btn"
                  aria-label="Aumentar rodadas"
                  onClick={() => onUpdateTournament(addRoundToTournament(tournament))}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#1CE86B]/40 bg-[#0A2518] font-mono-num text-base font-bold text-[#1CE86B] hover:bg-[#1CE86B] hover:text-[#06130B]"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Grande Final Card in League Fixtures Tab when unlocked */}
          {!isKnockout && finalFixture && renderFinalCard(finalFixture)}

          {allRoundsList.map(({ round: roundNum, label, fixtures: roundFixtures }) => {
            const allPlayed = roundFixtures.length > 0 && roundFixtures.every((f) => f.played);
            const isCurrent = !allPlayed && roundNum === tournament.currentRound;
            const statusLabel =
              roundFixtures.length === 0
                ? 'VAZIA'
                : allPlayed
                  ? 'ENCERRADA'
                  : isCurrent
                    ? 'PRÓXIMA'
                    : 'EM BREVE';

            return (
              <div
                key={roundNum}
                data-testid={`round-section-${roundNum}`}
                className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[#101318]/75 p-3.5 sm:p-4"
              >
                {/* Round Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-base font-bold tracking-tight text-[#F4F6F9] uppercase sm:text-lg">
                      {label}
                    </h2>
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-semibold tracking-[0.08em] uppercase ${
                        isCurrent
                          ? 'border-[#1CE86B]/40 bg-[#0A2518] text-[#1CE86B]'
                          : allPlayed
                            ? 'border-white/[0.1] bg-[#161B23] text-[#9AA4B2]'
                            : 'border-white/[0.06] bg-[#0D1015] text-[#6B7685]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {!isKnockout && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`add-match-round-${roundNum}`}
                        onClick={() => openAddMatchForm(roundNum)}
                        className="btn-carbon inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap"
                      >
                        <PlusCleanIcon className="h-3.5 w-3.5 text-[#1CE86B]" />
                        Jogo
                      </button>

                      {allRoundsList.length > 1 && (
                        <button
                          type="button"
                          data-testid={`remove-round-${roundNum}`}
                          aria-label={`Excluir Rodada ${roundNum}`}
                          onClick={() =>
                            onUpdateTournament(removeRoundFromTournament(tournament, roundNum))
                          }
                          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/[0.08] bg-[#161B23] text-[#8F99A8] hover:border-[#F87171]/45 hover:text-[#FCA5A5]"
                        >
                          <CloseCrossIcon className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Inline Add Custom Match Form */}
                {!isKnockout && addingToRound === roundNum && (
                  <div
                    data-testid={`add-match-form-${roundNum}`}
                    className="flex flex-wrap items-end gap-3 rounded-xl border border-[#1CE86B]/30 bg-[#0D1015] p-3.5"
                  >
                    <label className="flex flex-1 min-w-[120px] flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-[#9AA4B2] uppercase">Mandante</span>
                      <select
                        data-testid="new-match-home-select"
                        value={newHomeTeamId}
                        onChange={(e) => setNewHomeTeamId(e.target.value)}
                        className="h-11 cursor-pointer rounded-xl border border-white/[0.1] bg-[#161B23] px-3 text-sm text-white focus:border-[#1CE86B]/60 focus:outline-none"
                      >
                        {tournament.teams.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[#0D1015]">
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <span className="pb-2.5 font-mono-num text-sm text-[#6B7685]">×</span>

                    <label className="flex flex-1 min-w-[120px] flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-[#9AA4B2] uppercase">Visitante</span>
                      <select
                        data-testid="new-match-away-select"
                        value={newAwayTeamId}
                        onChange={(e) => setNewAwayTeamId(e.target.value)}
                        className="h-11 cursor-pointer rounded-xl border border-white/[0.1] bg-[#161B23] px-3 text-sm text-white focus:border-[#1CE86B]/60 focus:outline-none"
                      >
                        {tournament.teams.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[#0D1015]">
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-testid="confirm-add-match-btn"
                        disabled={!newHomeTeamId || !newAwayTeamId || newHomeTeamId === newAwayTeamId}
                        onClick={() => handleConfirmAddMatch(roundNum)}
                        className="btn-emerald inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold uppercase disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <CheckMarkIcon className="h-4 w-4" />
                        Criar
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingToRound(null)}
                        className="btn-carbon h-11 cursor-pointer rounded-xl px-3.5 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {/* Fixtures Grid */}
                {roundFixtures.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.08] px-4 py-5 text-center text-sm text-[#8F99A8]">
                    Sem jogos
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {roundFixtures.map((fixture) => {
                      const home = fixture.homeTeamId ? teamMap.get(fixture.homeTeamId) : null;
                      const away = fixture.awayTeamId ? teamMap.get(fixture.awayTeamId) : null;
                      const isReady = Boolean(home && away);
                      const homeColor = home
                        ? getReadableClubColor(home.color, home.trimColor)
                        : '#6B7685';
                      const awayColor = away
                        ? getReadableClubColor(away.color, away.trimColor)
                        : '#6B7685';
                      const homeScorers = home ? getTeamScorers(fixture, home.id) : [];
                      const awayScorers = away ? getTeamScorers(fixture, away.id) : [];

                      return (
                        <div
                          key={fixture.id}
                          data-testid={`fixture-card-${fixture.id}`}
                          className="group flex flex-col justify-between gap-3.5 rounded-2xl border border-white/[0.08] bg-[#13171F] p-4 transition-colors hover:border-white/[0.22] sm:p-5"
                        >
                          <button
                            type="button"
                            disabled={!isReady}
                            onClick={() => isReady && setEditingFixtureId(fixture.id)}
                            className={`grid w-full grid-cols-[1fr_auto_1fr] items-start gap-2.5 text-center sm:gap-3.5 ${
                              isReady ? 'cursor-pointer' : 'cursor-default opacity-65'
                            }`}
                          >
                            <div className="flex flex-col items-center gap-2 text-center min-w-0">
                              {home ? (
                                <ClubShieldBadge
                                  shortName={home.shortName}
                                  clubName={home.name}
                                  color={home.color}
                                  size="md"
                                />
                              ) : (
                                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#6B7685]">
                                  ?
                                </div>
                              )}
                              <span
                                className="max-w-full truncate font-display text-[13px] font-bold sm:text-[15px]"
                                style={{ color: homeColor }}
                              >
                                {home?.name ?? 'A definir'}
                              </span>
                              {renderTeamScorers(homeScorers, `home-scorers-${fixture.id}`)}
                            </div>

                            {fixture.played ? (
                              <div className="mt-1 flex flex-col items-center gap-1">
                                <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#0D1015] px-3.5 py-2 font-mono-num text-lg font-extrabold text-[#F4F6F9] sm:px-4 sm:text-xl">
                                  <span>{fixture.homeGoals}</span>
                                  <span className="text-xs text-[#6B7685]">×</span>
                                  <span>{fixture.awayGoals}</span>
                                </div>
                                {fixture.penaltyWinnerTeamId && (
                                  <span className="font-mono-num text-[10px] font-bold text-[#FDE047]">
                                    (P) {teamMap.get(fixture.penaltyWinnerTeamId)?.shortName}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="mt-1 flex h-10 w-10 items-center justify-center rounded-full border border-[#1CE86B]/35 bg-[#0A2518] font-mono-num text-[11px] font-extrabold text-[#1CE86B] sm:h-11 sm:w-11">
                                VS
                              </div>
                            )}

                            <div className="flex flex-col items-center gap-2 text-center min-w-0">
                              {away ? (
                                <ClubShieldBadge
                                  shortName={away.shortName}
                                  clubName={away.name}
                                  color={away.color}
                                  size="md"
                                />
                              ) : (
                                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#6B7685]">
                                  ?
                                </div>
                              )}
                              <span
                                className="max-w-full truncate font-display text-[13px] font-bold sm:text-[15px]"
                                style={{ color: awayColor }}
                              >
                                {away?.name ?? 'A definir'}
                              </span>
                              {renderTeamScorers(awayScorers, `away-scorers-${fixture.id}`)}
                            </div>
                          </button>

                          {isReady && (
                            <div className="flex items-center justify-end border-t border-white/[0.06] pt-2.5">
                              <button
                                type="button"
                                onClick={() => setEditingFixtureId(fixture.id)}
                                className="inline-flex min-h-[38px] cursor-pointer items-center rounded-xl border border-[#1CE86B]/30 bg-[#0A2216] px-3.5 text-xs font-bold text-[#1CE86B] transition-colors hover:bg-[#1CE86B] hover:text-[#06130B]"
                              >
                                {fixture.played ? 'Editar Placar' : 'Lançar Placar'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: ARTILHARIA (Clean Broadcast Poster — No Manual Form)         */}
      {/* =================================================================== */}
      {effectiveTab === 'stats' && (
        <ArtilhariaBoard
          tournament={tournament}
          rows={playerStats}
          rosterMap={rosterMap}
          onOpenFixtureEditor={(fixtureId) => setEditingFixtureId(fixtureId)}
        />
      )}

      {/* Manual Score, Goalscorers, Assists & Penalty Winner Modal */}
      {editingFixture &&
        teamMap.get(editingFixture.homeTeamId) &&
        teamMap.get(editingFixture.awayTeamId) && (
          <FixtureScoreModal
            key={editingFixture.id}
            fixture={editingFixture}
            homeTeam={teamMap.get(editingFixture.homeTeamId)!}
            awayTeam={teamMap.get(editingFixture.awayTeamId)!}
            rosterMap={rosterMap}
            tournamentName={tournament.name}
            totalRounds={tournament.totalRounds}
            roundSiblings={tournament.fixtures
              .filter(
                (f) =>
                  f.id !== editingFixture.id &&
                  f.round === editingFixture.round &&
                  Boolean(f.isFinal) === Boolean(editingFixture.isFinal) &&
                  Boolean(teamMap.get(f.homeTeamId)) &&
                  Boolean(teamMap.get(f.awayTeamId)),
              )
              .map((f) => ({
                fixture: f,
                homeTeam: teamMap.get(f.homeTeamId)!,
                awayTeam: teamMap.get(f.awayTeamId)!,
              }))}
            requiresWinner={isKnockout || Boolean(editingFixture.isFinal)}
            onSelectFixture={(nextId) => setEditingFixtureId(nextId)}
            onSave={handleSaveFixtureScore}
            onClose={() => setEditingFixtureId(null)}
          />
        )}

      {/* Wavespeed Glass Lottery Globe Animation for "Sortear Chaves" */}
      {isKnockout && bracketDrawSession !== null && (
        <BracketDrawModal
          key={bracketDrawSession}
          tournament={tournament}
          onRedraw={handleTriggerBracketDraw}
          onFinish={() => setBracketDrawSession(null)}
        />
      )}
    </section>
  );
};
