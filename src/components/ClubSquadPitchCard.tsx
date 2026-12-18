import React from 'react';
import { getReadableClubColor } from '../game/legendary';
import { calculateOverall, getPositionShort } from '../game/rules';
import type { PlayerProfile, TournamentTeam } from '../game/types';
import { CloseCrossIcon, ClubShieldBadge, PlusCleanIcon } from './GameIcons';
import { FifaPlayerCard } from './PlayerCardShowcase';

interface ClubSquadPitchCardProps {
  team: TournamentTeam;
  teamSize: number;
  rosterMap: Map<string, PlayerProfile>;
  canRemoveClub: boolean;
  onClickPlayerCard: (playerId: string) => void;
  onClickAddSlot: () => void;
  onRemoveClub?: () => void;
}

/** Metallic EA FC-style pentagonal GER overall shield badge */
const ClubGerShieldBadge: React.FC<{ rating: number; isEmpty: boolean }> = ({
  rating,
  isEmpty,
}) => (
  <div
    data-testid="club-ger-badge"
    className="relative flex h-[54px] w-[50px] shrink-0 items-center justify-center sm:h-[58px] sm:w-[54px]"
  >
    <svg viewBox="0 0 80 88" className="h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]">
      <defs>
        <linearGradient id="ger-shield-fill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isEmpty ? '#3A1A20' : '#4E5763'} />
          <stop offset="48%" stopColor={isEmpty ? '#261015' : '#2C323B'} />
          <stop offset="100%" stopColor={isEmpty ? '#1A0B0E' : '#1E232A'} />
        </linearGradient>
        <linearGradient id="ger-shield-stroke" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isEmpty ? '#F87171' : '#B4BECA'} />
          <stop offset="50%" stopColor={isEmpty ? '#B91C1C' : '#737E8E'} />
          <stop offset="100%" stopColor={isEmpty ? '#7F1D1D' : '#9AA5B4'} />
        </linearGradient>
      </defs>
      <path
        d="M8 6 H72 V56 C72 67 54 77 40 83 C26 77 8 67 8 56 Z"
        fill="url(#ger-shield-fill)"
        stroke="url(#ger-shield-stroke)"
        strokeWidth="3.5"
      />
      <path
        d="M13 11 H67 V54 C67 63 52 72 40 77 C28 72 13 63 13 54 Z"
        fill="none"
        stroke={isEmpty ? 'rgba(248,113,113,0.35)' : 'rgba(255,255,255,0.18)'}
        strokeWidth="1.2"
      />
      <text
        x="40"
        y="28"
        textAnchor="middle"
        fill={isEmpty ? '#FCA5A5' : '#C7D0DC'}
        fontFamily="Barlow, system-ui, sans-serif"
        fontWeight="700"
        fontSize="14"
        letterSpacing="1.4"
      >
        GER
      </text>
      <text
        x="40"
        y="61"
        textAnchor="middle"
        fill={isEmpty ? '#FECACA' : '#F4F7FA'}
        fontFamily="JetBrains Mono, ui-monospace, monospace"
        fontWeight="800"
        fontSize="31"
      >
        {isEmpty ? '--' : rating}
      </text>
    </svg>
  </div>
);

