import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceYear,
  applyTrainingResult,
  buildAncestorRecord,
  calculateSpecialAssignmentRisk,
  createInitialCharacter,
  enlistTni,
  evaluatePantukhir,
  evaluateSelectionStage1,
} from './engine';
import {
  computeDynastyScore,
  computeOperationChoiceOdds,
  OPERATION_STAGE_SCENARIOS,
} from './retention';
import {
  analyzeStarterBuild,
  BASE_POINT_BUY_BUDGET,
  computePointBuyBalance,
  FAMILY_BACKGROUNDS,
  SPECIAL_ASSIGNMENTS_CATALOG,
} from './selection';
import type { CharacterState } from './types';

const fixedRng = (val = 0.3) => () => val;

function trainAllDrills(state: CharacterState, score = 92): CharacterState {
  let s = { ...state, yearlyTrainingCount: 0, yearlyActionsUsed: 0 };
  s = applyTrainingResult(s, { type: 'pushup', score, grade: 'A', detailText: 'OK' });
  s = applyTrainingResult(s, { type: 'lari', score, grade: 'A', detailText: 'OK' });
  s = applyTrainingResult(s, { type: 'halang_rintang', score, grade: 'A', detailText: 'OK' });
  s = { ...s, yearlyTrainingCount: 0, yearlyActionsUsed: 0 };
  s = applyTrainingResult(s, { type: 'menembak', score, grade: 'A', detailText: 'OK' });
  s = applyTrainingResult(s, { type: 'senjata', score, grade: 'A', detailText: 'OK' });
  return s;
}

test('Point-buy system enforces 2 starting points, flaws grant +1/+2, and negative balance is flagged', () => {
  assert.equal(BASE_POINT_BUY_BUDGET, 2);
  const twoTalents = computePointBuyBalance(['ATLETIS_ALAMI', 'OTAK_TAKTIS'], []);
  assert.equal(twoTalents.remaining, 0);

  const threeTalentsNoFlaw = computePointBuyBalance(
    ['ATLETIS_ALAMI', 'OTAK_TAKTIS', 'JIWA_KOMANDO'],
    []
  );
  assert.equal(threeTalentsNoFlaw.remaining, -1);

  const balancedWithFlaw = computePointBuyBalance(
    ['ATLETIS_ALAMI', 'OTAK_TAKTIS', 'JIWA_KOMANDO'],
    ['ASMA_RINGAN']
  );
  assert.equal(balancedWithFlaw.remaining, 0);

  const tulangPunggungBalance = computePointBuyBalance(
    ['ATLETIS_ALAMI', 'OTAK_TAKTIS', 'JIWA_KOMANDO', 'DISIPLIN_BESI'],
    ['TULANG_PUNGGUNG']
  );
  assert.equal(tulangPunggungBalance.remaining, 0);

  const deficitAnalysis = analyzeStarterBuild({
    background: 'PEKERJA',
    birthPlace: 'Magelang',
    dreamMatra: 'AD',
    pointTraits: ['ATLETIS_ALAMI', 'OTAK_TAKTIS', 'JIWA_KOMANDO'],
    pointFlaws: [],
    difficulty: 'REGULER',
    startMode: 'FULL_0',
  });
  assert.equal(deficitAnalysis.fitLabel, 'Berisiko');
  assert.ok(deficitAnalysis.warnings.some((w) => w.includes('Defisit 1 Poin')));
});

