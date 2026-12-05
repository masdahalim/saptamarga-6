import assert from 'node:assert/strict';
import test from 'node:test';
import {
  exportBenchmarkCsv,
  runDevBalancingScenarios,
  runMonteCarloSimulation,
} from './devBenchmark';
import {
  computeHouseholdExpenseDetails,
  computeWealthReconciliation,
  setHouseholdStandardOfLiving,
} from './economy';
import { advanceYear, buyAsset, createCharacterFromPreset, createInitialCharacter } from './engine';
import { advanceSimulationClock } from './realtime';
import {
  advanceInstitutionsMonthly,
  advanceNpcRegionalMobility,
  applyToInstitution,
  ensureInstitutionsForWorld,
  generatePersonalMessages,
  networkInInstitution,
  pursueInstitutionPromotion,
  respondToPersonalMessage,
  validateInstitutionDag,
} from './institutions';
import {
  advancePropertyMonthly,
  buyPropertyAsset,
  checkDailyScheduleConflict,
  DAILY_ACTIVITY_CATALOG,
  ensurePersonalNeeds,
  ensureVehicles,
  fileEligiblePolicyClaim,
  fileInsuranceClaim,
  INSURANCE_PLANS,
  performDailyActivity,
  PROPERTY_CATALOG,
  purchaseInsurancePolicy,
  renovatePropertyAsset,
  runCareerDailyWork,
  sellPropertyAsset,
  sellVehicle,
  serviceVehicle,
  toggleInsurancePolicy,
  togglePropertyRental,
  visitHealthFacility,
} from './lifeExpansion';
import {
  acquireAICompany,
  advanceTendersAndContractsMonthly,
  ensureAICompanies,
  ensureProductCatalog,
  generateRegionalTenders,
  INDUSTRY_SPECS,
  orderSupplierInventory,
  simulateCompetitiveMarketMonthly,
  submitTenderBid,
  SUPPLIER_CATALOG,
  updateProductStrategy,
} from './market';
import {
  ALL_REGION_IDS,
  advanceRegionsMonthly,
  createInitialNationalWorld,
  ensureLocationProfile,
  executeIntercityTravel,
  executeRelocation,
  generateRegionalJobOffers,
  getIntercityTripOptions,
  JOB_SECTOR_CATALOG,
  previewRelocationImpact,
  REGION_TEMPLATES,
  resolveEraForYear,
} from './nation';
import {
  hydrateCharacterV35,
  serializeSaveEnvelope,
  validateAndMigrateSave,
} from './saveManager';
import type { RegionalCityTemplateId } from './types';

function makeSeededRng(seed = 4242): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('P0: Civilian benchmarks never misclassify into Basarnas & Wealth Reconciliation balances', () => {
  const results = runDevBalancingScenarios(4);
  assert.equal(results.length, 10);

  const corp = results.find((r) => r.id === 'KORPORAT')!;
  const biz = results.find((r) => r.id === 'PENGUSAHA_RETAIL')!;
  const hard = results.find((r) => r.id === 'PRASEJAHTERA')!;

  assert.ok(!corp.careerLabel.includes('Basarnas'), `KORPORAT unexpected career: ${corp.careerLabel}`);
  assert.ok(!biz.careerLabel.includes('Basarnas'), `PENGUSAHA_RETAIL unexpected career: ${biz.careerLabel}`);
  assert.ok(corp.wealthReconciliation.ledgerEntryCount >= 0);

  // FRUGAL subsidized young adult vs adult baseline
  const young = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const frugalYoung = setHouseholdStandardOfLiving(young, 'FRUGAL').state;
  const youngExp = computeHouseholdExpenseDetails(frugalYoung);
  assert.ok(youngExp.estimatedMonthlyExpenseIdr <= youngExp.adultBaselineMonthlyIdr);
  assert.ok(youngExp.subsidyNote.length > 0);
  assert.ok(hard.finalHealth >= 0);
});