/** Realistic EA FC Mobile pitch card matching the reference (full 6 stats + authentic club kit!) */
const MiniFcPlayerCard: React.FC<{
  player: PlayerProfile;
  team: TournamentTeam;
  compactWidth: boolean;
  elevated?: boolean;
  onClick: () => void;
}> = ({ player, team, compactWidth, elevated = false, onClick }) => {
  const ovr = calculateOverall(player.stats, player.position, player.craqueBonus);
  const posShort = getPositionShort(player.position);

  return (
    <button
      type="button"
      data-testid={`squad-mini-card-${team.id}-${player.id}`}
      aria-label={`Gerenciar ${player.name} (${ovr} ${posShort}) em ${team.name}`}
      onClick={onClick}
      className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 hover:scale-[1.03] active:scale-[0.97] ${
        elevated ? '-translate-y-2.5 sm:-translate-y-3' : ''
      }`}
    >
      <div
        className={
          compactWidth
            ? 'relative w-[96px] min-[400px]:w-[106px] sm:w-[132px]'
            : 'relative w-[138px] min-[400px]:w-[148px] sm:w-[162px]'
        }
      >
        <FifaPlayerCard player={player} team={team} compact />
      </div>

      {/* Clean Position Tag Underneath Card (Matching Reference ATA / ZAG / MEI) */}
      <span className="mt-2 rounded-full border border-[#1CE86B]/35 bg-[#0A1411]/95 px-3.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-[0.12em] text-[#4ADE80] shadow-md transition-colors group-hover:border-[#1CE86B] group-hover:bg-[#0D2719] group-hover:text-white">
        {posShort}
      </span>
    </button>
  );
};

/** Empty Dashed Shield Slot Card for Adding a Player */
const EmptyFcSlotCard: React.FC<{
  teamId: string;
  slotIndex: number;
  isUrgent: boolean;
  compactWidth: boolean;
  elevated?: boolean;
  onClick: () => void;
}> = ({ teamId, slotIndex, isUrgent, compactWidth, elevated = false, onClick }) => (
  <button
    type="button"
    data-testid={slotIndex === 0 ? `add-team-player-btn-${teamId}` : `add-team-slot-${teamId}-${slotIndex}`}
    aria-label="Adicionar jogador ao clube"
    onClick={onClick}
    className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-200 hover:-translate-y-1.5 hover:scale-[1.03] active:scale-[0.97] ${
      elevated ? '-translate-y-2.5 sm:-translate-y-3' : ''
    }`}
  >
    <div
      className={`relative flex items-center justify-center ${
        compactWidth
          ? 'w-[96px] min-[400px]:w-[106px] sm:w-[132px]'
          : 'w-[138px] min-[400px]:w-[148px] sm:w-[162px]'
      }`}
    >
      <svg viewBox="0 0 220 314" className="block h-auto w-full">
        <path
          d="M110 10 C138 10 162 20 186 27 Q200 31 200 47 L200 229 C200 258 164 281 110 301 C56 281 20 258 20 229 L20 47 Q20 31 34 27 C58 20 82 10 110 10 Z"
          fill={isUrgent ? 'rgba(248,113,113,0.12)' : 'rgba(28,232,107,0.07)'}
          stroke={isUrgent ? 'rgba(248,113,113,0.65)' : 'rgba(28,232,107,0.45)'}
          strokeWidth="3.5"
          strokeDasharray="10 8"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-2 text-center">
        <span
          className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
            isUrgent
              ? 'border-[#F87171]/60 bg-[#35171D] text-[#FCA5A5] group-hover:bg-[#F87171] group-hover:text-[#180A0C]'
              : 'border-[#1CE86B]/55 bg-[#0A2719] text-[#1CE86B] group-hover:bg-[#1CE86B] group-hover:text-[#06130B]'
          }`}
        >
          <PlusCleanIcon className="h-5 w-5" />
        </span>
        <span
          className={`font-display text-xs font-bold tracking-[0.06em] uppercase ${
            isUrgent ? 'text-[#FCA5A5]' : 'text-[#86EFAC]'
          }`}
        >
          Adicionar
        </span>
      </div>
    </div>

    <span
      className={`mt-1.5 rounded-full border px-3 py-0.5 font-mono-num text-[10px] font-bold tracking-[0.08em] uppercase ${
        isUrgent
          ? 'border-[#F87171]/45 bg-[#2A1116] text-[#FCA5A5]'
          : 'border-white/15 bg-[#0B1410] text-[#8F99A8]'
      }`}
    >
      Vaga
    </span>
  </button>
);

export const ClubSquadPitchCard: React.FC<ClubSquadPitchCardProps> = ({
  team,
  teamSize,
  rosterMap,
  canRemoveClub,
  onClickPlayerCard,
  onClickAddSlot,
  onRemoveClub,
}) => {
  const readableColor = getReadableClubColor(team.color, team.trimColor);
  const players = team.playerIds
    .map((pid) => rosterMap.get(pid))
    .filter((p): p is PlayerProfile => Boolean(p));

  const avgOvr =
    players.length > 0
      ? Math.round(
          players.reduce(
            (sum, p) => sum + calculateOverall(p.stats, p.position, p.craqueBonus),
            0,
          ) / players.length,
        )
      : 0;

  const needsPlayer = players.length === 0;
  const openSlots = Math.max(0, teamSize - players.length);
  const totalSlots = players.length + openSlots;
  const compactWidth = totalSlots >= 3;

  return (
    <div
      data-testid={`draft-team-card-${team.id}`}
      className={`flex flex-col overflow-hidden rounded-2xl border transition-all ${
        needsPlayer
          ? 'border-[#F87171]/55 bg-[#170F12]'
          : 'border-white/[0.1] bg-[#11151C]'
      }`}
    >
      {/* Top Club Crest + Prominent GER Overall Shield Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0D1117] px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <ClubShieldBadge
            shortName={team.shortName}
            clubName={team.name}
            color={team.color}
            size="md"
          />

          <span aria-hidden="true" className="h-9 w-px shrink-0 bg-white/[0.12]" />

          <ClubGerShieldBadge rating={avgOvr} isEmpty={needsPlayer} />

          <div className="min-w-0 pl-0.5">
            <span
              className="block truncate font-display text-[17px] font-extrabold leading-tight tracking-tight uppercase sm:text-lg"
              style={{ color: readableColor }}
            >
              {team.name}
            </span>
            <span className="mt-0.5 block font-mono-num text-xs font-medium text-[#8F99A8]">
              {players.length}/{teamSize} {players.length === 1 ? 'jogador' : 'jogadores'}
            </span>
          </div>
        </div>

        {canRemoveClub && onRemoveClub && (
          <button
            type="button"
            aria-label={`Remover ${team.name}`}
            onClick={onRemoveClub}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#F87171]/30 bg-[#231216] text-[#FCA5A5] transition-colors hover:border-[#F87171]/60 hover:bg-[#35171D]"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Pitch Stage with Full-Detail Realistic Player Cards */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#08100C] via-[#102619] to-[#173623] px-3 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6">
        <svg
          aria-hidden="true"
          viewBox="0 0 360 170"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        >
          <rect x="0" y="34" width="360" height="32" fill="rgba(255,255,255,0.025)" />
          <rect x="0" y="98" width="360" height="34" fill="rgba(255,255,255,0.025)" />
          <line x1="0" y1="30" x2="360" y2="30" stroke="rgba(28,232,107,0.18)" strokeWidth="1" />
          <polygon
            points="100,30 260,30 290,94 70,94"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.2"
          />
          <path
            d="M142 94 A42 22 0 0 0 218 94"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.2"
          />
          <line x1="0" y1="168" x2="360" y2="168" stroke="rgba(28,232,107,0.16)" strokeWidth="1" />
        </svg>

        <div
          className={`relative z-10 flex items-end justify-center ${
            compactWidth ? 'gap-1.5 sm:gap-3' : 'gap-3 sm:gap-6'
          }`}
        >
          {players.map((p, idx) => (
            <MiniFcPlayerCard
              key={p.id}
              player={p}
              team={team}
              compactWidth={compactWidth}
              elevated={totalSlots === 3 && idx === 1}
              onClick={() => onClickPlayerCard(p.id)}
            />
          ))}

          {Array.from({ length: openSlots }).map((_, idx) => {
            const visualIndex = players.length + idx;
            return (
              <EmptyFcSlotCard
                key={`empty-${idx}`}
                teamId={team.id}
                slotIndex={idx}
                isUrgent={needsPlayer && idx === 0}
                compactWidth={compactWidth}
                elevated={totalSlots === 3 && visualIndex === 1}
                onClick={onClickAddSlot}
              />
            );
          })}
        </div>

        <div className="relative z-10 mt-4 text-center font-mono-num text-[11px] font-medium tracking-[0.04em] text-[#A2CEB1] uppercase">
          Toque na cartinha para trocar, remover ou adicionar
        </div>
      </div>
    </div>
  );
};
