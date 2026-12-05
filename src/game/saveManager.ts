import { createDefaultPersonalValues, createDefaultSubAttributes } from './attributes';
import { normalizeDifficultyMode, PROVISIONAL_SAVE_CONFIG } from './balancing';
import { createDefaultMilitaryRecord, generateCivilianJobOffers } from './careers';
import {
  createDefaultHouseholdFinance,
  createInitialMacroEconomy,
  ensureBusinessEntities,
} from './economy';
import { clampStat, createInitialCharacter, EMPTY_SAMAPTA_BREAKDOWN, getFullName } from './engine';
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
import { ensureLocationProfile, ensureNationalWorld } from './nation';
import { ensureNpcsForCharacter } from './npcs';
import { getDefaultAppointment, getRankDisplayName } from './ranks';
import {
  advanceSimulationClock,
  createInitialClock,
  DEFAULT_WEEKLY_ROUTINE,
  normalizeWeeklyRoutine,
} from './realtime';
import { captureAnnualAnalyticsSnapshot, evaluateAmbitionProgress } from './society';
import type {
  AncestorRecord,
  CharacterState,
  OfflineSitrepSummary,
  SaveSlotMetadata,
} from './types';

export const SAVE_STORAGE_KEY = 'saptamarga_tni_save_v1';
export const SAVE_V32_BACKUP_KEY = 'saptamarga_v32_backup_v1';
export const SAVE_V33_BACKUP_KEY = 'saptamarga_v33_backup_v1';
export const SAVE_SLOTS_KEY = 'saptamarga_slots_v33';
export const HOF_STORAGE_KEY = 'saptamarga_hof_v1';
export const RETENTION_STORAGE_KEY = 'saptamarga_retention_v1';

export interface SaveEnvelope {
  saveSchemaVersion: number;
  savedAtIso: string;
  savedAtMs: number;
  character: CharacterState;
  ancestors: AncestorRecord[];
}

export interface MigrationResult {
  ok: boolean;
  payload?: SaveEnvelope;
  migratedFromV32: boolean;
  incomingVersion?: number;
  error?: string;
}

