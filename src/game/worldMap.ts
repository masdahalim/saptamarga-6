import {
  PROVISIONAL_TRANSPORT_MODES,
  PROVISIONAL_ZONE_HOURS,
  type TransportModeSpec,
} from './balancing';
import { recordCashLedgerTransaction } from './economy';
import { checkPromotionEligibility, clampStat, formatIdr } from './engine';
import type {
  CharacterState,
  FloatingWorldPopup,
  MapZoneId,
  SituationDispatch,
} from './types';

export interface WorldZoneSpec {
  id: MapZoneId;
  title: string;
  shortLabel: string;
  subtitle: string;
  categoryTag: string;
  tx: number;
  ty: number;
  footprintW: number;
  footprintH: number;
  doorX: number;
  doorY: number;
  accentHex: string;
}

export const WORLD_ZONES: WorldZoneSpec[] = [
  {
    id: 'samapta',
    title: 'LAPANGAN SAMAPTA & GYM',
    shortLabel: 'Lapangan Samapta',
    subtitle: 'Lari 12 Menit, Push-up, Renang, Halang Rintang & Menembak',
    categoryTag: 'FISIK HARIAN',
    tx: 4.0,
    ty: 6.0,
    footprintW: 2.6,
    footprintH: 2.4,
    doorX: 6.2,
    doorY: 7.4,
    accentHex: '#4ADE80',
  },
  {
    id: 'markas',
    title: 'BALAI REKRUTMEN & MARKAS KOMANDO',
    shortLabel: 'Markas Komando',
    subtitle: 'Seleksi TNI 4 Tahap, Apel, Paraf Berkas, UKP & Operasi Khusus',
    categoryTag: 'KOMANDO & KARIER',
    tx: 10.0,
    ty: 4.0,
    footprintW: 3.0,
    footprintH: 2.6,
    doorX: 10.0,
    doorY: 6.8,
    accentHex: '#D4AF37',
  },
  {
    id: 'kampus',
    title: 'KAMPUS / SEKOLAH / LEMDIK',
    shortLabel: 'Kampus & Lemdik',
    subtitle: 'Belajar Taktik, Kursus ALCPT, Rapor, S1 Pa PK & Sesko TNI',
    categoryTag: 'AKADEMIK & BREVET',
    tx: 15.0,
    ty: 4.5,
    footprintW: 2.8,
    footprintH: 2.4,
    doorX: 13.6,
    doorY: 7.0,
    accentHex: '#60A5FA',
  },
  {
    id: 'rumah',
    title: 'RUMAH KELUARGA / ASRAMA DINAS',
    shortLabel: 'Asrama & Rumah',
    subtitle: 'Pulang Istirahat (-Kelelahan), Makan Malam, Rapor Anak & Renovasi',
    categoryTag: 'KELUARGA & PULIH',
    tx: 4.0,
    ty: 12.5,
    footprintW: 2.4,
    footprintH: 2.2,
    doorX: 6.0,
    doorY: 11.4,
    accentHex: '#FBBF24',
  },
  {
    id: 'bisnis',
    title: 'DISTRIK USAHA & PERTOKOAN',
    shortLabel: 'Distrik Usaha',
    subtitle: 'Warung/Kafe/Logistik, Atur HPP & Gaji, Tagih Setoran Harian',
    categoryTag: 'NIAGA & SETORAN',
    tx: 8.5,
    ty: 14.0,
    footprintW: 2.6,
    footprintH: 2.2,
    doorX: 9.6,
    doorY: 11.8,
    accentHex: '#EAB308',
  },
  {
    id: 'bank',
    title: 'BANK NUSANTARA & BURSA EFEK',
    shortLabel: 'Bank & Bursa',
    subtitle: 'Gaji Tgl 1, Tagihan Tgl 15, KUR/KPR/Gadai SK, Saham & Kripto',
    categoryTag: 'KEUANGAN & BURSA',
    tx: 13.5,
    ty: 11.0,
    footprintW: 2.6,
    footprintH: 2.4,
    doorX: 12.2,
    doorY: 10.2,
    accentHex: '#D4AF37',
  },
  {
    id: 'bayangan',
    title: 'DERMAGA TUA / LORONG BAYANGAN',
    shortLabel: 'Lorong Bayangan',
    subtitle: 'Zona Gelap: Buzzer, Pasar Gelap, Pencucian Uang & Operasi Rahasia',
    categoryTag: 'ZONA RAHASIA',
    tx: 16.0,
    ty: 16.5,
    footprintW: 2.6,
    footprintH: 2.2,
    doorX: 14.5,
    doorY: 15.0,
    accentHex: '#EF4444',
  },
];

