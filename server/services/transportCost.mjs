/**
 * Approximate 2026 Madeira transport cost estimators (EUR) for:
 * - Bolt Standard & official IMT-RAM metered taxis (1–4 passengers per car)
 * - SIGA / Horários do Funchal public buses (GIRO card vs. cash on board)
 * - Dedicated hiker shuttles (e.g. Funchal ↔ Pico do Areeiro / Achada do Teixeira)
 * - Bus + short feeder-taxi combinations (e.g. Santana → Queimadas / Achada do Teixeira)
 */

// 2026 SIGA unified bus fares (effective April 1, 2026)
export const SIGA_FARES = {
  municipalGiro: 1.45,
  municipalCash: 2.05,
  intermunicipalGiro: 2.0,
  intermunicipalCash: 2.65,
  giroDayPassIntermunicipal: 6.55,
  giroDayPassMunicipal: 4.95,
};

// 2026 Pico do Areeiro direct bus (HF: €12 OW / €20 RT) & shared hiker transfers (~€15-20 OW / €25-39 RT)
const SHUTTLE_AREEIRO_OW_MIN = 12;
const SHUTTLE_AREEIRO_OW_MAX = 20;
const SHUTTLE_AREEIRO_RT_MIN = 20;
const SHUTTLE_AREEIRO_RT_MAX = 35;

const SHUTTLE_TRANSFER_OW_MIN = 15;
const SHUTTLE_TRANSFER_OW_MAX = 22;

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Estimate Bolt Standard vs. official metered Madeira taxi cost (per car, 1–4 pax)
 * for a given road distance (km) and optional driving duration (min).
 *
 * Calibrated to 2026 Madeira tariffs:
 * - Bolt Standard: ~€3.50 base + €0.95/km (min €6)
 * - Metered Taxi (IMT-RAM 2026 daytime): €4.00 incl. 1st km + €1.54/km,
 *   plus ~8% mountain-road / slow-traffic allowance (night/weekend ~20% higher).
 */
export function estimateTaxiCost(distanceKm, durationMin = null) {
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm) || distanceKm <= 0) {
    return null;
  }

  const km = Math.round(distanceKm * 10) / 10;
  const boltEur = Math.max(6, Math.round(3.5 + km * 0.95));

  const baseDayMeter = 4.0 + Math.max(0, km - 1) * 1.54;
  // Add a modest wait/slow-traffic buffer when mountain roads average <35 km/h
  let slowBuffer = 1.08;
  if (typeof durationMin === 'number' && Number.isFinite(durationMin) && km > 2) {
    const avgKmh = km / (durationMin / 60);
    if (avgKmh < 32) slowBuffer = 1.12;
  }

  const taxiEur = Math.max(boltEur + 1, Math.round(baseDayMeter * slowBuffer));

  return {
    boltEur,
    taxiEur,
    distanceKm: km,
    maxPassengers: 4,
  };
}

/**
 * Detect whether a transit leg requires a short last-mile feeder taxi
 * (e.g. "SIGA 56 / 103 to Santana + Taxi (12 min)" or "SIGA 80 to Ponta do Sol + 8 min taxi").
 * Returns { minutes, km, label } or null.
 */
function detectFeederTaxi(lines = []) {
  const joined = (lines || []).join(' | ');
  if (!joined) return null;

  // Skip entries where walking is explicitly offered as an easy alternative ("walk/taxi")
  // or where taxi is listed only as a full-route alternative back to Funchal.
  for (const rawLine of lines) {
    const line = String(rawLine || '');
    if (!/taxi/i.test(line)) continue;
    if (/walk\s*\/\s*taxi/i.test(line)) continue;
    if (/(?:bolt\s*\/\s*taxi|taxi\s*\/\s*bolt)\s+(?:to\s+funchal|\(~?\d+\s*min\))/i.test(line)) {
      continue;
    }

    // e.g. "+ Taxi (15 min)", "+ 12 min taxi", "Taxi to Santana (15 min)", "10 min taxi"
    const minMatch =
      line.match(/(?:taxi[^0-9]*?(\d+)\s*min)|(?:(\d+)\s*min\s*taxi)/i);
    if (minMatch) {
      const minutes = Number(minMatch[1] || minMatch[2]);
      if (Number.isFinite(minutes) && minutes > 0 && minutes <= 30) {
        const km = Math.max(3, Math.round(minutes * 0.6 * 10) / 10);
        return { minutes, km, label: `~${minutes} min feeder taxi` };
      }
    }

    if (/\+\s*short\s+taxi/i.test(line)) {
      return { minutes: 8, km: 4.8, label: '~8 min feeder taxi' };
    }

    if (/\+\s*taxi\s+to\s+queimadas/i.test(line)) {
      return { minutes: 12, km: 7.2, label: '~12 min taxi (Santana → Queimadas)' };
    }

    if (/taxi\s*(?:\/\s*car)?\s+to\s+boca\s+da\s+corrida/i.test(line)) {
      return { minutes: 10, km: 6.0, label: '~10 min feeder taxi (Jardim da Serra → Boca da Corrida)' };
    }
  }

  return null;
}

