import {
  applyInactivityAndAgeDecay,
  computeEffectiveStatGain,
  createDefaultPersonalValues,
  createDefaultSubAttributes,
  updateSubAttributesFromCoreDelta,
} from './attributes';
import {
  DOMICILE_REGIONS,
  getDifficultyProfile,
  normalizeDifficultyMode,
  PROVISIONAL_SAVE_CONFIG,
  STARTER_PRESETS_V34,
} from './balancing';
import {
  createDefaultMilitaryRecord,
  evaluateCompetitivePromotionBoard,
  generateCivilianJobOffers,
} from './careers';
import {
  createCumulativeLedgerSummary,
  createDefaultBusinessEntity,
  createDefaultHouseholdFinance,
  createInitialMacroEconomy,
  recordCashLedgerTransaction,
} from './economy';
import { ALT_CAREER_EVENT, LIFE_EVENTS } from './events';
import {
  computeBusinessFinancials,
  getDefaultBusinessOps,
  processAnnualFinance,
} from './finance';
import { ensureInstitutionsForWorld } from './institutions';
import {
  ensureHealthProfile,
  ensurePersonalNeeds,
  ensureVehicles,
} from './lifeExpansion';
import {
  ensureAICompanies,
  ensureProductCatalog,
  generateRegionalTenders,
} from './market';
import { createInitialNationalWorld, ensureLocationProfile } from './nation';
import {
  COURSES_CATALOG,
  getDefaultAppointment,
  getMatraFullName,
  getRankDef,
  getRankDisplayName,
  KORPS_BY_MATRA,
  TNI_RANKS,
} from './ranks';
import {
  ALTERNATIVE_CAREER_CATALOG,
  ASSET_CATALOG,
  CITY_ORIGIN_CATALOG,
  CLUB_CATALOG,
  computeBuilderPreviewStats,
  DEPLOYMENT_CATALOG,
  EARLY_RETIREMENT_REASONS,
  ENLISTMENT_SPECS,
  FAMILY_BACKGROUNDS,
  getCityOriginSpec,
  HOBBY_CATALOG,
  PHYSICAL_TRAIT_CATALOG,
  POINT_BUY_FLAWS,
  POINT_BUY_TALENTS,
  PSIKOTES_BANK,
  SCHOOL_TRACK_CATALOG,
  SPECIAL_ASSIGNMENTS_CATALOG,
  TACTICAL_STANCE_CATALOG,
  TALENT_CATALOG,
  UNIT_DUTIES_CATALOG,
} from './selection';
import { computeDynastyScore, generateBatchRivals, progressBatchRivalsOnYear } from './retention';
import {
  buildDisgraceSummary,
  checkAnnualSyndicateBetrayal,
  getMinimumHeatFloor,
  hasSevereCriminalDisgrace,
  isPromotionFrozenByHeat,
  progressPrisonYear,
} from './shadow';
import {
  captureAnnualAnalyticsSnapshot,
  evaluateAmbitionProgress,
} from './society';
import type {
  ActiveDeployment,
  AncestorRecord,
  AssetItem,
  AvatarConfig,
  CareerTrack,
  CharacterState,
  ClubId,
  DifficultyMode,
  DomicileRegionId,
  EnlistmentPathId,
  FamilyBackground,
  FamilyMember,
  Gender,
  HobbyId,
  LifeEvent,
  LogEntry,
  Matra,
  PhysicalTraitId,
  PlayerAmbitionId,
  PointBuyFlawId,
  PointBuyTalentId,
  PsikotesQuestion,
  RankDef,
  RetentionLegacyTraitId,
  SchoolTrack,
  SelectionStageFailure,
  SelectionStageName,
  SpecialAssignmentSpec,
  StarterPresetId,
  StartPrologMode,
  StatDelta,
  Stats,
  TacticalStance,
  TalentId,
  TrainingResult,
  TrainingType,
  UnitDutyId,
} from './types';

export const EMPTY_SAMAPTA_BREAKDOWN: Record<TrainingType, number> = {
  pushup: 0,
  lari: 0,
  renang: 0,
  halang_rintang: 0,
  menembak: 0,
  senjata: 0,
};

export function computeCompositeSamapta(
  breakdown: Record<TrainingType, number>,
  age = 18
): number {
  const total =
    (breakdown.pushup ?? 0) +
    (breakdown.lari ?? 0) +
    (breakdown.renang ?? 0) * 0.65 +
    (breakdown.halang_rintang ?? 0) +
    (breakdown.menembak ?? 0) +
    (breakdown.senjata ?? 0);
  const raw = clampStat(total / 4.5);
  return age < 17 ? Math.min(55, raw) : raw;
}

export function getTrainedDrillCount(
  breakdown: Record<TrainingType, number>
): number {
  return Object.values(breakdown).filter((v) => v >= 45).length;
}

export const INDONESIAN_FIRST_NAMES_M = [
  'Bima',
  'Bagas',
  'Raka',
  'Satria',
  'Darma',
  'Aditya',
  'Bayu',
  'Galih',
  'Fajar',
  'Pratama',
  'Hendra',
  'Arif',
  'Gilang',
  'Yoga',
];

export const INDONESIAN_FIRST_NAMES_F = [
  'Sari',
  'Dewi',
  'Kirana',
  'Laras',
  'Nadia',
  'Ratna',
  'Putri',
  'Ayu',
  'Anisa',
  'Maya',
  'Citra',
  'Intan',
];

export const INDONESIAN_FAMILY_NAMES = [
  'Wijaya',
  'Kusuma',
  'Prabowo',
  'Santoso',
  'Nugroho',
  'Siregar',
  'Panggabean',
  'Hidayat',
  'Suryadi',
  'Mandala',
  'Dirgantara',
  'Samudra',
];

export const INDONESIAN_CITIES = CITY_ORIGIN_CATALOG.map((c) => c.name);

const CHILD_TRAITS = [
  'Tangguh Fisik',
  'Cerdas Strategis',
  'Disiplin Baja',
  'Berani & Tenang',
  'Jiwa Pemimpin',
];