export function getZoneSpec(zoneId: MapZoneId): WorldZoneSpec {
  return WORLD_ZONES.find((z) => z.id === zoneId) ?? WORLD_ZONES[1];
}

export interface GridPoint {
  x: number;
  y: number;
}

/**
 * Garrison Boulevard & Avenue backbone waypoints so the avatar walks
 * cleanly along illuminated garrison streets instead of diagonal clipping.
 */
const BOULEVARD_Y = 9.5;
const AVENUE_X = 10.0;

export function computeMapRoute(
  from: GridPoint,
  toZoneId: MapZoneId
): GridPoint[] {
  const target = getZoneSpec(toZoneId);
  const dest: GridPoint = { x: target.doorX, y: target.doorY };
  const dist = Math.hypot(dest.x - from.x, dest.y - from.y);
  if (dist < 0.25) return [dest];

  const points: GridPoint[] = [];

  // Step 1: Exit to nearest Garrison Boulevard (y = 9.5) or Avenue (x = 10.0)
  const stepToStreet: GridPoint =
    Math.abs(from.y - BOULEVARD_Y) <= Math.abs(from.x - AVENUE_X)
      ? { x: from.x, y: BOULEVARD_Y }
      : { x: AVENUE_X, y: from.y };

  if (Math.hypot(stepToStreet.x - from.x, stepToStreet.y - from.y) > 0.2) {
    points.push(stepToStreet);
  }

  // Step 2: Walk along Avenue/Boulevard spine toward destination approach
  const approachStreet: GridPoint =
    toZoneId === 'bayangan'
      ? { x: 14.5, y: BOULEVARD_Y }
      : Math.abs(dest.y - BOULEVARD_Y) <= 3.2
      ? { x: dest.x, y: BOULEVARD_Y }
      : { x: AVENUE_X, y: dest.y };

  const last = points[points.length - 1] ?? from;
  if (
    Math.abs(last.x - approachStreet.x) > 0.3 &&
    Math.abs(last.y - approachStreet.y) > 0.3
  ) {
    points.push({ x: AVENUE_X, y: BOULEVARD_Y });
  }
  points.push(approachStreet);

  if (Math.hypot(dest.x - approachStreet.x, dest.y - approachStreet.y) > 0.2) {
    points.push(dest);
  }

  return points;
}

export interface ZoneOpenStatus {
  open: boolean;
  openHour: number;
  closeHour: number;
  scheduleLabel: string;
  closedReason: string;
  isNightPeak?: boolean;
}

export function isZoneOpenAtHour(zoneId: MapZoneId, hour: number): ZoneOpenStatus {
  const spec = PROVISIONAL_ZONE_HOURS[zoneId];
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (spec.alwaysOpen) {
    const isNightPeak = zoneId === 'bayangan' ? h >= spec.openHour || h < spec.closeHour : false;
    return {
      open: true,
      openHour: spec.openHour,
      closeHour: spec.closeHour,
      scheduleLabel: spec.scheduleLabel,
      closedReason: spec.closedReason,
      isNightPeak,
    };
  }
  const open =
    spec.closeHour > spec.openHour
      ? h >= spec.openHour && h < spec.closeHour
      : h >= spec.openHour || h < spec.closeHour;
  return {
    open,
    openHour: spec.openHour,
    closeHour: spec.closeHour,
    scheduleLabel: spec.scheduleLabel,
    closedReason: spec.closedReason,
  };
}

