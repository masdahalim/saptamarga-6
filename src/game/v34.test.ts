import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyInactivityAndAgeDecay,
  computeEffectiveStatGain,
  createDefaultPersonalValues,
  createDefaultSubAttributes,
  getLifeStageId,
} from './attributes';
import {
  DIFFICULTY_PROFILES,
  LIFE_STAGE_SPECS,
  STARTER_PRESETS_V34,
} from './balancing';
import {
  applyForCivilianJob,
  changeDomicileRegion,
  CIVILIAN_CAREER_CATALOG,
  evaluateCompetitivePromotionBoard,
  generateCivilianJobOffers,
  processMonthlyCivilianCareerTick,
  resignCivilianJob,
} from './careers';
import {
  advanceMacroQuarter,
  computeMonthlyHouseholdBreakdown,
  computeSimulationTax,
  injectBusinessCapital,
  recordCashLedgerTransaction,
  setHouseholdStandardOfLiving,
  simulateMonthlyBusinessCycle,
  toggleBusinessManager,
  transferToSavingsOrEmergency,
  withdrawBusinessDividend,
} from './economy';
import { runDevBalancingScenarios } from './devBenchmark';
import {
  applyTrainingResult,
  buyAsset,
  computeAutoResolveSamaptaResult,
  createCharacterFromPreset,
  createInitialCharacter,
} from './engine';
import {
  getInvestmentHoldings,
  INVESTMENT_CATALOG,
  investInInstrument,
  processAnnualFinance,
  withdrawInvestment,
} from './finance';
import { interactWithNpc } from './npcs';
import { advanceSimulationClock } from './realtime';
import { hydrateCharacterV34, validateAndMigrateSave } from './saveManager';
import {
  advanceSocietyMonthly,
  applyWeeklySocialDecay,
  captureAnnualAnalyticsSnapshot,
  divorceSpouse,
  enqueueDelayedConsequence,
  ensureRelationDimensions,
  evaluateAmbitionProgress,
  processDueConsequences,
  selectAmbition,
  setParentingStyle,
} from './society';

function makeSeededRng(seed = 19450817): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('v34 attributes: 29 sub-attributes, 5 personal values, 9 life stages, and diminishing returns', () => {
  assert.equal(LIFE_STAGE_SPECS.length, 9);
  assert.equal(getLifeStageId(2), 'INFANT_0_5');
  assert.equal(getLifeStageId(10), 'CHILD_6_12');
  assert.equal(getLifeStageId(16), 'TEEN_13_17');
  assert.equal(getLifeStageId(22), 'YOUNG_ADULT_18_25');
  assert.equal(getLifeStageId(32), 'EARLY_CAREER_26_35');
  assert.equal(getLifeStageId(42), 'MID_CAREER_36_45');
  assert.equal(getLifeStageId(50), 'SENIOR_46_55');
  assert.equal(getLifeStageId(60), 'PRE_RETIRE_56_65');
  assert.equal(getLifeStageId(72), 'ELDER_66_PLUS');

  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const sub = createDefaultSubAttributes(base.stats, 20, 12);
  assert.equal(Object.keys(sub).length, 29);

  const values = createDefaultPersonalValues('PRAJURIT', 'DISIPLIN_BESI');
  assert.equal(Object.keys(values).length, 5);
  assert.ok(values.tradition > 70 && values.integrity > 70);

  const lowGain = computeEffectiveStatGain(25, 10, {
    age: 20,
    domain: 'physical',
    difficulty: 'REALISTIC',
  });
  const highGain = computeEffectiveStatGain(92, 10, {
    age: 20,
    domain: 'physical',
    difficulty: 'REALISTIC',
  });
  assert.ok(lowGain > highGain, `Expected diminishing return: low=${lowGain} > high=${highGain}`);

  const burnedOut = {
    ...base,
    age: 58,
    weeklyRoutine: { ...base.weeklyRoutine!, physicalPct: 0, restPct: 10 },
    subAttributes: { ...sub, burnout: 88 },
  };
  const decayed = applyInactivityAndAgeDecay(burnedOut);
  assert.equal(decayed.burnoutAlert, true);
  assert.ok(decayed.stats.health < base.stats.health);
  assert.ok(decayed.stats.fitness < base.stats.fitness);
});