export function clampStat(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function formatIdr(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function pickRandom<T>(arr: T[], rng: () => number): T {
  const idx = Math.floor(rng() * arr.length);
  return arr[Math.min(idx, arr.length - 1)];
}

function pickUniqueFirstName(
  pool: string[],
  excludeNames: string[],
  rng: () => number
): string {
  const excluded = new Set(excludeNames.map((n) => n.trim().toLowerCase()));
  const filtered = pool.filter((n) => !excluded.has(n.trim().toLowerCase()));
  return pickRandom(filtered.length > 0 ? filtered : pool, rng);
}

function makeLog(
  age: number,
  year: number,
  category: LogEntry['category'],
  text: string,
  deltaSummary?: string,
  rng: () => number = Math.random
): LogEntry {
  return {
    id: `log_${year}_${age}_${Math.floor(rng() * 1_000_000)}`,
    age,
    year,
    category,
    text,
    deltaSummary,
  };
}

function applyDeltaToStats(stats: Stats, delta: StatDelta): Stats {
  return {
    health: clampStat(stats.health + (delta.health ?? 0)),
    fitness: clampStat(stats.fitness + (delta.fitness ?? 0)),
    discipline: clampStat(stats.discipline + (delta.discipline ?? 0)),
    intellect: clampStat(stats.intellect + (delta.intellect ?? 0)),
    mental: clampStat(stats.mental + (delta.mental ?? 0)),
  };
}

export interface CreateCharacterOptions {
  firstName?: string;
  familyName?: string;
  gender?: Gender;
  birthPlace?: string;
  domicile?: DomicileRegionId;
  generation?: number;
  birthYear?: number;
  background?: FamilyBackground;
  talent?: TalentId;
  physicalTrait?: PhysicalTraitId;
  dreamMatra?: Matra | 'BEBAS';
  inheritedFromName?: string | null;
  inheritedCashIdr?: number;
  inheritedBonuses?: Partial<Stats>;
  fatherOccupation?: string;
  initialTraits?: string[];
  inheritedUndergroundLevel?: number;
  startMode?: StartPrologMode;
  difficulty?: DifficultyMode;
  starterPresetId?: StarterPresetId;
  ambitionId?: PlayerAmbitionId;
  initialAge?: number;
  initialS1Degree?: boolean;
  initialFailedSelection?: boolean;
  startingCashOverrideIdr?: number;
  avatarConfig?: AvatarConfig;
  pointBuyTraits?: PointBuyTalentId[];
  pointBuyFlaws?: PointBuyFlawId[];
  usePointBuy?: boolean;
  rng?: () => number;
}

export function computeBirthPreviewStats(
  background: FamilyBackground,
  talent: TalentId,
  physicalTrait: PhysicalTraitId
): Stats {
  const bgDef = FAMILY_BACKGROUNDS.find((b) => b.id === background) ?? FAMILY_BACKGROUNDS[1];
  const talentDef = TALENT_CATALOG.find((t) => t.id === talent) ?? TALENT_CATALOG[0];
  const traitDef =
    PHYSICAL_TRAIT_CATALOG.find((p) => p.id === physicalTrait) ?? PHYSICAL_TRAIT_CATALOG[0];

  return {
    health: clampStat(70 + (bgDef.statBonuses.health ?? 0) + (talentDef.statBonuses.health ?? 0) + (traitDef.statBonuses.health ?? 0)),
    fitness: clampStat(36 + (bgDef.statBonuses.fitness ?? 0) + (talentDef.statBonuses.fitness ?? 0) + (traitDef.statBonuses.fitness ?? 0)),
    discipline: clampStat(34 + (bgDef.statBonuses.discipline ?? 0) + (talentDef.statBonuses.discipline ?? 0) + (traitDef.statBonuses.discipline ?? 0)),
    intellect: clampStat(36 + (bgDef.statBonuses.intellect ?? 0) + (talentDef.statBonuses.intellect ?? 0) + (traitDef.statBonuses.intellect ?? 0)),
    mental: clampStat(60 + (bgDef.statBonuses.mental ?? 0) + (talentDef.statBonuses.mental ?? 0) + (traitDef.statBonuses.mental ?? 0)),
  };
}

export function createInitialCharacter(
  options: CreateCharacterOptions = {}
): CharacterState {
  const rng = options.rng ?? Math.random;
  const gender: Gender = options.gender ?? (rng() < 0.7 ? 'L' : 'P');
  const firstName =
    options.firstName?.trim() ||
    (gender === 'L'
      ? pickRandom(INDONESIAN_FIRST_NAMES_M, rng)
      : pickRandom(INDONESIAN_FIRST_NAMES_F, rng));
  const familyName =
    options.familyName?.trim() || pickRandom(INDONESIAN_FAMILY_NAMES, rng);
  const birthPlace = options.birthPlace || pickRandom(INDONESIAN_CITIES, rng);
  const generation = options.generation ?? 1;
  const birthYear = options.birthYear ?? 2004;

  const background: FamilyBackground = options.background ?? 'PEKERJA';
  const pointBuyTraits = options.pointBuyTraits;
  const pointBuyFlaws = options.pointBuyFlaws ?? [];
  const hasBuilderMode =
    Boolean(options.usePointBuy) ||
    pointBuyTraits !== undefined ||
    options.pointBuyFlaws !== undefined;

  const firstPointTalentSpec = pointBuyTraits?.length
    ? POINT_BUY_TALENTS.find((t) => t.id === pointBuyTraits[0])
    : undefined;
  const talent: TalentId = options.talent ?? firstPointTalentSpec?.legacyTalent ?? 'ATLETIS';
  const physicalTrait: PhysicalTraitId =
    options.physicalTrait ??
    (pointBuyTraits?.includes('POSTUR_PRIMA')
      ? 'POSTUR_PRIMA'
      : pointBuyFlaws.includes('MINUS_MATA')
      ? 'POSTUR_PRIMA'
      : 'MATA_ELANG');
  const dreamMatra: Matra | 'BEBAS' = options.dreamMatra ?? 'BEBAS';
  const difficulty: DifficultyMode = options.difficulty ?? 'REGULER';

  const bgDef = FAMILY_BACKGROUNDS.find((b) => b.id === background) ?? FAMILY_BACKGROUNDS[1];
  const talentDef = TALENT_CATALOG.find((t) => t.id === talent) ?? TALENT_CATALOG[0];
  const traitDef = PHYSICAL_TRAIT_CATALOG.find((p) => p.id === physicalTrait) ?? PHYSICAL_TRAIT_CATALOG[0];

  const startMode: StartPrologMode = options.startMode ?? 'FULL_0';
  const isFast18 = startMode === 'FAST_TRACK_18';
  const initialTraitsList = options.initialTraits ? [...options.initialTraits] : [];
  const commandoBonus = initialTraitsList.includes('Darah Komando') ? 6 : 0;

  let baseHealth: number;
  let baseFitness: number;
  let baseDiscipline: number;
  let baseIntellect: number;
  let baseMental: number;

  if (hasBuilderMode) {
    const preview = computeBuilderPreviewStats({
      background,
      birthPlace,
      pointTraits: pointBuyTraits ?? [],
      pointFlaws: pointBuyFlaws,
      startMode,
    });
    const jitter = () => (isFast18 ? Math.floor(rng() * 7) - 3 : Math.floor(rng() * 5) - 2);
    baseHealth = clampStat(preview.health + jitter() + (options.inheritedBonuses?.health ?? 0));
    baseFitness = clampStat(preview.fitness + jitter() + (options.inheritedBonuses?.fitness ?? 0) + commandoBonus);
    baseDiscipline = clampStat(preview.discipline + jitter() + (options.inheritedBonuses?.discipline ?? 0));
    baseIntellect = clampStat(preview.intellect + jitter() + (options.inheritedBonuses?.intellect ?? 0));
    baseMental = clampStat(preview.mental + jitter() + (options.inheritedBonuses?.mental ?? 0) + commandoBonus);
  } else {
    baseHealth = clampStat(
      64 +
        Math.floor(rng() * 12) +
        (bgDef.statBonuses.health ?? 0) +
        (talentDef.statBonuses.health ?? 0) +
        (traitDef.statBonuses.health ?? 0) +
        (options.inheritedBonuses?.health ?? 0) +
        (isFast18 ? 6 : 0)
    );
    baseFitness = clampStat(
      30 +
        Math.floor(rng() * 12) +
        (bgDef.statBonuses.fitness ?? 0) +
        (talentDef.statBonuses.fitness ?? 0) +
        (traitDef.statBonuses.fitness ?? 0) +
        (options.inheritedBonuses?.fitness ?? 0) +
        commandoBonus +
        (isFast18 ? 28 : 0)
    );
    baseDiscipline = clampStat(
      28 +
        Math.floor(rng() * 12) +
        (bgDef.statBonuses.discipline ?? 0) +
        (talentDef.statBonuses.discipline ?? 0) +
        (traitDef.statBonuses.discipline ?? 0) +
        (options.inheritedBonuses?.discipline ?? 0) +
        (isFast18 ? 28 : 0)
    );
    baseIntellect = clampStat(
      30 +
        Math.floor(rng() * 12) +
        (bgDef.statBonuses.intellect ?? 0) +
        (talentDef.statBonuses.intellect ?? 0) +
        (traitDef.statBonuses.intellect ?? 0) +
        (options.inheritedBonuses?.intellect ?? 0) +
        (isFast18 ? 28 : 0)
    );
    baseMental = clampStat(
      54 +
        Math.floor(rng() * 12) +
        (bgDef.statBonuses.mental ?? 0) +
        (talentDef.statBonuses.mental ?? 0) +
        (traitDef.statBonuses.mental ?? 0) +
        (options.inheritedBonuses?.mental ?? 0) +
        commandoBonus +
        (isFast18 ? 8 : 0)
    );
  }

  const hasMinusMata = pointBuyFlaws.includes('MINUS_MATA');
  const resolvedAvatarConfig: AvatarConfig = {
    skinTone: options.avatarConfig?.skinTone ?? 'SAWO_MATANG',
    hairStyle: options.avatarConfig?.hairStyle ?? 'CEPAK',
    accessory: options.avatarConfig?.accessory ?? (hasMinusMata ? 'KACAMATA' : 'POLOS'),
    glasses: hasMinusMata || Boolean(options.avatarConfig?.glasses) || options.avatarConfig?.accessory === 'KACAMATA',
  };

  const ageOffset =
    typeof options.initialAge === 'number'
      ? Math.max(0, Math.round(options.initialAge))
      : isFast18
      ? 18
      : 0;
  const fatherAge = 26 + Math.floor(rng() * 9);
  const motherAge = 24 + Math.floor(rng() * 8);
  const fatherFirst = pickUniqueFirstName(INDONESIAN_FIRST_NAMES_M, [firstName], rng);
  const fatherName = `${fatherFirst} ${familyName}`;
  const motherFirst = pickUniqueFirstName(INDONESIAN_FIRST_NAMES_F, [firstName], rng);
  const motherName = `${motherFirst} ${pickRandom(INDONESIAN_FAMILY_NAMES, rng)}`;

  const rawFatherOccupation = options.fatherOccupation ?? bgDef.fatherOccupation;
  const fatherDemo = validateParentDemographics(rawFatherOccupation, fatherAge, rng);

  const family: FamilyMember[] = [
    {
      id: 'ayah',
      name: fatherName,
      relation: 'Ayah',
      age: fatherAge + ageOffset,
      gender: 'L',
      alive: true,
      occupation: fatherDemo.occupation,
      statusTag: fatherDemo.statusTag,
      closeness: 85,
      inheritedFitnessBonus: 0,
      inheritedIntellectBonus: 0,
      inheritedDisciplineBonus: 0,
      trait: 'Pekerja Keras',
    },
    {
      id: 'ibu',
      name: motherName,
      relation: 'Ibu',
      age: motherAge + ageOffset,
      gender: 'P',
      alive: true,
      occupation: pickRandom(['Ibu Rumah Tangga', 'Perawat Puskesmas', 'Penjahit', 'Guru TK'], rng),
      closeness: 90,
      inheritedFitnessBonus: 0,
      inheritedIntellectBonus: 0,
      inheritedDisciplineBonus: 0,
      trait: 'Penyayang',
    },
  ];

  // Generasi ke-1: kas lahir Rp 0 (atau sesuai latar belakang di Fast-Track 18 thn);
  // Generasi ke-2+ mewarisi dana peninggalan keluarga.
  const inheritedOrZero =
    generation > 1 && typeof options.inheritedCashIdr === 'number'
      ? options.inheritedCashIdr
      : 0;
  const startingCash =
    typeof options.startingCashOverrideIdr === 'number'
      ? Math.max(inheritedOrZero, options.startingCashOverrideIdr)
      : isFast18
      ? Math.max(inheritedOrZero, bgDef.fastTrackCashIdr)
      : inheritedOrZero;

  const fastBreakdown: Record<TrainingType, number> = isFast18
    ? { pushup: 78, lari: 76, renang: 68, halang_rintang: 72, menembak: 0, senjata: 0 }
    : { ...EMPTY_SAMAPTA_BREAKDOWN };
  const initialSamapta = isFast18 ? computeCompositeSamapta(fastBreakdown, Math.max(18, ageOffset)) : 0;

  const mergedTraits = Array.from(
    new Set([
      ...(isFast18 ? ['Alumni SMA IPA'] : []),
      ...(options.initialS1Degree ? ['Lulusan S1'] : []),
      ...initialTraitsList,
    ])
  );

  const startRivals = isFast18
    ? generateBatchRivals(
        {
          firstName,
          familyName,
          matra: null,
          samaptaScore: initialSamapta,
          rankOrder: -1,
        },
        'SMA',
        rng
      )
    : [];

  const fatherDesc = fatherDemo.statusTag
    ? `${fatherDemo.occupation} (${fatherDemo.statusTag})`
    : fatherDemo.occupation;

  const pointTraitNames = (pointBuyTraits ?? [])
    .map((id) => POINT_BUY_TALENTS.find((t) => t.id === id)?.name)
    .filter(Boolean)
    .join(', ');
  const pointFlawNames = pointBuyFlaws
    .map((id) => POINT_BUY_FLAWS.find((f) => f.id === id)?.name)
    .filter(Boolean)
    .join(', ');
  const normDiff = normalizeDifficultyMode(difficulty);
  const diffProfile = getDifficultyProfile(difficulty);
  const diffNote =
    normDiff === 'IRONMAN'
      ? ' [Mode Ironman · 1 Simpanan · Skor 2.4x]'
      : normDiff === 'HARDCORE'
      ? ' [Mode Hardcore · Skor 2x]'
      : normDiff === 'STORY'
      ? ' [Mode Cerita]'
      : '';
  const builderSummary = hasBuilderMode
    ? ` Bakat: ${pointTraitNames || 'Standar'}${pointFlawNames ? ` · Tantangan: ${pointFlawNames}` : ''}.${diffNote}`
    : ` Bakat bawaan: ${talentDef.name} (${traitDef.name}).${diffNote}`;

  const introLog = isFast18
    ? `Prolog Fast-Track (Usia ${ageOffset} Thn): Lulusan ${options.initialS1Degree ? 'Sarjana S1' : 'SMA IPA'} asal ${birthPlace} (${bgDef.name}) dengan bekal Samapta awal (${initialSamapta}/100) & kas ${formatIdr(startingCash)}.${builderSummary} Siap menempuh jalur seleksi TNI maupun karier sipil!`
    : generation > 1 && options.inheritedFromName
    ? `Lahir di ${birthPlace} sebagai Generasi ke-${generation} penerus keluarga ${familyName} (${talentDef.name}, ${traitDef.name}), membawa semangat juang ${options.inheritedFromName} dan warisan ${formatIdr(startingCash)}.${diffNote}`
    : `Lahir di ${birthPlace} dari ${bgDef.name}. Ayahmu seorang ${fatherDesc}.${builderSummary}`;

  const resolvedStats: Stats = {
    health: baseHealth,
    fitness: baseFitness,
    discipline: baseDiscipline,
    intellect: baseIntellect + (options.initialS1Degree ? 8 : 0),
    mental: baseMental,
  };
  const resolvedDomicile: DomicileRegionId =
    options.domicile ??
    (Object.prototype.hasOwnProperty.call(DOMICILE_REGIONS, birthPlace)
      ? (birthPlace as DomicileRegionId)
      : 'Magelang');
  const macroEconomy = createInitialMacroEconomy();

  const initialState: CharacterState = {
    id: `char_${generation}_${Math.floor(rng() * 1_000_000)}`,
    generation,
    firstName,
    familyName,
    gender,
    birthYear,
    birthPlace,
    age: ageOffset,
    alive: true,
    causeOfDeath: null,

    background,
    talent,
    physicalTrait,
    dreamMatra,

    stats: resolvedStats,
    reputation: background === 'ELIT' ? 60 : background === 'PRAJURIT' ? 58 : 50,
    cashIdr: startingCash,
    dirtyCashIdr: 0,
    investmentsIdr: 0,
    assets: [],

    educationLevel: options.initialS1Degree ? 'Diploma / S1' : isFast18 ? 'SMA' : 'Belum Sekolah',
    schoolTrack: isFast18 ? 'SMA_IPA' : 'NEGERI',
    schoolGradeAvg: isFast18 ? 84 : 66,
    skckClean: true,
    violationsCount: 0,
    hasDrivingLicense: false,
    activeClub: isFast18 ? 'PASKIBRA' : null,
    hasS1Degree: Boolean(options.initialS1Degree),

    matra: null,
    korps: null,
    appointment: 'Warga Sipil',
    track: 'SIPIL',
    rankOrder: -1,
    peakRankOrder: -1,
    yearsInCurrentRank: 0,
    totalYearsServed: 0,
    samaptaScore: initialSamapta,
    samaptaBreakdown: fastBreakdown,
    meritPoints: 0,
    missionsCompleted: 0,
    medals: [],
    certifications: [],
    achievements: Array.from(
      new Set([
        ...(generation >= 2 ? ['ach_dinasti'] : []),
        ...(isFast18 ? ['ach_paskibra'] : []),
      ])
    ),
    traits: mergedTraits,
    failedEnlistmentCount: options.initialFailedSelection ? 1 : 0,
    lastSelectionFailure: null,
    alternativeCareer: null,
    tniDreamMissed: false,
    activeDeployment: null,
    yearlyTrainingCount: 0,
    yearlyActionsUsed: 0,
    yearlyFamilyChatIds: [],
    serviceInfractions: 0,
    enlistmentAttemptedThisYear: false,
    promotionAttemptedThisYear: false,
    injuryRecoveryYears: 0,

    family,
    rivals: startRivals,
    yearlyRivalSparIds: [],
    startMode,
    logs: [makeLog(ageOffset, birthYear + ageOffset, 'kehidupan', introLog, isFast18 ? `Mulai ${ageOffset} Thn` : undefined, rng)],
    pendingEvent: null,
    recentEventIds: [],
    inheritedFromName: options.inheritedFromName ?? null,
    heat: 0,
    ptdh: false,
    isJuntaLeader: false,
    syndicateJoined: false,
    syndicateSize: 0,
    syndicateLoyalty: 70,
    syndicateUpkeepPaidThisYear: true,
    syndicateUnpaidYears: 0,
    terrorCellJoined: false,
    terrorCellsCount: 0,
    eliteLoyalists: 0,
    launderedTotalIdr: 0,
    launderCountThisYear: 0,
    criminalRecordTier: 0,
    pendingTrial: null,
    prisonState: null,
    inheritedUndergroundLevel: options.inheritedUndergroundLevel ?? 0,
    coupAttemptedThisYear: false,
    difficulty,
    starterPresetId: options.starterPresetId,
    avatarConfig: resolvedAvatarConfig,
    selectedPointTraits: pointBuyTraits,
    selectedPointFlaws: pointBuyFlaws,
    fatigue: 8,
    simClock: {
      year: birthYear + ageOffset,
      month: 1,
      day: 1,
      hour: 8,
      minute: 0,
      weather: 'Cerah',
      dayOfYear: 1,
      totalDaysElapsed: 0,
    },
    weeklyRoutine: {
      physicalPct: 25,
      studyStaffPct: 20,
      businessPct: 15,
      familyPct: 15,
      restPct: 25,
    },
    pendingPaperwork: isFast18 || generation > 1 ? 2 : 0,
    saveSchemaVersion: PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION,
    subAttributes: createDefaultSubAttributes(resolvedStats, ageOffset, 8),
    personalValues: createDefaultPersonalValues(background, talent),
    domicile: resolvedDomicile,
    militaryRecord: null,
    civilianCareer:
      ageOffset >= 17
        ? {
            category: 'CORPORATE',
            roleId: '',
            roleTitle: 'Pencari Peluang Sipil',
            companyName: '',
            level: 0,
            maxLevel: 5,
            monthlySalaryIdr: 0,
            performanceScore: 70,
            monthsInRole: 0,
            probationMonthsLeft: 0,
            unemployedMonths: 0,
            severanceReceivedIdr: 0,
            layoffCount: 0,
            employerSatisfaction: 70,
            jobOffers: [],
            careerHistory: [],
          }
        : null,
    macroEconomy,
    householdFinance: createDefaultHouseholdFinance({ rankOrder: -1 }),
    financialLedger: [],
    businessEntities: {},
    consequenceQueue: [],
    analyticsHistory: [],
    notificationPrefs: {
      autoPauseOnP0: true,
      autoPauseOnP1: true,
      showP2Toasts: true,
      digestWeeklySitrep: false,
      lastEventTriggersById: {},
    },
    parentingStyle: 'DEMOKRATIS',
    custodyStatus: null,
    divorceCount: 0,
    ironmanLocked: diffProfile.ironmanSingleSave,
    archivedLogCount: 0,
    cumulativeLedger: createCumulativeLedgerSummary(startingCash),
    lifetimeInterestExpenseIdr: 0,
  };

  if (initialState.civilianCareer) {
    initialState.civilianCareer.jobOffers = generateCivilianJobOffers(initialState, rng);
  }
  initialState.nationalWorld = createInitialNationalWorld(resolvedDomicile, birthYear + ageOffset);
  initialState.locationProfile = ensureLocationProfile(initialState);
  initialState.healthProfile = ensureHealthProfile(initialState);
  initialState.personalNeeds = ensurePersonalNeeds(initialState);
  initialState.aiCompanies = ensureAICompanies(initialState, rng);
  initialState.tenders = generateRegionalTenders(initialState, rng);
  initialState.institutions = ensureInstitutionsForWorld(initialState, rng);
  initialState.vehicles = ensureVehicles(initialState);
  initialState.productCatalog = ensureProductCatalog(initialState);
  initialState.travelHistory = [];
  initialState.contracts = [];
  initialState.insurancePolicies = [];
  initialState.properties = [];
  initialState.dailyActivitiesDoneToday = [];
  initialState.dailyWorkDoneToday = false;
  initialState.personalMessages = [];
  initialState.worldNews = [];

  initialState.ambition = evaluateAmbitionProgress(
    initialState,
    options.ambitionId ?? 'PERWIRA_TINGGI'
  );
  initialState.analyticsHistory = [captureAnnualAnalyticsSnapshot(initialState)];

  return initialState;
}

export function createCharacterFromPreset(
  presetId: StarterPresetId,
  overrides: Partial<CreateCharacterOptions> = {}
): CharacterState {
  const spec = STARTER_PRESETS_V34.find((p) => p.id === presetId) ?? STARTER_PRESETS_V34[0];
  return createInitialCharacter({
    starterPresetId: spec.id,
    background: spec.background,
    birthPlace: spec.birthPlace,
    dreamMatra: spec.dreamMatra,
    talent: spec.talent,
    physicalTrait: spec.physicalTrait,
    startMode: spec.startMode,
    initialAge: spec.initialAgeOverride,
    initialS1Degree: spec.initialS1Degree,
    initialFailedSelection: spec.initialFailedSelection,
    startingCashOverrideIdr: spec.startingCashOverrideIdr,
    ambitionId: spec.defaultAmbition,
    ...overrides,
  });
}

export function validateParentDemographics(
  rawOccupation: string,
  fatherAge: number,
  rng: () => number = Math.random
): { occupation: string; statusTag?: string } {
  const isRetiredMilitary = /purnawirawan|purn\./i.test(rawOccupation);
  if (isRetiredMilitary && fatherAge < 53) {
    const tag = pickRandom(EARLY_RETIREMENT_REASONS, rng);
    return {
      occupation: rawOccupation,
      statusTag: tag,
    };
  }
  return { occupation: rawOccupation };
}

export function syncAchievements(state: CharacterState): CharacterState {
  const earned = new Set(state.achievements ?? []);
  if (state.activeClub) earned.add('ach_paskibra');
  if (state.hasDrivingLicense) earned.add('ach_sim');
  if (state.rankOrder >= 0) earned.add('ach_tni');
  if (state.samaptaScore >= 90) earned.add('ach_samapta_90');
  if (state.certifications.length >= 2) earned.add('ach_brevet_2');
  if (state.missionsCompleted >= 1 || state.medals.some((m) => m.includes('Santi Dharma') || m.includes('Dharma Nusa'))) {
    earned.add('ach_un_peacekeeper');
  }
  if (state.peakRankOrder >= 15) earned.add('ach_perwira_menengah');
  if (state.peakRankOrder >= 18) earned.add('ach_pati');
  const assetTotal = (state.assets ?? []).reduce((a, b) => a + b.valueIdr, 0);
  if (state.cashIdr + state.investmentsIdr + assetTotal >= 500_000_000) earned.add('ach_jutawan');
  if (state.generation >= 2) earned.add('ach_dinasti');
  const nextArr = Array.from(earned);
  if (nextArr.length === (state.achievements?.length ?? 0)) return state;
  return { ...state, achievements: nextArr };
}

export function getFullName(state: CharacterState): string {
  return `${state.firstName} ${state.familyName}`;
}

export function getRetirementAge(rankOrder: number): number {
  // Perwira Tinggi retires at 60, others at 58
  return rankOrder >= 18 ? 60 : 58;
}

export interface PromotionCheckResult {
  eligible: boolean;
  nextRank: RankDef | null;
  reasons: string[];
  isTierBridge: boolean;
  bridgeName: string | null;
}

export function checkPromotionEligibility(
  state: CharacterState
): PromotionCheckResult {
  if (state.track === 'SIPIL' || state.track === 'PENSIUN' || !state.matra) {
    return {
      eligible: false,
      nextRank: null,
      reasons: ['Harus berstatus prajurit aktif TNI.'],
      isTierBridge: false,
      bridgeName: null,
    };
  }

  if (state.rankOrder >= TNI_RANKS.length - 1) {
    return {
      eligible: false,
      nextRank: null,
      reasons: ['Sudah mencapai pangkat tertinggi (Bintang 4).'],
      isTierBridge: false,
      bridgeName: null,
    };
  }

  const currentRank = getRankDef(state.rankOrder);
  const nextRank = getRankDef(state.rankOrder + 1);
  const reasons: string[] = [];

  if (state.promotionAttemptedThisYear) {
    reasons.push('Sidang kepangkatan hanya diselenggarakan 1 kali per tahun.');
  }
  if (isPromotionFrozenByHeat(state)) {
    reasons.push(
      `Promosi dibekukan: Radar Intelijen mencapai ${state.heat ?? 0}% (turunkan < 50% lewat Pencucian Uang di tab Aset).`
    );
  }
  if (state.serviceInfractions > 0) {
    reasons.push(`Terdapat ${state.serviceInfractions} pelanggaran dinas aktif (Selesaikan pembinaan di tab Aksi).`);
  }
  if (state.yearsInCurrentRank < currentRank.minYearsInRank) {
    reasons.push(
      `Masa dinas di pangkat ini minimal ${currentRank.minYearsInRank} tahun (baru ${state.yearsInCurrentRank} thn).`
    );
  }
  if (state.stats.fitness < nextRank.reqFitness) {
    reasons.push(`Fisik minimal ${nextRank.reqFitness} (saat ini ${state.stats.fitness}).`);
  }
  if (state.stats.discipline < nextRank.reqDiscipline) {
    reasons.push(`Disiplin minimal ${nextRank.reqDiscipline} (saat ini ${state.stats.discipline}).`);
  }
  if (state.stats.intellect < nextRank.reqIntellect) {
    reasons.push(`Kecerdasan minimal ${nextRank.reqIntellect} (saat ini ${state.stats.intellect}).`);
  }
  if (state.samaptaScore < nextRank.reqSamapta) {
    reasons.push(`Skor Samapta Terpadu minimal ${nextRank.reqSamapta} (saat ini ${state.samaptaScore}).`);
  }
  if (state.meritPoints < nextRank.reqMerit) {
    reasons.push(`Poin Jasa/Prestasi minimal ${nextRank.reqMerit} (saat ini ${state.meritPoints}).`);
  }

  // Mandatory Military Education Gates
  if (nextRank.order === 6 && !state.certifications.includes('Para Dasar') && state.meritPoints < 180) {
    reasons.push('Alih golongan Bintara wajib memiliki Brevet Para Dasar atau Jasa 180+.');
  }
  if (nextRank.order === 12 && !state.certifications.includes('Bahasa Asing & Diplomasi')) {
    reasons.push('Alih golongan Perwira wajib lulus Kursus Bahasa Inggris & Diplomasi Militer.');
  }
  if (nextRank.order === 15 && !state.certifications.includes('Sesko TNI')) {
    reasons.push('Kenaikan ke Mayor WAJIB lulus Dikreg Seskoad / Seskoal / Seskoau.');
  }
  if (nextRank.order === 18) {
    if (!state.certifications.includes('Lemhannas RI')) {
      reasons.push('Kenaikan ke Perwira Tinggi WAJIB lulus Pendidikan Strategis Lemhannas RI.');
    }
    if (!state.certifications.includes('S2 Pertahanan Unhan')) {
      reasons.push('Kenaikan ke Perwira Tinggi WAJIB lulus Magister Strategi Pertahanan (S2 Unhan).');
    }
    if (state.medals.length < 2) {
      reasons.push(`Minimal memiliki 2 Satya Lencana kehormatan (saat ini ${state.medals.length}).`);
    }
    if (state.reputation < 75) {
      reasons.push(`Reputasi dinas minimal 75 (saat ini ${state.reputation}).`);
    }
  }

  const isTierBridge = currentRank.tier !== nextRank.tier;
  let bridgeName: string | null = null;
  if (isTierBridge) {
    if (nextRank.tier === 'BINTARA') bridgeName = 'Dikreg Secaba (Alih Golongan Bintara)';
    if (nextRank.tier === 'PERWIRA_PERTAMA') bridgeName = 'Dikreg Secapa (Alih Golongan Perwira)';
    if (nextRank.tier === 'PERWIRA_MENENGAH') bridgeName = 'Dikreg Seskoad / Seskoal / Seskoau';
    if (nextRank.tier === 'PERWIRA_TINGGI') bridgeName = 'Lemhannas & Sidang Wanjakti';
  }

  return {
    eligible: reasons.length === 0,
    nextRank,
    reasons,
    isTierBridge,
    bridgeName,
  };
}

export function promoteRank(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; promoted: boolean; message: string } {
  const check = checkPromotionEligibility(state);
  if (!check.eligible || !check.nextRank) {
    return {
      state,
      promoted: false,
      message: check.reasons[0] ?? 'Belum memenuhi syarat kenaikan pangkat.',
    };
  }

  const next = check.nextRank;
  const board = evaluateCompetitivePromotionBoard(state, rng);

  // Competitive Wanjakti / Selection Board for Pamen & Pati (order >= 15)
  const hasKoneksiMabes = (state.traits ?? []).includes('Koneksi Mabes');
  if (next.order >= 15) {
    const meritSurplus = Math.max(0, state.meritPoints - next.reqMerit);
    const baseProb = next.order >= 18 ? 0.56 : 0.72;
    const mabesBonus = hasKoneksiMabes ? 0.08 : 0;
    const bonusProb = Math.min(0.32, meritSurplus * 0.002 + (state.medals.length * 0.04) + (state.reputation - 50) * 0.003 + mabesBonus);
    const passOdds = Math.min(0.95, Math.max(0.45, baseProb + bonusProb));
    if (!board.passed || rng() >= passOdds) {
      const failMsg = `Sidang Dewan Kepangkatan (${next.order >= 18 ? 'Wanjakti' : 'Pamen'}) menunda usulanmu tahun ini: ${board.summary}`;
      return {
        promoted: false,
        message: failMsg,
        state: {
          ...state,
          promotionAttemptedThisYear: true,
          militaryRecord: board.updatedRecord,
          stats: applyDeltaToStats(state.stats, { mental: -4 }),
          logs: [
            makeLog(state.age, state.birthYear + state.age, 'karier', failMsg, `Peringkat #${board.boardRank}/${board.totalCandidates}`, rng),
            ...state.logs,
          ],
        },
      };
    }
  }

  let newTrack: CareerTrack = state.track;
  if (next.tier === 'BINTARA') newTrack = 'BINTARA';
  if (
    next.tier === 'PERWIRA_PERTAMA' ||
    next.tier === 'PERWIRA_MENENGAH' ||
    next.tier === 'PERWIRA_TINGGI'
  ) {
    newTrack = 'PERWIRA';
  }

  const rankName = getRankDisplayName(next.order, state.matra);
  const nextAppointment = getDefaultAppointment(next.order, state.matra);
  const totalMonthly = next.monthlySalaryIdr + next.benefit.positionAllowanceIdr;
  const logMsg = check.bridgeName
    ? `Lulus ${check.bridgeName}! Resmi dilantik naik pangkat menjadi ${rankName} dengan jabatan ${nextAppointment} (${board.summary}).`
    : `Surat Keputusan Panglima terbit: Naik pangkat menjadi ${rankName} (${nextAppointment}) · ${board.summary}`;

  const updatedState = syncAchievements({
    ...state,
    rankOrder: next.order,
    peakRankOrder: Math.max(state.peakRankOrder, next.order),
    appointment: nextAppointment,
    track: newTrack,
    yearsInCurrentRank: 0,
    promotionAttemptedThisYear: true,
    militaryRecord: board.updatedRecord,
    meritPoints: state.meritPoints + (hasKoneksiMabes ? 15 : 12),
    reputation: clampStat(state.reputation + 5),
    stats: applyDeltaToStats(state.stats, { mental: 8, discipline: 2 }),
    logs: [
      makeLog(
        state.age,
        state.birthYear + state.age,
        'karier',
        logMsg,
        `Pangkat: ${rankName} · Penghasilan ${formatIdr(totalMonthly)}/bln`,
        rng
      ),
      ...state.logs,
    ],
  });
  updatedState.ambition = evaluateAmbitionProgress(updatedState);

  return {
    promoted: true,
    message: logMsg,
    state: updatedState,
  };
}

export interface EnlistResult {
  state: CharacterState;
  accepted: boolean;
  message: string;
}

export interface SelectionCheckStage1 {
  passed: boolean;
  reasons: string[];
  rikkesScore: number;
  failedStage: SelectionStageName;
}

export function hasAcademyAccess(state: CharacterState): boolean {
  const traits = state.traits ?? [];
  if (state.schoolTrack === 'TARUNA_NUSANTARA' || traits.includes('Alumni SMA Taruna')) {
    return true;
  }
  if (state.schoolTrack === 'SMK' || traits.includes('Alumni SMK/IPS')) {
    return false;
  }
  // SMA_IPA or NEGERI general path requires high achievement (>= 82)
  return (state.schoolTrack === 'SMA_IPA' || state.schoolTrack === 'NEGERI') && state.schoolGradeAvg >= 82;
}

export function isPastAllTniAgeCaps(state: CharacterState): boolean {
  if (state.track !== 'SIPIL') return false;
  return state.hasS1Degree ? state.age > 28 : state.age > 24;
}

export function evaluateSelectionStage1(
  state: CharacterState,
  path: EnlistmentPathId
): SelectionCheckStage1 {
  const spec = ENLISTMENT_SPECS.find((s) => s.id === path) ?? ENLISTMENT_SPECS[0];
  const rikminReasons: string[] = [];
  const litpersReasons: string[] = [];
  const rikkesReasons: string[] = [];
  const traits = state.traits ?? [];

  if (state.prisonState) {
    rikminReasons.push('Tidak dapat mendaftar seleksi TNI selama menjalani hukuman penjara.');
  }
  if (state.ptdh || traits.includes('PTDH')) {
    rikminReasons.push('Berstatus PTDH (Pemberhentian Tidak Dengan Hormat), tertutup dari rekrutmen TNI.');
  }
  if (state.enlistmentAttemptedThisYear) {
    rikminReasons.push('Sudah menggunakan kuota pendaftaran TNI tahun ini (selesaikan masa tunggu +1 tahun).');
  }
  if (state.age < spec.minAge || state.age > spec.maxAge) {
    rikminReasons.push(`Usia jalur ${spec.schoolName} harus ${spec.minAge}–${spec.maxAge} tahun (saat ini ${state.age} thn).`);
  }
  if (spec.requiresS1 && !state.hasS1Degree) {
    rikminReasons.push('Jalur Pa PK TNI wajib memiliki ijazah Kuliah S1 (ambil di Aktivitas Masa Tunggu).');
  }
  if (path === 'PERWIRA' && !hasAcademyAccess(state)) {
    rikminReasons.push('Akses Akademi TNI hanya bagi lulusan SMA Taruna atau SMA IPA berprestasi (Rapor >= 82).');
  }
  if (spec.requiresCleanSkck && (!state.skckClean || traits.includes('Catatan Kepolisian'))) {
    rikminReasons.push('Catatan Kepolisian / SKCK bermasalah (lakukan Rehabilitasi SKCK di tab Aksi).');
  }
  const isStrictMode = state.difficulty === 'HARDCORE' || state.difficulty === 'IRONMAN';
  const hardcoreOffset = isStrictMode ? 4 : 0;
  const reqSchoolGrade = spec.minSchoolGrade + (isStrictMode ? 2 : 0);
  const reqDiscipline = spec.minDiscipline + hardcoreOffset;
  const reqIntellect = spec.minIntellect + hardcoreOffset;
  const reqHealth = spec.minHealth + hardcoreOffset;
  const reqFitness = spec.minFitness + hardcoreOffset;
  const hardcoreTag = isStrictMode ? ` (Mode ${state.difficulty})` : '';

  if (state.schoolGradeAvg < reqSchoolGrade) {
    rikminReasons.push(`Nilai Rapor Sekolah minimal ${reqSchoolGrade}${hardcoreTag} (saat ini ${state.schoolGradeAvg}).`);
  }
  if (state.cashIdr < spec.feeIdr) {
    rikminReasons.push(`Biaya administrasi berkas & seleksi butuh ${formatIdr(spec.feeIdr)}.`);
  }
  if (state.stats.discipline < reqDiscipline) {
    rikminReasons.push(`Disiplin minimal ${reqDiscipline}${hardcoreTag} (saat ini ${state.stats.discipline}).`);
  }
  if (state.stats.intellect < reqIntellect) {
    rikminReasons.push(`Kecerdasan minimal ${reqIntellect}${hardcoreTag} (saat ini ${state.stats.intellect}).`);
  }

  if (traits.includes('Catatan Keluarga Kelam')) {
    litpersReasons.push(
      'Gugur Tahap Litpers (Penelitian Personel): Terdapat stigma "Catatan Keluarga Kelam" akibat riwayat hukum/penjara orang tua. Tempuh karier bisnis sipil, warisi jaringan gelap, atau lakukan Ganti Marga Identitas di Tab Bayangan.'
    );
  }

  const trainedDrills = getTrainedDrillCount(state.samaptaBreakdown);
  if (trainedDrills < spec.minTrainedDrills) {
    rikkesReasons.push(`Wajib mengikuti minimal ${spec.minTrainedDrills} cabang latihan fisik berbeda (baru ${trainedDrills}/5).`);
  }
  if (traits.includes('Cedera Kambuhan')) {
    rikkesReasons.push('Cedera Kambuhan terdeteksi pada Rikkes (jalani Fisioterapi / Operasi Medis untuk menyembuhkan).');
  }
  if (state.stats.health < reqHealth) {
    rikkesReasons.push(`Kesehatan Rikkes minimal ${reqHealth}${hardcoreTag} (saat ini ${state.stats.health}).`);
  }
  if (state.stats.fitness < reqFitness) {
    rikkesReasons.push(`Fisik minimal ${reqFitness}${hardcoreTag} (saat ini ${state.stats.fitness}).`);
  }

  const reasons = [...rikminReasons, ...litpersReasons, ...rikkesReasons];
  const flaws = state.selectedPointFlaws ?? [];
  const flawPenalty = flaws.reduce((acc, fid) => {
    const fSpec = POINT_BUY_FLAWS.find((f) => f.id === fid);
    return acc + (fSpec?.rikkesPenalty ?? 0);
  }, 0);
  const traitBonus =
    (state.physicalTrait === 'POSTUR_PRIMA' ? 4 : state.physicalTrait === 'MATA_ELANG' ? 3 : 2) +
    (traits.includes('Juara Lari') ? 4 : 0) -
    (traits.includes('Cedera Kambuhan') ? 12 : 0) -
    flawPenalty;
  const rikkesScore = clampStat(
    state.stats.health * 0.55 + state.stats.fitness * 0.4 + traitBonus
  );

  const failedStage: SelectionStageName =
    rikminReasons.length > 0
      ? 'Rikmin'
      : litpersReasons.length > 0
      ? 'Litpers'
      : 'Rikkes';

  return {
    passed: reasons.length === 0,
    reasons,
    rikkesScore,
    failedStage,
  };
}

export function getPsikotesQuestionsForPath(
  path: EnlistmentPathId
): PsikotesQuestion[] {
  const spec = ENLISTMENT_SPECS.find((s) => s.id === path) ?? ENLISTMENT_SPECS[0];
  const primary = PSIKOTES_BANK.filter((q) => q.difficulty === spec.psikotesDifficulty);
  const fallback = PSIKOTES_BANK.filter((q) => q.difficulty !== spec.psikotesDifficulty);
  return [...primary, ...fallback].slice(0, spec.psikotesCount);
}

export function evaluatePantukhir(
  state: CharacterState,
  path: EnlistmentPathId,
  psikotesCorrect: number,
  psikotesTotal: number,
  targetMatra?: Matra
): { passed: boolean; compositeScore: number; passingScore: number; breakdown: string } {
  const spec = ENLISTMENT_SPECS.find((s) => s.id === path) ?? ENLISTMENT_SPECS[0];
  const traits = state.traits ?? [];
  const psikotesPct = psikotesTotal > 0 ? (psikotesCorrect / psikotesTotal) * 100 : 0;
  const schoolSpec = SCHOOL_TRACK_CATALOG.find((s) => s.id === state.schoolTrack);
  const citySpec = getCityOriginSpec(state.birthPlace);
  const effectiveMatra = targetMatra ?? (state.dreamMatra !== 'BEBAS' ? state.dreamMatra : undefined);
  const hasBuilderData =
    state.selectedPointTraits !== undefined ||
    state.difficulty !== undefined ||
    targetMatra !== undefined;

  const pointBuyBonus = (state.selectedPointTraits ?? []).reduce((acc, tid) => {
    const tSpec = POINT_BUY_TALENTS.find((t) => t.id === tid);
    return acc + (tSpec?.pantukhirBonus ?? 0);
  }, 0);
  const cityQuotaMod = hasBuilderData ? citySpec.quotaPantukhirDelta : 0;
  const cityMatraBonus =
    hasBuilderData && effectiveMatra && citySpec.matraAffinity === effectiveMatra
      ? citySpec.matraAffinityBonus
      : 0;
  const eyePenaltyAu =
    effectiveMatra === 'AU' && (state.selectedPointFlaws ?? []).includes('MINUS_MATA') ? -6 : 0;

  const talentBonus =
    (state.talent === 'TAKTIS' && (path === 'PERWIRA' || path === 'PA_PK') ? 4 : 0) +
    (state.background === 'PRAJURIT' ? 2 : 0) +
    (state.dreamMatra !== 'BEBAS' ? 1 : 0) +
    (traits.includes('Juara Lari') ? 3 : 0) +
    (traits.includes('Veteran Seleksi') ? 8 : 0) +
    (traits.includes('Koneksi Mabes') ? 10 : 0) +
    (schoolSpec?.pantukhirBonus ?? 0) +
    pointBuyBonus +
    cityQuotaMod +
    cityMatraBonus +
    eyePenaltyAu;

  const compositeScore = Math.round(
    psikotesPct * 0.35 +
      state.samaptaScore * 0.35 +
      state.stats.discipline * 0.2 +
      state.stats.health * 0.1 +
      talentBonus
  );

  const isStrictMode = state.difficulty === 'HARDCORE' || state.difficulty === 'IRONMAN';
  const passingScore = spec.passingCompositeScore + (isStrictMode ? 5 : 0);
  const samaptaOk = state.samaptaScore >= spec.minSamapta;
  const drillsOk = getTrainedDrillCount(state.samaptaBreakdown) >= spec.minTrainedDrills;
  const passed = samaptaOk && drillsOk && compositeScore >= passingScore;

  return {
    passed,
    compositeScore,
    passingScore,
    breakdown: `Psikotes ${Math.round(psikotesPct)} · Samapta ${state.samaptaScore}/${spec.minSamapta} · Nilai Akhir ${compositeScore}/${passingScore}${cityQuotaMod !== 0 ? ` (${citySpec.name} ${cityQuotaMod >= 0 ? '+' : ''}${cityQuotaMod})` : ''}${cityMatraBonus > 0 ? ` (+${cityMatraBonus} Matra ${effectiveMatra})` : ''}${traits.includes('Veteran Seleksi') ? ' (+8 Veteran Seleksi)' : ''}${traits.includes('Koneksi Mabes') ? ' (+10 Koneksi Mabes)' : ''}`,
  };
}

export function recordFailedEnlistmentAttempt(
  state: CharacterState,
  path: EnlistmentPathId,
  reasonText: string,
  rng: () => number = Math.random,
  options?: {
    stage?: SelectionStageName;
    reasons?: string[];
    advanceOneYear?: boolean;
  }
): CharacterState {
  const spec = ENLISTMENT_SPECS.find((s) => s.id === path) ?? ENLISTMENT_SPECS[0];
  const adminCost = Math.min(state.cashIdr, Math.round(spec.feeIdr * 0.5));
  const nextFailCount = (state.failedEnlistmentCount ?? 0) + 1;
  const prevTraits = [...(state.traits ?? [])];
  const unlockedVeteran = nextFailCount >= 3 && !prevTraits.includes('Veteran Seleksi');
  if (unlockedVeteran) {
    prevTraits.push('Veteran Seleksi');
  }

  const stage: SelectionStageName = options?.stage ?? 'Samapta / Pantukhir';
  const reasonsList =
    options?.reasons && options.reasons.length > 0 ? options.reasons : [reasonText];
  const failureReport: SelectionStageFailure = {
    path,
    pathLabel: spec.schoolName,
    stage,
    reasons: reasonsList,
    ageAtFailure: state.age,
  };

  const veteranNote = unlockedVeteran
    ? ' Ketangguhan mental membuahkan trait "Veteran Seleksi" (+8 bonus Psikotes & Pantukhir)!'
    : '';
  const msg = `Gugur Seleksi ${spec.schoolName} pada tahap ${stage}: ${reasonText}.${veteranNote} Gunakan masa tunggu 1 tahun untuk berbenah sebelum mendaftar kembali.`;

  let nextState: CharacterState = {
    ...state,
    traits: prevTraits,
    failedEnlistmentCount: nextFailCount,
    lastSelectionFailure: failureReport,
    enlistmentAttemptedThisYear: true,
    stats: applyDeltaToStats(state.stats, { mental: -4 }),
    logs: [
      makeLog(state.age, state.birthYear + state.age, 'karier', msg, `Gugur ${stage} (#${nextFailCount})`, rng),
      ...state.logs,
    ],
  };

  if (adminCost > 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'CAREER',
      fromAccount: 'Kas Pribadi',
      toAccount: `Administrasi Seleksi ${spec.schoolName}`,
      deltaCashIdr: -adminCost,
      note: `Biaya administrasi seleksi ${spec.schoolName} (${stage})`,
    });
  }

  if (options?.advanceOneYear) {
    const aged = advanceYear(nextState, rng, {
      suppressRandomEvents: true,
    });
    const nextAge = aged.age;
    const hitCap =
      aged.alive &&
      aged.track === 'SIPIL' &&
      !aged.alternativeCareer &&
      !aged.tniDreamMissed &&
      ((nextAge >= 25 && !aged.hasS1Degree) || nextAge >= 29);

    nextState = {
      ...aged,
      enlistmentAttemptedThisYear: true,
      pendingEvent: hitCap ? ALT_CAREER_EVENT : aged.pendingEvent,
    };
  }

  return nextState;
}

