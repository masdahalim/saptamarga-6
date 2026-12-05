import { updateSubAttributesFromCoreDelta } from './attributes';
import {
  DOMICILE_REGIONS,
  getDifficultyProfile,
  MACRO_CYCLE_SPECS,
  PROVISIONAL_SAVE_CONFIG,
  STANDARD_OF_LIVING_SPECS,
} from './balancing';
import { processMonthlyCivilianCareerTick } from './careers';
import {
  advanceMacroQuarter,
  computeMonthlyHouseholdBreakdown,
  computeSimulationTax,
  createDefaultHouseholdFinance,
  createInitialMacroEconomy,
  recordCashLedgerTransaction,
} from './economy';
import { advanceYear, applyEventChoice, clampStat, formatIdr } from './engine';
import { computeMonthlyBillAmount } from './finance';
import {
  advanceInstitutionsMonthly,
  advanceNpcRegionalMobility,
  generatePersonalMessages,
} from './institutions';
import {
  advanceDailyNeedsAndHealth,
  advancePropertyMonthly,
  processMonthlyInsurancePremiums,
} from './lifeExpansion';
import {
  advanceTendersAndContractsMonthly,
  simulateCompetitiveMarketMonthly,
} from './market';
import { advanceRegionsMonthly } from './nation';
import { advanceNpcsOverTime, ensureNpcsForCharacter } from './npcs';
import { getRankDef } from './ranks';
import { ALTERNATIVE_CAREER_CATALOG } from './selection';
import {
  advanceSocietyMonthly,
  applyWeeklySocialDecay,
  evaluateAmbitionProgress,
  processDueConsequences,
} from './society';
import type {
  CharacterState,
  DomicileRegionId,
  SimClockState,
  SimWeather,
  SituationDispatch,
  WeeklyRoutineConfig,
} from './types';

export const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const WEATHER_POOL_DRY: SimWeather[] = ['Cerah', 'Cerah', 'Berawan', 'Kabut Pagi'];
const WEATHER_POOL_WET: SimWeather[] = [
  'Berawan',
  'Hujan Lebat',
  'Hujan Lebat',
  'Cerah',
  'Badai',
];

export const DEFAULT_WEEKLY_ROUTINE: WeeklyRoutineConfig = {
  physicalPct: 25,
  studyStaffPct: 20,
  businessPct: 15,
  familyPct: 15,
  restPct: 25,
};

export const WEEKLY_ROUTINE_PRESETS: {
  id: string;
  label: string;
  routine: WeeklyRoutineConfig;
}[] = [
  {
    id: 'seimbang',
    label: 'Seimbang',
    routine: { physicalPct: 25, studyStaffPct: 20, businessPct: 15, familyPct: 15, restPct: 25 },
  },
  {
    id: 'tempur',
    label: 'Fokus Tempur',
    routine: { physicalPct: 45, studyStaffPct: 20, businessPct: 5, familyPct: 10, restPct: 20 },
  },
  {
    id: 'staf',
    label: 'Staf & Akademik',
    routine: { physicalPct: 20, studyStaffPct: 40, businessPct: 10, familyPct: 10, restPct: 20 },
  },
  {
    id: 'pemulihan',
    label: 'Keluarga & Istirahat',
    routine: { physicalPct: 10, studyStaffPct: 10, businessPct: 10, familyPct: 25, restPct: 45 },
  },
];

const ROUTINE_KEYS: (keyof WeeklyRoutineConfig)[] = [
  'physicalPct',
  'studyStaffPct',
  'businessPct',
  'familyPct',
  'restPct',
];

export function normalizeWeeklyRoutine(
  raw?: Partial<WeeklyRoutineConfig> & { familyRestPct?: number }
): WeeklyRoutineConfig {
  if (!raw) return { ...DEFAULT_WEEKLY_ROUTINE };
  if (
    typeof raw.physicalPct === 'number' &&
    typeof raw.studyStaffPct === 'number' &&
    typeof raw.businessPct === 'number' &&
    typeof raw.familyPct === 'number' &&
    typeof raw.restPct === 'number'
  ) {
    const sum =
      raw.physicalPct + raw.studyStaffPct + raw.businessPct + raw.familyPct + raw.restPct;
    if (sum === 100) {
      return {
        physicalPct: raw.physicalPct,
        studyStaffPct: raw.studyStaffPct,
        businessPct: raw.businessPct,
        familyPct: raw.familyPct,
        restPct: raw.restPct,
      };
    }
  }

  // Migrate legacy 4-key save (`familyRestPct` -> split into `familyPct` + `restPct`)
  if (typeof raw.familyRestPct === 'number') {
    const familyPct = Math.round(raw.familyRestPct * 0.4);
    const restPct = Math.max(0, raw.familyRestPct - familyPct);
    const physicalPct = raw.physicalPct ?? 25;
    const studyStaffPct = raw.studyStaffPct ?? 20;
    const businessPct = Math.max(0, 100 - physicalPct - studyStaffPct - familyPct - restPct);
    return { physicalPct, studyStaffPct, businessPct, familyPct, restPct };
  }

  return { ...DEFAULT_WEEKLY_ROUTINE };
}

