import type {
  DifficultyMode,
  DomicileRegionId,
  FamilyBackground,
  LifeStageId,
  MacroPhase,
  MapZoneId,
  Matra,
  PhysicalTraitId,
  PlayerAmbitionId,
  StandardOfLivingId,
  StarterPresetId,
  StartPrologMode,
  TalentId,
  TransportModeId,
} from './types';

/**
 * MASTER BALANCING CONFIGURATION (SAPTAMARGA v34 — THE LIVING SOCIETY UPDATE)
 * Catatan penting: Angka ekonomi, gaji, pajak, inflasi, dan peluang seleksi di bawah ini
 * berstatus PROVISIONAL BALANCING / SIMULATION PARAMETER untuk kebutuhan desain permainan,
 * bukan data gaji resmi atau regulasi hukum aktual.
 */

export interface TransportModeSpec {
  id: TransportModeId;
  label: string;
  tilesPerSecond: number;
  minutesPerTile: number;
  fuelCostIdr: number;
  fatiguePerTrip: number;
  minAnimationMs: number;
  maxAnimationMs: number;
  desc: string;
}

export const PROVISIONAL_TRANSPORT_MODES: Record<TransportModeId, TransportModeSpec> = {
  jalan_kaki: {
    id: 'jalan_kaki',
    label: 'Jalan Kaki',
    tilesPerSecond: 6.2,
    minutesPerTile: 3.4,
    fuelCostIdr: 0,
    fatiguePerTrip: 2,
    minAnimationMs: 320,
    maxAnimationMs: 950,
    desc: 'Gratis, menambah sedikit kelelahan (+2%), cocok untuk jarak dekat.',
  },
  sepeda: {
    id: 'sepeda',
    label: 'Sepeda Kayuh',
    tilesPerSecond: 8.5,
    minutesPerTile: 2.2,
    fuelCostIdr: 0,
    fatiguePerTrip: 1,
    minAnimationMs: 280,
    maxAnimationMs: 800,
    desc: 'Hemat biaya, lebih cepat dari jalan kaki (+1% kelelahan).',
  },
  sepeda_motor: {
    id: 'sepeda_motor',
    label: 'Sepeda Motor',
    tilesPerSecond: 12.0,
    minutesPerTile: 1.2,
    fuelCostIdr: 10_000,
    fatiguePerTrip: 0,
    minAnimationMs: 240,
    maxAnimationMs: 650,
    desc: 'Lincah menembus garnisun, biaya BBM Rp 10.000/perjalanan.',
  },
  mobil_pribadi: {
    id: 'mobil_pribadi',
    label: 'Mobil Pribadi',
    tilesPerSecond: 14.0,
    minutesPerTile: 0.9,
    fuelCostIdr: 30_000,
    fatiguePerTrip: 0,
    minAnimationMs: 220,
    maxAnimationMs: 550,
    desc: 'Nyaman bebas lelah, biaya BBM Rp 30.000/perjalanan.',
  },
  kendaraan_dinas: {
    id: 'kendaraan_dinas',
    label: 'Kendaraan Dinas TNI',
    tilesPerSecond: 15.5,
    minutesPerTile: 0.75,
    fuelCostIdr: 0,
    fatiguePerTrip: 0,
    minAnimationMs: 200,
    maxAnimationMs: 500,
    desc: 'Fasilitas dinas pangkat Perwira/Jabatan Struktural. Prioritas jalan & bebas biaya.',
  },
};

export interface ZoneOperatingHoursSpec {
  openHour: number;
  closeHour: number;
  alwaysOpen?: boolean;
  scheduleLabel: string;
  closedReason: string;
}