export function enlistTni(
  state: CharacterState,
  matra: Matra,
  path: EnlistmentPathId,
  rng: () => number = Math.random,
  korpsId?: string
): EnlistResult {
  if (!state.alive) {
    return { state, accepted: false, message: 'Karakter sudah wafat.' };
  }
  if (state.track !== 'SIPIL') {
    return { state, accepted: false, message: 'Kamu sudah terdaftar dalam dinas TNI.' };
  }

  const stage1 = evaluateSelectionStage1(state, path);
  const spec = ENLISTMENT_SPECS.find((s) => s.id === path) ?? ENLISTMENT_SPECS[0];

  const failures = [...stage1.reasons];
  if (state.samaptaScore < spec.minSamapta) {
    failures.push(`Skor Samapta Terpadu minimal ${spec.minSamapta} (saat ini ${state.samaptaScore})`);
  }

  if (failures.length > 0) {
    const failedState = recordFailedEnlistmentAttempt(state, path, failures[0], rng, {
      stage: stage1.reasons.length > 0 ? stage1.failedStage : 'Samapta / Pantukhir',
      reasons: failures,
    });
    return {
      accepted: false,
      message: `Gagal Seleksi ${spec.schoolName}: ${failures.join(', ')}.`,
      state: failedState,
    };
  }

  // Tight regional/national quota check for Akademi TNI if intellect is borderline
  const citySpec = getCityOriginSpec(state.birthPlace);
  const quotaCutRisk =
    citySpec.quotaTier === 'AFIRMASI'
      ? 0
      : (citySpec.quotaTier === 'KETAT' ? 0.22 : 0.15) * (state.difficulty === 'HARDCORE' ? 1.5 : 1);
  if (path === 'PERWIRA' && state.stats.intellect < 86 && rng() < quotaCutRisk) {
    const quotaMsg = `Nilai cukup, namun tersisih peringkat kuota ${citySpec.quotaTier === 'KETAT' ? `daerah ketat (${citySpec.name})` : 'nasional'} Akademi TNI tahun ini.`;
    return {
      accepted: false,
      message: quotaMsg,
      state: recordFailedEnlistmentAttempt(state, path, quotaMsg, rng, {
        stage: 'Samapta / Pantukhir',
        reasons: [quotaMsg],
      }),
    };
  }

  const startOrder = path === 'TAMTAMA' ? 0 : path === 'BINTARA' ? 6 : 12;
  const careerTrack: CareerTrack = path === 'PA_PK' ? 'PERWIRA' : path;
  const startRank = getRankDisplayName(startOrder, matra);
  const startAppointment = getDefaultAppointment(startOrder, matra);
  const defaultKorps = KORPS_BY_MATRA[matra][0].id;
  const chosenKorps = korpsId ?? defaultKorps;
  const matraName = getMatraFullName(matra);

  const bgDef = FAMILY_BACKGROUNDS.find((b) => b.id === state.background) ?? FAMILY_BACKGROUNDS[1];
  const gradAge = state.age + spec.trainingYears;
  const gradYear = state.birthYear + gradAge;
  const agedFamily = state.family.map((m) =>
    m.alive ? { ...m, age: m.age + spec.trainingYears } : m
  );

  const bgMentalBoost = state.background === 'PRASEJAHTERA' ? 4 : 0;
  const msg = `Lulus ${spec.schoolName} (${spec.trainingYears} thn pendidikan)! Resmi dilantik pada usia ${gradAge} thn sebagai prajurit ${matraName} (${chosenKorps}) berpangkat ${startRank} dengan jabatan ${startAppointment}. ${bgDef.selectionReaction}`;

  const dikmaRivals = generateBatchRivals(
    {
      firstName: state.firstName,
      familyName: state.familyName,
      matra,
      samaptaScore: state.samaptaScore,
      rankOrder: startOrder,
    },
    'DIKMA',
    rng
  );

  const enlistedDraft: CharacterState = syncAchievements({
    ...state,
    age: gradAge,
    family: agedFamily,
    rivals: dikmaRivals,
    matra,
    korps: chosenKorps,
    appointment: startAppointment,
    track: careerTrack,
    rankOrder: startOrder,
    peakRankOrder: Math.max(state.peakRankOrder, startOrder),
    educationLevel:
      path === 'PERWIRA' || path === 'PA_PK' ? 'Akmil / Dikmil' : state.educationLevel,
    yearsInCurrentRank: 0,
    yearlyActionsUsed: 0,
    yearlyTrainingCount: 0,
    enlistmentAttemptedThisYear: false,
    lastSelectionFailure: null,
    civilianCareer: null,
    reputation: clampStat(state.reputation + 8),
    stats: applyDeltaToStats(state.stats, {
      discipline: 6,
      mental: 6 + bgMentalBoost,
      fitness: 4,
    }),
    logs: [
      makeLog(
        gradAge,
        gradYear,
        'karier',
        msg,
        `${matraName} · ${startRank}`,
        rng
      ),
      ...state.logs,
    ],
  });

  const nextState = recordCashLedgerTransaction(
    {
      ...enlistedDraft,
      militaryRecord: createDefaultMilitaryRecord(enlistedDraft),
    },
    {
      category: 'CAREER',
      fromAccount: 'Kas Pribadi',
      toAccount: `Administrasi ${spec.schoolName}`,
      deltaCashIdr: -spec.feeIdr,
      note: `Biaya administrasi pelantikan ${spec.schoolName}`,
    }
  );
  nextState.ambition = evaluateAmbitionProgress(nextState);

  return {
    accepted: true,
    message: msg,
    state: nextState,
  };
}

export function applyTrainingResult(
  state: CharacterState,
  result: TrainingResult,
  rng: () => number = Math.random
): CharacterState {
  if (!state.alive) return state;

  // Age-gating: Balita (0-5) terkunci total; Usia 6-17 hanya latihan fisik dasar (pushup, lari, renang)
  if (state.age < 6) {
    return state;
  }
  const combatDrills: TrainingType[] = ['halang_rintang', 'menembak', 'senjata'];
  if (state.age < 18 && combatDrills.includes(result.type)) {
    return state;
  }

  // Overtraining injury risk beyond 3 intensive sessions/year
  if (state.yearlyTrainingCount >= 3) {
    const injuryMsg = `Overtraining! Memaksakan ${state.yearlyTrainingCount + 1}x latihan berat berdekatan menyebabkan cedera otot (Kesehatan -10, Mental -5, Kelelahan +18).`;
    return {
      ...state,
      yearlyTrainingCount: state.yearlyTrainingCount + 1,
      fatigue: clampStat((state.fatigue ?? 0) + 18, 0, 100),
      stats: applyDeltaToStats(state.stats, { health: -10, mental: -5 }),
      logs: [
        makeLog(
          state.age,
          state.birthYear + state.age,
          'latihan',
          injuryMsg,
          'Cedera Latihan',
          rng
        ),
        ...state.logs,
      ],
    };
  }

  // Kelelahan ekstrem (>= 95) mencegah latihan fisik intensif
  if ((state.fatigue ?? 0) >= 95) {
    return state;
  }

  const talentBoost =
    state.talent === 'ATLETIS' || (state.selectedPointTraits ?? []).includes('ATLETIS_ALAMI')
      ? 1.2
      : 1;
  const rawFitness = Math.round(
    (result.grade === 'A' ? 4 : result.grade === 'B' ? 3 : result.grade === 'C' ? 1 : 0) * talentBoost
  );
  const rawDiscipline =
    result.grade === 'A' ? 3 : result.grade === 'B' ? 2 : result.grade === 'C' ? 1 : 0;
  const rawMental = result.grade === 'A' ? 2 : result.grade === 'B' ? 1 : 0;

  const fitnessGain = computeEffectiveStatGain(state.stats.fitness, rawFitness, {
    age: state.age,
    fatigue: state.fatigue,
    burnout: state.subAttributes?.burnout,
    learningSpeed: state.subAttributes?.learningSpeed,
    domain: 'physical',
    difficulty: state.difficulty,
  });
  const disciplineGain = computeEffectiveStatGain(state.stats.discipline, rawDiscipline, {
    age: state.age,
    fatigue: state.fatigue,
    burnout: state.subAttributes?.burnout,
    learningSpeed: state.subAttributes?.learningSpeed,
    domain: 'general',
    difficulty: state.difficulty,
  });
  const mentalGain = computeEffectiveStatGain(state.stats.mental, rawMental, {
    age: state.age,
    fatigue: state.fatigue,
    burnout: state.subAttributes?.burnout,
    learningSpeed: state.subAttributes?.learningSpeed,
    domain: 'general',
    difficulty: state.difficulty,
  });
  const meritGain =
    state.track !== 'SIPIL' && state.track !== 'PENSIUN' && result.grade === 'A' ? 3 : 0;

  const prevBreakdown = state.samaptaBreakdown ?? { ...EMPTY_SAMAPTA_BREAKDOWN };
  const prevDrillScore = prevBreakdown[result.type] ?? 0;
  const updatedDrillScore =
    prevDrillScore === 0
      ? result.score
      : Math.max(
          prevDrillScore,
          Math.round(prevDrillScore * 0.25 + result.score * 0.75)
        );
  const nextBreakdown: Record<TrainingType, number> = {
    ...prevBreakdown,
    [result.type]: clampStat(updatedDrillScore),
  };
  const nextSamapta = computeCompositeSamapta(nextBreakdown, state.age);

  const labelMap: Record<TrainingResult['type'], string> = {
    pushup: state.age < 18 ? 'Push-Up Dasar' : 'Push-Up & Sit-Up Samapta',
    lari: state.age < 18 ? 'Lari Pagi Stamina' : 'Lari 12 Menit (Tes Cooper)',
    renang: 'Renang Dasar Militer',
    halang_rintang: 'Halang Rintang Tempur',
    menembak: 'Latihan Menembak Presisi',
    senjata: 'Bongkar Pasang Senjata SS2',
  };

  const capNote = state.age < 17 && nextSamapta >= 55 ? ' (Batas Maks Pelajar <17 Thn: 55)' : '';
  const summary = `Nilai ${result.grade} (${result.score}/100) · Samapta Terpadu ${nextSamapta}/100${capNote}`;
  const text = `Menyelesaikan ${labelMap[result.type]}: ${result.detailText}`;
  const nextFatigue = clampStat((state.fatigue ?? 0) + 14, 0, 100);
  const nextStats = applyDeltaToStats(state.stats, {
    fitness: fitnessGain,
    discipline: disciplineGain,
    mental: mentalGain,
  });

  return syncAchievements({
    ...state,
    samaptaBreakdown: nextBreakdown,
    samaptaScore: nextSamapta,
    meritPoints: state.meritPoints + meritGain,
    yearlyTrainingCount: state.yearlyTrainingCount + 1,
    fatigue: nextFatigue,
    stats: nextStats,
    subAttributes: updateSubAttributesFromCoreDelta(
      state.subAttributes,
      nextStats,
      state.age,
      { fitness: fitnessGain, discipline: disciplineGain, mental: mentalGain },
      nextFatigue
    ),
    logs: [
      makeLog(
        state.age,
        state.birthYear + state.age,
        'latihan',
        text,
        summary,
        rng
      ),
      ...state.logs,
    ],
  });
}

