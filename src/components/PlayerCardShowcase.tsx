import React from 'react';
import { getClubKitStyle, type ClubKitStyle } from '../game/clubKits';
import { getClubLogoUrl } from '../game/clubLogos';
import { getSkinShadowHex } from '../game/roster';
import {
  calculateOverall,
  clampCraqueBonus,
  getOverallTier,
  getOverallTierLabel,
  getPositionAttributeMeta,
  getPositionShort,
  type OverallTier,
} from '../game/rules';
import type { HairStyle, PlayerPosition, PlayerProfile, PlayerStats, TournamentTeam } from '../game/types';
import { CountryFlagGraphic } from './GameIcons';

export interface TierVisualTheme {
  label: string;
  cardTop: string;
  cardMid: string;
  cardBottom: string;
  outerFrame: string;
  borderOuter: string;
  borderInner: string;
  inkPrimary: string;
  inkMuted: string;
  divider: string;
  ribbonFill: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  pillBg: string;
  pillText: string;
  radarFill: string;
  radarStroke: string;
  gemFill: string;
}

export const TIER_THEMES: Record<OverallTier, TierVisualTheme> = {
  silver: {
    label: 'Prata',
    cardTop: '#F4F7FA',
    cardMid: '#CBD4DF',
    cardBottom: '#8994A4',
    outerFrame: '#586272',
    borderOuter: '#FFFFFF',
    borderInner: 'rgba(26, 33, 44, 0.24)',
    inkPrimary: '#1A212C',
    inkMuted: '#434E5E',
    divider: 'rgba(26, 33, 44, 0.2)',
    ribbonFill: 'rgba(255, 255, 255, 0.28)',
    badgeBg: '#CBD5E1',
    badgeText: '#0F172A',
    badgeBorder: '#E2E8F0',
    pillBg: 'rgba(203, 213, 225, 0.14)',
    pillText: '#E2E8F0',
    radarFill: 'rgba(203, 213, 225, 0.28)',
    radarStroke: '#CBD5E1',
    gemFill: '#94A3B8',
  },
  gold: {
    label: 'Ouro',
    cardTop: '#FCE48B',
    cardMid: '#DFB645',
    cardBottom: '#9E7316',
    outerFrame: '#78550C',
    borderOuter: '#FFF2B2',
    borderInner: 'rgba(66, 44, 6, 0.26)',
    inkPrimary: '#2D1F04',
    inkMuted: '#583F0A',
    divider: 'rgba(45, 31, 4, 0.22)',
    ribbonFill: 'rgba(130, 88, 12, 0.14)',
    badgeBg: '#E4BA44',
    badgeText: '#1C1302',
    badgeBorder: '#FCE89B',
    pillBg: 'rgba(228, 186, 68, 0.16)',
    pillText: '#F8DF8A',
    radarFill: 'rgba(228, 186, 68, 0.3)',
    radarStroke: '#F2CC5C',
    gemFill: '#FDE047',
  },
  diamond: {
    label: 'Diamante',
    cardTop: '#E4FAFF',
    cardMid: '#6CD7F7',
    cardBottom: '#1B82B8',
    outerFrame: '#0D4E78',
    borderOuter: '#F0FDFF',
    borderInner: 'rgba(7, 46, 74, 0.28)',
    inkPrimary: '#06263C',
    inkMuted: '#12496D',
    divider: 'rgba(6, 38, 60, 0.24)',
    ribbonFill: 'rgba(255, 255, 255, 0.26)',
    badgeBg: '#38BDF8',
    badgeText: '#041A29',
    badgeBorder: '#BAE6FD',
    pillBg: 'rgba(56, 189, 248, 0.18)',
    pillText: '#7DD3FC',
    radarFill: 'rgba(56, 189, 248, 0.32)',
    radarStroke: '#38BDF8',
    gemFill: '#7DD3FC',
  },
  purple: {
    label: 'Roxo',
    cardTop: '#D6A4FF',
    cardMid: '#8B35E8',
    cardBottom: '#3D1073',
    outerFrame: '#2A0A52',
    borderOuter: '#F3DCFF',
    borderInner: 'rgba(243, 220, 255, 0.32)',
    inkPrimary: '#FCF7FF',
    inkMuted: '#E5CCFF',
    divider: 'rgba(243, 220, 255, 0.28)',
    ribbonFill: 'rgba(24, 6, 48, 0.34)',
    badgeBg: '#A855F7',
    badgeText: '#FFFFFF',
    badgeBorder: '#E9D5FF',
    pillBg: 'rgba(168, 85, 247, 0.22)',
    pillText: '#E9D5FF',
    radarFill: 'rgba(192, 132, 252, 0.34)',
    radarStroke: '#C084FC',
    gemFill: '#E9D5FF',
  },
};