export const PROVISIONAL_ZONE_HOURS: Record<MapZoneId, ZoneOperatingHoursSpec> = {
  samapta: {
    openHour: 4,
    closeHour: 22,
    scheduleLabel: '04:00 – 22:00',
    closedReason: 'Lapangan Samapta tutup perawatan malam (buka kembali pukul 04:00).',
  },
  kampus: {
    openHour: 6,
    closeHour: 21,
    scheduleLabel: '06:00 – 21:00',
    closedReason: 'Gedung Kampus & Lemdik terkunci di luar jam belajar (buka pukul 06:00).',
  },
  markas: {
    openHour: 0,
    closeHour: 24,
    alwaysOpen: true,
    scheduleLabel: 'Siaga 24 Jam',
    closedReason: 'Markas Komando siaga penuh 24 jam.',
  },
  rumah: {
    openHour: 0,
    closeHour: 24,
    alwaysOpen: true,
    scheduleLabel: 'Terbuka 24 Jam',
    closedReason: 'Rumah keluarga selalu terbuka.',
  },
  bisnis: {
    openHour: 6,
    closeHour: 22,
    scheduleLabel: '06:00 – 22:00',
    closedReason: 'Distrik Pertokoan tutup malam (buka kembali pukul 06:00).',
  },
  bank: {
    openHour: 8,
    closeHour: 17,
    scheduleLabel: '08:00 – 17:00',
    closedReason: 'Loket Bank Nusantara & Bursa Efek tutup sore (buka pukul 08:00).',
  },
  bayangan: {
    openHour: 18,
    closeHour: 5,
    alwaysOpen: true,
    scheduleLabel: 'Aktif Malam (18:00 – 05:00)',
    closedReason: 'Dermaga Tua sepi di siang hari; kontak bawah tanah paling aktif malam hari.',
  },
};

export const PROVISIONAL_SAVE_CONFIG = {
  SCHEMA_VERSION: 35,
  MAX_SLOTS: 3,
  MAX_OFFLINE_DAYS: 30,
  OFFLINE_MS_PER_GAME_DAY: 3_600_000,
  MIN_OFFLINE_THRESHOLD_MS: 5 * 60_000,
  MAX_LOG_ENTRIES: 260,
  MAX_LEDGER_ENTRIES: 180,
  MAX_CONSEQUENCES_QUEUE: 40,
};

export const PROVISIONAL_NPC_BALANCING = {
  BASE_TRUST_GAIN: 6,
  BASE_REL_GAIN: 7,
  MENTOR_MERIT_BONUS: 2,
  BIZ_PARTNER_BONUS_IDR: 175_000,
  SHADOW_HEAT_WARNING_THRESHOLD: 45,
  WEEKLY_PASSIVE_DECAY: 1, // social decay when neglected
};

// ============================================================================
// v34 DIFFICULTY PROFILES (STORY / REALISTIC / HARDCORE / IRONMAN)
// ============================================================================

export interface DifficultyProfileSpec {
  id: 'STORY' | 'REALISTIC' | 'HARDCORE' | 'IRONMAN';
  label: string;
  shortDesc: string;
  livingCostMult: number;      // PROVISIONAL BALANCING
  salaryMult: number;          // PROVISIONAL BALANCING
  selectionScoreOffset: number;
  riskMult: number;            // operasi / cedera / PHK / pasar
  heatMult: number;
  statGainMult: number;
  dynastyScoreMult: number;
  ironmanSingleSave: boolean;
}

export const DIFFICULTY_PROFILES: Record<DifficultyProfileSpec['id'], DifficultyProfileSpec> = {
  STORY: {
    id: 'STORY',
    label: 'Cerita (Story)',
    shortDesc: 'Fokus narasi & dinasti santai. Biaya hidup ringan, peluang seleksi lebih ramah.',
    livingCostMult: 0.78,
    salaryMult: 1.15,
    selectionScoreOffset: 5,
    riskMult: 0.65,
    heatMult: 0.8,
    statGainMult: 1.2,
    dynastyScoreMult: 0.85,
    ironmanSingleSave: false,
  },
  REALISTIC: {
    id: 'REALISTIC',
    label: 'Realistis',
    shortDesc: 'Keseimbangan simulasi ekonomi, seleksi TNI kompetitif, dan risiko pasar nyata.',
    livingCostMult: 1.0,
    salaryMult: 1.0,
    selectionScoreOffset: 0,
    riskMult: 1.0,
    heatMult: 1.0,
    statGainMult: 1.0,
    dynastyScoreMult: 1.0,
    ironmanSingleSave: false,
  },
  HARDCORE: {
    id: 'HARDCORE',
    label: 'Hardcore',
    shortDesc: 'Inflasi & biaya hidup ketat, persaingan pangkat sengit, risiko misi 1.6x (Skor Dinasti 2x).',
    livingCostMult: 1.22,
    salaryMult: 0.94,
    selectionScoreOffset: -4,
    riskMult: 1.6,
    heatMult: 1.35,
    statGainMult: 0.9,
    dynastyScoreMult: 2.0,
    ironmanSingleSave: false,
  },
  IRONMAN: {
    id: 'IRONMAN',
    label: 'Ironman (1 Simpanan)',
    shortDesc: 'Kebijakan 1 slot simpanan permanen (tanpa rollback) di atas parameter ekonomi standar; dapat dikombinasikan dengan tingkat kesulitan apa pun.',
    livingCostMult: 1.0,
    salaryMult: 1.0,
    selectionScoreOffset: 0,
    riskMult: 1.0,
    heatMult: 1.0,
    statGainMult: 1.0,
    dynastyScoreMult: 1.8,
    ironmanSingleSave: true,
  },
};