export function applyEventChoice(
  state: CharacterState,
  choiceId: string,
  rng: () => number = Math.random
): CharacterState {
  if (!state.pendingEvent || !state.alive) return state;

  const choice =
    state.pendingEvent.choices.find((c) => c.id === choiceId) ??
    state.pendingEvent.choices[0];
  const event = state.pendingEvent;

  const cashDelta = choice.delta.cashIdr ?? 0;
  let workingState = cashDelta !== 0
    ? recordCashLedgerTransaction(state, {
        category: event.category === 'operasi' || event.category === 'karier' ? 'CAREER' : event.category === 'aset' ? 'ASSET' : 'EVENT',
        fromAccount: cashDelta >= 0 ? `Peristiwa (${event.title})` : 'Kas Pribadi',
        toAccount: cashDelta >= 0 ? 'Kas Pribadi' : `Peristiwa (${event.title})`,
        deltaCashIdr: cashDelta,
        note: `${event.title}: ${choice.label}`,
      })
    : state;

  let newStats = applyDeltaToStats(state.stats, choice.delta);
  let newCash = workingState.cashIdr;
  let newMerit = Math.max(0, state.meritPoints + (choice.delta.meritPoints ?? 0));
  const newMedals = [...state.medals];
  if (choice.addMedal && !newMedals.includes(choice.addMedal)) {
    newMedals.push(choice.addMedal);
  }

  let alive: boolean = state.alive;
  let causeOfDeath = state.causeOfDeath;
  if (choice.riskDeathChance && rng() < choice.riskDeathChance) {
    alive = false;
    causeOfDeath = choice.deathReason ?? 'Gugur dalam tugas negara.';
    newStats = { ...newStats, health: 0 };
  } else if (newStats.health <= 0) {
    alive = false;
    causeOfDeath = 'Meninggal dunia akibat kondisi kesehatan kritis.';
  }

  const nextTraitsSet = new Set(state.traits ?? []);
  if (choice.addTraits) {
    for (const t of choice.addTraits) nextTraitsSet.add(t);
  }
  if (choice.removeTraits) {
    for (const t of choice.removeTraits) nextTraitsSet.delete(t);
  }

  let skckClean = state.skckClean;
  let violationsCount = state.violationsCount;
  if (choice.tarnishSkck) {
    skckClean = false;
    violationsCount += 1;
    nextTraitsSet.add('Catatan Kepolisian');
  }

  let serviceInfractions = state.serviceInfractions;
  if (choice.tarnishMilitaryRecord) {
    serviceInfractions += 1;
  }

  const nextSchoolTrack = choice.setSchoolTrack ?? state.schoolTrack;
  let nextAltCareer = state.alternativeCareer;
  let nextAppointment = state.appointment;
  let nextTniDreamMissed = state.tniDreamMissed;

  if (choice.setAlternativeCareer) {
    nextAltCareer = choice.setAlternativeCareer;
    nextTniDreamMissed = true;
    const altSpec = ALTERNATIVE_CAREER_CATALOG.find(
      (a) => a.id === choice.setAlternativeCareer
    );
    if (altSpec) {
      nextAppointment = altSpec.roleLabel;
    }
    nextTraitsSet.add('Pengabdi Sipil Tangguh');
  }

  const nextSchoolGrade = clampStat(state.schoolGradeAvg + (choice.schoolGradeDelta ?? 0));
  const nextReputation = clampStat(state.reputation + (choice.reputationDelta ?? 0));

  const closenessDelta = choice.familyClosenessDelta ?? 0;
  const updatedFamily =
    closenessDelta !== 0
      ? state.family.map((m) =>
          m.alive ? { ...m, closeness: clampStat(m.closeness + closenessDelta) } : m
        )
      : state.family;

  const logEntry = makeLog(
    state.age,
    state.birthYear + state.age,
    event.category,
    `${event.title}: ${choice.outcomeText}${choice.addMedal ? ` Dianugerahi ${choice.addMedal}.` : ''}`,
    choice.addTraits && choice.addTraits.length > 0
      ? `Trait: ${choice.addTraits.join(', ')}`
      : closenessDelta !== 0
      ? `Kedekatan Keluarga ${closenessDelta > 0 ? `+${closenessDelta}` : closenessDelta}`
      : undefined,
    rng
  );

  const nextSub = updateSubAttributesFromCoreDelta(
    state.subAttributes,
    newStats,
    state.age,
    choice.delta,
    state.fatigue ?? 8
  );

  const nextCharState: CharacterState = {
    ...workingState,
    alive,
    causeOfDeath,
    stats: newStats,
    subAttributes: nextSub,
    cashIdr: newCash,
    meritPoints: newMerit,
    skckClean,
    violationsCount,
    serviceInfractions,
    schoolTrack: nextSchoolTrack,
    schoolGradeAvg: nextSchoolGrade,
    reputation: nextReputation,
    traits: Array.from(nextTraitsSet),
    alternativeCareer: nextAltCareer,
    appointment: nextAppointment,
    tniDreamMissed: nextTniDreamMissed,
    family: updatedFamily,
    missionsCompleted:
      event.category === 'operasi' ? state.missionsCompleted + 1 : state.missionsCompleted,
    medals: newMedals,
    pendingEvent: null,
    logs: [logEntry, ...workingState.logs],
  };

  return {
    ...nextCharState,
    ambition: evaluateAmbitionProgress(nextCharState),
  };
}

function pickWeightedEvent(pool: LifeEvent[], rng: () => number): LifeEvent {
  const totalWeight = pool.reduce((sum, ev) => sum + Math.max(1, ev.weight ?? 1), 0);
  let target = rng() * totalWeight;
  for (const ev of pool) {
    target -= Math.max(1, ev.weight ?? 1);
    if (target <= 0) return ev;
  }
  return pool[pool.length - 1];
}

function pickRandomEventForAge(
  state: CharacterState,
  rng: () => number
): LifeEvent | null {
  const isTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const recent = state.recentEventIds ?? [];
  const hasActiveCivilianProfession = Boolean(state.civilianCareer?.roleId || state.alternativeCareer);
  const eligibleAll = LIFE_EVENTS.filter((ev) => {
    if (state.age < ev.minAge || state.age > ev.maxAge) return false;
    if (ev.requiresTni && !isTni) return false;
    if (ev.requiresCivilian && isTni) return false;
    if (ev.id === 'ev_jalan_pengabdian_lain' && hasActiveCivilianProfession) return false;
    if (ev.minRankOrder !== undefined && state.rankOrder < ev.minRankOrder) return false;
    return true;
  });

  if (eligibleAll.length === 0) return null;

  // Prioritize annual milestone event matching the exact age if unseen
  const milestoneMatch = eligibleAll.find(
    (ev) => ev.milestoneAge === state.age && !recent.includes(ev.id)
  );
  if (milestoneMatch) return milestoneMatch;

  // When actively deployed on Satgas, prioritize Family Dilemma / Letters from Home events
  if (state.activeDeployment) {
    const deploymentDilemmas = eligibleAll.filter(
      (ev) => ev.prefersDeployment && !recent.includes(ev.id)
    );
    if (deploymentDilemmas.length > 0 && rng() < 0.65) {
      return pickWeightedEvent(deploymentDilemmas, rng);
    }
  }

  const freshPool = eligibleAll.filter((ev) => !recent.includes(ev.id));
  const pool =
    freshPool.length > 0 ? freshPool : eligibleAll.filter((ev) => ev.id !== recent[0]);
  return pickWeightedEvent(pool.length > 0 ? pool : eligibleAll, rng);
}

function buildAnnualNarrativeLog(
  state: CharacterState,
  nextAge: number,
  nextYear: number,
  rng: () => number
): LogEntry {
  if (nextAge <= 5) {
    const toddlerByAge: Record<number, { text: string; summary: string }> = {
      1: {
        text: 'Belajar merangkak lincah dan mulai mengucapkan kata pertamanya di pelukan keluarga.',
        summary: 'Milestone Balita · Usia 1',
      },
      2: {
        text: 'Berlari kecil keliling halaman rumah sambil menirukan langkah tegap tentara.',
        summary: 'Tumbuh Kembang · Usia 2',
      },
      3: {
        text: 'Mulai berani bergaul dengan teman sebaya di lingkungan sekitar dan menggemari lagu kebangsaan.',
        summary: 'Sosialisasi Awal · Usia 3',
      },
      5: {
        text: 'Menyelesaikan tahun terakhir TK dengan penuh semangat, bersiap memasuki Sekolah Dasar tahun depan.',
        summary: 'Siap Masuk SD · Usia 5',
      },
    };
    const hit = toddlerByAge[nextAge] ?? {
      text: 'Tumbuh sehat di bawah asuhan hangat orang tua dan mulai mengenal kedisiplinan dasar di rumah.',
      summary: 'Fase Balita',
    };
    return makeLog(nextAge, nextYear, 'kehidupan', hit.text, hit.summary, rng);
  }

  if (nextAge <= 17 && state.track === 'SIPIL') {
    const schoolSpec =
      SCHOOL_TRACK_CATALOG.find((s) => s.id === state.schoolTrack) ?? SCHOOL_TRACK_CATALOG[0];
    const pool = [
      {
        text: `Mengikuti kegiatan belajar dan upacara rutin di ${schoolSpec.shortLabel} (Rata-rata Rapor: ${state.schoolGradeAvg}).`,
        summary: `Rapor ${state.schoolGradeAvg}/100`,
      },
      {
        text: `Menjaga ritme kebugaran dasar dan memperdalam wawasan kebangsaan bersama teman sekolah.`,
        summary: schoolSpec.shortLabel,
      },
      {
        text: `Melatih ketertiban waktu belajar serta membantu orang tua di rumah sepulang sekolah.`,
        summary: `Fase Pelajar`,
      },
    ];
    const chosen = pickRandom(pool, rng);
    return makeLog(nextAge, nextYear, 'pendidikan', chosen.text, chosen.summary, rng);
  }

  if (state.track !== 'SIPIL' && state.track !== 'PENSIUN') {
    const rankName = getRankDisplayName(state.rankOrder, state.matra);
    const pool = [
      {
        text: `Menjalani tugas dinas harian sebagai ${rankName} (${state.appointment}) dengan kesiapsiagaan penuh di kesatuan.`,
        summary: `${rankName}`,
      },
      {
        text: `Mengikuti apel kesiapsiagaan markas, pembinaan jasmani satuan, serta evaluasi kondite tahunan prajurit.`,
        summary: `Dinas ${state.totalYearsServed + 1} Thn`,
      },
      {
        text: `Menjaga kekompakan regu dan kehormatan korps ${state.korps ?? 'TNI'} sepanjang tahun penugasan.`,
        summary: state.korps ?? 'TNI Aktif',
      },
    ];
    const chosen = pickRandom(pool, rng);
    return makeLog(nextAge, nextYear, 'karier', chosen.text, chosen.summary, rng);
  }

  if (state.track === 'PENSIUN') {
    const chosen = pickRandom(
      [
        {
          text: 'Menikmati masa purnawirawan dengan berolahraga ringan pagi hari dan membimbing generasi penerus keluarga.',
          summary: 'Masa Purna Bakti',
        },
        {
          text: 'Menghabiskan waktu tenang di rumah bersama keluarga sambil mengikuti perkembangan pertahanan tanah air.',
          summary: 'Kehidupan Purnawirawan',
        },
      ],
      rng
    );
    return makeLog(nextAge, nextYear, 'kehidupan', chosen.text, chosen.summary, rng);
  }

  const adultCiv = pickRandom(
    [
      {
        text: 'Bekerja mandiri sebagai warga sipil sambil terus mempersiapkan syarat fisik dan berkas jika ingin mendaftar TNI.',
        summary: 'Warga Sipil',
      },
      {
        text: 'Menjaga kesehatan, mengasah wawasan, dan mengelola tabungan pribadi sepanjang tahun.',
        summary: 'Kehidupan Sipil',
      },
    ],
    rng
  );
  return makeLog(nextAge, nextYear, 'kehidupan', adultCiv.text, adultCiv.summary, rng);
}

