import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceYear,
  applyTrainingResult,
  buildAncestorRecord,
  buyAsset,
  checkPromotionEligibility,
  createInitialCharacter,
  enlistTni,
  evaluateSelectionStage1,
  performLifeAction,
  regenerateAsHeir,
} from './engine';
import {
  buildTerrorCell,
  canAccessTerrorTier,
  changeFamilyIdentitySurname,
  checkCoupEligibility,
  computeCoupSuccessProbability,
  confirmPrisonVerdict,
  COUP_STAGES,
  executeCoupAttempt,
  formOrExpandSyndicate,
  getCommanderAllianceCount,
  getHeatLevel,
  getHeatStatusInfo,
  getMinimumHeatFloor,
  handleDeathPenaltyAction,
  inheritUndergroundNetwork,
  isBankMonitored,
  isLaunderingEligibleAsset,
  isPromotionFrozenByHeat,
  launderMoneyThroughAsset,
  paySyndicateHenchmen,
  performPrisonActivity,
  recruitEliteLoyalist,
  resolveAmbushAction,
  resolveTrialDefense,
  runBuzzerOperation,
  runIllegalBackingOrCorruption,
  runSabotageOperation,
  runSyndicateOperation,
} from './shadow';
import type { CharacterState } from './types';

const fixedRng = (val = 0.2) => () => val;

function makeAdultSoldier(overrides: Partial<CharacterState> = {}): CharacterState {
  let s = createInitialCharacter({
    firstName: 'Bagas',
    familyName: 'Wijaya',
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.2),
  });
  s = {
    ...s,
    yearlyTrainingCount: 0,
    yearlyActionsUsed: 0,
    cashIdr: 500_000_000,
    stats: { health: 92, fitness: 90, discipline: 88, intellect: 88, mental: 85 },
  };
  s = applyTrainingResult(s, { type: 'pushup', score: 92, grade: 'A', detailText: 'OK' });
  s = applyTrainingResult(s, { type: 'lari', score: 92, grade: 'A', detailText: 'OK' });
  s = applyTrainingResult(s, { type: 'halang_rintang', score: 92, grade: 'A', detailText: 'OK' });
  s = { ...s, yearlyTrainingCount: 0, yearlyActionsUsed: 0 };
  s = applyTrainingResult(s, { type: 'menembak', score: 92, grade: 'A', detailText: 'OK' });
  s = applyTrainingResult(s, { type: 'senjata', score: 92, grade: 'A', detailText: 'OK' });

  const enlisted = enlistTni(s, 'AD', 'PERWIRA', fixedRng(0.2), 'Infanteri');
  assert.equal(enlisted.accepted, true);
  return {
    ...enlisted.state,
    yearlyActionsUsed: 0,
    yearsInCurrentRank: 4,
    meritPoints: 500,
    reputation: 70,
    ...overrides,
  };
}