export function resolvePlayerTransportMode(character: CharacterState): TransportModeSpec {
  const isTniActive = character.track !== 'SIPIL' && character.track !== 'PENSIUN';
  // Kapten+ (rankOrder >= 9) or Perwira Jabatan Struktural gets official TNI service vehicle
  if (isTniActive && character.rankOrder >= 9 && !character.prisonState) {
    return PROVISIONAL_TRANSPORT_MODES.kendaraan_dinas;
  }

  const vehicles = (character.assets ?? []).filter((a) => a.category === 'kendaraan');
  const hasCar = vehicles.some((v) => /mobil|suv|jeep|sedan|avanza|innova/i.test(v.name) || v.valueIdr >= 90_000_000);
  if (hasCar) {
    return PROVISIONAL_TRANSPORT_MODES.mobil_pribadi;
  }
  const hasMoto = vehicles.some((v) => /motor|vespa|trail|moge/i.test(v.name) || v.valueIdr >= 10_000_000);
  if (hasMoto) {
    return PROVISIONAL_TRANSPORT_MODES.sepeda_motor;
  }
  const hasBike = vehicles.some((v) => /sepeda/i.test(v.name));
  if (hasBike) {
    return PROVISIONAL_TRANSPORT_MODES.sepeda;
  }
  return PROVISIONAL_TRANSPORT_MODES.jalan_kaki;
}

export interface TripPlan {
  toZoneId: MapZoneId;
  route: GridPoint[];
  distanceTiles: number;
  travelMinutes: number;
  fuelCostIdr: number;
  fatigueCost: number;
  durationMs: number;
  transport: TransportModeSpec;
}

export function computeTripDetails(
  from: GridPoint,
  toZoneId: MapZoneId,
  character: CharacterState
): TripPlan {
  const transport = resolvePlayerTransportMode(character);
  const route = computeMapRoute(from, toZoneId);
  let distanceTiles = 0;
  let prev = from;
  for (const wp of route) {
    distanceTiles += Math.hypot(wp.x - prev.x, wp.y - prev.y);
    prev = wp;
  }

  if (distanceTiles < 0.35) {
    return {
      toZoneId,
      route: [],
      distanceTiles: 0,
      travelMinutes: 0,
      fuelCostIdr: 0,
      fatigueCost: 0,
      durationMs: 0,
      transport,
    };
  }

  const travelMinutes = Math.max(5, Math.round(distanceTiles * transport.minutesPerTile));
  const rawAnimMs = Math.round((distanceTiles / transport.tilesPerSecond) * 1000);
  const durationMs = Math.max(
    transport.minAnimationMs,
    Math.min(transport.maxAnimationMs, rawAnimMs)
  );
  const fuelCostIdr = character.cashIdr >= transport.fuelCostIdr ? transport.fuelCostIdr : 0;
  const fatigueCost = transport.fatiguePerTrip;

  return {
    toZoneId,
    route,
    distanceTiles: Number(distanceTiles.toFixed(1)),
    travelMinutes,
    fuelCostIdr,
    fatigueCost,
    durationMs,
    transport,
  };
}

export type BubbleIconType =
  | 'barbell'
  | 'book'
  | 'paperwork'
  | 'home'
  | 'coin'
  | 'bank'
  | 'shadow'
  | 'alert';

export interface ZoneBubbleState {
  zoneId: MapZoneId;
  visible: boolean;
  iconType: BubbleIconType;
  urgent: boolean;
  badgeText?: string;
  tooltip: string;
  isOpen?: boolean;
  scheduleLabel?: string;
}

