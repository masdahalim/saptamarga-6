import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceYear,
  applyEventChoice,
  applyTrainingResult,
  buildAncestorRecord,
  buyAsset,
  calculateSpecialAssignmentRisk,
  changeKorps,
  checkPromotionEligibility,
  clearSkckRecord,
  computeBirthPreviewStats,
  computeCompositeSamapta,
  createInitialCharacter,
  doHobby,
  enlistTni,
  evaluatePantukhir,
  evaluateSelectionStage1,
  executeSpecialAssignment,
  getPsikotesQuestionsForPath,
  interactWithFamilyMember,
  joinClub,
  performLifeAction,
  performUnitDuty,
  promoteRank,
  recordFailedEnlistmentAttempt,
  regenerateAsHeir,
  rehabilitateMilitaryRecord,
  requestEarlyRetirement,
  selectSchoolTrack,
  sellAsset,
  sparWithRival,
  startDeployment,
  takeDrivingLicenseTest,
  takeMilitaryCourse,
  validateParentDemographics,
} from './engine';
import { LIFE_EVENTS } from './events';
import {
  buildDossierCardSummary,
  claimRetentionMission,
  computeOperationChoiceOdds,
  createInitialRetentionProgress,
  OPERATION_STAGE_SCENARIOS,
  resolveOperationChainOutcome,
} from './retention';
import {
  ACTION_QUOTA_COSTS,
  SPECIAL_ASSIGNMENTS_CATALOG,
  UNIT_DUTIES_CATALOG,
} from './selection';
import type { CharacterState } from './types';

const fixedRng = (val = 0.2) => () => val;

function trainAllDrills(state: CharacterState, score = 92): CharacterState {
  let s = { ...state, yearlyTrainingCount: 0, yearlyActionsUsed: 0 };
  s = applyTrainingResult(s, { type: 'pushup', score, grade: 'A', detailText: 'Pushup A' });
  s = applyTrainingResult(s, { type: 'lari', score, grade: 'A', detailText: 'Lari A' });
  s = applyTrainingResult(s, { type: 'halang_rintang', score, grade: 'A', detailText: 'HR A' });
  s = { ...s, yearlyTrainingCount: 0, yearlyActionsUsed: 0 };
  s = applyTrainingResult(s, { type: 'menembak', score, grade: 'A', detailText: 'Tembak A' });
  s = applyTrainingResult(s, { type: 'senjata', score, grade: 'A', detailText: 'SS2 A' });
  return s;
}

test('complex start customization applies background, talent, and physical trait', () => {
  const richChar = createInitialCharacter({
    firstName: 'Bima',
    familyName: 'Prabowo',
    gender: 'L',
    birthPlace: 'Surabaya',
    background: 'ELIT',
    talent: 'TAKTIS',
    physicalTrait: 'MATA_ELANG',
    dreamMatra: 'AU',
    rng: fixedRng(0.3),
  });

  assert.equal(richChar.age, 0);
  assert.equal(richChar.cashIdr, 0);
  assert.equal(richChar.background, 'ELIT');
  assert.equal(richChar.talent, 'TAKTIS');
  assert.equal(richChar.physicalTrait, 'MATA_ELANG');
  assert.equal(richChar.dreamMatra, 'AU');

  // Pocket money begins upon entering SD at age 6
  let schoolChar = richChar;
  for (let i = 0; i < 6; i++) {
    schoolChar = advanceYear(schoolChar, fixedRng(0.9));
  }
  assert.equal(schoolChar.age, 6);
  assert.ok(schoolChar.cashIdr > 0);

  const soldierKid = createInitialCharacter({
    background: 'PRAJURIT',
    talent: 'DISIPLIN_BESI',
    physicalTrait: 'POSTUR_PRIMA',
    rng: fixedRng(0.3),
  });
  assert.ok(soldierKid.stats.discipline > richChar.stats.discipline);
});

test('character starts at age 0 as Warga Sipil and progresses through school milestones', () => {
  let state = createInitialCharacter({
    firstName: 'Satria',
    familyName: 'Wijaya',
    gender: 'L',
    birthPlace: 'Magelang',
    rng: fixedRng(0.3),
  });

  // Without study focus in routine, idle school years decay schoolGradeAvg from 66
  state = {
    ...state,
    weeklyRoutine: { physicalPct: 30, studyStaffPct: 10, businessPct: 15, familyPct: 20, restPct: 25 },
  };
  for (let i = 0; i < 18; i++) {
    state = advanceYear(state, fixedRng(0.9));
  }

  assert.equal(state.age, 18);
  assert.equal(state.educationLevel, 'SMA');
  assert.equal(state.alive, true);
  assert.ok(state.schoolGradeAvg < 66);
});

test('composite Samapta requires multiple disciplines and enforces overtraining cap', () => {
  let state = createInitialCharacter({ rng: fixedRng(0.4) });
  for (let i = 0; i < 18; i++) {
    state = advanceYear(state, fixedRng(0.9));
  }
  const fatigueBefore = state.fatigue ?? 0;
  // Doing only 1 drill yields <= 22 Samapta (cannot reach 58+ with 1 drill!)
  state = applyTrainingResult(state, {
    type: 'pushup',
    score: 96,
    grade: 'A',
    detailText: '24 repetisi',
  });
  assert.ok(state.samaptaScore <= 22);
  assert.ok((state.fatigue ?? 0) > fatigueBefore);

  // 2nd & 3rd drills increase composite score
  state = applyTrainingResult(state, {
    type: 'lari',
    score: 92,
    grade: 'A',
    detailText: '3100m',
  });
  state = applyTrainingResult(state, {
    type: 'menembak',
    score: 90,
    grade: 'A',
    detailText: '90 poin',
  });
  assert.ok(state.samaptaScore >= 60);

  // 4th drill in the same year triggers overtraining injury (-10 health)
  const healthBefore = state.stats.health;
  state = applyTrainingResult(state, {
    type: 'senjata',
    score: 95,
    grade: 'A',
    detailText: '11 detik',
  });
  assert.equal(state.stats.health, Math.max(0, healthBefore - 10));
});

test('multi-stage enlistment enforces Rapor, multi-drill Samapta, SKCK, annual quota, and 4-year Akademi tenure', () => {
  let state = createInitialCharacter({
    firstName: 'Bagas',
    familyName: 'Kusuma',
    rng: fixedRng(0.5),
  });

  assert.equal(evaluateSelectionStage1(state, 'TAMTAMA').passed, false);

  for (let i = 0; i < 18; i++) {
    state = advanceYear(state, fixedRng(0.9));
  }

  // Dirty SKCK & low grade fail Perwira Stage 1; clean SKCK + trained drills + grade >= 82 pass
  const dirtyState: CharacterState = {
    ...trainAllDrills(state, 92),
    skckClean: false,
    schoolGradeAvg: 86,
    cashIdr: 5_000_000,
    stats: { health: 88, fitness: 85, discipline: 84, intellect: 88, mental: 80 },
  };
  assert.equal(evaluateSelectionStage1(dirtyState, 'PERWIRA').passed, false);
  assert.equal(evaluateSelectionStage1(dirtyState, 'TAMTAMA').passed, true);

  const cleaned = clearSkckRecord(dirtyState, fixedRng(0.2));
  assert.equal(cleaned.ok, true);
  assert.equal(cleaned.state.skckClean, true);

  // Psikotes question counts differ by path (4 vs 5 vs 6)
  assert.equal(getPsikotesQuestionsForPath('TAMTAMA').length, 4);
  assert.equal(getPsikotesQuestionsForPath('BINTARA').length, 5);
  assert.equal(getPsikotesQuestionsForPath('PERWIRA').length, 6);

  // Failing enlistment locks annual quota until next year
  const failedAttempt = recordFailedEnlistmentAttempt(cleaned.state, 'PERWIRA', 'Nilai kurang');
  assert.equal(failedAttempt.enlistmentAttemptedThisYear, true);
  assert.equal(evaluateSelectionStage1(failedAttempt, 'PERWIRA').passed, false);

  // Advancing 1 year clears annual quota lock (age 19)
  const nextYearReady = {
    ...trainAllDrills(advanceYear(failedAttempt, fixedRng(0.9)), 92),
    cashIdr: 10_000_000,
  };
  assert.equal(nextYearReady.enlistmentAttemptedThisYear, false);

  const pantukhir = evaluatePantukhir(nextYearReady, 'PERWIRA', 6, 6);
  assert.equal(pantukhir.passed, true);

  // Akademi TNI commissioning takes 4 years (19 -> 23)
  const enlisted = enlistTni(nextYearReady, 'AL', 'PERWIRA', fixedRng(0.2), 'Kopaska');
  assert.equal(enlisted.accepted, true);
  assert.equal(enlisted.state.age, 23);
  assert.equal(enlisted.state.matra, 'AL');
  assert.equal(enlisted.state.korps, 'Kopaska');
  assert.equal(enlisted.state.rankOrder, 12); // Letda
  assert.equal(enlisted.state.appointment, 'Perwira Divisi KRI');
});