test('Radar Intelijen: 50%+ freezes promotion, Money Laundering converts Dana Gelap -> Kas Bersih & lowers Heat, 100% triggers Penyergapan OTT', () => {
  let state = makeAdultSoldier({ cashIdr: 300_000_000 });
  assert.equal(checkPromotionEligibility(state).eligible, true);
  assert.equal(isBankMonitored(state), false);

  // Tier 1 Buzzer targeting rival drops rival standing, increases Heat & earns Dana Gelap
  const rivalId = state.rivals![0].id;
  const rivalBefore = state.rivals![0].closeness;
  const buzzerRes = runBuzzerOperation(state, rivalId, fixedRng(0.2));
  assert.equal(buzzerRes.ok, true);
  assert.ok(getHeatLevel(buzzerRes.state) >= 10);
  assert.ok((buzzerRes.state.dirtyCashIdr ?? 0) > 0);
  assert.ok(buzzerRes.state.rivals![0].closeness < rivalBefore);
  state = buzzerRes.state;

  // Illegal backing pushes Heat >= 50% -> Bank monitored & Promotion frozen
  while (getHeatLevel(state) < 50) {
    const corr = runIllegalBackingOrCorruption(state, fixedRng(0.2));
    assert.equal(corr.ok, true);
    state = corr.state;
  }
  assert.ok(getHeatLevel(state) >= 50);
  assert.equal(isBankMonitored(state), true);
  assert.equal(isPromotionFrozenByHeat(state), true);
  assert.equal(getHeatStatusInfo(state).promotionFrozen, true);

  const promoBlocked = checkPromotionEligibility(state);
  assert.equal(promoBlocked.eligible, false);
  assert.ok(promoBlocked.reasons.some((r) => r.includes('Radar Intelijen')));

  // Buy legal business ('kios_waralaba') & launder Dana Gelap -> Kas Bersih and drop Heat < 50%
  const bought = buyAsset(state, 'kios_waralaba', fixedRng(0.2));
  assert.equal(bought.ok, true);
  const bizAsset = bought.state.assets[0];
  assert.equal(isLaunderingEligibleAsset(bizAsset), true);
  state = bought.state;

  const cashBeforeLaunder = state.cashIdr;
  const dirtyBeforeLaunder = state.dirtyCashIdr ?? 0;
  while (getHeatLevel(state) >= 50) {
    const launderRes = launderMoneyThroughAsset(state, bizAsset.id, 60_000_000, fixedRng(0.2));
    assert.equal(launderRes.ok, true);
    assert.ok(launderRes.heatReduced > 0);
    state = launderRes.state;
  }
  assert.ok(state.cashIdr > cashBeforeLaunder);
  assert.ok((state.dirtyCashIdr ?? 0) < dirtyBeforeLaunder);
  assert.equal(isBankMonitored(state), false);
  assert.equal(checkPromotionEligibility(state).eligible, true);

  // Pushing Heat to 100% triggers Penyergapan OTT phase AMBUSH by POM TNI
  while (!state.pendingTrial) {
    const corr = runIllegalBackingOrCorruption(state, fixedRng(0.2));
    assert.equal(corr.ok, true);
    state = corr.state;
  }
  assert.equal(getHeatLevel(state), 100);
  assert.equal(state.pendingTrial.agency, 'POM TNI');
  assert.equal(state.pendingTrial.phase, 'AMBUSH');

  // Burning evidence succeeds with high intellect, then moves to TRIAL
  const burned = resolveAmbushAction(state, 'burn_evidence', fixedRng(0.2));
  assert.equal(burned.ok, true);
  assert.equal(burned.state.pendingTrial?.phase, 'TRIAL');
  assert.equal(burned.state.pendingTrial?.evidenceBurned, true);
});

test('Tier 2 Syndicate & Kartel loyalty < 40% triggers whistleblower betrayal OTT', () => {
  let state = makeAdultSoldier({ cashIdr: 200_000_000 });
  const formRes = formOrExpandSyndicate(state, fixedRng(0.2));
  assert.equal(formRes.ok, true);
  assert.equal(formRes.state.syndicateSize, 1);
  state = formRes.state;

  const opRes = runSyndicateOperation(state, fixedRng(0.2));
  assert.equal(opRes.ok, true);
  assert.ok((opRes.state.dirtyCashIdr ?? 0) > 0);
  state = opRes.state;

  const payRes = paySyndicateHenchmen(state, fixedRng(0.2));
  assert.equal(payRes.ok, true);
  assert.ok((payRes.state.syndicateLoyalty ?? 0) > (state.syndicateLoyalty ?? 0));

  // Unpaid syndicate with loyalty < 40% -> annual betrayal triggers OTT
  const disloyalState: CharacterState = {
    ...state,
    syndicateUpkeepPaidThisYear: false,
    syndicateUnpaidYears: 1,
    syndicateLoyalty: 35,
  };
  const nextYr = advanceYear(disloyalState, fixedRng(0.1), { suppressRandomEvents: true });
  assert.ok(nextYr.pendingTrial !== null);
  assert.equal(nextYr.heat, 100);
  assert.ok(nextYr.pendingTrial?.chargeTitle.includes('Whistleblower'));
});