export function computeZoneBubbles(
  character: CharacterState,
  activeDispatch: SituationDispatch | null
): ZoneBubbleState[] {
  const clockDay = character.simClock?.totalDaysElapsed ?? 0;
  const currentHour = character.simClock?.hour ?? 8;
  const fatigue = Math.round(character.fatigue ?? 0);
  const paperwork = character.pendingPaperwork ?? 0;
  const pendingBill = Math.max(0, Math.round(character.pendingBillIdr ?? 0));
  const heat = Math.round(character.heat ?? 0);
  const promoCheck = checkPromotionEligibility(character);
  const ownedBizCount = (character.assets ?? []).filter((a) => a.category === 'usaha').length;
  const setoranReady =
    character.age >= 16 &&
    !character.prisonState &&
    (ownedBizCount > 0 || character.track === 'SIPIL') &&
    character.lastSetoranDay !== clockDay;
  const restUrgent = fatigue >= 60;
  const isSoldier = character.track !== 'SIPIL' && character.track !== 'PENSIUN';
  const markasUrgent =
    Boolean(character.pendingEvent) ||
    Boolean(activeDispatch) ||
    paperwork >= 3 ||
    (isSoldier && promoCheck.eligible);

  const rawBubbles: ZoneBubbleState[] = [
    {
      zoneId: 'samapta',
      visible: character.age >= 6 && !character.prisonState,
      iconType: character.age >= 15 && character.samaptaScore < 65 ? 'alert' : 'barbell',
      urgent: character.age >= 15 && character.samaptaScore < 65,
      badgeText:
        character.age >= 15
          ? `Samapta ${character.samaptaScore}`
          : 'Olahraga',
      tooltip: 'Latihan Samapta, Push-up, Lari, Renang & Menembak',
    },
    {
      zoneId: 'kampus',
      visible: character.age >= 5 && !character.prisonState,
      iconType: 'book',
      urgent: character.age >= 12 && character.age <= 18 && character.schoolGradeAvg < 72,
      badgeText:
        character.age <= 18
          ? `Rapor ${character.schoolGradeAvg}`
          : character.hasS1Degree
          ? 'Lemdik / S1'
          : 'Belajar / S1',
      tooltip: 'Belajar Taktik, Rapor Sekolah, Kuliah S1 & Kursus ALCPT/Sesko',
    },
    {
      zoneId: 'markas',
      visible: character.age >= 15,
      iconType: markasUrgent ? 'alert' : 'paperwork',
      urgent: markasUrgent,
      badgeText: character.pendingEvent || activeDispatch
        ? 'TELEGRAM!'
        : promoCheck.eligible && isSoldier
        ? 'UKP Siap'
        : paperwork > 0
        ? `${paperwork} Berkas`
        : character.track === 'SIPIL' && character.age >= 18
        ? 'Rekrutmen'
        : 'Markas',
      tooltip: 'Seleksi TNI 4 Tahap, Paraf Berkas, Sidang Kenaikan Pangkat & Operasi',
    },
    {
      zoneId: 'rumah',
      visible: true,
      iconType: restUrgent ? 'alert' : 'home',
      urgent: restUrgent,
      badgeText: restUrgent
        ? `Lelah ${fatigue}%`
        : character.lastRestDay !== clockDay && fatigue >= 20
        ? 'Istirahat'
        : 'Keluarga',
      tooltip: 'Pulang Istirahat (-Kelelahan), Makan Malam Keluarga & Renovasi Rumah',
    },
    {
      zoneId: 'bisnis',
      visible: character.age >= 14 && !character.prisonState,
      iconType: setoranReady ? 'coin' : 'coin',
      urgent: false,
      badgeText: setoranReady
        ? ownedBizCount > 0
          ? 'Setoran Siap'
          : 'Kerja Harian'
        : ownedBizCount > 0
        ? `${ownedBizCount} Usaha`
        : 'Distrik Usaha',
      tooltip: 'Tagih Setoran Harian, Atur HPP & Gaji Karyawan, Kerja Paruh Waktu',
    },
    {
      zoneId: 'bank',
      visible: character.age >= 15 && !character.prisonState,
      iconType: pendingBill > 0 ? 'alert' : 'bank',
      urgent: pendingBill > 0,
      badgeText:
        pendingBill > 0
          ? `Tagihan!`
          : (character.loans ?? []).length > 0
          ? 'Kredit & Bursa'
          : 'Bank & Bursa',
      tooltip: 'Bayar Tagihan Tgl 15, KUR/KPR/Gadai SK, Saham, Kripto, Emas & SBN',
    },
    {
      zoneId: 'bayangan',
      visible:
        character.age >= 18 ||
        Boolean(character.prisonState) ||
        Boolean(character.pendingTrial),
      iconType: heat >= 50 || Boolean(character.pendingTrial) ? 'alert' : 'shadow',
      urgent: heat >= 50 || Boolean(character.pendingTrial),
      badgeText: character.pendingTrial
        ? 'SIDANG!'
        : heat >= 50
        ? `Heat ${heat}%`
        : (character.dirtyCashIdr ?? 0) > 0
        ? 'Dana Gelap'
        : 'Bayangan',
      tooltip: 'Dermaga Gelap: Calo, Pasar Gelap, Pencucian Uang & Operasi Rahasia',
    },
  ];

  return rawBubbles.map((b) => {
    const hrs = isZoneOpenAtHour(b.zoneId, currentHour);
    return {
      ...b,
      isOpen: hrs.open,
      scheduleLabel: hrs.scheduleLabel,
    };
  });
}

