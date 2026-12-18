import React, { useEffect, useMemo, useRef, useState } from 'react';
import { HAIR_STYLE_OPTIONS, SKIN_TONE_PRESETS } from '../game/roster';
import {
  ALL_PLAYER_POSITIONS,
  calculateOverall,
  clampCraqueBonus,
  COUNTRY_CODES,
  COUNTRY_META,
  getOverallTier,
  getOverallTierLabel,
  getPositionAttributeMeta,
  getPositionFullLabel,
  getPositionShort,
} from '../game/rules';
import type { CountryCode, HairStyle, PlayerProfile } from '../game/types';
import { CloseCrossIcon, CountryFlagIcon, PlusCleanIcon, TuneOvrIcon } from './GameIcons';
import { NewPlayerModal } from './NewPlayerModal';
import { FifaPlayerCard, StatRadarChart, TIER_THEMES } from './PlayerCardShowcase';

interface RosterViewProps {
  roster: PlayerProfile[];
  onSaveRoster: (nextRoster: PlayerProfile[]) => void;
}

const TIER_GUIDE = [
  { key: 'silver' as const, range: '≤79', label: 'Prata' },
  { key: 'gold' as const, range: '80–83', label: 'Ouro' },
  { key: 'diamond' as const, range: '84–89', label: 'Diamante' },
  { key: 'purple' as const, range: '90–99', label: 'Roxo' },
];

const CRAQUE_BONUS_OPTIONS = [0, 1, 2, 3] as const;