test('v34 economy: macro cycle progression, progressive tax, household SOL, savings & double-entry ledger invariants', () => {
  const rng = makeSeededRng(101);
  const startMacro = {
    phase: 'EXPANSION' as const,
    phaseQuartersElapsed: 8,
    inflationPct: 3.4,
    gdpGrowthPct: 5.2,
    unemploymentPct: 4.8,
    interestRatePct: 5.5,
    consumerDemandIdx: 1.08,
    propertyPriceIdx: 1.0,
    marketSentiment: 0.25,
    govBudgetIdx: 1.02,
  };
  const q1 = advanceMacroQuarter(startMacro, rng);
  assert.equal(q1.phaseChanged, true);
  assert.equal(q1.macro.phase, 'PROSPERITY');

  const lowTax = computeSimulationTax(4_000_000);
  const midTax = computeSimulationTax(14_000_000);
  const highTax = computeSimulationTax(40_000_000);
  assert.equal(lowTax.taxIdr, 0);
  assert.ok(midTax.taxIdr > 0);
  assert.ok(highTax.taxIdr > midTax.taxIdr * 2);

  let char = createInitialCharacter({ startMode: 'FAST_TRACK_18', startingCashOverrideIdr: 25_000_000 });
  const solRes = setHouseholdStandardOfLiving(char, 'COMFORTABLE');
  assert.equal(solRes.ok, true);
  char = solRes.state;
  assert.equal(char.householdFinance?.standardOfLiving, 'COMFORTABLE');

  const beforeCash = char.cashIdr;
  const dep = transferToSavingsOrEmergency(char, 'emergency', 5_000_000, 'deposit');
  assert.equal(dep.ok, true);
  assert.equal(dep.state.cashIdr, beforeCash - 5_000_000);
  assert.equal(dep.state.householdFinance?.emergencyFundIdr, 5_000_000);

  const wdr = transferToSavingsOrEmergency(dep.state, 'emergency', 2_000_000, 'withdraw');
  assert.equal(wdr.ok, true);
  assert.equal(wdr.state.cashIdr, beforeCash - 3_000_000);
  assert.equal(wdr.state.householdFinance?.emergencyFundIdr, 3_000_000);

  // Ledger invariant check
  for (const tx of wdr.state.financialLedger ?? []) {
    const sign = tx.afterCashIdr >= tx.beforeCashIdr ? 1 : -1;
    assert.equal(tx.beforeCashIdr + sign * tx.amountIdr, tx.afterCashIdr);
  }

  const mut = recordCashLedgerTransaction(wdr.state, {
    category: 'LIVING',
    fromAccount: 'Kas Pribadi',
    toAccount: 'Uji Audit',
    deltaCashIdr: -500_000,
    note: 'Audit ledger test',
  });
  assert.equal(mut.cashIdr, wdr.state.cashIdr - 500_000);
  assert.equal(mut.financialLedger![0]!.beforeCashIdr - 500_000, mut.financialLedger![0]!.afterCashIdr);
});