test('rank promotion checks tenure, Samapta, merit, service infractions, Sesko/Lemhannas gates, and Wanjakti quota', () => {
  let state = createInitialCharacter({ firstName: 'Raka', familyName: 'Santoso', rng: fixedRng(0.4) });
  for (let i = 0; i < 18; i++) state = advanceYear(state, fixedRng(0.9));

  state = trainAllDrills(
    {
      ...state,
      schoolGradeAvg: 75,
      cashIdr: 5_000_000,
      stats: { health: 90, fitness: 85, discipline: 85, intellect: 80, mental: 80 },
    },
    90
  );
  state = enlistTni(state, 'AD', 'TAMTAMA', fixedRng(0.2), 'Kopassus').state; // Prada (order 0)

  assert.equal(checkPromotionEligibility(state).eligible, false);

  // Prada minYearsInRank is 3 years
  state = advanceYear(state, fixedRng(0.9));
  state = advanceYear(state, fixedRng(0.9));
  assert.equal(checkPromotionEligibility(state).eligible, false);

  state = advanceYear(state, fixedRng(0.9));
  // Re-sharpen Samapta + earn Grade A merit (+3) -> now has 2+ yrs + merit >= 18 + Samapta >= 60
  state = trainAllDrills(state, 92);
  state = { ...state, meritPoints: Math.max(state.meritPoints, 20) };
  assert.equal(checkPromotionEligibility(state).eligible, true);

  // Active service infraction freezes promotion until rehabilitated
  const tarnished = { ...state, serviceInfractions: 1, cashIdr: 5_000_000 };
  assert.equal(checkPromotionEligibility(tarnished).eligible, false);
  const rehab = rehabilitateMilitaryRecord(tarnished, fixedRng(0.2));
  assert.equal(rehab.ok, true);
  assert.equal(rehab.state.serviceInfractions, 0);

  const promo = promoteRank(rehab.state);
  assert.equal(promo.promoted, true);
  assert.equal(promo.state.rankOrder, 1);
  assert.equal(promo.state.appointment, 'Penembak Senapan / Radio');
  assert.equal(promo.state.yearsInCurrentRank, 0);

  // Verify Kapten -> Mayor (order 14 -> 15) requires Sesko TNI & Wanjakti RNG check
  const kaptenState: CharacterState = trainAllDrills(
    {
      ...state,
      track: 'PERWIRA',
      rankOrder: 14,
      yearsInCurrentRank: 4,
      meritPoints: 350,
      reputation: 70,
      certifications: ['Para Dasar', 'Bahasa Asing & Diplomasi'],
      stats: { health: 90, fitness: 88, discipline: 88, intellect: 88, mental: 88 },
      promotionAttemptedThisYear: false,
    },
    94
  );
  // Blocked without Sesko TNI
  assert.equal(checkPromotionEligibility(kaptenState).eligible, false);

  const withSesko: CharacterState = {
    ...kaptenState,
    certifications: [...kaptenState.certifications, 'Sesko TNI'],
  };
  assert.equal(checkPromotionEligibility(withSesko).eligible, true);

  // Unlucky Wanjakti roll (0.99 >= passOdds) defers promotion & sets promotionAttemptedThisYear
  const deferred = promoteRank(withSesko, fixedRng(0.99));
  assert.equal(deferred.promoted, false);
  assert.equal(deferred.state.promotionAttemptedThisYear, true);

  // Successful Wanjakti roll (0.2 < passOdds) promotes to Mayor
  const mayorPromo = promoteRank(withSesko, fixedRng(0.2));
  assert.equal(mayorPromo.promoted, true);
  assert.equal(mayorPromo.state.rankOrder, 15);
});

test('courses, korps mutation, assets, RSPAD rank subsidy, and family interactions work end-to-end', () => {
  let state = createInitialCharacter({
    background: 'ELIT',
    rng: fixedRng(0.3),
  });
  for (let i = 0; i < 18; i++) state = advanceYear(state, fixedRng(0.9));

  state = trainAllDrills(
    {
      ...state,
      cashIdr: 200_000_000,
      schoolGradeAvg: 88,
      stats: { health: 85, fitness: 85, discipline: 85, intellect: 88, mental: 80 },
    },
    92
  );
  const enlistedRes = enlistTni(state, 'AD', 'PERWIRA', fixedRng(0.2), 'Infanteri');
  assert.equal(enlistedRes.accepted, true);
  state = enlistedRes.state;

  // Perwira gets 100% RSPAD medical coverage (free)
  const cashBeforeMed = state.cashIdr;
  const medRes = performLifeAction(state, 'medical', fixedRng(0.2));
  assert.equal(medRes.ok, true);
  assert.equal(medRes.state.cashIdr, cashBeforeMed);
  state = medRes.state;

  // Course certification
  const courseRes = takeMilitaryCourse(state, 'Para Dasar', fixedRng(0.2));
  assert.equal(courseRes.ok, true);
  assert.ok(courseRes.state.certifications.includes('Para Dasar'));
  state = courseRes.state;

  // Mutasi korps
  const korpsRes = changeKorps(state, 'Kopassus', fixedRng(0.2));
  assert.equal(korpsRes.ok, true);
  assert.equal(korpsRes.state.korps, 'Kopassus');
  state = korpsRes.state;

  // Buy asset & earn passive annual income
  const buyRes = buyAsset(state, 'kebun_kopi', fixedRng(0.2));
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.state.assets.length, 1);
  const assetId = buyRes.state.assets[0].id;
  state = advanceYear(buyRes.state, fixedRng(0.9));
  assert.ok(state.assets[0].valueIdr > 150_000_000);

  const sellRes = sellAsset(state, assetId, fixedRng(0.2));
  assert.equal(sellRes.ok, true);
  assert.equal(sellRes.state.assets.length, 0);

  // Family 1-on-1 interaction
  const ayah = state.family.find((f) => f.relation === 'Ayah')!;
  const chatRes = interactWithFamilyMember(state, ayah.id, 'gift', fixedRng(0.2));
  assert.equal(chatRes.ok, true);
  const updatedAyah = chatRes.state.family.find((f) => f.id === ayah.id)!;
  assert.ok(updatedAyah.closeness >= ayah.closeness);
});

test('event choice updates stats, SKCK/military infraction if violated, and clears pending event', () => {
  let state = createInitialCharacter({ rng: fixedRng(0.2) });
  for (let i = 0; i < 8; i++) {
    state = advanceYear(state, fixedRng(0.9));
  }
  state = advanceYear(state, fixedRng(0.1));
  assert.ok(state.pendingEvent !== null);

  const firstChoiceId = state.pendingEvent.choices[0].id;
  const resolved = applyEventChoice(state, firstChoiceId, fixedRng(0.9));
  assert.equal(resolved.pendingEvent, null);
});