export function normalizeDifficultyMode(mode?: DifficultyMode): DifficultyProfileSpec['id'] {
  if (!mode || mode === 'REGULER') return 'REALISTIC';
  if (mode === 'STORY' || mode === 'REALISTIC' || mode === 'HARDCORE' || mode === 'IRONMAN') {
    return mode;
  }
  return 'REALISTIC';
}

export function getDifficultyProfile(mode?: DifficultyMode): DifficultyProfileSpec {
  return DIFFICULTY_PROFILES[normalizeDifficultyMode(mode)];
}

// ============================================================================
// v34 LIFE STAGES & ATTRIBUTE DIMINISHING RETURNS / DECAY
// ============================================================================

export interface LifeStageSpec {
  id: LifeStageId;
  label: string;
  minAge: number;
  maxAge: number;
  physicalLearningMod: number;
  cognitiveLearningMod: number;
  recoveryFactor: number;
  annualPhysicalDecay: number;
  annualHealthRisk: number;
}

export const LIFE_STAGE_SPECS: LifeStageSpec[] = [
  { id: 'INFANT_0_5', label: 'Balita (0–5)', minAge: 0, maxAge: 5, physicalLearningMod: 0.75, cognitiveLearningMod: 1.15, recoveryFactor: 1.25, annualPhysicalDecay: 0, annualHealthRisk: 0.002 },
  { id: 'CHILD_6_12', label: 'Anak Sekolah Dasar (6–12)', minAge: 6, maxAge: 12, physicalLearningMod: 0.95, cognitiveLearningMod: 1.25, recoveryFactor: 1.2, annualPhysicalDecay: 0, annualHealthRisk: 0.001 },
  { id: 'TEEN_13_17', label: 'Remaja & Pelajar (13–17)', minAge: 13, maxAge: 17, physicalLearningMod: 1.2, cognitiveLearningMod: 1.2, recoveryFactor: 1.15, annualPhysicalDecay: 0, annualHealthRisk: 0.002 },
  { id: 'YOUNG_ADULT_18_25', label: 'Dewasa Muda (18–25)', minAge: 18, maxAge: 25, physicalLearningMod: 1.25, cognitiveLearningMod: 1.1, recoveryFactor: 1.1, annualPhysicalDecay: 0, annualHealthRisk: 0.003 },
  { id: 'EARLY_CAREER_26_35', label: 'Karier Awal (26–35)', minAge: 26, maxAge: 35, physicalLearningMod: 1.05, cognitiveLearningMod: 1.05, recoveryFactor: 1.0, annualPhysicalDecay: 0.5, annualHealthRisk: 0.005 },
  { id: 'MID_CAREER_36_45', label: 'Karier Menengah (36–45)', minAge: 36, maxAge: 45, physicalLearningMod: 0.9, cognitiveLearningMod: 1.0, recoveryFactor: 0.9, annualPhysicalDecay: 1.2, annualHealthRisk: 0.01 },
  { id: 'SENIOR_46_55', label: 'Senior (46–55)', minAge: 46, maxAge: 55, physicalLearningMod: 0.75, cognitiveLearningMod: 0.95, recoveryFactor: 0.8, annualPhysicalDecay: 2.0, annualHealthRisk: 0.022 },
  { id: 'PRE_RETIRE_56_65', label: 'Pra-Pensiun (56–65)', minAge: 56, maxAge: 65, physicalLearningMod: 0.62, cognitiveLearningMod: 0.88, recoveryFactor: 0.72, annualPhysicalDecay: 2.8, annualHealthRisk: 0.045 },
  { id: 'ELDER_66_PLUS', label: 'Lanjut Usia (66+)', minAge: 66, maxAge: 130, physicalLearningMod: 0.45, cognitiveLearningMod: 0.78, recoveryFactor: 0.62, annualPhysicalDecay: 3.6, annualHealthRisk: 0.1 },
];