export function advanceYear(
  state: CharacterState,
  rng: () => number = Math.random,
  options?: {
    alwaysTriggerEvent?: boolean;
    suppressRandomEvents?: boolean;
    skipMonthlyPayrollCash?: boolean;
  }
): CharacterState {
  if (!state.alive || state.pendingEvent || state.pendingTrial) return state;

  const nextAge = state.age + 1;
  const nextYear =
    options?.skipMonthlyPayrollCash && state.simClock?.year
      ? state.simClock.year
      : Math.max(state.simClock?.year ? state.simClock.year + 1 : 0, state.birthYear + nextAge);
  const newLogs = [...state.logs];
  const bgDef = FAMILY_BACKGROUNDS.find((b) => b.id === state.background) ?? FAMILY_BACKGROUNDS[1];

  // 0. If currently incarcerated, advance prison term & skip outside job/events
  let nextPrisonState = state.prisonState ?? null;
  let nextAppointment = state.appointment;
  let killedInCell = false;
  if (nextPrisonState) {
    const pRes = progressPrisonYear(state, nextAge, nextYear, rng);
    nextPrisonState = pRes.prisonState;
    nextAppointment = pRes.appointment;
    killedInCell = Boolean(pRes.killedInCell);
    newLogs.unshift(pRes.log);
  }

  // 1. Education progression & school track effects
  let educationLevel = state.educationLevel;
  let schoolTrack = state.schoolTrack ?? 'NEGERI';
  let cashIdr = state.cashIdr;
  let investmentsIdr = state.investmentsIdr;
  let nextHoldings = state.investmentHoldings;
  let nextLoans = state.loans ?? [];
  let loanArrearsCount = state.loanArrearsCount ?? 0;
  let financeMentalBonus = 0;

  if (nextAge === 4) {
    educationLevel = 'TK';
    newLogs.unshift(makeLog(nextAge, nextYear, 'pendidikan', 'Memulai pendidikan Taman Kanak-Kanak (TK) dan belajar baris-berbaris sederhana.', 'Masuk TK', rng));
  } else if (nextAge === 6) {
    educationLevel = 'SD';
    const pocket = bgDef.pocketMoneySdIdr;
    cashIdr += pocket;
    newLogs.unshift(
      makeLog(
        nextAge,
        nextYear,
        'pendidikan',
        `Masuk Sekolah Dasar (SD)! Latihan fisik dasar kini terbuka dan mulai menerima uang saku tahunan (${formatIdr(pocket)}/thn).`,
        `+${formatIdr(pocket)} Uang Saku`,
        rng
      )
    );
  } else if (nextAge === 12) {
    educationLevel = 'SMP';
    const pocket = bgDef.pocketMoneySmpIdr;
    cashIdr += pocket;
    newLogs.unshift(
      makeLog(
        nextAge,
        nextYear,
        'pendidikan',
        `Lulus SD dan melanjutkan ke SMP! Uang saku naik menjadi ${formatIdr(pocket)}/thn dan jalur sekolah unggulan bisa dipilih di tab Aksi.`,
        `+${formatIdr(pocket)} Uang Saku`,
        rng
      )
    );
  } else if (nextAge === 15) {
    educationLevel = 'SMA';
    const schoolSpec = SCHOOL_TRACK_CATALOG.find((s) => s.id === schoolTrack) ?? SCHOOL_TRACK_CATALOG[0];
    newLogs.unshift(
      makeLog(
        nextAge,
        nextYear,
        'pendidikan',
        `Memasuki jenjang menengah atas di ${schoolSpec.name}. Rapor & pilihan sekolah kini menentukan kesiapan seleksi TNI.`,
        schoolSpec.shortLabel,
        rng
      )
    );
  } else if (nextAge === 18 && state.track === 'SIPIL') {
    const gradGift = state.generation === 1 && state.startMode !== 'FAST_TRACK_18' ? bgDef.graduationGiftIdr : 0;
    if (gradGift > 0) cashIdr += gradGift;
    newLogs.unshift(
      makeLog(
        nextAge,
        nextYear,
        'pendidikan',
        `Lulus SMA/SMK! Pintu seleksi TNI (Tamtama, Bintara, maupun Akademi TNI) & Latihan Tempur Penuh kini terbuka di tab Karier & Latihan.${gradGift > 0 ? ` Keluarga (${bgDef.name}) menyerahkan bekal awal ${formatIdr(gradGift)}.` : ''}`,
        gradGift > 0 ? `Usia 18 · +${formatIdr(gradGift)}` : 'Usia 18 · Siap Mengabdi',
        rng
      )
    );
  }

  // Annual school pocket money (ages 7..17, age 6 and 12 already handled above)
  if (state.track === 'SIPIL' && nextAge >= 7 && nextAge <= 17 && nextAge !== 12) {
    const annualPocket = nextAge <= 11 ? bgDef.pocketMoneySdIdr : bgDef.pocketMoneySmpIdr;
    cashIdr += annualPocket;
  }

  // School track tuition / internship grant (ages 12..17)
  let schoolFitnessDelta = 0;
  let schoolDisciplineDelta = 0;
  let schoolIntellectDelta = 0;
  let schoolMentalDelta = 0;

  if (state.track === 'SIPIL' && nextAge >= 12 && nextAge <= 17) {
    const activeSchool = SCHOOL_TRACK_CATALOG.find((s) => s.id === schoolTrack) ?? SCHOOL_TRACK_CATALOG[0];
    const scholarship =
      schoolTrack === 'TARUNA_NUSANTARA' &&
      (state.background === 'PRAJURIT' || state.schoolGradeAvg >= 84);
    const tuition = scholarship ? 0 : activeSchool.annualTuitionIdr;
    if (tuition > 0 && cashIdr >= tuition) {
      cashIdr -= tuition;
    } else if (tuition > 0 && cashIdr < tuition && nextAge >= 15) {
      // Fallback to Negeri if unable to afford private semi-military tuition
      schoolTrack = 'NEGERI';
      newLogs.unshift(
        makeLog(
          nextAge,
          nextYear,
          'pendidikan',
          `Biaya SPP ${activeSchool.shortLabel} (${formatIdr(tuition)}) belum mencukupi, melanjutkan pendidikan di Sekolah Negeri.`,
          'Pindah ke Negeri',
          rng
        )
      );
    }

    if (schoolTrack === 'SMK' && nextAge >= 15) {
      cashIdr += activeSchool.annualGrantIdr;
    }

    const appliedSchool = SCHOOL_TRACK_CATALOG.find((s) => s.id === schoolTrack) ?? SCHOOL_TRACK_CATALOG[0];
    schoolFitnessDelta += appliedSchool.annualDelta.fitness ?? 0;
    schoolDisciplineDelta += appliedSchool.annualDelta.discipline ?? 0;
    schoolIntellectDelta += appliedSchool.annualDelta.intellect ?? 0;
    schoolMentalDelta += appliedSchool.annualDelta.mental ?? 0;
  }

  // 2. Career, salary, retirement
  let track = state.track;
  let yearsInCurrentRank = state.yearsInCurrentRank;
  let totalYearsServed = state.totalYearsServed;

  if (nextPrisonState || state.prisonState) {
    // Incarcerated: no salary, no pension, no civilian wage
  } else if (track !== 'SIPIL' && track !== 'PENSIUN') {
    yearsInCurrentRank += 1;
    totalYearsServed += 1;
    const rankDef = getRankDef(state.rankOrder);
    if (!options?.skipMonthlyPayrollCash) {
      const annualIncome = (rankDef.monthlySalaryIdr + rankDef.benefit.positionAllowanceIdr) * 12;
      const dependents = state.family.filter((f) => f.alive && (f.relation === 'Anak' || f.relation === 'Pasangan')).length;
      const housingDiscount = rankDef.order >= 6 ? 4_000_000 : 0;
      const livingCost = Math.max(8_000_000, 18_000_000 + dependents * 7_500_000 - housingDiscount);
      const netSavings = annualIncome - livingCost;
      cashIdr = Math.max(0, cashIdr + netSavings);
    }

    const retireAge = getRetirementAge(state.rankOrder);
    if (nextAge >= retireAge) {
      track = 'PENSIUN';
      const rankTitle = getRankDisplayName(state.rankOrder, state.matra);
      newLogs.unshift(
        makeLog(
          nextAge,
          nextYear,
          'karier',
          `Memasuki masa Purna Tugas (Pensiun) dengan pangkat terakhir ${rankTitle} (Purn.) setelah ${totalYearsServed} tahun mengabdi kepada negara.`,
          'Purnawirawan TNI',
          rng
        )
      );
    }
  } else if (track === 'PENSIUN') {
    if (!options?.skipMonthlyPayrollCash) {
      const rankDef = getRankDef(state.rankOrder);
      const pensionAnnual = Math.round(rankDef.monthlySalaryIdr * 0.7 * 12);
      cashIdr = Math.max(0, cashIdr + pensionAnnual - 15_000_000);
    }
  } else if (nextAge >= 18) {
    if (!options?.skipMonthlyPayrollCash) {
      // Civilian income: either alternative career (Basarnas/Damkar/Komcad/Logistik) or modest job
      if (state.alternativeCareer) {
        const altSpec = ALTERNATIVE_CAREER_CATALOG.find((a) => a.id === state.alternativeCareer);
        const netAlt = altSpec ? altSpec.annualIncomeIdr - 12_000_000 : 8_000_000;
        cashIdr += netAlt;
      } else {
        cashIdr += state.isJuntaLeader ? 180_000_000 : 3_500_000;
      }
    }
  }

  // Annual family upkeep for Tulang Punggung Keluarga flaw (age 18+, not imprisoned, turn-based only since continuous includes monthly breakdown)
  if (
    !options?.skipMonthlyPayrollCash &&
    !nextPrisonState &&
    nextAge >= 18 &&
    (state.selectedPointFlaws ?? []).includes('TULANG_PUNGGUNG')
  ) {
    const familySupport = Math.min(Math.max(0, cashIdr), 1_800_000);
    if (familySupport > 0) {
      cashIdr -= familySupport;
      newLogs.unshift(
        makeLog(
          nextAge,
          nextYear,
          'keluarga',
          `Kewajiban Tulang Punggung Keluarga: mengirim nafkah rutin ${formatIdr(familySupport)} kepada keluarga.`,
          `-${formatIdr(familySupport)} Nafkah`,
          rng
        )
      );
    }
  }

  // Active deployment multi-year tracking & completion
  let activeDeployment: ActiveDeployment | null = state.activeDeployment;
  let meritPoints = state.meritPoints;
  let missionsCompleted = state.missionsCompleted;
  let medals = [...state.medals];
  let reputation = state.reputation;

  if (activeDeployment && track !== 'SIPIL' && track !== 'PENSIUN') {
    cashIdr += activeDeployment.annualBonusIdr;
    const rem = activeDeployment.yearsRemaining - 1;
    if (rem <= 0) {
      meritPoints += activeDeployment.meritReward;
      missionsCompleted += 1;
      reputation = clampStat(reputation + 8);
      if (!medals.includes(activeDeployment.medalReward)) {
        medals.push(activeDeployment.medalReward);
      }
      newLogs.unshift(
        makeLog(
          nextAge,
          nextYear,
          'operasi',
          `Menuntaskan penugasan ${activeDeployment.name} dengan gemilang! Meraih ${activeDeployment.medalReward} (+${activeDeployment.meritReward} Jasa).`,
          activeDeployment.medalReward,
          rng
        )
      );
      activeDeployment = null;
    } else {
      activeDeployment = { ...activeDeployment, yearsRemaining: rem };
      newLogs.unshift(
        makeLog(
          nextAge,
          nextYear,
          'operasi',
          `Sedang bertugas di ${activeDeployment.name} (sisa ${rem} thn). Menerima tunjangan operasi ${formatIdr(activeDeployment.annualBonusIdr)}.`,
          undefined,
          rng
        )
      );
    }
  }

  // Asset passive income, maintenance & appreciation (BitLife style)
  let updatedAssets = state.assets;
  if (state.assets.length > 0) {
    let netAssetCash = 0;
    updatedAssets = state.assets.map((a) => {
      netAssetCash += a.annualIncomeIdr - a.annualCostIdr;
      const appRate = a.category === 'properti' || a.category === 'usaha' ? 1.05 : 0.92;
      return { ...a, valueIdr: Math.round(a.valueIdr * appRate) };
    });
    if (!options?.skipMonthlyPayrollCash) {
      cashIdr += netAssetCash;
    }
  }

  let annualInterestPaidIdr = 0;
  // Realistic Investments (Emas/Deposito/SBN) & KPR/KUR Loan Installments
  if (!nextPrisonState && (investmentsIdr > 0 || (state.loans?.length ?? 0) > 0 || state.investmentHoldings)) {
    const finRes = processAnnualFinance({ ...state, cashIdr, investmentsIdr }, rng);
    cashIdr += finRes.cashDelta;
    annualInterestPaidIdr += finRes.interestPaidIdr;
    investmentsIdr = finRes.updatedInvestmentsIdr;
    nextHoldings = finRes.updatedHoldings;
    nextLoans = finRes.updatedLoans;
    loanArrearsCount += finRes.arrearsAdded;
    financeMentalBonus += finRes.mentalBonus;
    for (const fl of finRes.logs) {
      newLogs.unshift(fl);
    }
  }

  // 3. Family aging & natural parent passing
  const updatedFamily: FamilyMember[] = state.family.map((member) => {
    if (!member.alive) return member;
    const mAge = member.age + 1;
    let mAlive = true;
    if ((member.relation === 'Ayah' || member.relation === 'Ibu') && mAge >= 74) {
      const deathProb = mAge >= 86 ? 0.35 : 0.12;
      if (rng() < deathProb) {
        mAlive = false;
        newLogs.unshift(
          makeLog(
            nextAge,
            nextYear,
            'keluarga',
            `${member.relation} tercinta (${member.name}) berpulang ke Rahmatullah di usia ${mAge} tahun.`,
            undefined,
            rng
          )
        );
      }
    }
    return { ...member, age: mAge, alive: mAlive };
  });

  // 4. Natural stat aging curve + school track + school club passive gains
  let healthDelta = 0;
  let fitnessDelta = schoolFitnessDelta;
  let disciplineDelta = schoolDisciplineDelta;
  let mentalDelta = schoolMentalDelta;
  let intellectDelta = (nextAge <= 12 ? 1 : 0) + schoolIntellectDelta;

  if (nextAge <= 18 && state.activeClub) {
    const club = CLUB_CATALOG.find((c) => c.id === state.activeClub);
    if (club) {
      healthDelta += club.annualDelta.health ?? 0;
      fitnessDelta += club.annualDelta.fitness ?? 0;
      disciplineDelta += club.annualDelta.discipline ?? 0;
      intellectDelta += club.annualDelta.intellect ?? 0;
      mentalDelta += club.annualDelta.mental ?? 0;
    }
  }

  if (nextAge > 45) {
    healthDelta += nextAge > 68 ? -4 : -2;
    fitnessDelta += nextAge > 60 ? -3 : -1;
  } else if (nextAge <= 15) {
    fitnessDelta += 1;
  }

  if (nextPrisonState) {
    healthDelta -= nextPrisonState.isLifeSentence ? 4 : 2;
    mentalDelta -= nextPrisonState.isLifeSentence ? 3 : 1;
  }

  // Recurring injury penalty if unhealed
  if ((state.traits ?? []).includes('Cedera Kambuhan') && state.stats.fitness < 75) {
    healthDelta -= 2;
  }

  // School grade decays slightly if not studying during school years
  const schoolGradeAvg =
    nextAge >= 7 && nextAge <= 18 && (state.weeklyRoutine?.studyStaffPct ?? 0) < 15
      ? clampStat(state.schoolGradeAvg - 1, 35, 100)
      : state.schoolGradeAvg;

  // Multi-drill Samapta breakdown decays annually so soldiers must stay active
  const drillDecay = nextAge > 40 ? 6 : 4;
  const prevBreakdown = state.samaptaBreakdown ?? { ...EMPTY_SAMAPTA_BREAKDOWN };
  const decayedBreakdown: Record<TrainingType, number> = {
    pushup: Math.max(0, (prevBreakdown.pushup ?? 0) - drillDecay),
    lari: Math.max(0, (prevBreakdown.lari ?? 0) - drillDecay),
    renang: Math.max(0, (prevBreakdown.renang ?? 0) - drillDecay),
    halang_rintang: Math.max(0, (prevBreakdown.halang_rintang ?? 0) - drillDecay),
    menembak: Math.max(0, (prevBreakdown.menembak ?? 0) - drillDecay),
    senjata: Math.max(0, (prevBreakdown.senjata ?? 0) - drillDecay),
  };
  const decayedSamapta = computeCompositeSamapta(decayedBreakdown, nextAge);

  let updatedStats = applyDeltaToStats(state.stats, {
    health: healthDelta,
    fitness: fitnessDelta,
    discipline: disciplineDelta - (loanArrearsCount > (state.loanArrearsCount ?? 0) ? 3 : 0),
    intellect: intellectDelta,
    mental: mentalDelta + financeMentalBonus,
  });

  // Apply v34 age & inactivity decay + burnout feedback
  const decayResult = applyInactivityAndAgeDecay({
    ...state,
    age: nextAge,
    stats: updatedStats,
  });
  updatedStats = decayResult.stats;
  const nextSubAttributes = decayResult.subAttributes;
  if (decayResult.burnoutAlert) {
    newLogs.unshift(
      makeLog(
        nextAge,
        nextYear,
        'kesehatan',
        'Peringatan Kelelahan Kronis (Burnout): Tambah waktu istirahat atau cuti keluarga agar kondisi tidak merosot.',
        'Burnout Kritis',
        rng
      )
    );
  }

  // 5. Mortality check
  const diffProfile = getDifficultyProfile(state.difficulty);
  let alive: boolean = true;
  let causeOfDeath: string | null = null;
  if (killedInCell) {
    alive = false;
    updatedStats = { ...updatedStats, health: 0 };
    causeOfDeath = `Dibunuh di dalam sel tahanan oleh sindikat pembalas (Risiko Justice Collaborator).`;
  } else if (updatedStats.health <= 0) {
    alive = false;
    causeOfDeath = 'Meninggal dunia karena kondisi kesehatan menurun.';
  } else if (nextAge >= 72) {
    const oldAgeRisk =
      nextAge >= 92 ? 0.55 : nextAge >= 85 ? 0.28 : nextAge >= 78 ? 0.12 : 0.04;
    const adjustedRisk = Math.max(0.01, (oldAgeRisk - (updatedStats.health - 50) * 0.001) * diffProfile.riskMult);
    if (rng() < adjustedRisk) {
      alive = false;
      causeOfDeath = `Wafat dengan tenang karena usia senja di umur ${nextAge} tahun.`;
    }
  }

  if (!alive && !killedInCell) {
    newLogs.unshift(
      makeLog(
        nextAge,
        nextYear,
        'kehidupan',
        `${getFullName(state)} wafat pada usia ${nextAge} tahun. ${causeOfDeath}`,
        undefined,
        rng
      )
    );
  }

  // 6. Trigger age-cap "Jalan Pengabdian Lain" OR milestone / weighted annual life event (skip while imprisoned)
  let pendingEvent: LifeEvent | null = null;
  let recentEventIds = state.recentEventIds ?? [];
  if (alive && !nextPrisonState && !state.prisonState && !options?.suppressRandomEvents) {
    const hitTniHardCap =
      track === 'SIPIL' &&
      !state.ptdh &&
      !state.alternativeCareer &&
      !state.tniDreamMissed &&
      ((nextAge >= 25 && !state.hasS1Degree) || nextAge >= 29);

    if (hitTniHardCap) {
      pendingEvent = ALT_CAREER_EVENT;
      recentEventIds = [ALT_CAREER_EVENT.id, ...recentEventIds].slice(0, 4);
    } else {
      const shouldTrigger = options?.alwaysTriggerEvent ? true : rng() < 0.85;
      if (shouldTrigger) {
        pendingEvent = pickRandomEventForAge(
          { ...state, age: nextAge, track, recentEventIds },
          rng
        );
        if (pendingEvent) {
          recentEventIds = [pendingEvent.id, ...recentEventIds].slice(0, 4);
        }
      }
    }
  }

  // 6b. Syndicate loyalty / unpaid upkeep whistleblower check & Heat gentle cooldown below 50%
  const synCheck = checkAnnualSyndicateBetrayal(
    { ...state, alive, prisonState: nextPrisonState },
    nextAge,
    nextYear,
    rng
  );
  if (synCheck.log) {
    newLogs.unshift(synCheck.log);
  }
  const heatFloor = getMinimumHeatFloor(state);
  const nextHeat = synCheck.pendingTrial
    ? synCheck.heat
    : synCheck.heat > heatFloor && synCheck.heat < 50
    ? Math.max(heatFloor, synCheck.heat - 2)
    : Math.max(heatFloor, synCheck.heat);

  // Guarantee at least 1 narrative chronicle entry every +1 year if alive and no log added yet for nextAge
  if (alive && !newLogs.some((l) => l.age === nextAge)) {
    newLogs.unshift(
      buildAnnualNarrativeLog(
        {
          ...state,
          age: nextAge,
          track,
          schoolTrack,
          schoolGradeAvg,
          totalYearsServed,
        },
        nextAge,
        nextYear,
        rng
      )
    );
  }

  // 7. Batch Rivals generation at age 15 (SMA) or yearly progression
  let nextRivals = state.rivals ?? [];
  if (alive) {
    if (nextAge >= 15 && nextRivals.length === 0) {
      nextRivals = generateBatchRivals(
        {
          firstName: state.firstName,
          familyName: state.familyName,
          matra: state.matra,
          samaptaScore: decayedSamapta,
          rankOrder: state.rankOrder,
        },
        state.rankOrder >= 0 ? 'DIKMA' : 'SMA',
        rng
      );
    } else if (nextRivals.length > 0) {
      nextRivals = progressBatchRivalsOnYear(nextRivals, nextAge, track, rng);
    }
  }

  // Refresh civilian career offers for youth (17+) / civilian / retired soldiers
  const nextCivilianCareer =
    (track === 'SIPIL' || track === 'PENSIUN') && nextAge >= 17
      ? {
          ...(state.civilianCareer ?? {
            category: 'CORPORATE' as const,
            roleId: '',
            roleTitle: track === 'PENSIUN' ? 'Purnawirawan (Siap Karier Kedua)' : 'Pencari Kerja Sipil',
            companyName: '',
            level: 0,
            maxLevel: 5,
            monthlySalaryIdr: 0,
            performanceScore: 70,
            monthsInRole: 0,
            probationMonthsLeft: 0,
            unemployedMonths: 0,
            severanceReceivedIdr: 0,
            layoffCount: 0,
            employerSatisfaction: 70,
            jobOffers: [],
            careerHistory: [],
          }),
          jobOffers: generateCivilianJobOffers({ ...state, age: nextAge, track }, rng),
        }
      : state.civilianCareer;

  const maxLogs = PROVISIONAL_SAVE_CONFIG.MAX_LOG_ENTRIES;
  const overflowLogs = Math.max(0, newLogs.length - maxLogs);
  const boundedLogs = newLogs.slice(0, maxLogs);

  let nextState: CharacterState = {
    ...state,
    age: nextAge,
    alive,
    causeOfDeath,
    stats: updatedStats,
    subAttributes: nextSubAttributes,
    investmentsIdr,
    assets: updatedAssets,
    educationLevel,
    schoolTrack,
    schoolGradeAvg,
    track,
    appointment: nextAppointment,
    yearsInCurrentRank,
    totalYearsServed,
    samaptaBreakdown: decayedBreakdown,
    samaptaScore: decayedSamapta,
    meritPoints,
    missionsCompleted,
    medals,
    activeDeployment,
    yearlyTrainingCount: 0,
    yearlyActionsUsed: 0,
    yearlyFamilyChatIds: [],
    yearlyRivalSparIds: [],
    enlistmentAttemptedThisYear: false,
    promotionAttemptedThisYear: false,
    injuryRecoveryYears: Math.max(0, state.injuryRecoveryYears - 1),
    family: updatedFamily,
    rivals: nextRivals,
    civilianCareer: nextCivilianCareer,
    logs: boundedLogs,
    archivedLogCount: (state.archivedLogCount ?? 0) + overflowLogs,
    pendingEvent: synCheck.pendingTrial
      ? null
      : pendingEvent
      ? { ...pendingEvent, deadlineDaysRemaining: pendingEvent.deadlineDaysRemaining ?? 7 }
      : null,
    recentEventIds,
    heat: nextHeat,
    prisonState: nextPrisonState,
    syndicateLoyalty: synCheck.syndicateLoyalty,
    syndicateUnpaidYears: synCheck.syndicateUnpaidYears,
    syndicateUpkeepPaidThisYear: false,
    launderCountThisYear: 0,
    coupAttemptedThisYear: false,
    pendingTrial: synCheck.pendingTrial ?? state.pendingTrial ?? null,
    loans: nextLoans,
    investmentHoldings: nextHoldings,
    loanArrearsCount,
    lifetimeInterestExpenseIdr: (state.lifetimeInterestExpenseIdr ?? 0) + annualInterestPaidIdr,
    fatigue: Math.max(0, (state.fatigue ?? 0) - 20),
    simClock: state.simClock
      ? options?.skipMonthlyPayrollCash
        ? state.simClock
        : {
            ...state.simClock,
            year: nextYear,
            totalDaysElapsed: state.simClock.totalDaysElapsed + 365,
          }
      : undefined,
  };

  const annualCashDelta = Math.max(0, cashIdr) - state.cashIdr;
  if (annualCashDelta !== 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'LIVING',
      fromAccount: annualCashDelta > 0 ? 'Rekapitulasi Pendapatan Tahunan' : 'Kas Pribadi',
      toAccount: annualCashDelta > 0 ? 'Kas Pribadi' : 'Rekapitulasi Pengeluaran Tahunan',
      deltaCashIdr: annualCashDelta,
      note: `Rekapitulasi arus kas tahun ke-${nextAge} (${nextYear})`,
    });
  } else {
    nextState = { ...nextState, cashIdr: Math.max(0, cashIdr) };
  }

  const snap = captureAnnualAnalyticsSnapshot(nextState);
  const prevAnalytics = (state.analyticsHistory ?? []).filter(
    (pt) => !(pt.year === snap.year && pt.age === snap.age)
  );
  nextState = {
    ...nextState,
    analyticsHistory: [...prevAnalytics, snap].slice(-120),
    ambition: evaluateAmbitionProgress(nextState),
  };

  return syncAchievements(nextState);
}

export type LifeActionId =
  | 'study'
  | 'workout'
  | 'medical'
  | 'find_partner'
  | 'marry'
  | 'have_child'
  | 'invest'
  | 'special_mission'
  | 'part_time_work'
  | 'charity'
  | 'vacation'
  | 'pensiun_activity'
  | 'waiting_physio'
  | 'waiting_bimbel'
  | 'kuliah_s1'
  | 'alt_career_duty'
  | 'balita_motorik'
  | 'balita_gambar'
  | 'staf_mabes_influence';