interface RealisticPlayerPortraitProps {
  player: PlayerProfile;
  kit: ClubKitStyle;
  clubLogoUrl?: string | null;
  uniqueId: string;
}

/**
 * Realistic illustrated football player portrait wearing authentic club kits
 * (Flamengo hoops, Real Madrid white+gold V-neck, Barcelona stripes, etc.)
 * with selectable skin tones, hairstyles/beards, or optional uploaded real photo.
 * Coordinate system: 120 x 136 (torso fills bottom cleanly at y=136).
 */
export const RealisticPlayerPortrait: React.FC<RealisticPlayerPortraitProps> = ({
  player,
  kit,
  clubLogoUrl,
  uniqueId,
}) => {
  const skin = player.appearance.skinColor || '#C88F60';
  const skinShadow = getSkinShadowHex(skin);
  const hair = player.appearance.hairColor || '#181513';
  const hairStyle: HairStyle = player.appearance.hairStyle ?? 'fade';
  const jerseyClipId = `kit-clip-${uniqueId}`;
  const torsoShadeId = `kit-shade-${uniqueId}`;
  const photoClipId = `photo-clip-${uniqueId}`;

  if (player.appearance.photoUrl) {
    return (
      <g>
        <defs>
          <clipPath id={photoClipId}>
            <rect x="4" y="4" width="112" height="132" rx="10" />
          </clipPath>
        </defs>
        <image
          href={player.appearance.photoUrl}
          x="4"
          y="4"
          width="112"
          height="132"
          preserveAspectRatio="xMidYMin slice"
          clipPath={`url(#${photoClipId})`}
        />
      </g>
    );
  }

  return (
    <g>
      <defs>
        {/* Athletic shoulders & jersey silhouette clip */}
        <clipPath id={jerseyClipId}>
          <path d="M8 136 C10 105 24 91 45 87 L60 95 L75 87 C96 91 110 105 112 136 Z" />
        </clipPath>
        {/* 3D cylindrical torso shading + bottom soft fade */}
        <linearGradient id={torsoShadeId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.22" />
          <stop offset="28%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.26" />
        </linearGradient>
      </defs>

      {/* REALISTIC CLUB JERSEY */}
      <g clipPath={`url(#${jerseyClipId})`}>
        {/* Base Shirt Color */}
        <rect x="6" y="84" width="108" height="54" fill={kit.base} />

        {/* Kit-Specific Authentic Patterns */}
        {kit.pattern === 'hoops' && (
          <>
            <rect x="6" y="88" width="108" height="10" fill={kit.base} />
            <rect x="6" y="98" width="108" height="11" fill={kit.secondary} />
            <rect x="6" y="109" width="108" height="11" fill={kit.base} />
            <rect x="6" y="120" width="108" height="11" fill={kit.secondary} />
            <rect x="6" y="131" width="108" height="8" fill={kit.base} />
          </>
        )}

        {kit.pattern === 'vertical-stripes' && (
          <>
            <rect x="14" y="84" width="14" height="54" fill={kit.secondary} />
            <rect x="42" y="84" width="14" height="54" fill={kit.secondary} />
            <rect x="70" y="84" width="14" height="54" fill={kit.secondary} />
            <rect x="98" y="84" width="14" height="54" fill={kit.secondary} />
          </>
        )}

        {kit.pattern === 'tricolor-stripes' && (
          <>
            <rect x="14" y="84" width="16" height="54" fill={kit.secondary} />
            <rect x="30" y="84" width="3" height="54" fill={kit.tertiary ?? '#FFFFFF'} />
            <rect x="48" y="84" width="3" height="54" fill={kit.tertiary ?? '#FFFFFF'} />
            <rect x="51" y="84" width="18" height="54" fill={kit.secondary} />
            <rect x="69" y="84" width="3" height="54" fill={kit.tertiary ?? '#FFFFFF'} />
            <rect x="88" y="84" width="3" height="54" fill={kit.tertiary ?? '#FFFFFF'} />
            <rect x="91" y="84" width="18" height="54" fill={kit.secondary} />
          </>
        )}

        {kit.pattern === 'sash' && (
          <polygon points="18,84 36,84 108,136 86,136" fill={kit.secondary} />
        )}

        {kit.pattern === 'chest-band' && (
          <>
            <rect x="6" y="106" width="108" height="8" fill={kit.secondary} />
            <rect x="6" y="114" width="108" height="3" fill="#FFFFFF" />
            <rect x="6" y="117" width="108" height="8" fill={kit.tertiary ?? '#15161A'} />
          </>
        )}

        {kit.pattern === 'center-stripe' && (
          <>
            <rect x="47" y="84" width="26" height="54" fill={kit.tertiary ?? '#FFFFFF'} />
            <rect x="51" y="84" width="18" height="54" fill={kit.secondary} />
          </>
        )}

        {kit.pattern === 'contrast-sleeves' && (
          <>
            <path d="M6 86 L34 94 L28 136 L6 136 Z" fill={kit.sleeveColor ?? kit.secondary} />
            <path d="M114 86 L86 94 L92 136 L114 136 Z" fill={kit.sleeveColor ?? kit.secondary} />
          </>
        )}

        {kit.pattern === 'gold-trim' && (
          <>
            {/* Subtle Real Madrid / Santos vertical fabric sheen & gold raglan seams */}
            <path d="M24 92 L36 136" stroke={kit.shoulderTrim} strokeWidth="2.4" strokeOpacity="0.85" />
            <path d="M96 92 L84 136" stroke={kit.shoulderTrim} strokeWidth="2.4" strokeOpacity="0.85" />
            <path d="M12 104 L42 88" stroke={kit.shoulderTrim} strokeWidth="2.6" />
            <path d="M108 104 L78 88" stroke={kit.shoulderTrim} strokeWidth="2.6" />
          </>
        )}

        {kit.pattern === 'solid-trim' && (
          <>
            <path d="M12 102 L42 88" stroke={kit.shoulderTrim} strokeWidth="2.4" strokeOpacity="0.7" />
            <path d="M108 102 L78 88" stroke={kit.shoulderTrim} strokeWidth="2.4" strokeOpacity="0.7" />
            <path d="M28 96 L32 136" stroke={kit.secondary} strokeWidth="1.8" strokeOpacity="0.55" />
            <path d="M92 96 L88 136" stroke={kit.secondary} strokeWidth="1.8" strokeOpacity="0.55" />
          </>
        )}

        {/* Raglan Shoulder Seams for extra athletic realism */}
        <path
          d="M27 95 C30 107 31 122 28 136"
          fill="none"
          stroke="rgba(0,0,0,0.16)"
          strokeWidth="1.4"
        />
        <path
          d="M93 95 C90 107 89 122 92 136"
          fill="none"
          stroke="rgba(0,0,0,0.16)"
          strokeWidth="1.4"
        />

        {/* Subtle 3D Torso Cylindrical Lighting */}
        <rect x="6" y="84" width="108" height="54" fill={`url(#${torsoShadeId})`} />

        {/* Soft bottom vignette so torso blends naturally into card ribbon */}
        <rect
          x="6"
          y="124"
          width="108"
          height="14"
          fill="rgba(0,0,0,0.16)"
        />
      </g>

      {/* V-Neck Collar + Skin Opening */}
      <path d="M44 87 L60 103 L76 87" fill={skin} />
      <path
        d="M42 87 L60 105 L78 87"
        fill="none"
        stroke={kit.collar}
        strokeWidth="4.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M44 87 L60 102 L76 87"
        fill="none"
        stroke="rgba(0,0,0,0.22)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />

      {/* Mini Authentic Club Badge on Left Chest */}
      {clubLogoUrl ? (
        <image
          href={clubLogoUrl}
          x="70"
          y="106"
          width="13"
          height="13"
          preserveAspectRatio="xMidYMid meet"
        />
      ) : (
        <circle
          cx="76"
          cy="112"
          r="5"
          fill={kit.collar}
          fillOpacity="0.85"
          stroke="rgba(0,0,0,0.25)"
          strokeWidth="1"
        />
      )}

      {/* NECK & CHIN SHADOW */}
      <path d="M49 71 L71 71 L73 91 C67 96 53 96 47 91 Z" fill={skin} />
      <path d="M49 75 C54 84 66 84 71 75 L71 84 C65 88 55 88 49 84 Z" fill={skinShadow} opacity="0.65" />

      {/* EARS */}
      <ellipse cx="36" cy="52" rx="4.2" ry="6.4" fill={skin} />
      <ellipse cx="36.5" cy="52.5" rx="2" ry="3.4" fill={skinShadow} opacity="0.55" />
      <ellipse cx="84" cy="52" rx="4.2" ry="6.4" fill={skin} />
      <ellipse cx="83.5" cy="52.5" rx="2" ry="3.4" fill={skinShadow} opacity="0.55" />

      {/* HEAD CONTOUR */}
      <path
        d="M38 46 C38 28 47 18 60 18 C73 18 82 28 82 46 C82 64 73 79 60 80 C47 79 38 64 38 46 Z"
        fill={skin}
      />
      {/* Subtle 3D Cheek & Jaw Shading */}
      <path
        d="M72 26 C79 32 82 42 81 54 C79 68 70 79 60 80 C68 76 75 65 76 50 C77 39 75 31 72 26 Z"
        fill={skinShadow}
        opacity="0.35"
      />

      {/* BEARD (for Topete + Barba style — like Romulo in reference!) */}
      {hairStyle === 'topete-barba' && (
        <g opacity="0.52">
          <path
            d="M39 54 C39 69 48 80 60 80 C72 80 81 69 81 54 C78 60 74 66 68 68 C65 69 62 68 60 68 C58 68 55 69 52 68 C46 66 42 60 39 54 Z"
            fill={hair}
          />
          <path
            d="M52 63 C55 61 65 61 68 63 C66 65 54 65 52 63 Z"
            fill={hair}
            opacity="0.85"
          />
        </g>
      )}

      {/* EXPRESSIVE FACIAL FEATURES (Matching Reference Illustrations) */}
      {/* Eyebrows */}
      <path
        d="M46 44 Q51 42 56 44"
        fill="none"
        stroke={hair}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M64 44 Q69 42 74 44"
        fill="none"
        stroke={hair}
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Eyes */}
      <ellipse cx="51.5" cy="50" rx="2.4" ry="2.2" fill="#171412" />
      <circle cx="52.2" cy="49.3" r="0.7" fill="#FFFFFF" opacity="0.85" />
      <ellipse cx="68.5" cy="50" rx="2.4" ry="2.2" fill="#171412" />
      <circle cx="69.2" cy="49.3" r="0.7" fill="#FFFFFF" opacity="0.85" />

      {/* Subtle Nose */}
      <path
        d="M60 49 L58.8 57.5 Q60 59 62.2 57.6"
        fill="none"
        stroke={skinShadow}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Confident Smile / Mouth */}
      <path
        d="M53.5 64.5 Q60 68.2 66.5 64.5"
        fill="none"
        stroke="#4A271B"
        strokeOpacity="0.72"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* 4 SELECTABLE HAIRSTYLES (Fade Moderno, Topete + Barba, Raspado Pro, Crespo Estilizado) */}
      {hairStyle === 'fade' && (
        <g>
          {/* Tapered fade sides */}
          <path
            d="M37 45 C37 31 44 17 60 17 C76 17 83 31 83 45 C80 39 78 33 75 29 C70 25 65 24 60 24 C55 24 50 25 45 29 C42 33 40 39 37 45 Z"
            fill={hair}
          />
          <path
            d="M42 29 C45 19 52 15 60 15 C68 15 75 19 78 29 C72 26 66 25 60 25 C54 25 48 26 42 29 Z"
            fill={hair}
          />
          {/* Subtle top sheen */}
          <path
            d="M49 20 Q60 17 71 21"
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </g>
      )}

      {hairStyle === 'topete-barba' && (
        <g>
          {/* Side taper */}
          <path
            d="M37 47 C37 33 43 20 60 19 C77 20 83 33 83 47 C80 41 79 34 76 30 C71 27 66 26 60 26 C54 26 49 27 44 30 C41 34 40 41 37 47 Z"
            fill={hair}
          />
          {/* Voluminous swept quiff / topete */}
          <path
            d="M41 31 C40 18 49 11 61 11 C73 11 81 18 79 31 C73 26 67 24 59 25 C52 26 46 28 41 31 Z"
            fill={hair}
          />
          <path
            d="M48 18 Q60 13 73 18"
            fill="none"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}

      {hairStyle === 'raspado' && (
        <path
          d="M38 43 C38 26 47 17 60 17 C73 17 82 26 82 43 C79 35 76 30 73 27 C69 25 65 24 60 24 C55 24 51 25 47 27 C44 30 41 35 38 43 Z"
          fill={hair}
          opacity="0.88"
        />
      )}

      {hairStyle === 'crespo' && (
        <g>
          {/* Tapered hairline sides */}
          <path
            d="M38 44 C38 34 42 26 46 24 L74 24 C78 26 82 34 82 44 C79 38 77 33 74 30 C68 27 52 27 46 30 C43 33 41 38 38 44 Z"
            fill={hair}
          />
          {/* Textured curly high-top crown (matching Tody in Image 2!) */}
          <circle cx="46" cy="23" r="7.5" fill={hair} />
          <circle cx="54" cy="17" r="8.5" fill={hair} />
          <circle cx="64" cy="16.5" r="8.5" fill={hair} />
          <circle cx="73" cy="22.5" r="7.5" fill={hair} />
          <circle cx="43" cy="30" r="5.5" fill={hair} />
          <circle cx="77" cy="30" r="5.5" fill={hair} />
          <ellipse cx="60" cy="22" rx="17" ry="8" fill={hair} />
          {/* Subtle curl highlights */}
          <circle cx="53" cy="15" r="2.2" fill="rgba(255,255,255,0.1)" />
          <circle cx="65" cy="14.5" r="2.2" fill="rgba(255,255,255,0.1)" />
        </g>
      )}
    </g>
  );
};