test('family marriage, childbirth, death, and regeneration to Generation 2 heir at age 0', () => {
  let state = createInitialCharacter({
    firstName: 'Darma',
    familyName: 'Mandala',
    rng: fixedRng(0.4),
  });
  for (let i = 0; i < 18; i++) state = advanceYear(state, fixedRng(0.9));

  state = trainAllDrills(
    {
      ...state,
      cashIdr: 100_000_000,
      schoolGradeAvg: 86,
      stats: { health: 90, fitness: 88, discipline: 88, intellect: 88, mental: 80 },
    },
    92
  );
  state = enlistTni(state, 'AU', 'PERWIRA', fixedRng(0.2)).state;

  state = performLifeAction(state, 'find_partner', fixedRng(0.2)).state;
  state = performLifeAction(state, 'marry', fixedRng(0.2)).state;
  state = performLifeAction(state, 'have_child', fixedRng(0.2)).state;

  const child = state.family.find((f) => f.relation === 'Anak');
  assert.ok(child);

  const mentorRes = interactWithFamilyMember(state, child.id, 'mentor', fixedRng(0.2));
  assert.equal(mentorRes.ok, true);
  state = mentorRes.state;

  const deceased: typeof state = {
    ...state,
    alive: false,
    age: 78,
    causeOfDeath: 'Wafat dengan tenang di usia senja.',
  };

  const gen2 = regenerateAsHeir(deceased, child.id, fixedRng(0.2));
  assert.equal(gen2.generation, 2);
  assert.equal(gen2.age, 0);
  assert.equal(gen2.familyName, 'Mandala');
  assert.equal(gen2.alive, true);
  assert.ok(gen2.cashIdr > 50_000_000);
  assert.ok(gen2.inheritedFromName?.includes('Darma Mandala'));
});

test('consecutive random events do not repeat back-to-back', () => {
  let state = createInitialCharacter({ rng: fixedRng(0.1) });
  for (let i = 0; i < 6; i++) {
    state = advanceYear(state, fixedRng(0.9));
  }
  state = advanceYear(state, fixedRng(0.1));
  const firstId = state.pendingEvent?.id;
  assert.ok(firstId);
  state = applyEventChoice(state, state.pendingEvent!.choices[0].id, fixedRng(0.9));

  state = advanceYear(state, fixedRng(0.1));
  const secondId = state.pendingEvent?.id;
  assert.ok(secondId);
  assert.notEqual(secondId, firstId);
});

test('V10 activities: school club passive growth, part-time, hobbies, SIM, charity, vacation, and multi-year deployment', () => {
  let state = createInitialCharacter({ background: 'PEKERJA', rng: fixedRng(0.3) });
  for (let i = 0; i < 12; i++) state = advanceYear(state, fixedRng(0.9));

  // Join Paskibra at age 12
  const clubRes = joinClub(state, 'PASKIBRA', fixedRng(0.2));
  assert.equal(clubRes.ok, true);
  assert.equal(clubRes.state.activeClub, 'PASKIBRA');
  assert.ok(clubRes.state.achievements.includes('ach_paskibra'));
  state = clubRes.state;

  // Advance to 17 & pass SIM test + part-time job + study + hobby
  for (let i = 0; i < 5; i++) state = advanceYear(state, fixedRng(0.9));
  state = performLifeAction(state, 'study', fixedRng(0.2)).state;
  state = performLifeAction(state, 'study', fixedRng(0.2)).state;
  const workRes = performLifeAction(state, 'part_time_work', fixedRng(0.2));
  assert.equal(workRes.ok, true);
  assert.ok(workRes.state.cashIdr > state.cashIdr);
  assert.ok((workRes.state.fatigue ?? 0) > (state.fatigue ?? 0));
  state = workRes.state;

  const simRes = takeDrivingLicenseTest(state, fixedRng(0.2));
  assert.equal(simRes.ok, true);
  assert.equal(simRes.state.hasDrivingLicense, true);
  assert.ok(simRes.state.achievements.includes('ach_sim'));
  state = simRes.state;

  // Catur hobby eases fatigue
  const fatigueBeforeHobby = state.fatigue ?? 0;
  const hobbyRes = doHobby(state, 'CATUR', fixedRng(0.2));
  assert.equal(hobbyRes.ok, true);
  assert.ok((hobbyRes.state.fatigue ?? 0) < fatigueBeforeHobby);
  state = hobbyRes.state;

  // Advance to 18 & test charity + 4-branch Samapta 90+ + Bintara + UN Garuda
  state = advanceYear(state, fixedRng(0.9));
  const charityRes = performLifeAction(state, 'charity', fixedRng(0.2));
  assert.equal(charityRes.ok, true);
  assert.ok(charityRes.state.reputation > state.reputation);
  state = charityRes.state;

  state = trainAllDrills(state, 92);
  assert.ok(computeCompositeSamapta(state.samaptaBreakdown) >= 90);
  assert.ok(state.achievements.includes('ach_samapta_90'));

  state = {
    ...state,
    cashIdr: 20_000_000,
    schoolGradeAvg: 80,
    stats: { health: 90, fitness: 88, discipline: 88, intellect: 80, mental: 85 },
  };
  state = enlistTni(state, 'AD', 'BINTARA', fixedRng(0.2), 'Infanteri').state;
  assert.ok(state.achievements.includes('ach_tni'));

  // Vacation lowers fatigue & improves all living family closeness
  const ayahBefore = state.family.find((f) => f.relation === 'Ayah')!.closeness;
  const fatigueBeforeVac = state.fatigue ?? 0;
  const vacRes = performLifeAction(state, 'vacation', fixedRng(0.2));
  assert.equal(vacRes.ok, true);
  assert.ok((vacRes.state.fatigue ?? 0) <= fatigueBeforeVac);
  state = vacRes.state;
  const ayahAfter = state.family.find((f) => f.relation === 'Ayah')!.closeness;
  assert.ok(ayahAfter > ayahBefore);

  // Start 2-year Kontingen Garuda PBB deployment
  const depRes = startDeployment(state, 'garuda_pbb', fixedRng(0.2));
  assert.equal(depRes.ok, true);
  assert.equal(depRes.state.activeDeployment?.yearsRemaining, 2);
  state = advanceYear(depRes.state, fixedRng(0.9));
  assert.equal(state.activeDeployment?.yearsRemaining, 1);
  state = advanceYear(state, fixedRng(0.9));
  assert.equal(state.activeDeployment, null);
  assert.ok(state.medals.includes('Satya Lencana Santi Dharma PBB'));
  assert.ok(state.achievements.includes('ach_un_peacekeeper'));
});