test('v34 business 2.0: entity separation, monthly P&L, dividend withdrawal, bankruptcy & capital rescue', () => {
  const rng = makeSeededRng(202);
  let char = createInitialCharacter({
    startMode: 'FAST_TRACK_18',
    startingCashOverrideIdr: 120_000_000,
  });

  const buy = buyAsset(char, 'kios_mikro', rng);
  assert.equal(buy.ok, true);
  char = buy.state;
  const bizAsset = char.assets.find((a) => a.catalogId === 'kios_mikro')!;
  assert.ok(bizAsset);
  assert.ok(char.businessEntities?.[bizAsset.id]);

  const mgr = toggleBusinessManager(char, bizAsset.id);
  assert.equal(mgr.ok, true);
  char = mgr.state;
  assert.equal(char.businessEntities![bizAsset.id]!.managerHired, true);

  const cycle = simulateMonthlyBusinessCycle(char, rng);
  char = cycle.state;
  const entAfterCycle = char.businessEntities![bizAsset.id]!;
  assert.ok(entAfterCycle.revenueLastMonthIdr > 0);

  // Ensure sufficient company cash for dividend test
  char = {
    ...char,
    businessEntities: {
      ...char.businessEntities!,
      [bizAsset.id]: { ...entAfterCycle, companyCashIdr: 10_000_000 },
    },
  };
  const preCash = char.cashIdr;
  const div = withdrawBusinessDividend(char, bizAsset.id, 3_000_000);
  assert.equal(div.ok, true);
  assert.equal(div.state.cashIdr, preCash + 3_000_000);
  assert.equal(div.state.businessEntities![bizAsset.id]!.companyCashIdr, 7_000_000);

  // Trigger bankruptcy from severe cash deficit, then rescue via capital injection
  let distressed = {
    ...div.state,
    businessEntities: {
      ...div.state.businessEntities!,
      [bizAsset.id]: {
        ...div.state.businessEntities![bizAsset.id]!,
        companyCashIdr: -Math.round(bizAsset.valueIdr * 0.6),
      },
    },
  };
  const cycleFail = simulateMonthlyBusinessCycle(distressed, rng);
  assert.equal(cycleFail.state.businessEntities![bizAsset.id]!.bankrupt, true);

  const curCash = cycleFail.state.businessEntities![bizAsset.id]!.companyCashIdr;
  const injectAmt = Math.max(1_000_000, Math.abs(curCash) + 2_000_000);
  const rescue = injectBusinessCapital(
    { ...cycleFail.state, cashIdr: injectAmt + 5_000_000 },
    bizAsset.id,
    injectAmt
  );
  assert.equal(rescue.ok, true);
  assert.equal(rescue.state.businessEntities![bizAsset.id]!.bankrupt, false);
});

test('v34 careers & domicile: 6 civilian tracks, job application, promotion, PHK, second career & relocation', () => {
  const rng = makeSeededRng(303);
  assert.equal(CIVILIAN_CAREER_CATALOG.length, 6);

  let sarjana = createCharacterFromPreset('SARJANA_PENCARI_KERJA');
  sarjana = {
    ...sarjana,
    stats: { ...sarjana.stats, intellect: 84, discipline: 82 },
    reputation: 78,
  };
  const offers = sarjana.civilianCareer?.jobOffers?.length
    ? sarjana.civilianCareer.jobOffers
    : generateCivilianJobOffers(sarjana, rng);
  assert.equal(offers.length, 6);
  const corpOffer = offers.find((o) => o.category === 'CORPORATE')!;

  const applied = applyForCivilianJob(sarjana, corpOffer.id, 40, rng);
  assert.equal(applied.ok, true);
  assert.equal(applied.accepted, true);
  let worker = applied.state;
  assert.equal(worker.civilianCareer?.roleId, corpOffer.roleId);
  const initialLevel = worker.civilianCareer!.level;

  // Simulate 12 monthly ticks with high intellect/discipline under EXPANSION so probation ends and promotion hits
  for (let m = 0; m < 12; m++) {
    worker = {
      ...worker,
      civilianCareer: {
        ...worker.civilianCareer!,
        performanceScore: 88,
      },
    };
    const tick = processMonthlyCivilianCareerTick(worker, () => 0.99);
    worker = tick.state;
  }
  assert.equal(worker.civilianCareer!.probationMonthsLeft, 0);
  assert.ok(worker.civilianCareer!.level >= initialLevel + 1, 'Expected civilian promotion after 12 months high performance');

  // Resign
  const resigned = resignCivilianJob(worker);
  assert.equal(resigned.ok, true);
  assert.equal(resigned.state.civilianCareer?.roleId, '');

  // Retired veteran second career (PENSIUN)
  const veteran = {
    ...createInitialCharacter({ startMode: 'FAST_TRACK_18' }),
    age: 59,
    track: 'PENSIUN' as const,
    rankOrder: 16,
    matra: 'AD' as const,
    hasS1Degree: false,
  };
  const vetOffers = generateCivilianJobOffers(veteran, rng);
  assert.ok(vetOffers.some((o) => o.level >= 3 && !o.requiresS1));

  // Relocation cost & military transfer record
  const activeSoldier = {
    ...createInitialCharacter({ startMode: 'FAST_TRACK_18' }),
    track: 'PERWIRA' as const,
    matra: 'AD' as const,
    rankOrder: 8,
    cashIdr: 20_000_000,
    domicile: 'Magelang' as const,
  };
  const reloc = changeDomicileRegion(activeSoldier, 'Jakarta', rng);
  assert.equal(reloc.ok, true);
  assert.equal(reloc.state.domicile, 'Jakarta');
  assert.equal(reloc.state.cashIdr, 17_500_000);
  assert.ok((reloc.state.militaryRecord?.transferHistory.length ?? 0) >= 1);

  const board = evaluateCompetitivePromotionBoard(reloc.state, rng);
  assert.ok(board.updatedRecord.lastBoardQuotaRank >= 1);
  assert.ok(board.updatedRecord.lastBoardTotalCandidates >= 10);
});