/**
 * Determine whether a bus leg stays strictly within Funchal municipal fares (HF urban).
 */
function isFunchalMunicipalLeg(originCorridor, destCorridor, lines = []) {
  if (originCorridor !== 'funchal' || destCorridor !== 'funchal') return false;
  const joined = (lines || []).join(' | ');
  if (/siga\s*(?:103|3|4|81|53|56|80|113|139)/i.test(joined)) return false;
  if (/câmara de lobos/i.test(joined)) return false;
  return /\bHF\s*\d/i.test(joined);
}

/**
 * Estimate bus / shuttle / combined transit cost for a single leg
 * produced by computePointBusEstimate.
 */
export function estimateBusLegCost(busEstimate, originCorridor, point, carEstimate) {
  if (!busEstimate || !busEstimate.accessible || busEstimate.mode === 'none') {
    return null;
  }

  if (busEstimate.mode === 'walk') {
    return {
      kind: 'walk',
      busMinEur: 0,
      busMaxEur: 0,
      taxiAddon: null,
      note: 'Free (walking distance)',
    };
  }

  const lines = busEstimate.lines || point.busLines || [];
  const joinedLines = lines.join(' | ');
  const feederTaxi = detectFeederTaxi(lines);

  // Shuttle-based trailheads (Pico do Areeiro, Achada do Teixeira)
  if (busEstimate.mode === 'shuttle') {
    const isPicoAreeiroShuttle = /pico\s+express|areeiro/i.test(joinedLines);
    const isHikerTransferPickup = /hiker\s+transfer\s+pickup/i.test(joinedLines);

    // Local same-corridor access (e.g. Santana → Achada do Teixeira) is a short local taxi/transfer
    if (originCorridor === point.busCorridor && !isPicoAreeiroShuttle) {
      const localTaxi = estimateTaxiCost(
        carEstimate?.distanceKm ?? feederTaxi?.km ?? 9,
        carEstimate?.durationMin ?? feederTaxi?.minutes ?? 15
      );
      return {
        kind: 'bus-plus-taxi',
        busMinEur: 0,
        busMaxEur: 0,
        taxiAddon: localTaxi,
        note: 'Short local taxi/Bolt up to trailhead',
      };
    }

    if (isPicoAreeiroShuttle) {
      const needsFunchalConnector = originCorridor !== 'funchal';
      const connMin = needsFunchalConnector ? SIGA_FARES.intermunicipalGiro : 0;
      const connMax = needsFunchalConnector ? SIGA_FARES.intermunicipalCash : 0;
      return {
        kind: 'shuttle',
        busMinEur: round2(SHUTTLE_AREEIRO_OW_MIN + connMin),
        busMaxEur: round2(SHUTTLE_AREEIRO_OW_MAX + connMax),
        roundTripMinEur: round2(SHUTTLE_AREEIRO_RT_MIN + connMin * 2),
        roundTripMaxEur: round2(SHUTTLE_AREEIRO_RT_MAX + connMax * 2),
        taxiAddon: null,
        note: needsFunchalConnector
          ? 'SIGA bus to Funchal + HF Pico do Areeiro bus (€12 OW / €20 RT) or hiker shuttle'
          : 'HF Pico do Areeiro direct bus (€12 OW / €20 RT) or shared hiker shuttle',
      };
    }

    if (isHikerTransferPickup) {
      const needsFunchalConnector = originCorridor !== 'funchal';
      const connMin = needsFunchalConnector ? SIGA_FARES.intermunicipalGiro : 0;
      const connMax = needsFunchalConnector ? SIGA_FARES.intermunicipalCash : 0;
      return {
        kind: 'shuttle',
        busMinEur: round2(SHUTTLE_TRANSFER_OW_MIN + connMin),
        busMaxEur: round2(SHUTTLE_TRANSFER_OW_MAX + connMax),
        taxiAddon: null,
        note: 'Shared hiker transfer pickup (or 15-min taxi to Santana + €2.65 SIGA bus)',
      };
    }

    // Other shuttle entries (e.g. PR 1.2: SIGA 56/103 to Santana + 15-min taxi)
    if (feederTaxi) {
      const taxiAddon = estimateTaxiCost(feederTaxi.km, feederTaxi.minutes);
      const busMinEur = SIGA_FARES.intermunicipalGiro;
      const busMaxEur =
        (busEstimate.transfers ?? 0) >= 1
          ? round2(
              originCorridor === 'funchal'
                ? SIGA_FARES.municipalCash + SIGA_FARES.intermunicipalCash
                : SIGA_FARES.intermunicipalCash * 2
            )
          : SIGA_FARES.intermunicipalCash;
      return {
        kind: 'bus-plus-taxi',
        busMinEur,
        busMaxEur,
        taxiAddon,
        note: `SIGA bus (€${busMinEur.toFixed(2)} GIRO / €${busMaxEur.toFixed(2)} cash) + ${feederTaxi.label}`,
      };
    }
  }

  // Standard SIGA / HF public bus (with optional feeder taxi)
  const municipal = isFunchalMunicipalLeg(originCorridor, point.busCorridor, lines);
  const transfers = busEstimate.transfers ?? 0;

  let busMinEur;
  let busMaxEur;
  if (municipal) {
    busMinEur = SIGA_FARES.municipalGiro;
    busMaxEur =
      transfers >= 1
        ? round2(SIGA_FARES.municipalCash * 2)
        : SIGA_FARES.municipalCash;
  } else {
    // With GIRO card, transfers within 90 min across SIGA operators are included
    busMinEur = SIGA_FARES.intermunicipalGiro;
    if (transfers === 0) {
      busMaxEur = SIGA_FARES.intermunicipalCash;
    } else if (originCorridor === 'funchal') {
      // Urban Funchal bus to Av. do Mar (€2.05) + SIGA intermunicipal (€2.65) if paying cash
      busMaxEur = round2(SIGA_FARES.municipalCash + SIGA_FARES.intermunicipalCash);
    } else {
      // Two intermunicipal SIGA legs via Funchal hub if paying cash
      busMaxEur = round2(SIGA_FARES.intermunicipalCash * 2);
    }
  }

  if (feederTaxi) {
    const taxiAddon = estimateTaxiCost(feederTaxi.km, feederTaxi.minutes);
    return {
      kind: 'bus-plus-taxi',
      busMinEur,
      busMaxEur,
      taxiAddon,
      note: `SIGA bus (€${busMinEur.toFixed(2)} GIRO / €${busMaxEur.toFixed(2)} cash) + ${feederTaxi.label}`,
    };
  }

  return {
    kind: 'bus',
    busMinEur,
    busMaxEur,
    taxiAddon: null,
    note: municipal
      ? `Funchal HF municipal (€${busMinEur.toFixed(2)} GIRO / €${busMaxEur.toFixed(2)} cash)`
      : transfers >= 1
      ? `SIGA intermunicipal (€${busMinEur.toFixed(2)} w/ GIRO transfer / €${busMaxEur.toFixed(2)} cash)`
      : `SIGA intermunicipal (€${busMinEur.toFixed(2)} GIRO / €${busMaxEur.toFixed(2)} cash)`,
  };
}