interface FifaPlayerCardProps {
  player: PlayerProfile;
  team?: TournamentTeam;
  compact?: boolean;
}

export const FifaPlayerCard: React.FC<FifaPlayerCardProps> = ({
  player,
  team,
  compact = false,
}) => {
  const bonus = clampCraqueBonus(player.craqueBonus);
  const ovr = calculateOverall(player.stats, player.position, bonus);
  const tier = getOverallTier(ovr);
  const theme = TIER_THEMES[tier];
  const posShort = getPositionShort(player.position);
  const cleanId = `${compact ? 'c' : 'f'}-${team?.id ?? 'el'}-${player.id}`.replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `card-grad-${tier}-${cleanId}`;
  const shieldClipId = `shield-clip-${cleanId}`;
  const flagClipId = `flag-clip-${cleanId}`;
  const hatchId = `hatch-${cleanId}`;

  const clubLogoUrl = team ? getClubLogoUrl(team.clubId) ?? getClubLogoUrl(team.name) : null;
  const kit = getClubKitStyle(team?.clubId, team?.color, team?.trimColor);

  const attrMeta = getPositionAttributeMeta(player.position);
  const leftStats = attrMeta.slice(0, 3).map((m) => ({
    val: player.stats[m.key],
    label: m.code,
  }));
  const rightStats = attrMeta.slice(3, 6).map((m) => ({
    val: player.stats[m.key],
    label: m.code,
  }));

  const upperName = player.name.toUpperCase().slice(0, 12);
  const nameFontSize = upperName.length > 9 ? 18.5 : upperName.length > 7 ? 20.5 : 22;

  return (
    <div
      data-testid={compact ? undefined : 'fifa-player-card'}
      data-tier={tier}
      className={
        compact
          ? 'relative w-full select-none'
          : 'relative mx-auto w-[216px] select-none sm:w-[228px]'
      }
    >
      <svg
        viewBox="0 0 220 314"
        className={`block h-auto w-full ${
          tier === 'purple'
            ? 'drop-shadow-[0_14px_26px_rgba(139,53,232,0.42)]'
            : tier === 'diamond'
              ? 'drop-shadow-[0_14px_26px_rgba(56,189,248,0.34)]'
              : 'drop-shadow-[0_14px_26px_rgba(0,0,0,0.55)]'
        }`}
        role="img"
        aria-label={`Carta ${getOverallTierLabel(tier)} de ${player.name}, Overall ${ovr}, ${posShort}`}
      >
        <defs>
          <linearGradient id={gradId} x1="8%" y1="0%" x2="92%" y2="100%">
            <stop offset="0%" stopColor={theme.cardTop} />
            <stop offset="48%" stopColor={theme.cardMid} />
            <stop offset="100%" stopColor={theme.cardBottom} />
          </linearGradient>

          <clipPath id={shieldClipId}>
            <path d="M110 10 C138 10 162 20 186 27 Q200 31 200 47 L200 229 C200 258 164 281 110 301 C56 281 20 258 20 229 L20 47 Q20 31 34 27 C58 20 82 10 110 10 Z" />
          </clipPath>

          <clipPath id={flagClipId}>
            <rect width="32" height="21" rx="2.5" />
          </clipPath>

          {/* Subtle diagonal metallic micro-lines on bottom stats area */}
          <pattern id={hatchId} width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
            <line x1="0" y1="0" x2="0" y2="10" stroke={theme.inkPrimary} strokeOpacity="0.06" strokeWidth="2.5" />
          </pattern>
        </defs>

        {/* Outer Beveled Shield Rim */}
        <path
          d="M110 6 C140 6 165 17 190 24 Q205 29 205 46 L205 231 C205 262 167 286 110 307 C53 286 15 262 15 231 L15 46 Q15 29 30 24 C55 17 80 6 110 6 Z"
          fill={theme.outerFrame}
          stroke={theme.borderOuter}
          strokeWidth="2.6"
        />

        {/* Main Metallic Shield Surface */}
        <path
          d="M110 10 C138 10 162 20 186 27 Q200 31 200 47 L200 229 C200 258 164 281 110 301 C56 281 20 258 20 229 L20 47 Q20 31 34 27 C58 20 82 10 110 10 Z"
          fill={`url(#${gradId})`}
          stroke={theme.borderOuter}
          strokeWidth="1.8"
        />

        {/* Clipped Interior Layers: Sheen, Facets, Portrait & Ribbon */}
        <g clipPath={`url(#${shieldClipId})`}>
          {/* Diagonal broadcast light rays (matching reference!) */}
          <polygon points="18,16 142,16 66,182 18,182" fill="rgba(255,255,255,0.16)" />
          <polygon points="148,16 196,16 122,182 88,182" fill="rgba(255,255,255,0.11)" />

          {/* Special Crystalline Facets for Diamond & Royal Purple */}
          {(tier === 'diamond' || tier === 'purple') && (
            <>
              <polygon
                points="110,10 198,64 152,174 68,174 22,64"
                fill={tier === 'diamond' ? 'rgba(255,255,255,0.24)' : 'rgba(233,213,255,0.16)'}
              />
              <polygon
                points="110,10 156,174 110,174"
                fill={tier === 'diamond' ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.1)'}
              />
              <polygon
                points="110,176 184,232 110,300 36,232"
                fill={tier === 'diamond' ? 'rgba(255,255,255,0.12)' : 'rgba(216,180,254,0.1)'}
              />
            </>
          )}

          {/* Subtle diagonal line texture in bottom stat panel */}
          <rect x="18" y="176" width="184" height="128" fill={`url(#${hatchId})`} />

          {/* Realistic Illustrated Player Portrait wearing Club Kit */}
          <g transform="translate(80, 38)">
            <RealisticPlayerPortrait
              player={player}
              kit={kit}
              clubLogoUrl={clubLogoUrl}
              uniqueId={cleanId}
            />
          </g>

          {/* Horizontal Name Ribbon Band (Matching VOZ / ROMULO / CRAHEY / TODY) */}
          <rect x="18" y="174" width="184" height="35" fill={theme.ribbonFill} />
          <line x1="26" y1="174" x2="194" y2="174" stroke={theme.divider} strokeWidth="1.2" />
          <line x1="30" y1="209" x2="190" y2="209" stroke={theme.divider} strokeWidth="1.1" />
        </g>

        {/* Inner Bevel Hairline */}
        <path
          d="M110 15 C136 15 159 24 182 31 Q194 35 194 49 L194 226 C194 253 160 275 110 294 C60 275 26 253 26 226 L26 49 Q26 35 38 31 C61 24 84 15 110 15 Z"
          fill="none"
          stroke={theme.borderInner}
          strokeWidth="1.1"
        />

        {/* Top-Left OVR + POS + Flag + Club Crest/Number */}
        <text
          x="56"
          y="74"
          textAnchor="middle"
          fill={theme.inkPrimary}
          fontFamily="Barlow, Outfit, sans-serif"
          fontWeight="900"
          fontSize="45"
          letterSpacing="-1"
        >
          {ovr}
        </text>

        {bonus > 0 && (
          <g transform="translate(79, 38)">
            <rect
              width="25"
              height="15"
              rx="4"
              fill={tier === 'purple' ? '#FDE047' : theme.inkPrimary}
              fillOpacity="0.92"
            />
            <text
              x="12.5"
              y="11"
              textAnchor="middle"
              fill={tier === 'purple' ? '#240B42' : theme.cardTop}
              fontFamily="JetBrains Mono, IBM Plex Mono, monospace"
              fontWeight="800"
              fontSize="9.5"
            >
              +{bonus}
            </text>
          </g>
        )}

        <text
          x="56"
          y="96"
          textAnchor="middle"
          fill={theme.inkPrimary}
          fontFamily="Barlow, Outfit, sans-serif"
          fontWeight="800"
          fontSize="16"
          letterSpacing="0.8"
        >
          {posShort}
        </text>

        <line x1="38" y1="103" x2="74" y2="103" stroke={theme.divider} strokeWidth="1" />

        {/* Country Flag */}
        <g transform="translate(40, 110)" data-flag={player.nationality ?? 'BR'}>
          <g clipPath={`url(#${flagClipId})`}>
            <CountryFlagGraphic code={player.nationality ?? 'BR'} />
          </g>
          <rect
            width="32"
            height="21"
            rx="2.5"
            fill="none"
            stroke="rgba(0,0,0,0.28)"
            strokeWidth="0.8"
          />
        </g>

        {/* Club Crest (when on a team) OR Jersey Number (in Elenco) */}
        {clubLogoUrl ? (
          <image
            href={clubLogoUrl}
            x="40"
            y="137"
            width="32"
            height="32"
            preserveAspectRatio="xMidYMid meet"
          />
        ) : (
          <text
            x="56"
            y="153"
            textAnchor="middle"
            fill={theme.inkMuted}
            fontFamily="JetBrains Mono, IBM Plex Mono, monospace"
            fontWeight="700"
            fontSize="13"
          >
            #{player.number}
          </text>
        )}

        {/* Player Name */}
        <text
          x="110"
          y="199"
          textAnchor="middle"
          fill={theme.inkPrimary}
          fontFamily="Barlow, Outfit, sans-serif"
          fontWeight="900"
          fontSize={nameFontSize}
          letterSpacing="0.8"
        >
          {upperName}
        </text>

        {/* Vertical Stat Divider */}
        <line x1="110" y1="216" x2="110" y2="274" stroke={theme.divider} strokeWidth="1.1" />

        {/* Left 3 Stats */}
        {leftStats.map((st, idx) => (
          <g key={st.label} transform={`translate(0, ${230 + idx * 20})`}>
            <text
              x="66"
              y="0"
              textAnchor="end"
              fill={theme.inkPrimary}
              fontFamily="JetBrains Mono, IBM Plex Mono, monospace"
              fontWeight="800"
              fontSize="15.5"
            >
              {st.val}
            </text>
            <text
              x="74"
              y="0"
              textAnchor="start"
              fill={theme.inkMuted}
              fontFamily="Barlow, Outfit, sans-serif"
              fontWeight="700"
              fontSize="12.5"
              letterSpacing="0.5"
            >
              {st.label}
            </text>
          </g>
        ))}

        {/* Right 3 Stats */}
        {rightStats.map((st, idx) => (
          <g key={st.label} transform={`translate(0, ${230 + idx * 20})`}>
            <text
              x="144"
              y="0"
              textAnchor="end"
              fill={theme.inkPrimary}
              fontFamily="JetBrains Mono, IBM Plex Mono, monospace"
              fontWeight="800"
              fontSize="15.5"
            >
              {st.val}
            </text>
            <text
              x="152"
              y="0"
              textAnchor="start"
              fill={theme.inkMuted}
              fontFamily="Barlow, Outfit, sans-serif"
              fontWeight="700"
              fontSize="12.5"
              letterSpacing="0.5"
            >
              {st.label}
            </text>
          </g>
        ))}

        {/* Side Metallic Diamond Shield Notch (Matching Reference Left Edge Badge!) */}
        <g transform="translate(15, 160)">
          <polygon
            points="0,-13 11,0 0,13 -11,0"
            fill={theme.outerFrame}
            stroke={theme.borderOuter}
            strokeWidth="2"
          />
          <polygon points="0,-7 6,0 0,7 -6,0" fill="#FFFFFF" fillOpacity="0.92" />
        </g>

        {/* Bottom Center Diamond Gem */}
        <polygon
          points="110,295 118,303 110,311 102,303"
          fill={theme.gemFill}
          stroke={theme.borderOuter}
          strokeWidth="1.6"
        />
      </svg>
    </div>
  );
};