test('v34 society, NPC 2.0, family 2.0, delayed consequences & ambition dossier', () => {
  const rng = makeSeededRng(404);
  let char = createInitialCharacter({ startMode: 'FAST_TRACK_18', startingCashOverrideIdr: 40_000_000 });
  char = hydrateCharacterV34(char);

  // NPC 2.0 interaction & autonomous monthly progression
  const npc = char.npcs![0]!;
  const dims = ensureRelationDimensions(npc);
  assert.ok(dims.trust >= 0 && dims.rivalry >= 0);

  const inter = interactWithNpc(char, npc.id, 'kolaborasi', rng);
  assert.equal(inter.ok, true);
  const updatedNpc = inter.state.npcs!.find((n) => n.id === npc.id)!;
  assert.ok((updatedNpc.memoryTags?.length ?? 0) >= 1);

  const decayedNpcs = applyWeeklySocialDecay(inter.state.npcs!, 200);
  assert.ok(decayedNpcs[0]!.relationDimensions!.familiarity <= dims.familiarity + 20);

  const monthlySoc = advanceSocietyMonthly(
    decayedNpcs.map((n) => ({ ...n, age: 59, retired: false })),
    2030,
    1,
    rng
  );
  assert.ok(monthlySoc.npcs.some((n) => n.retired === true));

  // Family 2.0: parenting style & divorce settlement
  const pRes = setParentingStyle(inter.state, 'OTORITER');
  assert.equal(pRes.ok, true);
  assert.equal(pRes.state.parentingStyle, 'OTORITER');

  const marriedChar = {
    ...pRes.state,
    cashIdr: 20_000_000,
    family: [
      ...pRes.state.family,
      {
        id: 'sp_1',
        name: 'Sari Dewi',
        relation: 'Pasangan' as const,
        age: 24,
        gender: 'P' as const,
        occupation: 'Guru',
        alive: true,
        trait: 'Menikah · Penyayang',
        closeness: 75,
        inheritedFitnessBonus: 0,
        inheritedIntellectBonus: 0,
        inheritedDisciplineBonus: 0,
      },
    ],
  };
  const div = divorceSpouse(marriedChar, 'BERSAMA', rng);
  assert.equal(div.ok, true);
  assert.equal(div.state.cashIdr, 13_000_000); // 35% settlement
  assert.equal(div.state.divorceCount, 1);

  // Delayed consequence firing
  let queued = enqueueDelayedConsequence(div.state, {
    title: 'Investigasi Audit Internal',
    message: 'Hasil audit keluar.',
    category: 'CAREER',
    priority: 'P1',
    triggerTotalDays: 30,
    reputationDelta: 4,
    cashDeltaIdr: 1_500_000,
  });
  const due = processDueConsequences(queued, 30, rng);
  assert.equal(due.firedNotes.length, 1);
  assert.equal(due.state.cashIdr, 14_500_000);

  // Ambition & Analytics Snapshot
  const amb = selectAmbition(due.state, 'BEBAS_UTANG');
  assert.equal(amb.ok, true);
  assert.equal(amb.state.ambition?.activeId, 'BEBAS_UTANG');
  assert.ok(evaluateAmbitionProgress(amb.state).progressPct >= 25);

  const snap = captureAnnualAnalyticsSnapshot(amb.state);
  assert.equal(snap.age, amb.state.age);
  assert.ok(snap.netWorthIdr >= 0);
});

