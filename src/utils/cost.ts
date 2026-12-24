import type {
  BusEstimate,
  TaxiCostEstimate,
  TransportMode,
} from '../types';

export const GIRO_DAY_PASS_EUR = 6.55;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatEur(amount: number): string {
  if (!Number.isFinite(amount)) return '—';
  const rounded = round2(amount);
  if (Math.abs(rounded - Math.round(rounded)) < 0.005) {
    return `€${Math.round(rounded)}`;
  }
  return `€${rounded.toFixed(2)}`;
}

export function formatEurRange(
  minEur: number,
  maxEur: number,
  prefix = '~'
): string {
  if (!Number.isFinite(minEur) || !Number.isFinite(maxEur)) return '—';
  const lo = Math.min(minEur, maxEur);
  const hi = Math.max(minEur, maxEur);
  if (hi <= 0.01) return 'Free';
  if (Math.abs(hi - lo) < 0.05) {
    return `${prefix}${formatEur(lo)}`;
  }
  return `${prefix}${formatEur(lo)}–${formatEur(hi)}`;
}

export interface ScaledTaxiCost {
  minEur: number;
  maxEur: number;
  vehicleLabel: string;
}

/**
 * Scale a standard 1–4 passenger Madeira Bolt/taxi estimate for larger groups:
 * - 1–4 pax: 1 standard car
 * - 5–6 pax: Bolt XL (~+35%) / official 6-seat Madeira taxi (+20%)
 * - 7–8 pax: 2 standard cars
 */
export function scaleTaxiForTravelers(
  taxi: TaxiCostEstimate,
  travelers: number
): ScaledTaxiCost {
  const pax = Math.max(1, Math.min(8, Math.round(travelers)));
  if (pax <= 4) {
    return {
      minEur: taxi.boltEur,
      maxEur: taxi.taxiEur,
      vehicleLabel: '1–4 pax/car',
    };
  }
  if (pax <= 6) {
    const minEur = Math.round(taxi.boltEur * 1.35);
    const maxEur = Math.max(minEur + 1, Math.round(taxi.taxiEur * 1.2));
    return {
      minEur,
      maxEur,
      vehicleLabel: 'XL / 6-seat',
    };
  }
  return {
    minEur: taxi.boltEur * 2,
    maxEur: taxi.taxiEur * 2,
    vehicleLabel: '2 cars',
  };
}

export interface LegCostSummary {
  included: boolean;
  kind: 'walk' | 'bus' | 'bus-plus-taxi' | 'shuttle' | 'taxi';
  minEur: number;
  maxEur: number;
  headline: string;
  sublabel: string;
  note?: string;
}

/**
 * Summarize approximate cost for a single transit leg (outbound or return) in No-Car mode.
 */
export function computeNoCarLegCost(
  bus: BusEstimate | null | undefined,
  taxi: TaxiCostEstimate | null | undefined,
  travelers: number
): LegCostSummary | null {
  const pax = Math.max(1, Math.min(8, Math.round(travelers)));

  if (bus?.accessible && bus.cost) {
    const c = bus.cost;
    if (c.kind === 'walk') {
      return {
        included: false,
        kind: 'walk',
        minEur: 0,
        maxEur: 0,
        headline: 'Free',
        sublabel: 'Walk',
        note: c.note,
      };
    }

    if (c.kind === 'bus' || c.kind === 'shuttle') {
      const minEur = round2(c.busMinEur * pax);
      const maxEur = round2(c.busMaxEur * pax);
      return {
        included: true,
        kind: c.kind,
        minEur,
        maxEur,
        headline: formatEurRange(minEur, maxEur),
        sublabel:
          pax === 1
            ? c.kind === 'shuttle'
              ? 'Shuttle / pp'
              : 'Bus / pp'
            : c.kind === 'shuttle'
            ? `Shuttle (${pax} pax)`
            : `Bus (${pax} pax)`,
        note: c.note,
      };
    }

    // bus-plus-taxi
    const busMin = round2(c.busMinEur * pax);
    const busMax = round2(c.busMaxEur * pax);
    const scaledTaxi = c.taxiAddon
      ? scaleTaxiForTravelers(c.taxiAddon, pax)
      : { minEur: 0, maxEur: 0, vehicleLabel: '' };
    const minEur = round2(busMin + scaledTaxi.minEur);
    const maxEur = round2(busMax + scaledTaxi.maxEur);
    return {
      included: true,
      kind: 'bus-plus-taxi',
      minEur,
      maxEur,
      headline: formatEurRange(minEur, maxEur),
      sublabel:
        c.busMaxEur > 0
          ? pax === 1
            ? 'Bus + taxi'
            : `Bus + taxi (${pax})`
          : `Local taxi (${scaledTaxi.vehicleLabel})`,
      note: c.note,
    };
  }

  // No public bus -> taxi/Bolt required
  if (taxi) {
    const scaled = scaleTaxiForTravelers(taxi, pax);
    return {
      included: true,
      kind: 'taxi',
      minEur: scaled.minEur,
      maxEur: scaled.maxEur,
      headline: formatEurRange(scaled.minEur, scaled.maxEur),
      sublabel:
        pax === 1
          ? `Bolt / Taxi (${scaled.vehicleLabel})`
          : `${formatEurRange(
              Math.round(scaled.minEur / pax),
              Math.round(scaled.maxEur / pax)
            )}/pp`,
      note: `Bolt ~${formatEur(scaled.minEur)} · Metered taxi ~${formatEur(scaled.maxEur)}`,
    };
  }

  return null;
}

