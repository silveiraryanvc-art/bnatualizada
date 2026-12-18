import React, { useMemo, useState } from 'react';
import { HAIR_STYLE_OPTIONS, SKIN_TONE_PRESETS } from '../game/roster';
import {
  ALL_PLAYER_POSITIONS,
  calculateOverall,
  COUNTRY_CODES,
  COUNTRY_META,
  getOverallTier,
  getPositionShort,
} from '../game/rules';
import type { CountryCode, HairStyle, PlayerPosition, PlayerProfile, PlayerStats } from '../game/types';
import { CheckMarkIcon, CloseCrossIcon, CountryFlagIcon } from './GameIcons';
import { TIER_THEMES } from './PlayerCardShowcase';

interface NewPlayerModalProps {
  existingNumbers: number[];
  rosterLength: number;
  onCreate: (player: PlayerProfile) => void;
  onClose: () => void;
}

const POSITIONS: PlayerPosition[] = ALL_PLAYER_POSITIONS;

const TIER_PRESETS: Array<{
  id: string;
  label: string;
  ovrHint: string;
  stats: PlayerStats;
}> = [
  {
    id: 'prata',
    label: 'Prata',
    ovrHint: '~76',
    stats: { vel: 76, chu: 76, pas: 76, dri: 76, def: 74, fis: 76 },
  },
  {
    id: 'ouro',
    label: 'Ouro',
    ovrHint: '~81',
    stats: { vel: 81, chu: 82, pas: 80, dri: 81, def: 75, fis: 81 },
  },
  {
    id: 'diamante',
    label: 'Diamante',
    ovrHint: '~86',
    stats: { vel: 86, chu: 87, pas: 85, dri: 86, def: 78, fis: 85 },
  },
  {
    id: 'roxo',
    label: 'Roxo',
    ovrHint: '~92',
    stats: { vel: 92, chu: 93, pas: 91, dri: 92, def: 84, fis: 91 },
  },
];