export function getLifeStageForAge(age: number): LifeStageSpec {
  const safeAge = Math.max(0, Math.round(age));
  return (
    LIFE_STAGE_SPECS.find((s) => safeAge >= s.minAge && safeAge <= s.maxAge) ??
    LIFE_STAGE_SPECS[LIFE_STAGE_SPECS.length - 1]
  );
}

export const DIMINISHING_RETURNS_CONFIG = {
  // High attribute values gain less per training session: factor = max(floor, 1 - (val/100)^exponent * penaltyWeight)
  exponent: 1.55,
  penaltyWeight: 0.68,
  minFactor: 0.25,
};

// ============================================================================
// v34 MACROECONOMY, STANDARD OF LIVING & DOMICILE (SIMULATION PARAMETERS)
// ============================================================================

export interface MacroPhaseSpec {
  phase: MacroPhase;
  label: string;
  nextPhase: MacroPhase;
  minQuarters: number;
  maxQuarters: number;
  baseInflationPct: number;     // SIMULATION PARAMETER
  baseGdpGrowthPct: number;     // SIMULATION PARAMETER
  baseUnemploymentPct: number;  // SIMULATION PARAMETER
  baseInterestRatePct: number;  // SIMULATION PARAMETER
  consumerDemandIdx: number;
  stockDriftMonthly: number;
  cryptoDriftMonthly: number;
  propertyAppreciationAnnual: number;
  layoffRiskQuarterly: number;
  salaryGrowthMod: number;
}

export const MACRO_CYCLE_SPECS: Record<MacroPhase, MacroPhaseSpec> = {
  EXPANSION: {
    phase: 'EXPANSION',
    label: 'Ekspansi Ekonomi',
    nextPhase: 'PROSPERITY',
    minQuarters: 4,
    maxQuarters: 8,
    baseInflationPct: 3.4,
    baseGdpGrowthPct: 5.2,
    baseUnemploymentPct: 4.8,
    baseInterestRatePct: 5.5,
    consumerDemandIdx: 1.08,
    stockDriftMonthly: 0.012,
    cryptoDriftMonthly: 0.018,
    propertyAppreciationAnnual: 0.055,
    layoffRiskQuarterly: 0.012,
    salaryGrowthMod: 1.03,
  },
  PROSPERITY: {
    phase: 'PROSPERITY',
    label: 'Puncak Kemakmuran',
    nextPhase: 'SLOWDOWN',
    minQuarters: 3,
    maxQuarters: 6,
    baseInflationPct: 5.1,
    baseGdpGrowthPct: 6.1,
    baseUnemploymentPct: 3.9,
    baseInterestRatePct: 6.25,
    consumerDemandIdx: 1.18,
    stockDriftMonthly: 0.016,
    cryptoDriftMonthly: 0.025,
    propertyAppreciationAnnual: 0.072,
    layoffRiskQuarterly: 0.008,
    salaryGrowthMod: 1.06,
  },
  SLOWDOWN: {
    phase: 'SLOWDOWN',
    label: 'Perlambatan Pasar',
    nextPhase: 'RECESSION',
    minQuarters: 3,
    maxQuarters: 5,
    baseInflationPct: 6.4,
    baseGdpGrowthPct: 2.3,
    baseUnemploymentPct: 6.2,
    baseInterestRatePct: 7.5,
    consumerDemandIdx: 0.94,
    stockDriftMonthly: -0.006,
    cryptoDriftMonthly: -0.012,
    propertyAppreciationAnnual: 0.02,
    layoffRiskQuarterly: 0.035,
    salaryGrowthMod: 0.98,
  },
  RECESSION: {
    phase: 'RECESSION',
    label: 'Resesi Ekonomi',
    nextPhase: 'RECOVERY',
    minQuarters: 2,
    maxQuarters: 5,
    baseInflationPct: 7.8,
    baseGdpGrowthPct: -1.4,
    baseUnemploymentPct: 8.6,
    baseInterestRatePct: 8.25,
    consumerDemandIdx: 0.78,
    stockDriftMonthly: -0.022,
    cryptoDriftMonthly: -0.035,
    propertyAppreciationAnnual: -0.025,
    layoffRiskQuarterly: 0.085,
    salaryGrowthMod: 0.92,
  },
  RECOVERY: {
    phase: 'RECOVERY',
    label: 'Pemulihan Ekonomi',
    nextPhase: 'EXPANSION',
    minQuarters: 3,
    maxQuarters: 6,
    baseInflationPct: 3.9,
    baseGdpGrowthPct: 4.1,
    baseUnemploymentPct: 5.7,
    baseInterestRatePct: 5.75,
    consumerDemandIdx: 1.0,
    stockDriftMonthly: 0.009,
    cryptoDriftMonthly: 0.012,
    propertyAppreciationAnnual: 0.04,
    layoffRiskQuarterly: 0.02,
    salaryGrowthMod: 1.01,
  },
};