export interface DayTransportCostSummary {
  included: boolean;
  reason?: 'car-recovery' | 'no-car';
  title?: string;
  primaryLabel?: string;
  primaryMinEur?: number;
  primaryMaxEur?: number;
  primaryKind?: 'bus' | 'shuttle' | 'bus-plus-taxi' | 'mixed' | 'taxi' | 'walk';
  primaryDetail?: string;
  perPersonRange?: string | null;
  giroPassTip?: boolean;
  secondaryLabel?: string | null;
  secondaryRange?: string | null;
  secondaryPerPerson?: string | null;
}

export function computeDayTransportCost(params: {
  transportMode: TransportMode;
  isRoundTrip: boolean;
  outboundBus: BusEstimate | null | undefined;
  outboundTaxi: TaxiCostEstimate | null | undefined;
  returnToOriginBus: BusEstimate | null | undefined;
  returnToOriginTaxi: TaxiCostEstimate | null | undefined;
  returnToStartBus: BusEstimate | null | undefined;
  returnToStartTaxi: TaxiCostEstimate | null | undefined;
  travelers: number;
}): DayTransportCostSummary {
  const pax = Math.max(1, Math.min(8, Math.round(params.travelers)));

  // Case 1: Rental Car mode
  if (params.transportMode === 'car') {
    // Round-trip hike with your own rental car -> no taxi or bus included!
    if (params.isRoundTrip) {
      return { included: false };
    }

    // One-way hike with rental car -> recovery leg (Finish -> Parked Car) IS included
    const recoveryTaxi = params.returnToStartTaxi
      ? scaleTaxiForTravelers(params.returnToStartTaxi, pax)
      : null;
    const recoveryBus = params.returnToStartBus;

    if (!recoveryTaxi && !recoveryBus?.accessible) {
      return { included: false };
    }

    // If finish is within walking distance of the parked car, no paid transport needed
    if (recoveryBus?.mode === 'walk') {
      return { included: false };
    }

    let secondaryLabel: string | null = null;
    let secondaryRange: string | null = null;
    if (recoveryBus?.accessible && recoveryBus.cost && recoveryBus.cost.kind !== 'walk') {
      const busMin = round2(recoveryBus.cost.busMinEur * pax);
      const busMax = round2(recoveryBus.cost.busMaxEur * pax);
      secondaryLabel = `Bus to Car (${recoveryBus.lines[0] || 'SIGA'})`;
      secondaryRange =
        pax === 1
          ? `${formatEurRange(busMin, busMax)}/pp`
          : `${formatEurRange(busMin, busMax)} (${pax} pax)`;
    }

    if (recoveryTaxi) {
      return {
        included: true,
        reason: 'car-recovery',
        title: 'Est. Car Recovery Cost (Finish → Car)',
        primaryLabel: `Taxi / Bolt (${recoveryTaxi.vehicleLabel})`,
        primaryMinEur: recoveryTaxi.minEur,
        primaryMaxEur: recoveryTaxi.maxEur,
        primaryKind: 'taxi',
        primaryDetail: `Bolt ~${formatEur(recoveryTaxi.minEur)} · Metered taxi ~${formatEur(recoveryTaxi.maxEur)}`,
        perPersonRange:
          pax > 1
            ? `${formatEurRange(
                Math.round(recoveryTaxi.minEur / pax),
                Math.round(recoveryTaxi.maxEur / pax)
              )}/pp`
            : null,
        giroPassTip: false,
        secondaryLabel,
        secondaryRange,
        secondaryPerPerson: null,
      };
    }

    return { included: false };
  }

  // Case 2: No-Car mode (Outbound + Return)
  const outLeg = computeNoCarLegCost(params.outboundBus, params.outboundTaxi, pax);
  const retBus = params.isRoundTrip ? params.outboundBus : params.returnToOriginBus;
  const retTaxi = params.isRoundTrip ? params.outboundTaxi : params.returnToOriginTaxi;
  const retLeg = computeNoCarLegCost(retBus, retTaxi, pax);

  if (!outLeg && !retLeg) {
    return { included: false };
  }

  const outIncluded = outLeg?.included ?? false;
  const retIncluded = retLeg?.included ?? false;

  // Walkable both ways -> free, no paid bus/taxi included
  if (!outIncluded && !retIncluded) {
    return { included: false };
  }

  // Check if same-day round-trip shuttle discount applies (e.g. HF Pico do Areeiro €20 RT)
  const useRoundTripShuttle =
    params.isRoundTrip &&
    params.outboundBus?.accessible &&
    params.outboundBus.cost?.kind === 'shuttle' &&
    typeof params.outboundBus.cost.roundTripMinEur === 'number' &&
    typeof params.outboundBus.cost.roundTripMaxEur === 'number';

  let totalMinEur: number;
  let totalMaxEur: number;
  if (useRoundTripShuttle && params.outboundBus?.cost) {
    totalMinEur = round2((params.outboundBus.cost.roundTripMinEur ?? 0) * pax);
    totalMaxEur = round2((params.outboundBus.cost.roundTripMaxEur ?? 0) * pax);
  } else {
    totalMinEur = round2((outLeg?.minEur ?? 0) + (retLeg?.minEur ?? 0));
    totalMaxEur = round2((outLeg?.maxEur ?? 0) + (retLeg?.maxEur ?? 0));
  }

  // Classify combined day transport type
  const activeKinds = new Set(
    [outLeg, retLeg]
      .filter((l): l is LegCostSummary => Boolean(l && l.included))
      .map((l) => l.kind)
  );

  let primaryKind: DayTransportCostSummary['primaryKind'] = 'mixed';
  let primaryLabel = 'Est. Round-Trip Transit';
  if (activeKinds.size === 1) {
    const only = [...activeKinds][0];
    primaryKind = only;
    if (only === 'bus') primaryLabel = 'Public Bus (SIGA / HF)';
    else if (only === 'shuttle') primaryLabel = 'Hiker Shuttle / Transfer';
    else if (only === 'bus-plus-taxi') primaryLabel = 'Bus + Feeder Taxi';
    else if (only === 'taxi') primaryLabel = 'Taxi / Bolt (No Bus)';
  } else if (activeKinds.has('taxi') && (activeKinds.has('bus') || activeKinds.has('shuttle'))) {
    primaryKind = 'mixed';
    primaryLabel = 'Bus / Shuttle + Taxi';
  } else if (activeKinds.has('bus-plus-taxi')) {
    primaryKind = 'bus-plus-taxi';
    primaryLabel = 'Bus + Feeder Taxi';
  } else if (activeKinds.has('shuttle')) {
    primaryKind = 'shuttle';
    primaryLabel = 'Shuttle + Bus';
  }

  // Check if GIRO 24h island-wide pass (€6.55/pp) beats paying cash on pure SIGA bus days
  const pureBusPerPersonMax =
    (outLeg?.kind === 'bus' ? outLeg.maxEur / pax : 0) +
    (retLeg?.kind === 'bus' ? retLeg.maxEur / pax : 0);
  const giroPassTip = pureBusPerPersonMax > GIRO_DAY_PASS_EUR + 0.05;

  // All-Taxi / Bolt comparison (whenever primary plan is not already all-taxi)
  let secondaryLabel: string | null = null;
  let secondaryRange: string | null = null;
  let secondaryPerPerson: string | null = null;

  if (primaryKind !== 'taxi' && (params.outboundTaxi || retTaxi)) {
    const outTaxiCost =
      outLeg?.kind === 'walk'
        ? { minEur: 0, maxEur: 0, vehicleLabel: '1–4 pax/car' }
        : params.outboundTaxi
        ? scaleTaxiForTravelers(params.outboundTaxi, pax)
        : null;
    const retTaxiCost =
      retLeg?.kind === 'walk'
        ? { minEur: 0, maxEur: 0, vehicleLabel: '1–4 pax/car' }
        : retTaxi
        ? scaleTaxiForTravelers(retTaxi, pax)
        : null;

    if (outTaxiCost && retTaxiCost && outTaxiCost.maxEur + retTaxiCost.maxEur > 0) {
      const taxiTotalMin = outTaxiCost.minEur + retTaxiCost.minEur;
      const taxiTotalMax = outTaxiCost.maxEur + retTaxiCost.maxEur;
      const vehLabel =
        outTaxiCost.maxEur > 0 ? outTaxiCost.vehicleLabel : retTaxiCost.vehicleLabel;
      secondaryLabel = `All-Taxi / Bolt alt (${vehLabel})`;
      secondaryRange = formatEurRange(taxiTotalMin, taxiTotalMax);
      if (pax > 1) {
        secondaryPerPerson = `${formatEurRange(
          Math.round(taxiTotalMin / pax),
          Math.round(taxiTotalMax / pax)
        )}/pp`;
      }
    }
  }

  const outDesc = outLeg ? `${outLeg.headline} out` : '';
  const retDesc = retLeg ? `${retLeg.headline} back` : '';
  const primaryDetail = useRoundTripShuttle
    ? 'Same-day round-trip shuttle rate'
    : [outDesc, retDesc].filter(Boolean).join(' + ');

  return {
    included: true,
    reason: 'no-car',
    title: 'Est. Day Transport Cost (Round-Trip)',
    primaryLabel,
    primaryMinEur: totalMinEur,
    primaryMaxEur: totalMaxEur,
    primaryKind,
    primaryDetail,
    perPersonRange:
      pax > 1
        ? primaryKind === 'bus'
          ? `${formatEurRange(
              round2(totalMinEur / pax),
              round2(totalMaxEur / pax)
            )}/pp`
          : `${formatEurRange(
              Math.round(totalMinEur / pax),
              Math.round(totalMaxEur / pax)
            )}/pp`
        : null,
    giroPassTip,
    secondaryLabel,
    secondaryRange,
    secondaryPerPerson,
  };
}

