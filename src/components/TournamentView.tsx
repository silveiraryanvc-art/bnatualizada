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
import modeKnockoutTrophy from '../assets/images/mode_knockout_trophy_1797698555856.jpg';
import modeLeaguePitch from '../assets/images/mode_league_pitch_1797698553597.jpg';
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
  const [hasDrawnSquads, setHasDrawnSquads] = useState(false);

  const lastSyncedModeRef = useRef<MatchMode>(mode);
  const teamsSectionRef = useRef<HTMLDivElement | null>(null);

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
    if (presentRoster.length < 2) return;
    const nextSeed = seedCounter + 13;
    setSeedCounter(nextSeed);
    const drawn = rebuildDraftTeams(selectedClubIds, mode, nextSeed, userClubId);
    if (drawn.length > 0) {
      setHasDrawnSquads(true);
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
              className="inline-flex shrink-0 flex-wrap items-center gap-0.5 text-[#22C55E]"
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

  const computeTeamFifaRatings = (
    team: TournamentTeam | null | undefined,
  ): { ata: number; mei: number; def: number; stars: number } | null => {
    if (!team || team.playerIds.length === 0) return null;
    const players = team.playerIds
      .map((pid) => rosterMap.get(pid))
      .filter((p): p is PlayerProfile => Boolean(p));
    if (players.length === 0) return null;

    let ataSum = 0;
    let meiSum = 0;
    let defSum = 0;
    for (const p of players) {
      const { vel, chu, pas, dri, def, fis } = p.stats;
      ataSum += chu * 0.45 + vel * 0.25 + dri * 0.3;
      meiSum += pas * 0.45 + dri * 0.35 + vel * 0.1 + fis * 0.1;
      defSum += def * 0.55 + fis * 0.35 + vel * 0.1;
    }

    const ata = Math.round(ataSum / players.length);
    const mei = Math.round(meiSum / players.length);
    const def = Math.round(defSum / players.length);
    const avg = (ata + mei + def) / 3;

    let stars = 1;
    if (avg >= 84) stars = 5;
    else if (avg >= 81) stars = 4.5;
    else if (avg >= 77) stars = 4;
    else if (avg >= 73) stars = 3.5;
    else if (avg >= 69) stars = 3;
    else if (avg >= 65) stars = 2.5;
    else if (avg >= 60) stars = 2;
    else if (avg >= 55) stars = 1.5;

    return { ata, mei, def, stars };
  };

  const renderTeamFifaRatings = (team: TournamentTeam | null | undefined, testId: string) => {
    const ratings = computeTeamFifaRatings(team);
    if (!ratings) return null;

    const starPath =
      'M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z';

    return (
      <div
        data-testid={testId}
        className="mt-2 flex flex-col items-center gap-1.5"
        aria-label={`${team?.name ?? 'Time'}: ${ratings.stars} estrelas, ATA ${ratings.ata}, MEI ${ratings.mei}, DEF ${ratings.def}`}
      >
        {/* 5-star FIFA rating row (gold full, half gold/silver, silver empty) */}
        <div className="flex items-center justify-center gap-0.5 sm:gap-1" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((index) => {
            const fillRatio =
              ratings.stars >= index ? 1 : ratings.stars >= index - 0.5 ? 0.5 : 0;
            return (
              <span key={index} className="relative inline-block h-3 w-3 sm:h-3.5 sm:w-3.5">
                <svg
                  viewBox="0 0 24 24"
                  className="block h-full w-full text-[#7C8594]"
                  fill="currentColor"
                >
                  <path d={starPath} />
                </svg>
                {fillRatio > 0 && (
                  <span
                    className={`absolute inset-y-0 left-0 overflow-hidden ${
                      fillRatio === 1 ? 'w-full' : 'w-1/2'
                    }`}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="block h-3 w-3 text-[#FACC15] sm:h-3.5 sm:w-3.5"
                      fill="currentColor"
                    >
                      <path d={starPath} />
                    </svg>
                  </span>
                )}
              </span>
            );
          })}
        </div>

        {/* ATA / MEI / DEF numeric breakdown matching reference */}
        <div className="flex items-center justify-center gap-2 whitespace-nowrap sm:gap-2.5">
          {[
            { label: 'ATA', value: ratings.ata },
            { label: 'MEI', value: ratings.mei },
            { label: 'DEF', value: ratings.def },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col items-center leading-none">
              <span className="font-mono-num text-[8.5px] font-semibold tracking-[0.04em] text-[#9AA4B2] sm:text-[9.5px]">
                {stat.label}
              </span>
              <span className="mt-0.5 font-display text-[13px] font-bold text-[#F2F4F7] tabular-nums sm:text-[15px]">
                {stat.value}
              </span>
            </div>
          ))}
        </div>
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
        {/* Configuration Panel: Large Cinematic Mode Cards + Formato */}
        <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#101318] p-4 sm:gap-5 sm:p-5">
          {/* Sistema: Tabela (+ Final) vs Chaveamento (Mata-Mata) */}
          <div className="flex flex-col gap-2.5">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#8B95A5] uppercase">
              Modo
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              {/* Card 1: Tabela */}
              <button
                type="button"
                data-testid="setup-format-league"
                aria-pressed={setupFormat === 'league'}
                onClick={() => setSetupFormat('league')}
                className={`group relative flex min-h-[148px] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-2xl border p-5 text-left transition-all active:scale-[0.985] sm:min-h-[180px] sm:p-6 ${
                  setupFormat === 'league'
                    ? 'border-[#F2F4F7]/65 ring-1 ring-[#F2F4F7]/30'
                    : 'border-white/[0.08] hover:border-white/25'
                }`}
              >
                <img
                  src={modeLeaguePitch}
                  alt=""
                  aria-hidden="true"
                  className={`absolute inset-0 h-full w-full object-cover object-[center_62%] transition-all duration-500 group-hover:scale-[1.04] ${
                    setupFormat === 'league'
                      ? 'opacity-90'
                      : 'opacity-45 grayscale-[25%] group-hover:opacity-70'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#07090D]/95 via-[#07090D]/45 to-[#07090D]/15"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#07090D]/80 via-transparent to-transparent"
                />

                {setupFormat === 'league' && (
                  <span className="absolute right-3.5 top-3.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[#22C55E] text-[#0A0C0F] shadow-[0_2px_10px_rgba(34,197,94,0.4)]">
                    <CheckMarkIcon className="h-3.5 w-3.5" />
                  </span>
                )}

                <div className="relative z-10 flex flex-col gap-1">
                  <span
                    className={`font-mono-num text-[11px] font-semibold tracking-[0.12em] uppercase ${
                      setupFormat === 'league' ? 'text-[#4ADE80]' : 'text-[#8B95A5]'
                    }`}
                  >
                    Pontos Corridos
                  </span>
                  <span
                    className={`font-display text-2xl font-black tracking-tight uppercase leading-none sm:text-[28px] ${
                      setupFormat === 'league' ? 'text-[#F2F4F7]' : 'text-[#B8C0CC]'
                    }`}
                  >
                    Tabela
                  </span>
                </div>
              </button>

              {/* Card 2: Chaveamento */}
              <button
                type="button"
                data-testid="setup-format-knockout"
                aria-pressed={setupFormat === 'knockout'}
                onClick={() => setSetupFormat('knockout')}
                className={`group relative flex min-h-[148px] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-2xl border p-5 text-left transition-all active:scale-[0.985] sm:min-h-[180px] sm:p-6 ${
                  setupFormat === 'knockout'
                    ? 'border-[#F2F4F7]/65 ring-1 ring-[#F2F4F7]/30'
                    : 'border-white/[0.08] hover:border-white/25'
                }`}
              >
                <img
                  src={modeKnockoutTrophy}
                  alt=""
                  aria-hidden="true"
                  className={`absolute inset-0 h-full w-full object-cover object-[center_42%] transition-all duration-500 group-hover:scale-[1.04] ${
                    setupFormat === 'knockout'
                      ? 'opacity-95'
                      : 'opacity-45 grayscale-[25%] group-hover:opacity-70'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#07090D]/95 via-[#07090D]/40 to-[#07090D]/10"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#07090D]/85 via-[#07090D]/25 to-transparent"
                />

                {setupFormat === 'knockout' && (
                  <span className="absolute right-3.5 top-3.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[#22C55E] text-[#0A0C0F] shadow-[0_2px_10px_rgba(34,197,94,0.4)]">
                    <CheckMarkIcon className="h-3.5 w-3.5" />
                  </span>
                )}

                <div className="relative z-10 flex flex-col gap-1">
                  <span
                    className={`font-mono-num text-[11px] font-semibold tracking-[0.12em] uppercase ${
                      setupFormat === 'knockout' ? 'text-[#E2C878]' : 'text-[#8B95A5]'
                    }`}
                  >
                    Mata-Mata
                  </span>
                  <span
                    className={`font-display text-2xl font-black tracking-tight uppercase leading-none sm:text-[28px] ${
                      setupFormat === 'knockout' ? 'text-[#F2F4F7]' : 'text-[#B8C0CC]'
                    }`}
                  >
                    Chaveamento
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Formato: 1v1 | 2v2 | 3v3 */}
          <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-semibold tracking-[0.08em] text-[#8B95A5] uppercase">
              Formato
            </span>
            <div className="inline-flex h-11 w-full items-center gap-1 rounded-xl border border-white/[0.06] bg-[#0D1014] p-1 sm:w-72">
              {(['1v1', '2v2', '3v3'] as MatchMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`setup-mode-${m}`}
                  onClick={() => handleModeSwitch(m)}
                  className={`h-full flex-1 cursor-pointer rounded-lg px-3 font-mono-num text-[13px] font-semibold transition-colors whitespace-nowrap ${
                    mode === m
                      ? 'bg-white/[0.11] text-[#F2F4F7]'
                      : 'text-[#6E7887] hover:text-[#CBD5E1]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Knockout Starting Phase Selector */}
          {setupFormat === 'knockout' && (
            <div
              data-testid="knockout-phase-selector"
              className="flex flex-col gap-3 border-t border-white/[0.06] pt-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-[0.08em] text-[#8B95A5] uppercase">
                  Fase inicial
                </span>
                <span
                  data-testid="knockout-stages-preview"
                  className="font-mono-num text-xs text-[#6E7887]"
                >
                  {knockoutStagesPreview.join(' → ')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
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
                      className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                        isActive
                          ? 'border-white/25 bg-white/[0.1] text-[#F2F4F7]'
                          : 'border-white/[0.06] bg-[#0D1014] text-[#8B95A5] hover:border-white/15 hover:text-[#F2F4F7]'
                      }`}
                    >
                      <span>{phase.label}</span>
                      <span className="font-mono-num text-[11px] text-[#6E7887]">
                        {phase.targetClubs}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Lista de Presença */}
        <AttendancePanel
          roster={roster}
          presentIds={presentIdSet}
          autoTeamCount={autoTeamCount}
          canDrawSquads={presentRoster.length >= 2}
          onDrawSquads={handleReshufflePlayers}
          onTogglePlayer={handleToggleAttendance}
          onSetAll={handleSetAllAttendance}
          onQuickAddFriend={handleQuickAddFriend}
        />

        {/* Direct Interactive Club Selector — Brasil & Europa */}
        <div
          data-testid="club-selector-panel"
          className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#101318] p-4 sm:p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-base font-bold tracking-[0.02em] text-[#F2F4F7] uppercase sm:text-lg">
                Clubes
              </h2>
              <span className="font-mono-num text-xs text-[#6E7887]">
                {selectedClubIds.length} selecionados
              </span>
            </div>

            <div className="street-scroll flex items-center gap-1.5 overflow-x-auto pb-0.5">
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
                  className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                    leagueFilter === key
                      ? 'border-white/15 bg-white/[0.1] text-[#F2F4F7]'
                      : 'border-white/[0.06] bg-[#0D1014] text-[#8B95A5] hover:text-[#F2F4F7]'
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
                className="btn-carbon inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold whitespace-nowrap"
              >
                <ShuffleCleanIcon className="h-3.5 w-3.5 text-[#9AA4B2]" />
                Sortear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7">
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
                  className={`relative flex min-h-[84px] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border p-2.5 text-center transition-colors active:scale-[0.98] ${
                    isSelected
                      ? 'border-white/28 bg-[#171C24]'
                      : 'border-white/[0.05] bg-[#0D1014] opacity-75 hover:border-white/15 hover:opacity-100'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#22C55E] text-[#0A0C0F]">
                      <CheckMarkIcon className="h-2.5 w-2.5" />
                    </span>
                  )}
                  <ClubShieldBadge
                    shortName={club.shortName}
                    clubName={club.name}
                    color={club.primaryColor}
                    size="sm"
                  />
                  <span
                    className="w-full truncate font-display text-[11px] font-bold leading-tight sm:text-xs"
                    style={{ color: isSelected ? readableColor : '#9AA4B2' }}
                  >
                    {club.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA directly above Times */}
        <div ref={teamsSectionRef} className="flex flex-col gap-4 pt-1">
          <button
            type="button"
            data-testid="start-tournament-btn"
            disabled={!canStartTournament}
            onClick={handleStartTournament}
            className={`flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 font-display text-[14px] font-extrabold tracking-[0.04em] uppercase whitespace-nowrap transition-colors active:scale-[0.985] ${
              canStartTournament
                ? 'bg-[#F2F4F7] text-[#0A0C0F] hover:bg-white'
                : 'cursor-not-allowed bg-white/[0.06] text-[#647082]'
            }`}
          >
            <PlayCleanIcon className="h-4 w-4" />
            Iniciar Campeonato
          </button>

          {/* Inline Validation Notice */}
          {presentRoster.length < 2 ? (
            <div
              data-testid="attendance-min-warning"
              className="rounded-xl border border-white/[0.08] bg-[#151921] px-4 py-3 text-xs font-medium text-[#CBD5E1]"
            >
              Ative pelo menos <strong className="text-white">2 jogadores</strong> na presença para
              iniciar.
            </div>
          ) : (
            emptyDraftTeams.length > 0 && (
              <div
                data-testid="empty-clubs-warning"
                className="rounded-xl border border-white/[0.08] bg-[#151921] px-4 py-3 text-xs font-medium text-[#CBD5E1]"
              >
                Adicione pelo menos 1 jogador em:{' '}
                <strong className="text-white">
                  {emptyDraftTeams.map((t) => t.name).join(', ')}
                </strong>
              </div>
            )
          )}

          {/* Selected Clubs & Squad Management — shown only after draw */}
          {hasDrawnSquads && presentRoster.length >= 2 && (
            <div
              data-testid="drawn-teams-section"
              className="flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold tracking-[0.02em] text-[#F2F4F7] uppercase sm:text-lg">
                  Times
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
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
            </div>
          )}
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
            onFinish={() => {
              setDrawRevealTeams(null);
              requestAnimationFrame(() => {
                teamsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              });
            }}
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
        className="flex flex-col gap-4 rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-b from-[#15130D] to-[#101318] p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrophyBracketIcon className="h-4 w-4 shrink-0 text-[#D4AF37]" />
            <span className="font-display text-[14px] font-bold tracking-[0.06em] text-[#E7C96A] uppercase sm:text-[15px]">
              Final · 1º × 2º
            </span>
          </div>
          <button
            type="button"
            data-testid="open-grand-final-btn"
            onClick={() => setEditingFixtureId(fx.id)}
            className="min-h-[40px] cursor-pointer rounded-xl bg-[#F2F4F7] px-4 text-[12px] font-bold tracking-[0.03em] text-[#0A0C0F] uppercase transition-colors hover:bg-white whitespace-nowrap"
          >
            {fx.played ? 'Editar' : 'Lançar Placar'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => setEditingFixtureId(fx.id)}
          className="grid w-full cursor-pointer grid-cols-[1fr_auto_1fr] items-start gap-3 py-1 text-center sm:gap-5"
        >
          <div className="flex flex-col items-center gap-1.5 min-w-0">
            <ClubShieldBadge
              shortName={home.shortName}
              clubName={home.name}
              color={home.color}
              size="md"
            />
            <span className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[#D4AF37] uppercase">
              1º
            </span>
            <span
              className="max-w-full truncate font-display text-[15px] font-bold uppercase sm:text-lg"
              style={{ color: homeColor }}
            >
              {home.name}
            </span>
            {renderTeamScorers(homeScorers, `home-scorers-${fx.id}`)}
          </div>

          {fx.played ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0D1014] px-4 py-2 font-mono-num text-xl font-bold text-[#F2F4F7] sm:text-2xl">
                <span>{fx.homeGoals}</span>
                <span className="text-xs text-[#647082]">×</span>
                <span>{fx.awayGoals}</span>
              </div>
              {fx.penaltyWinnerTeamId && (
                <span className="font-mono-num text-[11px] font-semibold text-[#D4AF37] uppercase">
                  Pênaltis: {teamMap.get(fx.penaltyWinnerTeamId)?.shortName}
                </span>
              )}
            </div>
          ) : (
            <div className="mt-2 flex h-11 w-11 items-center justify-center rounded-full border border-[#D4AF37]/30 bg-[#18150D] font-mono-num text-[11px] font-bold text-[#E7C96A]">
              VS
            </div>
          )}

          <div className="flex flex-col items-center gap-1.5 min-w-0">
            <ClubShieldBadge
              shortName={away.shortName}
              clubName={away.name}
              color={away.color}
              size="md"
            />
            <span className="font-mono-num text-[11px] font-semibold tracking-[0.06em] text-[#9AA4B2] uppercase">
              2º
            </span>
            <span
              className="max-w-full truncate font-display text-[15px] font-bold uppercase sm:text-lg"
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
      {/* Sticky Tournament Bar */}
      <div
        data-testid="tournament-sticky-bar"
        className="sticky -top-5 z-20 -mx-4 -mt-5 flex flex-col gap-2 border-b border-white/[0.06] bg-[#0A0C0F]/92 px-4 py-2.5 backdrop-blur-md sm:-top-7 sm:-mx-6 sm:-mt-7 sm:px-6 sm:py-3"
      >
        <div className="flex items-center gap-2">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Seções do campeonato"
            className={`grid flex-1 min-w-0 gap-1 rounded-xl border border-white/[0.06] bg-[#101318] p-1 ${
              hasSeasonSummary ? 'grid-cols-4' : 'grid-cols-3'
            }`}
          >
            {hubTabs.map((tab) => {
              const isActive = effectiveTab === tab.key;
              const activeClasses = tab.isSummary
                ? 'bg-white/[0.1] font-bold text-[#E7C96A]'
                : 'bg-white/[0.1] font-bold text-[#F2F4F7]';
              const inactiveClasses = tab.isSummary
                ? 'text-[#D4AF37]/75 hover:text-[#E7C96A]'
                : 'text-[#8B95A5] hover:text-[#F2F4F7]';

              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={tab.testId}
                  onClick={() => handleSelectHubTab(tab.key)}
                  className={`flex min-h-[40px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-1.5 text-center text-[12px] font-semibold transition-colors sm:min-h-[42px] sm:px-3 sm:text-[13px] ${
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

          {/* Novo Button (inline) */}
          {!confirmReset && (
            <button
              type="button"
              data-testid="new-tournament-btn"
              aria-label="Novo campeonato"
              onClick={() => setConfirmReset(true)}
              className="btn-carbon inline-flex h-[48px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-[12px] font-semibold whitespace-nowrap sm:h-[50px] sm:px-4 sm:text-[13px]"
            >
              <ResetArcIcon className="h-4 w-4 text-[#8B95A5]" />
              <span className="hidden sm:inline">Novo</span>
            </button>
          )}
        </div>

        {confirmReset && (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              data-testid="confirm-new-tournament-btn"
              onClick={() => {
                setConfirmReset(false);
                setHasDrawnSquads(false);
                onUpdateTournament(null);
              }}
              className="min-h-[38px] cursor-pointer rounded-xl bg-[#F2F4F7] px-3.5 text-xs font-bold text-[#0A0C0F] hover:bg-white whitespace-nowrap sm:min-h-[40px] sm:px-4"
            >
              Confirmar
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="btn-carbon min-h-[38px] cursor-pointer rounded-xl px-3 text-xs font-medium whitespace-nowrap sm:min-h-[40px] sm:px-3.5"
            >
              Cancelar
            </button>
          </div>
        )}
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
          onStartNewSeason={() => {
            setHasDrawnSquads(false);
            onUpdateTournament(null);
          }}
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
              className="flex flex-wrap items-center justify-between gap-3.5 rounded-2xl border border-[#D4AF37]/30 bg-gradient-to-r from-[#17150E] via-[#101318] to-[#17150E] p-4 sm:p-5"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <ClubShieldBadge
                  shortName={championTeam.shortName}
                  clubName={championTeam.name}
                  color={championTeam.color}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-semibold tracking-[0.12em] text-[#D4AF37] uppercase">
                    <TrophyBracketIcon className="h-3.5 w-3.5" />
                    Campeão
                  </div>
                  <div className="mt-0.5 truncate font-display text-2xl font-black text-[#F2F4F7] uppercase sm:text-3xl">
                    {championTeam.name}
                  </div>
                </div>
              </div>

              {hasSeasonSummary && (
                <button
                  type="button"
                  data-testid="champion-banner-summary-btn"
                  onClick={() => handleSelectHubTab('summary')}
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-[#F2F4F7] px-4 text-xs font-bold tracking-[0.03em] text-[#0A0C0F] uppercase transition-colors hover:bg-white"
                >
                  <TrophyBracketIcon className="h-3.5 w-3.5" />
                  Ver Resumo
                </button>
              )}
            </div>
          )}

          {/* Round Filter Pills + Early Final Trigger */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="street-scroll flex flex-1 items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                data-testid="standings-filter-overall"
                onClick={() => setSelectedRoundFilter('overall')}
                className={`min-h-[38px] shrink-0 cursor-pointer rounded-full px-4 text-[12px] font-bold transition-colors whitespace-nowrap sm:text-[13px] ${
                  selectedRoundFilter === 'overall'
                    ? 'bg-[#F2F4F7] text-[#0A0C0F]'
                    : 'border border-white/[0.06] bg-[#101318] text-[#8B95A5] hover:text-[#F2F4F7]'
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
                    className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold transition-colors whitespace-nowrap sm:text-[13px] ${
                      isSelected
                        ? 'bg-[#F2F4F7] font-bold text-[#0A0C0F]'
                        : hasPlayed
                          ? 'cursor-pointer border border-white/[0.07] bg-[#101318] text-[#CBD5E1] hover:border-white/20 hover:text-white'
                          : 'cursor-not-allowed border border-white/[0.05] bg-[#0D1014] text-[#4E5866]'
                    }`}
                  >
                    <span>Rodada {roundNum}</span>
                    {!hasPlayed && <LockMiniIcon className="h-3 w-3 opacity-55" />}
                  </button>
                );
              })}
            </div>

            {!finalFixture && hasAnyGroupMatchPlayed && (
              <button
                type="button"
                data-testid="trigger-grand-final-btn"
                onClick={() => onUpdateTournament(createOrRefreshLeagueFinal(tournament))}
                className="btn-carbon inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border-[#D4AF37]/30 px-3.5 text-[12px] font-semibold text-[#E7C96A] whitespace-nowrap"
              >
                <TrophyBracketIcon className="h-3.5 w-3.5 text-[#D4AF37]" />
                Final (1º × 2º)
              </button>
            )}
          </div>

          {/* Pure Standings Table */}
          <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101318]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[330px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[10.5px] font-semibold tracking-[0.08em] text-[#6E7887] uppercase">
                    <th className="w-10 py-3 pl-3 text-center sm:w-12 sm:pl-4">#</th>
                    <th className="py-3 pr-2">Clube</th>
                    <th className="w-9 py-3 text-center font-bold text-[#F2F4F7] sm:w-12">P</th>
                    <th className="w-8 py-3 text-center sm:w-10">J</th>
                    <th className="w-8 py-3 text-center sm:w-10">V</th>
                    <th className="w-8 py-3 text-center sm:w-10">E</th>
                    <th className="w-8 py-3 text-center sm:w-10">D</th>
                    <th className="w-10 py-3 pr-3 text-center sm:w-12 sm:pr-4">SG</th>
                    <th className="hidden py-3 pr-4 text-right sm:table-cell">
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
                            ? 'bg-white/[0.025]'
                            : 'hover:bg-white/[0.015]'
                        }`}
                      >
                        <td className="py-3.5 pl-3 text-center sm:pl-4">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full font-mono-num text-xs font-bold ${
                              isFirst
                                ? 'bg-[#D4AF37]/18 text-[#E7C96A]'
                                : isSecond
                                  ? 'text-[#CBD5E1]'
                                  : 'text-[#647082]'
                            }`}
                          >
                            {index + 1}
                          </span>
                        </td>

                        <td className="py-3.5 pr-2">
                          <div className="flex items-center gap-2 min-w-0 sm:gap-2.5">
                            <ClubShieldBadge
                              shortName={row.shortName}
                              clubName={row.teamName}
                              color={row.color}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div
                                className="truncate font-display text-[13px] font-semibold leading-tight sm:text-[14px]"
                                style={{ color: readableColor }}
                              >
                                {row.teamName}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 text-center font-mono-num text-[14px] font-bold text-[#F2F4F7] sm:text-[15px]">
                          {row.points}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#8B95A5]">
                          {row.played}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#8B95A5]">
                          {row.wins}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#8B95A5]">
                          {row.draws}
                        </td>
                        <td className="py-3.5 text-center font-mono-num text-[13px] text-[#8B95A5]">
                          {row.losses}
                        </td>
                        <td
                          className={`py-3.5 pr-3 text-center font-mono-num text-[13px] font-semibold sm:pr-4 ${
                            row.goalDiff > 0
                              ? 'text-[#4ADE80]'
                              : row.goalDiff < 0
                                ? 'text-[#9AA4B2]'
                                : 'text-[#647082]'
                          }`}
                        >
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>

                        <td className="hidden py-3.5 pr-4 text-right sm:table-cell">
                          {selectedRoundFilter === 'overall' ? (
                            <div className="inline-flex items-center gap-1">
                              {row.form.length === 0 ? (
                                <span className="font-mono-num text-[11px] text-[#4E5866]">—</span>
                              ) : (
                                row.form.map((res, idx) => (
                                  <span
                                    key={idx}
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded font-mono-num text-[10px] font-semibold ${
                                      res === 'V'
                                        ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                                        : res === 'E'
                                          ? 'bg-white/[0.06] text-[#9AA4B2]'
                                          : 'bg-white/[0.03] text-[#647082]'
                                    }`}
                                  >
                                    {res}
                                  </span>
                                ))
                              )}
                            </div>
                          ) : roundOutcome && roundOutcome.played ? (
                            <span className="font-mono-num text-xs text-[#9AA4B2]">
                              {roundOutcome.goalsFor}×{roundOutcome.goalsAgainst} vs{' '}
                              {roundOutcome.opponentShortName}
                            </span>
                          ) : (
                            <span className="font-mono-num text-[11px] text-[#4E5866]">—</span>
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

          {/* Clean Compact Round Stepper */}
          {!isKnockout && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#101318] px-4 py-3">
              <span className="font-display text-sm font-bold text-[#F2F4F7] uppercase">
                Rodadas
              </span>
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0D1014] p-1">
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
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/[0.07] bg-[#151921] font-mono-num text-base text-[#CBD5E1] transition-colors hover:border-white/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  −
                </button>
                <span
                  data-testid="rounds-count-value"
                  className="min-w-[82px] text-center font-mono-num text-xs font-semibold text-[#F2F4F7]"
                >
                  {allRoundsList.length} {allRoundsList.length === 1 ? 'Rodada' : 'Rodadas'}
                </span>
                <button
                  type="button"
                  data-testid="add-round-btn"
                  aria-label="Aumentar rodadas"
                  onClick={() => onUpdateTournament(addRoundToTournament(tournament))}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/[0.07] bg-[#151921] font-mono-num text-base text-[#F2F4F7] transition-colors hover:border-white/20 hover:bg-white/[0.08]"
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
                ? 'Vazia'
                : allPlayed
                  ? 'Encerrada'
                  : isCurrent
                    ? 'Próxima'
                    : 'Em breve';

            return (
              <div
                key={roundNum}
                data-testid={`round-section-${roundNum}`}
                className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-[#101318] p-3.5 sm:p-4"
              >
                {/* Round Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <h2 className="font-display text-[15px] font-bold tracking-tight text-[#F2F4F7] uppercase sm:text-base">
                      {label}
                    </h2>
                    <span
                      className={`font-mono-num text-[11px] font-medium ${
                        isCurrent
                          ? 'text-[#4ADE80]'
                          : 'text-[#647082]'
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
                        className="btn-carbon inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap"
                      >
                        <PlusCleanIcon className="h-3.5 w-3.5 text-[#8B95A5]" />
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
                          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-transparent text-[#647082] transition-colors hover:bg-white/[0.06] hover:text-[#CBD5E1]"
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
                    className="flex flex-wrap items-end gap-3 rounded-xl border border-white/[0.08] bg-[#0D1014] p-3.5"
                  >
                    <label className="flex flex-1 min-w-[120px] flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-[#8B95A5] uppercase">Mandante</span>
                      <select
                        data-testid="new-match-home-select"
                        value={newHomeTeamId}
                        onChange={(e) => setNewHomeTeamId(e.target.value)}
                        className="h-10 cursor-pointer rounded-xl border border-white/[0.08] bg-[#151921] px-3 text-sm text-[#F2F4F7] focus:border-white/25 focus:outline-none"
                      >
                        {tournament.teams.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[#0D1014]">
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <span className="pb-2 font-mono-num text-sm text-[#647082]">×</span>

                    <label className="flex flex-1 min-w-[120px] flex-col gap-1.5">
                      <span className="text-[11px] font-semibold text-[#8B95A5] uppercase">Visitante</span>
                      <select
                        data-testid="new-match-away-select"
                        value={newAwayTeamId}
                        onChange={(e) => setNewAwayTeamId(e.target.value)}
                        className="h-10 cursor-pointer rounded-xl border border-white/[0.08] bg-[#151921] px-3 text-sm text-[#F2F4F7] focus:border-white/25 focus:outline-none"
                      >
                        {tournament.teams.map((t) => (
                          <option key={t.id} value={t.id} className="bg-[#0D1014]">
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
                        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#F2F4F7] px-4 text-xs font-bold text-[#0A0C0F] uppercase hover:bg-white disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <CheckMarkIcon className="h-3.5 w-3.5" />
                        Criar
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddingToRound(null)}
                        className="btn-carbon h-10 cursor-pointer rounded-xl px-3.5 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                {/* Fixtures Grid */}
                {roundFixtures.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.07] px-4 py-5 text-center text-sm text-[#6E7887]">
                    Sem jogos
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {roundFixtures.map((fixture) => {
                      const home = fixture.homeTeamId ? teamMap.get(fixture.homeTeamId) : null;
                      const away = fixture.awayTeamId ? teamMap.get(fixture.awayTeamId) : null;
                      const isReady = Boolean(home && away);
                      const homeColor = home
                        ? getReadableClubColor(home.color, home.trimColor)
                        : '#647082';
                      const awayColor = away
                        ? getReadableClubColor(away.color, away.trimColor)
                        : '#647082';
                      const homeScorers = home ? getTeamScorers(fixture, home.id) : [];
                      const awayScorers = away ? getTeamScorers(fixture, away.id) : [];

                      return (
                        <div
                          key={fixture.id}
                          data-testid={`fixture-card-${fixture.id}`}
                          className="group flex flex-col justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#080B12] px-4 py-5 transition-colors hover:border-white/[0.18] sm:px-6 sm:py-6"
                        >
                          <button
                            type="button"
                            disabled={!isReady}
                            onClick={() => isReady && setEditingFixtureId(fixture.id)}
                            className={`flex w-full flex-col items-center gap-3 text-center ${
                              isReady ? 'cursor-pointer' : 'cursor-default opacity-60'
                            }`}
                          >
                            {/* Top Broadcast Row: [Home Crest]  0 - 4  [Away Crest] */}
                            <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
                              <div className="flex flex-col items-center justify-center min-w-0">
                                {home ? (
                                  <ClubShieldBadge
                                    shortName={home.shortName}
                                    clubName={home.name}
                                    color={home.color}
                                    size="lg"
                                  />
                                ) : (
                                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#647082]">
                                    ?
                                  </div>
                                )}
                                {renderTeamFifaRatings(home, `home-ratings-${fixture.id}`)}
                              </div>

                              {fixture.played ? (
                                <div className="flex flex-col items-center gap-1 self-start pt-3 sm:pt-3.5">
                                  <div className="font-display text-3xl font-black tracking-tight text-[#22D3EE] tabular-nums leading-none whitespace-nowrap sm:text-[42px]">
                                    {fixture.homeGoals} - {fixture.awayGoals}
                                  </div>
                                  {fixture.penaltyWinnerTeamId && (
                                    <span className="font-mono-num text-[10px] font-semibold text-[#FDE047]">
                                      (P) {teamMap.get(fixture.penaltyWinnerTeamId)?.shortName}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="self-start pt-4 font-display text-xl font-extrabold tracking-[0.06em] text-[#5B6678] sm:pt-5 sm:text-2xl">
                                  VS
                                </div>
                              )}

                              <div className="flex flex-col items-center justify-center min-w-0">
                                {away ? (
                                  <ClubShieldBadge
                                    shortName={away.shortName}
                                    clubName={away.name}
                                    color={away.color}
                                    size="lg"
                                  />
                                ) : (
                                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-dashed border-white/15 text-xs text-[#647082]">
                                    ?
                                  </div>
                                )}
                                {renderTeamFifaRatings(away, `away-ratings-${fixture.id}`)}
                              </div>
                            </div>

                            {/* Centered Matchup Line: HOME x AWAY */}
                            <div className="flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 font-display text-[13px] font-extrabold tracking-[0.05em] uppercase sm:text-[15px]">
                              <span className="truncate" style={{ color: homeColor }}>
                                {home?.name ?? 'A definir'}
                              </span>
                              <span className="font-medium lowercase text-[#6E7887]">x</span>
                              <span className="truncate" style={{ color: awayColor }}>
                                {away?.name ?? 'A definir'}
                              </span>
                            </div>

                            {/* Scorers Breakdown (when goals were recorded) */}
                            {(homeScorers.length > 0 || awayScorers.length > 0) && (
                              <div className="mt-0.5 grid w-full grid-cols-2 gap-3 border-t border-white/[0.05] pt-2.5">
                                <div className="min-w-0">
                                  {renderTeamScorers(homeScorers, `home-scorers-${fixture.id}`)}
                                </div>
                                <div className="min-w-0">
                                  {renderTeamScorers(awayScorers, `away-scorers-${fixture.id}`)}
                                </div>
                              </div>
                            )}
                          </button>

                          {isReady && (
                            <div className="flex items-center justify-center border-t border-white/[0.05] pt-3">
                              <button
                                type="button"
                                onClick={() => setEditingFixtureId(fixture.id)}
                                className="inline-flex min-h-[38px] cursor-pointer items-center rounded-xl border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-transparent hover:bg-[#F2F4F7] hover:text-[#0A0C0F]"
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