export interface StandardOfLivingSpec {
  id: StandardOfLivingId;
  label: string;
  monthlyBaseCostIdr: number; // PROVISIONAL BALANCING
  mentalBonusMonthly: number;
  healthBonusMonthly: number;
  reputationMonthlyMod: number;
  desc: string;
}

export const STANDARD_OF_LIVING_SPECS: Record<StandardOfLivingId, StandardOfLivingSpec> = {
  SUBSISTENCE: {
    id: 'SUBSISTENCE',
    label: 'Sangat Hemat (Subsisten)',
    monthlyBaseCostIdr: 850_000,
    mentalBonusMonthly: -1,
    healthBonusMonthly: -1,
    reputationMonthlyMod: 0,
    desc: 'Pola makan sederhana & tunda belanja sekunder demi menekan pengeluaran maksimum.',
  },
  FRUGAL: {
    id: 'FRUGAL',
    label: 'Hemat Terencana (Frugal)',
    monthlyBaseCostIdr: 1_150_000,
    mentalBonusMonthly: 0,
    healthBonusMonthly: 0,
    reputationMonthlyMod: 0,
    desc: 'Disiplin anggaran ketat; memangkas konsumsi tersier untuk mempercepat tabungan darurat.',
  },
  MODEST: {
    id: 'MODEST',
    label: 'Sederhana (Standar Prajurit)',
    monthlyBaseCostIdr: 1_550_000,
    mentalBonusMonthly: 0,
    healthBonusMonthly: 0,
    reputationMonthlyMod: 0,
    desc: 'Kebutuhan pokok keluarga terpenuhi wajar tanpa beban gaya hidup berlebih.',
  },
  COMFORTABLE: {
    id: 'COMFORTABLE',
    label: 'Nyaman (Kelas Menengah)',
    monthlyBaseCostIdr: 2_900_000,
    mentalBonusMonthly: 1,
    healthBonusMonthly: 1,
    reputationMonthlyMod: 1,
    desc: 'Asupan gizi lebih baik, rekreasi akhir pekan, dan ruang kerja keluarga memadai.',
  },
  UPPER: {
    id: 'UPPER',
    label: 'Mapan (Eksekutif / Pamen)',
    monthlyBaseCostIdr: 5_400_000,
    mentalBonusMonthly: 2,
    healthBonusMonthly: 1,
    reputationMonthlyMod: 2,
    desc: 'Jaringan sosial mapan, asuransi tambahan keluarga, dan standar hunian tinggi.',
  },
  LUXURY: {
    id: 'LUXURY',
    label: 'Mewah (Elit Nasional)',
    monthlyBaseCostIdr: 11_500_000,
    mentalBonusMonthly: 3,
    healthBonusMonthly: 2,
    reputationMonthlyMod: 3,
    desc: 'Layanan kesehatan premium & gaya hidup kelas atas yang menopang prestise dinasti.',
  },
};

export interface DomicileRegionSpec {
  id: DomicileRegionId;
  label: string;
  costOfLivingMult: number;
  salaryMult: number;
  jobMarketActivity: number;
  climateBias: 'TROPICAL_RAIN' | 'HIGHLAND' | 'URBAN_HUMID' | 'COASTAL';
}