/**
 * Compact one-way transit cost label for Sidebar cards & Rankings table (1 person / 1 car).
 */
export function formatCompactOneWayCost(
  bus: BusEstimate | null | undefined,
  taxi: TaxiCostEstimate | null | undefined
): { label: string; isTaxiOnly: boolean; tooltip: string } | null {
  if (bus?.accessible && bus.cost) {
    const c = bus.cost;
    if (c.kind === 'walk') {
      return {
        label: 'Free',
        isTaxiOnly: false,
        tooltip: 'Walkable from your starting spot (€0)',
      };
    }
    if (c.kind === 'bus-plus-taxi' && c.taxiAddon) {
      const lo = Math.round(c.busMinEur + c.taxiAddon.boltEur);
      const hi = Math.round(c.busMaxEur + c.taxiAddon.taxiEur);
      return {
        label: `~€${lo}–${hi}`,
        isTaxiOnly: false,
        tooltip: `${c.note} (approx. one-way incl. feeder taxi)`,
      };
    }
    return {
      label: formatEurRange(c.busMinEur, c.busMaxEur),
      isTaxiOnly: false,
      tooltip: `${c.note} (approx. one-way per person)`,
    };
  }

  if (taxi) {
    return {
      label: `~€${taxi.boltEur}–${taxi.taxiEur}`,
      isTaxiOnly: true,
      tooltip: `No public bus · Approx. one-way Bolt (~€${taxi.boltEur}) to metered taxi (~€${taxi.taxiEur}) per car (1–4 pax)`,
    };
  }

  return null;
}