export function createInitialClock(birthYear: number, age: number): SimClockState {
  return {
    year: birthYear + age,
    month: 1,
    day: 1,
    hour: 8,
    minute: 0,
    weather: 'Cerah',
    dayOfYear: 1,
    totalDaysElapsed: 0,
  };
}

export function formatIndonesianClock(clock: SimClockState): string {
  const mLabel = MONTH_SHORT_ID[Math.max(0, Math.min(11, clock.month - 1))] ?? 'Jan';
  const hh = String(clock.hour).padStart(2, '0');
  const mm = String(clock.minute).padStart(2, '0');
  return `${clock.day} ${mLabel} ${clock.year} • ${hh}:${mm}`;
}

export function pickWeatherForMonth(
  month: number,
  rng: () => number,
  domicile?: DomicileRegionId
): SimWeather {
  const isWet = month >= 11 || month <= 4;
  const bias = domicile ? DOMICILE_REGIONS[domicile]?.climateBias : undefined;
  if (bias === 'HIGHLAND' && rng() < 0.25) return 'Kabut Pagi';
  if (bias === 'TROPICAL_RAIN' && rng() < 0.35) return 'Hujan Lebat';
  const pool = isWet ? WEATHER_POOL_WET : WEATHER_POOL_DRY;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

/**
 * Rebalances weekly routine percentages cleanly so the 5 pillars always sum to 100%.
 */
export function updateWeeklyRoutineAllocation(
  current: WeeklyRoutineConfig,
  key: keyof WeeklyRoutineConfig,
  nextValue: number
): WeeklyRoutineConfig {
  const clamped = Math.max(0, Math.min(100, Math.round(nextValue / 5) * 5));
  const otherKeys = ROUTINE_KEYS.filter((k) => k !== key);

  const remaining = 100 - clamped;
  const currentOtherSum = otherKeys.reduce((acc, k) => acc + current[k], 0);

  const updated: WeeklyRoutineConfig = { ...current, [key]: clamped };

  if (currentOtherSum <= 0) {
    const each = Math.floor(remaining / otherKeys.length);
    let leftover = remaining - each * otherKeys.length;
    for (const k of otherKeys) {
      updated[k] = each + (leftover > 0 ? 1 : 0);
      if (leftover > 0) leftover--;
    }
    return updated;
  }

  let assigned = 0;
  otherKeys.forEach((k, idx) => {
    if (idx === otherKeys.length - 1) {
      updated[k] = Math.max(0, remaining - assigned);
    } else {
      const share = Math.round((current[k] / currentOtherSum) * remaining);
      updated[k] = Math.max(0, share);
      assigned += updated[k];
    }
  });

  return updated;
}

export interface ContinuousStepResult {
  state: CharacterState;
  activeDispatch: SituationDispatch | null;
  shouldAutoPause: boolean;
  notifications: string[];
  agedUp: boolean;
  monthlyPayrollTriggered: boolean;
  weeklyRoutineApplied: boolean;
}

function advanceCalendarClockOneDay(
  clock: SimClockState,
  rng: () => number,
  domicile?: DomicileRegionId
): { nextClock: SimClockState; newMonth: boolean; newBirthdayYear: boolean } {
  let { year, month, day, dayOfYear, totalDaysElapsed } = clock;
  const maxDays = DAYS_IN_MONTH[(month - 1) % 12] ?? 30;
  day += 1;
  dayOfYear += 1;
  totalDaysElapsed += 1;
  let newMonth = false;
  let newBirthdayYear = false;

  if (day > maxDays) {
    day = 1;
    month += 1;
    newMonth = true;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  if (dayOfYear > 365) {
    dayOfYear = 1;
    newBirthdayYear = true;
  }

  const weather =
    totalDaysElapsed % 2 === 0 || rng() < 0.35
      ? pickWeatherForMonth(month, rng, domicile)
      : clock.weather;

  return {
    nextClock: {
      year,
      month,
      day,
      hour: clock.hour,
      minute: clock.minute,
      weather,
      dayOfYear,
      totalDaysElapsed,
    },
    newMonth,
    newBirthdayYear,
  };
}

function applyWeeklyRoutineTick(
  state: CharacterState,
  clock: SimClockState,
  rng: () => number
): { state: CharacterState; note: string | null } {
  const routine = normalizeWeeklyRoutine(state.weeklyRoutine);
  const fatigue = state.fatigue ?? 10;
  const isBalita = state.age <= 5;
  const isTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const year = clock.year;

  // Weekly fatigue balance across the 5 allocations
  const exertion =
    (routine.physicalPct * 0.25 + routine.studyStaffPct * 0.16 + routine.businessPct * 0.1) -
    (routine.restPct * 0.42 + routine.familyPct * 0.14);
  const nextFatigue = clampStat(fatigue + Math.round(exertion), 0, 100);

  let fitnessDelta = 0;
  let disciplineDelta = 0;
  let intellectDelta = 0;
  let mentalDelta = 0;
  let healthDelta = 0;
  let samaptaDelta = 0;
  let meritDelta = 0;
  let gradeDelta = 0;
  let cashDelta = 0;

  if (!isBalita && !state.prisonState) {
    if (routine.physicalPct >= 15 && fatigue < 90) {
      fitnessDelta += routine.physicalPct >= 35 ? 2 : 1;
      if (routine.physicalPct >= 30) {
        disciplineDelta += 1;
      }
      if (state.age >= 15) {
        samaptaDelta += routine.physicalPct >= 40 ? 1 : 0;
      }
      if (isTni) {
        meritDelta += routine.physicalPct >= 35 ? 2 : 1;
      }
    }
    if (routine.studyStaffPct >= 15 && fatigue < 90) {
      intellectDelta += routine.studyStaffPct >= 35 ? 2 : 1;
      disciplineDelta += routine.studyStaffPct >= 25 ? 1 : 0;
      if (state.age >= 6 && state.age <= 18 && state.track === 'SIPIL') {
        gradeDelta += routine.studyStaffPct >= 30 ? 1 : 0;
      }
    }
    if (routine.businessPct >= 10 && state.age >= 16) {
      const ownedBusinessCount = (state.assets ?? []).filter((a) => a.category === 'usaha').length;
      if (ownedBusinessCount > 0 || state.track === 'SIPIL') {
        const demandMod = state.macroEconomy?.consumerDemandIdx ?? 1.0;
        cashDelta += Math.round((routine.businessPct / 100) * (380_000 + ownedBusinessCount * 450_000) * demandMod);
      }
    }
  }

  if (routine.familyPct >= 15) {
    mentalDelta += routine.familyPct >= 30 ? 2 : 1;
  }

  if (routine.restPct >= 25) {
    healthDelta += routine.restPct >= 40 || nextFatigue <= 30 ? 1 : 0;
    mentalDelta += routine.restPct >= 35 ? 1 : 0;
  } else if (nextFatigue >= 85) {
    healthDelta -= 2;
    mentalDelta -= 2;
  }

  const familyUpdated =
    routine.familyPct >= 15
      ? state.family.map((m) =>
          m.alive
            ? { ...m, closeness: clampStat(m.closeness + (routine.familyPct >= 30 ? 2 : 1), 0, 100) }
            : m
        )
      : state.family;

  // Spawn 1 desk document per week for active soldiers or students/adults
  const spawnPaperwork =
    isTni || state.age >= 15
      ? Math.min(8, (state.pendingPaperwork ?? 0) + (rng() < 0.75 ? 1 : 0))
      : state.pendingPaperwork ?? 0;

  let nextLogs = state.logs;
  if (nextFatigue >= 88 && fatigue < 88) {
    nextLogs = [
      {
        id: `log_fatigue_${year}_${clock.totalDaysElapsed}`,
        age: state.age,
        year,
        category: 'kehidupan',
        text: 'Kelelahan menumpuk akibat rutinitas padat. Naikkan porsi Istirahat di tab Aksi!',
        deltaSummary: 'Kelelahan Kritis',
        priority: 'P1',
      },
      ...nextLogs,
    ];
  }

  const macro = state.macroEconomy ?? createInitialMacroEconomy();
  const macroSpec = MACRO_CYCLE_SPECS[macro.phase] ?? MACRO_CYCLE_SPECS.EXPANSION;
  const nextStockIdx = Number(
    Math.max(
      0.72,
      Math.min(1.45, (state.stockMarketIndex ?? 1.0) + macroSpec.stockDriftMonthly / 4 + (rng() - 0.49) * 0.05)
    ).toFixed(2)
  );
  const nextCryptoIdx = Number(
    Math.max(
      0.6,
      Math.min(1.75, (state.cryptoMarketIndex ?? 1.0) + macroSpec.cryptoDriftMonthly / 4 + (rng() - 0.5) * 0.12)
    ).toFixed(2)
  );

  const nextStats = {
    health: clampStat(state.stats.health + healthDelta),
    fitness: clampStat(state.stats.fitness + fitnessDelta),
    discipline: clampStat(state.stats.discipline + disciplineDelta),
    intellect: clampStat(state.stats.intellect + intellectDelta),
    mental: clampStat(state.stats.mental + mentalDelta),
  };

  let nextState: CharacterState = {
    ...state,
    fatigue: nextFatigue,
    pendingPaperwork: spawnPaperwork,
    stockMarketIndex: nextStockIdx,
    cryptoMarketIndex: nextCryptoIdx,
    schoolGradeAvg: clampStat(state.schoolGradeAvg + gradeDelta, 20, 100),
    samaptaScore: clampStat(
      state.samaptaScore + samaptaDelta,
      0,
      state.age < 17 ? 55 : 100
    ),
    meritPoints: state.meritPoints + meritDelta,
    family: familyUpdated,
    logs: nextLogs,
    stats: nextStats,
    subAttributes: updateSubAttributesFromCoreDelta(
      state.subAttributes,
      nextStats,
      state.age,
      { health: healthDelta, fitness: fitnessDelta, discipline: disciplineDelta, intellect: intellectDelta, mental: mentalDelta },
      nextFatigue
    ),
  };

  if (cashDelta > 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'BUSINESS',
      fromAccount: 'Rutinitas Bisnis Mingguan',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: cashDelta,
      note: `Pendapatan rutinitas bisnis mingguan (${MONTH_SHORT_ID[clock.month - 1]} ${year})`,
    });
  }

  nextState = {
    ...nextState,
    ambition: evaluateAmbitionProgress(nextState),
  };

  return {
    state: nextState,
    note: cashDelta > 0 ? `Evaluasi Mingguan: Bisnis +${formatIdr(cashDelta)}` : null,
  };
}