test('City origins apply attribute buffs, AL/AU affinity bonuses, and regional quota differences', () => {
  const jayapura = createInitialCharacter({
    birthPlace: 'Jayapura',
    background: 'PEKERJA',
    pointBuyTraits: ['ATLETIS_ALAMI', 'OTAK_TAKTIS'],
    pointBuyFlaws: [],
    usePointBuy: true,
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.5),
  });
  const magelang = createInitialCharacter({
    birthPlace: 'Magelang',
    background: 'PEKERJA',
    pointBuyTraits: ['ATLETIS_ALAMI', 'OTAK_TAKTIS'],
    pointBuyFlaws: [],
    usePointBuy: true,
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.5),
  });

  // Jayapura grants higher mental/fitness than Magelang; Magelang grants higher discipline
  assert.ok(jayapura.stats.mental > magelang.stats.mental);
  assert.ok(magelang.stats.discipline >= jayapura.stats.discipline);

  // Affirmation quota in Jayapura gives stronger Pantukhir score than strict Magelang quota
  const jayapuraPantukhir = evaluatePantukhir(
    trainAllDrills(jayapura, 86),
    'BINTARA',
    4,
    5,
    'AD'
  );
  const magelangPantukhir = evaluatePantukhir(
    trainAllDrills(magelang, 86),
    'BINTARA',
    4,
    5,
    'AL'
  );
  assert.ok(jayapuraPantukhir.compositeScore > magelangPantukhir.compositeScore);

  // Surabaya gets AL affinity bonus (+5)
  const surabaya = createInitialCharacter({
    birthPlace: 'Surabaya',
    pointBuyTraits: ['ATLETIS_ALAMI', 'JIWA_KOMANDO'],
    usePointBuy: true,
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.5),
  });
  const sbyAl = evaluatePantukhir(trainAllDrills(surabaya, 85), 'BINTARA', 4, 5, 'AL');
  const sbyAu = evaluatePantukhir(trainAllDrills(surabaya, 85), 'BINTARA', 4, 5, 'AU');
  assert.equal(sbyAl.compositeScore, sbyAu.compositeScore + 5);
});

test('Family backgrounds adjust Fast-Track 18 starting cash, age-18 graduation gift, and selection reaction', () => {
  const farmer18 = createInitialCharacter({
    background: 'PRASEJAHTERA',
    startMode: 'FAST_TRACK_18',
    usePointBuy: true,
    pointBuyTraits: ['ATLETIS_ALAMI'],
    rng: fixedRng(0.5),
  });
  const entrepreneur18 = createInitialCharacter({
    background: 'ELIT',
    startMode: 'FAST_TRACK_18',
    usePointBuy: true,
    pointBuyTraits: ['OTAK_TAKTIS'],
    rng: fixedRng(0.5),
  });

  assert.equal(farmer18.cashIdr, 1_500_000);
  assert.equal(entrepreneur18.cashIdr, 16_000_000);
  assert.ok(entrepreneur18.cashIdr > farmer18.cashIdr);

  // Enlistment logs include family background selection reaction
  const readyFarmer: CharacterState = {
    ...trainAllDrills(farmer18, 92),
    cashIdr: 10_000_000,
    stats: { health: 90, fitness: 90, discipline: 88, intellect: 86, mental: 80 },
  };
  const enlistRes = enlistTni(readyFarmer, 'AD', 'BINTARA', fixedRng(0.2));
  assert.equal(enlistRes.accepted, true);
  const farmerSpec = FAMILY_BACKGROUNDS.find((b) => b.id === 'PRASEJAHTERA')!;
  assert.ok(enlistRes.message.includes('kebanggaan seluruh kampung'));
  assert.ok(farmerSpec.selectionReaction.length > 10);
});

test('Flaws sync dynamic glasses, reduce starting health, trigger Matra warnings, and apply Tulang Punggung upkeep', () => {
  const minusMataAu = analyzeStarterBuild({
    background: 'PEKERJA',
    birthPlace: 'Bandung',
    dreamMatra: 'AU',
    pointTraits: ['OTAK_TAKTIS', 'DISIPLIN_BESI'],
    pointFlaws: ['MINUS_MATA'],
    difficulty: 'REGULER',
    startMode: 'FAST_TRACK_18',
  });
  assert.equal(minusMataAu.fitLabel, 'Berisiko');
  assert.ok(minusMataAu.warnings.some((w) => w.includes('Minus Mata') && w.includes('TNI AU')));

  const asthmaticChar = createInitialCharacter({
    background: 'PEKERJA',
    birthPlace: 'Surabaya',
    pointBuyTraits: ['ATLETIS_ALAMI', 'OTAK_TAKTIS'],
    pointBuyFlaws: ['ASMA_RINGAN'],
    usePointBuy: true,
    startMode: 'FULL_0',
    rng: fixedRng(0.5),
  });
  const healthyChar = createInitialCharacter({
    background: 'PEKERJA',
    birthPlace: 'Surabaya',
    pointBuyTraits: ['ATLETIS_ALAMI', 'OTAK_TAKTIS'],
    pointBuyFlaws: [],
    usePointBuy: true,
    startMode: 'FULL_0',
    rng: fixedRng(0.5),
  });
  assert.ok(asthmaticChar.stats.health < healthyChar.stats.health);

  const glassesChar = createInitialCharacter({
    pointBuyTraits: ['OTAK_TAKTIS'],
    pointBuyFlaws: ['MINUS_MATA', 'TULANG_PUNGGUNG'],
    usePointBuy: true,
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.5),
  });
  assert.equal(glassesChar.avatarConfig?.glasses, true);

  // Advancing 1 year at age 18+ deducts Tulang Punggung upkeep (Rp 1.800.000)
  const cashBefore = glassesChar.cashIdr;
  const aged = advanceYear({ ...glassesChar, cashIdr: 10_000_000 }, fixedRng(0.9), {
    suppressRandomEvents: true,
  });
  assert.ok(aged.logs.some((l) => l.text.includes('Tulang Punggung Keluarga')));
  assert.ok(aged.cashIdr < 10_000_000 + 3_500_000);
  assert.ok(cashBefore > 0);
});

