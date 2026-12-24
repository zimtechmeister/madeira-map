/**
 * One-way trail logistics, road-access metadata, and multi-trail continuations
 * for Madeira hikes (especially the Pico Ruivo hub and island traverses).
 */

/**
 * Per-hike finish endpoint road/bus access and special start-road flags.
 * Only needed for one-way hikes (or hikes whose start/end lacks road access).
 */
export const HIKE_LOGISTICS_OVERRIDES = {
  pr1: {
    startRoadAccess: true,
    endRoadAccess: false,
    defaultContinuationId: 'pr1-via-pr1.2',
    endAccess: {
      name: 'Pico Ruivo Summit (1862 m)',
      roadAccess: false,
      busAccess: 'none',
      busCorridor: 'central',
      busLines: ['No road at Pico Ruivo — exit via PR 1.2, PR 1.1, PR 1.3, or turn back'],
      busStopName: 'No road access at summit',
      busWalkMinutes: 0,
      baseBusMinutesFromFunchal: null,
      returnNotes:
        'Pico Ruivo has no road or parking. To exit by road, continue 2.8 km down PR 1.2 to Achada do Teixeira (classic traverse), descend PR 1.1 to Ilha, traverse PR 1.3 to Encumeada, or hike back to Pico do Areeiro.',
    },
    continuations: [
      {
        id: 'pr1-via-pr1.2',
        kind: 'trail',
        targetHikeId: 'pr1.2',
        direction: 'reverse',
        label: 'Continue via PR 1.2 → Achada do Teixeira',
        shortLabel: 'PR 1.2 → Achada do Teixeira',
        badge: 'Classic Exit',
        recommended: true,
        extraDistanceKm: 2.8,
        extraDurationMinutes: 50,
        extraElevationGainM: 50,
        extraElevationLossM: 320,
        finalEndName: 'Achada do Teixeira (1592 m)',
        finalEndCoord: [32.7652, -16.9209],
        finalEndRoadAccess: true,
        summary:
          'The classic PR 1 + PR 1.2 traverse: an easy 2.8 km stone-paved descent from Pico Ruivo to the Achada do Teixeira roadhead & café.',
        carAdvice:
          'Heads up if you parked at Pico do Areeiro: getting from Achada do Teixeira back to your car is a ~50 min mountain drive/taxi around the east side (no bus connects them). Most hikers book a Funchal hiker shuttle (drop-off Areeiro, pickup Teixeira) instead of driving.',
        noCarAdvice:
          'Best no-car setup: book a shared hiker transfer (Funchal → Areeiro drop-off, Achada do Teixeira → Funchal pickup), or take a 15-min taxi/Bolt down to Santana and catch SIGA 56 or 103 back to Funchal.',
        exitBusAccess: 'shuttle',
        exitBusCorridor: 'northeast',
        exitBusLines: [
          'Hiker Transfer Pickup (Achada do Teixeira → Funchal)',
          'Taxi to Santana (15 min) + SIGA 56 / 103',
        ],
        exitBusStopName: 'Achada do Teixeira Car Park / Santana',
        exitBusWalkMinutes: 1,
        exitBaseBusMinutesFromFunchal: 85,
      },
      {
        id: 'pr1-via-pr1.1',
        kind: 'trail',
        targetHikeId: 'pr1.1',
        direction: 'forward',
        label: 'Continue via PR 1.1 → Ilha Village',
        shortLabel: 'PR 1.1 → Ilha Village',
        badge: 'Big Descent',
        extraDistanceKm: 8.2,
        extraDurationMinutes: 200,
        extraElevationGainM: 180,
        extraElevationLossM: 1470,
        finalEndName: 'Ilha Village (470 m)',
        finalEndCoord: [32.8112, -16.9124],
        finalEndRoadAccess: true,
        summary:
          'Epic full-day descent plunging 1,400 vertical meters from Madeira’s highest summit through ancient heather and Laurissilva down to the quiet north-coast village of Ilha.',
        carAdvice:
          'Very hard to recover a car parked at Pico do Areeiro (~55–65 min taxi via Santana). Better done without a car or with a pre-arranged pickup in Ilha.',
        noCarAdvice:
          'From Ilha church, pre-book a taxi/Bolt (~15 min) to Santana for SIGA 103 / 56 back to Funchal, or take a direct taxi/transfer home. Local buses out of Ilha are very infrequent.',
        exitBusAccess: 'transfer',
        exitBusCorridor: 'northeast',
        exitBusLines: ['Taxi/Local bus to Santana (15 min)', 'SIGA 103 / 56 (Santana ↔ Funchal)'],
        exitBusStopName: 'Ilha Church → Santana Hub',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 95,
      },
      {
        id: 'pr1-via-pr1.3',
        kind: 'trail',
        targetHikeId: 'pr1.3',
        direction: 'forward',
        label: 'Continue via PR 1.3 → Boca da Encumeada',
        shortLabel: 'PR 1.3 → Encumeada Pass',
        badge: 'Epic Crossing',
        extraDistanceKm: 11.2,
        extraDurationMinutes: 330,
        extraElevationGainM: 610,
        extraElevationLossM: 1465,
        finalEndName: 'Boca da Encumeada (1007 m)',
        finalEndCoord: [32.7545, -17.0185],
        finalEndRoadAccess: true,
        summary:
          'Legendary central-spine crossing past Torrinhas to Encumeada Pass (~17.3 km total). Only attempt when IFCN confirms PR 1.3 is open and start very early.',
        carAdvice:
          'Long cross-island car recovery (~55 min taxi from Encumeada back to Pico do Areeiro). Best done via shuttle/taxi rather than parking a rental car at Areeiro.',
        noCarAdvice:
          'SIGA 139 passes Boca da Encumeada a few times daily toward Funchal and São Vicente — verify the last departure time or arrange a taxi/Bolt pickup at the Encumeada café.',
        exitBusAccess: 'transfer',
        exitBusCorridor: 'northwest',
        exitBusLines: ['SIGA 139 (Encumeada ↔ Funchal / São Vicente)'],
        exitBusStopName: 'Boca da Encumeada Viewpoint',
        exitBusWalkMinutes: 2,
        exitBaseBusMinutesFromFunchal: 68,
      },
      {
        id: 'pr1-return-back',
        kind: 'return-back',
        label: 'Turn Back on PR 1 → Pico do Areeiro',
        shortLabel: 'Turn Back → Areeiro',
        badge: 'Back to Car',
        extraDistanceKm: 6.1,
        extraDurationMinutes: 240,
        extraElevationGainM: 680,
        extraElevationLossM: 680,
        finalEndName: 'Pico do Areeiro (1818 m)',
        finalEndCoord: [32.7354, -16.9287],
        finalEndRoadAccess: true,
        summary:
          'Hike out-and-back (12.2 km total, ~1,360 m cumulative climbing). Strenuous return climb up the Stairway to Heaven, or turn around earlier at Pedra Rija / Ninho da Manta.',
        carAdvice:
          'The simplest rental-car plan: returns directly to your parked car at Pico do Areeiro with zero taxi/shuttle coordination needed (arrive before 06:30 or use the lower overflow lot shuttle).',
        noCarAdvice:
          'Returns to Pico do Areeiro for a round-trip Pico Express shuttle or taxi back to Funchal. Make sure your pickup window allows ~7–8 hours if going all the way to Pico Ruivo.',
        exitBusAccess: 'shuttle',
        exitBusCorridor: 'central',
        exitBusLines: ['Pico Express Shuttle (Areeiro ↔ Funchal)'],
        exitBusStopName: 'Pico do Areeiro Viewpoint',
        exitBusWalkMinutes: 2,
        exitBaseBusMinutesFromFunchal: 42,
      },
    ],
  },

  'pr1.1': {
    startRoadAccess: false,
    endRoadAccess: true,
    startAccessNote:
      'Starts at Pico Ruivo Shelter (no road). Reach the start by hiking PR 1.2 up from Achada do Teixeira (2.8 km) or combining after PR 1 from Pico do Areeiro — or hike uphill from Ilha.',
    approachHikeIds: ['pr1.2', 'pr1'],
    endAccess: {
      name: 'Ilha Village (470 m)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'northeast',
      busLines: ['Taxi/Local bus to Santana (15 min)', 'SIGA 103 / 56 (Santana ↔ Funchal)'],
      busStopName: 'Ilha Church',
      busWalkMinutes: 5,
      baseBusMinutesFromFunchal: 95,
      returnNotes:
        'Ilha has very sparse local buses. Plan a 15-min taxi/Bolt to Santana to catch SIGA 103 or 56, or pre-arrange a transfer back to your starting spot.',
    },
  },

  'pr1.2': {
    startRoadAccess: true,
    endRoadAccess: false,
    // Default is standard out-and-back (no continuationId required), with onward options from Pico Ruivo!
    defaultContinuationId: null,
    continuations: [
      {
        id: 'pr1.2-via-pr1',
        kind: 'trail',
        targetHikeId: 'pr1',
        direction: 'reverse',
        label: 'Continue via PR 1 → Pico do Areeiro',
        shortLabel: 'PR 1 → Pico do Areeiro',
        badge: 'Reverse Traverse',
        extraDistanceKm: 6.1,
        extraDurationMinutes: 240,
        extraElevationGainM: 680,
        extraElevationLossM: 640,
        finalEndName: 'Pico do Areeiro (1818 m)',
        finalEndCoord: [32.7354, -16.9287],
        finalEndRoadAccess: true,
        summary:
          'Traverse PR 1 in reverse from Pico Ruivo to Pico do Areeiro (8.9 km total, one-way). Quieter morning start at Achada do Teixeira before joining the dramatic ridge.',
        carAdvice:
          'Leaving your car at Achada do Teixeira means a ~50 min taxi from Pico do Areeiro back around the mountain to recover it. Easier via hiker transfer.',
        noCarAdvice:
          'Catch a Pico Express shuttle or taxi/Bolt from Pico do Areeiro straight down to Funchal (~40 min).',
        exitBusAccess: 'shuttle',
        exitBusCorridor: 'central',
        exitBusLines: ['Pico Express Shuttle (Areeiro ↔ Funchal)', 'Taxi / Bolt to Funchal'],
        exitBusStopName: 'Pico do Areeiro Viewpoint',
        exitBusWalkMinutes: 2,
        exitBaseBusMinutesFromFunchal: 42,
      },
      {
        id: 'pr1.2-via-pr1.1',
        kind: 'trail',
        targetHikeId: 'pr1.1',
        direction: 'forward',
        label: 'Continue via PR 1.1 → Ilha Village',
        shortLabel: 'PR 1.1 → Ilha Village',
        badge: 'Big Descent',
        extraDistanceKm: 8.2,
        extraDurationMinutes: 200,
        extraElevationGainM: 180,
        extraElevationLossM: 1470,
        finalEndName: 'Ilha Village (470 m)',
        finalEndCoord: [32.8112, -16.9124],
        finalEndRoadAccess: true,
        summary:
          'Popular Santana-side one-way route: climb gently from Achada do Teixeira to Pico Ruivo, then plunge 1,400 m down PR 1.1 to Ilha (11.0 km total).',
        carAdvice:
          'Only a ~25 min taxi ride from Ilha back up through Santana to your parked car at Achada do Teixeira — much closer than recovering to Areeiro!',
        noCarAdvice:
          'Take a short taxi from Ilha to Santana (~15 min), then SIGA 56 or 103 back to Funchal.',
        exitBusAccess: 'transfer',
        exitBusCorridor: 'northeast',
        exitBusLines: ['Taxi to Santana (15 min)', 'SIGA 103 / 56 (Santana ↔ Funchal)'],
        exitBusStopName: 'Ilha Church → Santana',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 95,
      },
      {
        id: 'pr1.2-via-pr1.3',
        kind: 'trail',
        targetHikeId: 'pr1.3',
        direction: 'forward',
        label: 'Continue via PR 1.3 → Boca da Encumeada',
        shortLabel: 'PR 1.3 → Encumeada Pass',
        badge: 'Epic Crossing',
        extraDistanceKm: 11.2,
        extraDurationMinutes: 330,
        extraElevationGainM: 610,
        extraElevationLossM: 1465,
        finalEndName: 'Boca da Encumeada (1007 m)',
        finalEndCoord: [32.7545, -17.0185],
        finalEndRoadAccess: true,
        summary:
          'Cross from Achada do Teixeira over Pico Ruivo and along the central mountain spine to Boca da Encumeada (14.0 km total). Check live IFCN status for PR 1.3 first.',
        carAdvice:
          'Cross-island one-way (~55 min taxi from Encumeada back to Achada do Teixeira). Better arranged with transfers than a single rental car.',
        noCarAdvice:
          'Catch SIGA 139 from Boca da Encumeada Pass toward Funchal or São Vicente (limited departures — check timetable).',
        exitBusAccess: 'transfer',
        exitBusCorridor: 'northwest',
        exitBusLines: ['SIGA 139 (Encumeada ↔ Funchal / São Vicente)'],
        exitBusStopName: 'Boca da Encumeada Viewpoint',
        exitBusWalkMinutes: 2,
        exitBaseBusMinutesFromFunchal: 68,
      },
    ],
  },

  'pr1.3': {
    startRoadAccess: false,
    endRoadAccess: true,
    startAccessNote:
      'Starts at Pico Ruivo (no road). Reach the trailhead by hiking up PR 1.2 from Achada do Teixeira (2.8 km) or via PR 1 from Pico do Areeiro.',
    approachHikeIds: ['pr1.2', 'pr1'],
    endAccess: {
      name: 'Boca da Encumeada (1007 m)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'northwest',
      busLines: ['SIGA 139 (Encumeada ↔ Funchal / São Vicente)'],
      busStopName: 'Boca da Encumeada Pass',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 68,
      returnNotes:
        'SIGA 139 stops at Encumeada Pass a few times daily toward Funchal and São Vicente; otherwise arrange a taxi/Bolt pickup at the café.',
    },
    continuations: [
      {
        id: 'pr1.3-via-pr21',
        kind: 'trail',
        targetHikeId: 'pr21',
        direction: 'forward',
        label: 'Continue via PR 21 → Ribeira Grande (São Vicente)',
        shortLabel: 'PR 21 → São Vicente Valley',
        badge: 'Valley Descent',
        extraDistanceKm: 3.2,
        extraDurationMinutes: 100,
        extraElevationGainM: 80,
        extraElevationLossM: 590,
        finalEndName: 'Ribeira Grande (São Vicente)',
        finalEndCoord: [32.7764, -17.0298],
        finalEndRoadAccess: true,
        summary:
          'Continue down from Encumeada Pass into the lush north valley of São Vicente where north-coast buses and taxis are easier to find.',
        carAdvice:
          'Long north-to-central taxi recovery; only practical with pre-booked transfers.',
        noCarAdvice:
          'Connect to SIGA 139 or a local taxi in São Vicente (~10 min down valley) back to Funchal.',
        exitBusAccess: 'direct',
        exitBusCorridor: 'northwest',
        exitBusLines: ['SIGA 139 (São Vicente ↔ Funchal)'],
        exitBusStopName: 'Ribeira Grande / São Vicente',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 72,
      },
    ],
  },

  pr2: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Lombo do Urzal (Boaventura)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'northeast',
      busLines: ['SIGA 103 / North Coast Local Bus (Boaventura)', 'Taxi to São Vicente / Santana'],
      busStopName: 'Boaventura / Lombo do Urzal',
      busWalkMinutes: 10,
      baseBusMinutesFromFunchal: 105,
      returnNotes:
        'Boaventura sits on the north coast with sparse bus service. Check north-coast bus times carefully or pre-book a taxi/transfer back to Funchal or Curral das Freiras.',
    },
  },

  pr3: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Ribeira das Cales (1130 m)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'funchal',
      busLines: ['SIGA 103 (Chão da Lagoa / ER 103)', 'Taxi / Bolt to Funchal (20 min)'],
      busStopName: 'Parque Ecológico / ER 103',
      busWalkMinutes: 10,
      baseBusMinutesFromFunchal: 32,
      returnNotes:
        'Walk 10 min to ER 103 for SIGA 103 down to Funchal, or call a quick Bolt/taxi (20 min to Funchal, ~15 min back up to Pico do Areeiro).',
    },
    continuations: [
      {
        id: 'pr3-via-pr3.1',
        kind: 'trail',
        targetHikeId: 'pr3.1',
        direction: 'forward',
        label: 'Continue via PR 3.1 → Monte (Cable Car)',
        shortLabel: 'PR 3.1 → Monte',
        badge: 'Peak-to-City',
        recommended: true,
        extraDistanceKm: 5.5,
        extraDurationMinutes: 135,
        extraElevationGainM: 90,
        extraElevationLossM: 670,
        finalEndName: 'Monte / Largo da Fonte (550 m)',
        finalEndCoord: [32.6752, -16.9024],
        finalEndRoadAccess: true,
        summary:
          'Classic 12.2 km mountain-to-city descent all the way from Pico do Areeiro (1,818 m) down to Monte Palace Gardens, ending at the Funchal Cable Car and urban buses.',
        carAdvice:
          'If your car is parked at Pico do Areeiro, a Bolt/taxi from Monte back up to Areeiro takes ~25–30 min. Or skip driving and take a morning shuttle up to Areeiro!',
        noCarAdvice:
          'Dream no-car return: ride the Funchal Cable Car, wicker toboggan, or frequent HF Bus 20 / 21 / 22 straight from Monte into central Funchal!',
        exitBusAccess: 'direct',
        exitBusCorridor: 'funchal',
        exitBusLines: ['HF 20 / 21 / 22 (Monte ↔ Funchal)', 'Funchal Teleférico (Cable Car)'],
        exitBusStopName: 'Largo da Fonte (Monte)',
        exitBusWalkMinutes: 2,
        exitBaseBusMinutesFromFunchal: 20,
      },
    ],
  },

  'pr3.1': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Monte / Largo da Fonte (550 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'funchal',
      busLines: ['HF 20 / 21 / 22 (Monte ↔ Funchal)', 'Funchal Teleférico (Cable Car)'],
      busStopName: 'Largo da Fonte (Monte)',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 20,
      returnNotes:
        'Super easy urban finish: frequent HF buses 20/21/22, Cable Car, or Bolt down to Funchal (and ~15 min taxi back up to Ribeira das Cales if you parked there).',
    },
  },

  pr4: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Casa do Barreiro (970 m)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'funchal',
      busLines: ['SIGA 103 (ER 103 / Ecological Park)', 'Bolt / Taxi to Funchal (20 min)'],
      busStopName: 'Casa do Barreiro / ER 103',
      busWalkMinutes: 10,
      baseBusMinutesFromFunchal: 30,
      returnNotes:
        'Quick Bolt/taxi down to Funchal (~20 min) or back up to Poço da Neve (~15 min); SIGA 103 passes along nearby ER 103.',
    },
  },

  pr5: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Maroços / Machico (250 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'east',
      busLines: ['SIGA 20 / 23 / 113 (Machico ↔ Funchal)', 'Local bus Maroços → Machico'],
      busStopName: 'Maroços / Machico Terminal',
      busWalkMinutes: 10,
      baseBusMinutesFromFunchal: 45,
      returnNotes:
        'Catch a local bus or 6-min taxi into Machico for frequent SIGA 20/23/113 buses to Funchal, or a ~15 min taxi back up to Portela if you parked there.',
    },
  },

  'pr6.4': {
    startRoadAccess: true,
    endRoadAccess: false,
    defaultContinuationId: 'pr6.4-via-pr6',
    endAccess: {
      name: 'Casa do Rabaçal (1060 m)',
      roadAccess: false,
      busAccess: 'none',
      busCorridor: 'southwest',
      busLines: ['€5 Rabaçal Minibus Shuttle → ER 105 Car Park'],
      busStopName: 'Casa do Rabaçal Shuttle Stop',
      busWalkMinutes: 1,
      baseBusMinutesFromFunchal: null,
      returnNotes:
        'No private cars at Casa do Rabaçal. Exit via the €5 minibus shuttle (or 2 km walk) up to the ER 105 car park, or hike through Túnel do Cavalo (PR 6.6) to Caldeira.',
    },
    continuations: [
      {
        id: 'pr6.4-via-pr6',
        kind: 'trail',
        targetHikeId: 'pr6',
        direction: 'reverse',
        label: 'Exit via Rabaçal Shuttle / Road → ER 105 Car Park',
        shortLabel: 'Exit → Rabaçal ER 105',
        badge: 'Standard Exit',
        recommended: true,
        extraDistanceKm: 2.0,
        extraDurationMinutes: 35,
        extraElevationGainM: 230,
        extraElevationLossM: 0,
        finalEndName: 'Rabaçal Car Park / ER 105 (1288 m)',
        finalEndCoord: [32.7556, -17.1342],
        finalEndRoadAccess: true,
        summary:
          'Ride the €5 official minibus (or walk 2 km uphill) from Casa do Rabaçal to the ER 105 car park (~1.5 km east of Pico Gordo).',
        carAdvice:
          'From the Rabaçal ER 105 car park it is just a 1.5 km (~20 min) walk west along ER 105 back to your parked car at Pico Gordo — making a very clean loop!',
        noCarAdvice:
          'No public bus serves ER 105; arrange a taxi/Bolt pickup at the Rabaçal car park or organized transfer.',
        exitBusAccess: 'none',
        exitBusCorridor: 'southwest',
        exitBusLines: ['No public bus (Taxi / Shuttle at Rabaçal ER 105)'],
        exitBusStopName: 'Rabaçal ER 105 Car Park',
        exitBusWalkMinutes: 0,
        exitBaseBusMinutesFromFunchal: null,
      },
      {
        id: 'pr6.4-via-pr6.6',
        kind: 'trail',
        targetHikeId: 'pr6.6',
        direction: 'reverse',
        label: 'Continue via PR 6.6 (Túnel do Cavalo) → Caldeira',
        shortLabel: 'PR 6.6 → Caldeira',
        badge: 'Tunnel Exit',
        extraDistanceKm: 2.3,
        extraDurationMinutes: 45,
        extraElevationGainM: 50,
        extraElevationLossM: 80,
        finalEndName: 'Caldeira / Garagem (South Portal)',
        finalEndCoord: [32.7426, -17.1312],
        finalEndRoadAccess: true,
        summary:
          'Walk through the 800 m Túnel do Cavalo (headlamp required!) to emerge on the sunny south slope above Calheta.',
        carAdvice:
          'Requires a ~15 min taxi back up ER 105 to Pico Gordo if you parked there.',
        noCarAdvice:
          'Closer to Calheta (~15 min taxi/Bolt down to Calheta for SIGA 80/142 buses).',
        exitBusAccess: 'none',
        exitBusCorridor: 'southwest',
        exitBusLines: ['Taxi to Calheta (15 min) + SIGA 80 / 142'],
        exitBusStopName: 'Caldeira Leisure Area',
        exitBusWalkMinutes: 0,
        exitBaseBusMinutesFromFunchal: null,
      },
    ],
  },

  'pr6.5': {
    startRoadAccess: true,
    endRoadAccess: false,
    defaultContinuationId: 'pr6.5-via-pr6',
    endAccess: {
      name: 'Lagoa das 25 Fontes (970 m)',
      roadAccess: false,
      busAccess: 'none',
      busCorridor: 'southwest',
      busLines: ['No road at 25 Fontes — exit via PR 6 to Rabaçal ER 105'],
      busStopName: 'No road access at lagoon',
      busWalkMinutes: 0,
      baseBusMinutesFromFunchal: null,
      returnNotes:
        '25 Fontes Lagoon is deep inside the gorge with no road. Continue out via PR 6 (to Casa do Rabaçal & ER 105) or hike back up to Paul da Serra.',
    },
    continuations: [
      {
        id: 'pr6.5-via-pr6',
        kind: 'trail',
        targetHikeId: 'pr6',
        direction: 'reverse',
        label: 'Exit via PR 6 → Rabaçal ER 105 Car Park',
        shortLabel: 'PR 6 → Rabaçal ER 105',
        badge: 'Classic Exit',
        recommended: true,
        extraDistanceKm: 4.3,
        extraDurationMinutes: 100,
        extraElevationGainM: 320,
        extraElevationLossM: 0,
        finalEndName: 'Rabaçal Car Park / ER 105 (1288 m)',
        finalEndCoord: [32.7556, -17.1342],
        finalEndRoadAccess: true,
        summary:
          'Follow the bypass trail out of 25 Fontes to Casa do Rabaçal and take the €5 shuttle (or walk 2 km) up to the ER 105 car park.',
        carAdvice:
          'Your car at Paul da Serra (ER 105) is ~3 km (~5 min taxi or 35 min flat plateau walk) east along ER 105 from the Rabaçal car park.',
        noCarAdvice:
          'No public bus on Paul da Serra; arrange a transfer or Bolt/taxi pickup at Rabaçal ER 105.',
        exitBusAccess: 'none',
        exitBusCorridor: 'southwest',
        exitBusLines: ['No public bus (Taxi / Shuttle at Rabaçal ER 105)'],
        exitBusStopName: 'Rabaçal ER 105 Car Park',
        exitBusWalkMinutes: 0,
        exitBaseBusMinutesFromFunchal: null,
      },
      {
        id: 'pr6.5-return-back',
        kind: 'return-back',
        label: 'Climb Back via PR 6.5 → Paul da Serra',
        shortLabel: 'Turn Back → Paul da Serra',
        badge: 'Back to Car',
        extraDistanceKm: 3.8,
        extraDurationMinutes: 135,
        extraElevationGainM: 440,
        extraElevationLossM: 140,
        finalEndName: 'Paul da Serra (ER 105)',
        finalEndCoord: [32.7582, -17.1055],
        finalEndRoadAccess: true,
        summary:
          'Return uphill directly to your starting spot on Paul da Serra (7.6 km total, steep 440 m climb back to the plateau).',
        carAdvice: 'Returns straight to your car along ER 105 with no shuttle needed.',
        noCarAdvice: 'Requires private transfer or taxi pickup along ER 105.',
        exitBusAccess: 'none',
        exitBusCorridor: 'southwest',
        exitBusLines: ['No public bus (Car / Transfer)'],
        exitBusStopName: 'Paul da Serra ER 105',
        exitBusWalkMinutes: 0,
        exitBaseBusMinutesFromFunchal: null,
      },
    ],
  },

  pr7: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Junqueira / Lamaceiros (Porto Moniz)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'northwest',
      busLines: ['SIGA 80 / 139 (Porto Moniz — 10 min taxi)', 'Local northwest bus'],
      busStopName: 'Lamaceiros / Porto Moniz',
      busWalkMinutes: 10,
      baseBusMinutesFromFunchal: 115,
      returnNotes:
        'Lamaceiros is a 10-min taxi down to Porto Moniz (for SIGA 80/139) or ~15 min back along ER 101 to Ribeira da Cruz.',
    },
  },

  pr10: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Miradouro da Portela (670 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'east',
      busLines: ['SIGA 53 (Portela ↔ Funchal / Faial)'],
      busStopName: 'Miradouro da Portela',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 58,
      returnNotes:
        'Excellent bus finish: SIGA 53 stops right at Miradouro da Portela heading back to Funchal (~58 min), or take a ~25 min taxi back to Ribeiro Frio.',
    },
    continuations: [
      {
        id: 'pr10-via-pr5',
        kind: 'trail',
        targetHikeId: 'pr5',
        direction: 'forward',
        label: 'Continue via PR 5 → Maroços / Machico',
        shortLabel: 'PR 5 → Maroços / Machico',
        badge: 'Full-Day Link',
        extraDistanceKm: 8.7,
        extraDurationMinutes: 195,
        extraElevationGainM: 220,
        extraElevationLossM: 640,
        finalEndName: 'Maroços / Machico (250 m)',
        finalEndCoord: [32.7376, -16.7848],
        finalEndRoadAccess: true,
        summary:
          'Epic 19.7 km east-island traverse combining two classic trails from Ribeiro Frio through Portela all the way down into Machico valley.',
        carAdvice:
          'Too far from Ribeiro Frio (~35 min taxi) to be convenient with a rental car — best enjoyed using SIGA public buses.',
        noCarAdvice:
          'Great bus traverse: SIGA 56/103 up to Ribeiro Frio, frequent SIGA 20/23/113 from Machico back to Funchal!',
        exitBusAccess: 'direct',
        exitBusCorridor: 'east',
        exitBusLines: ['SIGA 20 / 23 / 113 (Machico ↔ Funchal)'],
        exitBusStopName: 'Maroços / Machico Terminal',
        exitBusWalkMinutes: 10,
        exitBaseBusMinutesFromFunchal: 45,
      },
    ],
  },

  pr12: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Boca da Encumeada (1007 m)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'northwest',
      busLines: ['SIGA 139 (Encumeada ↔ Funchal / São Vicente)'],
      busStopName: 'Boca da Encumeada Pass',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 68,
      returnNotes:
        'Catch SIGA 139 at Encumeada Pass (limited schedule — check times) or take a Bolt/taxi (~45 min back to Funchal or ~35 min to Boca da Corrida).',
    },
    continuations: [
      {
        id: 'pr12-via-pr21',
        kind: 'trail',
        targetHikeId: 'pr21',
        direction: 'forward',
        label: 'Continue via PR 21 → Ribeira Grande (São Vicente)',
        shortLabel: 'PR 21 → São Vicente Valley',
        badge: 'Valley Descent',
        extraDistanceKm: 3.2,
        extraDurationMinutes: 100,
        extraElevationGainM: 80,
        extraElevationLossM: 590,
        finalEndName: 'Ribeira Grande (São Vicente)',
        finalEndCoord: [32.7764, -17.0298],
        finalEndRoadAccess: true,
        summary:
          'Extend the royal path descent from Encumeada Pass down into São Vicente valley (15.7 km total).',
        carAdvice:
          'Requires a ~45 min taxi back to Boca da Corrida if you parked there.',
        noCarAdvice:
          'Catch SIGA 139 in São Vicente valley back to Funchal (~70 min).',
        exitBusAccess: 'direct',
        exitBusCorridor: 'northwest',
        exitBusLines: ['SIGA 139 (São Vicente ↔ Funchal)'],
        exitBusStopName: 'Ribeira Grande / São Vicente',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 72,
      },
    ],
  },

  pr13: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Posto Florestal do Fanal (1130 m)',
      roadAccess: true,
      busAccess: 'none',
      busCorridor: 'northwest',
      busLines: ['No public bus (Taxi / Guided Transfer / Car)'],
      busStopName: 'Fanal Forest Station (ER 209)',
      busWalkMinutes: 1,
      baseBusMinutesFromFunchal: null,
      returnNotes:
        'No public buses run on ER 209 at Fanal. If you drove to Assobiadores, a taxi back up ER 209 is ~18 min — or book a Fanal transfer.',
    },
    continuations: [
      {
        id: 'pr13-via-pr14',
        kind: 'trail',
        targetHikeId: 'pr14',
        direction: 'forward',
        label: 'Continue via PR 14 → Curral Falso',
        shortLabel: 'PR 14 → Curral Falso',
        badge: 'Forest Extension',
        extraDistanceKm: 7.2,
        extraDurationMinutes: 180,
        extraElevationGainM: 120,
        extraElevationLossM: 470,
        finalEndName: 'Curral Falso (780 m)',
        finalEndCoord: [32.8384, -17.1572],
        finalEndRoadAccess: true,
        summary:
          'Continue north from Fanal along Levada dos Cedros through ancient laurel forest to Curral Falso (18.0 km total).',
        carAdvice:
          'Curral Falso is a ~25 min taxi back up ER 209 to Assobiadores.',
        noCarAdvice:
          'Still off the bus grid — arrange a taxi from Porto Moniz (~15 min) or continue down PR 15 to Ribeira da Janela coast.',
        exitBusAccess: 'none',
        exitBusCorridor: 'northwest',
        exitBusLines: ['Taxi to Porto Moniz (15 min) + SIGA 80 / 139'],
        exitBusStopName: 'Curral Falso (ER 209)',
        exitBusWalkMinutes: 1,
        exitBaseBusMinutesFromFunchal: null,
      },
    ],
  },

  pr14: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Curral Falso (780 m)',
      roadAccess: true,
      busAccess: 'none',
      busCorridor: 'northwest',
      busLines: ['No public bus at Curral Falso (Taxi to Porto Moniz / Fanal)'],
      busStopName: 'Curral Falso (ER 209)',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: null,
      returnNotes:
        'No direct bus at Curral Falso. Either walk back along the flat levada to Fanal (or catch a 12-min taxi up ER 209), OR continue down PR 15 to Ribeira da Janela for coastal buses.',
    },
    continuations: [
      {
        id: 'pr14-via-pr15',
        kind: 'trail',
        targetHikeId: 'pr15',
        direction: 'forward',
        label: 'Continue via PR 15 → Ribeira da Janela Village',
        shortLabel: 'PR 15 → Ribeira da Janela',
        badge: 'Reach Bus / Coast',
        recommended: true,
        extraDistanceKm: 2.7,
        extraDurationMinutes: 85,
        extraElevationGainM: 40,
        extraElevationLossM: 430,
        finalEndName: 'Ribeira da Janela Village (390 m)',
        finalEndCoord: [32.8476, -17.1562],
        finalEndRoadAccess: true,
        summary:
          'Classic Fanal-to-Sea descent (9.9 km total): follow the historic stone footpath down from Curral Falso into Ribeira da Janela village.',
        carAdvice:
          'Ribeira da Janela is a ~20 min taxi up ER 209 back to your parked car at Fanal.',
        noCarAdvice:
          'Reaches the north coast road where SIGA 139 connects Ribeira da Janela with Porto Moniz, São Vicente, and Funchal!',
        exitBusAccess: 'transfer',
        exitBusCorridor: 'northwest',
        exitBusLines: ['SIGA 139 (Ribeira da Janela ↔ Porto Moniz / Funchal)'],
        exitBusStopName: 'Ribeira da Janela Village',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 110,
      },
    ],
  },

  pr17: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Boca da Encumeada (1007 m)',
      roadAccess: true,
      busAccess: 'transfer',
      busCorridor: 'northwest',
      busLines: ['SIGA 139 (Encumeada ↔ Funchal / São Vicente)'],
      busStopName: 'Boca da Encumeada Pass',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 68,
      returnNotes:
        'SIGA 139 stops at Encumeada Pass a few times daily. If you parked at Lombo do Mouro, it is only a ~12 min taxi back up ER 110!',
    },
    continuations: [
      {
        id: 'pr17-via-pr21',
        kind: 'trail',
        targetHikeId: 'pr21',
        direction: 'forward',
        label: 'Continue via PR 21 → Ribeira Grande (São Vicente)',
        shortLabel: 'PR 21 → São Vicente Valley',
        badge: 'Valley Descent',
        extraDistanceKm: 3.2,
        extraDurationMinutes: 100,
        extraElevationGainM: 80,
        extraElevationLossM: 590,
        finalEndName: 'Ribeira Grande (São Vicente)',
        finalEndCoord: [32.7764, -17.0298],
        finalEndRoadAccess: true,
        summary:
          'Add 3.2 km downhill from Encumeada Pass into the São Vicente valley (18.2 km total).',
        carAdvice: 'About a ~25 min taxi back up to Lombo do Mouro.',
        noCarAdvice: 'Connects to SIGA 139 in São Vicente.',
        exitBusAccess: 'direct',
        exitBusCorridor: 'northwest',
        exitBusLines: ['SIGA 139 (São Vicente ↔ Funchal)'],
        exitBusStopName: 'Ribeira Grande / São Vicente',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 72,
      },
    ],
  },

  pr19: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Paul do Mar Harbour (10 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'southwest',
      busLines: ['SIGA 80 / 142 (Paul do Mar ↔ Calheta ↔ Funchal)'],
      busStopName: 'Paul do Mar Harbour',
      busWalkMinutes: 3,
      baseBusMinutesFromFunchal: 95,
      returnNotes:
        'Easy coastal exit! Enjoy poncha by the ocean, then catch SIGA 80/142 toward Calheta/Funchal or a quick ~12 min taxi back up to Prazeres.',
    },
  },

  pr20: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Jardim do Mar (20 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'southwest',
      busLines: ['SIGA 80 / 142 (Jardim do Mar ↔ Calheta ↔ Funchal)'],
      busStopName: 'Jardim do Mar Entrance',
      busWalkMinutes: 5,
      baseBusMinutesFromFunchal: 90,
      returnNotes:
        'SIGA 80/142 serves Jardim do Mar toward Calheta and Funchal, or take a ~10 min taxi back up to Prazeres if you parked there.',
    },
  },

  pr21: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Ribeira Grande (São Vicente)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'northwest',
      busLines: ['SIGA 139 (São Vicente ↔ Encumeada ↔ Funchal)'],
      busStopName: 'Ribeira Grande / São Vicente Road',
      busWalkMinutes: 4,
      baseBusMinutesFromFunchal: 72,
      returnNotes:
        'SIGA 139 passes both São Vicente and Encumeada Pass — making bus return or car recovery up to Encumeada (~15 min taxi) straightforward.',
    },
  },

  pr28: {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Lombo da Atouguia / Rocha Vermelha',
      roadAccess: true,
      busAccess: 'none',
      busCorridor: 'southwest',
      busLines: ['No public bus (Taxi / Transfer via Calheta)'],
      busStopName: 'Rocha Vermelha / ER 209',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: null,
      returnNotes:
        'Remote highland roadhead with no public bus. Pre-arrange a taxi/transfer back to Fanal (~20 min) or Calheta (~25 min).',
    },
  },

  'classic-larano': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Porto da Cruz (North Coast)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'east',
      busLines: ['SIGA 53 / 208 (Porto da Cruz ↔ Machico ↔ Funchal)'],
      busStopName: 'Porto da Cruz Center',
      busWalkMinutes: 4,
      baseBusMinutesFromFunchal: 65,
      returnNotes:
        'Fantastic bus return! Stop by the Engenhos do Norte rum distillery in Porto da Cruz, then take SIGA 53 or 208 back to Machico (~20 min) or Funchal (~65 min). Taxi back to Machico Tunnel is ~20 min.',
    },
  },

  'classic-eira-serrado': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Curral das Freiras Village (640 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'central',
      busLines: ['SIGA 81 (Curral das Freiras ↔ Eira do Serrado ↔ Funchal)'],
      busStopName: 'Curral das Freiras Center',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 45,
      returnNotes:
        'One of Madeira’s easiest one-way bus hikes! SIGA 81 runs frequently straight from Curral das Freiras back to Funchal (and some departures stop back up at Eira do Serrado, or a 10-min taxi returns to your car).',
    },
  },

  'classic-lido-camara-lobos': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Câmara de Lobos Harbour',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'funchal',
      busLines: ['HF 1 / SIGA 3 / 4 (Câmara de Lobos ↔ Lido ↔ Funchal)', 'Bolt / Taxi (~10 min)'],
      busStopName: 'Câmara de Lobos Center',
      busWalkMinutes: 3,
      baseBusMinutesFromFunchal: 22,
      returnNotes:
        'Super frequent urban buses (HF 1, SIGA 3/4) or a cheap 10-min Bolt ride return straight from Câmara de Lobos Harbour to the Lido / Pestana Miramar / Funchal!',
    },
  },

  'classic-vale-paraiso': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Rochão / Santo da Serra (710 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'east',
      busLines: ['SIGA 77 / 129 (Camacha / Santo da Serra ↔ Funchal)'],
      busStopName: 'Rochão / Camacha Road',
      busWalkMinutes: 5,
      baseBusMinutesFromFunchal: 42,
      returnNotes:
        'Frequent SIGA 77 & 129 buses link Rochão/Camacha with Funchal, and a taxi back to Vale Paraíso takes under 10 minutes.',
    },
  },

  'classic-bom-sucesso': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Babosas / Monte (560 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'funchal',
      busLines: ['Funchal Teleférico (Cable Car)', 'HF 20 / 21 / 22 (Monte ↔ Funchal)'],
      busStopName: 'Babosas / Monte Cable Car',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 20,
      returnNotes:
        'Ride the Funchal Cable Car or HF Bus 20/21/22 straight down to Funchal, or take the Botanical Garden Cable Car back across the gorge to your car!',
    },
  },

  'classic-boca-namorados': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Curral das Freiras Village (640 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'central',
      busLines: ['SIGA 81 (Curral das Freiras ↔ Lombo Chão ↔ Funchal)'],
      busStopName: 'Curral das Freiras Center',
      busWalkMinutes: 2,
      baseBusMinutesFromFunchal: 45,
      returnNotes:
        'Easy bus return! SIGA Line 81 runs frequently from Curral das Freiras (and stops at Lombo Chão if you finish early) straight back to Funchal. If you parked at Boca dos Namorados, a taxi back via Jardim da Serra takes ~25 min.',
    },
  },

  'classic-faja-escura': {
    startRoadAccess: true,
    endRoadAccess: true,
    endAccess: {
      name: 'Fajã Escura (Curral das Freiras, 670 m)',
      roadAccess: true,
      busAccess: 'direct',
      busCorridor: 'central',
      busLines: ['SIGA 81 (Fajã Escura / Curral das Freiras ↔ Funchal)'],
      busStopName: 'Fajã Escura / Curral das Freiras',
      busWalkMinutes: 5,
      baseBusMinutesFromFunchal: 50,
      returnNotes:
        'Great valley finish! Catch SIGA Line 81 from Fajã Escura or walk ~15 min into Curral das Freiras village for chestnut cake and frequent buses back to Funchal. Taxi back to a parked car at Boca da Corrida takes ~30 min.',
    },
  },

  'classic-colmeal-pico-grande': {
    startRoadAccess: true,
    endRoadAccess: false,
    defaultContinuationId: null,
    continuations: [
      {
        id: 'classic-colmeal-pico-grande-via-boca-corrida',
        kind: 'trail',
        targetHikeId: 'pr12',
        direction: 'reverse',
        label: 'Descend via PR 12 → Miradouro da Boca da Corrida',
        shortLabel: 'PR 12 → Boca da Corrida',
        badge: 'Rim Traverse',
        extraDistanceKm: 4.6,
        extraDurationMinutes: 120,
        extraElevationGainM: 160,
        extraElevationLossM: 600,
        finalEndName: 'Miradouro da Boca da Corrida (1210 m)',
        finalEndCoord: [32.711, -16.9869],
        finalEndRoadAccess: true,
        summary:
          'Turn the summit climb into a classic valley-to-rim traverse (9.0 km total): descend from Pico Grande to Relvinha and follow PR 12 out to Boca da Corrida viewpoint (only when PR 12 is open).',
        carAdvice:
          'Requires a ~30 min taxi from Boca da Corrida back around into Fajã Escura if you parked in Curral das Freiras.',
        noCarAdvice:
          'No bus at Boca da Corrida — pre-arrange a taxi/Bolt (~30 min to Funchal) or walk 3 km down to Jardim da Serra for SIGA 96.',
        exitBusAccess: 'none',
        exitBusCorridor: 'central',
        exitBusLines: ['Taxi / Bolt to Funchal (30 min)', 'Walk 3 km to Jardim da Serra (SIGA 96)'],
        exitBusStopName: 'Miradouro da Boca da Corrida',
        exitBusWalkMinutes: 0,
        exitBaseBusMinutesFromFunchal: null,
      },
    ],
  },

  'classic-torrinhas-pico-ruivo': {
    startRoadAccess: true,
    endRoadAccess: false,
    defaultContinuationId: 'classic-torrinhas-pico-ruivo-via-pr1.2',
    endAccess: {
      name: 'Pico Ruivo Summit (1862 m)',
      roadAccess: false,
      busAccess: 'none',
      busCorridor: 'central',
      busLines: ['No road at Pico Ruivo — exit via PR 1.2, PR 1.1, or hike back to Fajã dos Cardos'],
      busStopName: 'No road access at summit',
      busWalkMinutes: 0,
      baseBusMinutesFromFunchal: null,
      returnNotes:
        'Pico Ruivo has no road or parking. Continue 2.8 km down PR 1.2 to Achada do Teixeira (easiest exit), descend PR 1.1 to Ilha, or hike back down through Boca das Torrinhas to Fajã dos Cardos.',
    },
    continuations: [
      {
        id: 'classic-torrinhas-pico-ruivo-via-pr1.2',
        kind: 'trail',
        targetHikeId: 'pr1.2',
        direction: 'reverse',
        label: 'Continue via PR 1.2 → Achada do Teixeira',
        shortLabel: 'PR 1.2 → Achada do Teixeira',
        badge: 'Classic Exit',
        recommended: true,
        extraDistanceKm: 2.8,
        extraDurationMinutes: 50,
        extraElevationGainM: 50,
        extraElevationLossM: 320,
        finalEndName: 'Achada do Teixeira (1592 m)',
        finalEndCoord: [32.7652, -16.9209],
        finalEndRoadAccess: true,
        summary:
          'Complete an epic 10.5 km south-to-north crossing from Nun’s Valley over Madeira’s highest summit down to the Achada do Teixeira roadhead & café.',
        carAdvice:
          'Recovering a car parked in Fajã dos Cardos takes a ~60 min taxi around the island — much easier done using SIGA Bus 81 to start and a taxi/bus home from Santana!',
        noCarAdvice:
          'Take SIGA 81 to Fajã dos Cardos in the morning; at Achada do Teixeira, grab a 15-min taxi/Bolt to Santana for SIGA 56 or 103 back to Funchal (or a pre-booked transfer).',
        exitBusAccess: 'shuttle',
        exitBusCorridor: 'northeast',
        exitBusLines: [
          'Taxi to Santana (15 min) + SIGA 56 / 103',
          'Hiker Transfer Pickup (Achada do Teixeira → Funchal)',
        ],
        exitBusStopName: 'Achada do Teixeira Car Park / Santana',
        exitBusWalkMinutes: 1,
        exitBaseBusMinutesFromFunchal: 85,
      },
      {
        id: 'classic-torrinhas-pico-ruivo-via-pr1.1',
        kind: 'trail',
        targetHikeId: 'pr1.1',
        direction: 'forward',
        label: 'Continue via PR 1.1 → Ilha Village',
        shortLabel: 'PR 1.1 → Ilha Village',
        badge: 'Coast-to-Coast',
        extraDistanceKm: 8.2,
        extraDurationMinutes: 200,
        extraElevationGainM: 180,
        extraElevationLossM: 1470,
        finalEndName: 'Ilha Village (470 m)',
        finalEndCoord: [32.8112, -16.9124],
        finalEndRoadAccess: true,
        summary:
          'Monster 15.9 km island-divide traverse: climb 1,280 m from Curral das Freiras to Pico Ruivo, then plunge 1,400 m down into the remote north village of Ilha.',
        carAdvice:
          'Not practical with a car parked in Curral das Freiras (~70 min taxi recovery); use buses and pre-booked transfers.',
        noCarAdvice:
          'Pre-book a taxi/Bolt (~15 min) from Ilha church to Santana for SIGA 103 / 56 back to Funchal.',
        exitBusAccess: 'transfer',
        exitBusCorridor: 'northeast',
        exitBusLines: ['Taxi to Santana (15 min)', 'SIGA 103 / 56 (Santana ↔ Funchal)'],
        exitBusStopName: 'Ilha Church → Santana Hub',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 95,
      },
      {
        id: 'classic-torrinhas-pico-ruivo-return-back',
        kind: 'return-back',
        label: 'Turn Back → Fajã dos Cardos (Curral das Freiras)',
        shortLabel: 'Turn Back → Curral',
        badge: 'Back to Start',
        extraDistanceKm: 7.7,
        extraDurationMinutes: 210,
        extraElevationGainM: 150,
        extraElevationLossM: 1280,
        finalEndName: 'Fajã dos Cardos (Curral das Freiras, 620 m)',
        finalEndCoord: [32.7426, -16.9661],
        finalEndRoadAccess: true,
        summary:
          'Full 15.4 km out-and-back (the parish’s Vereda da Boca das Torrinhas route), returning straight down into Nun’s Valley — or turn around earlier at Boca das Torrinhas pass (6.8 km round-trip).',
        carAdvice:
          'Returns directly to your parked car in Fajã dos Cardos with zero cross-island shuttle logistics.',
        noCarAdvice:
          'Returns straight to Fajã dos Cardos / Curral das Freiras for frequent SIGA 81 buses back to Funchal.',
        exitBusAccess: 'direct',
        exitBusCorridor: 'central',
        exitBusLines: ['SIGA 81 (Fajã dos Cardos / Curral das Freiras ↔ Funchal)'],
        exitBusStopName: 'Fajã dos Cardos',
        exitBusWalkMinutes: 5,
        exitBaseBusMinutesFromFunchal: 52,
      },
    ],
  },
};