function applyMonthlyPayrollTick(
  state: CharacterState,
  clock: SimClockState
): { state: CharacterState; note: string | null } {
  const monthKey = `${clock.year}-${clock.month}`;
  if (state.lastPayrollMonthKey === monthKey) {
    return { state, note: null };
  }

  const rankDef = getRankDef(state.rankOrder);
  const diff = getDifficultyProfile(state.difficulty);
  const macro = state.macroEconomy ?? createInitialMacroEconomy();
  const macroSpec = MACRO_CYCLE_SPECS[macro.phase] ?? MACRO_CYCLE_SPECS.EXPANSION;

  const isTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const isRetired = state.track === 'PENSIUN';
  const isIncarcerated = Boolean(state.prisonState);

  let grossSalaryIdr = 0;
  let incomeLabel = `Pendapatan Bulanan (${MONTH_SHORT_ID[clock.month - 1]})`;

  if (!isIncarcerated) {
    if (isTni) {
      grossSalaryIdr = Math.round(
        (rankDef.monthlySalaryIdr + rankDef.benefit.positionAllowanceIdr) *
          diff.salaryMult *
          macroSpec.salaryGrowthMod
      );
      incomeLabel = `Gaji & Tunjangan ${MONTH_SHORT_ID[clock.month - 1]}`;
    } else if (isRetired) {
      const pensionMonthly = Math.round(rankDef.monthlySalaryIdr * 0.68);
      const secondCareer = state.civilianCareer?.roleId ? state.civilianCareer.monthlySalaryIdr : 0;
      grossSalaryIdr = pensionMonthly + secondCareer;
      incomeLabel = secondCareer > 0
        ? `Pensiun + Karier Kedua (${MONTH_SHORT_ID[clock.month - 1]})`
        : `Pensiun Bulanan (${MONTH_SHORT_ID[clock.month - 1]})`;
    } else if (state.age >= 18) {
      if (state.civilianCareer?.roleId) {
        grossSalaryIdr = state.civilianCareer.monthlySalaryIdr;
        incomeLabel = `Gaji ${state.civilianCareer.roleTitle} (${MONTH_SHORT_ID[clock.month - 1]})`;
      } else if (state.alternativeCareer) {
        const altSpec = ALTERNATIVE_CAREER_CATALOG.find((a) => a.id === state.alternativeCareer);
        grossSalaryIdr = altSpec ? Math.round(altSpec.annualIncomeIdr / 12) : 0;
        incomeLabel = `Honor ${altSpec?.roleLabel ?? 'Sipil'} (${MONTH_SHORT_ID[clock.month - 1]})`;
      } else if (state.isJuntaLeader) {
        grossSalaryIdr = 15_000_000;
        incomeLabel = `Tunjangan Pimpinan (${MONTH_SHORT_ID[clock.month - 1]})`;
      }
    }
  }

  const { taxIdr, insuranceIdr, netMonthlyIdr } = computeSimulationTax(grossSalaryIdr);

  // Non-business asset cashflow (property rentals, etc.; business assets operate via BusinessEntityState)
  const monthlyNonBizAssetNet = Math.round(
    (state.assets ?? [])
      .filter((a) => a.category !== 'usaha')
      .reduce((acc, a) => acc + (a.annualIncomeIdr - a.annualCostIdr), 0) / 12
  );

  // Household Standard-of-Living breakdown
  const hh = state.householdFinance ?? createDefaultHouseholdFinance(state);
  const { totalMonthlyExpenseIdr, breakdown } = computeMonthlyHouseholdBreakdown(state);

  let workingState: CharacterState = {
    ...state,
    lastPayrollMonthKey: monthKey,
    householdFinance: {
      ...hh,
      monthlyBreakdown: breakdown,
    },
  };

  if (netMonthlyIdr > 0) {
    workingState = recordCashLedgerTransaction(workingState, {
      category: 'SALARY',
      fromAccount: isTni ? 'Kas Negara / Kemenhan' : isRetired ? 'Asabri / Pemberi Kerja' : 'Pemberi Kerja',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: netMonthlyIdr,
      note: `${incomeLabel} (Bruto ${formatIdr(grossSalaryIdr)} - Pajak/Iuran ${formatIdr(taxIdr + insuranceIdr)})`,
    });
  }

  if (monthlyNonBizAssetNet !== 0) {
    workingState = recordCashLedgerTransaction(workingState, {
      category: 'ASSET',
      fromAccount: monthlyNonBizAssetNet > 0 ? 'Imbal Hasil Properti/Aset' : 'Kas Pribadi',
      toAccount: monthlyNonBizAssetNet > 0 ? 'Kas Pribadi' : 'Perawatan Aset',
      deltaCashIdr: monthlyNonBizAssetNet,
      note: `Arus kas aset non-bisnis (${MONTH_SHORT_ID[clock.month - 1]})`,
    });
  }

  // Deduct monthly household living costs (drawing from emergency fund if personal cash runs short)
  const effectiveLivingCost = isIncarcerated ? Math.round(totalMonthlyExpenseIdr * 0.25) : totalMonthlyExpenseIdr;
  let actualLivingPaid = 0;
  if (effectiveLivingCost > 0) {
    const availCash = workingState.cashIdr;
    const cashPay = Math.min(availCash, effectiveLivingCost);
    const deficit = effectiveLivingCost - cashPay;
    const curHh = workingState.householdFinance ?? hh;
    const drawEmergency = Math.min(curHh.emergencyFundIdr, deficit);
    actualLivingPaid = cashPay + drawEmergency;

    if (drawEmergency > 0) {
      workingState = {
        ...workingState,
        householdFinance: {
          ...curHh,
          emergencyFundIdr: curHh.emergencyFundIdr - drawEmergency,
        },
      };
    }

    if (cashPay > 0) {
      workingState = recordCashLedgerTransaction(workingState, {
        category: 'LIVING',
        fromAccount: 'Kas Pribadi',
        toAccount: 'Biaya Hidup Rumah Tangga',
        deltaCashIdr: -cashPay,
        note: `Biaya hidup ${STANDARD_OF_LIVING_SPECS[curHh.standardOfLiving]?.label ?? 'Modest'} (${MONTH_SHORT_ID[clock.month - 1]})`,
      });
    }
  }
  workingState = {
    ...workingState,
    monthToDateLivingPaidIdr: actualLivingPaid,
    lastLivingPaidMonthKey: monthKey,
  };

  // Apply gentle SOL mood & health modifier for adults
  if (workingState.age >= 18) {
    const solSpec = STANDARD_OF_LIVING_SPECS[hh.standardOfLiving] ?? STANDARD_OF_LIVING_SPECS.MODEST;
    if (solSpec.mentalBonusMonthly !== 0 || solSpec.healthBonusMonthly !== 0) {
      workingState = {
        ...workingState,
        stats: {
          ...workingState.stats,
          mental: clampStat(workingState.stats.mental + solSpec.mentalBonusMonthly),
          health: clampStat(workingState.stats.health + solSpec.healthBonusMonthly),
        },
      };
    }
  }

  const netChange = workingState.cashIdr - state.cashIdr;
  if (netChange === 0 && grossSalaryIdr === 0 && monthlyNonBizAssetNet === 0) {
    return { state: workingState, note: null };
  }

  const msg = `${incomeLabel}: Net Kas ${netChange >= 0 ? '+' : ''}${formatIdr(netChange)} (Biaya Hidup ${formatIdr(effectiveLivingCost)}).`;

  return {
    state: {
      ...workingState,
      logs: [
        {
          id: `log_pay_${clock.year}_${clock.month}_${clock.day}`,
          age: workingState.age,
          year: clock.year,
          category: isTni || isRetired ? 'karier' : 'aset',
          text: msg,
          deltaSummary: `${netChange >= 0 ? '+' : ''}${formatIdr(netChange)}`,
          priority: 'P2',
        },
        ...workingState.logs,
      ],
    },
    note: msg,
  };
}

