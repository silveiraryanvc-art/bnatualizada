import React from 'react';
import { getClubLogoUrl } from '../game/clubLogos';
import { COUNTRY_META } from '../game/rules';
import type { CountryCode } from '../game/types';

interface IconProps {
  className?: string;
  style?: React.CSSProperties;
}

const baseProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '1.45',
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

/* -------------------------------------------------------------------------- */
/* GAMEPLAY ACTION ICONS (Minimalist, refined 1.45px stroke, bespoke curves)  */
/* -------------------------------------------------------------------------- */

/** Boneco correndo minimalista (PIQUE) */
export const RunnerSprintIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <circle cx="15.5" cy="5" r="1.75" fill="currentColor" fillOpacity="0.16" />
    <path d="M10 9.4 13.4 8.3c.6-.2 1.2.1 1.6.6l1.6 2.1 2.7-.6" />
    <path d="M13.6 8.9 11.4 13.7l3.8 1.5-1.2 4.6" />
    <path d="M11.4 13.7 8.4 16.4 5.5 15.8" />
    <path d="M3.5 9.2h3.2" strokeWidth="1.25" opacity="0.55" />
    <path d="M2.5 12.2h2.4" strokeWidth="1.25" opacity="0.4" />
  </svg>
);

/** Chuteira minimalista chutando a bola (CHUTE) */
export const CleatKickIcon: React.FC<IconProps> = ({ className = 'h-6 w-6' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M3.5 11.8c1.5.2 2.6-.4 3.2-2l1.4.4c.5 1.7 1.8 2.5 3.8 2.7l1.9.3c1 .2 1.6.8 1.6 1.8v.8H3.5v-4Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M5.4 15.8v1.5M8.6 15.8v1.5M11.8 15.8v1.5M14.2 15.8v1.3" strokeWidth="1.45" />
    <circle cx="19" cy="8.2" r="2.4" fill="currentColor" fillOpacity="0.14" />
    <path d="M14.5 7.1 15.6 6.6M15.4 10.2l1-.2" strokeWidth="1.25" opacity="0.6" />
  </svg>
);

/** Jogador deslizando no carrinho minimalista (CARRINHO) */
export const SlideTackleIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <circle cx="6.2" cy="8.2" r="1.7" fill="currentColor" fillOpacity="0.16" />
    <path d="M7.6 11.2 11.2 13.8l7 .5" />
    <path d="M11.2 13.8 8.8 17.2l4.4.6" />
    <path d="M9.6 12.2 11.6 9.8" />
    <circle cx="20" cy="12" r="1.75" fill="currentColor" fillOpacity="0.18" />
    <path d="M3.2 19.6h12.8" strokeWidth="1.2" opacity="0.45" />
  </svg>
);

/** Bola com ginga minimalista (DRIBLE) */
export const DribbleIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <circle cx="17" cy="7" r="2.9" fill="currentColor" fillOpacity="0.14" />
    <path d="M4.2 18.2c2.1-2.5 5-2.5 7.2-.2 1.7 1.8 4 1.5 5.9-.7" />
    <path d="M4.6 12.4c1.9-1.7 4.2-1.4 5.9.3" strokeWidth="1.25" opacity="0.55" />
    <path d="m14.8 15.7 2.8 1.5-1.4 2.8" strokeWidth="1.35" />
  </svg>
);

/** Passe direcionado minimalista (PASSE) */
export const PassBallIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <circle cx="7.4" cy="14.8" r="3" fill="currentColor" fillOpacity="0.14" />
    <path d="M11.4 12.2 19 6.8" />
    <path d="M15 6.4h4.4v4.4" />
    <path d="M12.6 16.6h5.8" strokeWidth="1.2" opacity="0.45" />
  </svg>
);

/** Escudo de desarme limpo (BOTE) */
export const StealShieldIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M12 3.8 18.4 6.2v5.1c0 4.2-2.6 7.4-6.4 8.8-3.8-1.4-6.4-4.6-6.4-8.8V6.2L12 3.8Z"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <circle cx="12" cy="11.6" r="2.3" />
  </svg>
);

/** Troca rápida de jogador (TROCAR) */
export const SwitchPlayerIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="M16.2 4.5 19.6 8l-3.4 3.5" />
    <path d="M19.4 8H7.2" />
    <path d="M7.8 19.5 4.4 16l3.4-3.5" />
    <path d="M4.6 16h12.2" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* REWARDS, PACK & TOURNAMENT EMBLEMS                                         */
/* -------------------------------------------------------------------------- */