test('Penugasan Khusus scales failure probability from fitness & mental, awards high reputation/merit on success, and enforces high-risk penalties on failure', () => {
  let base = createInitialCharacter({ firstName: 'Gatot', familyName: 'Wibowo', rng: fixedRng(0.3) });
  for (let i = 0; i < 18; i++) base = advanceYear(base, fixedRng(0.9));

  const spec = SPECIAL_ASSIGNMENTS_CATALOG.find((a) => a.id === 'ops_pembebasan_sandera')!;

  // Civilian cannot take Special Assignment
  const civilianRisk = calculateSpecialAssignmentRisk(base, spec);
  assert.equal(civilianRisk.eligible, false);

  // Enlist as active TNI & elevate to Kopda (rankOrder 3)
  const readySoldier: CharacterState = {
    ...trainAllDrills(base, 92),
    track: 'TAMTAMA',
    matra: 'AD',
    korps: 'Kopassus',
    rankOrder: 3,
    reputation: 40,
    meritPoints: 30,
    cashIdr: 5_000_000,
    yearlyActionsUsed: 0,
    stats: { health: 90, fitness: 48, discipline: 80, intellect: 75, mental: 45 },
  };

  const weakRisk = calculateSpecialAssignmentRisk(readySoldier, spec);
  assert.equal(weakRisk.eligible, true);

  const eliteSoldier: CharacterState = {
    ...readySoldier,
    stats: { health: 92, fitness: 94, discipline: 90, intellect: 85, mental: 92 },
  };
  const strongRisk = calculateSpecialAssignmentRisk(eliteSoldier, spec);
  assert.equal(strongRisk.eligible, true);
  assert.ok(weakRisk.failureProb > strongRisk.failureProb);
  assert.ok(strongRisk.failureProbPct >= 8 && strongRisk.failureProbPct <= 90);

  // Low health (< 45) blocks assignment
  const injuredSoldier: CharacterState = {
    ...eliteSoldier,
    stats: { ...eliteSoldier.stats, health: 40 },
  };
  assert.equal(calculateSpecialAssignmentRisk(injuredSoldier, spec).eligible, false);

  // Success roll (0.99 >= failureProb) grants high reputation, merit, cash, and medal
  const successRes = executeSpecialAssignment(eliteSoldier, spec.id, fixedRng(0.99));
  assert.equal(successRes.ok, true);
  assert.equal(successRes.success, true);
  assert.equal(successRes.state.reputation, eliteSoldier.reputation + spec.reputationGain);
  assert.equal(successRes.state.meritPoints, eliteSoldier.meritPoints + spec.meritGain);
  assert.equal(successRes.state.cashIdr, eliteSoldier.cashIdr + spec.cashBonusIdr);
  assert.ok((successRes.state.fatigue ?? 0) >= 20);
  assert.ok(spec.medalReward && successRes.state.medals.includes(spec.medalReward));
  assert.equal(successRes.state.logs[0].category, 'operasi');

  // Non-lethal failure roll (first call 0.01 < failureProb -> fail; death check 0.99 >= failureDeathChance -> survive with injury)
  let seqIdx = 0;
  const nonLethalFailRng = () => {
    const seq = [0.01, 0.99, 0.5];
    return seq[seqIdx++ % seq.length];
  };
  const failRes = executeSpecialAssignment(readySoldier, spec.id, nonLethalFailRng);
  assert.equal(failRes.ok, true);
  assert.equal(failRes.success, false);
  assert.equal(failRes.state.alive, true);
  assert.ok(failRes.state.stats.health < readySoldier.stats.health);
  assert.ok(failRes.state.stats.mental < readySoldier.stats.mental);
  assert.ok(failRes.state.reputation < readySoldier.reputation);
  assert.ok(failRes.state.meritPoints < readySoldier.meritPoints);
  assert.ok(failRes.state.injuryRecoveryYears >= 1);

  // Lethal failure roll (0.01 < failureProb and 0.01 < failureDeathChance)
  const lethalRes = executeSpecialAssignment(readySoldier, spec.id, fixedRng(0.01));
  assert.equal(lethalRes.ok, true);
  assert.equal(lethalRes.success, false);
  assert.equal(lethalRes.state.alive, false);
  assert.equal(lethalRes.state.stats.health, 0);
});

test('parent demographic validation tags young Purnawirawan father (<53 thn) with explicit reason', () => {
  const kid = createInitialCharacter({
    background: 'PRAJURIT',
    rng: fixedRng(0.3),
  });
  const ayah = kid.family.find((f) => f.relation === 'Ayah')!;
  assert.ok(ayah.age < 53);
  assert.ok(ayah.occupation.includes('Purnawirawan'));
  assert.ok(ayah.statusTag && ayah.statusTag.startsWith('Purnawirawan Dini —'));
  assert.ok(kid.logs[0].text.includes('Purnawirawan Dini —'));

  // Older Purnawirawan (>= 53) does not get early retirement tag
  const normalRetiree = validateParentDemographics('Purnawirawan Bintara TNI', 55, fixedRng(0.2));
  assert.equal(normalRetiree.statusTag, undefined);
});

test('age-gating locks Balita (0-5) training/finances, caps Pelajar Samapta at 55, and supports school tracks', () => {
  const balita = createInitialCharacter({
    background: 'PEKERJA',
    rng: fixedRng(0.3),
  });
  const ayah = balita.family.find((f) => f.relation === 'Ayah')!;
  const ibu = balita.family.find((f) => f.relation === 'Ibu')!;

  // Balita locks physical/combat training & financial family interactions
  const lockedTrain = applyTrainingResult(balita, {
    type: 'pushup',
    score: 90,
    grade: 'A',
    detailText: 'Blocked',
  });
  assert.equal(lockedTrain.yearlyTrainingCount, 0);
  assert.equal(lockedTrain.samaptaScore, 0);

  const blockedGift = interactWithFamilyMember(balita, ayah.id, 'gift', fixedRng(0.2));
  assert.equal(blockedGift.ok, false);

  // Toddler interactions do not increase fatigue and are capped 1x per year per family member
  const storyRes = interactWithFamilyMember(balita, ayah.id, 'hero_story', fixedRng(0.2));
  assert.equal(storyRes.ok, true);
  assert.equal(storyRes.state.fatigue, balita.fatigue);
  assert.ok(storyRes.state.yearlyFamilyChatIds.includes(ayah.id));

  const secondAyah = interactWithFamilyMember(storyRes.state, ayah.id, 'play_soldier', fixedRng(0.2));
  assert.equal(secondAyah.ok, false);

  const ibuCount = interactWithFamilyMember(storyRes.state, ibu.id, 'count_study', fixedRng(0.2));
  assert.equal(ibuCount.ok, true);

  // Advance to age 10 (Pelajar SD): basic drills unlocked, combat drills locked, Samapta capped at 55
  let pelajar = storyRes.state;
  for (let i = 0; i < 10; i++) {
    pelajar = advanceYear(pelajar, fixedRng(0.9));
  }
  assert.equal(pelajar.age, 10);
  assert.equal(pelajar.yearlyFamilyChatIds.length, 0);

  // Try combat drill -> blocked under age 18
  const blockedCombat = applyTrainingResult(pelajar, {
    type: 'menembak',
    score: 95,
    grade: 'A',
    detailText: 'Blocked under 18',
  });
  assert.equal(blockedCombat.samaptaBreakdown.menembak, 0);

  // Basic drills (pushup, lari, renang) work & cap composite Samapta at 55 while age < 17
  let trained = applyTrainingResult(pelajar, { type: 'pushup', score: 95, grade: 'A', detailText: 'OK' });
  trained = applyTrainingResult(trained, { type: 'lari', score: 95, grade: 'A', detailText: 'OK' });
  trained = applyTrainingResult(trained, { type: 'renang', score: 95, grade: 'A', detailText: 'OK' });
  assert.ok(trained.samaptaScore > 0 && trained.samaptaScore <= 55);
  assert.ok((trained.fatigue ?? 0) >= 40);

  // Select SMA Taruna Nusantara / Semi-Militer track
  const schoolRes = selectSchoolTrack(trained, 'TARUNA_NUSANTARA', fixedRng(0.2));
  assert.equal(schoolRes.ok, true);
  assert.equal(schoolRes.state.schoolTrack, 'TARUNA_NUSANTARA');
});

test('every year rollover produces at least one annual narrative log entry and critical fatigue (95+) blocks heavy exertion', () => {
  let state = createInitialCharacter({ rng: fixedRng(0.5) });

  // Advance years 1..20 with RNG that skips random dilemmas (0.9) and verify EVERY age has a log
  for (let i = 0; i < 20; i++) {
    state = advanceYear(state, fixedRng(0.9));
    const currentAge = state.age;
    assert.ok(
      state.logs.some((l) => l.age === currentAge),
      `Expected narrative log for age ${currentAge}`
    );
  }

  // Test fatigue accumulation and exhaustion cap (>= 95) at age 20
  const afterWork = performLifeAction(state, 'part_time_work', fixedRng(0.2));
  assert.equal(afterWork.ok, true);
  assert.ok((afterWork.state.fatigue ?? 0) >= 14);

  const afterTrain1 = applyTrainingResult(afterWork.state, {
    type: 'pushup',
    score: 85,
    grade: 'A',
    detailText: 'OK',
  });
  assert.ok((afterTrain1.fatigue ?? 0) >= 28);

  const exhaustedState: CharacterState = { ...afterTrain1, fatigue: 95 };
  const afterTrain2Blocked = applyTrainingResult(exhaustedState, {
    type: 'lari',
    score: 85,
    grade: 'A',
    detailText: 'Blocked by fatigue >= 95',
  });
  assert.equal(afterTrain2Blocked.samaptaBreakdown.lari, afterTrain1.samaptaBreakdown.lari);
});

