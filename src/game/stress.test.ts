import assert from 'node:assert/strict';
import test from 'node:test';
import { PROVISIONAL_SAVE_CONFIG } from './balancing';
import {
  applyForCivilianJob,
  changeDomicileRegion,
  generateCivilianJobOffers,
} from './careers';
import {
  computeNetWorth,
  injectBusinessCapital,
  simulateMonthlyBusinessCycle,
} from './economy';
import {
  applyEventChoice,
  buyAsset,
  createCharacterFromPreset,
  createInitialCharacter,
  enlistTni,
  promoteRank,
  recordFailedEnlistmentAttempt,
  regenerateAsHeir,
} from './engine';
import { advanceSimulationClock } from './realtime';
import { serializeSaveEnvelope } from './saveManager';
import type { CharacterState, SituationDispatch } from './types';

function makeSeededRng(seed = 20261204): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function assertInvariants(state: CharacterState, contextLabel: string) {
  assert.ok(Number.isFinite(state.cashIdr) && state.cashIdr >= 0, `${contextLabel}: invalid cashIdr ${state.cashIdr}`);
  assert.ok(Number.isFinite(state.investmentsIdr), `${contextLabel}: NaN investmentsIdr`);
  assert.ok(Number.isFinite(state.age) && state.age >= 0 && state.age <= 140, `${contextLabel}: invalid age ${state.age}`);

  const statKeys = ['health', 'fitness', 'discipline', 'intellect', 'mental'] as const;
  for (const k of statKeys) {
    const v = state.stats[k];
    assert.ok(Number.isFinite(v) && v >= 0 && v <= 100, `${contextLabel}: stat ${k}=${v} out of range`);
  }

  assert.ok(
    state.logs.length <= PROVISIONAL_SAVE_CONFIG.MAX_LOG_ENTRIES,
    `${contextLabel}: logs unbounded (${state.logs.length})`
  );
  assert.ok(
    (state.financialLedger?.length ?? 0) <= PROVISIONAL_SAVE_CONFIG.MAX_LEDGER_ENTRIES,
    `${contextLabel}: financialLedger unbounded (${state.financialLedger?.length})`
  );
  assert.ok(
    (state.consequenceQueue?.length ?? 0) <= PROVISIONAL_SAVE_CONFIG.MAX_CONSEQUENCES_QUEUE,
    `${contextLabel}: consequenceQueue unbounded (${state.consequenceQueue?.length})`
  );

  const nw = computeNetWorth(state);
  assert.ok(Number.isFinite(nw.netWorthIdr), `${contextLabel}: NaN netWorthIdr`);
}

function runHeadlessDays(
  initial: CharacterState,
  days: number,
  rng: () => number
): { state: CharacterState; daysRun: number; ageSpan: number } {
  let cur = initial;
  let dispatch: SituationDispatch | null = null;
  let daysRun = 0;

  for (let d = 0; d < days; d++) {
    if (!cur.alive) break;
    if (cur.pendingEvent) {
      const choice = cur.pendingEvent.choices[0];
      if (choice) cur = applyEventChoice(cur, choice.id, rng);
    }
    const step = advanceSimulationClock(cur, dispatch, 24 * 60, rng);
    cur = step.state;
    dispatch = step.activeDispatch;
    daysRun += 1;

    if (d % 365 === 0) {
      assertInvariants(cur, `day-${d}-age-${cur.age}`);
    }
  }

  assertInvariants(cur, `end-day-${daysRun}-age-${cur.age}`);
  return { state: cur, daysRun, ageSpan: cur.age - initial.age };
}

test('headless simulation: 1-year and 10-year continuous stability (zero NaN, bounded logs/ledger)', () => {
  const rng1 = makeSeededRng(1001);
  const start1 = createCharacterFromPreset('LULUSAN_TERBAIK');
  const res1 = runHeadlessDays(start1, 365, rng1);
  assert.equal(res1.daysRun, 365);
  assert.ok(res1.ageSpan >= 1);

  const rng10 = makeSeededRng(1010);
  const start10 = createCharacterFromPreset('SARJANA_PENCARI_KERJA');
  const res10 = runHeadlessDays(start10, 365 * 10, rng10);
  assert.ok(res10.daysRun >= 365 * 5);
  assert.ok((res10.state.analyticsHistory?.length ?? 0) >= 2);
});

test('headless simulation: 50-year full career lifecycle remains numerically stable', () => {
  const rng = makeSeededRng(5050);
  const start = createCharacterFromPreset('PRAJURIT', { difficulty: 'REALISTIC' });
  const res = runHeadlessDays(start, 365 * 50, rng);
  assert.ok(res.daysRun >= 365 * 20, `Expected multi-decade run, got ${res.daysRun} days`);
  assert.ok((res.state.financialLedger?.length ?? 0) <= PROVISIONAL_SAVE_CONFIG.MAX_LEDGER_ENTRIES);
});