/**
 * Determine routeFormat ('loop' | 'out-and-back' | 'one-way') for a hike.
 */
export function getRouteFormat(hike, isLoop) {
  if (isLoop || hike.endName?.toLowerCase().includes('(loop)')) {
    return 'loop';
  }
  if (hike.isOutAndBack) {
    return 'out-and-back';
  }
  return 'one-way';
}

/**
 * Build default return-back continuation option for any one-way hike that doesn't already include one.
 */
function buildDefaultReturnBackOption(hike) {
  return {
    id: `${hike.id}-return-back`,
    kind: 'return-back',
    label: `Turn Back → ${hike.startName}`,
    shortLabel: 'Hike Back (Out & Back)',
    badge: 'Back to Start',
    extraDistanceKm: hike.distanceKm,
    extraDurationMinutes: hike.durationMinutes,
    extraElevationGainM: Math.max(
      hike.elevationGainM,
      Math.max(0, (hike.maxAltitudeM ?? 0) - (hike.minAltitudeM ?? 0))
    ),
    finalEndName: hike.startName,
    finalEndCoord: hike.start,
    finalEndRoadAccess: true,
    summary: `Walk back along ${hike.codeLabel} to return to your starting point (${
      Math.round(hike.distanceKm * 2 * 10) / 10
    } km round-trip).`,
    carAdvice: `Returns directly to your parked car at ${hike.startName} — no taxi or shuttle recovery needed.`,
    noCarAdvice: `Returns to ${hike.startName}, where you can take the same transport back to your home base.`,
    exitBusAccess: hike.busAccess,
    exitBusCorridor: hike.busCorridor,
    exitBusLines: hike.busLines,
    exitBusStopName: hike.busStopName,
    exitBusWalkMinutes: hike.busWalkMinutes,
    exitBaseBusMinutesFromFunchal: hike.baseBusMinutesFromFunchal,
  };
}