export const RosterView: React.FC<RosterViewProps> = ({ roster, onSaveRoster }) => {
  const [activeId, setActiveId] = useState<string>(roster[0]?.id ?? '');
  const [showNewPlayerModal, setShowNewPlayerModal] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'edit' | 'ranking' | 'card'>('edit');

  const current = roster.find((p) => p.id === activeId) ?? roster[0];
  const [nameDraft, setNameDraft] = useState<string>(current?.name ?? '');
  const [numberDraft, setNumberDraft] = useState<string>(String(current?.number ?? 10));
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    if (current) {
      setNameDraft(current.name);
      setNumberDraft(String(current.number));
    }
  }, [current?.id]);

  useEffect(() => {
    if (!current) return;
    const btn = pillRefs.current[current.id];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [current?.id, roster.length]);

  const rankedRoster = useMemo(() => {
    return roster
      .map((player, index) => {
        const bonus = clampCraqueBonus(player.craqueBonus);
        const ovr = calculateOverall(player.stats, player.position, bonus);
        const tier = getOverallTier(ovr);
        return { player, index, ovr, tier, bonus };
      })
      .sort((a, b) => {
        if (b.ovr !== a.ovr) return b.ovr - a.ovr;
        return a.index - b.index;
      });
  }, [roster]);

  const squadAverage = useMemo(() => {
    if (rankedRoster.length === 0) return '0,0';
    const sum = rankedRoster.reduce((acc, item) => acc + item.ovr, 0);
    return (sum / rankedRoster.length).toFixed(1).replace('.', ',');
  }, [rankedRoster]);

  const currentBonus = current ? clampCraqueBonus(current.craqueBonus) : 0;
  const ovr = current ? calculateOverall(current.stats, current.position, currentBonus) : 75;
  const tier = getOverallTier(ovr);
  const tierTheme = TIER_THEMES[tier];
  const dynamicAttrs = current ? getPositionAttributeMeta(current.position) : [];

  const updateCurrent = (updater: (p: PlayerProfile) => PlayerProfile) => {
    if (!current) return;
    const next = roster.map((p) => (p.id === current.id ? updater(p) : p));
    onSaveRoster(next);
  };

  const handleCreatePlayer = (newFriend: PlayerProfile) => {
    if (roster.length >= 32) return;
    const next = [...roster, newFriend];
    onSaveRoster(next);
    setActiveId(newFriend.id);
    setNameDraft(newFriend.name);
    setNumberDraft(String(newFriend.number));
    setShowNewPlayerModal(false);
  };

  const handleRemovePlayer = (playerId: string) => {
    if (roster.length <= 2) return;
    const next = roster.filter((p) => p.id !== playerId);
    onSaveRoster(next);
    if (activeId === playerId) {
      setActiveId(next[0]?.id ?? '');
    }
  };

  const commitName = (raw: string) => {
    if (!current) return;
    const trimmed = raw.trim();
    if (!trimmed) {
      setNameDraft(current.name);
      return;
    }
    const clean = trimmed.slice(0, 14);
    setNameDraft(clean);
    if (clean !== current.name) {
      updateCurrent((p) => ({ ...p, name: clean }));
    }
  };

  const commitNumber = (raw: string) => {
    if (!current) return;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) {
      setNumberDraft(String(current.number));
      return;
    }
    const clamped = Math.max(1, Math.min(99, parsed));
    setNumberDraft(String(clamped));
    if (clamped !== current.number) {
      updateCurrent((p) => ({ ...p, number: clamped }));
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !current) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const targetW = 240;
        const targetH = 280;
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(targetW / img.width, targetH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (targetW - drawW) / 2;
        const dy = Math.min(0, (targetH - drawH) * 0.25);
        ctx.drawImage(img, dx, dy, drawW, drawH);
        const optimized = canvas.toDataURL('image/webp', 0.84);
        updateCurrent((p) => ({
          ...p,
          appearance: { ...p.appearance, photoUrl: optimized },
        }));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const renderRankingCard = () => (
    <div
      data-testid="squad-ranking-card"
      className="flex flex-col rounded-2xl border border-white/[0.08] bg-[#13171F] p-4 sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2 border-b border-white/[0.06] pb-3.5">
        <div>
          <h2 className="font-display text-[17px] font-bold tracking-tight text-[#F4F6F9]">
            Ranking Geral do Elenco
          </h2>
          <p
            data-testid="squad-average-value"
            className="mt-1 font-mono-num text-xs text-[#9AA4B2]"
          >
            Média do elenco: <span className="font-bold text-[#E4ECE7]">{squadAverage}</span>
          </p>
        </div>
        <span className="font-mono-num text-xs font-semibold text-[#7A8494]">
          {rankedRoster.length} jog.
        </span>
      </div>

      <div className="mt-3 flex flex-col gap-1.5">
        {rankedRoster.map((item, rankIdx) => {
          const isSelected = item.player.id === current?.id;
          const pTheme = TIER_THEMES[item.tier];
          return (
            <button
              key={item.player.id}
              type="button"
              data-testid={`ranking-row-${item.player.id}`}
              onClick={() => {
                setActiveId(item.player.id);
                if (mobilePanel === 'ranking') setMobilePanel('edit');
              }}
              className={`grid min-h-[46px] w-full cursor-pointer grid-cols-[26px_1fr_34px_78px_28px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all ${
                isSelected
                  ? 'border-[#1CE86B]/70 bg-[#0B2318] shadow-[0_0_0_1px_rgba(28,232,107,0.22)]'
                  : 'border-transparent hover:border-white/[0.08] hover:bg-white/[0.03]'
              }`}
            >
              <span
                className={`font-mono-num text-xs font-semibold ${
                  isSelected ? 'text-[#1CE86B]' : 'text-[#8F99A8]'
                }`}
              >
                {rankIdx + 1}º
              </span>
              <span className="truncate font-display text-[14px] font-semibold text-[#F4F6F9]">
                {item.player.name}
              </span>
              <span className="text-center font-mono-num text-xs font-semibold text-[#9AA4B2]">
                {getPositionShort(item.player.position)}
              </span>
              <span
                className="inline-flex items-center justify-center rounded-full border px-2 py-0.5 text-[10.5px] font-bold leading-none whitespace-nowrap"
                style={{
                  backgroundColor: pTheme.pillBg,
                  borderColor: `${pTheme.badgeBorder}44`,
                  color: pTheme.pillText,
                }}
              >
                {getOverallTierLabel(item.tier)}
              </span>
              <span
                data-testid={`ranking-ovr-${item.player.id}`}
                className="text-right font-mono-num text-[15px] font-extrabold text-white"
              >
                {item.ovr}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      data-testid="roster-view"
      aria-label="Elenco e Overall"
      className="mx-auto flex w-full max-w-7xl flex-col gap-5 sm:gap-6"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1CE86B]/14 text-[#1CE86B]">
            <TuneOvrIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[#F4F6F9] uppercase leading-none sm:text-3xl">
              Elenco & Overall
            </h1>
            <p className="mt-1 font-mono-num text-xs text-[#9AA4B2]">
              {roster.length} jogadores · Média {squadAverage}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {current && roster.length > 2 && (
            <button
              type="button"
              data-testid="remove-player-btn"
              aria-label={`Remover ${current.name}`}
              onClick={() => handleRemovePlayer(current.id)}
              className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#F87171]/40 bg-[#271216] px-3.5 text-[13px] font-semibold text-[#FCA5A5] transition-colors hover:border-[#F87171]/70 hover:bg-[#38181E] whitespace-nowrap sm:px-4"
            >
              <CloseCrossIcon className="h-3.5 w-3.5" />
              <span>Remover</span>
            </button>
          )}

          {roster.length < 32 && (
            <button
              type="button"
              data-testid="add-player-btn"
              onClick={() => setShowNewPlayerModal(true)}
              className="btn-emerald flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-4 text-[13px] font-bold tracking-[0.04em] uppercase whitespace-nowrap sm:gap-2 sm:px-4.5"
            >
              <PlusCleanIcon className="h-4 w-4" />
              <span>Novo</span>
              <span className="hidden sm:inline">Jogador</span>
            </button>
          )}
        </div>
      </div>

      {/* Player Selector Strip (ranked order, auto-scrolls to active player) */}
      <div className="street-scroll flex items-center gap-2 overflow-x-auto pb-1.5">
        {rankedRoster.map(({ player: p, ovr: pOvr, tier: pTier }) => {
          const pTheme = TIER_THEMES[pTier];
          const isActive = p.id === current?.id;
          return (
            <button
              key={p.id}
              ref={(el) => {
                pillRefs.current[p.id] = el;
              }}
              type="button"
              data-testid={`roster-player-${p.id}`}
              onClick={() => setActiveId(p.id)}
              className={`flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 text-[13px] transition-all whitespace-nowrap ${
                isActive
                  ? 'btn-emerald font-bold'
                  : 'border border-white/[0.08] bg-[#161B23] font-medium text-[#C6CFD9] hover:border-white/[0.2] hover:text-white'
              }`}
            >
              <CountryFlagIcon code={p.nationality} size="xs" />
              <span>{p.name}</span>
              <span
                className="font-mono-num rounded px-1.5 py-0.5 text-[11px] font-bold leading-none"
                style={{
                  backgroundColor: pTheme.badgeBg,
                  color: pTheme.badgeText,
                }}
              >
                {pOvr}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Compact Summary + 3-Way Switcher (Editar | Ranking | Cartinha) */}
      {current && (
        <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#13171F] p-3.5 sm:flex-row sm:items-center sm:justify-between lg:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono-num text-[15px] font-black"
              style={{ backgroundColor: tierTheme.badgeBg, color: tierTheme.badgeText }}
            >
              {ovr}
            </span>
            <div className="min-w-0">
              <div className="truncate font-display text-[16px] font-bold leading-tight text-white">
                {current.name}
              </div>
              <div className="mt-0.5 font-mono-num text-xs text-[#9AA4B2]">
                {getPositionShort(current.position)} · {getOverallTierLabel(tier)}
                {currentBonus > 0 ? ` · +${currentBonus}` : ''}
              </div>
            </div>
          </div>

          <div className="grid w-full grid-cols-3 gap-1 rounded-xl border border-white/[0.06] bg-[#0D1015] p-1 sm:inline-flex sm:w-auto sm:shrink-0">
            {(
              [
                ['edit', 'Editar'],
                ['ranking', 'Ranking'],
                ['card', 'Cartinha'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                data-testid={`mobile-roster-tab-${key}`}
                onClick={() => setMobilePanel(key)}
                className={`min-h-[42px] cursor-pointer rounded-lg px-3 text-[13px] font-bold transition-colors ${
                  mobilePanel === key
                    ? 'bg-[#1CE86B] text-[#06130B]'
                    : 'text-[#9AA4B2] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Ranking View */}
      {mobilePanel === 'ranking' && <div className="lg:hidden">{renderRankingCard()}</div>}

      {/* Main Editor Grid: 3-column on desktop xl so Card + Dynamic Sliders + 12-player Ranking Geral all shine above the fold */}
      {current && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[290px_1fr] xl:grid-cols-[276px_1fr_344px]">
          {/* Column 1: Live FIFA Card + Stat Summary + Radar */}
          <div
            className={`flex-col items-center gap-4 rounded-2xl border border-white/[0.07] bg-[#13171F] p-4 sm:p-5 ${
              mobilePanel === 'card' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <FifaPlayerCard player={current} />

            {/* Compact Stat Summary Panel (Matching Reference) */}
            <div className="w-full rounded-xl border border-white/[0.07] bg-[#0D1016] p-3.5">
              <div className="flex items-start justify-between gap-2 border-b border-white/[0.06] pb-2.5">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span
                      data-testid="active-player-ovr"
                      className="font-mono-num text-3xl font-extrabold leading-none text-white"
                    >
                      {ovr}
                    </span>
                    <span className="font-mono-num text-xs font-bold text-[#8F99A8]">
                      {getPositionShort(current.position)}
                    </span>
                    {currentBonus > 0 && (
                      <span className="rounded bg-[#1CE86B]/18 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#1CE86B]">
                        +{currentBonus}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-display text-sm font-bold text-[#F4F6F9]">
                    {current.name}
                  </div>
                  <div className="text-[11px] text-[#7A8494]">
                    {getPositionFullLabel(current.position)}
                  </div>
                </div>
                <span
                  data-testid="active-player-tier-badge"
                  className="rounded-full px-2.5 py-1 font-mono-num text-[10.5px] font-bold whitespace-nowrap"
                  style={{
                    backgroundColor: tierTheme.badgeBg,
                    color: tierTheme.badgeText,
                  }}
                >
                  {getOverallTierLabel(tier)}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5">
                {dynamicAttrs.map((attr) => (
                  <div
                    key={attr.key}
                    className="flex items-center justify-between font-mono-num text-xs"
                  >
                    <span className="font-bold text-white">{current.stats[attr.key]}</span>
                    <span className="text-[#7A8494]">{attr.code}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="w-full border-t border-white/[0.06] pt-2">
              <div className="flex justify-center">
                <StatRadarChart stats={current.stats} position={current.position} tier={tier} />
              </div>
            </div>

            <div className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-[#8F99A8]">
              {TIER_GUIDE.map((item) => {
                const t = TIER_THEMES[item.key];
                const isCurrentTier = tier === item.key;
                return (
                  <span
                    key={item.key}
                    className={`flex items-center gap-1.5 ${
                      isCurrentTier ? 'font-semibold text-[#F4F6F9]' : 'text-[#7A8494]'
                    }`}
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: t.badgeBg }}
                    />
                    <span className="font-mono-num text-[10px]">{item.range}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* Column 2: Dynamic Position + Weighted Sliders + Craque Bonus + Identity */}
          <div
            className={`flex-col gap-5 sm:gap-6 ${
              mobilePanel === 'edit' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* Dynamic Position + Weighted Sliders + Craque Bonus Card */}
            <div className="rounded-2xl border border-white/[0.07] bg-[#13171F] p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/[0.06] pb-3.5">
                <div>
                  <span className="font-display text-[15px] font-bold tracking-[0.04em] text-[#F4F6F9] uppercase sm:text-base">
                    Posição (pesos dinâmicos)
                  </span>
                  <p className="mt-1 text-xs text-[#9AA4B2]">
                    {getPositionFullLabel(current.position)} · Overall ponderado estilo FIFA
                  </p>
                </div>
                <span
                  className="rounded-xl px-3.5 py-1.5 font-mono-num text-sm font-extrabold"
                  style={{
                    backgroundColor: tierTheme.badgeBg,
                    color: tierTheme.badgeText,
                  }}
                >
                  {ovr} · {getOverallTierLabel(tier)}
                </span>
              </div>

              {/* 5 Dynamic Position Pills (RUA | ATA | MEI | ZAG | GOL) */}
              <div className="mt-4 grid grid-cols-5 gap-1.5 rounded-2xl border border-white/[0.07] bg-[#0B0E14] p-1.5">
                {ALL_PLAYER_POSITIONS.map((pos) => {
                  const active = current.position === pos;
                  return (
                    <button
                      key={pos}
                      type="button"
                      data-testid={`pos-btn-${getPositionShort(pos)}`}
                      onClick={() => updateCurrent((p) => ({ ...p, position: pos }))}
                      className={`flex min-h-[46px] cursor-pointer flex-col items-center justify-center rounded-xl px-1.5 transition-all ${
                        active
                          ? 'bg-[#1CE86B] font-bold text-[#06130B] shadow-[0_0_16px_rgba(28,232,107,0.28)]'
                          : 'text-[#9AA4B2] hover:bg-white/[0.05] hover:text-white'
                      }`}
                    >
                      <span className="font-mono-num text-[13px] font-extrabold leading-none">
                        {getPositionShort(pos)}
                      </span>
                      <span className="mt-1 hidden text-[10.5px] leading-none opacity-85 sm:inline">
                        {pos === 'Zagueiro' ? 'Fixo' : pos}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 6 Weighted Live Attribute Sliders (40-99) */}
              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-x-7 sm:gap-y-6">
                {dynamicAttrs.map(({ key, label, code, weightPercent }) => {
                  const val = current.stats[key];
                  const statTier = getOverallTier(val);
                  const statColor = TIER_THEMES[statTier].radarStroke;
                  return (
                    <label key={key} className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between text-[13px] sm:text-sm">
                        <span className="flex items-center gap-2 font-medium text-[#E4ECE7]">
                          <span data-testid={`stat-label-${key}`}>
                            {label} ({code})
                          </span>
                          <span
                            data-testid={`stat-weight-${key}`}
                            className={`font-mono-num rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                              weightPercent >= 25
                                ? 'bg-[#1CE86B]/16 text-[#1CE86B]'
                                : weightPercent === 0
                                  ? 'bg-white/[0.04] text-[#647081]'
                                  : 'bg-white/[0.06] text-[#9AA4B2]'
                            }`}
                          >
                            {weightPercent}%
                          </span>
                        </span>
                        <span
                          data-testid={`stat-val-${key}`}
                          className="font-mono-num text-base font-extrabold"
                          style={{ color: statColor }}
                        >
                          {val}
                        </span>
                      </div>
                      <input
                        type="range"
                        data-stat={key}
                        aria-label={`${label} (${code})`}
                        min={40}
                        max={99}
                        value={val}
                        onChange={(e) =>
                          updateCurrent((p) => ({
                            ...p,
                            stats: { ...p.stats, [key]: Number(e.target.value) },
                          }))
                        }
                        className="street-range w-full cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>

              {/* Optional Craque Bonus (+0 to +3, capped at 99) */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                <div>
                  <span className="font-display text-[13px] font-bold tracking-[0.04em] text-[#E4ECE7] uppercase">
                    Bônus de Craque
                  </span>
                  <p className="mt-0.5 text-xs text-[#9AA4B2]">
                    Soma de 0 a +3 pontos no Overall final (máx. 99)
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0B0E14] p-1">
                  {CRAQUE_BONUS_OPTIONS.map((b) => {
                    const active = currentBonus === b;
                    return (
                      <button
                        key={b}
                        type="button"
                        data-testid={`craque-bonus-${b}`}
                        onClick={() => updateCurrent((p) => ({ ...p, craqueBonus: b }))}
                        className={`min-h-[42px] min-w-[48px] cursor-pointer rounded-lg px-3 font-mono-num text-[13px] font-extrabold transition-colors ${
                          active
                            ? 'bg-[#FACC15] text-[#1A1202] shadow-[0_0_14px_rgba(250,204,21,0.3)]'
                            : 'text-[#9AA4B2] hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        +{b}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Identity Card */}
            <div className="rounded-2xl border border-white/[0.07] bg-[#13171F] p-4 sm:p-6">
              <div className="border-b border-white/[0.06] pb-3.5">
                <span className="font-display text-[15px] font-bold tracking-[0.04em] text-[#E4ECE7] uppercase sm:text-base">
                  Identidade do Jogador
                </span>
              </div>

              <div className="mt-4 grid grid-cols-[1fr_96px] gap-3.5 sm:grid-cols-[1fr_108px] sm:gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#9AA4B2]">Nome</span>
                  <input
                    type="text"
                    data-testid="edit-player-name-input"
                    maxLength={14}
                    value={nameDraft}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNameDraft(val);
                      if (val.trim()) {
                        updateCurrent((p) => ({ ...p, name: val.slice(0, 14) }));
                      }
                    }}
                    onBlur={() => commitName(nameDraft)}
                    className="h-12 rounded-xl border border-white/[0.1] bg-[#0D1015] px-3.5 text-base font-medium text-[#F4F6F9] focus:border-[#1CE86B]/60 focus:outline-none sm:h-11 sm:text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#9AA4B2]">Número</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99}
                    value={numberDraft}
                    onChange={(e) => {
                      setNumberDraft(e.target.value);
                      const num = Number.parseInt(e.target.value, 10);
                      if (!Number.isNaN(num) && num >= 1 && num <= 99) {
                        updateCurrent((p) => ({ ...p, number: num }));
                      }
                    }}
                    onBlur={() => commitNumber(numberDraft)}
                    className="font-mono-num h-12 rounded-xl border border-white/[0.1] bg-[#0D1015] px-3 text-center text-base font-semibold text-[#F4F6F9] focus:border-[#1CE86B]/60 focus:outline-none sm:h-11 sm:text-sm"
                  />
                </label>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3.5 border-t border-white/[0.06] pt-4 sm:grid-cols-3">
                {/* País */}
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#9AA4B2]">País</span>
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0D1015] px-3">
                    <CountryFlagIcon code={current.nationality} size="sm" />
                    <select
                      aria-label="País de origem do jogador"
                      value={current.nationality ?? 'BR'}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          nationality: e.target.value as CountryCode,
                        }))
                      }
                      className="h-12 w-full cursor-pointer bg-transparent text-base text-[#F4F6F9] focus:outline-none sm:h-11 sm:text-sm"
                    >
                      {COUNTRY_CODES.map((code) => (
                        <option key={code} value={code} className="bg-[#0D1015] text-[#F4F6F9]">
                          {COUNTRY_META[code].name}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                {/* Tom de Pele */}
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#9AA4B2]">Tom de Pele</span>
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.1] bg-[#0D1015] px-3">
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                      style={{ backgroundColor: current.appearance.skinColor }}
                    />
                    <select
                      data-testid="skin-tone-select"
                      aria-label="Tom de pele do jogador"
                      value={current.appearance.skinColor}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          appearance: { ...p.appearance, skinColor: e.target.value },
                        }))
                      }
                      className="h-12 w-full cursor-pointer bg-transparent text-base text-[#F4F6F9] focus:outline-none sm:h-11 sm:text-sm"
                    >
                      {SKIN_TONE_PRESETS.map((tone) => (
                        <option key={tone.id} value={tone.hex} className="bg-[#0D1015] text-[#F4F6F9]">
                          {tone.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                {/* Corte / Estilo */}
                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-[#9AA4B2]">Corte / Estilo</span>
                  <select
                    data-testid="hair-style-select"
                    aria-label="Corte e estilo do jogador"
                    value={current.appearance.hairStyle ?? 'fade'}
                    onChange={(e) =>
                      updateCurrent((p) => ({
                        ...p,
                        appearance: { ...p.appearance, hairStyle: e.target.value as HairStyle },
                      }))
                    }
                    className="h-12 w-full cursor-pointer rounded-xl border border-white/[0.1] bg-[#0D1015] px-3 text-base text-[#F4F6F9] focus:border-[#1CE86B]/60 focus:outline-none sm:h-11 sm:text-sm"
                  >
                    {HAIR_STYLE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-[#0D1015] text-[#F4F6F9]">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Optional Real Player Portrait Photo Uploader (Matching Reference) */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-white/[0.12] bg-[#0D1015]/80 px-4 py-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#E4ECE7]">
                    Foto Real do Jogador (Opcional)
                  </div>
                  <div className="mt-0.5 text-xs text-[#8F99A8]">
                    PNG sem fundo ou foto de retrato
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {current.appearance.photoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrent((p) => ({
                          ...p,
                          appearance: { ...p.appearance, photoUrl: undefined },
                        }))
                      }
                      className="min-h-[42px] cursor-pointer rounded-xl border border-[#F87171]/35 bg-[#271216] px-3 text-xs font-semibold text-[#FCA5A5] hover:bg-[#38181E]"
                    >
                      Remover foto
                    </button>
                  )}
                  <label className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-white/[0.14] bg-[#181E28] px-4 text-xs font-semibold text-white transition-colors hover:border-[#1CE86B]/50 hover:bg-[#1F2734]">
                    <span>Escolher</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Column 3: Ranking Geral do Elenco (Always visible above the fold on xl, below on lg) */}
          <div className="hidden lg:col-span-2 lg:block xl:col-span-1">
            {renderRankingCard()}
          </div>
        </div>
      )}

      {/* Mobile-First Dedicated New Player Bottom Sheet */}
      {showNewPlayerModal && (
        <NewPlayerModal
          existingNumbers={roster.map((p) => p.number)}
          rosterLength={roster.length}
          onCreate={handleCreatePlayer}
          onClose={() => setShowNewPlayerModal(false)}
        />
      )}
    </section>
  );
};