test('Hardcore mode tightens TNI selection, doubles operation risk, and grants 2x Dynasty Score', () => {
  const baseOpts = {
    background: 'PRAJURIT' as const,
    birthPlace: 'Surabaya',
    pointBuyTraits: ['ATLETIS_ALAMI', 'OTAK_TAKTIS'] as const,
    pointBuyFlaws: [],
    usePointBuy: true,
    startMode: 'FAST_TRACK_18' as const,
    rng: fixedRng(0.5),
  };

  const regulerChar = createInitialCharacter({
    ...baseOpts,
    pointBuyTraits: [...baseOpts.pointBuyTraits],
    difficulty: 'REGULER',
  });
  const hardcoreChar = createInitialCharacter({
    ...baseOpts,
    pointBuyTraits: [...baseOpts.pointBuyTraits],
    difficulty: 'HARDCORE',
  });

  // Hardcore raises Pantukhir passing threshold by +5
  const regPantukhir = evaluatePantukhir(regulerChar, 'BINTARA', 4, 5, 'AL');
  const hcPantukhir = evaluatePantukhir(hardcoreChar, 'BINTARA', 4, 5, 'AL');
  assert.equal(hcPantukhir.passingScore, regPantukhir.passingScore + 5);

  // Hardcore tightens Stage 1 minimum requirements
  const borderlineState: CharacterState = {
    ...trainAllDrills(hardcoreChar, 80),
    cashIdr: 10_000_000,
    stats: { health: 75, fitness: 75, discipline: 70, intellect: 65, mental: 70 }, // passes Reguler Bintara (70/70/65/60) but fails Hardcore (+4)
  };
  assert.equal(evaluateSelectionStage1({ ...borderlineState, difficulty: 'REGULER' }, 'BINTARA').passed, true);
  assert.equal(evaluateSelectionStage1(borderlineState, 'BINTARA').passed, false);

  // Hardcore doubles Special Assignment failure risk & operation chain failure odds
  const officerReg: CharacterState = {
    ...regulerChar,
    track: 'PERWIRA',
    matra: 'AD',
    rankOrder: 14,
    stats: { health: 85, fitness: 75, discipline: 80, intellect: 80, mental: 75 },
  };
  const officerHc: CharacterState = { ...officerReg, difficulty: 'HARDCORE' };
  const spec = SPECIAL_ASSIGNMENTS_CATALOG[1];
  const riskReg = calculateSpecialAssignmentRisk(officerReg, spec, 'seimbang');
  const riskHc = calculateSpecialAssignmentRisk(officerHc, spec, 'seimbang');
  assert.ok(riskHc.failureProbPct >= Math.min(92, riskReg.failureProbPct * 2 - 2));

  const choice = OPERATION_STAGE_SCENARIOS[0].choices[0];
  const oddsReg = computeOperationChoiceOdds(officerReg, choice, 'seimbang');
  const oddsHc = computeOperationChoiceOdds(officerHc, choice, 'seimbang');
  assert.ok(100 - oddsHc > 100 - oddsReg);

  // Hardcore doubles Dynasty Score
  const scoreReg = computeDynastyScore(officerReg);
  const scoreHc = computeDynastyScore(officerHc);
  assert.equal(scoreHc, scoreReg * 2);

  const ancHc = buildAncestorRecord(officerHc);
  assert.equal(ancHc.difficulty, 'HARDCORE');
  assert.equal(ancHc.dynastyScore, scoreHc);
});