test('Tier 3 Separatis / Teroris unlocks at Mental < 25 or PTDH, locks Radar Intelijen min 65%, and Special Forces Gunfight triggers ambush', () => {
  const borderMental = makeAdultSoldier({ stats: { health: 90, fitness: 85, discipline: 85, intellect: 85, mental: 26 } });
  assert.equal(canAccessTerrorTier(borderMental), false);

  const brokenPtdh = makeAdultSoldier({
    ptdh: true,
    track: 'SIPIL',
    rankOrder: -1,
    cashIdr: 500_000_000,
    stats: { health: 90, fitness: 85, discipline: 60, intellect: 85, mental: 22 },
  });
  assert.equal(canAccessTerrorTier(brokenPtdh), true);

  const cellRes = buildTerrorCell(brokenPtdh, fixedRng(0.9));
  assert.equal(cellRes.ok, true);
  assert.equal(cellRes.state.terrorCellsCount, 1);
  // Heat locked >= 65%!
  assert.equal(getMinimumHeatFloor(cellRes.state), 65);
  assert.ok(getHeatLevel(cellRes.state) >= 65);

  // Even laundering cannot drop Heat below 65% while terror cells remain active
  const withBiz = buyAsset({ ...cellRes.state, dirtyCashIdr: 100_000_000 }, 'kios_waralaba', fixedRng(0.2)).state;
  const laundered = launderMoneyThroughAsset(withBiz, withBiz.assets[0].id, 60_000_000, fixedRng(0.2)).state;
  assert.equal(getHeatLevel(laundered), 65);

  // Sabotage armed gunfight raid capture
  let seqIdx = 0;
  const captureRng = () => {
    const seq = [0.05, 0.5, 0.5];
    return seq[seqIdx++ % seq.length];
  };
  const sabRes = runSabotageOperation({ ...cellRes.state, heat: 70 }, captureRng);
  assert.equal(sabRes.ok, true);
  assert.equal(sabRes.manhuntTriggered, true);
  assert.equal(sabRes.ottTriggered, true);
  assert.equal(sabRes.state.pendingTrial?.agency, 'Densus 88');
  assert.equal(sabRes.state.pendingTrial?.phase, 'AMBUSH');
});

test('Tier 4 Makar & Kudeta: enforces Kolonel/Brigjen+ & Kas > Rp 10 Miliar & 3 Relasi Komandan > 85%, succeeds -> Junta, fails -> Penyergapan Makar', () => {
  const mayorChar = makeAdultSoldier({ rankOrder: 15, cashIdr: 12_000_000_000 });
  assert.equal(checkCoupEligibility(mayorChar).eligible, false);

  let kolonelChar = makeAdultSoldier({ rankOrder: 17, cashIdr: 12_000_000_000 });
  for (let i = 0; i < 3; i++) {
    const rec = recruitEliteLoyalist(kolonelChar, fixedRng(0.2));
    assert.equal(rec.ok, true);
    kolonelChar = rec.state;
  }
  assert.ok(getCommanderAllianceCount(kolonelChar) >= 3);
  assert.equal(checkCoupEligibility(kolonelChar).eligible, true);

  const choices = COUP_STAGES.map((s) => s.choices[0].id);
  const prob = computeCoupSuccessProbability(kolonelChar, choices);
  assert.ok(prob >= 0.12 && prob <= 0.38);

  const wonCoup = executeCoupAttempt(kolonelChar, choices, fixedRng(0.05));
  assert.equal(wonCoup.ok, true);
  assert.equal(wonCoup.success, true);
  assert.equal(wonCoup.state.isJuntaLeader, true);
  assert.equal(wonCoup.state.appointment, 'Pemimpin Junta Militer');

  const lostCoup = executeCoupAttempt(kolonelChar, choices, fixedRng(0.95));
  assert.equal(lostCoup.ok, true);
  assert.equal(lostCoup.success, false);
  assert.ok(lostCoup.state.pendingTrial !== null);
  assert.equal(lostCoup.state.pendingTrial?.phase, 'AMBUSH');
  assert.equal(lostCoup.state.pendingTrial?.crimeTier, 4);
  assert.equal(lostCoup.state.pendingTrial?.agency, 'POM TNI');
});

