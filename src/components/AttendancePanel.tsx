import React, { useState } from 'react';
import type { PlayerProfile } from '../game/types';
import { ShuffleCleanIcon } from './GameIcons';
import { FifaPlayerCard } from './PlayerCardShowcase';

interface AttendancePanelProps {
  roster: PlayerProfile[];
  presentIds: Set<string>;
  autoTeamCount: number;
  canDrawSquads?: boolean;
  onDrawSquads?: () => void;
  onTogglePlayer: (playerId: string) => void;
  onSetAll: (present: boolean) => void;
  onQuickAddFriend: (name: string) => void;
}

export const AttendancePanel: React.FC<AttendancePanelProps> = ({
  roster,
  presentIds,
  autoTeamCount,
  canDrawSquads = true,
  onDrawSquads,
  onTogglePlayer,
  onSetAll,
  onQuickAddFriend,
}) => {
  const [friendName, setFriendName] = useState('');

  const presentCount = roster.reduce((sum, p) => sum + (presentIds.has(p.id) ? 1 : 0), 0);

  const handleSubmitFriend = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendName.trim();
    if (!cleaned) return;
    onQuickAddFriend(cleaned);
    setFriendName('');
  };

  return (
    <div
      data-testid="attendance-panel"
      className="flex flex-col gap-5 rounded-2xl border border-white/[0.07] bg-[#101318] p-4 sm:gap-6 sm:p-6"
    >
      {/* Clean Header: Title + Unboxed Metadata + Subtle Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold tracking-tight text-[#F2F4F7] sm:text-xl">
            Presença
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num text-xs text-[#8B95A5]">
            <span
              data-testid="attendance-count-badge"
              className={presentCount >= 2 ? 'text-[#4ADE80]' : 'text-[#F87171]'}
            >
              {presentCount}/{roster.length} confirmados
            </span>
            {presentCount >= 2 && (
              <>
                <span aria-hidden="true" className="text-white/20">·</span>
                <span data-testid="auto-team-count-badge" className="text-[#CBD5E1]">
                  {autoTeamCount} {autoTeamCount === 1 ? 'time' : 'times'}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="inline-flex items-center gap-1 self-start rounded-xl border border-white/[0.07] bg-white/[0.03] p-1 sm:self-auto">
          <button
            type="button"
            data-testid="attendance-all-on-btn"
            onClick={() => onSetAll(true)}
            className="min-h-[38px] cursor-pointer rounded-lg px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:bg-white/[0.08] hover:text-white whitespace-nowrap"
          >
            Todos ON
          </button>
          <button
            type="button"
            data-testid="attendance-all-off-btn"
            onClick={() => onSetAll(false)}
            className="min-h-[38px] cursor-pointer rounded-lg px-3.5 text-xs font-medium text-[#8B95A5] transition-colors hover:bg-white/[0.08] hover:text-white whitespace-nowrap"
          >
            Todos OFF
          </button>
        </div>
      </div>

      {/* Player Attendance Grid: Cartinha + Sleek Switch */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
        {roster.map((player) => {
          const isOn = presentIds.has(player.id);
          return (
            <button
              key={player.id}
              type="button"
              role="switch"
              aria-checked={isOn}
              aria-label={`${player.name} — ${isOn ? 'Confirmado (ON)' : 'Fora (OFF)'}`}
              data-testid={`attendance-row-${player.id}`}
              data-present={isOn ? 'true' : 'false'}
              onClick={() => onTogglePlayer(player.id)}
              className={`group flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-left transition-all active:scale-[0.988] ${
                isOn
                  ? 'border-white/[0.11] bg-[#141820] hover:border-white/[0.2]'
                  : 'border-white/[0.05] bg-[#0D1015] hover:border-white/[0.11]'
              }`}
            >
              {/* Player FIFA Card (Cartinha) */}
              <div
                className={`w-[82px] shrink-0 transition-all duration-200 sm:w-[86px] ${
                  isOn ? 'opacity-100 scale-100' : 'opacity-35 grayscale-[60%] scale-[0.97]'
                }`}
              >
                <FifaPlayerCard player={player} compact />
              </div>

              {/* Refined iOS-Style Switch with Calm Label */}
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <div
                  aria-hidden="true"
                  className={`relative flex h-9 w-[66px] items-center rounded-full p-1 transition-colors duration-200 ${
                    isOn ? 'bg-[#1F9D55]' : 'bg-[#262C37]'
                  }`}
                >
                  <span
                    className={`h-7 w-7 rounded-full bg-white shadow-[0_1px_4px_rgba(0,0,0,0.4)] transition-transform duration-200 ${
                      isOn ? 'translate-x-[30px]' : 'translate-x-0'
                    }`}
                  />
                </div>
                <span
                  aria-hidden="true"
                  className={`font-mono-num text-[10px] font-semibold tracking-[0.08em] uppercase ${
                    isOn ? 'text-[#4ADE80]' : 'text-[#647082]'
                  }`}
                >
                  {isOn ? 'ON' : 'OFF'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quiet Inline Quick-Add Friend Row + Sortear Elenco directly below Adicionar */}
      <div className="flex flex-col gap-2.5 border-t border-white/[0.06] pt-4">
        <form
          onSubmit={handleSubmitFriend}
          data-testid="quick-add-friend-card"
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            data-testid="quick-add-friend-input"
            maxLength={24}
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
            placeholder="Adicionar amigo à lista..."
            className="h-[46px] min-h-[46px] w-full rounded-xl border border-white/[0.08] bg-[#0B0E12] px-4 text-sm font-medium text-white placeholder-[#647082] transition-colors focus:border-white/[0.25] focus:outline-none sm:flex-1"
          />
          <button
            type="submit"
            data-testid="quick-add-friend-btn"
            disabled={!friendName.trim()}
            className="min-h-[46px] shrink-0 cursor-pointer rounded-xl bg-[#F2F4F7] px-5 text-sm font-semibold text-[#0A0C0F] transition-all hover:bg-white active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-35"
          >
            Adicionar
          </button>
        </form>

        {onDrawSquads && (
          <button
            type="button"
            data-testid="reshuffle-teams-btn"
            disabled={!canDrawSquads}
            onClick={onDrawSquads}
            className="btn-carbon flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-[13px] font-semibold text-[#F2F4F7] whitespace-nowrap transition-colors active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-35 sm:w-auto sm:self-end"
          >
            <ShuffleCleanIcon className="h-3.5 w-3.5 text-[#9AA4B2]" />
            Sortear Elenco
          </button>
        )}
      </div>
    </div>
  );
};