export const NewPlayerModal: React.FC<NewPlayerModalProps> = ({
  existingNumbers,
  rosterLength,
  onCreate,
  onClose,
}) => {
  const defaultNumber = useMemo(() => {
    const used = new Set(existingNumbers);
    for (let n = 1; n <= 99; n++) {
      if (!used.has(n)) return n;
    }
    return 99;
  }, [existingNumbers]);

  const [name, setName] = useState('');
  const [number, setNumber] = useState<string>(String(defaultNumber));
  const [position, setPosition] = useState<PlayerPosition>('Rua');
  const [nationality, setNationality] = useState<CountryCode>('BR');
  const [skinColor, setSkinColor] = useState<string>(
    SKIN_TONE_PRESETS[rosterLength % SKIN_TONE_PRESETS.length].hex,
  );
  const [hairStyle, setHairStyle] = useState<HairStyle>('fade');
  const [presetId, setPresetId] = useState<string>('ouro');
  const [stats, setStats] = useState<PlayerStats>(TIER_PRESETS[1].stats);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const previewOvr = calculateOverall(stats, position, 0);
  const previewTier = getOverallTier(previewOvr);
  const previewTheme = TIER_THEMES[previewTier];

  const handleSelectPreset = (preset: (typeof TIER_PRESETS)[number]) => {
    setPresetId(preset.id);
    setStats({ ...preset.stats });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    if (!cleaned) {
      setErrorMsg('Digite o nome do jogador.');
      return;
    }

    const parsedNum = Math.max(1, Math.min(99, Number.parseInt(number, 10) || defaultNumber));
    const created: PlayerProfile = {
      id: `amigo-${Date.now()}`,
      name: cleaned.slice(0, 14),
      number: parsedNum,
      position,
      nationality,
      craqueBonus: 0,
      stats: { ...stats },
      appearance: {
        skinColor,
        hairColor: '#181513',
        hairStyle,
        capStyle: 'none',
        capColor: '#1F2937',
        shortsColor: '#1E293B',
        shoeColor: '#E5E7EB',
        heightScale: 1.0,
      },
      bio: 'Reforço do elenco.',
    };
    onCreate(created);
  };

  return (
    <div
      data-testid="new-player-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Novo Jogador"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-sheet-up flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-white/[0.1] bg-[#10141B] shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:rounded-2xl"
      >
        {/* Mobile Grab Handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono-num text-sm font-black"
              style={{
                backgroundColor: previewTheme.badgeBg,
                color: previewTheme.badgeText,
              }}
            >
              {previewOvr}
            </span>
            <h2 className="font-display text-lg font-bold tracking-tight text-white uppercase">
              Novo Jogador
            </h2>
          </div>

          <button
            type="button"
            aria-label="Fechar novo jogador"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/[0.1] bg-[#161B23] text-[#C6CFD9] hover:text-white"
          >
            <CloseCrossIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="street-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Name & Number */}
          <div className="grid grid-cols-[1fr_92px] gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#9AA4B2]">Nome</span>
              <input
                type="text"
                data-testid="new-player-name-input"
                autoFocus
                maxLength={14}
                placeholder="Ex: Lucas"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                className={`h-12 rounded-xl border bg-[#0B0E14] px-3.5 text-base font-medium text-white placeholder:text-[#5A6472] focus:outline-none ${
                  errorMsg
                    ? 'border-[#F87171]'
                    : 'border-white/[0.12] focus:border-[#1CE86B]'
                }`}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#9AA4B2]">Camisa</span>
              <input
                type="number"
                data-testid="new-player-number-input"
                inputMode="numeric"
                min={1}
                max={99}
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                className="font-mono-num h-12 rounded-xl border border-white/[0.12] bg-[#0B0E14] px-3 text-center text-base font-bold text-white focus:border-[#1CE86B] focus:outline-none"
              />
            </label>
          </div>

          {errorMsg && (
            <p
              data-testid="new-player-error"
              className="rounded-lg border border-[#F87171]/35 bg-[#2A1317] px-3 py-2 text-xs font-medium text-[#FCA5A5]"
            >
              {errorMsg}
            </p>
          )}

          {/* Position */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#9AA4B2]">Posição</span>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {POSITIONS.map((pos) => {
                const active = position === pos;
                return (
                  <button
                    key={pos}
                    type="button"
                    data-testid={`new-player-pos-${pos}`}
                    onClick={() => setPosition(pos)}
                    className={`flex min-h-[42px] cursor-pointer flex-col items-center justify-center rounded-xl border px-2 text-xs transition-colors ${
                      active
                        ? 'border-[#1CE86B] bg-[#1CE86B] font-bold text-[#06130B]'
                        : 'border-white/[0.08] bg-[#151A22] text-[#C6CFD9] hover:border-white/25'
                    }`}
                  >
                    <span className="font-mono-num text-[10px] opacity-80">
                      {getPositionShort(pos)}
                    </span>
                    <span className="text-[11px] leading-tight">{pos}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Initial Level Preset (1 tap!) */}
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#9AA4B2]">Nível Inicial (Overall)</span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {TIER_PRESETS.map((preset) => {
                const active = presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`new-player-preset-${preset.id}`}
                    onClick={() => handleSelectPreset(preset)}
                    className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-1.5 transition-colors ${
                      active
                        ? 'border-[#1CE86B] bg-[#0A2518] text-[#1CE86B]'
                        : 'border-white/[0.08] bg-[#151A22] text-[#C6CFD9] hover:border-white/25'
                    }`}
                  >
                    <span className="text-xs font-bold">{preset.label}</span>
                    <span className="font-mono-num text-[10px] opacity-80">OVR {preset.ovrHint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nationality, Skin Tone & Hair Style */}
          <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-white/[0.07] bg-[#141922] p-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#8F99A8]">País</span>
              <div className="flex items-center gap-2 rounded-lg border border-white/[0.1] bg-[#0B0E14] px-2">
                <CountryFlagIcon code={nationality} size="sm" />
                <select
                  aria-label="País do novo jogador"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value as CountryCode)}
                  className="h-9 w-full cursor-pointer bg-transparent text-xs text-white focus:outline-none"
                >
                  {COUNTRY_CODES.map((code) => (
                    <option key={code} value={code} className="bg-[#0B0E14]">
                      {COUNTRY_META[code].name}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#8F99A8]">Corte / Estilo</span>
              <select
                aria-label="Corte do novo jogador"
                value={hairStyle}
                onChange={(e) => setHairStyle(e.target.value as HairStyle)}
                className="h-9 cursor-pointer rounded-lg border border-white/[0.1] bg-[#0B0E14] px-2.5 text-xs text-white focus:border-[#1CE86B] focus:outline-none"
              >
                {HAIR_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#0B0E14]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-[11px] font-medium text-[#8F99A8]">Tom de Pele</span>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {SKIN_TONE_PRESETS.map((tone) => {
                  const active = skinColor === tone.hex;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() => setSkinColor(tone.hex)}
                      className={`flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border px-2 text-[11px] font-semibold transition-colors ${
                        active
                          ? 'border-[#1CE86B] bg-[#0A2518] text-white'
                          : 'border-white/[0.08] bg-[#0B0E14] text-[#9AA4B2] hover:border-white/25'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                        style={{ backgroundColor: tone.hex }}
                      />
                      <span className="truncate">{tone.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Primary Action */}
        <div className="flex items-center gap-2 border-t border-white/[0.08] bg-[#0D1015] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="btn-carbon min-h-[46px] cursor-pointer rounded-xl px-4 text-xs font-semibold"
          >
            Cancelar
          </button>
          <button
            type="submit"
            data-testid="confirm-create-player-btn"
            className="btn-emerald flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl font-display text-sm font-bold tracking-[0.04em] uppercase"
          >
            <CheckMarkIcon className="h-4 w-4" />
            Adicionar Jogador
          </button>
        </div>
      </form>
    </div>
  );
};
