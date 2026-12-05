import { applyForCivilianJob } from './careers';
import { computeNetWorth, computeWealthReconciliation, type WealthReconciliationReport } from './economy';
import {
  applyEventChoice,
  buyAsset,
  createCharacterFromPreset,
  enlistTni,
  promoteRank,
} from './engine';
import { performDailyActivity, runCareerDailyWork } from './lifeExpansion';
import { orderSupplierInventory, submitTenderBid } from './market';
import { generateRegionalJobOffers } from './nation';
import { advanceSimulationClock } from './realtime';
import type { CharacterState, DifficultyMode, DomicileRegionId, SituationDispatch } from './types';

export type BenchmarkScenarioId =
  | 'TNI_AD'
  | 'TNI_AL'
  | 'TNI_AU'
  | 'KORPORAT'
  | 'PELAYANAN_PUBLIK'
  | 'PENGUSAHA_MANUFAKTUR'
  | 'PENGUSAHA_RETAIL'
  | 'KESEHATAN_PENDIDIKAN'
  | 'PRASEJAHTERA'
  | 'PURNAWIRAWAN_KARIER2';

export interface DevScenarioResult {
  id: BenchmarkScenarioId;
  label: string;
  difficulty: DifficultyMode;
  yearsSimulated: number;
  finalAge: number;
  alive: boolean;
  careerLabel: string;
  careerSatisfaction: number;
  finalRegion: DomicileRegionId;
  finalCashIdr: number;
  finalNetWorthIdr: number;
  lifetimeIncomeIdr: number;
  lifetimeLivingExpenseIdr: number;
  lifetimeTaxIdr: number;
  lifetimeInterestExpenseIdr: number;
  lifetimeBusinessProfitIdr: number;
  lifetimeInvestmentReturnIdr: number;
  totalDebtIdr: number;
  unemploymentMonths: number;
  promotionOrLevelCount: number;
  bankruptcies: number;
  relocations: number;
  finalHealth: number;
  wealthReconciliation: WealthReconciliationReport;
  durationMs: number;
}

export interface MonteCarloSummaryRow {
  id: BenchmarkScenarioId;
  label: string;
  runs: number;
  years: number;
  netWorthMinIdr: number;
  netWorthMaxIdr: number;
  netWorthMedianIdr: number;
  netWorthMeanIdr: number;
  netWorthP10Idr: number;
  netWorthP90Idr: number;
  bankruptcyRatePct: number;
  avgUnemploymentMonths: number;
  survivalRatePct: number;
}

const SCENARIO_SPECS: { id: BenchmarkScenarioId; label: string }[] = [
  { id: 'TNI_AD', label: 'Perwira TNI AD (Magelang)' },
  { id: 'TNI_AL', label: 'Perwira TNI AL (Surabaya)' },
  { id: 'TNI_AU', label: 'Perwira TNI AU (Yogyakarta)' },
  { id: 'KORPORAT', label: 'Sarjana Korporat (Jakarta)' },
  { id: 'PELAYANAN_PUBLIK', label: 'Pelayanan Publik & ASN (Semarang)' },
  { id: 'PENGUSAHA_MANUFAKTUR', label: 'Pengusaha Manufaktur & Tender' },
  { id: 'PENGUSAHA_RETAIL', label: 'Pengusaha Retail & Niaga' },
  { id: 'KESEHATAN_PENDIDIKAN', label: 'Profesional Kesehatan / Pendidikan' },
  { id: 'PRASEJAHTERA', label: 'Perjuangan Dari Nol (Hardcore)' },
  { id: 'PURNAWIRAWAN_KARIER2', label: 'Purnawirawan Karier Kedua' },
];

function makeBenchmarkRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function chooseSafePolicyEventChoice(cur: CharacterState, scenarioId: BenchmarkScenarioId) {
  const ev = cur.pendingEvent;
  if (!ev) return null;
  // Never take ev_jalan_pengabdian_lain alternative career overwrite unless PRASEJAHTERA without job
  if (ev.id === 'ev_jalan_pengabdian_lain' && scenarioId !== 'PRASEJAHTERA') {
    return ev.choices[ev.choices.length - 1] ?? ev.choices[0];
  }
  return ev.choices[0];
}