test('P1: 11 National Regions, 7 distinct visual templates, 4 Historical Eras & 12 Labor Sectors', () => {
  assert.equal(ALL_REGION_IDS.length, 11);
  const templatesUsed = new Set<RegionalCityTemplateId>(
    ALL_REGION_IDS.map((id) => REGION_TEMPLATES[id].visualTemplate)
  );
  assert.equal(templatesUsed.size, 7);

  const world = createInitialNationalWorld('Magelang', 2025);
  assert.equal(Object.keys(world.regions).length, 11);

  assert.equal(resolveEraForYear(2014).era, 'TRADITIONAL_TRANSITION');
  assert.equal(resolveEraForYear(2025).era, 'DIGITAL_EXPANSION');
  assert.equal(resolveEraForYear(2031).era, 'ADVANCED_TECHNOLOGY');
  assert.equal(resolveEraForYear(2056).era, 'FUTURE_SOCIETY');

  assert.equal(JOB_SECTOR_CATALOG.length, 12);
  const c = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const offersJkt = generateRegionalJobOffers(c, 'Jakarta', makeSeededRng(9));
  assert.equal(offersJkt.length, 12);
  assert.ok(offersJkt.every((o) => o.location === 'Jakarta' && o.monthlySalaryIdr > 0));

  const regAdvance = advanceRegionsMonthly(c, makeSeededRng(11));
  assert.ok(regAdvance.state.nationalWorld);
});

test('P1: Intercity Travel (6 modes), Relocation preview/execution & LocationProfile separation', () => {
  let c = createInitialCharacter({ startMode: 'FAST_TRACK_18', domicile: 'Magelang', startingCashOverrideIdr: 500_000_000 });
  const homeDomicile = c.domicile;
  // Give a personal car so KENDARAAN_PRIBADI is unlocked on Java
  c = buyAsset(c, 'mobil_suv').state;

  const opts = getIntercityTripOptions(c, 'Jakarta');
  assert.equal(opts.length, 6);
  const trainOpt = opts.find((o) => o.mode === 'KERETA_API')!;
  assert.equal(trainOpt.available, true);

  const travelRes = executeIntercityTravel(c, trainOpt, 'MEMBACA', 'KERJA', makeSeededRng(7));
  assert.equal(travelRes.ok, true);
  const loc = ensureLocationProfile(travelRes.state);
  assert.equal(loc.currentLocation, 'Jakarta');
  assert.equal(loc.primaryResidence, homeDomicile);
  assert.equal(loc.familyResidence, homeDomicile);
  assert.equal((travelRes.state.travelHistory ?? []).length, 1);

  // Also test vehicle mileage tracking with personal car
  const carOpt = getIntercityTripOptions(travelRes.state, 'Bandung').find((o) => o.mode === 'KENDARAAN_PRIBADI')!;
  assert.equal(carOpt.available, true);
  const oldMileage = ensureVehicles(travelRes.state)[0]?.mileageKm ?? 0;
  const carTrip = executeIntercityTravel(travelRes.state, carOpt, 'ISTIRAHAT', 'KUNJUNGAN', makeSeededRng(8));
  assert.equal(carTrip.ok, true);
  assert.ok((ensureVehicles(carTrip.state)[0]?.mileageKm ?? 0) > oldMileage);

  // Permanent relocation with family staying back (dual-career / PJJ)
  const preview = previewRelocationImpact(carTrip.state, 'Surabaya');
  assert.equal(preview.feasible, true);
  const relocRes = executeRelocation(carTrip.state, 'Surabaya', false, makeSeededRng(9));
  assert.equal(relocRes.ok, true);
  assert.equal(relocRes.state.domicile, 'Surabaya');
  assert.equal(relocRes.state.locationProfile?.primaryResidence, 'Surabaya');
  assert.equal(relocRes.state.locationProfile?.familyResidence, homeDomicile);
});