export function hydrateCharacterV34(rawChar: CharacterState): CharacterState {
  const defaults = createInitialCharacter({
    firstName: rawChar.firstName,
    familyName: rawChar.familyName,
    gender: rawChar.gender,
    birthPlace: rawChar.birthPlace,
  });

  const safeStats = {
    health: clampStat(Number.isFinite(rawChar.stats?.health) ? rawChar.stats.health : defaults.stats.health),
    fitness: clampStat(Number.isFinite(rawChar.stats?.fitness) ? rawChar.stats.fitness : defaults.stats.fitness),
    discipline: clampStat(Number.isFinite(rawChar.stats?.discipline) ? rawChar.stats.discipline : defaults.stats.discipline),
    intellect: clampStat(Number.isFinite(rawChar.stats?.intellect) ? rawChar.stats.intellect : defaults.stats.intellect),
    mental: clampStat(Number.isFinite(rawChar.stats?.mental) ? rawChar.stats.mental : defaults.stats.mental),
  };

  const safeCash = Number.isFinite(rawChar.cashIdr) ? Math.max(0, Math.round(rawChar.cashIdr)) : defaults.cashIdr;
  const safeFatigue = typeof rawChar.fatigue === 'number' && Number.isFinite(rawChar.fatigue) ? clampStat(rawChar.fatigue) : 8;
  const bg = rawChar.background ?? 'PEKERJA';
  const tal = rawChar.talent ?? 'ATLETIS';
  const track = rawChar.track ?? defaults.track;

  const base: CharacterState = {
    ...defaults,
    ...rawChar,
    stats: safeStats,
    cashIdr: safeCash,
    background: bg,
    talent: tal,
    physicalTrait: rawChar.physicalTrait ?? 'POSTUR_PRIMA',
    dreamMatra: rawChar.dreamMatra ?? 'BEBAS',
    assets: Array.isArray(rawChar.assets) ? rawChar.assets : [],
    skckClean: typeof rawChar.skckClean === 'boolean' ? rawChar.skckClean : true,
    violationsCount: rawChar.violationsCount ?? 0,
    korps: rawChar.korps ?? null,
    appointment:
      rawChar.appointment ??
      getDefaultAppointment(rawChar.rankOrder ?? -1, rawChar.matra ?? null),
    certifications: Array.isArray(rawChar.certifications) ? rawChar.certifications : [],
    reputation: typeof rawChar.reputation === 'number' ? clampStat(rawChar.reputation) : 50,
    hasDrivingLicense:
      typeof rawChar.hasDrivingLicense === 'boolean' ? rawChar.hasDrivingLicense : false,
    activeClub: rawChar.activeClub ?? null,
    achievements: Array.isArray(rawChar.achievements) ? rawChar.achievements : [],
    traits: Array.isArray(rawChar.traits) ? rawChar.traits : [],
    hasS1Degree: Boolean(rawChar.hasS1Degree),
    failedEnlistmentCount: rawChar.failedEnlistmentCount ?? 0,
    lastSelectionFailure: rawChar.lastSelectionFailure ?? null,
    alternativeCareer: rawChar.alternativeCareer ?? null,
    tniDreamMissed: Boolean(rawChar.tniDreamMissed),
    activeDeployment: rawChar.activeDeployment ?? null,
    schoolTrack: rawChar.schoolTrack ?? 'NEGERI',
    yearlyFamilyChatIds: Array.isArray(rawChar.yearlyFamilyChatIds)
      ? rawChar.yearlyFamilyChatIds
      : [],
    schoolGradeAvg: typeof rawChar.schoolGradeAvg === 'number' ? rawChar.schoolGradeAvg : 66,
    samaptaBreakdown: {
      ...EMPTY_SAMAPTA_BREAKDOWN,
      ...(rawChar.samaptaBreakdown ?? {}),
    },
    serviceInfractions: rawChar.serviceInfractions ?? 0,
    enlistmentAttemptedThisYear: Boolean(rawChar.enlistmentAttemptedThisYear),
    promotionAttemptedThisYear: Boolean(rawChar.promotionAttemptedThisYear),
    injuryRecoveryYears: rawChar.injuryRecoveryYears ?? 0,
    rivals: Array.isArray(rawChar.rivals) ? rawChar.rivals : [],
    yearlyRivalSparIds: Array.isArray(rawChar.yearlyRivalSparIds) ? rawChar.yearlyRivalSparIds : [],
    startMode: rawChar.startMode ?? 'FULL_0',
    heat: typeof rawChar.heat === 'number' ? rawChar.heat : 0,
    dirtyCashIdr: typeof rawChar.dirtyCashIdr === 'number' ? rawChar.dirtyCashIdr : 0,
    ptdh: Boolean(rawChar.ptdh),
    isJuntaLeader: Boolean(rawChar.isJuntaLeader),
    syndicateJoined: Boolean(rawChar.syndicateJoined),
    syndicateSize: rawChar.syndicateSize ?? 0,
    syndicateLoyalty:
      typeof rawChar.syndicateLoyalty === 'number' ? rawChar.syndicateLoyalty : 70,
    syndicateUpkeepPaidThisYear: Boolean(rawChar.syndicateUpkeepPaidThisYear),
    syndicateUnpaidYears: rawChar.syndicateUnpaidYears ?? 0,
    terrorCellJoined: Boolean(rawChar.terrorCellJoined),
    terrorCellsCount: rawChar.terrorCellsCount ?? 0,
    eliteLoyalists: rawChar.eliteLoyalists ?? 0,
    launderedTotalIdr: rawChar.launderedTotalIdr ?? 0,
    launderCountThisYear: rawChar.launderCountThisYear ?? 0,
    criminalRecordTier: rawChar.criminalRecordTier ?? 0,
    pendingTrial: rawChar.pendingTrial ?? null,
    prisonState: rawChar.prisonState ?? null,
    inheritedUndergroundLevel: rawChar.inheritedUndergroundLevel ?? 0,
    coupAttemptedThisYear: Boolean(rawChar.coupAttemptedThisYear),
    loans: Array.isArray(rawChar.loans) ? rawChar.loans : [],
    investmentHoldings: rawChar.investmentHoldings ?? {
      emasIdr: 0,
      depositoIdr: rawChar.investmentsIdr ?? 0,
      sbnIdr: 0,
      sahamIdr: 0,
      kriptoIdr: 0,
    },
    loanArrearsCount: rawChar.loanArrearsCount ?? 0,
    fatigue: safeFatigue,
    simClock:
      rawChar.simClock ??
      createInitialClock(rawChar.birthYear ?? defaults.birthYear, rawChar.age ?? defaults.age),
    weeklyRoutine: normalizeWeeklyRoutine(rawChar.weeklyRoutine ?? DEFAULT_WEEKLY_ROUTINE),
    pendingPaperwork: typeof rawChar.pendingPaperwork === 'number' ? rawChar.pendingPaperwork : 0,
    pendingBillIdr: rawChar.pendingBillIdr ?? 0,
    homeRenovationLevel: rawChar.homeRenovationLevel ?? 0,
    stockMarketIndex: rawChar.stockMarketIndex ?? 1.0,
    cryptoMarketIndex: rawChar.cryptoMarketIndex ?? 1.0,
    visualQuality: rawChar.visualQuality ?? 'TINGGI',
    saveSchemaVersion: PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION,
    lastSavedTimestamp: rawChar.lastSavedTimestamp ?? Date.now(),
    logs: Array.isArray(rawChar.logs)
      ? rawChar.logs.slice(0, PROVISIONAL_SAVE_CONFIG.MAX_LOG_ENTRIES)
      : defaults.logs,
    family: Array.isArray(rawChar.family)
      ? rawChar.family.map((m) => {
          const fm = {
            ...m,
            closeness: typeof m.closeness === 'number' ? m.closeness : 80,
          };
          if (fm.relation === 'Ayah' && fm.alive && !fm.statusTag) {
            fm.statusTag = fm.occupation.includes('Pensiun') ? 'Purnawirawan' : 'Aktif';
          }
          return fm;
        })
      : defaults.family,
    // v34 deep simulation fields
    subAttributes: rawChar.subAttributes ?? createDefaultSubAttributes(safeStats, rawChar.age ?? defaults.age, safeFatigue),
    personalValues: rawChar.personalValues ?? createDefaultPersonalValues(bg, tal),
    domicile: rawChar.domicile ?? defaults.domicile ?? 'Magelang',
    macroEconomy: rawChar.macroEconomy ?? createInitialMacroEconomy(),
    householdFinance: rawChar.householdFinance ?? createDefaultHouseholdFinance({ ...rawChar, stats: safeStats }),
    financialLedger: Array.isArray(rawChar.financialLedger)
      ? rawChar.financialLedger.slice(0, PROVISIONAL_SAVE_CONFIG.MAX_LEDGER_ENTRIES)
      : [],
    consequenceQueue: Array.isArray(rawChar.consequenceQueue)
      ? rawChar.consequenceQueue.slice(0, PROVISIONAL_SAVE_CONFIG.MAX_CONSEQUENCES_QUEUE)
      : [],
    notificationPrefs: rawChar.notificationPrefs ?? {
      autoPauseOnP0: true,
      autoPauseOnP1: true,
      showP2Toasts: true,
      digestWeeklySitrep: true,
      lastEventTriggersById: {},
    },
    parentingStyle: rawChar.parentingStyle ?? 'DEMOKRATIS',
    ironmanLocked:
      typeof rawChar.ironmanLocked === 'boolean'
        ? rawChar.ironmanLocked
        : normalizeDifficultyMode(rawChar.difficulty) === 'IRONMAN',
    archivedLogCount: rawChar.archivedLogCount ?? 0,
  };

  const withEntities: CharacterState = {
    ...base,
    businessEntities: ensureBusinessEntities(base),
    militaryRecord:
      track !== 'SIPIL' ? base.militaryRecord ?? createDefaultMilitaryRecord(base) : base.militaryRecord,
    civilianCareer:
      base.civilianCareer ??
      ((track === 'SIPIL' || track === 'PENSIUN') && base.age >= 17
        ? {
            category: 'CORPORATE',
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
            jobOffers: generateCivilianJobOffers(base),
            careerHistory: [],
          }
        : undefined),
    npcs: ensureNpcsForCharacter(base),
  };

  const hydratedV35Base: CharacterState = {
    ...withEntities,
    nationalWorld: ensureNationalWorld(withEntities),
    locationProfile: ensureLocationProfile(withEntities),
    travelHistory: Array.isArray(rawChar.travelHistory) ? rawChar.travelHistory.slice(0, 25) : [],
    aiCompanies: ensureAICompanies(withEntities),
    productCatalog: ensureProductCatalog(withEntities),
    tenders: Array.isArray(rawChar.tenders) && rawChar.tenders.length > 0
      ? rawChar.tenders.slice(0, 12)
      : generateRegionalTenders(withEntities),
    contracts: Array.isArray(rawChar.contracts) ? rawChar.contracts.slice(0, 40) : [],
    insurancePolicies: Array.isArray(rawChar.insurancePolicies) ? rawChar.insurancePolicies : [],
    healthProfile: ensureHealthProfile(withEntities),
    properties: Array.isArray(rawChar.properties) ? rawChar.properties : [],
    vehicles: ensureVehicles(withEntities),
    personalNeeds: ensurePersonalNeeds(withEntities),
    dailyActivitiesDoneToday: Array.isArray(rawChar.dailyActivitiesDoneToday) ? rawChar.dailyActivitiesDoneToday : [],
    dailyWorkDoneToday: Boolean(rawChar.dailyWorkDoneToday),
    personalMessages: Array.isArray(rawChar.personalMessages) ? rawChar.personalMessages.slice(0, 25) : [],
    worldNews: Array.isArray(rawChar.worldNews) ? rawChar.worldNews.slice(0, 40) : [],
    monthToDateLivingPaidIdr: rawChar.monthToDateLivingPaidIdr ?? 0,
    lastLivingPaidMonthKey: rawChar.lastLivingPaidMonthKey,
    lifetimeInterestExpenseIdr: rawChar.lifetimeInterestExpenseIdr ?? 0,
  };

  const withInstitutions: CharacterState = {
    ...hydratedV35Base,
    institutions: ensureInstitutionsForWorld(hydratedV35Base),
  };

  return {
    ...withInstitutions,
    ambition: withInstitutions.ambition ?? evaluateAmbitionProgress(withInstitutions),
    analyticsHistory:
      Array.isArray(rawChar.analyticsHistory) && rawChar.analyticsHistory.length > 0
        ? rawChar.analyticsHistory.slice(-120)
        : [captureAnnualAnalyticsSnapshot(withInstitutions)],
  };
}

