/**
 * Official club crest PNG assets uploaded by the user.
 * Keyed by canonical club ID (matching LEGENDARY_CLUBS ids) with shortName & name aliases.
 */
export const CLUB_LOGO_BY_ID: Record<string, string> = {
  // Brasil (9)
  flamengo: '/assets/aistudio/Flamengo_4c16943d.png',
  palmeiras: '/assets/aistudio/Palmeiras_c0a536b9.png',
  corinthians: '/assets/aistudio/Corinthians_5817b919.png',
  vasco: '/assets/aistudio/Vasco_da_Gama_776a1cdd.png',
  santos: '/assets/aistudio/Santos_e7a10b98.png',
  fluminense: '/assets/aistudio/Fluminense_75ffa271.png',
  cruzeiro: '/assets/aistudio/Cruzeiro_7db93be1.png',
  'sao-paulo': '/assets/aistudio/S_o_Paulo_d5ea258e.png',
  'atletico-mg': '/assets/aistudio/Atl_tico_Mineiro_f4052eee.png',
  // Europa (10)
  'real-madrid': '/assets/aistudio/Real_Madrid_2a4cf6a4.png',
  barcelona: '/assets/aistudio/Barcelona_dc3c7784.png',
  'atletico-madrid': '/assets/aistudio/Atl_tico_de_Madrid_ff0f3ffd.png',
  arsenal: '/assets/aistudio/Arsenal_982ae915.png',
  psg: '/assets/aistudio/PSG_d065217a.png',
  milan: '/assets/aistudio/Milan_3e88fad2.png',
  liverpool: '/assets/aistudio/Liverpool_4941bcd5.png',
  chelsea: '/assets/aistudio/Chelsea_1aee9061.png',
  'man-city': '/assets/aistudio/Manchester_City_6854e736.png',
  bayern: '/assets/aistudio/Bayern_de_Munique_3c934868.png',
};

const CLUB_ALIAS_TO_ID: Record<string, string> = {
  // Flamengo
  fla: 'flamengo',
  flamengo: 'flamengo',
  crflamengo: 'flamengo',
  // Palmeiras
  pal: 'palmeiras',
  palmeiras: 'palmeiras',
  sepalmeiras: 'palmeiras',
  // Corinthians
  cor: 'corinthians',
  corinthians: 'corinthians',
  sccorinthians: 'corinthians',
  // Vasco da Gama
  vas: 'vasco',
  vasco: 'vasco',
  vascodagama: 'vasco',
  crvascodagama: 'vasco',
  // Santos
  san: 'santos',
  santos: 'santos',
  santosfc: 'santos',
  // Fluminense
  flu: 'fluminense',
  fluminense: 'fluminense',
  fluminensefc: 'fluminense',
  // Cruzeiro
  cru: 'cruzeiro',
  cruzeiro: 'cruzeiro',
  cruzeiroec: 'cruzeiro',
  cruzeiroesporteclube: 'cruzeiro',
  // São Paulo
  sao: 'sao-paulo',
  saopaulo: 'sao-paulo',
  saopaulofc: 'sao-paulo',
  spfc: 'sao-paulo',
  // Atlético Mineiro
  cam: 'atletico-mg',
  atleticomg: 'atletico-mg',
  atleticomineiro: 'atletico-mg',
  galo: 'atletico-mg',
  // Real Madrid
  rma: 'real-madrid',
  realmadrid: 'real-madrid',
  realmadridcf: 'real-madrid',
  // Barcelona
  bar: 'barcelona',
  fcb: 'barcelona',
  barcelona: 'barcelona',
  fcbarcelona: 'barcelona',
  // Atlético de Madrid
  atm: 'atletico-madrid',
  atleticomadrid: 'atletico-madrid',
  atleticodemadrid: 'atletico-madrid',
  // Arsenal
  ars: 'arsenal',
  arsenal: 'arsenal',
  arsenalfc: 'arsenal',
  // PSG
  psg: 'psg',
  parissaintgermain: 'psg',
  parissg: 'psg',
  // Milan
  mil: 'milan',
  milan: 'milan',
  acmilan: 'milan',
  // Liverpool
  liv: 'liverpool',
  liverpool: 'liverpool',
  liverpoolfc: 'liverpool',
  // Chelsea
  che: 'chelsea',
  chelsea: 'chelsea',
  chelseafc: 'chelsea',
  // Manchester City
  mci: 'man-city',
  mancity: 'man-city',
  manchestercity: 'man-city',
  manchestercityfc: 'man-city',
  // Bayern de Munique
  bay: 'bayern',
  bayern: 'bayern',
  bayerndemunique: 'bayern',
  bayernmunich: 'bayern',
  fcbayern: 'bayern',
};

function normalizeClubKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^leg-?club-?/, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Resolves a real uploaded club crest image URL from a club id, shortName (e.g. "FLA", "RMA"),
 * tournament team id (e.g. "leg-club-real-madrid"), or display name (e.g. "São Paulo", "Bayern de Munique").
 * Returns null if no logo is registered.
 */
export function getClubLogoUrl(identifier?: string | null): string | null {
  if (!identifier) return null;
  if (identifier.startsWith('/assets/') || identifier.startsWith('http')) {
    return identifier;
  }
  const key = normalizeClubKey(identifier);
  if (!key) return null;
  const canonicalId = CLUB_ALIAS_TO_ID[key] ?? key;
  return CLUB_LOGO_BY_ID[canonicalId] ?? null;
}