test('v34 difficulty modes, 10 starter presets, and v32/v33 to v34 save migration', () => {
  assert.equal(Object.keys(DIFFICULTY_PROFILES).length, 4);
  assert.equal(DIFFICULTY_PROFILES.IRONMAN.ironmanSingleSave, true);
  assert.equal(STARTER_PRESETS_V34.length, 10);

  for (const preset of STARTER_PRESETS_V34) {
    const c = createCharacterFromPreset(preset.id);
    assert.equal(c.starterPresetId, preset.id);
    assert.ok(c.subAttributes && Object.keys(c.subAttributes).length === 29);
    assert.ok(c.macroEconomy);
    assert.ok(c.householdFinance);
    assert.ok(c.ambition);
  }

  const legacyV32Char = {
    id: 'legacy_32',
    firstName: 'Bima',
    familyName: 'Santoso',
    gender: 'L',
    age: 23,
    birthYear: 2002,
    stats: { health: 80, fitness: 75, discipline: 72, intellect: 70, mental: 74 },
    cashIdr: 9_500_000,
    logs: [],
    family: [],
  };
  const mig = validateAndMigrateSave({
    saveSchemaVersion: 32,
    character: legacyV32Char,
    ancestors: [],
  });
  assert.equal(mig.ok, true);
  assert.equal(mig.migratedFromV32, true);
  assert.equal(mig.payload?.saveSchemaVersion, 35);
  assert.equal(mig.payload?.character.saveSchemaVersion, 35);
  assert.ok(mig.payload?.character.subAttributes);
  assert.ok(mig.payload?.character.macroEconomy);
  assert.ok(mig.payload?.character.householdFinance);

  // Clock step processes delayed consequences automatically
  let steppedChar = enqueueDelayedConsequence(mig.payload!.character, {
    title: 'Bonus Uji Coba',
    message: 'Cair setelah 3 hari.',
    category: 'ECONOMY',
    priority: 'P2',
    triggerTotalDays: 3,
    cashDeltaIdr: 750_000,
  });
  const stepRes = advanceSimulationClock(steppedChar, null, 3 * 24 * 60, makeSeededRng(505));
  assert.ok(stepRes.state.cashIdr > steppedChar.cashIdr);
});