/**
 * Advances simulation time continuously by `minutesToAdd`.
 * Handles day rollovers, Telegram Dinas deadline countdowns, delayed consequences,
 * 5-pillar weekly routines, monthly payroll + business cycle + civilian careers + society,
 * quarterly macroeconomic shifts, and annual age milestones.
 */
export function advanceSimulationClock(
  state: CharacterState,
  activeDispatch: SituationDispatch | null,
  minutesToAdd: number,
  rng: () => number = Math.random
): ContinuousStepResult {
  if (!state.alive || state.pendingTrial) {
    return {
      state,
      activeDispatch,
      shouldAutoPause: true,
      notifications: [],
      agedUp: false,
      monthlyPayrollTriggered: false,
      weeklyRoutineApplied: false,
    };
  }

  let curState = state;
  let curDispatch = activeDispatch;
  let clock: SimClockState = curState.simClock ?? createInitialClock(curState.birthYear, curState.age);
  const notifications: string[] = [];
  let shouldAutoPause = false;
  let agedUp = false;
  let monthlyPayrollTriggered = false;
  let weeklyRoutineApplied = false;

  let totalMinutes = clock.hour * 60 + clock.minute + Math.max(0, Math.round(minutesToAdd));
  const daysToAdvance = Math.floor(totalMinutes / (24 * 60));
  totalMinutes = totalMinutes % (24 * 60);

  clock = {
    ...clock,
    hour: Math.floor(totalMinutes / 60),
    minute: totalMinutes % 60,
  };

  for (let d = 0; d < daysToAdvance; d++) {
    const stepped = advanceCalendarClockOneDay(clock, rng, curState.domicile);
    clock = stepped.nextClock;

    // 1. Countdown active Telegram Dinas deadlines (-1 Hari)
    if (curState.pendingEvent) {
      const rem = (curState.pendingEvent.deadlineDaysRemaining ?? 7) - 1;
      if (rem <= 0) {
        const fallback =
          curState.pendingEvent.choices[curState.pendingEvent.choices.length - 1] ??
          curState.pendingEvent.choices[0];
        if (fallback) {
          curState = applyEventChoice(curState, fallback.id, rng);
          notifications.push('Tenggat Telegram habis: keputusan default diambil otomatis.');
        }
      } else {
        curState = {
          ...curState,
          pendingEvent: {
            ...curState.pendingEvent,
            deadlineDaysRemaining: rem,
          },
        };
      }
    }

    if (curDispatch) {
      const rem = (curDispatch.deadlineDaysRemaining ?? 7) - 1;
      if (rem <= 0) {
        curDispatch = null;
        curState = {
          ...curState,
          reputation: clampStat(curState.reputation - 1),
        };
        notifications.push('Telegram satuan melewati tenggat respon dan diarsipkan (-1 Reputasi).');
      } else {
        curDispatch = {
          ...curDispatch,
          deadlineDaysRemaining: rem,
        };
      }
    }

    // 1b. Process delayed consequences scheduled for this day
    const cqRes = processDueConsequences({ ...curState, simClock: clock }, clock.totalDaysElapsed, rng);
    if (cqRes.firedNotes.length > 0) {
      curState = cqRes.state;
      notifications.push(cqRes.firedNotes[0]!);
    }

    // Daily light fatigue easing during off-hours when restPct is sufficient
    const normRoutine = normalizeWeeklyRoutine(curState.weeklyRoutine);
    if ((curState.fatigue ?? 0) > 0 && normRoutine.restPct >= 20) {
      curState = {
        ...curState,
        fatigue: Math.max(0, (curState.fatigue ?? 0) - 1),
      };
    }

    // Daily personal needs update & daily activity/work cooldown reset
    curState = advanceDailyNeedsAndHealth(curState);

    // 2. Weekly Routine Tick & Social Memory Decay every 7 elapsed days
    if (clock.totalDaysElapsed > 0 && clock.totalDaysElapsed % 7 === 0) {
      const wk = applyWeeklyRoutineTick(curState, clock, rng);
      const ensuredNpcs = applyWeeklySocialDecay(
        ensureNpcsForCharacter(wk.state, rng),
        clock.totalDaysElapsed
      );
      const npcWeekly = advanceNpcsOverTime(
        ensuredNpcs,
        clock.year,
        { isNewYear: false, isWeeklyTick: true },
        rng
      );
      curState = generatePersonalMessages({ ...wk.state, npcs: npcWeekly.npcs }, rng);
      weeklyRoutineApplied = true;
      if (wk.note) notifications.push(wk.note);
    }

    // 3. Monthly Payroll, Competitive Market, Tenders, Insurance, Property, Institutions, Regions & Society on Tanggal 1
    const monthKey = `${clock.year}-${clock.month}`;
    if (clock.day === 1 && curState.lastPayrollMonthKey !== monthKey) {
      const pay = applyMonthlyPayrollTick(curState, clock);
      curState = pay.state;
      monthlyPayrollTriggered = true;
      if (pay.note) notifications.push(pay.note);

      const mkt = simulateCompetitiveMarketMonthly(curState, rng);
      curState = mkt.state;
      if (mkt.notes.length > 0) notifications.push(mkt.notes[0]!);

      const tnd = advanceTendersAndContractsMonthly(curState, rng);
      curState = tnd.state;
      if (tnd.notes.length > 0) notifications.push(tnd.notes[0]!);

      const ins = processMonthlyInsurancePremiums(curState);
      curState = ins.state;
      if (ins.notes.length > 0) notifications.push(ins.notes[0]!);

      const prop = advancePropertyMonthly(curState, rng);
      curState = prop.state;
      if (prop.notes.length > 0) notifications.push(prop.notes[0]!);

      const civ = processMonthlyCivilianCareerTick({ ...curState, simClock: clock }, rng);
      curState = civ.state;
      if (civ.note) {
        notifications.push(civ.note);
      }

      const instRes = advanceInstitutionsMonthly(curState, rng);
      curState = instRes.state;

      const regRes = advanceRegionsMonthly(curState, rng);
      curState = regRes.state;
      if (regRes.notes.length > 0) notifications.push(regRes.notes[0]!);

      const mobRes = advanceNpcRegionalMobility(curState, rng);
      curState = mobRes.state;

      const soc = advanceSocietyMonthly(ensureNpcsForCharacter(curState, rng), clock.year, clock.month, rng);
      curState = {
        ...curState,
        npcs: soc.npcs,
        ambition: evaluateAmbitionProgress(curState),
      };
      if (soc.highlights.length > 0) {
        notifications.push(soc.highlights[0]!);
      }
    }

    // 3a. Quarterly Macroeconomic Cycle update (Jan, Apr, Jul, Okt)
    const quarterNum = Math.floor((clock.month - 1) / 3) + 1;
    const quarterKey = `${clock.year}-Q${quarterNum}`;
    if (clock.day === 1 && curState.lastQuarterKey !== quarterKey) {
      const mac = advanceMacroQuarter(curState.macroEconomy, rng);
      curState = {
        ...curState,
        macroEconomy: mac.macro,
        lastQuarterKey: quarterKey,
        logs: mac.note
          ? [
              {
                id: `log_macro_${quarterKey}`,
                age: curState.age,
                year: clock.year,
                category: 'aset',
                text: mac.note,
                deltaSummary: mac.macro.phase,
                priority: 'P2',
              },
              ...curState.logs,
            ]
          : curState.logs,
      };
      if (mac.note) notifications.push(mac.note);
    }

    // 3b. Tanggal 15 Monthly Household / KPR / Maintenance Bill due at Bank Nusantara
    if (clock.day === 15 && curState.lastBillMonthKey !== monthKey) {
      const dueAmt = computeMonthlyBillAmount(curState);
      if (dueAmt > 0) {
        const prevPending = curState.pendingBillIdr ?? 0;
        const nextBill = prevPending + dueAmt;
        const penaltyMental = prevPending > 0 ? 3 : 0;
        curState = {
          ...curState,
          pendingBillIdr: nextBill,
          lastBillMonthKey: monthKey,
          stats: penaltyMental > 0
            ? { ...curState.stats, mental: clampStat(curState.stats.mental - penaltyMental) }
            : curState.stats,
          logs: [
            {
              id: `log_bill_${clock.year}_${clock.month}_${clock.day}`,
              age: curState.age,
              year: clock.year,
              category: 'aset',
              text:
                prevPending > 0
                  ? `Tunggakan tagihan menumpuk di Bank Nusantara (${formatIdr(nextBill)}). Segera lunasi!`
                  : `Tagihan bulanan tanggal 15 jatuh tempo (${formatIdr(dueAmt)}). Bayar di Bank Nusantara.`,
              deltaSummary: `Tagihan ${formatIdr(nextBill)}`,
              priority: 'P1',
            },
            ...curState.logs,
          ],
        };
        notifications.push(`Tagihan tgl 15 jatuh tempo (${formatIdr(nextBill)}) — Klik Bank Nusantara!`);
      } else {
        curState = { ...curState, lastBillMonthKey: monthKey };
      }
    }

    // 4. Annual Birthday / Service Year Rollover (with skipMonthlyPayrollCash: true to prevent double-payroll!)
    if (stepped.newBirthdayYear) {
      const prevPending = curState.pendingEvent;
      curState = advanceYear(
        {
          ...curState,
          simClock: clock,
        },
        rng,
        { alwaysTriggerEvent: false, skipMonthlyPayrollCash: true }
      );
      agedUp = true;
      const npcAnnual = advanceNpcsOverTime(
        ensureNpcsForCharacter(curState, rng),
        clock.year,
        { isNewYear: true },
        rng
      );
      curState = { ...curState, npcs: npcAnnual.npcs };
      if (npcAnnual.notes.length > 0) {
        notifications.push(npcAnnual.notes[0]!);
      }
      if (curState.pendingEvent && !prevPending) {
        curState = {
          ...curState,
          pendingEvent: {
            ...curState.pendingEvent,
            deadlineDaysRemaining: curState.pendingEvent.deadlineDaysRemaining ?? 7,
          },
        };
        if (curState.notificationPrefs?.autoPauseOnP0 !== false) {
          shouldAutoPause = true;
        }
        notifications.push(`Telegram Dinas baru masuk pada usia ${curState.age} tahun!`);
      }
      if (!curState.alive) {
        shouldAutoPause = true;
        break;
      }
    }
  }

  if (curState.pendingEvent && typeof curState.pendingEvent.deadlineDaysRemaining !== 'number') {
    curState = {
      ...curState,
      pendingEvent: {
        ...curState.pendingEvent,
        deadlineDaysRemaining: 7,
      },
    };
  }

  const maxLogs = PROVISIONAL_SAVE_CONFIG.MAX_LOG_ENTRIES;
  const overflowLogs = Math.max(0, curState.logs.length - maxLogs);
  const boundedLogs = overflowLogs > 0 ? curState.logs.slice(0, maxLogs) : curState.logs;
  const safeCash = Number.isFinite(curState.cashIdr) ? Math.max(0, Math.round(curState.cashIdr)) : 0;

  return {
    state: {
      ...curState,
      cashIdr: safeCash,
      logs: boundedLogs,
      archivedLogCount: (curState.archivedLogCount ?? 0) + overflowLogs,
      simClock: clock,
    },
    activeDispatch: curDispatch,
    shouldAutoPause:
      shouldAutoPause ||
      (Boolean(curState.pendingEvent) && curState.notificationPrefs?.autoPauseOnP0 !== false) ||
      Boolean(curState.pendingTrial) ||
      !curState.alive,
    notifications,
    agedUp,
    monthlyPayrollTriggered,
    weeklyRoutineApplied,
  };
}

