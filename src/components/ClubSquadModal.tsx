import React, { useMemo, useState } from 'react';
import { getReadableClubColor } from '../game/legendary';
import { calculateOverall, getPositionShort } from '../game/rules';
import type { PlayerProfile, TournamentTeam } from '../game/types';
import {
  CheckMarkIcon,
  CloseCrossIcon,
  ClubShieldBadge,
  CountryFlagIcon,
  PlusCleanIcon,
  SwitchPlayerIcon,
} from './GameIcons';

interface ClubSquadModalProps {
  team: TournamentTeam;
  allTeams: TournamentTeam[];
  roster: PlayerProfile[];
  teamSize: number;
  initialReplacePlayerId?: string;
  onAssignOrSwap: (incomingPlayerId: string, replacePlayerId?: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onClose: () => void;
}

export const ClubSquadModal: React.FC<ClubSquadModalProps> = ({
  team,
  allTeams,
  roster,
  teamSize,
  initialReplacePlayerId,
  onAssignOrSwap,
  onRemovePlayer,
  onClose,
}) => {
  const [replaceTargetId, setReplaceTargetId] = useState<string | undefined>(
    initialReplacePlayerId,
  );

  const rosterMap = useMemo(() => {
    const map = new Map<string, PlayerProfile>();
    for (const p of roster) map.set(p.id, p);
    return map;
  }, [roster]);

  const ownerMap = useMemo(() => {
    const map = new Map<string, TournamentTeam>();
    for (const t of allTeams) {
      for (const pid of t.playerIds) map.set(pid, t);
    }
    return map;
  }, [allTeams]);

  const activeReplaceId =
    replaceTargetId && team.playerIds.includes(replaceTargetId) ? replaceTargetId : undefined;
  const replacePlayer = activeReplaceId ? rosterMap.get(activeReplaceId) : undefined;

  const currentPlayers = team.playerIds
    .map((pid) => rosterMap.get(pid))
    .filter((p): p is PlayerProfile => Boolean(p));

  const freePlayers = roster.filter(
    (p) => !team.playerIds.includes(p.id) && !ownerMap.has(p.id),
  );
  const otherClubPlayers = roster.filter(
    (p) => !team.playerIds.includes(p.id) && ownerMap.has(p.id),
  );

  const readableClubColor = getReadableClubColor(team.color, team.trimColor);
  const isFull = team.playerIds.length >= teamSize;

  const handlePickIncoming = (incomingId: string) => {
    onAssignOrSwap(incomingId, activeReplaceId);
    setReplaceTargetId(undefined);
  };

  return (
    <div
      data-testid="club-squad-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Escalar jogadores em ${team.name}`}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/[0.08] bg-[#101318] shadow-[0_24px_80px_rgba(0,0,0,0.82)] sm:rounded-2xl">
        {/* Mobile Grab Handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-9 rounded-full bg-white/15" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <ClubShieldBadge
              shortName={team.shortName}
              clubName={team.name}
              color={team.color}
              size="sm"
            />
            <div className="min-w-0">
              <h2
                className="truncate font-display text-lg font-bold leading-tight sm:text-xl"
                style={{ color: readableClubColor }}
              >
                {team.name}
              </h2>
              <p className="mt-0.5 font-mono-num text-xs text-[#7F8A9A]">
                {team.playerIds.length}/{teamSize}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Fechar janela de jogadores"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#8B95A5] transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Active Card Action Banner: 1-tap Swap or Remove */}
        {replacePlayer && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.07] bg-[#151A22] px-5 py-3 text-[13px] text-[#DCE2EA]">
            <span className="flex items-center gap-2 font-medium min-w-0">
              <SwitchPlayerIcon className="h-4 w-4 shrink-0 text-[#9AA4B2]" />
              <span className="truncate">
                Trocar <strong className="text-white">{replacePlayer.name}</strong>
              </span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-testid="banner-remove-player-btn"
                onClick={() => {
                  const idToRemove = replacePlayer.id;
                  setReplaceTargetId(undefined);
                  onRemovePlayer(idToRemove);
                }}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#F87171]/30 px-3 text-xs font-medium text-[#FCA5A5] transition-colors hover:bg-[#F87171]/15"
              >
                Remover
              </button>
              <button
                type="button"
                onClick={() => setReplaceTargetId(undefined)}
                className="min-h-[38px] cursor-pointer rounded-lg px-2.5 text-xs font-medium text-[#8B95A5] hover:bg-white/[0.06] hover:text-white"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="street-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 1. Current Squad Members */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[#7F8A9A] uppercase">
                No Time ({currentPlayers.length}/{teamSize})
              </span>
              {currentPlayers.length === 0 && (
                <span className="text-xs text-[#FCA5A5]">Mínimo 1 jogador</span>
              )}
            </div>

            {currentPlayers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.12] px-4 py-4 text-center text-xs text-[#7F8A9A]">
                Escolha um jogador abaixo.
              </div>
            ) : (
              <div className="divide-y divide-white/[0.05] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D1014]">
                {currentPlayers.map((p) => {
                  const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
                  const isSelectedForSwap = activeReplaceId === p.id;
                  return (
                    <div
                      key={p.id}
                      data-testid={`modal-current-player-${p.id}`}
                      className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors ${
                        isSelectedForSwap ? 'bg-white/[0.06]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlagIcon code={p.nationality} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-white">
                            {p.name}
                          </div>
                          <div className="font-mono-num text-[11px] text-[#7F8A9A]">
                            {getPositionShort(p.position)} · {ovr}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          data-testid={`modal-swap-target-${p.id}`}
                          onClick={() =>
                            setReplaceTargetId((prev) => (prev === p.id ? undefined : p.id))
                          }
                          className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                            isSelectedForSwap
                              ? 'border-white bg-[#F2F4F7] text-[#0A0C0F]'
                              : 'border-white/[0.1] bg-white/[0.04] text-[#DCE2EA] hover:bg-white/[0.09]'
                          }`}
                        >
                          <SwitchPlayerIcon className="h-3.5 w-3.5" />
                          <span>Trocar</span>
                        </button>

                        <button
                          type="button"
                          data-testid={`modal-remove-player-${p.id}`}
                          aria-label={`Remover ${p.name} de ${team.name}`}
                          onClick={() => {
                            if (activeReplaceId === p.id) setReplaceTargetId(undefined);
                            onRemovePlayer(p.id);
                          }}
                          className="flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-lg text-[#6E7887] transition-colors hover:bg-white/[0.06] hover:text-[#F87171]"
                        >
                          <CloseCrossIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Free Players (No Club) */}
          {freePlayers.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[#7F8A9A] uppercase">
                Disponíveis ({freePlayers.length})
              </span>

              <div className="divide-y divide-white/[0.05] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D1014]">
                {freePlayers.map((p) => {
                  const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlagIcon code={p.nationality} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#F2F4F7]">
                            {p.name}
                          </div>
                          <div className="font-mono-num text-[11px] text-[#7F8A9A]">
                            {getPositionShort(p.position)} · {ovr}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`pick-player-${team.id}-${p.id}`}
                        onClick={() => handlePickIncoming(p.id)}
                        className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                          activeReplaceId || isFull
                            ? 'border border-white/[0.12] bg-white/[0.05] text-[#F2F4F7] hover:bg-white/[0.1]'
                            : 'bg-[#F2F4F7] text-[#0A0C0F] hover:bg-white'
                        }`}
                      >
                        {activeReplaceId || isFull ? (
                          <>
                            <SwitchPlayerIcon className="h-3.5 w-3.5" />
                            <span>Trocar</span>
                          </>
                        ) : (
                          <>
                            <PlusCleanIcon className="h-3.5 w-3.5" />
                            <span>Colocar</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Players Currently in Other Clubs */}
          {otherClubPlayers.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="font-mono-num text-[11px] font-medium tracking-[0.06em] text-[#7F8A9A] uppercase">
                Em Outros Clubes ({otherClubPlayers.length})
              </span>

              <div className="divide-y divide-white/[0.05] overflow-hidden rounded-xl border border-white/[0.07] bg-[#0D1014]">
                {otherClubPlayers.map((p) => {
                  const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
                  const owner = ownerMap.get(p.id);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2.5 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlagIcon code={p.nationality} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-[#DCE2EA]">
                            {p.name}
                          </div>
                          <div className="flex items-center gap-1.5 font-mono-num text-[11px] text-[#7F8A9A]">
                            <span>{ovr}</span>
                            {owner && (
                              <>
                                <span>·</span>
                                <span className="truncate">{owner.name}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`pick-player-${team.id}-${p.id}`}
                        onClick={() => handlePickIncoming(p.id)}
                        className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 text-xs font-medium text-[#DCE2EA] transition-colors hover:bg-white/[0.09] hover:text-white"
                      >
                        <SwitchPlayerIcon className="h-3.5 w-3.5" />
                        <span>{isFull || activeReplaceId ? 'Trocar' : 'Trazer'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-white/[0.06] bg-[#0D1014] px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-testid="close-club-squad-modal-btn"
            onClick={onClose}
            className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F2F4F7] text-sm font-semibold text-[#0A0C0F] transition-colors hover:bg-white"
          >
            <CheckMarkIcon className="h-4 w-4" />
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