export function performLifeAction(
  state: CharacterState,
  actionId: LifeActionId,
  rng: () => number = Math.random
): { state: CharacterState; message: string; ok: boolean } {
  if (!state.alive) return { state, message: 'Karakter sudah wafat.', ok: false };
  if (state.pendingTrial) return { state, message: 'Selesaikan persidangan aktif terlebih dahulu.', ok: false };
  if (state.prisonState) return { state, message: 'Sedang ditahan di Lapas. Jalankan aktivitas sel di Tab Aksi atau Tab Bayangan.', ok: false };
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const fatigue = state.fatigue ?? 0;

  if (actionId === 'study') {
    if (state.age < 5) {
      return { state, message: 'Usia minimal 5 tahun untuk belajar mandiri.', ok: false };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Naikkan Waktu Keluarga atau istirahat sejenak.', ok: false };
    }
    const rawGain = 2 + Math.floor(rng() * 3);
    const gain = state.age >= 6
      ? computeEffectiveStatGain(state.stats.intellect, rawGain, {
          age: state.age,
          fatigue,
          burnout: state.subAttributes?.burnout,
          learningSpeed: state.subAttributes?.learningSpeed,
          domain: 'cognitive',
          difficulty: state.difficulty,
        })
      : rawGain;
    const gradeGain = state.age <= 18 ? 4 : 0;
    const nextGrade = clampStat(state.schoolGradeAvg + gradeGain);
    const nextFatigue = clampStat(fatigue + 10, 0, 100);
    const nextStats = applyDeltaToStats(state.stats, { intellect: gain, discipline: 1 });
    const msg =
      state.age <= 18
        ? `Belajar taktik, matematika & pengetahuan umum (Kecerdasan +${gain}, Rapor +${gradeGain} -> ${nextGrade}).`
        : `Belajar taktik, doktrin militer, dan kepemimpinan (Kecerdasan +${gain}).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        fatigue: nextFatigue,
        schoolGradeAvg: nextGrade,
        stats: nextStats,
        subAttributes: updateSubAttributesFromCoreDelta(state.subAttributes, nextStats, state.age, { intellect: gain, discipline: 1 }, nextFatigue),
        logs: [makeLog(state.age, year, 'pendidikan', msg, `Kecerdasan +${gain}`, rng), ...state.logs],
      },
    };
  }

  if (actionId === 'workout') {
    if (state.age < 6) {
      return { state, message: 'Olahraga mandiri baru dibuka mulai usia 6 tahun (SD).', ok: false };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Istirahat terlebih dahulu.', ok: false };
    }
    const rawGain = 2 + Math.floor(rng() * 2);
    const gain = computeEffectiveStatGain(state.stats.fitness, rawGain, {
      age: state.age,
      fatigue,
      burnout: state.subAttributes?.burnout,
      learningSpeed: state.subAttributes?.learningSpeed,
      domain: 'physical',
      difficulty: state.difficulty,
    });
    const nextFatigue = clampStat(fatigue + 12, 0, 100);
    const nextStats = applyDeltaToStats(state.stats, { fitness: gain, health: 1 });
    const msg = `Jogging pagi dan kalistenik ringan (Fisik +${gain}, Kesehatan +1). Latihan Samapta intensif ada di tab Latihan.`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        fatigue: nextFatigue,
        stats: nextStats,
        subAttributes: updateSubAttributesFromCoreDelta(state.subAttributes, nextStats, state.age, { fitness: gain, health: 1 }, nextFatigue),
        logs: [makeLog(state.age, year, 'latihan', msg, `Fisik +${gain}`, rng), ...state.logs],
      },
    };
  }

  if (actionId === 'medical') {
    const rankDef = getRankDef(state.rankOrder);
    const coverage = rankDef.benefit.medicalCoveragePct / 100;
    const cost = Math.round(1_500_000 * (1 - coverage));
    if (state.cashIdr < cost) {
      return { state, message: `Dana tidak cukup (butuh ${formatIdr(cost)}).`, ok: false };
    }
    const heal = 14 + Math.floor(rng() * 8);
    const nextFatigue = clampStat(fatigue - 25, 0, 100);
    const nextStats = applyDeltaToStats(state.stats, { health: heal, mental: 4 });
    const msg =
      cost === 0
        ? `Menjalani pemeriksaan medis lengkap di RSPAD GRATIS (fasilitas prajurit · Kesehatan +${heal}, Kelelahan -25).`
        : `Menjalani pemeriksaan medis lengkap dan pemulihan di RSPAD (Biaya ${formatIdr(cost)} · Kesehatan +${heal}, Kelelahan -25).`;
    let next = cost > 0
      ? recordCashLedgerTransaction(state, {
          category: 'HEALTH',
          fromAccount: 'Kas Pribadi',
          toAccount: 'RSPAD / Layanan Medis',
          deltaCashIdr: -cost,
          note: 'Pemeriksaan medis & pemulihan kesehatan',
        })
      : state;
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: nextFatigue,
        stats: nextStats,
        subAttributes: updateSubAttributesFromCoreDelta(next.subAttributes, nextStats, state.age, { health: heal, mental: 4 }, nextFatigue),
        logs: [makeLog(state.age, year, 'kehidupan', msg, `Kesehatan +${heal}`, rng), ...next.logs],
      },
    };
  }

  if (actionId === 'invest') {
    if (state.age < 15) {
      return { state, message: 'Simpanan berjangka dibuka mulai usia 15 tahun.', ok: false };
    }
    const amount = 10_000_000;
    if (state.cashIdr < amount) {
      return { state, message: `Saldo tunai minimal ${formatIdr(amount)} untuk deposito koperasi.`, ok: false };
    }
    const msg = `Menempatkan ${formatIdr(amount)} pada simpanan berjangka koperasi prajurit (+6%/tahun).`;
    const next = recordCashLedgerTransaction(state, {
      category: 'INVESTMENT',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Deposito Koperasi Prajurit',
      deltaCashIdr: -amount,
      note: 'Penempatan simpanan berjangka koperasi',
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        investmentsIdr: next.investmentsIdr + amount,
        logs: [makeLog(state.age, year, 'kehidupan', msg, undefined, rng), ...next.logs],
      },
    };
  }

  if (actionId === 'find_partner') {
    if (state.age < 19) {
      return { state, message: 'Usia minimal 19 tahun untuk menjalin hubungan serius.', ok: false };
    }
    const existing = state.family.find((f) => f.relation === 'Pasangan' && f.alive);
    if (existing) {
      return { state, message: `Kamu sudah memiliki pasangan (${existing.name}).`, ok: false };
    }
    const partnerGender: Gender = state.gender === 'L' ? 'P' : 'L';
    const pName =
      partnerGender === 'P'
        ? `${pickRandom(INDONESIAN_FIRST_NAMES_F, rng)} ${pickRandom(INDONESIAN_FAMILY_NAMES, rng)}`
        : `${pickRandom(INDONESIAN_FIRST_NAMES_M, rng)} ${pickRandom(INDONESIAN_FAMILY_NAMES, rng)}`;
    const partner: FamilyMember = {
      id: `pasangan_${Date.now()}_${Math.floor(rng() * 1000)}`,
      name: pName,
      relation: 'Pasangan',
      age: Math.max(19, state.age - 2 + Math.floor(rng() * 4)),
      gender: partnerGender,
      alive: true,
      occupation: pickRandom(['Perawat', 'Guru', 'Pegawai Bank', 'Bidan', 'Wirausaha'], rng),
      closeness: 78,
      inheritedFitnessBonus: 0,
      inheritedIntellectBonus: 0,
      inheritedDisciplineBonus: 0,
      trait: 'Setia',
    };
    const msg = `Berkenalan dan menjalin hubungan serius dengan ${pName} (${partner.occupation}).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        family: [...state.family, partner],
        stats: applyDeltaToStats(state.stats, { mental: 8 }),
        logs: [makeLog(state.age, year, 'keluarga', msg, 'Mental +8', rng), ...state.logs],
      },
    };
  }

  if (actionId === 'marry') {
    const partner = state.family.find((f) => f.relation === 'Pasangan' && f.alive);
    if (!partner) {
      return { state, message: 'Cari pasangan terlebih dahulu sebelum menikah.', ok: false };
    }
    if (partner.trait.includes('Menikah')) {
      return { state, message: 'Kamu sudah menikah.', ok: false };
    }
    const cost = 5_000_000;
    if (state.cashIdr < cost) {
      return { state, message: `Biaya resepsi sederhana membutuhkan ${formatIdr(cost)}.`, ok: false };
    }
    const updatedFamily = state.family.map((f) =>
      f.id === partner.id ? { ...f, closeness: 95, trait: 'Pasangan Menikah' } : f
    );
    const msg = `Melangsungkan pernikahan Pedang Pora / sederhana bersama ${partner.name}!`;
    const next = recordCashLedgerTransaction(state, {
      category: 'FAMILY',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Biaya Pernikahan Keluarga',
      deltaCashIdr: -cost,
      note: `Resepsi pernikahan dengan ${partner.name}`,
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        family: updatedFamily,
        stats: applyDeltaToStats(next.stats, { mental: 12 }),
        logs: [makeLog(state.age, year, 'keluarga', msg, 'Mental +12', rng), ...next.logs],
      },
    };
  }

  if (actionId === 'have_child') {
    const partner = state.family.find((f) => f.relation === 'Pasangan' && f.alive);
    if (!partner) {
      return { state, message: 'Memerlukan pasangan untuk memiliki keturunan.', ok: false };
    }
    const childrenCount = state.family.filter((f) => f.relation === 'Anak').length;
    if (childrenCount >= 4) {
      return { state, message: 'Maksimal 4 anak dalam satu keluarga dinasti.', ok: false };
    }
    const childGender: Gender = rng() < 0.65 ? 'L' : 'P';
    const existingFirsts = [
      state.firstName,
      ...state.family.map((f) => f.name.split(' ')[0]),
    ];
    const childFirst =
      childGender === 'L'
        ? pickUniqueFirstName(INDONESIAN_FIRST_NAMES_M, existingFirsts, rng)
        : pickUniqueFirstName(INDONESIAN_FIRST_NAMES_F, existingFirsts, rng);
    const trait = pickRandom(CHILD_TRAITS, rng);

    const child: FamilyMember = {
      id: `anak_${childrenCount + 1}_${Math.floor(rng() * 100_000)}`,
      name: `${childFirst} ${state.familyName}`,
      relation: 'Anak',
      age: 0,
      gender: childGender,
      alive: true,
      occupation: 'Bayi',
      closeness: 95,
      inheritedFitnessBonus: Math.round(state.stats.fitness * 0.12),
      inheritedIntellectBonus: Math.round(state.stats.intellect * 0.12),
      inheritedDisciplineBonus: Math.round(state.stats.discipline * 0.14),
      trait,
    };

    const msg = `Kelahiran buah hati: ${child.name} lahir dengan selamat (Bakat: ${trait}).`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        family: [...state.family, child],
        stats: applyDeltaToStats(state.stats, { mental: 10 }),
        logs: [makeLog(state.age, year, 'keluarga', msg, 'Keturunan Baru', rng), ...state.logs],
      },
    };
  }

  if (actionId === 'special_mission') {
    if (state.track === 'SIPIL' || state.track === 'PENSIUN') {
      return { state, message: 'Hanya prajurit TNI aktif yang dapat mengajukan misi operasi.', ok: false };
    }
    if (state.stats.health < 55 || state.stats.mental < 35) {
      return {
        state,
        message: 'Kondisi kesehatan (<55) atau mental (<35) belum layak diberangkatkan ke operasi lapangan!',
        ok: false,
      };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Pulihkan kondisi sebelum berangkat misi.', ok: false };
    }
    const successScore =
      state.stats.fitness * 0.35 +
      state.stats.discipline * 0.3 +
      state.stats.intellect * 0.2 +
      state.samaptaScore * 0.15;
    const odds = successScore >= 78 ? 0.84 : successScore >= 64 ? 0.66 : 0.44;
    const isSuccess = rng() < odds;

    if (isSuccess) {
      const bonusCash = 6_500_000 + Math.max(0, state.rankOrder) * 900_000;
      const meritGain = 14;
      const msg = `Misi Operasi Teritorial & Keamanan berhasil tuntas! Tunjangan ${formatIdr(bonusCash)} (+${meritGain} Jasa, Kesehatan -8).`;
      const newMedals = [...state.medals];
      if (state.missionsCompleted + 1 >= 5 && !newMedals.includes('Satya Lencana Wira Karya')) {
        newMedals.push('Satya Lencana Wira Karya');
      }
      const next = recordCashLedgerTransaction(state, {
        category: 'CAREER',
        fromAccount: 'Komando Operasi TNI',
        toAccount: 'Kas Pribadi',
        deltaCashIdr: bonusCash,
        note: 'Tunjangan misi operasi teritorial',
      });
      return {
        ok: true,
        message: msg,
        state: syncAchievements({
          ...next,
          fatigue: clampStat(fatigue + 20, 0, 100),
          meritPoints: next.meritPoints + meritGain,
          missionsCompleted: next.missionsCompleted + 1,
          reputation: clampStat(next.reputation + 3),
          medals: newMedals,
          stats: applyDeltaToStats(next.stats, { discipline: 2, fitness: 1, health: -8, mental: -5 }),
          logs: [makeLog(state.age, year, 'operasi', msg, `Prestasi +${meritGain}`, rng), ...next.logs],
        }),
      };
    } else {
      const msg = `Misi operasi menghadapi penyergapan dan cuaca ekstrem! Pasukan mundur taktis dengan cedera lapangan.`;
      return {
        ok: true,
        message: msg,
        state: {
          ...state,
          fatigue: clampStat(fatigue + 22, 0, 100),
          meritPoints: Math.max(0, state.meritPoints - 4),
          stats: applyDeltaToStats(state.stats, { health: -16, mental: -10, fitness: -3 }),
          logs: [makeLog(state.age, year, 'operasi', msg, 'Cedera Medan (-16 Kesehatan)', rng), ...state.logs],
        },
      };
    }
  }

  if (actionId === 'part_time_work') {
    if (state.age < 14 || state.track !== 'SIPIL') {
      return { state, message: 'Kerja paruh waktu khusus warga sipil usia 14+ tahun.', ok: false };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Istirahat sejenak sebelum kerja.', ok: false };
    }
    const pay = 3_200_000 + Math.floor(rng() * 1_800_000);
    const msg = `Bekerja paruh waktu membantu logistik & toko lokal (Upah ${formatIdr(pay)} · Disiplin +2 · Kelelahan +14).`;
    const next = recordCashLedgerTransaction(state, {
      category: 'SALARY',
      fromAccount: 'Kerja Paruh Waktu Sipil',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: pay,
      note: 'Upah kerja paruh waktu sipil',
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue + 14, 0, 100),
        stats: applyDeltaToStats(next.stats, { discipline: 2, mental: -1 }),
        logs: [makeLog(state.age, year, 'kehidupan', msg, `+${formatIdr(pay)}`, rng), ...next.logs],
      },
    };
  }

  if (actionId === 'charity') {
    if (state.age < 15) {
      return { state, message: 'Minimal usia 15 tahun untuk ikut aksi bakti sosial & donor darah.', ok: false };
    }
    const cost = 500_000;
    if (state.cashIdr < cost) {
      return { state, message: `Butuh dana donasi minimal ${formatIdr(cost)}.`, ok: false };
    }
    const meritBonus = state.track !== 'SIPIL' && state.track !== 'PENSIUN' ? 6 : 0;
    const msg = 'Berpartisipasi dalam donor darah & bakti sosial warga (Reputasi +7, Mental +6).';
    const next = recordCashLedgerTransaction(state, {
      category: 'LIVING',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Bakti Sosial & Kemanusiaan',
      deltaCashIdr: -cost,
      note: 'Donasi bakti sosial warga',
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue + 6, 0, 100),
        reputation: clampStat(next.reputation + 7),
        meritPoints: next.meritPoints + meritBonus,
        stats: applyDeltaToStats(next.stats, { mental: 6, discipline: 1 }),
        logs: [makeLog(state.age, year, 'kehidupan', msg, 'Reputasi +7', rng), ...next.logs],
      },
    };
  }

  if (actionId === 'vacation') {
    if (state.age < 18) {
      return { state, message: 'Usia minimal 18 tahun untuk merencanakan liburan keluarga.', ok: false };
    }
    const cost = 6_000_000;
    if (state.cashIdr < cost) {
      return { state, message: `Biaya liburan keluarga membutuhkan ${formatIdr(cost)}.`, ok: false };
    }
    const updatedFamily = state.family.map((m) =>
      m.alive ? { ...m, closeness: clampStat(m.closeness + 10) } : m
    );
    const msg = 'Menikmati liburan keluarga ke wisata pegunungan & pantai! Mental +15, Kelelahan -30, seluruh keluarga +10 Kedekatan.';
    const next = recordCashLedgerTransaction(state, {
      category: 'FAMILY',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Rekreasi Keluarga',
      deltaCashIdr: -cost,
      note: 'Biaya liburan keluarga',
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue - 30, 0, 100),
        family: updatedFamily,
        stats: applyDeltaToStats(next.stats, { mental: 15, health: 5 }),
        logs: [makeLog(state.age, year, 'keluarga', msg, 'Mental +15 · Segar', rng), ...next.logs],
      },
    };
  }

  if (actionId === 'pensiun_activity') {
    if (state.track !== 'PENSIUN') {
      return { state, message: 'Kegiatan ini khusus untuk Purnawirawan TNI.', ok: false };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Istirahat sejenak.', ok: false };
    }
    const fee = 12_000_000 + Math.max(0, state.peakRankOrder) * 1_000_000;
    const msg = `Menjadi pembicara seminar pertahanan & pembina Resimen Mahasiswa (Honor ${formatIdr(fee)} · Reputasi +5).`;
    const next = recordCashLedgerTransaction(state, {
      category: 'CAREER',
      fromAccount: 'Seminar & Konsultasi Pertahanan',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: fee,
      note: 'Honor pembicara purnawirawan',
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue + 10, 0, 100),
        reputation: clampStat(next.reputation + 5),
        stats: applyDeltaToStats(next.stats, { mental: 8, intellect: 2 }),
        logs: [makeLog(state.age, year, 'karier', msg, `+${formatIdr(fee)}`, rng), ...next.logs],
      },
    };
  }

  if (actionId === 'balita_motorik') {
    if (state.age > 5) {
      return { state, message: 'Aktivitas ini khusus untuk fase Balita (0–5 tahun).', ok: false };
    }
    const usedIds = state.yearlyFamilyChatIds ?? [];
    if (usedIds.includes('act_balita_motorik')) {
      return { state, message: 'Sudah bermain latihan motorik pada fase tahun ini (1x/tahun).', ok: false };
    }
    const msg = 'Berlatih jalan tegap, merangkak rintangan bantal, dan senam pagi ceria (+2 Fisik, +1 Kesehatan).';
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        yearlyFamilyChatIds: [...usedIds, 'act_balita_motorik'],
        stats: applyDeltaToStats(state.stats, { fitness: 2, health: 1, mental: 2 }),
        logs: [makeLog(state.age, year, 'latihan', msg, 'Fisik +2', rng), ...state.logs],
      },
    };
  }

  if (actionId === 'waiting_physio') {
    if (state.age < 17 || state.track !== 'SIPIL') {
      return { state, message: 'Program fisioterapi intensif persiapan seleksi khusus warga sipil usia 17+ tahun.', ok: false };
    }
    const cost = state.cashIdr >= 1_200_000 ? 1_200_000 : 0;
    const prevTraits = state.traits ?? [];
    const hadInjury = prevTraits.includes('Cedera Kambuhan');
    const nextTraits = prevTraits.filter((t) => t !== 'Cedera Kambuhan');
    const heal = 16;
    const msg = hadInjury
      ? `Menjalani fisioterapi & operasi medis terpadu (${cost === 0 ? 'Subsidi BPJS' : formatIdr(cost)}): Kesehatan +${heal}, Kelelahan -18, Cedera Kambuhan sembuh total!`
      : `Menjalani fisioterapi otot & koreksi postur Rikkes (${cost === 0 ? 'Subsidi BPJS' : formatIdr(cost)}): Kesehatan +${heal}, Kelelahan -18, Mental +4.`;
    const next = cost > 0
      ? recordCashLedgerTransaction(state, {
          category: 'HEALTH',
          fromAccount: 'Kas Pribadi',
          toAccount: 'Fisioterapi & Kesehatan',
          deltaCashIdr: -cost,
          note: 'Program fisioterapi & pemulihan Rikkes',
        })
      : state;
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue - 18, 0, 100),
        traits: nextTraits,
        stats: applyDeltaToStats(next.stats, { health: heal, mental: 4 }),
        logs: [makeLog(state.age, year, 'kehidupan', msg, hadInjury ? 'Cedera Sembuh' : `Kesehatan +${heal}`, rng), ...next.logs],
      },
    };
  }

  if (actionId === 'waiting_bimbel') {
    if (state.age < 17 || state.track !== 'SIPIL') {
      return { state, message: 'Bimbel Jasmani & Psikotes khusus warga sipil usia 17+ tahun.', ok: false };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Istirahat sejenak sebelum bimbel.', ok: false };
    }
    const cost = 800_000;
    if (state.cashIdr < cost) {
      return { state, message: `Biaya bimbingan membutuhkan ${formatIdr(cost)}.`, ok: false };
    }
    const boostSamapta = clampStat(state.samaptaScore + 5);
    const msg = `Mengikuti Bimbel Jasmani & Psikotes Terpadu (${formatIdr(cost)}): Cerdas +5, Fisik +4, Disiplin +3, Samapta +5.`;
    const next = recordCashLedgerTransaction(state, {
      category: 'EDUCATION',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Bimbel Jasmani & Psikotes',
      deltaCashIdr: -cost,
      note: 'Biaya bimbingan jasmani & psikotes TNI',
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue + 12, 0, 100),
        samaptaScore: boostSamapta,
        stats: applyDeltaToStats(next.stats, { intellect: 5, fitness: 4, discipline: 3 }),
        logs: [makeLog(state.age, year, 'latihan', msg, 'Bimbel Jasmani + Psikotes', rng), ...next.logs],
      },
    };
  }

  if (actionId === 'kuliah_s1') {
    if (state.age < 18 || state.track !== 'SIPIL') {
      return { state, message: 'Program Kuliah S1 khusus warga sipil usia 18+ tahun.', ok: false };
    }
    if (state.hasS1Degree) {
      return { state, message: 'Kamu sudah menyandang gelar Sarjana S1 (Jalur Pa PK TNI terbuka s.d. usia 28 thn).', ok: false };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Istirahat dulu sebelum studi.', ok: false };
    }
    const cost = state.cashIdr >= 2_500_000 ? 2_500_000 : 0;
    const prevTraits = state.traits ?? [];
    const nextTraits = prevTraits.includes('Lulusan S1') ? prevTraits : [...prevTraits, 'Lulusan S1'];
    const msg = `Menyelesaikan studi Sarjana S1 (${cost === 0 ? 'Beasiswa Penuh' : formatIdr(cost)})! Cerdas +10, Disiplin +4. Kini jalur Perwira Karier (Pa PK TNI) terbuka hingga usia 28 tahun!`;
    const next = cost > 0
      ? recordCashLedgerTransaction(state, {
          category: 'EDUCATION',
          fromAccount: 'Kas Pribadi',
          toAccount: 'Perguruan Tinggi (S1)',
          deltaCashIdr: -cost,
          note: 'Biaya studi Sarjana S1',
        })
      : state;
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue + 14, 0, 100),
        educationLevel: 'Diploma / S1',
        hasS1Degree: true,
        traits: nextTraits,
        stats: applyDeltaToStats(next.stats, { intellect: 10, discipline: 4, mental: 3 }),
        logs: [makeLog(state.age, year, 'pendidikan', msg, 'Lulus S1 · Pa PK Terbuka', rng), ...next.logs],
      },
    };
  }

  if (actionId === 'alt_career_duty') {
    if (state.track !== 'SIPIL' || !state.alternativeCareer) {
      return { state, message: 'Khusus warga sipil yang menjalankan karier pengabdian alternatif.', ok: false };
    }
    if (fatigue >= 95) {
      return { state, message: 'Kelelahan terlalu tinggi (95+). Istirahat sejenak.', ok: false };
    }
    const altSpec = ALTERNATIVE_CAREER_CATALOG.find((a) => a.id === state.alternativeCareer)!;
    const payout = altSpec.dutyPayoutIdr;
    const msg = `Menuntaskan operasi & proyek ${altSpec.roleLabel} (${formatIdr(payout)}, Reputasi +4, Mental +4).`;
    const next = recordCashLedgerTransaction(state, {
      category: 'CAREER',
      fromAccount: altSpec.roleLabel,
      toAccount: 'Kas Pribadi',
      deltaCashIdr: payout,
      note: `Honor operasi ${altSpec.roleLabel}`,
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue + 14, 0, 100),
        reputation: clampStat(next.reputation + 4),
        stats: applyDeltaToStats(next.stats, { mental: 4, discipline: 2 }),
        logs: [makeLog(state.age, year, 'karier', msg, `+${formatIdr(payout)}`, rng), ...next.logs],
      },
    };
  }

  if (actionId === 'balita_gambar') {
    if (state.age > 5) {
      return { state, message: 'Aktivitas ini khusus untuk fase Balita (0–5 tahun).', ok: false };
    }
    const usedIds = state.yearlyFamilyChatIds ?? [];
    if (usedIds.includes('act_balita_gambar')) {
      return { state, message: 'Sudah bermain tebak peta & gambar tahun ini (1x/tahun).', ok: false };
    }
    const msg = 'Menyusun puzzle pulau Indonesia dan menghafal warna bendera (+2 Kecerdasan, +1 Disiplin).';
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        yearlyFamilyChatIds: [...usedIds, 'act_balita_gambar'],
        stats: applyDeltaToStats(state.stats, { intellect: 2, discipline: 1, mental: 2 }),
        logs: [makeLog(state.age, year, 'pendidikan', msg, 'Cerdas +2', rng), ...state.logs],
      },
    };
  }

  if (actionId === 'staf_mabes_influence') {
    if (state.generation < 2) {
      return {
        state,
        ok: false,
        message: 'Pengaruh Politik & Staf Mabes baru terbuka mulai Generasi ke-2 dinasti.',
      };
    }
    if (state.rankOrder < 14 && state.track !== 'PENSIUN') {
      return {
        state,
        ok: false,
        message: 'Minimal berpangkat Kapten (Perwira) atau Purnawirawan untuk rapat Staf Mabes.',
      };
    }
    if (fatigue >= 95) {
      return {
        state,
        ok: false,
        message: 'Kelelahan terlalu tinggi (95+). Pulihkan stamina sebelum rapat Staf Mabes.',
      };
    }
    const grant = 25_000_000;
    const msg = `Menghadiri forum kebijakan strategis Staf Mabes & Dewan Pertahanan (+10 Reputasi, +22 Jasa, Tunjangan Konsultasi ${formatIdr(grant)}).`;
    const next = recordCashLedgerTransaction(state, {
      category: 'CAREER',
      fromAccount: 'Forum Kebijakan Staf Mabes',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: grant,
      note: 'Tunjangan konsultasi strategis Staf Mabes',
    });
    return {
      ok: true,
      message: msg,
      state: {
        ...next,
        fatigue: clampStat(fatigue + 12, 0, 100),
        meritPoints: next.meritPoints + 22,
        reputation: clampStat(next.reputation + 10),
        stats: applyDeltaToStats(next.stats, { intellect: 2, mental: 3 }),
        logs: [makeLog(state.age, year, 'karier', msg, '+10 Rep · +22 Jasa', rng), ...next.logs],
      },
    };
  }

  return { state, message: 'Aksi tidak dikenal.', ok: false };
}

export function requestEarlyRetirement(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) {
    return { state, ok: false, message: 'Karakter sudah wafat.' };
  }
  if (state.track === 'SIPIL' || state.track === 'PENSIUN') {
    return { state, ok: false, message: 'Hanya prajurit TNI aktif yang dapat mengajukan pensiun dini.' };
  }
  if (state.totalYearsServed < 15) {
    return {
      state,
      ok: false,
      message: `Masa dinas minimal 15 tahun untuk pensiun dini terhormat (baru ${state.totalYearsServed} thn).`,
    };
  }
  if (state.activeDeployment) {
    return {
      state,
      ok: false,
      message: `Tidak dapat pensiun dini saat masih menjalani penugasan ${state.activeDeployment.name}.`,
    };
  }

  const rankTitle = getRankDisplayName(state.rankOrder, state.matra);
  const year = state.birthYear + state.age;
  const rankDef = getRankDef(state.rankOrder);
  const severanceIdr = Math.round(rankDef.monthlySalaryIdr * 6 + state.totalYearsServed * 1_500_000);
  const msg = `Pensiun Dini Terhormat disetujui! Purna tugas sebagai ${rankTitle} (Purn.) setelah ${state.totalYearsServed} tahun mengabdi. Pesangon dinas: ${formatIdr(severanceIdr)}.`;

  const next = recordCashLedgerTransaction(state, {
    category: 'CAREER',
    fromAccount: 'Mabes TNI (Pesangon Dinas)',
    toAccount: 'Kas Pribadi',
    deltaCashIdr: severanceIdr,
    note: `Pesangon pensiun dini ${rankTitle}`,
  });

  return {
    ok: true,
    message: msg,
    state: syncAchievements({
      ...next,
      track: 'PENSIUN',
      appointment: `Purnawirawan ${rankTitle}`,
      logs: [
        makeLog(state.age, year, 'karier', msg, `+${formatIdr(severanceIdr)} Pesangon`, rng),
        ...next.logs,
      ],
    }),
  };
}