test('v34 economy expansion: FRUGAL SOL tier and reksadana / obligasi investment instruments', () => {
  const rng = makeSeededRng(606);
  let char = createInitialCharacter({
    startMode: 'FAST_TRACK_18',
    startingCashOverrideIdr: 35_000_000,
  });

  // FRUGAL SOL tier
  const modestBreakdown = computeMonthlyHouseholdBreakdown(char);
  const frugalRes = setHouseholdStandardOfLiving(char, 'FRUGAL');
  assert.equal(frugalRes.ok, true);
  char = frugalRes.state;
  assert.equal(char.householdFinance?.standardOfLiving, 'FRUGAL');
  const breakdown = computeMonthlyHouseholdBreakdown(char);
  assert.ok(breakdown.totalMonthlyExpenseIdr > 0);
  assert.ok(breakdown.totalMonthlyExpenseIdr < modestBreakdown.totalMonthlyExpenseIdr);

  // reksadana & obligasi catalog + invest + withdraw + annual compound
  assert.ok(INVESTMENT_CATALOG.some((i) => i.id === 'reksadana'));
  assert.ok(INVESTMENT_CATALOG.some((i) => i.id === 'obligasi'));

  const invReksa = investInInstrument(char, 'reksadana', 5_000_000, rng);
  assert.equal(invReksa.ok, true);
  const invObl = investInInstrument(invReksa.state, 'obligasi', 6_000_000, rng);
  assert.equal(invObl.ok, true);
  const holdings = getInvestmentHoldings(invObl.state);
  assert.equal(holdings.reksadanaIdr, 5_000_000);
  assert.equal(holdings.obligasiIdr, 6_000_000);

  const wdrReksa = withdrawInvestment(invObl.state, 'reksadana', 2_000_000, rng);
  assert.equal(wdrReksa.ok, true);
  assert.equal(getInvestmentHoldings(wdrReksa.state).reksadanaIdr, 3_000_000);

  const annual = processAnnualFinance(wdrReksa.state, rng);
  assert.ok(Number.isFinite(annual.updatedInvestmentsIdr) && annual.updatedInvestmentsIdr > 0);
  assert.ok(Number.isFinite(annual.updatedHoldings.reksadanaIdr ?? 0));
  assert.ok(Number.isFinite(annual.updatedHoldings.obligasiIdr ?? 0));
});

test('v34 Samapta auto-resolve, Satria Wijaya First 100 Days & dev balancing benchmark', () => {
  const rng = makeSeededRng(707);

  // Samapta auto-resolve reflects fitness vs fatigue
  const restedRes = computeAutoResolveSamaptaResult(
    'lari',
    { age: 19, fitnessStat: 85, disciplineStat: 80, fatigue: 5, rankOrder: -1, track: 'SIPIL' },
    () => 0.5
  );
  const exhaustedRes = computeAutoResolveSamaptaResult(
    'lari',
    { age: 19, fitnessStat: 85, disciplineStat: 80, fatigue: 90, rankOrder: -1, track: 'SIPIL' },
    () => 0.5
  );
  assert.ok(restedRes.score > exhaustedRes.score);
  assert.ok(['A', 'B', 'C', 'D'].includes(restedRes.grade));

  // Satria Wijaya default First 100 Days check (Section 35)
  let satria = createInitialCharacter({
    firstName: 'Satria',
    familyName: 'Wijaya',
    gender: 'L',
    birthPlace: 'Magelang',
    background: 'PEKERJA',
    startMode: 'FAST_TRACK_18',
    rng,
  });
  assert.equal(satria.age, 18);
  assert.equal(satria.birthYear + satria.age, 2022);
  assert.equal(satria.birthPlace, 'Magelang');
  assert.equal(satria.schoolTrack, 'SMA_IPA');
  assert.equal(satria.schoolGradeAvg, 84);
  assert.equal(satria.samaptaScore, 60);
  assert.equal(satria.cashIdr, 4_000_000);

  satria = applyTrainingResult(satria, restedRes);
  const sim100 = advanceSimulationClock(satria, null, 100 * 24 * 60, rng);
  assert.equal(sim100.state.alive, true);
  assert.ok((sim100.state.simClock?.totalDaysElapsed ?? 0) >= 100);
  assert.ok(Number.isFinite(sim100.state.cashIdr));

  // Dev benchmark runner (10 scenarios x 5 years quick sanity check)
  const bench = runDevBalancingScenarios(5);
  assert.equal(bench.length, 10);
  for (const row of bench) {
    assert.ok(Number.isFinite(row.finalNetWorthIdr));
    assert.ok(row.durationMs >= 0);
  }
});
