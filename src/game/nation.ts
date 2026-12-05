import { DOMICILE_REGIONS, MACRO_CYCLE_SPECS } from './balancing';
import { CIVILIAN_CAREER_CATALOG } from './careers';
import { createInitialMacroEconomy, recordCashLedgerTransaction } from './economy';
import { clampStat, formatIdr } from './engine';
import type {
  CharacterState,
  DomicileRegionId,
  EraId,
  InTransitActivityId,
  IntercityModeId,
  IntercityTripOption,
  IntercityTripRecord,
  JobSectorId,
  LocationProfile,
  MacroPhase,
  NationalWorldState,
  RegionalCityTemplateId,
  RegionalJobOffer,
  RegionState,
  WorldNewsItem,
} from './types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

export const ALL_REGION_IDS: DomicileRegionId[] = [
  'Magelang',
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Yogyakarta',
  'Semarang',
  'Medan',
  'Makassar',
  'Balikpapan',
  'Jayapura',
  'Luar Negeri',
];

export interface RegionStaticTemplate {
  regionId: DomicileRegionId;
  regionName: string;
  islandGroup: string;
  mapCoords: { x: number; y: number };
  visualTemplate: RegionalCityTemplateId;
  basePopulation: number;
  baseEconomicIndex: number;
  baseEmploymentIndex: number;
  baseHousingPriceIndex: number;
  baseInfrastructureIndex: number;
  baseEducationIndex: number;
  baseHealthcareIndex: number;
  baseDemandIndex: number;
  weatherProfile: string;
  transportConnections: DomicileRegionId[];
  availableInstitutions: string[];
  availableEmployers: string[];
  isJavaRailConnected?: boolean;
  isOverseas?: boolean;
}