/**
 * Enrich a single hike with routeFormat, road access flags, endAccess, and resolved continuations
 * (enriched with live IFCN status of any target trail).
 */
export function enrichHikeLogistics(hike, { isLoop, allHikesById }) {
  const routeFormat = getRouteFormat(hike, isLoop);
  const override = HIKE_LOGISTICS_OVERRIDES[hike.id] || null;

  const startRoadAccess = override?.startRoadAccess ?? true;
  const endRoadAccess =
    override?.endRoadAccess ?? (routeFormat === 'one-way' ? true : startRoadAccess);

  const endAccess =
    override?.endAccess ??
    (routeFormat === 'one-way'
      ? {
          name: hike.endName,
          roadAccess: endRoadAccess,
          busAccess: hike.busAccess,
          busCorridor: hike.busCorridor,
          busLines: hike.busLines,
          busStopName: hike.endName,
          busWalkMinutes: hike.busWalkMinutes ?? 5,
          baseBusMinutesFromFunchal: hike.baseBusMinutesFromFunchal ?? null,
          returnNotes: hike.busNotes,
        }
      : null);

  let rawContinuations = override?.continuations ? [...override.continuations] : [];

  // For any one-way hike with road access at the start (e.g. PR 5, PR 10, Larano, PR 3...),
  // also offer a "Hike Back (Out & Back)" option if not already explicitly listed.
  if (
    routeFormat === 'one-way' &&
    startRoadAccess &&
    !rawContinuations.some((c) => c.kind === 'return-back')
  ) {
    rawContinuations.push(buildDefaultReturnBackOption(hike));
  }

  const continuations = rawContinuations.map((c) => {
    const target = c.targetHikeId ? allHikesById.get(c.targetHikeId) : null;
    return {
      ...c,
      targetCodeLabel: target?.codeLabel ?? null,
      targetName: target?.name ?? null,
      targetStatus: target?.status ?? (c.kind === 'return-back' ? hike.status : null),
      targetStatusNotice: target?.statusNotice ?? null,
    };
  });

  const defaultContinuationId = override?.defaultContinuationId ?? null;

  return {
    routeFormat,
    startRoadAccess,
    endRoadAccess,
    startAccessNote: override?.startAccessNote ?? null,
    approachHikeIds: override?.approachHikeIds ?? [],
    endAccess,
    continuations,
    defaultContinuationId,
  };
}