/**
 * Fast-forwards day by day until the next key agenda occurs:
 * - A new Telegram Dinas arrives (auto-pauses!)
 * - Monthly salary on Tanggal 1
 * - Birthday / Age milestone
 */
export function fastForwardToNextAgenda(
  state: CharacterState,
  activeDispatch: SituationDispatch | null,
  rng: () => number = Math.random
): ContinuousStepResult & { daysSkipped: number; agendaSummary: string } {
  if (!state.alive || state.pendingEvent || state.pendingTrial || activeDispatch) {
    return {
      state,
      activeDispatch,
      shouldAutoPause: true,
      notifications: [],
      agedUp: false,
      monthlyPayrollTriggered: false,
      weeklyRoutineApplied: false,
      daysSkipped: 0,
      agendaSummary: state.pendingEvent
        ? 'Selesaikan Telegram Dinas aktif terlebih dahulu.'
        : activeDispatch
        ? 'Respon Telegram Satuan terlebih dahulu.'
        : 'Simulasi tertahan.',
    };
  }

  let curState = state;
  let curDispatch: SituationDispatch | null = activeDispatch;
  let daysSkipped = 0;
  let agendaSummary = 'Melanjutkan agenda rutin.';
  let agedUp = false;
  let monthlyPayrollTriggered = false;
  let weeklyRoutineApplied = false;
  const allNotes: string[] = [];

  for (let i = 0; i < 120; i++) {
    const step = advanceSimulationClock(curState, curDispatch, 24 * 60, rng);
    curState = step.state;
    curDispatch = step.activeDispatch;
    daysSkipped += 1;
    if (step.agedUp) agedUp = true;
    if (step.monthlyPayrollTriggered) monthlyPayrollTriggered = true;
    if (step.weeklyRoutineApplied) weeklyRoutineApplied = true;
    allNotes.push(...step.notifications);

    if (!curState.alive) {
      agendaSummary = 'Peristiwa kritis terjadi.';
      break;
    }
    if (curState.pendingEvent || step.shouldAutoPause) {
      agendaSummary = `Telegram Dinas diterima (+${daysSkipped} hari · Auto-Pause).`;
      break;
    }
    if (step.agedUp) {
      agendaSummary = `Memasuki Usia ${curState.age} Tahun (+${daysSkipped} hari).`;
      break;
    }
    if (step.monthlyPayrollTriggered && curState.track !== 'SIPIL') {
      agendaSummary = `Gajian & Evaluasi Bulanan Tanggal 1 (+${daysSkipped} hari).`;
      break;
    }
    if (i >= 13 && step.weeklyRoutineApplied) {
      agendaSummary = `Evaluasi Rutinitas 2 Minggu (+${daysSkipped} hari).`;
      break;
    }
  }

  return {
    state: curState,
    activeDispatch: curDispatch,
    shouldAutoPause: Boolean(
      curState.pendingEvent || curDispatch || curState.pendingTrial || !curState.alive
    ),
    notifications: allNotes,
    agedUp,
    monthlyPayrollTriggered,
    weeklyRoutineApplied,
    daysSkipped,
    agendaSummary,
  };
}