/** Chuteira minimalista para Pacote & Equipamento */
export const BootsGearIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M3.5 8.8c1.7.3 3.2-.3 4-2.2l2 .5c.7 2.3 2.4 3.6 5 3.9l2.9.5c1.5.3 2.5 1.2 2.5 2.6v1.6H3.5V8.8Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M8.8 11.8l3.1-1M10.6 13.3l3.1-1" strokeWidth="1.25" opacity="0.7" />
    <path d="M5.6 15.8v1.8M9.6 15.8v1.8M14 15.8v1.8M18 15.8v1.8" />
  </svg>
);

/** Camisa / Uniforme minimalista */
export const JerseyGearIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M8.6 4.4 4.2 6.8 6 10.2l2-.9v10.3h8V9.3l2 .9 1.8-3.4-4.4-2.4a3.6 3.6 0 0 1-6.8 0Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M12 10v5" strokeWidth="1.35" opacity="0.75" />
    <path d="M10.7 11.3 12 10" strokeWidth="1.35" opacity="0.75" />
  </svg>
);

/** Moeda minimalista com losango central */
export const CoinGlyphIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity="0.12" />
    <circle cx="12" cy="12" r="5.4" strokeWidth="1" opacity="0.45" />
    <path d="M12 8.7 14.6 12 12 15.3 9.4 12Z" fill="currentColor" fillOpacity="0.7" stroke="none" />
  </svg>
);

/** Carta colecionável / Pacote minimalista */
export const CardPackIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M6.5 4.8 12 3.3l5.5 1.5v10.9c0 2.4-2.4 4.2-5.5 5.1-3.1-.9-5.5-2.7-5.5-5.1V4.8Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path
      d="M12 8.2l1 2.1 2.3.3-1.7 1.6.4 2.3L12 13.4l-2 1.1.4-2.3-1.7-1.6 2.3-.3 1-2.1Z"
      fill="currentColor"
      fillOpacity="0.75"
      stroke="none"
    />
  </svg>
);

/** Taça minimalista do Campeonato */
export const TrophyBracketIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M7.4 4.4h9.2v4.6c0 3-2.1 5-4.6 5s-4.6-2-4.6-5V4.4Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="M7.4 6.2H5c0 2.3 1.1 3.7 2.6 4.1" />
    <path d="M16.6 6.2H19c0 2.3-1.1 3.7-2.6 4.1" />
    <path d="M12 14v3.8M8.8 19.8h6.4M10 17.8h4" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* BESPOKE MINIMALIST UI NAVIGATION & UTILITY ICONS                           */
/* -------------------------------------------------------------------------- */

/** Galera / Time (silhuetas minimalistas) */
export const SquadIcon: React.FC<IconProps> = ({ className = 'h-4.5 w-4.5' }) => (
  <svg {...baseProps} className={className}>
    <circle cx="9.2" cy="8.2" r="2.7" fill="currentColor" fillOpacity="0.12" />
    <path d="M4.2 18.8c.5-2.9 2.5-4.5 5-4.5s4.5 1.6 5 4.5" />
    <circle cx="16.4" cy="9.4" r="2" />
    <path d="M15.8 14.4c1.9.3 3.4 1.6 3.9 3.9" opacity="0.75" />
  </svg>
);

/** Play minimalista com cantos suaves */
export const PlayCleanIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M7.8 5.6c0-.9 1-1.4 1.7-.9l8.6 5.9c.7.5.7 1.5 0 2l-8.6 5.9c-.7.5-1.7 0-1.7-.9V5.6Z"
      fill="currentColor"
      fillOpacity="0.2"
    />
  </svg>
);

/** Câmera minimalista (Sua Rua / Foto & Câmera do Jogo) */
export const StreetCamIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M4.2 8.8c0-1 .8-1.8 1.8-1.8h2l1.1-1.6c.3-.4.8-.7 1.3-.7h3.2c.5 0 1 .3 1.3.7L16 7h2c1 0 1.8.8 1.8 1.8v8.4c0 1-.8 1.8-1.8 1.8H6c-1 0-1.8-.8-1.8-1.8V8.8Z"
      fill="currentColor"
      fillOpacity="0.1"
    />
    <circle cx="12" cy="12.8" r="3" />
  </svg>
);

/** Ajustes minimalistas (Galera & OVR) */
export const TuneOvrIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="M4.5 7.5h15M4.5 12h15M4.5 16.5h15" opacity="0.5" />
    <circle cx="9" cy="7.5" r="1.8" fill="currentColor" />
    <circle cx="15.5" cy="12" r="1.8" fill="currentColor" />
    <circle cx="10.5" cy="16.5" r="1.8" fill="currentColor" />
  </svg>
);