test('computeBirthPreviewStats reflects background, talent, and physical trait deterministically', () => {
  const soldierPreview = computeBirthPreviewStats('PRAJURIT', 'DISIPLIN_BESI', 'POSTUR_PRIMA');
  const elitePreview = computeBirthPreviewStats('ELIT', 'TAKTIS', 'MATA_ELANG');
  const createdSoldier = createInitialCharacter({
    background: 'PRAJURIT',
    talent: 'DISIPLIN_BESI',
    physicalTrait: 'POSTUR_PRIMA',
    rng: fixedRng(0.5),
  });

  assert.deepEqual(createdSoldier.stats, soldierPreview);
  assert.ok(soldierPreview.discipline > elitePreview.discipline);
  assert.ok(elitePreview.intellect > soldierPreview.intellect);
});

test('Balita zero-fatigue activities work at ages 0-5, cap once per year, and lock at age 6+', () => {
  const baby = createInitialCharacter({ rng: fixedRng(0.4) });
  const motorRes = performLifeAction(baby, 'balita_motorik', fixedRng(0.2));
  assert.equal(motorRes.ok, true);
  assert.equal(motorRes.state.fatigue, baby.fatigue);
  assert.equal(motorRes.state.stats.fitness, baby.stats.fitness + 2);

  // Repeat in same year is blocked
  const repeatMotor = performLifeAction(motorRes.state, 'balita_motorik', fixedRng(0.2));
  assert.equal(repeatMotor.ok, false);

  // Gambar activity works independently in same year
  const gambarRes = performLifeAction(motorRes.state, 'balita_gambar', fixedRng(0.2));
  assert.equal(gambarRes.ok, true);
  assert.equal(gambarRes.state.fatigue, baby.fatigue);
  assert.equal(gambarRes.state.stats.intellect, baby.stats.intellect + 2);

  // Advance to age 6 -> Balita activities lock
  let sixYears = gambarRes.state;
  for (let i = 0; i < 6; i++) {
    sixYears = advanceYear(sixYears, fixedRng(0.9));
  }
  assert.equal(sixYears.age, 6);
  const blockedAtSix = performLifeAction(sixYears, 'balita_motorik', fixedRng(0.2));
  assert.equal(blockedAtSix.ok, false);
});

test('tactical stances modify Special Assignment risk and payout, and requestEarlyRetirement enforces 15+ years', () => {
  let base = createInitialCharacter({ rng: fixedRng(0.3) });
  for (let i = 0; i < 18; i++) base = advanceYear(base, fixedRng(0.9));

  const officer: CharacterState = {
    ...trainAllDrills(base, 92),
    track: 'PERWIRA',
    matra: 'AD',
    korps: 'Kopassus',
    rankOrder: 14,
    peakRankOrder: 14,
    totalYearsServed: 10,
    reputation: 60,
    meritPoints: 120,
    cashIdr: 20_000_000,
    yearlyActionsUsed: 0,
    stats: { health: 92, fitness: 85, discipline: 88, intellect: 85, mental: 85 },
  };

  const spec = SPECIAL_ASSIGNMENTS_CATALOG.find((a) => a.id === 'ops_komando_rahasia')!;
  const riskCareful = calculateSpecialAssignmentRisk(officer, spec, 'hati_hati');
  const riskBalanced = calculateSpecialAssignmentRisk(officer, spec, 'seimbang');
  const riskAggro = calculateSpecialAssignmentRisk(officer, spec, 'agresif');

  assert.ok(riskCareful.failureProb < riskBalanced.failureProb);
  assert.ok(riskAggro.failureProb > riskBalanced.failureProb);

  const aggroSuccess = executeSpecialAssignment(officer, spec.id, fixedRng(0.99), 'agresif');
  assert.equal(aggroSuccess.ok, true);
  assert.equal(aggroSuccess.success, true);
  assert.equal(aggroSuccess.state.cashIdr, officer.cashIdr + Math.round(spec.cashBonusIdr * 1.35));
  assert.equal(aggroSuccess.state.meritPoints, officer.meritPoints + Math.round(spec.meritGain * 1.35));

  // Early retirement blocked at 10 years served
  const tooEarly = requestEarlyRetirement(officer, fixedRng(0.2));
  assert.equal(tooEarly.ok, false);

  // Blocked if active deployment exists
  const deployedVet: CharacterState = {
    ...officer,
    totalYearsServed: 16,
    activeDeployment: {
      id: 'garuda_pbb',
      name: 'Kontingen Garuda PBB',
      yearsRemaining: 1,
      totalYears: 2,
      medalReward: 'Satya Lencana Santi Dharma PBB',
      meritReward: 42,
      annualBonusIdr: 36_000_000,
    },
  };
  const blockedDeployed = requestEarlyRetirement(deployedVet, fixedRng(0.2));
  assert.equal(blockedDeployed.ok, false);

  // Succeeds with >= 15 years and no active deployment
  const veteran: CharacterState = { ...deployedVet, activeDeployment: null };
  const retiredRes = requestEarlyRetirement(veteran, fixedRng(0.2));
  assert.equal(retiredRes.ok, true);
  assert.equal(retiredRes.state.track, 'PENSIUN');
  assert.ok(retiredRes.state.cashIdr > veteran.cashIdr);
  assert.ok(retiredRes.state.appointment.startsWith('Purnawirawan'));
});

test('narrative event engine fires milestones 1-18 with traits and age-15 SMA choice gates Akademi TNI access', () => {
  let state = createInitialCharacter({ background: 'ELIT', rng: fixedRng(0.3) });
  const triggeredIds: string[] = [];

  for (let age = 1; age <= 18; age++) {
    state = advanceYear(state, fixedRng(0.3), { alwaysTriggerEvent: true });
    assert.ok(state.pendingEvent !== null, `Expected event at age ${age}`);
    triggeredIds.push(state.pendingEvent.id);

    if (age === 15) {
      // Pick Choice C (SMK/IPS) first in a branch to confirm Akademi access lock
      const smkBranch = applyEventChoice(state, 'c3', fixedRng(0.3));
      assert.equal(smkBranch.schoolTrack, 'SMK');
      assert.ok(smkBranch.traits.includes('Alumni SMK/IPS'));
      const readySmk: CharacterState = {
        ...trainAllDrills({ ...smkBranch, age: 18, yearlyActionsUsed: 0 }, 92),
        schoolGradeAvg: 90,
        cashIdr: 10_000_000,
        traits: smkBranch.traits.filter((t) => t !== 'Cedera Kambuhan'),
        stats: { health: 90, fitness: 90, discipline: 90, intellect: 90, mental: 90 },
      };
      assert.equal(evaluateSelectionStage1(readySmk, 'PERWIRA').passed, false);
      assert.equal(evaluateSelectionStage1(readySmk, 'BINTARA').passed, true);

      // On main branch, pick Choice B (SMA IPA Unggulan)
      state = applyEventChoice(state, 'c2', fixedRng(0.3));
      assert.equal(state.schoolTrack, 'SMA_IPA');
      assert.ok(state.traits.includes('Alumni SMA IPA'));
    } else if (age === 8) {
      // Choice A grants Juara Lari
      state = applyEventChoice(state, 'c1', fixedRng(0.3));
      assert.ok(state.traits.includes('Juara Lari'));
    } else if (age === 13) {
      // Choice C adds Catatan Kepolisian & tarnishes SKCK; verify clearSkckRecord restores both
      state = applyEventChoice(state, 'c3', fixedRng(0.3));
      assert.equal(state.skckClean, false);
      assert.ok(state.traits.includes('Catatan Kepolisian'));
      const rehabRes = clearSkckRecord({ ...state, cashIdr: 5_000_000 }, fixedRng(0.3));
      assert.equal(rehabRes.ok, true);
      assert.equal(rehabRes.state.skckClean, true);
      assert.equal(rehabRes.state.traits.includes('Catatan Kepolisian'), false);
      state = rehabRes.state;
    } else if (age === 14) {
      // Choice B adds Cedera Kambuhan
      state = applyEventChoice(state, 'c2', fixedRng(0.3));
      assert.ok(state.traits.includes('Cedera Kambuhan'));
    } else {
      state = applyEventChoice(state, state.pendingEvent.choices[0].id, fixedRng(0.3));
    }
  }

  assert.ok(triggeredIds.includes('ev_milestone_15_sma'));
  assert.ok(triggeredIds.includes('ev_milestone_18_kelulusan'));
});