export const REGION_TEMPLATES: Record<DomicileRegionId, RegionStaticTemplate> = {
  Magelang: {
    regionId: 'Magelang',
    regionName: 'Magelang (Lembah Tidar)',
    islandGroup: 'Jawa Tengah',
    mapCoords: { x: 38, y: 69 },
    visualTemplate: 'GARRISON',
    basePopulation: 1_320_000,
    baseEconomicIndex: 86,
    baseEmploymentIndex: 82,
    baseHousingPriceIndex: 88,
    baseInfrastructureIndex: 76,
    baseEducationIndex: 84,
    baseHealthcareIndex: 78,
    baseDemandIndex: 86,
    weatherProfile: 'Sejuk Pegunungan · Kabut Pagi',
    transportConnections: ['Yogyakarta', 'Semarang', 'Bandung', 'Jakarta', 'Surabaya'],
    availableInstitutions: ['Akademi Militer Lembah Tidar', 'Kodim 0705 Magelang', 'RS Tk. II dr. Soedjono', 'SMA Taruna Nusantara'],
    availableEmployers: ['Garnisun Tidar', 'Koperasi Kartika', 'Klinik & RSUD Magelang', 'UMKM Lembah Merapi'],
    isJavaRailConnected: true,
  },
  Jakarta: {
    regionId: 'Jakarta',
    regionName: 'DKI Jakarta (Ibu Kota)',
    islandGroup: 'Jawa Barat / Khusus',
    mapCoords: { x: 28, y: 63 },
    visualTemplate: 'METRO_FINANCE',
    basePopulation: 10_680_000,
    baseEconomicIndex: 132,
    baseEmploymentIndex: 112,
    baseHousingPriceIndex: 168,
    baseInfrastructureIndex: 92,
    baseEducationIndex: 93,
    baseHealthcareIndex: 94,
    baseDemandIndex: 134,
    weatherProfile: 'Tropis Urban · Lembap Padat',
    transportConnections: ['Bandung', 'Semarang', 'Magelang', 'Surabaya', 'Medan', 'Makassar', 'Balikpapan', 'Jayapura', 'Luar Negeri'],
    availableInstitutions: ['Mabes TNI Cilangkap', 'Kementerian Keuangan & Bappenas', 'Bursa & Perbankan Nasional', 'RSUPN Dr. Cipto Mangunkusumo'],
    availableEmployers: ['PT Nusantara Mandiri Tbk', 'Bank Sentral & Komersial', 'Konsorsium Teknologi Nasional', 'Kementerian RI'],
    isJavaRailConnected: true,
  },
  Bandung: {
    regionId: 'Bandung',
    regionName: 'Bandung (Priangan)',
    islandGroup: 'Jawa Barat',
    mapCoords: { x: 31, y: 67 },
    visualTemplate: 'HIGHLAND_TECH',
    basePopulation: 2_540_000,
    baseEconomicIndex: 108,
    baseEmploymentIndex: 98,
    baseHousingPriceIndex: 116,
    baseInfrastructureIndex: 84,
    baseEducationIndex: 92,
    baseHealthcareIndex: 86,
    baseDemandIndex: 108,
    weatherProfile: 'Dataran Tinggi · Hujan Sore',
    transportConnections: ['Jakarta', 'Magelang', 'Semarang', 'Yogyakarta', 'Surabaya'],
    availableInstitutions: ['Seskoad Bandung', 'PT Pindad & Dirgantara', 'Institut Teknologi Nusantara', 'RS Hasan Sadikin'],
    availableEmployers: ['Industri Strategis Priangan', 'Studio Rekayasa Digital', 'Manufaktur Tekstil & Mesin', 'Lembaga Riset Bandung'],
    isJavaRailConnected: true,
  },
  Surabaya: {
    regionId: 'Surabaya',
    regionName: 'Surabaya (Armada Timur)',
    islandGroup: 'Jawa Timur',
    mapCoords: { x: 47, y: 68 },
    visualTemplate: 'PORT_INDUSTRY',
    basePopulation: 3_010_000,
    baseEconomicIndex: 118,
    baseEmploymentIndex: 106,
    baseHousingPriceIndex: 122,
    baseInfrastructureIndex: 88,
    baseEducationIndex: 87,
    baseHealthcareIndex: 88,
    baseDemandIndex: 118,
    weatherProfile: 'Pesisir Maritim · Angin Laut',
    transportConnections: ['Semarang', 'Yogyakarta', 'Magelang', 'Jakarta', 'Makassar', 'Balikpapan', 'Jayapura'],
    availableInstitutions: ['Koarmada II Surabaya', 'Otoritas Pelabuhan Tanjung Perak', 'PT PAL & Galangan Timur', 'RSAL Dr. Ramelan'],
    availableEmployers: ['Pelayaran Samudera Timur', 'Pabrik Logam & Konstruksi', 'Distribusi Ritel Jawa Timur', 'Galangan Kapal Nusantara'],
    isJavaRailConnected: true,
  },
  Yogyakarta: {
    regionId: 'Yogyakarta',
    regionName: 'DI Yogyakarta',
    islandGroup: 'Jawa Tengah / DIY',
    mapCoords: { x: 40, y: 72 },
    visualTemplate: 'HERITAGE_CAMPUS',
    basePopulation: 1_960_000,
    baseEconomicIndex: 94,
    baseEmploymentIndex: 91,
    baseHousingPriceIndex: 92,
    baseInfrastructureIndex: 81,
    baseEducationIndex: 96,
    baseHealthcareIndex: 87,
    baseDemandIndex: 96,
    weatherProfile: 'Tropis Hangat · Kondusif Belajar',
    transportConnections: ['Magelang', 'Semarang', 'Bandung', 'Jakarta', 'Surabaya'],
    availableInstitutions: ['Lanud Adisutjipto / AAU', 'Universitas Nasional Merdeka', 'RSUP Dr. Sardjito', 'Pusat Kebudayaan & Pariwisata'],
    availableEmployers: ['Akademi Pendidikan DIY', 'Koperasi Wisata & Kriya', 'Klinik Riset Medis', 'Lembaga Konsultan Daerah'],
    isJavaRailConnected: true,
  },
  Semarang: {
    regionId: 'Semarang',
    regionName: 'Semarang (Pesisir Jateng)',
    islandGroup: 'Jawa Tengah',
    mapCoords: { x: 41, y: 65 },
    visualTemplate: 'PORT_INDUSTRY',
    basePopulation: 1_780_000,
    baseEconomicIndex: 102,
    baseEmploymentIndex: 97,
    baseHousingPriceIndex: 98,
    baseInfrastructureIndex: 83,
    baseEducationIndex: 83,
    baseHealthcareIndex: 82,
    baseDemandIndex: 101,
    weatherProfile: 'Pesisir Utara · Lembap Hangat',
    transportConnections: ['Magelang', 'Yogyakarta', 'Jakarta', 'Bandung', 'Surabaya', 'Balikpapan'],
    availableInstitutions: ['Kodam IV/Diponegoro', 'Pelabuhan Tanjung Emas', 'Kawasan Industri Kendal-Semarang', 'RSUP Dr. Kariadi'],
    availableEmployers: ['Logistik Pantura Jaya', 'Pabrik Komponen Jateng', 'Pemprov Jawa Tengah', 'Grup Dagang Semarang'],
    isJavaRailConnected: true,
  },
  Medan: {
    regionId: 'Medan',
    regionName: 'Medan (Bukit Barisan)',
    islandGroup: 'Sumatera',
    mapCoords: { x: 16, y: 31 },
    visualTemplate: 'PORT_INDUSTRY',
    basePopulation: 2_490_000,
    baseEconomicIndex: 104,
    baseEmploymentIndex: 96,
    baseHousingPriceIndex: 105,
    baseInfrastructureIndex: 79,
    baseEducationIndex: 81,
    baseHealthcareIndex: 80,
    baseDemandIndex: 104,
    weatherProfile: 'Hujan Tropis Sumatera',
    transportConnections: ['Jakarta', 'Surabaya', 'Balikpapan'],
    availableInstitutions: ['Kodam I/Bukit Barisan', 'Pelabuhan Belawan', 'BUMN Perkebunan Nusantara', 'RSUP H. Adam Malik'],
    availableEmployers: ['Agribisnis Deli Makmur', 'Ekspor Kargo Sumatera', 'Bank Regional Sumatera', 'Kontraktor Infrastruktur'],
  },
  Makassar: {
    regionId: 'Makassar',
    regionName: 'Makassar (Gerbang Timur)',
    islandGroup: 'Sulawesi',
    mapCoords: { x: 60, y: 58 },
    visualTemplate: 'ENERGY_COAST',
    basePopulation: 1_510_000,
    baseEconomicIndex: 100,
    baseEmploymentIndex: 94,
    baseHousingPriceIndex: 102,
    baseInfrastructureIndex: 78,
    baseEducationIndex: 82,
    baseHealthcareIndex: 79,
    baseDemandIndex: 99,
    weatherProfile: 'Maritim Hangat · Angin Timur',
    transportConnections: ['Surabaya', 'Jakarta', 'Balikpapan', 'Jayapura'],
    availableInstitutions: ['Kodam XIV/Hasanuddin', 'Makassar New Port', 'Universitas Indonesia Timur', 'RSUP Dr. Wahidin'],
    availableEmployers: ['Pelayaran & Perikanan Timur', 'Distribusi Pangan Sulawesi', 'BUMN Pelabuhan Timur', 'Firma Hukum & Dagang'],
  },
  Balikpapan: {
    regionId: 'Balikpapan',
    regionName: 'Balikpapan (Koridor IKN)',
    islandGroup: 'Kalimantan',
    mapCoords: { x: 54, y: 44 },
    visualTemplate: 'ENERGY_COAST',
    basePopulation: 940_000,
    baseEconomicIndex: 120,
    baseEmploymentIndex: 109,
    baseHousingPriceIndex: 132,
    baseInfrastructureIndex: 85,
    baseEducationIndex: 79,
    baseHealthcareIndex: 81,
    baseDemandIndex: 116,
    weatherProfile: 'Hujan Khatulistiwa · Lembap',
    transportConnections: ['Jakarta', 'Surabaya', 'Semarang', 'Makassar', 'Medan'],
    availableInstitutions: ['Kodam VI/Mulawarman', 'Otorita Pembangunan Koridor IKN', 'Kilang & Logistik Energi', 'RSUD Kanujoso'],
    availableEmployers: ['Konstruksi & Infrastruktur IKN', 'Energi Kalimantan Mandiri', 'Logistik Alat Berat', 'Kantor Proyek Nasional'],
  },
  Jayapura: {
    regionId: 'Jayapura',
    regionName: 'Jayapura (Garis Depan Timur)',
    islandGroup: 'Papua',
    mapCoords: { x: 89, y: 52 },
    visualTemplate: 'FRONTIER',
    basePopulation: 430_000,
    baseEconomicIndex: 92,
    baseEmploymentIndex: 84,
    baseHousingPriceIndex: 126,
    baseInfrastructureIndex: 66,
    baseEducationIndex: 71,
    baseHealthcareIndex: 70,
    baseDemandIndex: 89,
    weatherProfile: 'Tropis Pasifik · Curah Hujan Tinggi',
    transportConnections: ['Makassar', 'Surabaya', 'Jakarta'],
    availableInstitutions: ['Kodam XVII/Cenderawasih', 'Satgas Pengamanan Perbatasan', 'RSUD Jayapura', 'Pemprov Papua'],
    availableEmployers: ['Kargo Udara Perintis', 'Kontraktor Jalan Trans', 'Pelayanan Kesehatan Publik', 'Koperasi Pangan Timur'],
  },
  'Luar Negeri': {
    regionId: 'Luar Negeri',
    regionName: 'Penugasan / Karier Luar Negeri',
    islandGroup: 'Internasional (Atase / Ekspatriat)',
    mapCoords: { x: 10, y: 14 },
    visualTemplate: 'METRO_FINANCE',
    basePopulation: 5_000_000,
    baseEconomicIndex: 142,
    baseEmploymentIndex: 114,
    baseHousingPriceIndex: 175,
    baseInfrastructureIndex: 96,
    baseEducationIndex: 96,
    baseHealthcareIndex: 95,
    baseDemandIndex: 138,
    weatherProfile: 'Empat Musim / Hub Internasional',
    transportConnections: ['Jakarta', 'Luar Negeri'],
    availableInstitutions: ['KBRI / Atase Pertahanan', 'Misi Perdamaian PBB', 'Korporasi Multinasional', 'Universitas Riset Global'],
    availableEmployers: ['Konsorsium Global Asia-Pasifik', 'Lembaga Keuangan Internasional', 'Atase & Misi Diplomatik', 'Riset Teknologi Maju'],
    isOverseas: true,
  },
};