test('headless simulation: 100-year multi-generation stress run & 5-generation dynasty integrity', () => {
  const rng = makeSeededRng(99001);
  let cur = createInitialCharacter({
    firstName: 'Darma',
    familyName: 'Wijaya',
    startMode: 'FAST_TRACK_18',
    difficulty: 'REALISTIC',
  });

  let totalDaysSimulated = 0;
  let generationsSeen = 1;
  const targetDays = 365 * 100;

  while (totalDaysSimulated < targetDays) {
    const chunk = Math.min(365 * 25, targetDays - totalDaysSimulated);
    const res = runHeadlessDays(cur, chunk, rng);
    cur = res.state;
    totalDaysSimulated += res.daysRun;

    if (!cur.alive || cur.age >= 72) {
      cur = regenerateAsHeir(
        { ...cur, alive: false, causeOfDeath: cur.causeOfDeath ?? 'Wafat usia lanjut' },
        undefined,
        rng
      );
      generationsSeen += 1;
      assertInvariants(cur, `heir-gen-${cur.generation}`);
    }
  }

  assert.ok(totalDaysSimulated >= targetDays * 0.9, 'Expected ~100 years simulated across dynasty');
  assert.ok(generationsSeen >= 2);

  // Explicit 5-generation dynasty transition check
  let dynasty = createCharacterFromPreset('PEWARIS_BISNIS');
  for (let gen = 2; gen <= 5; gen++) {
    const mid = runHeadlessDays(dynasty, 365 * 5, rng);
    dynasty = regenerateAsHeir(
      { ...mid.state, alive: false, causeOfDeath: 'Estafet Generasi' },
      undefined,
      rng
    );
    assert.equal(dynasty.generation, gen);
    assertInvariants(dynasty, `dynasty-gen-${gen}`);
  }
  assert.equal(dynasty.generation, 5);
});

