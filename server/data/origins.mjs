export const PRESET_ORIGINS = [
  {
    id: 'pestana-miramar',
    name: 'Pestana Miramar (Funchal)',
    shortName: 'Pestana Miramar',
    lat: 32.6417,
    lon: -16.9249,
    corridor: 'funchal',
    busHubOffsetMin: 10,
    description: 'Estrada Monumental, São Martinho — default home base in Funchal',
  },
  {
    id: 'funchal-center',
    name: 'Funchal Center (Av. do Mar)',
    shortName: 'Funchal Center',
    lat: 32.6468,
    lon: -16.9083,
    corridor: 'funchal',
    busHubOffsetMin: 0,
    description: 'Central bus hub near Teleférico & Praça da Autonomia',
  },
  {
    id: 'funchal-lido',
    name: 'Funchal Lido / São Martinho',
    shortName: 'Funchal Lido',
    lat: 32.6368,
    lon: -16.9312,
    corridor: 'funchal',
    busHubOffsetMin: 15,
    description: 'Main hotel zone west of downtown Funchal',
  },
  {
    id: 'canico',
    name: 'Caniço / Garajau',
    shortName: 'Caniço',
    lat: 32.6465,
    lon: -16.8421,
    corridor: 'east',
    busHubOffsetMin: 22,
    description: 'Sunny southeast coast between Funchal and the airport',
  },
  {
    id: 'machico',
    name: 'Machico / Airport Area',
    shortName: 'Machico',
    lat: 32.7186,
    lon: -16.7662,
    corridor: 'east',
    busHubOffsetMin: 35,
    description: 'Eastern bay, close to Ponta de São Lourenço & Airport',
  },
  {
    id: 'santana',
    name: 'Santana',
    shortName: 'Santana',
    lat: 32.8052,
    lon: -16.8825,
    corridor: 'northeast',
    busHubOffsetMin: 65,
    description: 'North coast hub for Pico Ruivo, Queimadas & Caldeirão Verde',
  },
  {
    id: 'camara-de-lobos',
    name: 'Câmara de Lobos',
    shortName: 'Câmara de Lobos',
    lat: 32.6494,
    lon: -16.9765,
    corridor: 'southwest',
    busHubOffsetMin: 20,
    description: 'Historic fishing town just west of Funchal',
  },
  {
    id: 'ponta-do-sol',
    name: 'Ponta do Sol',
    shortName: 'Ponta do Sol',
    lat: 32.6805,
    lon: -17.1044,
    corridor: 'southwest',
    busHubOffsetMin: 45,
    description: 'Sunniest village on the south coast, near Levada Nova & Rabaçal',
  },
  {
    id: 'calheta',
    name: 'Calheta',
    shortName: 'Calheta',
    lat: 32.7189,
    lon: -17.1726,
    corridor: 'southwest',
    busHubOffsetMin: 60,
    description: 'Southwest marina & beach, great base for Rabaçal & West Coast',
  },
  {
    id: 'sao-vicente',
    name: 'São Vicente',
    shortName: 'São Vicente',
    lat: 32.8035,
    lon: -17.0434,
    corridor: 'northwest',
    busHubOffsetMin: 60,
    description: 'Dramatic north valley, gateway to Fanal, Encumeada & Seixal',
  },
  {
    id: 'porto-moniz',
    name: 'Porto Moniz',
    shortName: 'Porto Moniz',
    lat: 32.8669,
    lon: -17.1684,
    corridor: 'northwest',
    busHubOffsetMin: 105,
    description: 'Northwest volcanic pools, close to Ribeira da Janela & Fanal',
  },
];

export function getDefaultOriginFromEnv() {
  const envLat = process.env.DEFAULT_ORIGIN_LAT ? Number(process.env.DEFAULT_ORIGIN_LAT) : null;
  const envLon = process.env.DEFAULT_ORIGIN_LON ? Number(process.env.DEFAULT_ORIGIN_LON) : null;
  const envName = process.env.DEFAULT_ORIGIN_NAME?.trim();

  if (
    envLat !== null &&
    envLon !== null &&
    Number.isFinite(envLat) &&
    Number.isFinite(envLon)
  ) {
    return {
      id: 'server-default',
      name: envName || 'Predefined Home Base',
      shortName: envName || 'Home Base',
      lat: envLat,
      lon: envLon,
      corridor: inferCorridor(envLat, envLon),
      busHubOffsetMin: estimateHubOffsetMinutes(envLat, envLon),
      description: 'Configured on server',
    };
  }

  return PRESET_ORIGINS[0];
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function inferCorridor(lat, lon) {
  const distToFunchal = haversineKm(lat, lon, 32.6468, -16.9083);
  if (distToFunchal <= 5.5) return 'funchal';
  if (lon > -16.86 && lat < 32.77) return 'east';
  if (lon >= -16.98 && lat >= 32.76) return 'northeast';
  if (lon < -16.98 && lat >= 32.76) return 'northwest';
  if (lon < -16.96 && lat < 32.76) return 'southwest';
  return 'central';
}

export function estimateHubOffsetMinutes(lat, lon) {
  const dist = haversineKm(lat, lon, 32.6468, -16.9083);
  if (dist <= 2.5) return 0;
  return Math.round(Math.min(115, 8 + dist * 2.6));
}