interface StatRadarChartProps {
  stats: PlayerStats;
  position: PlayerPosition;
  tier: OverallTier;
}

const RADAR_ANGLES = [-120, -60, 0, 60, 120, 180];

export const StatRadarChart: React.FC<StatRadarChartProps> = ({ stats, position, tier }) => {
  const theme = TIER_THEMES[tier];
  const cx = 130;
  const cy = 96;
  const maxR = 52;

  const axes = getPositionAttributeMeta(position).map((meta, idx) => ({
    key: meta.key,
    label: meta.code,
    angleDeg: RADAR_ANGLES[idx],
  }));

  const pointAt = (angleDeg: number, ratio: number) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: cx + Math.cos(rad) * maxR * ratio,
      y: cy + Math.sin(rad) * maxR * ratio,
    };
  };

  const statPoints = axes.map((axis) => {
    const norm = Math.max(0.18, Math.min(1, stats[axis.key] / 99));
    return pointAt(axis.angleDeg, norm);
  });

  const polygonPoints = statPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox="0 0 260 192"
      className="h-auto w-full max-w-[260px]"
      role="img"
      aria-label="Gráfico hexagonal de atributos do jogador"
    >
      <circle cx={cx} cy={cy} r={maxR + 4} fill="#1E232E" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />

      {[0.4, 0.7, 1.0].map((r) => (
        <circle
          key={r}
          cx={cx}
          cy={cy}
          r={maxR * r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="1"
        />
      ))}

      {axes.map((axis) => {
        const end = pointAt(axis.angleDeg, 1);
        return (
          <line
            key={axis.key}
            x1={cx}
            y1={cy}
            x2={end.x}
            y2={end.y}
            stroke="rgba(255,255,255,0.07)"
            strokeWidth="1"
          />
        );
      })}

      <polygon
        points={polygonPoints}
        fill={theme.radarFill}
        stroke={theme.radarStroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {statPoints.map((pt, i) => (
        <circle key={axes[i].key} cx={pt.x} cy={pt.y} r="2.6" fill={theme.radarStroke} />
      ))}

      {axes.map((axis) => {
        const rad = (axis.angleDeg * Math.PI) / 180;
        const labelR = maxR + 20;
        const lx = cx + Math.cos(rad) * labelR;
        const ly = cy + Math.sin(rad) * labelR;
        const anchor =
          Math.abs(Math.cos(rad)) < 0.2
            ? 'middle'
            : Math.cos(rad) > 0
              ? 'start'
              : 'end';
        return (
          <text
            key={axis.key}
            x={lx}
            y={ly + 4}
            textAnchor={anchor}
            fill="#C6CDD9"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="600"
            fontSize="11"
          >
            {axis.label}
          </text>
        );
      })}
    </svg>
  );
};