test('P2: Living Institutions DAG is acyclic, NPCs move regionally, & Competitive Market respects inventory limits', () => {
  const rng = makeSeededRng(101);
  let c = createCharacterFromPreset('PENGUSAHA', {
    firstName: 'Bagas',
    familyName: 'Pratama',
    gender: 'L',
    birthPlace: 'Magelang',
  });
  c = { ...c, cashIdr: 250_000_000 };

  const insts = ensureInstitutionsForWorld(c, rng);
  assert.ok(insts.length >= 5);
  for (const inst of insts) {
    assert.equal(validateInstitutionDag(inst), true, `Cycle detected in ${inst.name}`);
  }
  const instAdv = advanceInstitutionsMonthly(c, rng);
  assert.equal(instAdv.state.institutions?.length, insts.length);

  // Interactive Living Institution loop: join -> network -> promote up DAG -> validate DAG remains acyclic
  const nonMemberInst = instAdv.state.institutions!.find((i) => !i.hierarchy.some((n) => n.isPlayer))!;
  const adultCandidate = { ...instAdv.state, age: 24, cashIdr: 250_000_000, reputation: 82, stats: { ...instAdv.state.stats, intellect: 84, discipline: 82 } };
  const joinRes = applyToInstitution(adultCandidate, nonMemberInst.id, rng);
  assert.equal(joinRes.ok, true);
  const netRes = networkInInstitution(joinRes.state, nonMemberInst.id, rng);
  assert.equal(netRes.ok, true);
  const promoRes = pursueInstitutionPromotion(netRes.state, nonMemberInst.id, rng);
  assert.equal(promoRes.ok, true);
  const promotedInst = promoRes.state.institutions!.find((i) => i.id === nonMemberInst.id)!;
  assert.equal(validateInstitutionDag(promotedInst), true);
  assert.equal(promotedInst.hierarchy.find((n) => n.isPlayer)?.level, 2);

  // Regional NPC mobility & personal inbox generation
  let mobState = promoRes.state;
  for (let i = 0; i < 6; i++) {
    mobState = advanceNpcRegionalMobility(mobState, rng).state;
  }
  mobState = generatePersonalMessages(mobState, rng);
  assert.ok((mobState.personalMessages ?? []).length >= 1);
  const firstMsg = mobState.personalMessages![0]!;
  const msgResp = respondToPersonalMessage(mobState, firstMsg.id, firstMsg.choices![0]!.id);
  assert.equal(msgResp.ok, true);
  assert.equal(msgResp.state.personalMessages![0]!.responded, true);

  // 10 Industry Specializations, AI competitors, Suppliers & Product inventory cap
  assert.equal(Object.keys(INDUSTRY_SPECS).length, 10);
  assert.equal(SUPPLIER_CATALOG.length, 4);
  c = { ...c, age: 22, cashIdr: 250_000_000 };
  const boughtKios = buyAsset(c, 'kios_mikro');
  assert.equal(boughtKios.ok, true);
  c = boughtKios.state;
  const comps = ensureAICompanies(c, rng);
  assert.ok(comps.length >= 6);
  const products = ensureProductCatalog(c);
  assert.ok(products.length >= 1);

  const ordRes = orderSupplierInventory(c, products[0]!.id, 30, SUPPLIER_CATALOG[1]!.id, rng);
  assert.equal(ordRes.ok, true);
  const stratRes = updateProductStrategy(ordRes.state, products[0]!.id, 38_000, 120);
  assert.equal(stratRes.ok, true);

  const mktTick = simulateCompetitiveMarketMonthly(stratRes.state, rng);
  const sold = mktTick.state.productCatalog![0]!.soldLastMonthUnits;
  assert.ok(sold <= mktTick.state.productCatalog![0]!.demandUnits);

  // Tenders & Contracts
  const tenders = generateRegionalTenders(mktTick.state, rng);
  assert.ok(tenders.length >= 3);
  const openT = tenders.find((t) => t.status === 'OPEN')!;
  const highRepState = { ...mktTick.state, tenders, reputation: 85 };
  const bidRes = submitTenderBid(highRepState, openT.id, Math.round(openT.contractValueIdr * 0.9), () => 0.9);
  assert.equal(bidRes.ok, true);
  assert.equal(bidRes.won, true);
  assert.ok((bidRes.state.contracts ?? []).length >= 1);
  const mktContractTick = advanceTendersAndContractsMonthly(bidRes.state, rng);
  assert.ok(mktContractTick.notes.length >= 1);

  // AI Company acquisition
  const targetComp = ensureAICompanies(c, rng)[0]!;
  const acqRes = acquireAICompany({ ...c, cashIdr: 500_000_000 }, targetComp.id, rng);
  assert.equal(acqRes.ok, true);
  assert.ok(!acqRes.state.aiCompanies?.some((a) => a.id === targetComp.id));
});