export const DOMICILE_REGIONS: Record<DomicileRegionId, DomicileRegionSpec> = {
  Magelang: { id: 'Magelang', label: 'Magelang (Lembah Tidar)', costOfLivingMult: 0.88, salaryMult: 0.96, jobMarketActivity: 0.9, climateBias: 'HIGHLAND' },
  Jakarta: { id: 'Jakarta', label: 'DKI Jakarta (Garnisun Ibu Kota)', costOfLivingMult: 1.32, salaryMult: 1.24, jobMarketActivity: 1.35, climateBias: 'URBAN_HUMID' },
  Bandung: { id: 'Bandung', label: 'Bandung (Priangan)', costOfLivingMult: 1.08, salaryMult: 1.06, jobMarketActivity: 1.12, climateBias: 'HIGHLAND' },
  Surabaya: { id: 'Surabaya', label: 'Surabaya (Armada Timur)', costOfLivingMult: 1.12, salaryMult: 1.1, jobMarketActivity: 1.15, climateBias: 'COASTAL' },
  Yogyakarta: { id: 'Yogyakarta', label: 'DI Yogyakarta', costOfLivingMult: 0.86, salaryMult: 0.94, jobMarketActivity: 0.98, climateBias: 'URBAN_HUMID' },
  Semarang: { id: 'Semarang', label: 'Semarang (Pesisir Jateng)', costOfLivingMult: 0.95, salaryMult: 1.0, jobMarketActivity: 1.02, climateBias: 'COASTAL' },
  Medan: { id: 'Medan', label: 'Medan (Bukit Barisan)', costOfLivingMult: 1.02, salaryMult: 1.04, jobMarketActivity: 1.05, climateBias: 'TROPICAL_RAIN' },
  Makassar: { id: 'Makassar', label: 'Makassar (Indonesia Timur)', costOfLivingMult: 0.98, salaryMult: 1.02, jobMarketActivity: 1.0, climateBias: 'COASTAL' },
  Balikpapan: { id: 'Balikpapan', label: 'Balikpapan (Koridor IKN)', costOfLivingMult: 1.18, salaryMult: 1.16, jobMarketActivity: 1.14, climateBias: 'TROPICAL_RAIN' },
  Jayapura: { id: 'Jayapura', label: 'Jayapura (Garis Depan Timur)', costOfLivingMult: 1.25, salaryMult: 1.18, jobMarketActivity: 0.88, climateBias: 'TROPICAL_RAIN' },
  'Luar Negeri': { id: 'Luar Negeri', label: 'Penugasan / Karier Luar Negeri (Fiktif)', costOfLivingMult: 1.48, salaryMult: 1.45, jobMarketActivity: 1.22, climateBias: 'URBAN_HUMID' },
};

export const SIMULATION_TAX_CONFIG = {
  // SIMULATION PARAMETER ONLY (non-factual simplified progressive model)
  nonTaxableMonthlyIdr: 4_500_000,
  brackets: [
    { upToMonthlyIdr: 10_000_000, rate: 0.05 },
    { upToMonthlyIdr: 25_000_000, rate: 0.12 },
    { upToMonthlyIdr: Infinity, rate: 0.2 },
  ],
  pensionInsurancePct: 0.03,
};

export const EVENT_COOLDOWN_CONFIG = {
  DEFAULT_REPEAT_COOLDOWN_DAYS: 240,
  MAX_RECENT_EVENTS: 6,
  MIN_DAYS_BETWEEN_DISPATCHES: 14,
};

// ============================================================================
// v34 STARTER PRESETS (10 PROFILES) & AMBITIONS
// ============================================================================

export interface StarterPresetSpec {
  id: StarterPresetId;
  label: string;
  tagline: string;
  background: FamilyBackground;
  birthPlace: string;
  dreamMatra: Matra | 'BEBAS';
  talent: TalentId;
  physicalTrait: PhysicalTraitId;
  startMode: StartPrologMode;
  startingCashOverrideIdr?: number;
  initialFailedSelection?: boolean;
  initialS1Degree?: boolean;
  initialAgeOverride?: number;
  defaultAmbition: PlayerAmbitionId;
}