test('Penyergapan -> Mahkamah -> Mode Penjara (Olahraga Sel, Koneksi Napi, Justice Collaborator retaliation) & Eksekusi 1 Tahun Grasi', () => {
  // 1. Ambush -> Surrender -> Justice Collaborator -> Prison with cell_workout + JC assassination risk
  let ottChar = makeAdultSoldier({ heat: 100, cashIdr: 300_000_000 });
  while (!ottChar.pendingTrial) {
    ottChar = runIllegalBackingOrCorruption(ottChar, fixedRng(0.2)).state;
  }
  const surrendered = resolveAmbushAction(ottChar, 'surrender', fixedRng(0.2)).state;
  assert.equal(surrendered.pendingTrial?.phase, 'TRIAL');

  const jcTrial = resolveTrialDefense(surrendered, 'whistleblower', fixedRng(0.5)).state;
  assert.equal(jcTrial.pendingTrial?.verdict?.type, 'PRISON_TERM');

  const jailed = confirmPrisonVerdict(jcTrial, fixedRng(0.5)).state;
  assert.equal(jailed.ptdh, true);
  assert.equal(jailed.prisonState?.isJusticeCollaboratorTarget, true);

  // Cell workout boosts fitness safely when rng >= 0.16
  const fitSoldier = { ...jailed, stats: { ...jailed.stats, fitness: 70 } };
  const workedOut = performPrisonActivity(fitSoldier, 'cell_workout', fixedRng(0.5));
  assert.equal(workedOut.ok, true);
  assert.ok(workedOut.state.stats.fitness > 70);

  // Justice Collaborator assassinated when rng < 0.16
  const killedInCell = performPrisonActivity(jailed, 'inmate_network', fixedRng(0.05));
  assert.equal(killedInCell.died, true);
  assert.equal(killedInCell.state.alive, false);
  assert.ok(killedInCell.state.causeOfDeath?.includes('Justice Collaborator'));

  // 2. Armed resistance during Ambush can escape as Buronan DPO
  const escapedAmbush = resolveAmbushAction(ottChar, 'resist_armed', fixedRng(0.45));
  assert.equal(escapedAmbush.escaped, true);
  assert.equal(escapedAmbush.state.pendingTrial, null);
  assert.ok(escapedAmbush.state.traits.includes('Buronan DPO'));

  // 3. Tier 4 Makar -> DEATH_PENALTY -> 1 year clemency denied -> FIRING_SQUAD narrative -> Last Will & Execution
  const makarTrial: CharacterState = {
    ...makeAdultSoldier({ rankOrder: 17 }),
    pendingTrial: {
      agency: 'POM TNI',
      chargeTitle: 'Makar',
      chargeSummary: 'Makar',
      crimeTier: 4,
      evidenceHeat: 100,
      phase: 'TRIAL',
    },
  };
  const deathVerdict = resolveTrialDefense(makarTrial, 'confess', fixedRng(0.9)).state;
  assert.equal(deathVerdict.pendingTrial?.verdict?.type, 'DEATH_PENALTY');
  assert.equal(deathVerdict.pendingTrial?.phase, 'DEATH_ROW_CLEMENCY');
  assert.equal(deathVerdict.pendingTrial?.verdict?.clemencyYearsLeft, 1);

  const clemencyDenied = handleDeathPenaltyAction(deathVerdict, 'request_clemency', '', fixedRng(0.95));
  assert.equal(clemencyDenied.ok, true);
  assert.equal(clemencyDenied.clemencyGranted, false);
  assert.equal(clemencyDenied.state.pendingTrial?.phase, 'FIRING_SQUAD');

  const executed = handleDeathPenaltyAction(
    clemencyDenied.state,
    'execute_verdict',
    'Maafkan ayah, jaga nama baik keluarga.',
    fixedRng(0.2)
  );
  assert.equal(executed.ok, true);
  assert.equal(executed.state.alive, false);
  assert.ok(executed.state.causeOfDeath?.includes('Regu Tembak'));
  assert.equal(executed.state.lastWillText, 'Maafkan ayah, jaga nama baik keluarga.');
});