/** Sortear minimalista */
export const ShuffleCleanIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="M4 16.5h2.4c1.6 0 2.8-.9 3.8-2.4l3.6-5.2c1-1.5 2.2-2.4 3.8-2.4H20" />
    <path d="M17.4 4.2 20 6.5l-2.6 2.3" />
    <path d="M4 7.5h2.4c1.1 0 2 .4 2.7 1.1M14.8 15.4c.8.7 1.7 1.1 2.8 1.1H20" />
    <path d="M17.4 14.2 20 16.5l-2.6 2.3" />
  </svg>
);

/** Reiniciar / Novo minimalista */
export const ResetArcIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="M5.2 9.4A7.2 7.2 0 1 1 6.4 16.6" />
    <path d="M4.8 5.2v4.4h4.4" />
  </svg>
);

/** Pausa minimalista */
export const PauseBarsIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <rect x="6.8" y="5.5" width="3.2" height="13" rx="1.6" fill="currentColor" fillOpacity="0.25" />
    <rect x="14" y="5.5" width="3.2" height="13" rx="1.6" fill="currentColor" fillOpacity="0.25" />
  </svg>
);

/** Áudio ativado minimalista */
export const SoundOnIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M5 10h3.2L12.8 6.2v11.6L8.2 14H5a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z"
      fill="currentColor"
      fillOpacity="0.14"
    />
    <path d="M16 9.4a3.8 3.8 0 0 1 0 5.2" />
    <path d="M18.4 7.2a6.8 6.8 0 0 1 0 9.6" opacity="0.55" />
  </svg>
);

/** Áudio silenciado minimalista */
export const SoundOffIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M5 10h3.2L12.8 6.2v11.6L8.2 14H5a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z"
      fill="currentColor"
      fillOpacity="0.12"
    />
    <path d="m16.2 9.8 4 4.4M20.2 9.8l-4 4.4" />
  </svg>
);

/** Controle touch minimalista */
export const ControllerIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <rect x="3.5" y="7" width="17" height="10" rx="5" fill="currentColor" fillOpacity="0.1" />
    <path d="M8.5 10.2v3.6M6.7 12h3.6" />
    <circle cx="15.2" cy="11.1" r="0.8" fill="currentColor" stroke="none" />
    <circle cx="17.2" cy="12.9" r="0.8" fill="currentColor" stroke="none" />
  </svg>
);

/** Iluminação: Dia / Tarde / Noite minimalistas */
export const SunLightIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg {...baseProps} className={className}>
    <circle cx="12" cy="12" r="3.6" fill="currentColor" fillOpacity="0.16" />
    <path d="M12 3.8v1.6M12 18.6v1.6M3.8 12h1.6M18.6 12h1.6M6.2 6.2l1.1 1.1M16.7 16.7l1.1 1.1M17.8 6.2l-1.1 1.1M7.3 16.7l-1.1 1.1" />
  </svg>
);

export const SunsetLightIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg {...baseProps} className={className}>
    <path d="M4 16.5h16" />
    <path d="M7.5 16.5a4.5 4.5 0 0 1 9 0" fill="currentColor" fillOpacity="0.16" />
    <path d="M12 6.5v2M6.4 10.4l1.3 1.3M17.6 10.4l-1.3 1.3" />
    <path d="M7.5 19.6h9" opacity="0.5" />
  </svg>
);

export const MoonNightIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M18.6 14.5A6.8 6.8 0 0 1 9.5 5.4a7 7 0 1 0 9.1 9.1Z"
      fill="currentColor"
      fillOpacity="0.14"
    />
  </svg>
);

/** Craque / Estrela minimalista */
export const CrownMvpIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M4.2 17.5 5.6 8.6l4.1 3.4L12 6.5l2.3 5.5 4.1-3.4 1.4 8.9H4.2Z"
      fill="currentColor"
      fillOpacity="0.18"
    />
  </svg>
);

/** Estrela minimalista para Modo Legendary */
export const StarLegendaryIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path
      d="M12 3.8 14.4 8.9l5.6.8-4 3.9 1 5.6L12 16.5l-5 2.7 1-5.6-4-3.9 5.6-.8L12 3.8Z"
      fill="currentColor"
      fillOpacity="0.16"
    />
  </svg>
);

/** Upload / Foto minimalista */
export const UploadArrowIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="M12 15.2V5.4" />
    <path d="m8.2 9 3.8-3.8L15.8 9" />
    <path d="M5 15.8v2.2a1.4 1.4 0 0 0 1.4 1.4h11.2a1.4 1.4 0 0 0 1.4-1.4v-2.2" />
  </svg>
);