/**
 * Estimate public bus cost for Finish → Start car-recovery leg on one-way hikes.
 */
export function estimateFinishToStartBusCost(busEstimate, startPoint, finishPoint) {
  if (!busEstimate || !busEstimate.accessible || busEstimate.mode === 'none') {
    return null;
  }

  if (busEstimate.mode === 'walk') {
    return {
      kind: 'walk',
      busMinEur: 0,
      busMaxEur: 0,
      taxiAddon: null,
      note: 'Free (short walk back to car)',
    };
  }

  const lines = busEstimate.lines || [];
  const municipal = isFunchalMunicipalLeg(
    finishPoint.busCorridor,
    startPoint.busCorridor,
    lines
  );
  const transfers = busEstimate.transfers ?? 0;

  if (municipal) {
    return {
      kind: 'bus',
      busMinEur: SIGA_FARES.municipalGiro,
      busMaxEur:
        transfers >= 1
          ? round2(SIGA_FARES.municipalCash * 2)
          : SIGA_FARES.municipalCash,
      taxiAddon: null,
      note: 'Funchal HF municipal bus',
    };
  }

  const busMinEur = SIGA_FARES.intermunicipalGiro;
  const busMaxEur =
    transfers >= 1
      ? round2(SIGA_FARES.intermunicipalCash * 2)
      : SIGA_FARES.intermunicipalCash;

  return {
    kind: 'bus',
    busMinEur,
    busMaxEur,
    taxiAddon: null,
    note:
      transfers >= 1
        ? `SIGA via Funchal (€${busMinEur.toFixed(2)} GIRO / €${busMaxEur.toFixed(2)} cash)`
        : `SIGA regional bus (€${busMinEur.toFixed(2)} GIRO / €${busMaxEur.toFixed(2)} cash)`,
  };
}