export const hydrateCharacterV35 = hydrateCharacterV34;
export const hydrateCharacterV33 = hydrateCharacterV34;

export function validateAndMigrateSave(
  rawInput: unknown,
  onBackupLegacyRaw?: (rawJson: string, incomingVersion?: number) => void
): MigrationResult {
  if (!rawInput || typeof rawInput !== 'object') {
    return {
      ok: false,
      migratedFromV32: false,
      error: 'Format data simpan tidak valid (bukan objek JSON).',
    };
  }

  const obj = rawInput as Record<string, unknown>;
  const rawChar = obj.character as Record<string, unknown> | undefined;
  if (
    !rawChar ||
    typeof rawChar !== 'object' ||
    typeof rawChar.firstName !== 'string' ||
    typeof rawChar.age !== 'number' ||
    !rawChar.stats ||
    typeof rawChar.stats !== 'object'
  ) {
    return {
      ok: false,
      migratedFromV32: false,
      error:
        'Struktur data karakter v32/v33/v34 tidak dikenali. Data asli dipertahankan tanpa penimpaan.',
    };
  }

  const incomingVersion =
    typeof obj.saveSchemaVersion === 'number'
      ? obj.saveSchemaVersion
      : typeof rawChar.saveSchemaVersion === 'number'
      ? rawChar.saveSchemaVersion
      : 32;

  const isLegacy = incomingVersion < PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION;
  if (isLegacy && onBackupLegacyRaw) {
    try {
      onBackupLegacyRaw(JSON.stringify(rawInput), incomingVersion);
    } catch {
      // ignore backup write errors if storage quota full
    }
  }

  const hydratedChar = hydrateCharacterV34(rawChar as unknown as CharacterState);
  const ancestors = Array.isArray(obj.ancestors) ? (obj.ancestors as AncestorRecord[]) : [];
  const savedAtMs = typeof obj.savedAtMs === 'number' ? obj.savedAtMs : Date.now();

  return {
    ok: true,
    migratedFromV32: isLegacy,
    incomingVersion,
    payload: {
      saveSchemaVersion: PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION,
      savedAtIso:
        typeof obj.savedAtIso === 'string' ? obj.savedAtIso : new Date(savedAtMs).toISOString(),
      savedAtMs,
      character: hydratedChar,
      ancestors,
    },
  };
}