export function runSingleBenchmarkScenario(
  id: BenchmarkScenarioId,
  label: string,
  years: number,
  seed: number,
  difficulty: DifficultyMode = 'REALISTIC'
): DevScenarioResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const rng = makeBenchmarkRng(seed);

  let cur: CharacterState;
  if (id === 'TNI_AD' || id === 'TNI_AL' || id === 'TNI_AU') {
    const matra = id === 'TNI_AD' ? 'AD' : id === 'TNI_AL' ? 'AL' : 'AU';
    const dom: DomicileRegionId = id === 'TNI_AD' ? 'Magelang' : id === 'TNI_AL' ? 'Surabaya' : 'Yogyakarta';
    cur = createCharacterFromPreset('LULUSAN_TERBAIK', { difficulty, domicile: dom, rng });
    cur = {
      ...cur,
      stats: { ...cur.stats, fitness: 85, discipline: 86, intellect: 84, mental: 82, health: 88 },
      samaptaScore: 84,
      weeklyRoutine: { physicalPct: 40, studyStaffPct: 25, businessPct: 5, familyPct: 10, restPct: 20 },
    };
    cur = enlistTni(cur, matra, 'PERWIRA', rng, matra === 'AD' ? 'INF' : undefined).state;
  } else if (id === 'KORPORAT' || id === 'PELAYANAN_PUBLIK' || id === 'KESEHATAN_PENDIDIKAN') {
    const dom: DomicileRegionId = id === 'KORPORAT' ? 'Jakarta' : id === 'PELAYANAN_PUBLIK' ? 'Semarang' : 'Yogyakarta';
    cur = createCharacterFromPreset('SARJANA_PENCARI_KERJA', { difficulty, domicile: dom, rng });
    cur = {
      ...cur,
      stats: { ...cur.stats, intellect: 86, discipline: 84, mental: 78 },
      reputation: 74,
      weeklyRoutine: { physicalPct: 15, studyStaffPct: 40, businessPct: 10, familyPct: 15, restPct: 20 },
    };
    const regionalOffers = generateRegionalJobOffers(cur, dom, rng);
    const targetSector =
      id === 'KORPORAT'
        ? 'KEUANGAN'
        : id === 'PELAYANAN_PUBLIK'
        ? 'PEMERINTAHAN'
        : 'KESEHATAN';
    const picked =
      regionalOffers.find((o) => o.industry === targetSector) ?? regionalOffers[0];
    if (picked) {
      cur = {
        ...cur,
        civilianCareer: cur.civilianCareer
          ? { ...cur.civilianCareer, jobOffers: regionalOffers }
          : undefined,
      };
      cur = applyForCivilianJob(cur, picked.id, 38, rng).state;
    }
  } else if (id === 'PENGUSAHA_MANUFAKTUR' || id === 'PENGUSAHA_RETAIL') {
    const startCapital = id === 'PENGUSAHA_MANUFAKTUR' ? 120_000_000 : 60_000_000;
    cur = createCharacterFromPreset('PEWARIS_BISNIS', {
      difficulty,
      domicile: id === 'PENGUSAHA_MANUFAKTUR' ? 'Surabaya' : 'Bandung',
      startingCashOverrideIdr: startCapital,
      rng,
    });
    cur = {
      ...cur,
      weeklyRoutine: { physicalPct: 10, studyStaffPct: 15, businessPct: 45, familyPct: 10, restPct: 20 },
    };
    const catId = id === 'PENGUSAHA_MANUFAKTUR' ? 'kontraktor_pertahanan' : 'kios_mikro';
    cur = buyAsset(cur, catId, rng).state;
  } else if (id === 'PRASEJAHTERA') {
    const prasejahteraDiff: DifficultyMode = difficulty === 'STORY' ? 'STORY' : 'HARDCORE';
    cur = createCharacterFromPreset('PRASEJAHTERA', {
      difficulty: prasejahteraDiff,
      startMode: 'FAST_TRACK_18',
      domicile: 'Medan',
      rng,
    });
    const offers = generateRegionalJobOffers(cur, 'Medan', rng);
    const entry = offers.find((o) => !o.requiresS1) ?? offers[0];
    if (entry) {
      cur = {
        ...cur,
        civilianCareer: cur.civilianCareer ? { ...cur.civilianCareer, jobOffers: offers } : undefined,
      };
      cur = applyForCivilianJob(cur, entry.id, 32, rng).state;
    }
  } else {
    // PURNAWIRAWAN_KARIER2
    cur = createCharacterFromPreset('PRAJURIT', {
      difficulty,
      startMode: 'FAST_TRACK_18',
      domicile: 'Jakarta',
      startingCashOverrideIdr: 185_000_000,
      rng,
    });
    cur = {
      ...cur,
      age: 48,
      track: 'PENSIUN',
      rankOrder: 14,
      peakRankOrder: 14,
      matra: 'AD',
      appointment: 'Purnawirawan Letkol',
      hasS1Degree: true,
      reputation: 78,
      stats: { health: 80, fitness: 74, discipline: 85, intellect: 80, mental: 82 },
    };
    const offers = generateRegionalJobOffers(cur, 'Jakarta', rng);
    const exec = offers.find((o) => o.industry === 'KEUANGAN' || o.industry === 'LOGISTIK') ?? offers[0];
    if (exec) {
      cur = {
        ...cur,
        civilianCareer: {
          category: 'CORPORATE',
          roleId: '',
          roleTitle: 'Purnawirawan',
          companyName: '',
          level: 0,
          maxLevel: 5,
          monthlySalaryIdr: 0,
          performanceScore: 76,
          monthsInRole: 0,
          probationMonthsLeft: 0,
          unemployedMonths: 0,
          severanceReceivedIdr: 0,
          layoffCount: 0,
          employerSatisfaction: 76,
          jobOffers: offers,
          careerHistory: [],
        },
      };
      cur = applyForCivilianJob(cur, exec.id, 35, rng).state;
    }
  }

  let dispatch: SituationDispatch | null = null;
  let promotions = 0;
  let unemploymentMonths = 0;
  let totalIncome = 0;
  let totalLiving = 0;
  let totalTax = 0;
  let totalBizProfit = 0;
  const startInv = cur.investmentsIdr;
  const totalDays = years * 365;

  for (let d = 0; d < totalDays; d++) {
    if (!cur.alive) break;
    if (cur.pendingEvent) {
      const choice = chooseSafePolicyEventChoice(cur, id);
      if (choice) cur = applyEventChoice(cur, choice.id, rng);
    }

    // Active career maintenance & work
    if (d % 14 === 0) {
      if ((cur.fatigue ?? 0) > 65) {
        cur = performDailyActivity(cur, 'act_tidur_berkualitas').state;
      } else {
        cur = runCareerDailyWork(cur, 'STRATEGIS', rng).state;
      }
    }

    // Re-apply if laid off in civilian scenarios
    if (d % 30 === 5 && (cur.track === 'SIPIL' || cur.track === 'PENSIUN') && !cur.civilianCareer?.roleId && id !== 'PENGUSAHA_MANUFAKTUR' && id !== 'PENGUSAHA_RETAIL') {
      unemploymentMonths += 1;
      const offers = cur.civilianCareer?.jobOffers ?? [];
      const fallback = offers.find((o) => !o.requiresS1 || cur.hasS1Degree);
      if (fallback) cur = applyForCivilianJob(cur, fallback.id, 30, rng).state;
    }

    // Entrepreneurs restock and bid on tenders quarterly
    if ((id === 'PENGUSAHA_MANUFAKTUR' || id === 'PENGUSAHA_RETAIL') && d % 45 === 10) {
      const prod = (cur.productCatalog ?? [])[0];
      if (prod && prod.stockUnits < 30 && cur.cashIdr > 3_000_000) {
        cur = orderSupplierInventory(cur, prod.id, 25, 'sup_nusantara', rng).state;
      }
      const openTender = (cur.tenders ?? []).find((t) => t.status === 'OPEN' && cur.reputation >= t.minReputation);
      if (openTender) {
        cur = submitTenderBid(cur, openTender.id, Math.round(openTender.contractValueIdr * 0.96), rng).state;
      }
    }

    if (d % 90 === 0 && cur.track !== 'SIPIL' && cur.track !== 'PENSIUN') {
      const prom = promoteRank(cur, rng);
      if (prom.promoted) {
        promotions += 1;
        cur = prom.state;
      }
    }

    const prevMonth = cur.simClock?.month ?? 1;
    const step = advanceSimulationClock(cur, dispatch, 24 * 60, rng);
    cur = step.state;
    dispatch = step.activeDispatch;
    if ((cur.simClock?.month ?? 1) !== prevMonth) {
      // approximate monthly biz profit accumulation
      totalBizProfit += Object.values(cur.businessEntities ?? {}).reduce(
        (s, b) => s + (b.profitLastMonthIdr ?? 0),
        0
      );
    }
  }

  const wealthReconciliation = computeWealthReconciliation(cur);
  totalIncome =
    wealthReconciliation.salaryInflowIdr +
    Math.max(0, wealthReconciliation.eventAndCareerInflowIdr);
  totalLiving = wealthReconciliation.livingAndTaxOutflowIdr;
  totalTax = Math.round(wealthReconciliation.livingAndTaxOutflowIdr * 0.12);

  const nw = computeNetWorth(cur);
  const bankruptcies = Object.values(cur.businessEntities ?? {}).filter((b) => b.bankrupt).length;
  const careerLabel =
    cur.civilianCareer?.roleId && (cur.track === 'SIPIL' || cur.track === 'PENSIUN')
      ? `${cur.civilianCareer.roleTitle} (Lv.${cur.civilianCareer.level})`
      : `${cur.appointment} (${cur.track})`;
  const careerSatisfaction =
    cur.civilianCareer?.roleId && (cur.track === 'SIPIL' || cur.track === 'PENSIUN')
      ? cur.civilianCareer.employerSatisfaction
      : cur.personalNeeds?.purpose ?? cur.stats.mental;
  const promotionOrLevelCount =
    cur.track === 'SIPIL' ? cur.civilianCareer?.level ?? 0 : promotions;

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    id,
    label,
    difficulty: cur.difficulty ?? difficulty,
    yearsSimulated: years,
    finalAge: cur.age,
    alive: cur.alive,
    careerLabel,
    careerSatisfaction,
    finalRegion: cur.domicile ?? 'Magelang',
    finalCashIdr: Math.round(cur.cashIdr),
    finalNetWorthIdr: Math.round(nw.netWorthIdr),
    lifetimeIncomeIdr: totalIncome,
    lifetimeLivingExpenseIdr: totalLiving,
    lifetimeTaxIdr: totalTax,
    lifetimeInterestExpenseIdr: wealthReconciliation.lifetimeInterestExpenseIdr,
    lifetimeBusinessProfitIdr: totalBizProfit,
    lifetimeInvestmentReturnIdr: Math.round(cur.investmentsIdr - startInv),
    totalDebtIdr: nw.debtIdr,
    unemploymentMonths,
    promotionOrLevelCount,
    bankruptcies,
    relocations: (cur.travelHistory ?? []).length,
    finalHealth: cur.stats.health,
    wealthReconciliation,
    durationMs: Number((t1 - t0).toFixed(1)),
  };
}