test('selection failure bumps +1yr, grants Veteran Seleksi at 3x, waiting physio heals injury, and Kuliah S1 unlocks Pa PK up to age 28', () => {
  let state = createInitialCharacter({ background: 'ELIT', rng: fixedRng(0.3) });
  for (let i = 0; i < 18; i++) state = advanceYear(state, fixedRng(0.9));

  state = {
    ...trainAllDrills(state, 92),
    cashIdr: 25_000_000,
    schoolTrack: 'SMA_IPA',
    schoolGradeAvg: 88,
    traits: ['Alumni SMA IPA', 'Cedera Kambuhan'],
    stats: { health: 68, fitness: 84, discipline: 84, intellect: 86, mental: 80 },
  };

  // Cedera Kambuhan blocks Rikkes in Stage 1
  const blockedRikkes = evaluateSelectionStage1(state, 'PERWIRA');
  assert.equal(blockedRikkes.passed, false);
  assert.equal(blockedRikkes.failedStage, 'Rikkes');

  // Record 3 failed attempts with advanceOneYear: true -> ages 18 -> 19 -> 20 -> 21 & grants Veteran Seleksi
  state = recordFailedEnlistmentAttempt(state, 'PERWIRA', 'Cedera Kambuhan', fixedRng(0.3), {
    stage: 'Rikkes',
    advanceOneYear: true,
  });
  assert.equal(state.age, 19);
  assert.equal(state.failedEnlistmentCount, 1);
  assert.equal(state.lastSelectionFailure?.stage, 'Rikkes');
  assert.equal(state.enlistmentAttemptedThisYear, true);

  // Waiting-year Fisioterapi heals Cedera Kambuhan
  const physioRes = performLifeAction(state, 'waiting_physio', fixedRng(0.2));
  assert.equal(physioRes.ok, true);
  assert.equal(physioRes.state.traits.includes('Cedera Kambuhan'), false);
  assert.ok(physioRes.state.stats.health > state.stats.health);
  state = physioRes.state;

  state = recordFailedEnlistmentAttempt(state, 'BINTARA', 'Kurang Samapta', fixedRng(0.3), {
    stage: 'Samapta / Pantukhir',
    advanceOneYear: true,
  });
  state = recordFailedEnlistmentAttempt(state, 'BINTARA', 'Psikotes kurang', fixedRng(0.3), {
    stage: 'Psikotes',
    advanceOneYear: true,
  });
  assert.equal(state.age, 21);
  assert.equal(state.failedEnlistmentCount, 3);
  assert.ok(state.traits.includes('Veteran Seleksi'));

  // Veteran Seleksi boosts Pantukhir composite score by +8
  const pantukhirWithVet = evaluatePantukhir(state, 'BINTARA', 3, 5);
  const pantukhirNoVet = evaluatePantukhir(
    { ...state, traits: ['Alumni SMA IPA'] },
    'BINTARA',
    3,
    5
  );
  assert.equal(pantukhirWithVet.compositeScore, pantukhirNoVet.compositeScore + 8);

  // Advance to age 23: Tamtama (max 22) & Perwira Akademi (max 22) are closed; Bintara (max 24) still open; Pa PK locked until Kuliah S1
  state = advanceYear(state, fixedRng(0.9)); // 22
  state = advanceYear(state, fixedRng(0.9)); // 23
  state = {
    ...trainAllDrills({ ...state, cashIdr: 20_000_000 }, 90),
    yearlyActionsUsed: 0,
  };
  assert.equal(evaluateSelectionStage1(state, 'TAMTAMA').passed, false);
  assert.equal(evaluateSelectionStage1(state, 'PERWIRA').passed, false);
  assert.equal(evaluateSelectionStage1(state, 'PA_PK').passed, false);

  // Take Kuliah S1 + Bimbel -> unlocks Pa PK up to age 28!
  const s1Res = performLifeAction(state, 'kuliah_s1', fixedRng(0.2));
  assert.equal(s1Res.ok, true);
  assert.equal(s1Res.state.hasS1Degree, true);
  assert.ok(s1Res.state.traits.includes('Lulusan S1'));

  const age27Candidate: CharacterState = {
    ...trainAllDrills(s1Res.state, 92),
    age: 27,
    enlistmentAttemptedThisYear: false,
    cashIdr: 10_000_000,
    stats: { health: 88, fitness: 85, discipline: 85, intellect: 88, mental: 82 },
  };
  assert.equal(evaluateSelectionStage1(age27Candidate, 'BINTARA').passed, false);
  assert.equal(evaluateSelectionStage1(age27Candidate, 'PA_PK').passed, true);

  const papkEnlist = enlistTni(age27Candidate, 'AU', 'PA_PK', fixedRng(0.2));
  assert.equal(papkEnlist.accepted, true);
  assert.equal(papkEnlist.state.rankOrder, 12); // Letda
  assert.equal(papkEnlist.state.track, 'PERWIRA');
});

test('passing TNI age cap triggers Jalan Pengabdian Lain event and passes Tuntaskan Mimpi Ayah to heir', () => {
  let state = createInitialCharacter({ firstName: 'Tegar', familyName: 'Nusantara', rng: fixedRng(0.3) });
  for (let i = 0; i < 24; i++) {
    state = advanceYear(state, fixedRng(0.9));
  }
  assert.equal(state.age, 24);

  // Advancing from 24 to 25 without S1 crosses hard cap and fires Jalan Pengabdian Lain
  state = advanceYear(state, fixedRng(0.9));
  assert.equal(state.age, 25);
  assert.equal(state.pendingEvent?.id, 'ev_jalan_pengabdian_lain');

  // Choose Basarnas
  state = applyEventChoice(state, 'c_basarnas', fixedRng(0.3));
  assert.equal(state.pendingEvent, null);
  assert.equal(state.alternativeCareer, 'BASARNAS');
  assert.equal(state.tniDreamMissed, true);
  assert.equal(state.appointment, 'Rescuer Ahli Basarnas');

  // Alternative career duty works
  const dutyRes = performLifeAction(state, 'alt_career_duty', fixedRng(0.2));
  assert.equal(dutyRes.ok, true);
  assert.ok(dutyRes.state.cashIdr > state.cashIdr);

  // Partner, child, death -> Generation 2 inherits 'Tuntaskan Mimpi Ayah'
  let familyReady = performLifeAction(dutyRes.state, 'find_partner', fixedRng(0.2)).state;
  familyReady = performLifeAction(familyReady, 'have_child', fixedRng(0.2)).state;
  const heir = familyReady.family.find((f) => f.relation === 'Anak')!;
  const deceased: CharacterState = {
    ...familyReady,
    alive: false,
    age: 74,
    causeOfDeath: 'Wafat dengan tenang.',
  };
  const gen2 = regenerateAsHeir(deceased, heir.id, fixedRng(0.2));
  assert.equal(gen2.generation, 2);
  assert.ok(gen2.traits.includes('Tuntaskan Mimpi Ayah'));
});