export function serializeSaveEnvelope(
  character: CharacterState,
  ancestors: AncestorRecord[],
  nowMs: number = Date.now()
): SaveEnvelope {
  return {
    saveSchemaVersion: PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION,
    savedAtIso: new Date(nowMs).toISOString(),
    savedAtMs: nowMs,
    character: {
      ...character,
      saveSchemaVersion: PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION,
      lastSavedTimestamp: nowMs,
    },
    ancestors,
  };
}

export function loadPrimarySaveFromStorage(): MigrationResult {
  if (typeof window === 'undefined') {
    return { ok: false, migratedFromV32: false, error: 'Storage tidak tersedia.' };
  }
  const rawStr = window.localStorage.getItem(SAVE_STORAGE_KEY);
  if (!rawStr) {
    return { ok: false, migratedFromV32: false, error: 'Belum ada data tersimpan.' };
  }
  try {
    const parsed = JSON.parse(rawStr);
    const result = validateAndMigrateSave(parsed, (legacyJson, ver) => {
      const backupKey = (ver ?? 32) <= 32 ? SAVE_V32_BACKUP_KEY : SAVE_V33_BACKUP_KEY;
      window.localStorage.setItem(backupKey, legacyJson);
    });
    if (result.ok && result.migratedFromV32 && result.payload) {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(result.payload));
    }
    return result;
  } catch {
    return {
      ok: false,
      migratedFromV32: false,
      error: 'Berkas simpan korup dan tidak dapat diurai. Data asli dipertahankan.',
    };
  }
}