/** Fechar / Voltar / Chevrons / Check / Plus minimalistas */
export const CloseCrossIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </svg>
);

export const BackArrowIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="M18.5 12H5.8" />
    <path d="m10.8 7-5.2 5 5.2 5" />
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="m14.5 6.5-5.5 5.5 5.5 5.5" />
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />
  </svg>
);

export const CheckMarkIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <path d="m5.2 12.6 4.4 4.4 9.2-9.6" />
  </svg>
);

export const PlusCleanIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg {...baseProps} className={className}>
    <path d="M12 5.5v13M5.5 12h13" />
  </svg>
);

export const SpinnerCleanIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={`animate-spin ${className}`}>
    <circle cx="12" cy="12" r="8" opacity="0.22" />
    <path d="M12 4a8 8 0 0 1 8 8" />
  </svg>
);

/** Cadeado minimalista para rodadas ainda não liberadas */
export const LockMiniIcon: React.FC<IconProps> = ({ className = 'h-3 w-3' }) => (
  <svg {...baseProps} className={className}>
    <rect x="5.5" y="11" width="13" height="9" rx="2.2" fill="currentColor" fillOpacity="0.12" />
    <path d="M8.5 11V8.2a3.5 3.5 0 0 1 7 0V11" />
  </svg>
);

/** Bola de futebol minimalista para lista de gols */
export const SoccerBallMiniIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5', style }) => (
  <svg {...baseProps} className={className} style={style}>
    <circle cx="12" cy="12" r="8.2" fill="currentColor" fillOpacity="0.1" />
    <polygon
      points="12,8.3 15.2,10.6 14,14.4 10,14.4 8.8,10.6"
      fill="currentColor"
      fillOpacity="0.35"
      strokeWidth="1.2"
    />
    <path d="M12 3.8v4.5M15.2 10.6l4.4-1.3M14 14.4l2.7 3.8M10 14.4l-2.7 3.8M8.8 10.6L4.4 9.3" strokeWidth="1.15" opacity="0.65" />
  </svg>
);

/** Ícone minimalista de passe/assistência */
export const AssistPassIcon: React.FC<IconProps> = ({ className = 'h-3.5 w-3.5', style }) => (
  <svg {...baseProps} className={className} style={style}>
    <circle cx="6.2" cy="17.2" r="2.2" fill="currentColor" fillOpacity="0.22" />
    <path d="M8.5 16c2.8-1 4.4-3.8 5.2-7.8l.4-2.1" />
    <path d="m11.1 8.5 3-2.9 2.9 3" />
  </svg>
);

/** Bola de futebol clássica branca e preta colorida (para Gols) */
export const SoccerBallColorIcon: React.FC<IconProps> = ({ className = 'h-4 w-4', style }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <defs>
      <radialGradient id="bn-soccer-ball-grad" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="68%" stopColor="#E6ECF2" />
        <stop offset="100%" stopColor="#B8C4D0" />
      </radialGradient>
      <clipPath id="bn-soccer-ball-clip">
        <circle cx="12" cy="12" r="9.6" />
      </clipPath>
    </defs>

    {/* Base white spherical ball */}
    <circle
      cx="12"
      cy="12"
      r="9.8"
      fill="url(#bn-soccer-ball-grad)"
      stroke="#1A2230"
      strokeWidth="1.2"
    />

    <g clipPath="url(#bn-soccer-ball-clip)">
      {/* Seam lines */}
      <g stroke="#243042" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 8.2V3.8" />
        <path d="M15.6 10.8 19.7 9.1" />
        <path d="M14.2 15.1 17 18.8" />
        <path d="M9.8 15.1 7 18.8" />
        <path d="M8.4 10.8 4.3 9.1" />
      </g>

      {/* Center classic dark pentagon */}
      <polygon points="12,8.1 15.7,10.8 14.3,15.2 9.7,15.2 8.3,10.8" fill="#18202C" />

      {/* Outer edge pentagons */}
      <polygon points="12,1.6 14.9,3.8 12,4.9 9.1,3.8" fill="#18202C" />
      <polygon points="21.5,7.9 21.8,11.6 19.4,12.1 18.8,8.7" fill="#18202C" />
      <polygon points="2.5,7.9 5.2,8.7 4.6,12.1 2.2,11.6" fill="#18202C" />
      <polygon points="16.3,18.2 19.9,19.1 17.5,22.2 14.8,20.4" fill="#18202C" />
      <polygon points="7.7,18.2 9.2,20.4 6.5,22.2 4.1,19.1" fill="#18202C" />

      {/* Soft glossy rim highlight */}
      <ellipse
        cx="8.6"
        cy="6.8"
        rx="3.4"
        ry="1.7"
        transform="rotate(-32 8.6 6.8)"
        fill="#FFFFFF"
        fillOpacity="0.62"
      />
    </g>

    {/* Crisp outer ring */}
    <circle cx="12" cy="12" r="9.8" stroke="#1E293B" strokeWidth="1.05" />
  </svg>
);

