import React, { useState } from 'react';
import type { PlayerProfile } from '../game/types';
import { FifaPlayerCard } from './PlayerCardShowcase';

interface AttendancePanelProps {
  roster: PlayerProfile[];
  presentIds: Set<string>;
  autoTeamCount: number;
  onTogglePlayer: (playerId: string) => void;
  onSetAll: (present: boolean) => void;
  onQuickAddFriend: (name: string) => void;
}

export const AttendancePanel: React.FC<AttendancePanelProps> = ({
  roster,
  presentIds,
  autoTeamCount,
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
      className="flex flex-col gap-5 rounded-2xl border border-white/[0.08] bg-[#10141E] p-4 sm:gap-6 sm:p-6"
    >
      {/* Header: Title + Confirmed Count & Auto Teams + Quick All ON/OFF */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <h2 className="font-display text-lg font-extrabold tracking-[0.03em] text-white uppercase sm:text-xl">
            Lista de Presença
          </h2>
          <span
            data-testid="attendance-count-badge"
            className={`inline-flex items-center rounded-full border px-3 py-1 font-mono-num text-xs font-bold ${
              presentCount >= 2
                ? 'border-[#1CE86B]/40 bg-[#0A2518] text-[#1CE86B]'
                : 'border-[#F87171]/45 bg-[#261216] text-[#FCA5A5]'
            }`}
          >
            {presentCount}/{roster.length} ON
          </span>
          {presentCount >= 2 && (
            <span
              data-testid="auto-team-count-badge"
              className="inline-flex items-center rounded-full border border-white/[0.1] bg-[#161C29] px-3 py-1 font-mono-num text-xs font-semibold text-[#CBD5E1]"
            >
              {autoTeamCount} {autoTeamCount === 1 ? 'time' : 'times'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button
            type="button"
            data-testid="attendance-all-on-btn"
            onClick={() => onSetAll(true)}
            className="min-h-[42px] cursor-pointer rounded-full border border-[#1CE86B]/35 bg-[#0A2216] px-4 text-[13px] font-bold text-[#86EFAC] transition-colors hover:border-[#1CE86B] hover:bg-[#1CE86B] hover:text-[#06130B] whitespace-nowrap"
          >
            Todos ON
          </button>
          <button
            type="button"
            data-testid="attendance-all-off-btn"
            onClick={() => onSetAll(false)}
            className="min-h-[42px] cursor-pointer rounded-full border border-white/[0.14] bg-[#161C29] px-4 text-[13px] font-bold text-[#B8C4D4] transition-colors hover:border-[#EF4444]/55 hover:bg-[#2A1315] hover:text-[#FCA5A5] whitespace-nowrap"
          >
            Todos OFF
          </button>
        </div>
      </div>

      {/* Player Attendance Grid: Cartinha + ON/OFF Switch */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-3">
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
              className={`group flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border px-5 py-3 text-left transition-all active:scale-[0.985] sm:px-4 sm:py-3.5 ${
                isOn
                  ? 'border-[#1CE86B]/55 bg-[#091812] shadow-[0_6px_20px_rgba(28,232,107,0.08)] hover:border-[#1CE86B]/80'
                  : 'border-[#243047] bg-[#0B101D] hover:border-[#394A6B]'
              }`}
            >
              {/* Player FIFA Card (Cartinha) */}
              <div
                className={`w-[84px] shrink-0 transition-all duration-200 sm:w-[90px] ${
                  isOn ? 'opacity-100 scale-100' : 'opacity-45 grayscale-[45%] scale-[0.97]'
                }`}
              >
                <FifaPlayerCard player={player} compact />
              </div>

              {/* Iconic ON / OFF Pill Toggle Switch */}
              <div
                aria-hidden="true"
                className={`relative flex h-12 w-[104px] shrink-0 items-center rounded-full px-1.5 transition-colors duration-200 ${
                  isOn
                    ? 'bg-[#168A53] shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]'
                    : 'bg-[#BA261C] shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)]'
                }`}
              >
                <span
                  className={`w-full font-display text-[15px] font-black tracking-[0.06em] text-white uppercase transition-all ${
                    isOn ? 'pl-3 text-left' : 'pr-3 text-right'
                  }`}
                >
                  {isOn ? 'ON' : 'OFF'}
                </span>
                <span
                  className={`absolute top-1.5 h-9 w-9 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.38)] transition-all duration-200 ${
                    isOn ? 'right-1.5' : 'left-1.5'
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Clean, Spacious Quick-Add Friend Card — NO wall of text */}
      <form
        onSubmit={handleSubmitFriend}
        data-testid="quick-add-friend-card"
        className="flex flex-col gap-3.5 rounded-2xl border-2 border-dashed border-[#F5B400]/70 bg-[#0C1222] p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-[17px] font-extrabold tracking-tight text-white sm:text-lg">
            Chegou um amigo novo?
          </span>
          <span className="shrink-0 rounded-full border border-[#F5B400]/35 bg-[#1F1A0B] px-3 py-1 font-mono-num text-[11px] font-bold text-[#FDE047] uppercase">
            Entra em OFF
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            data-testid="quick-add-friend-input"
            maxLength={24}
            value={friendName}
            onChange={(e) => setFriendName(e.target.value)}
            placeholder="Nome do amigo"
            className="h-[50px] min-h-[50px] w-full rounded-full border border-white/20 bg-[#080C18] px-5 text-base font-medium text-white placeholder-[#8390A6] focus:border-[#F5B400] focus:outline-none sm:flex-1 sm:text-[15px]"
          />
          <button
            type="submit"
            data-testid="quick-add-friend-btn"
            disabled={!friendName.trim()}
            className="min-h-[50px] shrink-0 cursor-pointer rounded-full bg-[#F5B400] px-7 font-display text-[15px] font-extrabold text-[#110D03] shadow-[0_6px_20px_rgba(245,180,0,0.28)] transition-all hover:bg-[#FFBE14] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            + Adicionar
          </button>
        </div>
      </form>
    </div>
  );
};
