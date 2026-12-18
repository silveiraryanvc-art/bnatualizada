import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CLUB_KIT_STYLES } from './clubKits';
import { CLUB_LOGO_BY_ID, getClubLogoUrl } from './clubLogos';
import { DEFAULT_ROSTER, SKIN_NEGRO, SKIN_PARDO, SKIN_WHITE } from './roster';
import { getClubsByLeague, getReadableClubColor, LEGENDARY_CLUBS } from './legendary';
import {
  ALL_PLAYER_POSITIONS,
  calculateOverall,
  calculatePlayerMatchRating,
  COUNTRY_META,
  getDefaultFormationForMode,
  getFormationById,
  getFormationsForMode,
  getModeTeamSize,
  getOverallTier,
  getOverallTierLabel,
  getPositionAttributeMeta,
  getPositionShort,
  POSITION_WEIGHTS,
  TACTICAL_FORMATIONS,
} from './rules';
import { formatMatchClock } from './whistleAudio';

test('DEFAULT_ROSTER matches exact 12-player FIFA weighted roster with 78.5 average, new tiers, and requested skin tones', () => {
  assert.equal(DEFAULT_ROSTER.length, 12);

  const expected: Array<[string, string, number, string, string]> = [
    ['Arthur', 'ATA', 84, 'Diamante', SKIN_NEGRO],
    ['Vinícius', 'ATA', 84, 'Diamante', SKIN_NEGRO],
    ['Voice', 'ATA', 82, 'Ouro', SKIN_PARDO],
    ['Natan', 'ATA', 81, 'Ouro', SKIN_WHITE],
    ['Ryan', 'RUA', 79, 'Prata', SKIN_WHITE],
    ['Tetê', 'ATA', 79, 'Prata', SKIN_NEGRO],
    ['Bruno', 'RUA', 77, 'Prata', SKIN_NEGRO],
    ['Wasber', 'RUA', 76, 'Prata', SKIN_NEGRO],
    ['Vito', 'RUA', 76, 'Prata', SKIN_WHITE],
    ['Edu', 'MEI', 75, 'Prata', SKIN_PARDO],
    ['Liardson', 'MEI', 75, 'Prata', SKIN_PARDO],
    ['Ruan', 'MEI', 74, 'Prata', SKIN_NEGRO],
  ];

  let ovrSum = 0;
  for (let i = 0; i < expected.length; i++) {
    const [expName, expPos, expOvr, expTier, expSkin] = expected[i];
    const p = DEFAULT_ROSTER[i];
    assert.equal(p.name, expName);
    assert.equal(getPositionShort(p.position), expPos);
    const ovr = calculateOverall(p.stats, p.position, p.craqueBonus);
    assert.equal(ovr, expOvr, `${expName} OVR mismatch`);
    assert.equal(getOverallTierLabel(getOverallTier(ovr)), expTier);
    assert.equal(p.appearance.skinColor, expSkin, `${expName} skin tone mismatch`);
    assert.ok(p.nationality && COUNTRY_META[p.nationality]);
    ovrSum += ovr;
  }

  // Exact squad average = 78.5
  assert.equal((ovrSum / DEFAULT_ROSTER.length).toFixed(1), '78.5');

  // Exact Natan stats
  const natan = DEFAULT_ROSTER.find((p) => p.name === 'Natan')!;
  assert.deepEqual(natan.stats, { vel: 80, chu: 83, pas: 75, dri: 80, def: 75, fis: 85 });

  // Every legendary club has a realistic kit style defined
  for (const club of LEGENDARY_CLUBS) {
    assert.ok(CLUB_KIT_STYLES[club.id], `Missing realistic kit for ${club.id}`);
  }
});