/** Chuteira de futebol colorida (para Assistências) */
export const SoccerCleatColorIcon: React.FC<IconProps> = ({ className = 'h-4 w-4', style }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    className={`shrink-0 ${className}`}
    style={style}
  >
    <defs>
      <linearGradient id="bn-cleat-upper" x1="2" y1="6" x2="21" y2="17" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#38BDF8" />
        <stop offset="55%" stopColor="#0EA5E9" />
        <stop offset="100%" stopColor="#0284C7" />
      </linearGradient>
    </defs>

    {/* Subtle studs (cravos) */}
    <g fill="#E2E8F0" stroke="#0F172A" strokeWidth="0.7" strokeLinejoin="round">
      <rect x="4" y="17.1" width="2.1" height="2.6" rx="0.5" />
      <rect x="7.8" y="17.1" width="2.0" height="2.4" rx="0.5" />
      <rect x="13.9" y="17.1" width="2.0" height="2.4" rx="0.5" />
      <rect x="17.7" y="17.1" width="2.1" height="2.6" rx="0.5" />
    </g>

    {/* Boot upper silhouette */}
    <path
      d="M3.2 8.4c0-.7.55-1.2 1.25-1.15.95.07 2.2.35 3.3.35 1.15 0 1.95-.7 2.65-1.35.38-.35.98-.32 1.32.08l2.75 3.3c1.05 1.15 2.65 1.68 4.45 2.02 1.65.31 2.78 1.22 2.88 2.62.08 1.18-.62 2.03-1.85 2.03H4.65c-1.08 0-1.85-.82-1.8-1.9l.35-6Z"
      fill="url(#bn-cleat-upper)"
      stroke="#0C4A6E"
      strokeWidth="1.05"
      strokeLinejoin="round"
    />

    {/* Dark collar lining */}
    <path
      d="M4.3 7.5c.92.1 2.15.42 3.35.42 1.2 0 2.05-.65 2.72-1.25"
      stroke="#0B253A"
      strokeWidth="1.7"
      strokeLinecap="round"
    />

    {/* Crisp white dynamic side stripes */}
    <path
      d="M6.4 13.7 10.6 9.8"
      stroke="#FFFFFF"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeOpacity="0.96"
    />
    <path
      d="M8.8 14.3 12.6 10.8"
      stroke="#FFFFFF"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeOpacity="0.82"
    />

    {/* Laces */}
    <g stroke="#F8FAFC" strokeWidth="1.1" strokeLinecap="round">
      <path d="M12.2 8.2 13.5 7.4" />
      <path d="M13.5 9.6 14.8 8.8" />
    </g>

    {/* Clean white soleplate */}
    <path
      d="M3.1 15.6h17.4c.55 0 .95.36.95.88 0 .5-.4.87-.95.87H3.6c-.62 0-1.05-.37-1.05-.87 0-.52.25-.88.55-.88Z"
      fill="#F8FAFC"
      stroke="#0F172A"
      strokeWidth="0.95"
    />
    {/* Accent gold tip stripe on sole */}
    <path d="M16.2 16.45h3.2" stroke="#D9F928" strokeWidth="1.05" strokeLinecap="round" />
  </svg>
);

/** Ícone minimalista de Formação Tática */
export const FormationTacticsIcon: React.FC<IconProps> = ({ className = 'h-4 w-4' }) => (
  <svg {...baseProps} className={className}>
    <rect x="4" y="4.5" width="16" height="15" rx="2.4" fill="currentColor" fillOpacity="0.08" />
    <path d="M4 12h16" strokeWidth="1.15" opacity="0.4" />
    <circle cx="8.5" cy="8.2" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="8.2" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="12" cy="15.8" r="1.4" fill="currentColor" stroke="none" />
  </svg>
);

/** Emblema triangular geométrico central do placar broadcast (estilo FC) */
export const BroadcastCenterMark: React.FC<{ className?: string }> = ({
  className = 'h-4 w-4',
}) => (
  <svg
    viewBox="0 0 24 22"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    {/* Solid bold inverted triangle */}
    <path
      d="M1.5 2h21L12 20.4 1.5 2Z"
      fill="#101318"
    />
    {/* Crisp FC-style angular interior cuts */}
    <path
      d="M6.3 5.1h5.6l-1 2.1H7.6l1 1.8h2.6l-1 2.1H9.7l2.3 4.1 4.2-7.4h-2.9l1.1-2.7h4.9L12 18.2 5.4 6.7l.9-1.6Z"
      fill="#F3F5F8"
    />
  </svg>
);

