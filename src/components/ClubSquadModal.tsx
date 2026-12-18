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
      <div className="animate-sheet-up flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/[0.1] bg-[#10141B] shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:rounded-2xl">
        {/* Mobile Grab Handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <ClubShieldBadge
              shortName={team.shortName}
              clubName={team.name}
              color={team.color}
              size="sm"
            />
            <div className="min-w-0">
              <h2
                className="truncate font-display text-xl font-bold leading-tight"
                style={{ color: readableClubColor }}
              >
                {team.name}
              </h2>
              <p className="mt-0.5 font-mono-num text-xs text-[#9AA4B2]">
                {team.playerIds.length}/{teamSize}{' '}
                {team.playerIds.length === 1 ? 'jogador escalado' : 'jogadores escalados'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Fechar janela de jogadores"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/[0.1] bg-[#161B23] text-[#C6CFD9] transition-colors hover:border-white/25 hover:text-white"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Active Card Action Banner: 1-tap Swap or Remove */}
        {replacePlayer && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#F59E0B]/30 bg-[#261B0A] px-5 py-3 text-[13px] text-[#FDE68A]">
            <span className="flex items-center gap-2 font-medium min-w-0">
              <SwitchPlayerIcon className="h-4 w-4 shrink-0 text-[#F59E0B]" />
              <span className="truncate">
                <strong className="text-white">{replacePlayer.name}</strong> — escolha quem entra ou
                remova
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
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#F87171]/45 bg-[#35151B] px-3 text-xs font-bold text-[#FCA5A5] transition-colors hover:bg-[#F87171] hover:text-[#180A0C]"
              >
                <CloseCrossIcon className="h-3.5 w-3.5" />
                <span>Remover</span>
              </button>
              <button
                type="button"
                onClick={() => setReplaceTargetId(undefined)}
                className="min-h-[40px] cursor-pointer rounded-xl border border-[#F59E0B]/40 px-3 text-xs font-semibold text-[#FDE68A] hover:bg-[#F59E0B]/20"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="street-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 1. Current Squad Members */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold tracking-[0.06em] text-[#1CE86B] uppercase">
                No Time ({currentPlayers.length}/{teamSize})
              </span>
              {currentPlayers.length === 0 && (
                <span className="text-xs font-medium text-[#FCA5A5]">
                  Adicione pelo menos 1 jogador
                </span>
              )}
            </div>

            {currentPlayers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#F87171]/40 bg-[#231215]/70 px-4 py-4 text-center text-[13px] text-[#FCA5A5]">
                Nenhum jogador neste clube. Escolha um jogador abaixo.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {currentPlayers.map((p) => {
                  const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
                  const isSelectedForSwap = activeReplaceId === p.id;
                  return (
                    <div
                      key={p.id}
                      data-testid={`modal-current-player-${p.id}`}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 transition-colors ${
                        isSelectedForSwap
                          ? 'border-[#F59E0B] bg-[#241A0B]'
                          : 'border-[#1CE86B]/30 bg-[#0D1A13]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlagIcon code={p.nationality} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-semibold text-white">
                            {p.name}
                          </div>
                          <div className="font-mono-num text-xs text-[#9AA4B2]">
                            {getPositionShort(p.position)} · OVR {ovr}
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
                          className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-[13px] font-semibold transition-colors ${
                            isSelectedForSwap
                              ? 'border-[#F59E0B] bg-[#F59E0B] text-[#171107]'
                              : 'border-[#F59E0B]/35 bg-[#231A0B] text-[#FCD34D] hover:bg-[#F59E0B]/20'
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
                          className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#F87171]/35 bg-[#271216] px-3 text-[13px] font-semibold text-[#FCA5A5] transition-colors hover:border-[#F87171]/70 hover:bg-[#3A171D]"
                        >
                          <CloseCrossIcon className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Remover</span>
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
            <div className="flex flex-col gap-2.5">
              <span className="font-display text-xs font-bold tracking-[0.06em] text-[#9AA4B2] uppercase">
                Disponíveis ({freePlayers.length})
              </span>

              <div className="flex flex-col gap-2">
                {freePlayers.map((p) => {
                  const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-[#151A22] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlagIcon code={p.nationality} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-medium text-[#F4F6F9]">
                            {p.name}
                          </div>
                          <div className="font-mono-num text-xs text-[#8F99A8]">
                            {getPositionShort(p.position)} · OVR {ovr}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`pick-player-${team.id}-${p.id}`}
                        onClick={() => handlePickIncoming(p.id)}
                        className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-bold transition-colors ${
                          activeReplaceId || isFull
                            ? 'border border-[#F59E0B]/45 bg-[#251C0C] text-[#FCD34D] hover:bg-[#F59E0B] hover:text-[#171107]'
                            : 'bg-[#1CE86B] text-[#06130B] hover:bg-[#34F27F]'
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
            <div className="flex flex-col gap-2.5">
              <span className="font-display text-xs font-bold tracking-[0.06em] text-[#9AA4B2] uppercase">
                Em Outros Clubes ({otherClubPlayers.length})
              </span>

              <div className="flex flex-col gap-2">
                {otherClubPlayers.map((p) => {
                  const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
                  const owner = ownerMap.get(p.id);
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-white/[0.06] bg-[#12161E] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlagIcon code={p.nationality} size="xs" />
                        <div className="min-w-0">
                          <div className="truncate text-[15px] font-medium text-[#E4ECE7]">
                            {p.name}
                          </div>
                          <div className="flex items-center gap-1.5 font-mono-num text-xs text-[#8F99A8]">
                            <span>OVR {ovr}</span>
                            {owner && (
                              <>
                                <span>·</span>
                                <span className="truncate text-[#B5C0D0]">{owner.name}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`pick-player-${team.id}-${p.id}`}
                        onClick={() => handlePickIncoming(p.id)}
                        className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#231A0B] px-3.5 text-[13px] font-semibold text-[#FCD34D] transition-colors hover:bg-[#F59E0B] hover:text-[#171107]"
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
        <div className="border-t border-white/[0.08] bg-[#0D1015] px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            data-testid="close-club-squad-modal-btn"
            onClick={onClose}
            className="btn-emerald flex min-h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl font-display text-[15px] font-bold tracking-[0.04em] uppercase"
          >
            <CheckMarkIcon className="h-4 w-4" />
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