export function resolveEraForYear(year: number): {
  era: EraId;
  label: string;
  techMult: number;
  costMult: number;
} {
  if (year <= 2015) {
    return { era: 'TRADITIONAL_TRANSITION', label: 'Era Transisi Tradisional (Pra-2016)', techMult: 0.88, costMult: 0.94 };
  }
  if (year <= 2027) {
    return { era: 'DIGITAL_EXPANSION', label: 'Era Ekspansi Digital (2016–2027)', techMult: 1.0, costMult: 1.0 };
  }
  if (year <= 2040) {
    return { era: 'ADVANCED_TECHNOLOGY', label: 'Era Teknologi Maju & Automasi (2028–2040)', techMult: 1.15, costMult: 1.08 };
  }
  return { era: 'FUTURE_SOCIETY', label: 'Era Masyarakat Masa Depan (2041+)', techMult: 1.32, costMult: 1.16 };
}

export function buildRegionState(regionId: DomicileRegionId, day = 0): RegionState {
  const tpl = REGION_TEMPLATES[regionId];
  const dom = DOMICILE_REGIONS[regionId];
  return {
    regionId,
    regionName: tpl.regionName,
    islandGroup: tpl.islandGroup,
    mapCoords: { ...tpl.mapCoords },
    visualTemplate: tpl.visualTemplate,
    population: tpl.basePopulation,
    economicIndex: tpl.baseEconomicIndex,
    employmentIndex: tpl.baseEmploymentIndex,
    costOfLivingIndex: Math.round(dom.costOfLivingMult * 100),
    housingPriceIndex: tpl.baseHousingPriceIndex,
    infrastructureIndex: tpl.baseInfrastructureIndex,
    educationIndex: tpl.baseEducationIndex,
    healthcareIndex: tpl.baseHealthcareIndex,
    businessDemandIndex: tpl.baseDemandIndex,
    availableInstitutions: [...tpl.availableInstitutions],
    availableEmployers: [...tpl.availableEmployers],
    regionalEvents: [],
    weatherProfile: tpl.weatherProfile,
    transportConnections: [...tpl.transportConnections],
    activeEconomicCycle: 'EXPANSION',
    visitedCount: regionId === 'Magelang' ? 1 : 0,
    lastUpdatedDay: day,
  };
}

export function createInitialNationalWorld(
  activeRegionId: DomicileRegionId = 'Magelang',
  year = 2025
): NationalWorldState {
  const eraInfo = resolveEraForYear(year);
  const regions = {} as Record<DomicileRegionId, RegionState>;
  let gdpSum = 0;
  for (const id of ALL_REGION_IDS) {
    const r = buildRegionState(id, 0);
    if (id === activeRegionId) r.visitedCount = Math.max(1, r.visitedCount);
    regions[id] = r;
    gdpSum += r.economicIndex;
  }
  return {
    era: eraInfo.era,
    eraLabel: eraInfo.label,
    nationalGdpIndex: Math.round(gdpSum / ALL_REGION_IDS.length),
    activeRegionId,
    regions,
    lastMacroNewsDay: 0,
  };
}

export function ensureNationalWorld(state: CharacterState): NationalWorldState {
  const currentDom = state.domicile ?? 'Magelang';
  const year = state.simClock?.year ?? state.birthYear + state.age;
  if (state.nationalWorld && state.nationalWorld.regions && state.nationalWorld.regions.Magelang) {
    return state.nationalWorld;
  }
  return createInitialNationalWorld(currentDom, year);
}

export function ensureLocationProfile(state: CharacterState): LocationProfile {
  if (state.locationProfile && state.locationProfile.currentLocation) {
    return state.locationProfile;
  }
  const dom = state.domicile ?? 'Magelang';
  return {
    currentLocation: dom,
    primaryResidence: dom,
    familyResidence: dom,
    workplaceRegion: dom,
  };
}

export function pushWorldNewsItem(
  existing: WorldNewsItem[] | undefined,
  item: WorldNewsItem
): WorldNewsItem[] {
  const prev = existing ?? [];
  return [item, ...prev].slice(0, 40);
}