export function listSaveSlots(): (SaveSlotMetadata | null)[] {
  const empty = Array.from({ length: PROVISIONAL_SAVE_CONFIG.MAX_SLOTS }, () => null);
  if (typeof window === 'undefined') return empty;
  try {
    const raw = window.localStorage.getItem(SAVE_SLOTS_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Record<string, SaveEnvelope | null>;
    return [1, 2, 3].map((slotId) => {
      const env = parsed[String(slotId)];
      if (!env || !env.character) return null;
      return {
        slotId,
        label: `Slot ${slotId}`,
        fullName: getFullName(env.character),
        age: env.character.age,
        generation: env.character.generation,
        rankTitle: getRankDisplayName(env.character.rankOrder, env.character.matra),
        cashIdr: env.character.cashIdr,
        savedAtIso: env.savedAtIso,
        schemaVersion: env.saveSchemaVersion ?? PROVISIONAL_SAVE_CONFIG.SCHEMA_VERSION,
      };
    });
  } catch {
    return empty;
  }
}

export function saveToSlot(
  slotId: number,
  character: CharacterState,
  ancestors: AncestorRecord[]
): boolean {
  if (typeof window === 'undefined') return false;
  if (
    (character.ironmanLocked || normalizeDifficultyMode(character.difficulty) === 'IRONMAN') &&
    slotId !== 1
  ) {
    return false;
  }
  try {
    const raw = window.localStorage.getItem(SAVE_SLOTS_KEY);
    const map: Record<string, SaveEnvelope> = raw ? JSON.parse(raw) : {};
    map[String(slotId)] = serializeSaveEnvelope(character, ancestors);
    window.localStorage.setItem(SAVE_SLOTS_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function loadFromSlot(slotId: number): MigrationResult {
  if (typeof window === 'undefined') {
    return { ok: false, migratedFromV32: false, error: 'Storage tidak tersedia.' };
  }
  try {
    const raw = window.localStorage.getItem(SAVE_SLOTS_KEY);
    if (!raw) return { ok: false, migratedFromV32: false, error: 'Slot kosong.' };
    const map = JSON.parse(raw) as Record<string, unknown>;
    const slotData = map[String(slotId)];
    if (!slotData) return { ok: false, migratedFromV32: false, error: 'Slot kosong.' };
    return validateAndMigrateSave(slotData);
  } catch {
    return { ok: false, migratedFromV32: false, error: 'Gagal memuat slot simpan.' };
  }
}

export function exportSaveAsJson(
  character: CharacterState,
  ancestors: AncestorRecord[]
): string {
  return JSON.stringify(serializeSaveEnvelope(character, ancestors), null, 2);
}

export function importSaveFromJson(jsonText: string): MigrationResult {
  try {
    const parsed = JSON.parse(jsonText);
    return validateAndMigrateSave(parsed);
  } catch {
    return {
      ok: false,
      migratedFromV32: false,
      error: 'File JSON tidak valid atau rusak.',
    };
  }
}

/**
 * Simulates up to 30 game days of offline progression based on elapsed real-world time.
 * Immediately halts on critical/fatal events (death, pendingEvent Telegram, Trial).
 */
export function computeOfflineSitrep(
  character: CharacterState,
  nowMs: number = Date.now(),
  rng: () => number = Math.random
): { state: CharacterState; sitrep: OfflineSitrepSummary | null } {
  const prevSaved = character.lastSavedTimestamp;
  if (!prevSaved || !character.alive || character.pendingEvent || character.pendingTrial) {
    return { state: character, sitrep: null };
  }

  const elapsedMs = Math.max(0, nowMs - prevSaved);
  if (elapsedMs < PROVISIONAL_SAVE_CONFIG.MIN_OFFLINE_THRESHOLD_MS) {
    return { state: character, sitrep: null };
  }

  const rawDays = Math.floor(elapsedMs / PROVISIONAL_SAVE_CONFIG.OFFLINE_MS_PER_GAME_DAY);
  const daysToSim = Math.min(PROVISIONAL_SAVE_CONFIG.MAX_OFFLINE_DAYS, Math.max(1, rawDays));

  const startCash = character.cashIdr;
  const startFatigue = Math.round(character.fatigue ?? 0);
  let cur = character;
  let simulatedDays = 0;
  let pausedByCriticalEvent = false;
  let criticalReason: string | undefined;
  const highlights: string[] = [];

  for (let d = 0; d < daysToSim; d++) {
    const step = advanceSimulationClock(cur, null, 24 * 60, rng);
    cur = step.state;
    simulatedDays += 1;
    for (const note of step.notifications) {
      if (highlights.length < 5 && !highlights.includes(note)) {
        highlights.push(note);
      }
    }

    if (!cur.alive) {
      pausedByCriticalEvent = true;
      criticalReason = cur.causeOfDeath ?? 'Peristiwa fatal terjadi selama offline.';
      break;
    }
    if (cur.pendingEvent) {
      pausedByCriticalEvent = true;
      criticalReason = `Telegram Dinas menunggu keputusan: ${cur.pendingEvent.title}`;
      break;
    }
    if (cur.pendingTrial) {
      pausedByCriticalEvent = true;
      criticalReason = `Panggilan sidang hukum: ${cur.pendingTrial.chargeTitle}`;
      break;
    }
  }

  return {
    state: {
      ...cur,
      lastSavedTimestamp: nowMs,
    },
    sitrep: {
      daysSimulated: simulatedDays,
      cashDeltaIdr: cur.cashIdr - startCash,
      fatigueDelta: Math.round(cur.fatigue ?? 0) - startFatigue,
      highlights,
      pausedByCriticalEvent,
      criticalReason,
    },
  };
}