export const STARTER_PRESETS_V34: StarterPresetSpec[] = [
  {
    id: 'PEKERJA',
    label: 'Anak Keluarga Pekerja',
    tagline: 'Mulai usia 0 thn di keluarga pegawai negeri/teknisi yang stabil.',
    background: 'PEKERJA',
    birthPlace: 'Magelang',
    dreamMatra: 'BEBAS',
    talent: 'ATLETIS',
    physicalTrait: 'POSTUR_PRIMA',
    startMode: 'FULL_0',
    defaultAmbition: 'PERWIRA_TINGGI',
  },
  {
    id: 'PETANI',
    label: 'Anak Petani / Nelayan',
    tagline: 'Mental baja dan fisik tahan banting dari desa pesisir.',
    background: 'PRASEJAHTERA',
    birthPlace: 'Kupang (Perbatasan)',
    dreamMatra: 'AD',
    talent: 'DISIPLIN_BESI',
    physicalTrait: 'PARU_BAJA',
    startMode: 'FULL_0',
    defaultAmbition: 'KELUARGA_HARMONIS',
  },
  {
    id: 'PRAJURIT',
    label: 'Putra/Putri Prajurit',
    tagline: 'Tumbuh dalam disiplin asrama militer dengan tradisi korps.',
    background: 'PRAJURIT',
    birthPlace: 'Magelang',
    dreamMatra: 'AD',
    talent: 'DISIPLIN_BESI',
    physicalTrait: 'POSTUR_PRIMA',
    startMode: 'FULL_0',
    defaultAmbition: 'DINASTI_ABADI',
  },
  {
    id: 'PENGUSAHA',
    label: 'Keluarga Pengusaha Daerah',
    tagline: 'Bekal modal awal & wawasan niaga untuk karier militer atau bisnis.',
    background: 'ELIT',
    birthPlace: 'Jakarta',
    dreamMatra: 'BEBAS',
    talent: 'KHARISMA',
    physicalTrait: 'MATA_ELANG',
    startMode: 'FULL_0',
    defaultAmbition: 'KEMERDEKAAN_FINANSIAL',
  },
  {
    id: 'PRASEJAHTERA',
    label: 'Perjuangan Dari Nol',
    tagline: 'Kas lahir tipis & tantangan ekonomi; bangun kejayaan dengan kerja keras.',
    background: 'PRASEJAHTERA',
    birthPlace: 'Medan',
    dreamMatra: 'BEBAS',
    talent: 'ATLETIS',
    physicalTrait: 'PARU_BAJA',
    startMode: 'FULL_0',
    defaultAmbition: 'BEBAS_UTANG',
  },
  {
    id: 'LULUSAN_TERBAIK',
    label: 'Lulusan SMA Terbaik (18 Thn)',
    tagline: 'Prolog usia 18 thn berprestasi IPA; siap tembus seleksi Akademi TNI.',
    background: 'PEKERJA',
    birthPlace: 'Yogyakarta',
    dreamMatra: 'AU',
    talent: 'TAKTIS',
    physicalTrait: 'MATA_ELANG',
    startMode: 'FAST_TRACK_18',
    defaultAmbition: 'PERWIRA_TINGGI',
  },
  {
    id: 'ATLET_MUDA',
    label: 'Atlet Muda Nasional (18 Thn)',
    tagline: 'Usia 18 thn berstamina & Samapta unggul; kandidat kuat komando lapangan.',
    background: 'PEKERJA',
    birthPlace: 'Surabaya',
    dreamMatra: 'AL',
    talent: 'ATLETIS',
    physicalTrait: 'PARU_BAJA',
    startMode: 'FAST_TRACK_18',
    defaultAmbition: 'PERWIRA_TINGGI',
  },
  {
    id: 'SARJANA_PENCARI_KERJA',
    label: 'Sarjana S1 Pencari Kerja (22 Thn)',
    tagline: 'Bergelar S1 siap masuk bursa kerja sipil atau jalur Perwira Karier (Pa PK).',
    background: 'PEKERJA',
    birthPlace: 'Bandung',
    dreamMatra: 'BEBAS',
    talent: 'TAKTIS',
    physicalTrait: 'MATA_ELANG',
    startMode: 'FAST_TRACK_18',
    initialS1Degree: true,
    initialAgeOverride: 22,
    startingCashOverrideIdr: 4_500_000,
    defaultAmbition: 'SIPIL_TERHORMAT',
  },
  {
    id: 'GAGAL_SELEKSI',
    label: 'Veteran Gagal Seleksi (19 Thn)',
    tagline: 'Pernah gugur seleksi TNI; bangkit membangun karier sipil atau mencoba lagi.',
    background: 'PRASEJAHTERA',
    birthPlace: 'Semarang',
    dreamMatra: 'AD',
    talent: 'DISIPLIN_BESI',
    physicalTrait: 'POSTUR_PRIMA',
    startMode: 'FAST_TRACK_18',
    initialFailedSelection: true,
    initialAgeOverride: 19,
    startingCashOverrideIdr: 1_800_000,
    defaultAmbition: 'SIPIL_TERHORMAT',
  },
  {
    id: 'PEWARIS_BISNIS',
    label: 'Pewaris Usaha Menengah (21 Thn)',
    tagline: 'Memulai usia 21 thn dengan modal niaga siap kelola kedai & ekspansi.',
    background: 'ELIT',
    birthPlace: 'Jakarta',
    dreamMatra: 'BEBAS',
    talent: 'KHARISMA',
    physicalTrait: 'MATA_ELANG',
    startMode: 'FAST_TRACK_18',
    initialAgeOverride: 21,
    startingCashOverrideIdr: 55_000_000,
    defaultAmbition: 'PENGUSAHA_MANDIRI',
  },
];