export interface BuildingQuickActionResult {
  state: CharacterState;
  ok: boolean;
  message: string;
  popups: Omit<FloatingWorldPopup, 'id'>[];
}

export const HOME_RENOVATION_LEVELS = [
  { level: 0, name: 'Asrama / Kontrakan Dasar', costIdr: 0, restBonus: 0, mentalBonus: 0 },
  { level: 1, name: 'Rumah Dinas Rapi', costIdr: 25_000_000, restBonus: 6, mentalBonus: 3 },
  { level: 2, name: 'Paviliun Keluarga Asri', costIdr: 65_000_000, restBonus: 12, mentalBonus: 5 },
  { level: 3, name: 'Kediaman Utama Perwira', costIdr: 140_000_000, restBonus: 18, mentalBonus: 8 },
];

export function restAtQuarters(
  state: CharacterState,
  rng: () => number = Math.random
): BuildingQuickActionResult {
  if (!state.alive) {
    return { state, ok: false, message: 'Karakter sudah wafat.', popups: [] };
  }
  if (state.prisonState) {
    return {
      state,
      ok: false,
      message: 'Tidak dapat pulang ke asrama saat menjalani hukuman di Lapas.',
      popups: [],
    };
  }
  const dayStamp = state.simClock?.totalDaysElapsed ?? 0;
  const fatigue = Math.round(state.fatigue ?? 0);
  if (state.lastRestDay === dayStamp && fatigue < 65) {
    return {
      state,
      ok: false,
      message: 'Sudah beristirahat di rumah hari ini. Gunakan waktu untuk latihan atau tugas.',
      popups: [],
    };
  }

  const renoLevel = Math.max(0, Math.min(3, state.homeRenovationLevel ?? 0));
  const renoSpec = HOME_RENOVATION_LEVELS[renoLevel] ?? HOME_RENOVATION_LEVELS[0];
  const fatigueDrop = Math.min(fatigue, 32 + renoSpec.restBonus);
  const healthGain = fatigue >= 40 ? 6 : 3;
  const mentalGain = 3 + Math.floor(renoSpec.restBonus / 6);
  const year = state.simClock?.year ?? state.birthYear + state.age;

  const msg = `Pulang beristirahat di ${renoSpec.name} (Kelelahan -${fatigueDrop}%, Kesehatan +${healthGain}, Mental +${mentalGain}).`;

  return {
    ok: true,
    message: msg,
    popups: [
      { zoneId: 'rumah', text: `-${fatigueDrop}% Lelah`, tone: 'green' },
      { zoneId: 'rumah', text: `+${healthGain} Kesehatan`, tone: 'gold' },
    ],
    state: {
      ...state,
      lastRestDay: dayStamp,
      fatigue: clampStat(fatigue - fatigueDrop, 0, 100),
      stats: {
        ...state.stats,
        health: clampStat(state.stats.health + healthGain),
        mental: clampStat(state.stats.mental + mentalGain),
      },
      logs: [
        {
          id: `log_rest_${year}_${dayStamp}_${Math.floor(rng() * 9999)}`,
          age: state.age,
          year,
          category: 'keluarga',
          text: msg,
          deltaSummary: `Lelah -${fatigueDrop}%`,
        },
        ...state.logs,
      ],
    },
  };
}