export function buildAncestorRecord(state: CharacterState): AncestorRecord {
  const assetTotal = state.assets.reduce((acc, a) => acc + a.valueIdr, 0);
  const disgrace = buildDisgraceSummary(state);
  return {
    generation: state.generation,
    fullName: getFullName(state),
    matra: state.matra,
    peakRankName: getRankDisplayName(state.peakRankOrder, state.matra),
    peakRankOrder: state.peakRankOrder,
    peakAppointment: state.appointment,
    ageAtDeath: state.age,
    yearsServed: state.totalYearsServed,
    medals: [...state.medals],
    finalCashIdr: state.cashIdr + state.investmentsIdr + assetTotal,
    causeOfDeath: state.causeOfDeath ?? 'Purna bakti sepanjang hayat.',
    difficulty: state.difficulty ?? 'REGULER',
    dynastyScore: computeDynastyScore(state),
    civilianPeakTitle: state.civilianCareer?.roleId ? state.civilianCareer.roleTitle : undefined,
    ambitionCompleted: Boolean(state.ambition?.completed),
    ...disgrace,
  };
}

export function takeMilitaryCourse(
  state: CharacterState,
  courseId: string,
  rng: () => number = Math.random,
  options?: { honors?: boolean }
): { state: CharacterState; ok: boolean; message: string } {
  const course = COURSES_CATALOG.find((c) => c.id === courseId);
  if (!course) return { state, ok: false, message: 'Kursus tidak ditemukan.' };
  if (course.minGeneration && state.generation < course.minGeneration) {
    return {
      state,
      ok: false,
      message: `Pendidikan luar negeri ${course.name} baru terbuka mulai Generasi ke-${course.minGeneration}.`,
    };
  }
  if (state.track === 'SIPIL' || state.track === 'PENSIUN') {
    return { state, ok: false, message: 'Hanya prajurit aktif TNI yang dapat mengikuti diklat spesialisasi.' };
  }
  if (state.certifications.includes(course.id)) {
    return { state, ok: false, message: `Kamu sudah memiliki sertifikasi ${course.name}.` };
  }
  if (state.rankOrder < course.minRankOrder) {
    return { state, ok: false, message: `Pangkat belum memenuhi syarat minimal kursus ini.` };
  }
  if (state.cashIdr < course.costIdr) {
    return { state, ok: false, message: `Biaya administrasi butuh ${formatIdr(course.costIdr)}.` };
  }
  const honors = Boolean(options?.honors);
  const effectiveMerit = honors ? Math.round(course.meritGain * 1.5) : course.meritGain;
  const repGain = honors ? 5 : 2;
  const msg = honors
    ? `Lulusan Terbaik ${course.name}! Kecerdasan +${course.intellectGain}, Disiplin +${course.disciplineGain}, Jasa +${effectiveMerit}, Reputasi +${repGain}.`
    : `Lulus ${course.name}! Kecerdasan +${course.intellectGain}, Disiplin +${course.disciplineGain}, Jasa +${effectiveMerit}.`;
  const next = course.costIdr > 0
    ? recordCashLedgerTransaction(state, {
        category: 'EDUCATION',
        fromAccount: 'Kas Pribadi',
        toAccount: course.name,
        deltaCashIdr: -course.costIdr,
        note: `Biaya pendidikan militer: ${course.name}`,
      })
    : state;
  const nextStats = applyDeltaToStats(next.stats, {
    intellect: course.intellectGain,
    discipline: course.disciplineGain,
    mental: honors ? 4 : 0,
  });
  return {
    ok: true,
    message: msg,
    state: syncAchievements({
      ...next,
      educationLevel: course.id === 'S2 Pertahanan Unhan' ? 'S2 Pertahanan' : next.educationLevel,
      meritPoints: next.meritPoints + effectiveMerit,
      reputation: clampStat(next.reputation + repGain),
      certifications: [...next.certifications, course.id],
      stats: nextStats,
      subAttributes: updateSubAttributesFromCoreDelta(next.subAttributes, nextStats, state.age, { intellect: course.intellectGain, discipline: course.disciplineGain, mental: honors ? 4 : 0 }, state.fatigue ?? 8),
      logs: [
        makeLog(
          state.age,
          state.birthYear + state.age,
          'pendidikan',
          msg,
          honors ? `Lulusan Terbaik: ${course.id}` : `Brevet: ${course.id}`,
          rng
        ),
        ...next.logs,
      ],
    }),
  };
}

export function performUnitDuty(
  state: CharacterState,
  dutyId: UnitDutyId,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) {
    return { state, ok: false, message: 'Karakter sudah wafat.' };
  }
  if (state.track === 'SIPIL' || state.track === 'PENSIUN' || !state.matra) {
    return { state, ok: false, message: 'Tugas kesatuan khusus prajurit TNI aktif.' };
  }
  const spec = UNIT_DUTIES_CATALOG.find((d) => d.id === dutyId);
  if (!spec) {
    return { state, ok: false, message: 'Jenis tugas kesatuan tidak ditemukan.' };
  }
  if (state.rankOrder < spec.minRankOrder) {
    const minName = getRankDisplayName(spec.minRankOrder, state.matra);
    return { state, ok: false, message: `Membutuhkan minimal pangkat ${minName}.` };
  }
  const fatigue = state.fatigue ?? 0;
  if (fatigue >= 95) {
    return {
      state,
      ok: false,
      message: 'Kelelahan terlalu tinggi (95+). Naikkan Waktu Keluarga atau istirahat dulu.',
    };
  }

  const nextSamapta =
    spec.samaptaBoost > 0 ? clampStat(state.samaptaScore + spec.samaptaBoost) : state.samaptaScore;
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const msg = `Tuntas melaksanakan ${spec.title}: Jasa +${spec.meritGain}, Reputasi +${spec.reputationGain}, Tunjangan ${formatIdr(spec.cashBonusIdr)}.`;
  const next = spec.cashBonusIdr > 0
    ? recordCashLedgerTransaction(state, {
        category: 'CAREER',
        fromAccount: 'Satuan TNI',
        toAccount: 'Kas Pribadi',
        deltaCashIdr: spec.cashBonusIdr,
        note: `Tunjangan tugas kesatuan: ${spec.title}`,
      })
    : state;
  const nextFatigue = clampStat(fatigue + 12, 0, 100);
  const nextStats = applyDeltaToStats(next.stats, {
    discipline: spec.disciplineGain,
    fitness: spec.fitnessGain,
    mental: spec.mentalGain,
  });

  return {
    ok: true,
    message: msg,
    state: syncAchievements({
      ...next,
      fatigue: nextFatigue,
      meritPoints: next.meritPoints + spec.meritGain,
      reputation: clampStat(next.reputation + spec.reputationGain),
      samaptaScore: nextSamapta,
      stats: nextStats,
      subAttributes: updateSubAttributesFromCoreDelta(next.subAttributes, nextStats, state.age, { discipline: spec.disciplineGain, fitness: spec.fitnessGain, mental: spec.mentalGain }, nextFatigue),
      logs: [
        makeLog(
          state.age,
          year,
          'karier',
          msg,
          `+${spec.meritGain} Jasa · ${formatIdr(spec.cashBonusIdr)}`,
          rng
        ),
        ...next.logs,
      ],
    }),
  };
}

export function changeKorps(
  state: CharacterState,
  korpsId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.matra || state.track === 'SIPIL' || state.track === 'PENSIUN') {
    return { state, ok: false, message: 'Harus berdinas aktif di salah satu matra TNI.' };
  }
  const msg = `Mutasi satuan resmi disetujui: Kini bertugas di Korps ${korpsId} (${getMatraFullName(state.matra)}).`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      korps: korpsId,
      logs: [makeLog(state.age, state.birthYear + state.age, 'karier', msg, undefined, rng), ...state.logs],
    },
  };
}

export function buyAsset(
  state: CharacterState,
  catalogId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.prisonState) return { state, ok: false, message: 'Tidak dapat membeli aset saat ditahan di penjara.' };
  const item = ASSET_CATALOG.find((a) => a.catalogId === catalogId);
  if (!item) return { state, ok: false, message: 'Aset tidak ditemukan.' };
  if (item.minGeneration && state.generation < item.minGeneration) {
    return {
      state,
      ok: false,
      message: `Usaha/properti skala besar "${item.name}" baru terbuka mulai Generasi ke-${item.minGeneration}.`,
    };
  }
  if (state.age < 18) return { state, ok: false, message: 'Usia minimal 18 tahun untuk transaksi aset.' };
  if (state.cashIdr < item.priceIdr) {
    return { state, ok: false, message: `Dana tidak cukup (butuh ${formatIdr(item.priceIdr)}).` };
  }
  const baseAsset: AssetItem = {
    id: `ast_${Date.now()}_${Math.floor(rng() * 10000)}`,
    catalogId: item.catalogId,
    name: item.name,
    category: item.category,
    valueIdr: item.priceIdr,
    annualIncomeIdr: item.annualIncomeIdr,
    annualCostIdr: item.annualCostIdr,
    acquiredAge: state.age,
  };
  let asset: AssetItem = baseAsset;
  if (item.category === 'usaha') {
    const defaultOps = getDefaultBusinessOps(baseAsset);
    const baseRev = Math.max(1_200_000, item.annualIncomeIdr * 2.1);
    const breakdown = computeBusinessFinancials({ ...baseAsset, baseRevenueIdr: baseRev }, defaultOps);
    asset = {
      ...baseAsset,
      baseRevenueIdr: baseRev,
      businessOps: defaultOps,
      annualIncomeIdr: breakdown.grossRevenueIdr,
      annualCostIdr: breakdown.hppCostIdr + breakdown.payrollCostIdr + breakdown.overheadCostIdr,
    };
  }
  const msg = `Membeli aset ${item.name} seharga ${formatIdr(item.priceIdr)}.`;
  const nextBusinessEntities = item.category === 'usaha'
    ? { ...(state.businessEntities ?? {}), [asset.id]: createDefaultBusinessEntity(asset) }
    : state.businessEntities;
  const next = recordCashLedgerTransaction(state, {
    category: item.category === 'usaha' ? 'BUSINESS' : 'ASSET',
    fromAccount: 'Kas Pribadi',
    toAccount: item.name,
    deltaCashIdr: -item.priceIdr,
    note: `Pembelian aset ${item.name}`,
  });
  const withNewAsset: CharacterState = {
    ...next,
    assets: [...next.assets, asset],
    businessEntities: nextBusinessEntities,
    stats: applyDeltaToStats(next.stats, { mental: 4 }),
    logs: [makeLog(state.age, state.birthYear + state.age, 'aset', msg, undefined, rng), ...next.logs],
  };
  return {
    ok: true,
    message: msg,
    state: syncAchievements({
      ...withNewAsset,
      productCatalog: item.category === 'usaha' ? ensureProductCatalog(withNewAsset) : withNewAsset.productCatalog,
      vehicles: item.category === 'kendaraan' ? ensureVehicles(withNewAsset) : withNewAsset.vehicles,
    }),
  };
}

export function sellAsset(
  state: CharacterState,
  assetId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.prisonState) return { state, ok: false, message: 'Tidak dapat menjual aset saat ditahan di penjara.' };
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset) return { state, ok: false, message: 'Aset tidak ditemukan.' };
  const msg = `Menjual ${asset.name} dan menerima hasil penjualan ${formatIdr(asset.valueIdr)}.`;
  const nextEntities = { ...(state.businessEntities ?? {}) };
  delete nextEntities[assetId];
  const next = recordCashLedgerTransaction(state, {
    category: asset.category === 'usaha' ? 'BUSINESS' : 'ASSET',
    fromAccount: asset.name,
    toAccount: 'Kas Pribadi',
    deltaCashIdr: asset.valueIdr,
    note: `Likuidasi penjualan ${asset.name}`,
  });
  return {
    ok: true,
    message: msg,
    state: {
      ...next,
      assets: next.assets.filter((a) => a.id !== assetId),
      businessEntities: nextEntities,
      productCatalog: (next.productCatalog ?? []).filter((p) => p.assetId !== assetId),
      vehicles: (next.vehicles ?? []).filter((v) => v.id !== `veh_${assetId}`),
      logs: [makeLog(state.age, state.birthYear + state.age, 'aset', msg, undefined, rng), ...next.logs],
    },
  };
}

export function clearSkckRecord(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.skckClean) return { state, ok: false, message: 'SKCK kamu sudah bersih.' };
  const cost = 3_000_000;
  if (state.cashIdr < cost) {
    return { state, ok: false, message: `Mengikuti program pembinaan & pemulihan catatan butuh biaya administrasi ${formatIdr(cost)}.` };
  }
  const msg = 'Menyelesaikan program pengabdian masyarakat & rehabilitasi catatan SKCK. Catatan hukum kembali bersih!';
  const next = recordCashLedgerTransaction(state, {
    category: 'LIVING',
    fromAccount: 'Kas Pribadi',
    toAccount: 'Rehabilitasi SKCK',
    deltaCashIdr: -cost,
    note: 'Biaya administrasi pemulihan SKCK',
  });
  return {
    ok: true,
    message: msg,
    state: {
      ...next,
      skckClean: true,
      traits: (next.traits ?? []).filter((t) => t !== 'Catatan Kepolisian'),
      stats: applyDeltaToStats(next.stats, { discipline: 8 }),
      logs: [makeLog(state.age, state.birthYear + state.age, 'kehidupan', msg, 'SKCK Bersih', rng), ...next.logs],
    },
  };
}

export function rehabilitateMilitaryRecord(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.serviceInfractions <= 0) {
    return { state, ok: false, message: 'Tidak ada catatan pelanggaran dinas aktif.' };
  }
  const cost = 2_000_000;
  if (state.cashIdr < cost) {
    return { state, ok: false, message: `Biaya administrasi pembinaan kesatuan membutuhkan ${formatIdr(cost)}.` };
  }
  const msg = 'Menuntaskan pembinaan disiplin kesatriaan & tugas berat kesatuan. 1 catatan pelanggaran dinas dihapus!';
  const next = recordCashLedgerTransaction(state, {
    category: 'CAREER',
    fromAccount: 'Kas Pribadi',
    toAccount: 'Pembinaan Kesatuan TNI',
    deltaCashIdr: -cost,
    note: 'Biaya administrasi rehabilitasi disiplin dinas',
  });
  return {
    ok: true,
    message: msg,
    state: {
      ...next,
      serviceInfractions: Math.max(0, next.serviceInfractions - 1),
      stats: applyDeltaToStats(next.stats, { discipline: 5, mental: -2 }),
      logs: [makeLog(state.age, state.birthYear + state.age, 'karier', msg, 'Disiplin Pulih', rng), ...next.logs],
    },
  };
}

export type FamilyInteractionType =
  | 'chat'
  | 'gift'
  | 'quality_time'
  | 'mentor'
  | 'hero_story'
  | 'play_soldier'
  | 'count_study';

export function interactWithFamilyMember(
  state: CharacterState,
  memberId: string,
  interaction: FamilyInteractionType,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const member = state.family.find((f) => f.id === memberId && f.alive);
  if (!member) return { state, ok: false, message: 'Anggota keluarga tidak ditemukan.' };

  const isFreeChatType =
    interaction === 'chat' ||
    interaction === 'hero_story' ||
    interaction === 'play_soldier' ||
    interaction === 'count_study';

  const chattedIds = state.yearlyFamilyChatIds ?? [];
  if (isFreeChatType && chattedIds.includes(memberId)) {
    return {
      state,
      ok: false,
      message: `Sudah berinteraksi akrab dengan ${member.name} tahun ini (maks. 1x/tahun per orang).`,
    };
  }

  if (
    (interaction === 'hero_story' || interaction === 'play_soldier' || interaction === 'count_study') &&
    state.age > 5
  ) {
    return { state, ok: false, message: 'Interaksi ini khusus untuk fase Balita (usia 0–5 tahun).' };
  }

  if ((interaction === 'gift' || interaction === 'quality_time') && state.age < 6) {
    return { state, ok: false, message: 'Aksi finansial belum tersedia di usia Balita (0–5 tahun).' };
  }

  let cost = 0;
  let fatigueDelta = 0;
  let closenessGain = 6;
  let mentalGain = 3;
  let fitnessGain = 0;
  let intellectGain = 0;
  let disciplineGain = 0;
  let childFitnessBonus = 0;
  let childDisciplineBonus = 0;
  let msg = '';

  if (interaction === 'chat') {
    fatigueDelta = -4;
    msg = `Berbincang hangat dengan ${member.name} (${member.relation}). Hubungan semakin erat.`;
  } else if (interaction === 'hero_story') {
    closenessGain = 8;
    mentalGain = 4;
    intellectGain = 2;
    disciplineGain = 1;
    msg = `${member.name} membacakan kisah kepahlawanan Jenderal Soedirman sebelum tidur (+2 Cerdas, +1 Disiplin).`;
  } else if (interaction === 'play_soldier') {
    closenessGain = 8;
    mentalGain = 4;
    fitnessGain = 2;
    disciplineGain = 1;
    msg = `Bermain perang-perangan & baris ceria bersama ${member.name} (+2 Fisik, +1 Disiplin).`;
  } else if (interaction === 'count_study') {
    closenessGain = 7;
    mentalGain = 2;
    intellectGain = 3;
    msg = `Belajar berhitung & mengenal huruf bersama ${member.name} (+3 Kecerdasan).`;
  } else if (interaction === 'gift') {
    cost = 1_000_000;
    if (state.cashIdr < cost) {
      return { state, ok: false, message: `Biaya hadiah membutuhkan ${formatIdr(cost)}.` };
    }
    closenessGain = 14;
    mentalGain = 6;
    msg = `Memberikan hadiah dan tanda kasih kepada ${member.name}.`;
  } else if (interaction === 'quality_time') {
    cost = 500_000;
    if (state.cashIdr < cost) {
      return { state, ok: false, message: `Biaya makan bersama / rekreasi butuh ${formatIdr(cost)}.` };
    }
    fatigueDelta = -12;
    closenessGain = 12;
    mentalGain = 8;
    msg = `Menghabiskan akhir pekan berkualitas bersama ${member.name} (Kelelahan -12).`;
  } else if (interaction === 'mentor') {
    if (member.relation !== 'Anak') {
      return { state, ok: false, message: 'Pembinaan khusus hanya untuk anak penerus.' };
    }
    fatigueDelta = 8;
    closenessGain = 8;
    childFitnessBonus = 2;
    childDisciplineBonus = 3;
    msg = `Melatih disiplin, lari pagi, dan wawasan kebangsaan kepada ${member.name} (+Bakat Warisan)!`;
  }

  const updatedFamily = state.family.map((f) =>
    f.id === memberId
      ? {
          ...f,
          closeness: clampStat(f.closeness + closenessGain),
          inheritedFitnessBonus: f.inheritedFitnessBonus + childFitnessBonus,
          inheritedDisciplineBonus: f.inheritedDisciplineBonus + childDisciplineBonus,
        }
      : f
  );

  const next = cost > 0
    ? recordCashLedgerTransaction(state, {
        category: 'FAMILY',
        fromAccount: 'Kas Pribadi',
        toAccount: `Keluarga (${member.name})`,
        deltaCashIdr: -cost,
        note: `Aktivitas keluarga bersama ${member.name}`,
      })
    : state;

  return {
    ok: true,
    message: msg,
    state: {
      ...next,
      fatigue: clampStat((next.fatigue ?? 0) + fatigueDelta, 0, 100),
      yearlyFamilyChatIds: isFreeChatType ? [...chattedIds, memberId] : chattedIds,
      family: updatedFamily,
      stats: applyDeltaToStats(next.stats, {
        mental: mentalGain,
        fitness: fitnessGain,
        intellect: intellectGain,
        discipline: disciplineGain,
      }),
      logs: [makeLog(state.age, state.birthYear + state.age, 'keluarga', msg, undefined, rng), ...next.logs],
    },
  };
}

export function selectSchoolTrack(
  state: CharacterState,
  track: SchoolTrack,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.track !== 'SIPIL' || state.age < 6 || state.age > 17) {
    return { state, ok: false, message: 'Pemilihan sekolah khusus pelajar sipil usia 6–17 tahun.' };
  }
  const spec = SCHOOL_TRACK_CATALOG.find((s) => s.id === track);
  if (!spec) return { state, ok: false, message: 'Jalur sekolah tidak ditemukan.' };
  if (state.schoolTrack === track) {
    return { state, ok: false, message: `Sudah terdaftar pada jalur ${spec.name}.` };
  }
  const msg = `Memilih jalur pendidikan: ${spec.name}. ${spec.desc}`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      schoolTrack: track,
      logs: [makeLog(state.age, state.birthYear + state.age, 'pendidikan', msg, spec.shortLabel, rng), ...state.logs],
    },
  };
}

export function joinClub(
  state: CharacterState,
  clubId: ClubId,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.age > 18 || state.track !== 'SIPIL') {
    return { state, ok: false, message: 'Ekstrakurikuler sekolah khusus untuk pelajar usia hingga 18 tahun.' };
  }
  const club = CLUB_CATALOG.find((c) => c.id === clubId);
  if (!club) return { state, ok: false, message: 'Klub tidak ditemukan.' };
  if (state.age < club.minAge) {
    return { state, ok: false, message: `Usia minimal ${club.minAge} tahun untuk bergabung di ${club.name}.` };
  }
  if (state.activeClub === clubId) {
    return { state, ok: false, message: `Kamu sudah aktif di ${club.name}.` };
  }
  const msg = `Resmi bergabung ke ${club.name}! Akan memberikan pengembangan karakter otomatis setiap tahun sekolah.`;
  return {
    ok: true,
    message: msg,
    state: syncAchievements({
      ...state,
      activeClub: clubId,
      stats: applyDeltaToStats(state.stats, club.annualDelta),
      logs: [makeLog(state.age, state.birthYear + state.age, 'pendidikan', msg, club.name, rng), ...state.logs],
    }),
  };
}