test('FIFA weighted Overall formulas, dynamic GK labels, craqueBonus (0..+3 cap 99), and new card tiers work accurately', () => {
  // All 5 positions have weights summing to 1.00
  for (const pos of ALL_PLAYER_POSITIONS) {
    const w = POSITION_WEIGHTS[pos];
    const sum = w.vel + w.chu + w.pas + w.dri + w.def + w.fis;
    assert.ok(Math.abs(sum - 1) < 1e-9, `Weights for ${pos} must sum to 1.0, got ${sum}`);
  }

  // Exact weighted math checks
  assert.equal(
    calculateOverall({ vel: 70, chu: 80, pas: 80, dri: 90, def: 60, fis: 70 }, 'Rua'),
    Math.round(90 * 0.25 + 80 * 0.2 + 80 * 0.2 + 60 * 0.15 + 70 * 0.1 + 70 * 0.1),
  );
  assert.equal(
    calculateOverall({ vel: 80, chu: 83, pas: 75, dri: 80, def: 40, fis: 85 }, 'Atacante'),
    81,
  );
  assert.equal(
    calculateOverall({ vel: 70, chu: 50, pas: 75, dri: 60, def: 90, fis: 85 }, 'Zagueiro'),
    Math.round(90 * 0.4 + 85 * 0.25 + 75 * 0.15 + 70 * 0.1 + 50 * 0.05 + 60 * 0.05),
  );
  assert.equal(
    calculateOverall({ vel: 85, chu: 80, pas: 70, dri: 88, def: 65, fis: 84 }, 'Goleiro'),
    Math.round(85 * 0.21 + 88 * 0.21 + 84 * 0.21 + 80 * 0.17 + 65 * 0.12 + 70 * 0.08),
  );

  const gkMeta = getPositionAttributeMeta('Goleiro');
  assert.deepEqual(
    gkMeta.map((m) => `${m.label}:${m.weightPercent}`),
    [
      'Elasticidade:21',
      'Reflexos:21',
      'Posicionamento:21',
      'Manejo:17',
      'Velocidade:12',
      'Chute:8',
    ],
  );

  // Craque bonus (+0..+3) respects 99 cap
  assert.equal(
    calculateOverall({ vel: 80, chu: 83, pas: 75, dri: 80, def: 75, fis: 85 }, 'Atacante', 2),
    83,
  );
  assert.equal(
    calculateOverall({ vel: 98, chu: 98, pas: 98, dri: 98, def: 98, fis: 98 }, 'Atacante', 3),
    99,
  );

  // Automatic card tier boundaries: <=79 Prata, 80-83 Ouro, 84-89 Diamante, 90-99 Roxo
  assert.equal(getOverallTier(60), 'silver');
  assert.equal(getOverallTier(79), 'silver');
  assert.equal(getOverallTier(80), 'gold');
  assert.equal(getOverallTier(82), 'gold');
  assert.equal(getOverallTier(83), 'gold');
  assert.equal(getOverallTier(84), 'diamond');
  assert.equal(getOverallTier(89), 'diamond');
  assert.equal(getOverallTier(90), 'purple');
  assert.equal(getOverallTier(99), 'purple');

  // Match clock formatter
  assert.equal(formatMatchClock(0), '00:00');
  assert.equal(formatMatchClock(420), '07:00');
  assert.equal(formatMatchClock(65), '01:05');
});

test('LEGENDARY_CLUBS keeps all 19 Brasil & Europa clubs WITHOUT pro players', () => {
  assert.equal(LEGENDARY_CLUBS.length, 19);
  assert.equal(getClubsByLeague('Brasil').length, 9);
  assert.equal(getClubsByLeague('Europa').length, 10);

  const clubNames = new Set(LEGENDARY_CLUBS.map((c) => c.name));
  for (const required of [
    'Flamengo',
    'Palmeiras',
    'Corinthians',
    'Vasco da Gama',
    'Santos',
    'Fluminense',
    'Cruzeiro',
    'São Paulo',
    'Atlético Mineiro',
    'Real Madrid',
    'Barcelona',
    'PSG',
    'Milan',
    'Liverpool',
    'Chelsea',
    'Manchester City',
    'Bayern de Munique',
    'Atlético de Madrid',
    'Arsenal',
  ]) {
    assert.ok(clubNames.has(required), `Missing club ${required}`);
  }

  for (const club of LEGENDARY_CLUBS) {
    assert.equal('players' in club, false, `Club ${club.name} must not contain legendary players`);
  }
});

test('getClubLogoUrl resolves all 19 uploaded club crests and PNG assets exist on disk', () => {
  assert.equal(Object.keys(CLUB_LOGO_BY_ID).length, 19);
  const seenUrls = new Set<string>();

  for (const club of LEGENDARY_CLUBS) {
    const byId = getClubLogoUrl(club.id);
    const byShort = getClubLogoUrl(club.shortName);
    const byName = getClubLogoUrl(club.name);

    assert.ok(byId && byId.startsWith('/assets/aistudio/') && byId.endsWith('.png'), `Missing logo for ${club.id}`);
    assert.equal(byShort, byId);
    assert.equal(byName, byId);

    const diskPath = path.join(process.cwd(), 'public', byId.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Asset file missing on disk: ${diskPath}`);
    seenUrls.add(byId);
  }

  assert.equal(seenUrls.size, 19);
  assert.equal(getClubLogoUrl('TBN'), null);
});

test('getReadableClubColor guarantees WCAG-legible club hues on dark backgrounds', () => {
  const hexLuma = (hex: string) => {
    const n = parseInt(hex.replace('#', ''), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000;
  };

  for (const club of LEGENDARY_CLUBS) {
    const readable = getReadableClubColor(club.primaryColor, club.secondaryColor);
    assert.match(readable, /^#[0-9A-F]{6}$/);
    assert.ok(hexLuma(readable) >= 115, `${club.name} color ${readable} is too dark`);
  }
});

test('TACTICAL_FORMATIONS covers 3v3, 2v2, and 1v1 modes with valid preview dots', () => {
  assert.ok(getFormationsForMode('3v3').length >= 9);
  assert.ok(getFormationsForMode('2v2').length >= 6);
  assert.ok(getFormationsForMode('1v1').length >= 3);

  assert.equal(getFormationById('1-2-attack', '3v3').name, '1-2 Attack');
  assert.equal(getFormationById('unknown', '3v3').id, getDefaultFormationForMode('3v3').id);

  for (const f of TACTICAL_FORMATIONS) {
    assert.equal(f.previewDots.length, getModeTeamSize(f.mode));
  }

  const mvpRating = calculatePlayerMatchRating({ goals: 3, assists: 1, teamResult: 'win' });
  assert.equal(mvpRating, 10.0);
});