test('Fast-Track 18 prolog mode, batch rivals generation/progression, and 1x/year sparring', () => {
  const fastChar = createInitialCharacter({
    firstName: 'Bagas',
    familyName: 'Mandala',
    gender: 'L',
    birthPlace: 'Bandung',
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.3),
  });

  assert.equal(fastChar.age, 18);
  assert.equal(fastChar.startMode, 'FAST_TRACK_18');
  assert.equal(fastChar.schoolTrack, 'SMA_IPA');
  assert.equal(fastChar.cashIdr, 4_000_000);
  assert.ok(fastChar.traits.includes('Alumni SMA IPA'));
  assert.ok(fastChar.samaptaScore >= 55);
  assert.equal(fastChar.rivals?.length, 3);
  assert.equal(fastChar.rivals?.[0].batchStage, 'SMA');
  assert.equal(evaluateSelectionStage1(fastChar, 'TAMTAMA').passed, true);

  // Spar with first rival (1x/year limit)
  const rivalId = fastChar.rivals![0].id;
  const spar1 = sparWithRival(fastChar, rivalId, fixedRng(0.3));
  assert.equal(spar1.ok, true);
  assert.equal(spar1.state.rivals?.[0].closeness, fastChar.rivals![0].closeness + 10);
  const spar2 = sparWithRival(spar1.state, rivalId, fixedRng(0.3));
  assert.equal(spar2.ok, false);

  // Enlisting into TNI spawns DIKMA rivals
  const trainedFast: CharacterState = {
    ...trainAllDrills(spar1.state, 92),
    cashIdr: 10_000_000,
    stats: { health: 92, fitness: 92, discipline: 88, intellect: 88, mental: 86 },
  };
  const enlistRes = enlistTni(trainedFast, 'AD', 'PERWIRA', fixedRng(0.2));
  assert.equal(enlistRes.accepted, true);
  assert.equal(enlistRes.state.rivals?.length, 3);
  assert.equal(enlistRes.state.rivals?.[0].batchStage, 'DIKMA');

  // Advancing year resets sparring cooldown and progresses rivals
  const nextYear = advanceYear(enlistRes.state, fixedRng(0.2), { suppressRandomEvents: true });
  assert.deepEqual(nextYear.yearlyRivalSparIds, []);
  assert.equal(nextYear.rivals?.length, 3);
});

test('7-Day Target Operasi Roadmap enforces sequential claims and unlocks rare Day 7 Legacy Traits', () => {
  let progress = createInitialRetentionProgress('2026-01-01');
  const fastChar = createInitialCharacter({
    firstName: 'Satria',
    familyName: 'Wijaya',
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.2),
  });
  const readyCandidate: CharacterState = {
    ...trainAllDrills(fastChar, 94),
    cashIdr: 10_000_000,
    stats: { health: 92, fitness: 92, discipline: 88, intellect: 88, mental: 86 },
  };
  let soldier = enlistTni(readyCandidate, 'AD', 'PERWIRA', fixedRng(0.2)).state;
  assert.equal(soldier.track, 'PERWIRA');
  soldier = {
    ...soldier,
    cashIdr: 30_000_000,
    missionsCompleted: 2,
    achievements: ['ach_paskibra'],
  };
  progress = { ...progress, hasCompletedTacticalOp: true, hasPromotedRank: true };

  // Cannot skip straight to Day 2 before claiming Day 1
  const skipDay2 = claimRetentionMission(soldier, progress, 2, 'Koneksi Mabes');
  assert.equal(skipDay2.ok, false);

  // Claim Days 1..7 sequentially and unlock 'Koneksi Mabes' on Day 7
  for (let d = 1 as 1 | 2 | 3 | 4 | 5 | 6 | 7; d <= 7; d = (d + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7) {
    const res = claimRetentionMission(soldier, progress, d, 'Koneksi Mabes');
    assert.equal(res.ok, true, `Day ${d} should claim cleanly: ${res.message}`);
    soldier = res.state;
    progress = res.progress;
  }

  assert.equal(progress.claimedDays.length, 7);
  assert.ok(progress.unlockedLegacyTraits.includes('Koneksi Mabes'));
  assert.ok(soldier.traits.includes('Koneksi Mabes'));

  // Verify Koneksi Mabes boosts Pantukhir composite score by +10
  const withTrait = evaluatePantukhir(soldier, 'PERWIRA', 3, 5);
  const withoutTrait = evaluatePantukhir(
    { ...soldier, traits: soldier.traits.filter((t) => t !== 'Koneksi Mabes') },
    'PERWIRA',
    3,
    5
  );
  assert.equal(withTrait.compositeScore, withoutTrait.compositeScore + 10);
});

test('3-stage chained tactical operation mini-game odds and outcome resolution', () => {
  const baseChar = createInitialCharacter({
    startMode: 'FAST_TRACK_18',
    initialTraits: ['Darah Komando'],
    rng: fixedRng(0.2),
  });
  const readyCandidate: CharacterState = {
    ...trainAllDrills(baseChar, 94),
    cashIdr: 10_000_000,
    stats: { health: 92, fitness: 92, discipline: 88, intellect: 88, mental: 86 },
  };
  const officer = enlistTni(readyCandidate, 'AD', 'PERWIRA', fixedRng(0.2)).state;
  const spec = SPECIAL_ASSIGNMENTS_CATALOG[0];

  // Darah Komando adds +10% odds compared to identical soldier without trait
  const choice = OPERATION_STAGE_SCENARIOS[0].choices[0];
  const oddsWithCommando = computeOperationChoiceOdds(officer, choice, 'seimbang');
  const oddsPlain = computeOperationChoiceOdds(
    { ...officer, traits: officer.traits.filter((t) => t !== 'Darah Komando') },
    choice,
    'seimbang'
  );
  assert.ok(oddsWithCommando >= oddsPlain + 8);

  // 2/3 passes -> success with medal + merit gain
  const winRes = resolveOperationChainOutcome(
    officer,
    spec,
    'seimbang',
    [
      { stageNumber: 1, passed: true, bonusMerit: 5, note: 'OK' },
      { stageNumber: 2, passed: true, bonusMerit: 7, note: 'OK' },
      { stageNumber: 3, passed: false, bonusMerit: 0, note: 'Terkendala' },
    ],
    fixedRng(0.2)
  );
  assert.equal(winRes.success, true);
  assert.equal(winRes.state.missionsCompleted, officer.missionsCompleted + 1);
  assert.ok(winRes.state.meritPoints > officer.meritPoints);

  // 1/3 passes -> failed mission with injury penalty
  const failRes = resolveOperationChainOutcome(
    officer,
    spec,
    'seimbang',
    [
      { stageNumber: 1, passed: true, bonusMerit: 5, note: 'OK' },
      { stageNumber: 2, passed: false, bonusMerit: 0, note: 'Gagal' },
      { stageNumber: 3, passed: false, bonusMerit: 0, note: 'Gagal' },
    ],
    fixedRng(0.2)
  );
  assert.equal(failRes.success, false);
  assert.ok(failRes.state.stats.health < officer.stats.health);
  assert.ok(failRes.state.injuryRecoveryYears >= 1);
});

test('Family Dilemma & Letters from Home event updates closeness & prioritizes during Satgas', () => {
  const fast = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng(0.2) });
  const readyCandidate: CharacterState = {
    ...trainAllDrills(fast, 94),
    cashIdr: 10_000_000,
    stats: { health: 92, fitness: 92, discipline: 88, intellect: 88, mental: 86 },
  };
  const soldier = enlistTni(readyCandidate, 'AD', 'PERWIRA', fixedRng(0.2)).state;
  const deployRes = startDeployment(soldier, 'satgas_pamtas', fixedRng(0.2));
  assert.equal(deployRes.ok, true);
  const deployed = deployRes.state;
  const dilemmaEvent = LIFE_EVENTS.find((e) => e.id === 'ev_surat_rindu_rumah')!;
  assert.ok(dilemmaEvent);

  // Choice c1 (+12 closeness) boosts living family closeness
  const initialAyahCloseness = deployed.family.find((f) => f.relation === 'Ayah')!.closeness;
  const afterLetter = applyEventChoice(
    { ...deployed, cashIdr: 10_000_000, pendingEvent: dilemmaEvent },
    'c1',
    fixedRng(0.2)
  );
  assert.equal(
    afterLetter.family.find((f) => f.relation === 'Ayah')!.closeness,
    Math.min(100, initialAyahCloseness + 12)
  );

  // Advancing year while deployed prioritizes prefersDeployment dilemma event
  const nextDeployedYear = advanceYear(deployed, fixedRng(0.15), { alwaysTriggerEvent: true });
  assert.ok(nextDeployedYear.pendingEvent !== null);
  assert.equal(nextDeployedYear.pendingEvent?.prefersDeployment, true);
});