/** Círculo escuro com triângulo verde-campo para botões principais */
export const PlayCircleGlyph: React.FC<{ className?: string }> = ({
  className = 'h-5 w-5',
}) => (
  <span
    aria-hidden="true"
    className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#06130B] text-[#1CE86B] ${className}`}
  >
    <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 translate-x-[0.5px]" fill="currentColor">
      <path d="M5.2 3.6c0-.6.65-.95 1.15-.64l6.2 3.9a.75.75 0 0 1 0 1.28l-6.2 3.9a.75.75 0 0 1-1.15-.64V3.6Z" />
    </svg>
  </span>
);

/** Escudo de clube: usa logo PNG oficial enviada quando disponível, ou escudo vetorial colorido */
export const ClubShieldBadge: React.FC<{
  shortName?: string;
  clubName?: string;
  logoUrl?: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  hideText?: boolean;
  variant?: 'outline' | 'broadcast';
}> = ({
  shortName = '',
  clubName,
  logoUrl,
  color,
  size = 'md',
  hideText = false,
  variant = 'outline',
}) => {
  const resolvedLogo =
    getClubLogoUrl(logoUrl) ?? getClubLogoUrl(clubName) ?? getClubLogoUrl(shortName);

  const dims =
    size === 'xs'
      ? { box: 'h-5 w-4', imgBox: 'h-5 w-5', text: 'text-[6px]', stroke: 2 }
      : size === 'sm'
        ? { box: 'h-7 w-6', imgBox: 'h-7 w-7', text: 'text-[7.5px]', stroke: 1.75 }
        : size === 'xl'
          ? { box: 'h-24 w-20', imgBox: 'h-24 w-24', text: 'text-base', stroke: 1.4 }
          : size === 'lg'
            ? { box: 'h-[62px] w-[54px]', imgBox: 'h-16 w-16', text: 'text-[13px]', stroke: 1.5 }
            : { box: 'h-11 w-10', imgBox: 'h-11 w-11', text: 'text-[10px]', stroke: 1.6 };

  if (resolvedLogo) {
    const broadcastSize = variant === 'broadcast' ? 'h-[20px] w-[20px] sm:h-[30px] sm:w-[30px]' : dims.imgBox;
    return (
      <span
        data-club-logo={shortName || clubName || 'club'}
        className={`relative inline-flex shrink-0 items-center justify-center select-none ${broadcastSize}`}
      >
        <img
          src={resolvedLogo}
          alt={clubName || shortName || 'Escudo do clube'}
          draggable={false}
          className="h-full w-full object-contain drop-shadow-[0_1px_3px_rgba(0,0,0,0.45)]"
        />
      </span>
    );
  }

  if (variant === 'broadcast') {
    return (
      <span
        className="relative inline-flex h-[21px] w-[18px] shrink-0 items-center justify-center select-none sm:h-7 sm:w-6"
        aria-hidden="true"
      >
        <svg viewBox="0 0 44 50" className="h-full w-full overflow-visible">
          <defs>
            <clipPath id={`crest-${shortName.replace(/[^A-Za-z0-9]/g, '')}`}>
              <path d="M5 4h34v23.5c0 9.6-7.6 15.8-17 19.3C12.6 43.3 5 37.1 5 27.5V4Z" />
            </clipPath>
          </defs>
          <path
            d="M5 4h34v23.5c0 9.6-7.6 15.8-17 19.3C12.6 43.3 5 37.1 5 27.5V4Z"
            fill={color}
          />
          <g clipPath={`url(#crest-${shortName.replace(/[^A-Za-z0-9]/g, '')})`}>
            <path d="M5 4h17v44H5z" fill="#0B0D10" fillOpacity="0.28" />
            <path d="M5 17h34v6H5z" fill="#FFFFFF" fillOpacity="0.24" />
            <path d="M5 4h34v6H5z" fill="#FFFFFF" fillOpacity="0.16" />
          </g>
          <path
            d="M5 4h34v23.5c0 9.6-7.6 15.8-17 19.3C12.6 43.3 5 37.1 5 27.5V4Z"
            fill="none"
            stroke="#F3F5F8"
            strokeOpacity="0.9"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
        {!hideText && shortName && (
          <span
            className="font-display absolute inset-0 flex items-center justify-center pb-0.5 text-[7.5px] font-extrabold tracking-tight text-white uppercase leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]"
          >
            {shortName.slice(0, 3)}
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${dims.box}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 44 50" className="h-full w-full overflow-visible">
        <path
          d="M5 4h34v23.5c0 9.6-7.6 15.8-17 19.3C12.6 43.3 5 37.1 5 27.5V4Z"
          fill={color}
          fillOpacity="0.11"
          stroke={color}
          strokeWidth={dims.stroke}
          strokeLinejoin="round"
        />
      </svg>
      {!hideText && shortName && (
        <span
          className={`font-display absolute inset-0 flex items-center justify-center pb-1 font-semibold tracking-wider text-[#F3F6F4] uppercase leading-none ${dims.text}`}
        >
          {shortName.slice(0, 3)}
        </span>
      )}
    </span>
  );
};

/* -------------------------------------------------------------------------- */
/* CRISP VECTOR SVG COUNTRY FLAGS (30x20 unit coordinate space, zero emojis)  */
/* -------------------------------------------------------------------------- */

export const CountryFlagGraphic: React.FC<{ code?: CountryCode }> = ({ code = 'BR' }) => {
  switch (code) {
    case 'AR':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect y="0" width="30" height="6.6" fill="#6EC1E4" />
          <rect y="13.4" width="30" height="6.6" fill="#6EC1E4" />
          <circle cx="15" cy="10" r="2.4" fill="#EAB308" />
        </>
      );
    case 'UY':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect y="2.2" width="30" height="2.2" fill="#1D4ED8" />
          <rect y="6.6" width="30" height="2.2" fill="#1D4ED8" />
          <rect y="11" width="30" height="2.2" fill="#1D4ED8" />
          <rect y="15.4" width="30" height="2.2" fill="#1D4ED8" />
          <rect width="12" height="10.5" fill="#FFFFFF" />
          <circle cx="6" cy="5.2" r="2.6" fill="#EAB308" />
        </>
      );
    case 'PY':
      return (
        <>
          <rect width="30" height="6.7" fill="#D52B1E" />
          <rect y="6.7" width="30" height="6.6" fill="#FFFFFF" />
          <rect y="13.3" width="30" height="6.7" fill="#0038A8" />
          <circle cx="15" cy="10" r="2.2" fill="#EAB308" />
        </>
      );
    case 'CO':
      return (
        <>
          <rect width="30" height="10" fill="#FCD116" />
          <rect y="10" width="30" height="5" fill="#003893" />
          <rect y="15" width="30" height="5" fill="#CE1126" />
        </>
      );
    case 'EC':
      return (
        <>
          <rect width="30" height="10" fill="#FFD100" />
          <rect y="10" width="30" height="5" fill="#003893" />
          <rect y="15" width="30" height="5" fill="#CE1126" />
          <ellipse cx="15" cy="10.2" rx="2.3" ry="2.8" fill="#1E293B" stroke="#EAB308" strokeWidth="0.9" />
        </>
      );
    case 'NL':
      return (
        <>
          <rect width="30" height="6.7" fill="#AE1C28" />
          <rect y="6.7" width="30" height="6.6" fill="#FFFFFF" />
          <rect y="13.3" width="30" height="6.7" fill="#21468B" />
        </>
      );
    case 'FR':
      return (
        <>
          <rect width="10" height="20" fill="#002395" />
          <rect x="10" width="10" height="20" fill="#FFFFFF" />
          <rect x="20" width="10" height="20" fill="#ED2939" />
        </>
      );
    case 'EN':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect x="12.5" width="5" height="20" fill="#CE1124" />
          <rect y="7.5" width="30" height="5" fill="#CE1124" />
        </>
      );
    case 'ES':
      return (
        <>
          <rect width="30" height="5" fill="#AA151B" />
          <rect y="5" width="30" height="10" fill="#F1BF00" />
          <rect y="15" width="30" height="5" fill="#AA151B" />
          <rect x="6.5" y="7.5" width="3.8" height="5" rx="0.8" fill="#AA151B" />
        </>
      );
    case 'PL':
      return (
        <>
          <rect width="30" height="10" fill="#FFFFFF" />
          <rect y="10" width="30" height="10" fill="#DC143C" />
        </>
      );
    case 'PT':
      return (
        <>
          <rect width="12" height="20" fill="#006600" />
          <rect x="12" width="18" height="20" fill="#D91E18" />
          <circle cx="12" cy="10" r="3.4" fill="#FACC15" />
          <circle cx="12" cy="10" r="2.1" fill="#D91E18" />
        </>
      );
    case 'MA':
      return (
        <>
          <rect width="30" height="20" fill="#C1272D" />
          <polygon
            points="15,5.6 16.4,9.8 20.8,9.8 17.2,12.3 18.6,16.5 15,13.9 11.4,16.5 12.8,12.3 9.2,9.8 13.6,9.8"
            fill="none"
            stroke="#006233"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </>
      );
    case 'US':
      return (
        <>
          <rect width="30" height="20" fill="#FFFFFF" />
          <rect y="0" width="30" height="2.6" fill="#B22234" />
          <rect y="4.5" width="30" height="2.6" fill="#B22234" />
          <rect y="9" width="30" height="2.6" fill="#B22234" />
          <rect y="13.5" width="30" height="2.6" fill="#B22234" />
          <rect y="17.8" width="30" height="2.2" fill="#B22234" />
          <rect width="13.5" height="11.2" fill="#3C3B6E" />
          <circle cx="3.5" cy="3" r="0.9" fill="#FFFFFF" />
          <circle cx="7" cy="3" r="0.9" fill="#FFFFFF" />
          <circle cx="10.5" cy="3" r="0.9" fill="#FFFFFF" />
          <circle cx="5.2" cy="5.8" r="0.9" fill="#FFFFFF" />
          <circle cx="8.8" cy="5.8" r="0.9" fill="#FFFFFF" />
          <circle cx="3.5" cy="8.5" r="0.9" fill="#FFFFFF" />
          <circle cx="7" cy="8.5" r="0.9" fill="#FFFFFF" />
          <circle cx="10.5" cy="8.5" r="0.9" fill="#FFFFFF" />
        </>
      );
    case 'EG':
      return (
        <>
          <rect width="30" height="6.7" fill="#CE1126" />
          <rect y="6.7" width="30" height="6.6" fill="#FFFFFF" />
          <rect y="13.3" width="30" height="6.7" fill="#141414" />
          <polygon points="15,7.4 17.2,10.2 15,12.6 12.8,10.2" fill="#C09300" />
        </>
      );
    case 'NO':
      return (
        <>
          <rect width="30" height="20" fill="#BA0C2F" />
          <rect x="8" width="5.6" height="20" fill="#FFFFFF" />
          <rect y="7.2" width="30" height="5.6" fill="#FFFFFF" />
          <rect x="9.3" width="3" height="20" fill="#00205B" />
          <rect y="8.5" width="30" height="3" fill="#00205B" />
        </>
      );
    case 'BE':
      return (
        <>
          <rect width="10" height="20" fill="#141414" />
          <rect x="10" width="10" height="20" fill="#FDDA24" />
          <rect x="20" width="10" height="20" fill="#EF3340" />
        </>
      );
    case 'DE':
      return (
        <>
          <rect width="30" height="6.7" fill="#141414" />
          <rect y="6.7" width="30" height="6.6" fill="#DD0000" />
          <rect y="13.3" width="30" height="6.7" fill="#FFCE00" />
        </>
      );
    case 'EU':
      return (
        <>
          <rect width="30" height="20" fill="#003399" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 15 + Math.cos(rad) * 6.3;
            const cy = 10 + Math.sin(rad) * 6.3;
            return <circle key={deg} cx={cx.toFixed(2)} cy={cy.toFixed(2)} r="0.95" fill="#FFCC00" />;
          })}
        </>
      );
    case 'BR':
    default:
      return (
        <>
          <rect width="30" height="20" fill="#169B46" />
          <polygon points="15,2.2 27.2,10 15,17.8 2.8,10" fill="#FACC15" />
          <circle cx="15" cy="10" r="4.3" fill="#1D4ED8" />
          <path
            d="M11.1 9.1c2.5-.9 5.3-.5 7.8 1.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="0.95"
            strokeLinecap="round"
          />
        </>
      );
  }
};

export const CountryFlagIcon: React.FC<{
  code?: CountryCode;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ code = 'BR', size = 'sm', className = '' }) => {
  const meta = COUNTRY_META[code] ?? COUNTRY_META.BR;
  const dims =
    size === 'xs'
      ? 'h-[11px] w-[16px]'
      : size === 'md'
        ? 'h-[16px] w-[24px]'
        : 'h-[13px] w-[19px]';

  return (
    <span
      title={meta.name}
      aria-label={meta.name}
      data-flag={code}
      className={`inline-flex shrink-0 overflow-hidden rounded-[3px] border border-white/20 shadow-[0_1px_2px_rgba(0,0,0,0.4)] ${dims} ${className}`}
    >
      <svg viewBox="0 0 30 20" className="h-full w-full block" aria-hidden="true">
        <CountryFlagGraphic code={code} />
      </svg>
    </span>
  );
};