/**
 * Signs 1 pending paperwork document at the Tactical Desk (Meja Kerja Taktis).
 */
export function signDeskPaperwork(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) return { state, ok: false, message: 'Karakter sudah wafat.' };
  const pending = state.pendingPaperwork ?? 0;
  if (pending <= 0) {
    return {
      state,
      ok: false,
      message: 'Meja kerja bersih. Tidak ada berkas yang menunggu tanda tangan.',
    };
  }
  const fatigue = state.fatigue ?? 0;
  if (fatigue >= 95) {
    return {
      state,
      ok: false,
      message: 'Kelelahan terlalu tinggi (95+). Naikkan alokasi Istirahat dahulu.',
    };
  }

  const isTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const meritGain = isTni ? 2 : 0;
  const gradeGain = !isTni && state.age <= 18 ? 1 : 0;
  const clock = state.simClock ?? createInitialClock(state.birthYear, state.age);

  const msg = isTni
    ? `Menandatangani berkas administrasi satuan (Disiplin +1, Poin Jasa +${meritGain}).`
    : `Menuntaskan berkas tugas belajar/administrasi sipil (Disiplin +1${gradeGain > 0 ? `, Rapor +${gradeGain}` : ''}).`;

  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      pendingPaperwork: pending - 1,
      fatigue: clampStat(fatigue + 4, 0, 100),
      meritPoints: state.meritPoints + meritGain,
      schoolGradeAvg: clampStat(state.schoolGradeAvg + gradeGain, 20, 100),
      stats: {
        ...state.stats,
        discipline: clampStat(state.stats.discipline + 1),
      },
      logs: [
        {
          id: `log_paper_${clock.year}_${clock.totalDaysElapsed}_${Math.floor(rng() * 9999)}`,
          age: state.age,
          year: clock.year,
          category: isTni ? 'karier' : 'pendidikan',
          text: msg,
          deltaSummary: isTni ? 'Disiplin +1 · Jasa +2' : 'Disiplin +1',
        },
        ...state.logs,
      ],
    },
  };
}