test('Dynasty Stigma: executed/jailed parent marks Ancestor disgraced, gives heir Catatan Keluarga Kelam failing Litpers, cleared by Ganti Marga or Inherit Underground', () => {
  let parent = makeAdultSoldier({ cashIdr: 200_000_000 });
  parent = performLifeAction(parent, 'find_partner', fixedRng(0.2)).state;
  parent = performLifeAction(parent, 'have_child', fixedRng(0.2)).state;
  const child = parent.family.find((f) => f.relation === 'Anak')!;

  const executedParent: CharacterState = {
    ...parent,
    alive: false,
    ptdh: true,
    syndicateSize: 2,
    criminalRecordTier: 4,
    causeOfDeath: 'Dieksekusi Regu Tembak atas vonis Makar.',
  };

  const ancRecord = buildAncestorRecord(executedParent);
  assert.equal(ancRecord.disgraced, true);
  assert.ok(ancRecord.verdictLabel?.includes('Hukuman Mati'));

  const heir = regenerateAsHeir(executedParent, child.id, fixedRng(0.2));
  assert.ok(heir.traits.includes('Catatan Keluarga Kelam'));
  assert.ok((heir.inheritedUndergroundLevel ?? 0) >= 2);

  // Train & age heir to 18 with top stats -> STILL fails TNI selection at Stage Litpers!
  let adultHeir: CharacterState = {
    ...heir,
    age: 18,
    schoolTrack: 'SMA_IPA',
    schoolGradeAvg: 95,
    cashIdr: 120_000_000,
    stats: { health: 95, fitness: 95, discipline: 95, intellect: 95, mental: 95 },
  };
  adultHeir = applyTrainingResult(adultHeir, { type: 'pushup', score: 95, grade: 'A', detailText: 'OK' });
  adultHeir = applyTrainingResult(adultHeir, { type: 'lari', score: 95, grade: 'A', detailText: 'OK' });
  adultHeir = applyTrainingResult(adultHeir, { type: 'halang_rintang', score: 95, grade: 'A', detailText: 'OK' });
  adultHeir = { ...adultHeir, yearlyTrainingCount: 0, yearlyActionsUsed: 0 };
  adultHeir = applyTrainingResult(adultHeir, { type: 'menembak', score: 95, grade: 'A', detailText: 'OK' });
  adultHeir = applyTrainingResult(adultHeir, { type: 'senjata', score: 95, grade: 'A', detailText: 'OK' });

  const stage1Check = evaluateSelectionStage1(adultHeir, 'PERWIRA');
  assert.equal(stage1Check.passed, false);
  assert.equal(stage1Check.failedStage, 'Litpers');

  // Option A: Inherit underground network
  const darkHeir = inheritUndergroundNetwork(adultHeir, fixedRng(0.2));
  assert.equal(darkHeir.ok, true);
  assert.equal(darkHeir.state.syndicateJoined, true);
  assert.ok((darkHeir.state.syndicateSize ?? 0) >= 2);

  // Option B: Ganti Marga Identitas removes Catatan Keluarga Kelam -> passes Litpers!
  const renamedHeir = changeFamilyIdentitySurname(adultHeir, 'Kartawijaya', fixedRng(0.2));
  assert.equal(renamedHeir.ok, true);
  assert.equal(renamedHeir.state.familyName, 'Kartawijaya');
  assert.equal(renamedHeir.state.traits.includes('Catatan Keluarga Kelam'), false);
  assert.equal(evaluateSelectionStage1(renamedHeir.state, 'PERWIRA').passed, true);
});