test('P3/P4: Insurance claims enforce waiting period/deductible/anti-duplicate, Real Estate appreciates on paper, Daily Activities anti-spam & Career 3.0', () => {
  const rng = makeSeededRng(202);
  let c = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  c = {
    ...c,
    cashIdr: 950_000_000,
    simClock: {
      ...(c.simClock ?? {
        year: 2025,
        month: 1,
        day: 1,
        dayOfYear: 1,
        hour: 8,
        minute: 0,
        weather: 'Cerah',
        totalDaysElapsed: 0,
      }),
      totalDaysElapsed: 0,
    },
  };

  // Insurance
  assert.equal(INSURANCE_PLANS.length, 5);
  const insBuy = purchaseInsurancePolicy(c, 'ins_kes_individu');
  assert.equal(insBuy.ok, true);
  const pol = insBuy.state.insurancePolicies![0]!;
  // Waiting period block on day 0
  const earlyClaim = fileInsuranceClaim(insBuy.state, pol.id, 'inc_early', 2_000_000);
  assert.equal(earlyClaim.ok, false);

  // Advance day past waitingPeriodDays
  const laterState = {
    ...insBuy.state,
    simClock: { ...insBuy.state.simClock!, totalDaysElapsed: 20 },
  };
  const validClaim = fileInsuranceClaim(laterState, pol.id, 'inc_ok', 2_100_000);
  assert.equal(validClaim.ok, true);
  assert.equal(validClaim.paidIdr, 2_000_000); // 2.1M - 100k deductible
  // Anti-duplicate same incidentId
  const dupClaim = fileInsuranceClaim(validClaim.state, pol.id, 'inc_ok', 2_100_000);
  assert.equal(dupClaim.ok, false);

  // Eligible policy claim helper restores injury and pays out
  const injuredState = {
    ...validClaim.state,
    simClock: { ...validClaim.state.simClock!, totalDaysElapsed: 35 },
    stats: { ...validClaim.state.stats, health: 68 },
  };
  const manualClaim = fileEligiblePolicyClaim(injuredState, pol.id);
  assert.equal(manualClaim.ok, true);
  assert.ok(manualClaim.paidIdr > 0);
  assert.equal(manualClaim.state.stats.health, 74);

  const toggleRes = toggleInsurancePolicy(validClaim.state, pol.id);
  assert.equal(toggleRes.ok, true);
  assert.equal(toggleRes.state.insurancePolicies![0]!.active, false);

  // Health facility
  const medRes = visitHealthFacility(validClaim.state, 'CHECKUP', rng);
  assert.equal(medRes.ok, true);
  assert.ok(medRes.state.healthProfile!.medicalHistory.length >= 1);

  // Real estate portfolio + paper appreciation doesn't mint cash unless rented/sold
  assert.equal(PROPERTY_CATALOG.length, 6);
  const propBuy = buyPropertyAsset(medRes.state, 'RUMAH_SEDERHANA', 'Magelang');
  assert.equal(propBuy.ok, true);
  const prop = propBuy.state.properties![0]!;
  const rentOff = togglePropertyRental(propBuy.state, prop.id).state;
  const cashBeforeApp = rentOff.cashIdr;
  const propMonth = advancePropertyMonthly(rentOff, rng);
  // Not rented -> maintenance deducted, paper appreciation does NOT add cash
  assert.ok(propMonth.state.cashIdr <= cashBeforeApp);
  const agedPropState = {
    ...propMonth.state,
    properties: propMonth.state.properties!.map((p) => ({ ...p, conditionPct: 78 })),
  };
  const renovProp = renovatePropertyAsset(agedPropState, prop.id);
  assert.equal(renovProp.ok, true);
  assert.equal(renovProp.state.properties![0]!.conditionPct, 98);
  const sellProp = sellPropertyAsset(renovProp.state, prop.id);
  assert.equal(sellProp.ok, true);
  assert.equal(sellProp.state.properties!.length, 0);

  // Vehicle service & sell
  const carBuy = buyAsset({ ...sellProp.state, cashIdr: Math.max(sellProp.state.cashIdr, 300_000_000) }, 'mobil_suv');
  assert.equal(carBuy.ok, true);
  const vehs = ensureVehicles(carBuy.state);
  assert.equal(vehs.length, 1);
  const servRes = serviceVehicle(carBuy.state, vehs[0]!.id);
  assert.equal(servRes.ok, true);
  assert.equal(servRes.state.vehicles![0]!.conditionPct, 98);
  const sellVehRes = sellVehicle(servRes.state, vehs[0]!.id);
  assert.equal(sellVehRes.ok, true);
  assert.equal(sellVehRes.state.vehicles!.length, 0);
  assert.ok(sellVehRes.proceedsIdr > 0);

  // Daily Activities anti-spam (max 1/id, max 3/day) + schedule conflict check
  assert.equal(ensurePersonalNeeds(servRes.state).energy > 0, true);
  const a1 = performDailyActivity(servRes.state, DAILY_ACTIVITY_CATALOG[0]!.id);
  assert.equal(a1.ok, true);
  const dupAct = performDailyActivity(a1.state, DAILY_ACTIVITY_CATALOG[0]!.id);
  assert.equal(dupAct.ok, false);
  const a2 = performDailyActivity(a1.state, DAILY_ACTIVITY_CATALOG[1]!.id);
  const a3 = performDailyActivity(a2.state, DAILY_ACTIVITY_CATALOG[2]!.id);
  assert.equal(a3.ok, true);
  const conflictFull = checkDailyScheduleConflict(a3.state, 'ACTIVITY');
  assert.equal(conflictFull.conflict, true);
  assert.equal(conflictFull.severity, 'BLOCK');
  const a4 = performDailyActivity(a3.state, DAILY_ACTIVITY_CATALOG[3]!.id);
  assert.equal(a4.ok, false);

  // Career 3.0 Daily Work
  const withBiz = buyAsset(a3.state, 'kios_mikro').state;
  const work1 = runCareerDailyWork(withBiz, 'LEMBUR_MAKSIMAL', rng);
  assert.equal(work1.ok, true);
  assert.equal(work1.state.dailyWorkDoneToday, true);
  const work2 = runCareerDailyWork(work1.state, 'STRATEGIS', rng);
  assert.equal(work2.ok, false);
});