test('headless simulation: Section 24 Scenarios A-H full lifecycle & edge-case coverage', () => {
  // Scenario A: Normal Military Career (30 years)
  {
    const rng = makeSeededRng(2401);
    let c = createCharacterFromPreset('LULUSAN_TERBAIK', { difficulty: 'REALISTIC', rng });
    c = {
      ...c,
      stats: { ...c.stats, health: 90, fitness: 86, discipline: 88, intellect: 85, mental: 85 },
      samaptaScore: 86,
      weeklyRoutine: { physicalPct: 35, studyStaffPct: 25, businessPct: 5, familyPct: 15, restPct: 20 },
    };
    c = enlistTni(c, 'AD', 'PERWIRA', rng, 'INF').state;
    assert.ok(c.rankOrder >= 12);
    let dispatch: SituationDispatch | null = null;
    for (let d = 0; d < 365 * 20 && c.alive; d++) {
      if (c.pendingEvent) c = applyEventChoice(c, c.pendingEvent.choices[0]!.id, rng);
      if (d % 90 === 0 && c.track === 'PERWIRA') c = promoteRank(c, rng).state;
      const step = advanceSimulationClock(c, dispatch, 24 * 60, rng);
      c = step.state;
      dispatch = step.activeDispatch;
    }
    assertInvariants(c, 'Scenario-A');
    assert.ok(c.peakRankOrder >= 12);
  }

  // Scenario B: Failed Selection -> Civilian Career
  {
    const rng = makeSeededRng(2402);
    let b = createCharacterFromPreset('GAGAL_SELEKSI', { rng });
    b = recordFailedEnlistmentAttempt(b, 'PERWIRA', 'Nilai Psikotes Kurang', rng, {
      stage: 'Psikotes',
      reasons: ['Nilai Psikotes Kurang'],
    });
    assert.ok(b.failedEnlistmentCount >= 1);
    const offers = generateCivilianJobOffers(b, rng);
    const chosen = offers[0]!;
    b = applyForCivilianJob(b, chosen.id, 30, rng).state;
    const resB = runHeadlessDays(b, 365 * 10, rng);
    assert.equal(resB.state.track, 'SIPIL');
    assertInvariants(resB.state, 'Scenario-B');
  }

  // Scenario C: Professional Career Progression & Domicile Relocation
  {
    const rng = makeSeededRng(2403);
    let s1 = createCharacterFromPreset('SARJANA_PENCARI_KERJA', { rng });
    s1 = { ...s1, cashIdr: 25_000_000, stats: { ...s1.stats, intellect: 86, discipline: 84 } };
    const offers = generateCivilianJobOffers(s1, rng);
    const profOffer = offers.find((o) => o.category === 'PROFESSIONAL') ?? offers[0]!;
    s1 = applyForCivilianJob(s1, profOffer.id, 40, rng).state;
    const reloc = changeDomicileRegion(s1, 'Jakarta', rng);
    assert.equal(reloc.ok, true);
    assert.equal(reloc.state.domicile, 'Jakarta');
    const resC = runHeadlessDays(reloc.state, 365 * 10, rng);
    assertInvariants(resC.state, 'Scenario-C');
  }

  // Scenario D: Successful Entrepreneur
  {
    const rng = makeSeededRng(2404);
    let dChar = createCharacterFromPreset('PEWARIS_BISNIS', { rng });
    dChar = buyAsset(dChar, 'kios_mikro', rng).state;
    const resD = runHeadlessDays(dChar, 365 * 5, rng);
    assertInvariants(resD.state, 'Scenario-D');
    assert.ok(Object.keys(resD.state.businessEntities ?? {}).length >= 1);
  }

  // Scenario E: Business Failure & Capital Rescue Recovery
  {
    const rng = makeSeededRng(2405);
    let eChar = createCharacterFromPreset('PEWARIS_BISNIS', { rng });
    eChar = buyAsset(eChar, 'kios_mikro', rng).state;
    const biz = eChar.assets.find((a) => a.category === 'usaha')!;
    eChar = {
      ...eChar,
      cashIdr: 80_000_000,
      businessEntities: {
        ...eChar.businessEntities!,
        [biz.id]: {
          ...eChar.businessEntities![biz.id]!,
          companyCashIdr: -Math.round(biz.valueIdr * 0.7),
        },
      },
    };
    const failCycle = simulateMonthlyBusinessCycle(eChar, rng);
    assert.equal(failCycle.state.businessEntities![biz.id]!.bankrupt, true);
    const needed = Math.abs(failCycle.state.businessEntities![biz.id]!.companyCashIdr) + 5_000_000;
    const rescued = injectBusinessCapital(failCycle.state, biz.id, needed);
    assert.equal(rescued.ok, true);
    assert.equal(rescued.state.businessEntities![biz.id]!.bankrupt, false);
    const resE = runHeadlessDays(rescued.state, 365 * 3, rng);
    assertInvariants(resE.state, 'Scenario-E');
  }

  // Scenario F: Retirement & Generation Succession
  {
    const rng = makeSeededRng(2406);
    let fChar = createCharacterFromPreset('PRAJURIT', { rng });
    fChar = {
      ...fChar,
      age: 58,
      track: 'PENSIUN',
      rankOrder: 15,
      peakRankOrder: 15,
      matra: 'AD',
      cashIdr: 45_000_000,
    };
    const resF = runHeadlessDays(fChar, 365 * 4, rng);
    assertInvariants(resF.state, 'Scenario-F');
    const heirF = regenerateAsHeir({ ...resF.state, alive: false, causeOfDeath: 'Purna Tugas' }, undefined, rng);
    assert.equal(heirF.generation, 2);
    assertInvariants(heirF, 'Scenario-F-Heir');
  }

  // Scenario G: Health Crisis & Succession
  {
    const rng = makeSeededRng(2407);
    const gChar = createCharacterFromPreset('PEKERJA', { startMode: 'FAST_TRACK_18', rng });
    const heirG = regenerateAsHeir(
      { ...gChar, age: 41, alive: false, stats: { ...gChar.stats, health: 0 }, causeOfDeath: 'Gagal Jantung Akut' },
      undefined,
      rng
    );
    assert.equal(heirG.generation, 2);
    assert.ok(heirG.inheritedFromName?.includes('Wijaya') || Boolean(heirG.inheritedFromName));
    assertInvariants(heirG, 'Scenario-G');
  }

  // Scenario H: Family Without Direct Heir (Collateral Succession) & Save Envelope Bounded Size
  {
    const rng = makeSeededRng(2408);
    const hChar = createCharacterFromPreset('PEKERJA', { startMode: 'FAST_TRACK_18', rng });
    const noChildren = {
      ...hChar,
      age: 52,
      cashIdr: 30_000_000,
      family: hChar.family.filter((m) => m.relation !== 'Anak'),
      alive: false,
      causeOfDeath: 'Wafat Tanpa Keturunan Langsung',
    };
    const heirH = regenerateAsHeir(noChildren, undefined, rng);
    assert.equal(heirH.generation, 2);
    assert.ok(heirH.cashIdr > 1_000_000);
    assertInvariants(heirH, 'Scenario-H');

    const envBytes = JSON.stringify(serializeSaveEnvelope(heirH, [])).length;
    assert.ok(envBytes < 512 * 1024, `Save envelope unexpectedly large: ${envBytes} bytes`);
  }
});