export function runDevBalancingScenarios(
  years = 10,
  difficulty: DifficultyMode = 'REALISTIC'
): DevScenarioResult[] {
  return SCENARIO_SPECS.map((spec, idx) =>
    runSingleBenchmarkScenario(spec.id, spec.label, years, 3500 + idx * 17, difficulty)
  );
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * (sorted.length - 1))));
  return sorted[idx]!;
}

export function runMonteCarloSimulation(
  seedsPerScenario = 10,
  years = 10,
  difficulty: DifficultyMode = 'REALISTIC'
): MonteCarloSummaryRow[] {
  return SCENARIO_SPECS.map((spec, sIdx) => {
    const results: DevScenarioResult[] = [];
    for (let k = 0; k < seedsPerScenario; k++) {
      results.push(
        runSingleBenchmarkScenario(spec.id, spec.label, years, 7000 + sIdx * 500 + k * 13, difficulty)
      );
    }
    const nws = results.map((r) => r.finalNetWorthIdr).sort((a, b) => a - b);
    const mean = Math.round(nws.reduce((a, b) => a + b, 0) / Math.max(1, nws.length));
    const bankruptRuns = results.filter((r) => r.bankruptcies > 0).length;
    const aliveRuns = results.filter((r) => r.alive).length;
    const avgUnemp = Number(
      (results.reduce((a, r) => a + r.unemploymentMonths, 0) / Math.max(1, results.length)).toFixed(2)
    );

    return {
      id: spec.id,
      label: spec.label,
      runs: seedsPerScenario,
      years,
      netWorthMinIdr: nws[0] ?? 0,
      netWorthMaxIdr: nws[nws.length - 1] ?? 0,
      netWorthMedianIdr: percentile(nws, 50),
      netWorthMeanIdr: mean,
      netWorthP10Idr: percentile(nws, 10),
      netWorthP90Idr: percentile(nws, 90),
      bankruptcyRatePct: Number(((bankruptRuns / Math.max(1, results.length)) * 100).toFixed(1)),
      avgUnemploymentMonths: avgUnemp,
      survivalRatePct: Number(((aliveRuns / Math.max(1, results.length)) * 100).toFixed(1)),
    };
  });
}

export function exportBenchmarkCsv(rows: DevScenarioResult[]): string {
  const headers = [
    'id',
    'label',
    'difficulty',
    'yearsSimulated',
    'finalAge',
    'alive',
    'careerLabel',
    'careerSatisfaction',
    'finalRegion',
    'finalCashIdr',
    'finalNetWorthIdr',
    'lifetimeIncomeIdr',
    'lifetimeLivingExpenseIdr',
    'lifetimeTaxIdr',
    'lifetimeInterestExpenseIdr',
    'lifetimeBusinessProfitIdr',
    'totalDebtIdr',
    'unemploymentMonths',
    'promotionOrLevelCount',
    'bankruptcies',
    'finalHealth',
    'durationMs',
  ];
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.join(',')];
  for (const r of rows) {
    lines.push(headers.map((h) => escape((r as unknown as Record<string, unknown>)[h])).join(','));
  }
  return lines.join('\n');
}