test('Dossier Card Summary aggregates medals/wealth & Staggered Gen 2+ unlocks block Gen 1 and open on Gen 2', () => {
  const fast1 = createInitialCharacter({
    firstName: 'Satria',
    familyName: 'Wijaya',
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.2),
  });
  const ready1: CharacterState = {
    ...trainAllDrills(fast1, 95),
    cashIdr: 10_000_000,
    stats: { health: 92, fitness: 92, discipline: 88, intellect: 88, mental: 86 },
  };
  let gen1 = enlistTni(ready1, 'AD', 'PERWIRA', fixedRng(0.2)).state;
  gen1 = {
    ...gen1,
    cashIdr: 5_000_000_000,
    missionsCompleted: 3,
    medals: ['Satya Lencana Dharma Nusa'],
  };

  // Gen 1 blocked from Gen 2+ overseas course, large business, and Staf Mabes influence
  assert.equal(takeMilitaryCourse(gen1, 'Komando Luar Negeri').ok, false);
  assert.equal(buyAsset(gen1, 'kontraktor_pertahanan').ok, false);
  assert.equal(performLifeAction({ ...gen1, rankOrder: 15 }, 'staf_mabes_influence').ok, false);

  // Dossier summary reflects medals & wealth accurately
  const summary = buildDossierCardSummary(gen1, []);
  assert.equal(summary.medalsCount, 1);
  assert.equal(summary.missionsCompleted, 3);
  assert.ok(summary.dynastyWealthIdr >= 5_000_000_000);

  // Transition to Gen 2 with heir + Koneksi Mabes legacy trait
  const withChild = performLifeAction(
    performLifeAction({ ...gen1, age: 28 }, 'find_partner', fixedRng(0.2)).state,
    'have_child',
    fixedRng(0.2)
  ).state;
  const heir = withChild.family.find((f) => f.relation === 'Anak')!;
  const gen2 = regenerateAsHeir(
    { ...withChild, alive: false, age: 75, causeOfDeath: 'Wafat dengan tenang.' },
    heir.id,
    fixedRng(0.2),
    ['Koneksi Mabes']
  );
  assert.equal(gen2.generation, 2);
  assert.ok(gen2.traits.includes('Koneksi Mabes'));

  // Gen 2+ unlocks work smoothly
  const gen2Adult: CharacterState = {
    ...gen2,
    age: 34,
    track: 'PERWIRA',
    matra: 'AD',
    rankOrder: 15, // Mayor
    cashIdr: 4_000_000_000,
    yearlyActionsUsed: 0,
  };
  assert.equal(takeMilitaryCourse(gen2Adult, 'Komando Luar Negeri').ok, true);
  assert.equal(buyAsset(gen2Adult, 'kontraktor_pertahanan').ok, true);
  const mabesRes = performLifeAction(gen2Adult, 'staf_mabes_influence', fixedRng(0.2));
  assert.equal(mabesRes.ok, true);
  assert.ok(mabesRes.state.meritPoints > gen2Adult.meritPoints);

  const ancestorRec = buildAncestorRecord(gen1);
  const gen2Dossier = buildDossierCardSummary(gen2Adult, [ancestorRec]);
  assert.ok(gen2Dossier.dynastyWealthIdr >= gen2Adult.cashIdr + ancestorRec.finalCashIdr);
});

test('family members avoid duplicate first names, performUnitDuty scales by rank & quota, and course honors award +50% merit', () => {
  // Check across multiple seeds that parents and children never copy player or existing family first names
  for (let i = 0; i < 6; i++) {
    const seedVal = i * 0.15;
    const base = createInitialCharacter({
      firstName: 'Satria',
      familyName: 'Wijaya',
      gender: 'L',
      rng: fixedRng(seedVal),
    });
    const parentFirstNames = base.family.map((m) => m.name.split(' ')[0]);
    assert.ok(!parentFirstNames.includes('Satria'), `Father/Mother must not share first name Satria at seed ${seedVal}`);

    const withFamily = performLifeAction(
      performLifeAction({ ...base, age: 24, cashIdr: 50_000_000 }, 'find_partner', fixedRng(seedVal)).state,
      'have_child',
      fixedRng(seedVal)
    ).state;
    const child = withFamily.family.find((f) => f.relation === 'Anak');
    assert.ok(child);
    const childFirst = child.name.split(' ')[0];
    assert.notEqual(childFirst, withFamily.firstName);
    assert.ok(!parentFirstNames.includes(childFirst));
  }

  // Enlist as Prada (rankOrder 0) and verify performUnitDuty
  const candidate = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng(0.2) });
  const readyCandidate: CharacterState = {
    ...trainAllDrills(candidate, 92),
    cashIdr: 25_000_000,
    stats: { health: 92, fitness: 90, discipline: 88, intellect: 86, mental: 85 },
  };
  let prada = enlistTni(readyCandidate, 'AD', 'TAMTAMA', fixedRng(0.2), 'Infanteri').state;
  prada = { ...prada, fatigue: 10, yearlyActionsUsed: 0, samaptaScore: 70 };

  // Piket Kesatriaan succeeds (+12 fatigue, +5 merit, +2 rep, +1.5M cash)
  const piketSpec = UNIT_DUTIES_CATALOG.find((d) => d.id === 'piket_kesatriaan')!;
  const piketRes = performUnitDuty(prada, 'piket_kesatriaan', fixedRng(0.2));
  assert.equal(piketRes.ok, true);
  assert.ok((piketRes.state.fatigue ?? 0) > (prada.fatigue ?? 0));
  assert.equal(piketRes.state.meritPoints, prada.meritPoints + piketSpec.meritGain);
  assert.equal(piketRes.state.cashIdr, prada.cashIdr + piketSpec.cashBonusIdr);
  assert.equal(piketRes.state.reputation, Math.min(100, prada.reputation + piketSpec.reputationGain));

  // Latgab (minRankOrder 3 = Kopda) is locked for Prada (rankOrder 0)
  const lockedLatgab = performUnitDuty(piketRes.state, 'latgab_matra', fixedRng(0.2));
  assert.equal(lockedLatgab.ok, false);

  // Kopda can run Latgab and gets +3 Samapta boost
  const kopda: CharacterState = { ...piketRes.state, rankOrder: 3 };
  const latgabRes = performUnitDuty(kopda, 'latgab_matra', fixedRng(0.2));
  assert.equal(latgabRes.ok, true);
  assert.equal(latgabRes.state.samaptaScore, Math.min(100, kopda.samaptaScore + 3));
  assert.ok((latgabRes.state.fatigue ?? 0) > (kopda.fatigue ?? 0));

  // TMMD works cleanly, while critical fatigue >= 95 blocks duty
  const tmmd1 = performUnitDuty(latgabRes.state, 'tmmd_bakti', fixedRng(0.2));
  assert.equal(tmmd1.ok, true);
  const tmmdBlocked = performUnitDuty({ ...tmmd1.state, fatigue: 96 }, 'tmmd_bakti', fixedRng(0.2));
  assert.equal(tmmdBlocked.ok, false);

  // Honors graduation in takeMilitaryCourse awards +50% merit, +5 rep, +4 mental
  const honorsBefore: CharacterState = { ...tmmd1.state, cashIdr: 50_000_000, reputation: 50 };
  const honorsCourse = takeMilitaryCourse(honorsBefore, 'Para Dasar', fixedRng(0.2), { honors: true });
  assert.equal(honorsCourse.ok, true);
  assert.equal(honorsCourse.state.meritPoints, honorsBefore.meritPoints + Math.round(12 * 1.5));
  assert.equal(honorsCourse.state.reputation, 55);
  assert.equal(honorsCourse.state.stats.mental, Math.min(100, honorsBefore.stats.mental + 4));
  assert.ok(honorsCourse.message.includes('Lulusan Terbaik'));
});