export interface AmbitionSpec {
  id: PlayerAmbitionId;
  title: string;
  desc: string;
  milestones: string[];
}

export const AMBITION_CATALOG_V34: Record<PlayerAmbitionId, AmbitionSpec> = {
  PERWIRA_TINGGI: {
    id: 'PERWIRA_TINGGI',
    title: 'Menembus Bintang Perwira Tinggi',
    desc: 'Meraih karier militer puncak hingga pangkat Brigjen/Laksma/Marsma ke atas.',
    milestones: ['Lolos Seleksi TNI', 'Capai Perwira Pertama (Letda+)', 'Lulus Sesko / Pamen', 'Capai Perwira Tinggi (Bintang 1+)'],
  },
  KELUARGA_HARMONIS: {
    id: 'KELUARGA_HARMONIS',
    title: 'Keluarga Harmonis & Sejahtera',
    desc: 'Menjaga keutuhan keluarga, keharmonisan > 80, dan membina keturunan.',
    milestones: ['Menemukan Pasangan', 'Menikah Sah', 'Membesarkan Keturunan', 'Keharmonisan Keluarga >= 85 & Kas >= Rp 100 Jt'],
  },
  BEBAS_UTANG: {
    id: 'BEBAS_UTANG',
    title: 'Keluarga Bebas Utang & Dana Darurat',
    desc: 'Memiliki dana darurat mapan tanpa tunggakan utang hingga kekayaan Rp 300 Jt.',
    milestones: ['Tidak Memiliki Tunggakan', 'Tabungan & Investasi >= Rp 50 Jt', 'Miliki Aset Properti/Usaha', 'Kekayaan Bersih >= Rp 300 Jt & Utang Rp 0'],
  },
  PENGUSAHA_MANDIRI: {
    id: 'PENGUSAHA_MANDIRI',
    title: 'Konglomerat Usaha Nusantara',
    desc: 'Membangun minimal 2 unit usaha produktif dengan kekayaan bersih >= Rp 1 Miliar.',
    milestones: ['Miliki Unit Usaha Pertama', 'Jaga Usaha Profit & Bebas Pailit', 'Miliki 2+ Usaha / Properti', 'Kekayaan Bersih >= Rp 1 Miliar'],
  },
  KEMERDEKAAN_FINANSIAL: {
    id: 'KEMERDEKAAN_FINANSIAL',
    title: 'Kemerdekaan Finansial',
    desc: 'Pendapatan pasif investasi & aset melampaui pengeluaran bulanan keluarga.',
    milestones: ['Buka Portofolio Investasi', 'Investasi >= Rp 150 Jt', 'Miliki Aset Produktif', 'Pendapatan Pasif > Biaya Hidup & Kekayaan >= Rp 750 Jt'],
  },
  DINASTI_ABADI: {
    id: 'DINASTI_ABADI',
    title: 'Penjaga Dinasti Lintas Generasi',
    desc: 'Mencetak warisan prestasi, 3+ tanda jasa, dan meneruskan estafet ke ahli waris.',
    milestones: ['Raih 2+ Medali/Brevet', 'Miliki Ahli Waris (Anak)', 'Reputasi >= 75', 'Total Kekayaan Warisan >= Rp 500 Jt'],
  },
  SIPIL_TERHORMAT: {
    id: 'SIPIL_TERHORMAT',
    title: 'Profesional / Pemimpin Sipil Terhormat',
    desc: 'Mencapai jenjang karier sipil level 4+ dengan reputasi publik >= 75.',
    milestones: ['Masuk Karier Sipil Terstruktur', 'Lolos Masa Percobaan', 'Capai Level Senior (Lv.3+)', 'Capai Pimpinan/Ahli Utama (Lv.4+) & Reputasi >= 75'],
  },
};