test('P5: Benchmark 10 scenarios, Monte Carlo 10-seed, CSV Export & Save v32/v34 -> v35 migration (< 512 KB)', () => {
  const bench = runDevBalancingScenarios(10, 'REALISTIC');
  assert.equal(bench.length, 10);
  assert.ok(
    bench.every((r) => r.wealthReconciliation.unexplainedDriftIdr === 0),
    'All 10 benchmark scenarios must reconcile cash to zero unexplained drift across 10 years'
  );
  const csv = exportBenchmarkCsv(bench);
  assert.ok(csv.startsWith('id,label,difficulty,yearsSimulated'));
  assert.equal(csv.split('\n').length, 11);

  const mc = runMonteCarloSimulation(10, 3, 'HARDCORE');
  assert.equal(mc.length, 10);
  assert.ok(mc.every((row) => row.runs === 10 && row.netWorthMaxIdr >= row.netWorthMinIdr));

  // Verify reconciliation genuinely detects unledgered raw cash tampering
  const cleanChar = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const tamperedChar = { ...cleanChar, cashIdr: cleanChar.cashIdr + 12_345_678 };
  const tamperedWr = computeWealthReconciliation(tamperedChar);
  assert.equal(tamperedWr.unexplainedDriftIdr, 12_345_678);

  // Save migration from legacy v32 object -> v35 hydrated envelope
  const baseChar = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const legacyV32Envelope = {
    saveSchemaVersion: 32,
    savedAtIso: '2025-01-01T00:00:00.000Z',
    savedAtMs: 1735689600000,
    character: {
      ...baseChar,
      saveSchemaVersion: 32,
      nationalWorld: undefined,
      locationProfile: undefined,
      institutions: undefined,
      aiCompanies: undefined,
      personalNeeds: undefined,
    },
    ancestors: [],
  };

  const migrated = validateAndMigrateSave(legacyV32Envelope);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migratedFromV32, true);
  assert.ok(migrated.payload?.character.nationalWorld);
  assert.ok(migrated.payload?.character.locationProfile);
  assert.ok((migrated.payload?.character.institutions?.length ?? 0) >= 5);
  assert.ok((migrated.payload?.character.aiCompanies?.length ?? 0) >= 6);

  const hydratedDirect = hydrateCharacterV35(baseChar);
  const envJson = JSON.stringify(serializeSaveEnvelope(hydratedDirect, []));
  const sizeKb = envJson.length / 1024;
  assert.ok(sizeKb < 512, `Save envelope exceeded 512 KB: ${sizeKb.toFixed(1)} KB`);

  const wr = computeWealthReconciliation(hydratedDirect);
  assert.equal(wr.unexplainedDriftIdr, 0);
});

test('Regression: advanceYear keeps simClock.year aligned and analyticsHistory free of duplicate (year, age) keys', () => {
  const rng = makeSeededRng(777);
  let c = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  for (let i = 0; i < 4; i++) {
    c = advanceYear(c, rng, { suppressRandomEvents: true });
  }
  assert.equal(c.simClock?.year, c.birthYear + c.age);

  // Advance clock across 380 days -> triggers birthday rollover cleanly
  const stepped = advanceSimulationClock(c, null, 380 * 24 * 60, rng);
  const keys = (stepped.state.analyticsHistory ?? []).map((pt) => `${pt.year}_${pt.age}`);
  assert.equal(new Set(keys).size, keys.length, `Duplicate analyticsHistory keys: ${keys.join(', ')}`);
});