export function doHobby(
  state: CharacterState,
  hobbyId: HobbyId,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const hobby = HOBBY_CATALOG.find((h) => h.id === hobbyId);
  if (!hobby) return { state, ok: false, message: 'Hobi tidak ditemukan.' };
  if (state.age < hobby.minAge) {
    return { state, ok: false, message: `Usia minimal ${hobby.minAge} tahun untuk ${hobby.name}.` };
  }
  if (state.cashIdr < hobby.costIdr) {
    return { state, ok: false, message: `Biaya kegiatan butuh ${formatIdr(hobby.costIdr)}.` };
  }
  const rawSamapta = hobby.samaptaBoost
    ? clampStat(Math.max(state.samaptaScore, state.samaptaScore + hobby.samaptaBoost))
    : state.samaptaScore;
  const nextSamapta = state.age < 17 ? Math.min(55, rawSamapta) : rawSamapta;
  const msg = `Menjalani hobi ${hobby.name}. Pikiran segar dan Kelelahan berkurang (-14)!`;
  const next = hobby.costIdr > 0
    ? recordCashLedgerTransaction(state, {
        category: 'LIVING',
        fromAccount: 'Kas Pribadi',
        toAccount: `Hobi: ${hobby.name}`,
        deltaCashIdr: -hobby.costIdr,
        note: `Biaya hobi ${hobby.name}`,
      })
    : state;
  return {
    ok: true,
    message: msg,
    state: syncAchievements({
      ...next,
      samaptaScore: nextSamapta,
      fatigue: clampStat((next.fatigue ?? 0) - 14, 0, 100),
      stats: applyDeltaToStats(next.stats, hobby.delta),
      logs: [makeLog(state.age, state.birthYear + state.age, 'kehidupan', msg, undefined, rng), ...next.logs],
    }),
  };
}

export function takeDrivingLicenseTest(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.hasDrivingLicense) return { state, ok: false, message: 'Kamu sudah memiliki SIM A & C resmi.' };
  if (state.age < 17) return { state, ok: false, message: 'Usia minimal 17 tahun untuk membuat SIM.' };
  const cost = 750_000;
  if (state.cashIdr < cost) return { state, ok: false, message: `Biaya ujian teori & praktik SIM butuh ${formatIdr(cost)}.` };
  const passScore = state.stats.intellect * 0.5 + state.stats.discipline * 0.5;
  if (passScore < 42 && rng() < 0.45) {
    const failMsg = 'Belum lulus ujian praktik lintasan angka-8 SIM. Coba tingkatkan Disiplin/Kecerdasan atau ulangi ujian.';
    const nextFail = recordCashLedgerTransaction(state, {
      category: 'LIVING',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Satpas SIM',
      deltaCashIdr: -Math.round(cost / 2),
      note: 'Biaya ujian ulang SIM A & C',
    });
    return {
      ok: false,
      message: failMsg,
      state: {
        ...nextFail,
        logs: [makeLog(state.age, state.birthYear + state.age, 'kehidupan', failMsg, undefined, rng), ...nextFail.logs],
      },
    };
  }
  const msg = 'Lulus ujian teori & praktik berkendara! Resmi mengantongi SIM A & SIM C.';
  const next = recordCashLedgerTransaction(state, {
    category: 'LIVING',
    fromAccount: 'Kas Pribadi',
    toAccount: 'Satpas SIM',
    deltaCashIdr: -cost,
    note: 'Penerbitan SIM A & SIM C',
  });
  return {
    ok: true,
    message: msg,
    state: syncAchievements({
      ...next,
      hasDrivingLicense: true,
      stats: applyDeltaToStats(next.stats, { discipline: 3, mental: 4 }),
      logs: [makeLog(state.age, state.birthYear + state.age, 'kehidupan', msg, 'SIM A & C', rng), ...next.logs],
    }),
  };
}

export function startDeployment(
  state: CharacterState,
  deploymentId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.track === 'SIPIL' || state.track === 'PENSIUN') {
    return { state, ok: false, message: 'Hanya prajurit aktif TNI yang dapat diberangkatkan ke Satgas Operasi.' };
  }
  if (state.activeDeployment) {
    return { state, ok: false, message: `Sedang menjalankan tugas ${state.activeDeployment.name} (sisa ${state.activeDeployment.yearsRemaining} thn).` };
  }
  const spec = DEPLOYMENT_CATALOG.find((d) => d.id === deploymentId);
  if (!spec) return { state, ok: false, message: 'Satgas tidak ditemukan.' };
  if (state.rankOrder < spec.minRankOrder) {
    return { state, ok: false, message: `Pangkat belum memenuhi syarat untuk penugasan ${spec.name}.` };
  }
  const deployment: ActiveDeployment = {
    id: spec.id,
    name: spec.name,
    yearsRemaining: spec.durationYears,
    totalYears: spec.durationYears,
    medalReward: spec.medalReward,
    meritReward: spec.meritReward,
    annualBonusIdr: spec.annualBonusIdr,
  };
  const msg = `Berangkat menuju daerah operasi: ${spec.name} (${spec.durationYears} tahun)! Tunjangan ${formatIdr(spec.annualBonusIdr)}/thn.`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      activeDeployment: deployment,
      logs: [makeLog(state.age, state.birthYear + state.age, 'operasi', msg, `Satgas ${spec.durationYears} Thn`, rng), ...state.logs],
    },
  };
}

export interface SpecialAssignmentRiskAssessment {
  eligible: boolean;
  blockReasons: string[];
  failureProb: number;
  failureProbPct: number;
  successProbPct: number;
  fitnessGap: number;
  mentalGap: number;
}

export function calculateSpecialAssignmentRisk(
  state: CharacterState,
  spec: SpecialAssignmentSpec,
  stance: TacticalStance = 'seimbang'
): SpecialAssignmentRiskAssessment {
  const blockReasons: string[] = [];
  if (!state.alive) {
    blockReasons.push('Karakter sudah wafat.');
  }
  if (state.track === 'SIPIL' || state.track === 'PENSIUN') {
    blockReasons.push('Khusus prajurit TNI aktif.');
  } else if (state.rankOrder < spec.minRankOrder) {
    blockReasons.push(`Minimal pangkat ${getRankDisplayName(spec.minRankOrder, state.matra)}.`);
  }
  if (state.stats.health < 45) {
    blockReasons.push('Kesehatan di bawah 45 (belum layak tempur).');
  }
  if ((state.fatigue ?? 0) >= 95) {
    blockReasons.push('Kelelahan terlalu tinggi (95+). Istirahat dahulu sebelum operasi.');
  }

  const stanceSpec =
    TACTICAL_STANCE_CATALOG.find((s) => s.id === stance) ?? TACTICAL_STANCE_CATALOG[1];

  const fitnessGap = state.stats.fitness - spec.recommendedFitness;
  const mentalGap = state.stats.mental - spec.recommendedMental;
  const weightedGap = fitnessGap * 0.52 + mentalGap * 0.48;
  const statAdjustment = weightedGap < 0 ? -weightedGap * 0.0085 : -weightedGap * 0.0055;
  const healthPenalty = state.stats.health < 65 ? 0.08 : 0;
  const injuryPenalty = state.injuryRecoveryYears > 0 ? 0.1 : 0;

  const rawFailure =
    spec.baseFailureRate +
    statAdjustment +
    healthPenalty +
    injuryPenalty +
    stanceSpec.riskOffset;
  const scaledFailure =
    state.difficulty === 'HARDCORE' || state.difficulty === 'IRONMAN' ? rawFailure * 2 : rawFailure;
  const failureProb = Math.min(0.92, Math.max(0.06, Number(scaledFailure.toFixed(3))));
  const failureProbPct = Math.round(failureProb * 100);

  return {
    eligible: blockReasons.length === 0,
    blockReasons,
    failureProb,
    failureProbPct,
    successProbPct: 100 - failureProbPct,
    fitnessGap,
    mentalGap,
  };
}

export function executeSpecialAssignment(
  state: CharacterState,
  assignmentId: string,
  rng: () => number = Math.random,
  stance: TacticalStance = 'seimbang'
): {
  state: CharacterState;
  ok: boolean;
  success: boolean;
  failureProbPct: number;
  message: string;
} {
  const spec = SPECIAL_ASSIGNMENTS_CATALOG.find((a) => a.id === assignmentId);
  if (!spec) {
    return {
      state,
      ok: false,
      success: false,
      failureProbPct: 0,
      message: 'Penugasan Khusus tidak ditemukan.',
    };
  }

  const stanceSpec =
    TACTICAL_STANCE_CATALOG.find((s) => s.id === stance) ?? TACTICAL_STANCE_CATALOG[1];
  const risk = calculateSpecialAssignmentRisk(state, spec, stance);
  if (!risk.eligible) {
    return {
      state,
      ok: false,
      success: false,
      failureProbPct: risk.failureProbPct,
      message: risk.blockReasons[0] ?? 'Belum memenuhi syarat penugasan khusus.',
    };
  }

  const year = state.birthYear + state.age;
  const isFailure = rng() < risk.failureProb;

  if (!isFailure) {
    const newMedals = [...state.medals];
    const earnedNewMedal = Boolean(spec.medalReward && !newMedals.includes(spec.medalReward));
    if (spec.medalReward && earnedNewMedal) {
      newMedals.push(spec.medalReward);
    }
    const repGain = Math.round(spec.reputationGain * stanceSpec.rewardMult);
    const mabesMult = (state.traits ?? []).includes('Koneksi Mabes') ? 1.2 : 1;
    const meritGain = Math.round(spec.meritGain * stanceSpec.rewardMult * mabesMult);
    const cashBonus = Math.round(spec.cashBonusIdr * stanceSpec.rewardMult);
    const healthCost = Math.max(2, spec.successHealthCost + stanceSpec.healthCostOffset);

    const nextStats = applyDeltaToStats(state.stats, {
      fitness: 2,
      discipline: 3,
      intellect: 2,
      health: -healthCost,
      mental: -spec.successMentalCost,
    });
    const nextFatigue = clampStat((state.fatigue ?? 0) + 20, 0, 100);
    const msg = `${spec.codename} [${stanceSpec.name}] BERHASIL! (Risiko gagal ${risk.failureProbPct}%). Reputasi +${repGain}, Jasa +${meritGain}, Tunjangan ${formatIdr(cashBonus)}.${earnedNewMedal ? ` Meraih ${spec.medalReward}!` : ''}`;

    const withCash = recordCashLedgerTransaction(state, {
      category: 'CAREER',
      fromAccount: `Operasi Khusus ${spec.codename}`,
      toAccount: 'Kas Pribadi',
      deltaCashIdr: cashBonus,
      note: `Tunjangan keberhasilan ${spec.codename}`,
    });

    const updated = syncAchievements({
      ...withCash,
      fatigue: nextFatigue,
      reputation: clampStat(withCash.reputation + repGain),
      meritPoints: withCash.meritPoints + meritGain,
      missionsCompleted: withCash.missionsCompleted + 1,
      medals: newMedals,
      stats: nextStats,
      subAttributes: updateSubAttributesFromCoreDelta(withCash.subAttributes, nextStats, state.age, { fitness: 2, discipline: 3, intellect: 2, health: -healthCost, mental: -spec.successMentalCost }, nextFatigue),
      logs: [
        makeLog(
          state.age,
          year,
          'operasi',
          msg,
          `Reputasi +${repGain} · Jasa +${meritGain}`,
          rng
        ),
        ...withCash.logs,
      ],
    });

    return {
      state: updated,
      ok: true,
      success: true,
      failureProbPct: risk.failureProbPct,
      message: msg,
    };
  }

  // High-risk failure consequence
  const repPenalty = Math.max(4, Math.round(spec.reputationGain * 0.45));
  const meritPenalty = 6;
  const failHealthLoss = Math.max(8, spec.failureHealthLoss + stanceSpec.healthCostOffset);
  let nextStats = applyDeltaToStats(state.stats, {
    health: -failHealthLoss,
    mental: -spec.failureMentalLoss,
    fitness: -3,
  });

  let alive: boolean = state.alive;
  let causeOfDeath = state.causeOfDeath;
  const effectiveDeathChance =
    state.difficulty === 'HARDCORE' || state.difficulty === 'IRONMAN'
      ? Math.min(0.85, spec.failureDeathChance * 2)
      : spec.failureDeathChance;
  if (nextStats.health <= 0 || rng() < effectiveDeathChance) {
    alive = false;
    causeOfDeath = `Gugur sebagai kusuma bangsa dalam ${spec.codename} (${spec.title}).`;
    nextStats = { ...nextStats, health: 0 };
  }

  const msg = !alive
    ? `${spec.codename} GAGAL TOTAL (Risiko ${risk.failureProbPct}%): Prajurit gugur di medan operasi khusus.`
    : `${spec.codename} (${spec.title}) GAGAL! (Risiko gagal ${risk.failureProbPct}%). Cedera tempur: Kesehatan -${failHealthLoss}, Mental -${spec.failureMentalLoss}, Reputasi -${repPenalty}.`;

  return {
    state: {
      ...state,
      alive,
      causeOfDeath,
      fatigue: clampStat((state.fatigue ?? 0) + 22, 0, 100),
      reputation: clampStat(state.reputation - repPenalty),
      meritPoints: Math.max(0, state.meritPoints - meritPenalty),
      injuryRecoveryYears: Math.max(state.injuryRecoveryYears, 1),
      stats: nextStats,
      logs: [
        makeLog(
          state.age,
          year,
          'operasi',
          msg,
          !alive ? 'Gugur Dalam Tugas' : `Gagal · Kes -${failHealthLoss}`,
          rng
        ),
        ...state.logs,
      ],
    },
    ok: true,
    success: false,
    failureProbPct: risk.failureProbPct,
    message: msg,
  };
}

export function sparWithRival(
  state: CharacterState,
  rivalId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const rivals = state.rivals ?? [];
  const rival = rivals.find((r) => r.id === rivalId);
  if (!rival) {
    return { state, ok: false, message: 'Rival seangkatan tidak ditemukan.' };
  }
  const sparred = state.yearlyRivalSparIds ?? [];
  if (sparred.includes(rivalId)) {
    return {
      state,
      ok: false,
      message: `Sudah melaksanakan sparring / tukar taktik bersama ${rival.name} tahun ini (1x/thn).`,
    };
  }
  if ((state.fatigue ?? 0) >= 95) {
    return {
      state,
      ok: false,
      message: 'Kelelahan terlalu tinggi (95+). Istirahat dahulu sebelum sparring.',
    };
  }

  const nextRivals = rivals.map((r) =>
    r.id === rivalId ? { ...r, closeness: clampStat(r.closeness + 10) } : r
  );
  const year = state.birthYear + state.age;
  const wonSpar = state.samaptaScore >= rival.samaptaScore;
  const msg = wonSpar
    ? `Latih tanding Samapta & diskusi taktik dengan ${rival.name} (${rival.personality}): Kamu unggul di lintasan! (+2 Fisik, +2 Disiplin, +3 Mental).`
    : `Latih tanding keras bersama ${rival.name} (${rival.samaptaScore} Samapta) memacu semangat tempurmu! (+2 Fisik, +2 Disiplin, +3 Mental).`;

  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      fatigue: clampStat((state.fatigue ?? 0) + 12, 0, 100),
      yearlyRivalSparIds: [...sparred, rivalId],
      rivals: nextRivals,
      stats: applyDeltaToStats(state.stats, { fitness: 2, discipline: 2, mental: 3 }),
      logs: [makeLog(state.age, year, 'latihan', msg, `Sparring: ${rival.name}`, rng), ...state.logs],
    },
  };
}

export function regenerateAsHeir(
  deceased: CharacterState,
  heirId?: string,
  rng: () => number = Math.random,
  extraLegacyTraits: RetentionLegacyTraitId[] = []
): CharacterState {
  const children = deceased.family.filter((f) => f.relation === 'Anak' && f.alive);
  const chosenHeir =
    children.find((c) => c.id === heirId) ?? children[0] ?? null;

  const assetTotal = deceased.assets.reduce((acc, a) => acc + a.valueIdr, 0);
  const totalEstate = Math.max(0, deceased.cashIdr + deceased.investmentsIdr + assetTotal);
  const inheritedCashIdr = Math.round(totalEstate * 0.75) + 1_000_000;

  const peakRankBonus = Math.max(0, Math.floor((deceased.peakRankOrder + 1) / 3));
  const inheritedBonuses: Partial<Stats> = chosenHeir
    ? {
        fitness: chosenHeir.inheritedFitnessBonus + peakRankBonus,
        intellect: chosenHeir.inheritedIntellectBonus + peakRankBonus,
        discipline: chosenHeir.inheritedDisciplineBonus + peakRankBonus + 4,
      }
    : {
        discipline: 4 + peakRankBonus,
        fitness: 3 + peakRankBonus,
      };

  const missedTniDream =
    Boolean(deceased.tniDreamMissed) ||
    (deceased.track === 'SIPIL' &&
      deceased.peakRankOrder < 0 &&
      (deceased.failedEnlistmentCount ?? 0) > 0);

  const heirBonuses: Partial<Stats> = missedTniDream
    ? {
        fitness: (inheritedBonuses.fitness ?? 0) + 2,
        intellect: (inheritedBonuses.intellect ?? 0) + 2,
        discipline: (inheritedBonuses.discipline ?? 0) + 4,
        mental: (inheritedBonuses.mental ?? 0) + 4,
      }
    : inheritedBonuses;

  const heirFirstName = chosenHeir
    ? chosenHeir.name.split(' ')[0]
    : pickUniqueFirstName(INDONESIAN_FIRST_NAMES_M, [deceased.firstName], rng);

  const parentRankTitle = getRankDisplayName(deceased.peakRankOrder, deceased.matra);
  const altRoleLabel = deceased.alternativeCareer
    ? ALTERNATIVE_CAREER_CATALOG.find((a) => a.id === deceased.alternativeCareer)?.roleLabel
    : null;
  const fatherOcc =
    deceased.peakRankOrder >= 0
      ? `${parentRankTitle} ${deceased.matra ?? 'TNI'} (Alm.)`
      : altRoleLabel
      ? `${altRoleLabel} (Alm.)`
      : 'Warga Sipil (Alm.)';

  const carriedLegacyTraits = (deceased.traits ?? []).filter(
    (t): t is RetentionLegacyTraitId => t === 'Koneksi Mabes' || t === 'Darah Komando'
  );
  const disgraced = hasSevereCriminalDisgrace(deceased);
  const inheritedUndergroundLevel = disgraced
    ? Math.max(
        1,
        deceased.syndicateSize ?? 0,
        (deceased.terrorCellsCount ?? 0) > 0 ? 3 : 0,
        deceased.criminalRecordTier ?? 0
      )
    : Math.max(deceased.syndicateSize ?? 0, (deceased.terrorCellsCount ?? 0) > 0 ? 3 : 0);

  const nextTraits = Array.from(
    new Set([
      ...(missedTniDream ? ['Tuntaskan Mimpi Ayah'] : []),
      ...(disgraced ? ['Catatan Keluarga Kelam'] : []),
      ...carriedLegacyTraits,
      ...extraLegacyTraits,
    ])
  );

  return createInitialCharacter({
    firstName: heirFirstName,
    familyName: deceased.familyName,
    gender: chosenHeir?.gender ?? 'L',
    birthPlace: deceased.birthPlace,
    generation: deceased.generation + 1,
    birthYear: deceased.birthYear + deceased.age,
    background: deceased.peakRankOrder >= 6 && !disgraced ? 'PRAJURIT' : deceased.background,
    talent: deceased.talent,
    physicalTrait: deceased.physicalTrait,
    dreamMatra: deceased.matra ?? deceased.dreamMatra,
    inheritedFromName: `${getFullName(deceased)} (${parentRankTitle})`,
    inheritedCashIdr,
    inheritedBonuses: heirBonuses,
    fatherOccupation: fatherOcc,
    initialTraits: nextTraits,
    inheritedUndergroundLevel,
    difficulty: deceased.difficulty ?? 'REGULER',
    avatarConfig: deceased.avatarConfig
      ? { ...deceased.avatarConfig, glasses: false, accessory: deceased.avatarConfig.accessory === 'KACAMATA' ? 'POLOS' : deceased.avatarConfig.accessory }
      : undefined,
    rng,
  });
}

export function computeAutoResolveSamaptaResult(
  type: TrainingType,
  params: {
    age: number;
    fitnessStat: number;
    disciplineStat?: number;
    intellectStat?: number;
    fatigue?: number;
    rankOrder?: number;
    track?: CareerTrack;
  },
  rng: () => number = Math.random
): TrainingResult {
  const fitness = clampStat(params.fitnessStat);
  const discipline = clampStat(params.disciplineStat ?? fitness);
  const intellect = clampStat(params.intellectStat ?? fitness);
  const fatigue = clampStat(params.fatigue ?? 0);
  const agePenalty = params.age >= 50 ? 12 : params.age >= 40 ? 6 : 0;
  const fatiguePenalty = Math.round(fatigue * 0.22);
  const tierDifficultyPenalty =
    params.track && params.track !== 'SIPIL'
      ? (params.rankOrder ?? 0) >= 12
        ? 5
        : (params.rankOrder ?? 0) >= 6
        ? 3
        : 1
      : 0;

  const baseSkill =
    type === 'menembak' || type === 'senjata'
      ? discipline * 0.45 + intellect * 0.35 + fitness * 0.2
      : fitness * 0.72 + discipline * 0.28;

  const variance = Math.round((rng() - 0.35) * 10);
  const rawScore = Math.round(baseSkill - fatiguePenalty - agePenalty - tierDifficultyPenalty + variance);
  const score = clampStat(rawScore, 24, params.age < 17 ? 55 : 96);
  const grade: TrainingResult['grade'] =
    score >= 85 ? 'A' : score >= 68 ? 'B' : score >= 48 ? 'C' : 'D';

  const drillLabels: Record<TrainingType, string> = {
    pushup: 'Push-Up & Sit-Up Samapta',
    lari: 'Lari 12 Menit (Cooper)',
    renang: 'Renang Dasar Militer',
    halang_rintang: 'Halang Rintang Tempur',
    menembak: 'Lapangan Tembak Presisi',
    senjata: 'Bongkar Pasang SS2',
  };

  return {
    type,
    score,
    grade,
    detailText: `Auto-Resolve ${drillLabels[type]}: Nilai ${grade} (${score}/100) berbasis Kebugaran ${fitness} & Kelelahan ${fatigue}%.`,
  };
}