export function advanceRegionsMonthly(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; notes: string[] } {
  const world = ensureNationalWorld(state);
  const macro = state.macroEconomy ?? createInitialMacroEconomy();
  const macroSpec = MACRO_CYCLE_SPECS[macro.phase] ?? MACRO_CYCLE_SPECS.EXPANSION;
  const clock = state.simClock;
  const day = clock?.totalDaysElapsed ?? 0;
  const year = clock?.year ?? state.birthYear + state.age;
  const month = clock?.month ?? 1;
  const eraInfo = resolveEraForYear(year);
  const dateLabel = `${String(clock?.day ?? 1).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;

  const nextRegions = { ...world.regions };
  let gdpSum = 0;
  const notes: string[] = [];
  let nextNews = state.worldNews ?? [];

  for (const id of ALL_REGION_IDS) {
    const reg = world.regions[id] ?? buildRegionState(id, day);
    const tpl = REGION_TEMPLATES[id];
    const econDrift = (macro.gdpGrowthPct * 0.22 + (rng() - 0.48) * 2.4) * (id === 'Balikpapan' ? 1.15 : 1);
    const nextEcon = Math.round(clamp(reg.economicIndex + econDrift, 55, 160));
    const nextEmp = Math.round(clamp(tpl.baseEmploymentIndex + (nextEcon - tpl.baseEconomicIndex) * 0.65 + (rng() - 0.5) * 2.5, 45, 140));
    const nextDemand = Math.round(clamp(tpl.baseDemandIndex * macroSpec.consumerDemandIdx * (0.95 + rng() * 0.1), 58, 160));
    const housingDrift = macroSpec.propertyAppreciationAnnual / 12 + (rng() - 0.45) * 0.004;
    const nextHousing = Math.round(clamp(reg.housingPriceIndex * (1 + housingDrift), 68, 220));
    const nextCost = Math.round(clamp(reg.costOfLivingIndex * (1 + (macro.inflationPct / 100) / 24), 75, 195));
    const popGrowth = Math.round(reg.population * (0.0008 + (nextEcon > 110 ? 0.0004 : 0)));

    let regionalEvents = [...reg.regionalEvents];
    let cycle: MacroPhase = macro.phase;
    if (rng() < 0.08) {
      cycle = rng() < 0.5 ? macro.phase : macroSpec.nextPhase;
    }

    if (rng() < 0.05 && nextNews.length < 40) {
      const eventTypes: { cat: WorldNewsItem['category']; headline: string; impact: string }[] = [
        {
          cat: 'EKONOMI',
          headline: `Aktivitas Investasi ${reg.regionName} Menggeliat`,
          impact: `Permintaan pasar lokal ${nextDemand} · Peluang usaha meningkat.`,
        },
        {
          cat: 'INFRASTRUKTUR',
          headline: `Peningkatan Koridor Transportasi Menuju ${id}`,
          impact: `Indeks infrastruktur ${reg.infrastructureIndex} menopang distribusi regional.`,
        },
        {
          cat: 'KETENAGAKERJAAN',
          headline: `Bursa Kerja ${id} Membuka Lowongan Sektor Strategis`,
          impact: `Indeks serapan kerja di angka ${nextEmp}.`,
        },
        {
          cat: 'TEKNOLOGI',
          headline: `Adopsi Teknologi ${eraInfo.label} di ${id}`,
          impact: `Produktivitas sektor teknologi & jasa profesional naik.`,
        },
      ];
      const ev = eventTypes[Math.floor(rng() * eventTypes.length)]!;
      regionalEvents = [ev.headline, ...regionalEvents].slice(0, 5);
      nextNews = pushWorldNewsItem(nextNews, {
        id: `news_${year}_${month}_${id}_${Math.floor(rng() * 9999)}`,
        day,
        dateLabel,
        regionId: id,
        category: ev.cat,
        headline: ev.headline,
        summary: `${ev.headline} seiring perkembangan ekonomi regional (${macroSpec.label}).`,
        impactSummary: ev.impact,
      });
    }

    nextRegions[id] = {
      ...reg,
      population: reg.population + popGrowth,
      economicIndex: nextEcon,
      employmentIndex: nextEmp,
      costOfLivingIndex: nextCost,
      housingPriceIndex: nextHousing,
      businessDemandIndex: nextDemand,
      activeEconomicCycle: cycle,
      regionalEvents,
      lastUpdatedDay: day,
    };
    gdpSum += nextEcon;
  }

  // Monthly national headline
  if (month % 2 === 1 && year > 0) {
    const headline = `${eraInfo.label}: PDB Nasional ${macro.gdpGrowthPct.toFixed(1)}% (${macroSpec.label})`;
    nextNews = pushWorldNewsItem(nextNews, {
      id: `news_nat_${year}_${month}`,
      day,
      dateLabel,
      regionId: 'NASIONAL',
      category: 'EKONOMI',
      headline,
      summary: `Inflasi tahunan tercatat ${macro.inflationPct.toFixed(1)}% dengan suku bunga acuan ${macro.interestRatePct.toFixed(2)}%.`,
      impactSummary: `Sentimen pasar ${macro.marketSentiment >= 0 ? 'positif' : 'waspada'} · Permintaan ${macro.consumerDemandIdx.toFixed(2)}x.`,
    });
  }

  const prevEra = world.era;
  if (prevEra !== eraInfo.era) {
    notes.push(`Memasuki ${eraInfo.label}! Teknologi & biaya hidup bertransformasi.`);
    nextNews = pushWorldNewsItem(nextNews, {
      id: `news_era_${year}_${eraInfo.era}`,
      day,
      dateLabel,
      regionId: 'NASIONAL',
      category: 'TEKNOLOGI',
      headline: `Transisi Sejarah: ${eraInfo.label}`,
      summary: 'Masyarakat dan industri nasional beradaptasi menuju struktur ekonomi baru.',
      impactSummary: `Pengali produktivitas teknologi ${eraInfo.techMult.toFixed(2)}x.`,
    });
  }

  return {
    state: {
      ...state,
      nationalWorld: {
        ...world,
        era: eraInfo.era,
        eraLabel: eraInfo.label,
        nationalGdpIndex: Math.round(gdpSum / ALL_REGION_IDS.length),
        activeRegionId: state.locationProfile?.currentLocation ?? state.domicile ?? world.activeRegionId,
        regions: nextRegions,
        lastMacroNewsDay: day,
      },
      worldNews: nextNews,
    },
    notes,
  };
}

function estimateRegionDistanceKm(a: DomicileRegionId, b: DomicileRegionId): number {
  if (a === b) return 0;
  const ca = REGION_TEMPLATES[a].mapCoords;
  const cb = REGION_TEMPLATES[b].mapCoords;
  const raw = Math.hypot(ca.x - cb.x, ca.y - cb.y);
  if (a === 'Luar Negeri' || b === 'Luar Negeri') return 2600;
  return Math.max(45, Math.round(raw * 36));
}

export function getIntercityTripOptions(
  state: CharacterState,
  destination: DomicileRegionId
): IntercityTripOption[] {
  const loc = ensureLocationProfile(state);
  const origin = loc.currentLocation;
  const originTpl = REGION_TEMPLATES[origin];
  const destTpl = REGION_TEMPLATES[destination];
  const distKm = estimateRegionDistanceKm(origin, destination);
  const bothJavaRail = Boolean(originTpl.isJavaRailConnected && destTpl.isJavaRailConnected);
  const overseasTrip = Boolean(originTpl.isOverseas || destTpl.isOverseas);
  const sameIslandLand =
    !overseasTrip &&
    ((originTpl.islandGroup.includes('Jawa') && destTpl.islandGroup.includes('Jawa')));
  const ownsMotorOrCar =
    (state.vehicles ?? []).length > 0 ||
    (state.assets ?? []).some((a) => a.category === 'kendaraan');
  const isActiveTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const sameRegion = origin === destination;

  const modes: IntercityModeId[] = [
    'KENDARAAN_PRIBADI',
    'BUS_ANTARKOTA',
    'KERETA_API',
    'KAPAL_PENUMPANG',
    'PESAWAT',
    'DINAS_MILITER',
  ];

  return modes.map((mode) => {
    if (sameRegion) {
      return {
        mode,
        label: mode,
        origin,
        destination,
        departureHour: 8,
        durationHours: 0,
        fareIdr: 0,
        baggageCapacityKg: 0,
        comfortScore: 100,
        fatigueDelta: 0,
        delayRiskPct: 0,
        available: false,
        unavailableReason: 'Anda sudah berada di wilayah ini.',
      };
    }

    if (mode === 'KENDARAAN_PRIBADI') {
      const avail = sameIslandLand && ownsMotorOrCar;
      const hours = Math.max(1.5, Number((distKm / 62).toFixed(1)));
      const fuel = Math.round(distKm * 1_150);
      return {
        mode,
        label: 'Kendaraan Pribadi',
        origin,
        destination,
        departureHour: 6,
        durationHours: hours,
        fareIdr: fuel,
        baggageCapacityKg: 60,
        comfortScore: 76,
        fatigueDelta: Math.min(18, Math.round(hours * 2.2)),
        delayRiskPct: 12,
        available: avail,
        unavailableReason: !sameIslandLand
          ? 'Membutuhkan rute darat antarkota di Pulau Jawa.'
          : !ownsMotorOrCar
          ? 'Belum memiliki kendaraan pribadi.'
          : undefined,
      };
    }

    if (mode === 'BUS_ANTARKOTA') {
      const avail = sameIslandLand;
      const hours = Math.max(2, Number((distKm / 52).toFixed(1)));
      const fare = Math.max(85_000, Math.round(distKm * 720));
      return {
        mode,
        label: 'Bus Eksekutif Antarkota',
        origin,
        destination,
        departureHour: 7,
        durationHours: hours,
        fareIdr: fare,
        baggageCapacityKg: 25,
        comfortScore: 58,
        fatigueDelta: Math.min(20, Math.round(hours * 2.4)),
        delayRiskPct: 18,
        available: avail,
        unavailableReason: avail ? undefined : 'Rute lintas pulau memerlukan kapal atau pesawat.',
      };
    }

    if (mode === 'KERETA_API') {
      const avail = bothJavaRail;
      const hours = Math.max(1.2, Number((distKm / 78).toFixed(1)));
      const fare = Math.max(120_000, Math.round(distKm * 980));
      return {
        mode,
        label: 'Kereta Api Ekspres',
        origin,
        destination,
        departureHour: 8,
        durationHours: hours,
        fareIdr: fare,
        baggageCapacityKg: 35,
        comfortScore: 84,
        fatigueDelta: Math.min(10, Math.round(hours * 1.1)),
        delayRiskPct: 4,
        available: avail,
        unavailableReason: avail ? undefined : 'Jalur rel belum menjangkau rute ini.',
      };
    }

    if (mode === 'KAPAL_PENUMPANG') {
      const seaCapable =
        !overseasTrip &&
        ['Jakarta', 'Semarang', 'Surabaya', 'Medan', 'Makassar', 'Balikpapan', 'Jayapura'].includes(origin) &&
        ['Jakarta', 'Semarang', 'Surabaya', 'Medan', 'Makassar', 'Balikpapan', 'Jayapura'].includes(destination);
      const hours = Math.max(14, Number((distKm / 34).toFixed(1)));
      const fare = Math.max(220_000, Math.round(distKm * 520));
      return {
        mode,
        label: 'Kapal Penumpang Pelni',
        origin,
        destination,
        departureHour: 10,
        durationHours: hours,
        fareIdr: fare,
        baggageCapacityKg: 70,
        comfortScore: 62,
        fatigueDelta: 12,
        delayRiskPct: 15,
        available: seaCapable,
        unavailableReason: seaCapable ? undefined : 'Hanya melayani rute pelabuhan utama Nusantara.',
      };
    }

    if (mode === 'PESAWAT') {
      const hasAirport = origin !== 'Magelang' || distKm > 250; // allow commercial flight from nearest hub/airport
      const hours = overseasTrip ? 7.5 : Math.max(1.1, Number((distKm / 620 + 1.2).toFixed(1)));
      const fare = overseasTrip ? 6_800_000 : Math.max(680_000, Math.round(distKm * 1_650));
      return {
        mode,
        label: overseasTrip ? 'Penerbangan Internasional' : 'Pesawat Komersial',
        origin,
        destination,
        departureHour: 9,
        durationHours: hours,
        fareIdr: fare,
        baggageCapacityKg: 30,
        comfortScore: 88,
        fatigueDelta: 4,
        delayRiskPct: 9,
        available: hasAirport,
      };
    }

    // DINAS_MILITER
    const avail = isActiveTni && state.rankOrder >= 2;
    const hours = overseasTrip ? 8 : Math.max(1.2, Number((distKm / 480 + 0.8).toFixed(1)));
    return {
      mode,
      label: 'Angkutan Dinas TNI (Hercules / Kendaraan Dinas)',
      origin,
      destination,
      departureHour: 6,
      durationHours: hours,
      fareIdr: 0,
      baggageCapacityKg: 50,
      comfortScore: 72,
      fatigueDelta: 6,
      delayRiskPct: 7,
      available: avail,
      unavailableReason: avail ? undefined : 'Khusus prajurit TNI aktif (Kopda+ / Perwira).',
    };
  });
}

export function executeIntercityTravel(
  state: CharacterState,
  option: IntercityTripOption,
  activity: InTransitActivityId = 'ISTIRAHAT',
  purpose: IntercityTripRecord['purpose'] = 'KUNJUNGAN',
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string; delayedHours: number } {
  if (!state.alive) return { state, ok: false, message: 'Karakter sudah wafat.', delayedHours: 0 };
  if (state.prisonState) return { state, ok: false, message: 'Tidak dapat bepergian saat berada dalam tahanan.', delayedHours: 0 };
  if (!option.available) {
    return { state, ok: false, message: option.unavailableReason ?? 'Moda perjalanan tidak tersedia.', delayedHours: 0 };
  }
  if (state.cashIdr < option.fareIdr) {
    return { state, ok: false, message: `Kas tidak cukup untuk tiket ${option.label} (${formatIdr(option.fareIdr)}).`, delayedHours: 0 };
  }

  const loc = ensureLocationProfile(state);
  const world = ensureNationalWorld(state);
  const clock = state.simClock;
  const year = clock?.year ?? state.birthYear + state.age;
  const dateLabel = clock
    ? `${String(clock.day).padStart(2, '0')}/${String(clock.month).padStart(2, '0')}/${year}`
    : `${year}`;

  const delayedHours = rng() * 100 < option.delayRiskPct ? Math.max(1, Math.round(1 + rng() * 2)) : 0;
  let nextState = state;

  if (option.fareIdr > 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'LIVING',
      fromAccount: 'Kas Pribadi',
      toAccount: `Transportasi (${option.label})`,
      deltaCashIdr: -option.fareIdr,
      note: `Perjalanan ${option.origin} → ${option.destination} (${option.label})`,
    });
  }

  let fatigueDelta = option.fatigueDelta + (delayedHours > 0 ? 3 : 0);
  let intellectDelta = 0;
  let disciplineDelta = 0;
  let mentalDelta = 0;
  let closenessDelta = 0;
  let paperworkSolved = 0;

  if (activity === 'ISTIRAHAT') {
    fatigueDelta -= 8;
    mentalDelta += 1;
  } else if (activity === 'MEMBACA') {
    intellectDelta += 1;
  } else if (activity === 'HUBUNGI_KELUARGA') {
    closenessDelta += 3;
    mentalDelta += 2;
  } else if (activity === 'TINJAU_DOKUMEN') {
    disciplineDelta += 1;
    paperworkSolved = Math.min(2, nextState.pendingPaperwork ?? 0);
  } else if (activity === 'RENCANAKAN_AGENDA') {
    mentalDelta += 2;
  }

  const destRegion = world.regions[option.destination] ?? buildRegionState(option.destination, clock?.totalDaysElapsed ?? 0);
  const updatedRegion: RegionState = {
    ...destRegion,
    visitedCount: destRegion.visitedCount + 1,
  };

  const tripRecord: IntercityTripRecord = {
    id: `trip_${year}_${clock?.totalDaysElapsed ?? 0}_${Math.floor(rng() * 9999)}`,
    dateLabel,
    origin: option.origin,
    destination: option.destination,
    mode: option.mode,
    fareIdr: option.fareIdr,
    durationHours: option.durationHours,
    delayedHours,
    activity,
    purpose,
  };

  // Update vehicle mileage if using personal vehicle
  const distKm = estimateRegionDistanceKm(option.origin, option.destination);
  const updatedVehicles =
    option.mode === 'KENDARAAN_PRIBADI' && (nextState.vehicles ?? []).length > 0
      ? (nextState.vehicles ?? []).map((v, i) =>
          i === 0
            ? {
                ...v,
                mileageKm: v.mileageKm + distKm,
                conditionPct: clamp(Math.round(v.conditionPct - Math.max(1, distKm / 260)), 15, 100),
              }
            : v
        )
      : nextState.vehicles;

  const updatedFamily =
    closenessDelta > 0
      ? nextState.family.map((m) =>
          m.alive ? { ...m, closeness: clampStat(m.closeness + closenessDelta) } : m
        )
      : nextState.family;

  nextState = {
    ...nextState,
    locationProfile: {
      ...loc,
      currentLocation: option.destination,
    },
    nationalWorld: {
      ...world,
      activeRegionId: option.destination,
      regions: {
        ...world.regions,
        [option.destination]: updatedRegion,
      },
    },
    fatigue: clampStat((nextState.fatigue ?? 0) + fatigueDelta, 0, 100),
    pendingPaperwork: Math.max(0, (nextState.pendingPaperwork ?? 0) - paperworkSolved),
    stats: {
      ...nextState.stats,
      intellect: clampStat(nextState.stats.intellect + intellectDelta),
      discipline: clampStat(nextState.stats.discipline + disciplineDelta),
      mental: clampStat(nextState.stats.mental + mentalDelta),
    },
    family: updatedFamily,
    vehicles: updatedVehicles,
    travelHistory: [tripRecord, ...(nextState.travelHistory ?? [])].slice(0, 25),
    logs: [
      {
        id: `log_travel_${year}_${Math.floor(rng() * 99999)}`,
        age: nextState.age,
        year,
        category: 'kehidupan',
        text: `Tiba di ${option.destination} dari ${option.origin} naik ${option.label} (${option.durationHours}j${delayedHours > 0 ? `, tunda ${delayedHours}j` : ''}).`,
        deltaSummary: option.fareIdr > 0 ? `-${formatIdr(option.fareIdr)}` : 'Dinas Gratis',
      },
      ...nextState.logs,
    ],
  };

  return {
    ok: true,
    state: nextState,
    delayedHours,
    message: `Perjalanan ${option.origin} → ${option.destination} (${option.label}) selesai.${delayedHours > 0 ? ` Terjadi keterlambatan ${delayedHours} jam.` : ''}`,
  };
}

export interface RelocationPreview {
  origin: DomicileRegionId;
  destination: DomicileRegionId;
  movingCostIdr: number;
  costOfLivingDeltaPct: number;
  salaryMultDeltaPct: number;
  housingIndexDeltaPct: number;
  spouseWarning: string | null;
  childrenSchoolWarning: string | null;
  feasible: boolean;
  reason?: string;
}

export function previewRelocationImpact(
  state: CharacterState,
  targetRegion: DomicileRegionId
): RelocationPreview {
  const origin = state.domicile ?? 'Magelang';
  const curDom = DOMICILE_REGIONS[origin];
  const tgtDom = DOMICILE_REGIONS[targetRegion];
  const world = ensureNationalWorld(state);
  const curReg = world.regions[origin] ?? buildRegionState(origin);
  const tgtReg = world.regions[targetRegion] ?? buildRegionState(targetRegion);

  const movingCostIdr = targetRegion === 'Luar Negeri' ? 14_500_000 : origin === 'Luar Negeri' ? 10_000_000 : 3_200_000;
  const costOfLivingDeltaPct = Math.round(((tgtDom.costOfLivingMult - curDom.costOfLivingMult) / curDom.costOfLivingMult) * 100);
  const salaryMultDeltaPct = Math.round(((tgtDom.salaryMult - curDom.salaryMult) / curDom.salaryMult) * 100);
  const housingIndexDeltaPct = Math.round(((tgtReg.housingPriceIndex - curReg.housingPriceIndex) / Math.max(1, curReg.housingPriceIndex)) * 100);

  const spouse = state.family.find((m) => m.alive && m.relation === 'Pasangan' && m.trait.includes('Menikah'));
  const schoolKids = state.family.filter((m) => m.alive && m.relation === 'Anak' && m.age >= 6 && m.age <= 18);

  const spouseWarning = spouse
    ? `Pasangan (${spouse.occupation}) berisiko menyesuaikan karier atau berjauhan sementara (LDM) jika tidak pindah bersama.`
    : null;
  const childrenSchoolWarning =
    schoolKids.length > 0
      ? `${schoolKids.length} anak usia sekolah perlu penyesuaian sekolah baru di ${targetRegion}.`
      : null;

  const feasible = !state.prisonState && origin !== targetRegion && state.cashIdr >= movingCostIdr;
  const reason = state.prisonState
    ? 'Tidak bisa relokasi selama masa tahanan.'
    : origin === targetRegion
    ? 'Sudah berdomisili di wilayah ini.'
    : state.cashIdr < movingCostIdr
    ? `Butuh kas minimal ${formatIdr(movingCostIdr)} untuk biaya pindahan.`
    : undefined;

  return {
    origin,
    destination: targetRegion,
    movingCostIdr,
    costOfLivingDeltaPct,
    salaryMultDeltaPct,
    housingIndexDeltaPct,
    spouseWarning,
    childrenSchoolWarning,
    feasible,
    reason,
  };
}

export function executeRelocation(
  state: CharacterState,
  targetRegion: DomicileRegionId,
  moveFamilyTogether: boolean,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const preview = previewRelocationImpact(state, targetRegion);
  if (!preview.feasible) {
    return { state, ok: false, message: preview.reason ?? 'Relokasi tidak dapat dilakukan.' };
  }

  const world = ensureNationalWorld(state);
  const loc = ensureLocationProfile(state);
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const day = state.simClock?.totalDaysElapsed ?? 0;

  let nextState = recordCashLedgerTransaction(state, {
    category: 'LIVING',
    fromAccount: 'Kas Pribadi',
    toAccount: `Relokasi Keluarga (${targetRegion})`,
    deltaCashIdr: -preview.movingCostIdr,
    note: `Biaya relokasi permanen ke ${targetRegion} (${moveFamilyTogether ? 'Keluarga ikut' : 'Komuter/Terpisah'})`,
  });

  // Update family dual-career / harmony effect
  const updatedFamily = nextState.family.map((m) => {
    if (!m.alive) return m;
    if (m.relation === 'Pasangan') {
      if (moveFamilyTogether) {
        return {
          ...m,
          closeness: clampStat(m.closeness - 2),
          careerTitle: m.careerTitle ? `${m.careerTitle} (Transisi ${targetRegion})` : m.careerTitle,
        };
      }
      return {
        ...m,
        closeness: clampStat(m.closeness - 7),
      };
    }
    if (m.relation === 'Anak' && m.age >= 6 && m.age <= 18 && moveFamilyTogether) {
      return {
        ...m,
        educationStatus: `Sekolah di ${targetRegion}`,
        closeness: clampStat(m.closeness - 1),
      };
    }
    return m;
  });

  const targetRegState = world.regions[targetRegion] ?? buildRegionState(targetRegion, day);
  const nextWorld: NationalWorldState = {
    ...world,
    activeRegionId: targetRegion,
    regions: {
      ...world.regions,
      [targetRegion]: {
        ...targetRegState,
        visitedCount: targetRegState.visitedCount + 1,
      },
    },
  };

  const nextLoc: LocationProfile = {
    ...loc,
    currentLocation: targetRegion,
    primaryResidence: targetRegion,
    familyResidence: moveFamilyTogether ? targetRegion : loc.familyResidence,
    workplaceRegion: targetRegion,
  };

  nextState = {
    ...nextState,
    domicile: targetRegion,
    locationProfile: nextLoc,
    nationalWorld: nextWorld,
    family: updatedFamily,
    worldNews: pushWorldNewsItem(nextState.worldNews, {
      id: `news_reloc_${year}_${day}`,
      day,
      dateLabel: `${String(nextState.simClock?.day ?? 1).padStart(2, '0')}/${String(nextState.simClock?.month ?? 1).padStart(2, '0')}/${year}`,
      regionId: targetRegion,
      category: 'SOSIAL',
      headline: `Mobilitas Penduduk: Keluarga ${nextState.familyName} Menetap di ${targetRegion}`,
      summary: moveFamilyTogether
        ? `Seluruh keluarga pindah menetap ke ${targetRegion}.`
        : `Penempatan baru di ${targetRegion}; keluarga tetap di ${loc.familyResidence}.`,
      impactSummary: `Biaya hidup ${preview.costOfLivingDeltaPct >= 0 ? '+' : ''}${preview.costOfLivingDeltaPct}% · Gaji wilayah ${preview.salaryMultDeltaPct >= 0 ? '+' : ''}${preview.salaryMultDeltaPct}%.`,
    }),
    logs: [
      {
        id: `log_reloc_${year}_${day}_${Math.floor(rng() * 9999)}`,
        age: nextState.age,
        year,
        category: 'keluarga',
        text: `Relokasi ke ${DOMICILE_REGIONS[targetRegion].label} (${moveFamilyTogether ? 'keluarga ikut pindah' : 'keluarga bertahan di domisili asal'}).`,
        deltaSummary: `-${formatIdr(preview.movingCostIdr)}`,
        major: true,
      },
      ...nextState.logs,
    ],
  };

  return {
    ok: true,
    state: nextState,
    message: `Relokasi ke ${targetRegion} berhasil (-${formatIdr(preview.movingCostIdr)}).`,
  };
}

export const JOB_SECTOR_CATALOG: {
  sector: JobSectorId;
  label: string;
  careerCategory: RegionalJobOffer['category'];
  roleTitles: string[];
  baseSalaryIdr: number;
  requiresS1: boolean;
  minIntellect: number;
  minDiscipline: number;
  contractType: RegionalJobOffer['contractType'];
}[] = [
  { sector: 'PEMERINTAHAN', label: 'Pemerintahan & ASN', careerCategory: 'CIVIL_SERVICE', roleTitles: ['Analis Kebijakan Daerah', 'Staf Ahli Pemerintahan'], baseSalaryIdr: 5_200_000, requiresS1: true, minIntellect: 62, minDiscipline: 64, contractType: 'PNS_IKATAN' },
  { sector: 'PENDIDIKAN', label: 'Pendidikan & Riset', careerCategory: 'PROFESSIONAL', roleTitles: ['Guru / Dosen Muda', 'Peneliti Kurikulum'], baseSalaryIdr: 5_400_000, requiresS1: true, minIntellect: 68, minDiscipline: 58, contractType: 'PKWTT' },
  { sector: 'KESEHATAN', label: 'Kesehatan & Rumah Sakit', careerCategory: 'PROFESSIONAL', roleTitles: ['Tenaga Medis / Perawat', 'Manajer Layanan Klinik'], baseSalaryIdr: 6_400_000, requiresS1: true, minIntellect: 68, minDiscipline: 65, contractType: 'PKWTT' },
  { sector: 'KEUANGAN', label: 'Keuangan & Akuntansi', careerCategory: 'CORPORATE', roleTitles: ['Auditor & Akuntan Muda', 'Analis Kredit Perbankan'], baseSalaryIdr: 6_900_000, requiresS1: true, minIntellect: 70, minDiscipline: 62, contractType: 'PKWTT' },
  { sector: 'PERDAGANGAN', label: 'Perdagangan & Ritel', careerCategory: 'CORPORATE', roleTitles: ['Supervisor Distribusi', 'Manajer Pengadaan Ritel'], baseSalaryIdr: 4_800_000, requiresS1: false, minIntellect: 54, minDiscipline: 56, contractType: 'PKWT' },
  { sector: 'MANUFAKTUR', label: 'Manufaktur & Pabrik', careerCategory: 'CORPORATE', roleTitles: ['Insinyur Produksi', 'Kepala Lini Mutu'], baseSalaryIdr: 5_900_000, requiresS1: false, minIntellect: 58, minDiscipline: 64, contractType: 'PKWTT' },
  { sector: 'TEKNOLOGI', label: 'Teknologi & Sistem', careerCategory: 'CORPORATE', roleTitles: ['Pengembang Sistem Digital', 'Analis Data & Keamanan'], baseSalaryIdr: 8_200_000, requiresS1: true, minIntellect: 74, minDiscipline: 58, contractType: 'PKWTT' },
  { sector: 'LOGISTIK', label: 'Logistik & Pelabuhan', careerCategory: 'CORPORATE', roleTitles: ['Koordinator Armada Kargo', 'Manajer Rantai Pasok'], baseSalaryIdr: 5_600_000, requiresS1: false, minIntellect: 56, minDiscipline: 62, contractType: 'PKWTT' },
  { sector: 'KONSTRUKSI', label: 'Konstruksi & Proyek', careerCategory: 'CORPORATE', roleTitles: ['Pengawas Lapangan Proyek', 'Manajer Tender Sipil'], baseSalaryIdr: 6_200_000, requiresS1: false, minIntellect: 60, minDiscipline: 65, contractType: 'KONSORSIUM' },
  { sector: 'PARIWISATA', label: 'Pariwisata & Jasa', careerCategory: 'CORPORATE', roleTitles: ['Koordinator Operasional Hotel', 'Manajer Layanan Wisata'], baseSalaryIdr: 4_600_000, requiresS1: false, minIntellect: 52, minDiscipline: 58, contractType: 'PKWT' },
  { sector: 'PERTANIAN', label: 'Pertanian & Agribisnis', careerCategory: 'ENTREPRENEUR', roleTitles: ['Penyuluh & Manajer Lahan', 'Koordinator Koperasi Tani'], baseSalaryIdr: 4_400_000, requiresS1: false, minIntellect: 50, minDiscipline: 60, contractType: 'PKWT' },
  { sector: 'PELAYANAN_PUBLIK', label: 'Pelayanan Publik & SAR', careerCategory: 'PUBLIC_SERVICE', roleTitles: ['Petugas Penanggulangan Bencana', 'Koordinator Tanggap Darurat'], baseSalaryIdr: 5_000_000, requiresS1: false, minIntellect: 52, minDiscipline: 68, contractType: 'PNS_IKATAN' },
];

export function generateRegionalJobOffers(
  state: CharacterState,
  regionId?: DomicileRegionId,
  rng: () => number = Math.random
): RegionalJobOffer[] {
  const targetRegion = regionId ?? state.locationProfile?.currentLocation ?? state.domicile ?? 'Magelang';
  const world = ensureNationalWorld(state);
  const regState = world.regions[targetRegion] ?? buildRegionState(targetRegion);
  const domSpec = DOMICILE_REGIONS[targetRegion];
  const tpl = REGION_TEMPLATES[targetRegion];
  const macro = state.macroEconomy ?? createInitialMacroEconomy();
  const isRetired = state.track === 'PENSIUN';
  const baseLevel = isRetired ? (state.rankOrder >= 15 ? 3 : 2) : state.hasS1Degree ? 2 : 1;

  return JOB_SECTOR_CATALOG.map((spec, idx) => {
    const employer = tpl.availableEmployers[idx % tpl.availableEmployers.length] ?? 'Perusahaan Regional';
    const roleTitle = spec.roleTitles[Math.floor(rng() * spec.roleTitles.length)]!;
    const regEmploymentFactor = regState.employmentIndex / 100;
    const rawSalary = Math.round(
      spec.baseSalaryIdr *
        domSpec.salaryMult *
        (1 + (baseLevel - 1) * 0.45) *
        Math.max(0.85, macro.consumerDemandIdx)
    );
    const openings = Math.max(
      1,
      Math.min(5, Math.round(regEmploymentFactor * 2.4 * macro.consumerDemandIdx + rng()))
    );
    const applicants = Math.max(4, Math.round((18 - openings * 2) * (targetRegion === 'Jakarta' ? 1.4 : 1.0) + rng() * 12));
    const competitionScore = clampStat(Math.round((applicants / (openings * 6)) * 62), 25, 96);
    const catalogSpec = CIVILIAN_CAREER_CATALOG.find((c) => c.category === spec.careerCategory) ?? CIVILIAN_CAREER_CATALOG[0];

    return {
      id: `regoff_${targetRegion}_${spec.sector}_${Math.floor(rng() * 10000)}`,
      employerId: `emp_${targetRegion}_${idx}`,
      industry: spec.sector,
      category: spec.careerCategory,
      roleId: catalogSpec.roleId,
      roleTitle,
      companyName: employer,
      level: baseLevel,
      maxLevel: 5,
      monthlySalaryIdr: rawSalary,
      salaryMinIdr: Math.round(rawSalary * 0.88),
      salaryMaxIdr: Math.round(rawSalary * 1.18),
      minIntellect: spec.minIntellect,
      minDiscipline: spec.minDiscipline,
      requiresS1: isRetired ? false : spec.requiresS1,
      probationMonths: isRetired ? 1 : 3,
      openingsLeft: openings,
      location: targetRegion,
      educationRequirement: spec.requiresS1 && !isRetired ? 'Minimal S1' : 'SMA / SMK / Sederajat',
      competencies: [spec.label, 'Integritas & Disiplin', targetRegion === 'Luar Negeri' ? 'Komunikasi Global' : 'Manajemen Wilayah'],
      experienceYearsReq: baseLevel > 1 ? 2 : 0,
      contractType: spec.contractType,
      deadlineDays: 7 + (idx % 14),
      applicantCount: applicants,
      competitionScore,
      progressionPotential: Math.min(100, Math.round(58 + (regState.economicIndex - 85) * 0.6)),
    };
  });
}