export function renovateHomeQuarters(
  state: CharacterState,
  rng: () => number = Math.random
): BuildingQuickActionResult {
  if (!state.alive || state.prisonState) {
    return { state, ok: false, message: 'Renovasi rumah tidak tersedia saat ini.', popups: [] };
  }
  const currentLevel = Math.max(0, Math.min(3, state.homeRenovationLevel ?? 0));
  if (currentLevel >= 3) {
    return { state, ok: false, message: 'Hunian sudah mencapai tingkat Kediaman Utama maksimal.', popups: [] };
  }
  const nextSpec = HOME_RENOVATION_LEVELS[currentLevel + 1]!;
  if (state.cashIdr < nextSpec.costIdr) {
    return {
      state,
      ok: false,
      message: `Kas bersih kurang untuk renovasi ${nextSpec.name} (${formatIdr(nextSpec.costIdr)}).`,
      popups: [],
    };
  }
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const msg = `Merenovasi hunian keluarga menjadi ${nextSpec.name} (+${nextSpec.mentalBonus} Mental, pemulihan istirahat makin cepat).`;

  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      homeRenovationLevel: nextSpec.level,
      reputation: clampStat(state.reputation + 2),
      stats: {
        ...state.stats,
        mental: clampStat(state.stats.mental + nextSpec.mentalBonus),
      },
      family: state.family.map((m) =>
        m.alive ? { ...m, closeness: clampStat(m.closeness + 4) } : m
      ),
      logs: [
        {
          id: `log_reno_${year}_${Math.floor(rng() * 9999)}`,
          age: state.age,
          year,
          category: 'aset',
          text: msg,
          deltaSummary: `-${formatIdr(nextSpec.costIdr)}`,
        },
        ...state.logs,
      ],
    },
    {
      category: 'LIVING',
      fromAccount: 'Kas Pribadi',
      toAccount: `Renovasi ${nextSpec.name}`,
      deltaCashIdr: -nextSpec.costIdr,
      note: `Renovasi hunian ke ${nextSpec.name}`,
    }
  );

  return {
    ok: true,
    message: msg,
    popups: [
      { zoneId: 'rumah', text: `Hunian Lv.${nextSpec.level}`, tone: 'gold' },
      { zoneId: 'rumah', text: `+${nextSpec.mentalBonus} Mental`, tone: 'green' },
    ],
    state: ledgered,
  };
}

export function collectDailyBusinessSetoran(
  state: CharacterState,
  rng: () => number = Math.random
): BuildingQuickActionResult {
  if (!state.alive || state.prisonState) {
    return { state, ok: false, message: 'Akses niaga tidak tersedia saat ini.', popups: [] };
  }
  if (state.age < 14) {
    return { state, ok: false, message: 'Distrik usaha terbuka mulai usia 14 tahun.', popups: [] };
  }
  const dayStamp = state.simClock?.totalDaysElapsed ?? 0;
  if (state.lastSetoranDay === dayStamp) {
    return {
      state,
      ok: false,
      message: 'Setoran harian distrik usaha sudah diambil hari ini. Tunggu esok hari.',
      popups: [],
    };
  }
  const fatigue = Math.round(state.fatigue ?? 0);
  if (fatigue >= 95) {
    return {
      state,
      ok: false,
      message: 'Kelelahan kritis (95+). Pulang istirahat ke Rumah dahulu!',
      popups: [],
    };
  }

  const businesses = state.assets.filter((a) => a.category === 'usaha');
  const netBizDaily = businesses.reduce(
    (acc, b) => acc + Math.max(85_000, Math.round((b.annualIncomeIdr - b.annualCostIdr) / 36)),
    0
  );
  const hustleBonus =
    businesses.length > 0
      ? netBizDaily
      : Math.round(250_000 + state.stats.intellect * 2_500 + rng() * 150_000);

  const year = state.simClock?.year ?? state.birthYear + state.age;
  const msg =
    businesses.length > 0
      ? `Menagih setoran harian ${businesses.length} unit usaha di Distrik Niaga (+${formatIdr(hustleBonus)}).`
      : `Membantu pembukuan & logistik niaga harian di Pertokoan (+${formatIdr(hustleBonus)}).`;

  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      lastSetoranDay: dayStamp,
      fatigue: clampStat(fatigue + 8, 0, 100),
      stats: {
        ...state.stats,
        discipline: clampStat(state.stats.discipline + 1),
      },
      logs: [
        {
          id: `log_setor_${year}_${dayStamp}_${Math.floor(rng() * 9999)}`,
          age: state.age,
          year,
          category: 'aset',
          text: msg,
          deltaSummary: `+${formatIdr(hustleBonus)}`,
        },
        ...state.logs,
      ],
    },
    {
      category: 'BUSINESS',
      fromAccount: businesses.length > 0 ? 'Setoran Harian Usaha' : 'Jasa Niaga Harian',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: hustleBonus,
      note: msg,
    }
  );

  return {
    ok: true,
    message: msg,
    popups: [
      { zoneId: 'bisnis', text: `+${formatIdr(hustleBonus)}`, tone: 'gold' },
      { zoneId: 'bisnis', text: '+8% Lelah', tone: 'red' },
    ],
    state: ledgered,
  };
}
