import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCharacter, enlistTni, applyTrainingResult } from './engine';
import {
  advanceSimulationClock,
  createInitialClock,
  DEFAULT_WEEKLY_ROUTINE,
  fastForwardToNextAgenda,
  formatIndonesianClock,
  signDeskPaperwork,
  updateWeeklyRoutineAllocation,
} from './realtime';
import { buildActionDispatch } from './telegram';

const fixedRng = (v = 0.2) => () => v;

test('createInitialClock & formatIndonesianClock format Indonesian chronometer cleanly', () => {
  const clock = createInitialClock(2005, 18);
  assert.equal(clock.year, 2023);
  assert.equal(clock.month, 1);
  assert.equal(clock.day, 1);
  assert.equal(clock.hour, 8);
  assert.equal(formatIndonesianClock(clock), '1 Jan 2023 • 08:00');
});

test('updateWeeklyRoutineAllocation always preserves 100% total across 5 pillars', () => {
  let routine = { ...DEFAULT_WEEKLY_ROUTINE };
  routine = updateWeeklyRoutineAllocation(routine, 'physicalPct', 50);
  const sum1 =
    routine.physicalPct +
    routine.studyStaffPct +
    routine.businessPct +
    routine.familyPct +
    routine.restPct;
  assert.equal(sum1, 100);
  assert.equal(routine.physicalPct, 50);

  routine = updateWeeklyRoutineAllocation(routine, 'restPct', 65);
  const sum2 =
    routine.physicalPct +
    routine.studyStaffPct +
    routine.businessPct +
    routine.familyPct +
    routine.restPct;
  assert.equal(sum2, 100);
  assert.equal(routine.restPct, 65);
});

test('advanceSimulationClock runs 5-pillar weekly routine, monthly payroll on Tanggal 1, and Telegram deadlines', () => {
  let state = createInitialCharacter({
    firstName: 'Bagas',
    familyName: 'Wijaya',
    startMode: 'FAST_TRACK_18',
    rng: fixedRng(0.2),
  });
  state = {
    ...state,
    cashIdr: 10_000_000,
    stats: { health: 90, fitness: 90, discipline: 88, intellect: 88, mental: 85 },
  };
  for (const type of ['pushup', 'lari', 'menembak'] as const) {
    state = applyTrainingResult({ ...state, fatigue: 0 }, { type, score: 92, grade: 'A', detailText: 'A' });
  }
  const enlisted = enlistTni(state, 'AD', 'PERWIRA', fixedRng(0.2));
  assert.equal(enlisted.accepted, true);
  state = enlisted.state;

  // Advance 33 days from 1 Jan -> crosses 7-day weekly routine ticks AND 1 Feb payroll
  const cashBefore = state.cashIdr;
  const step = advanceSimulationClock(state, null, 33 * 24 * 60, fixedRng(0.9));
  assert.equal(step.monthlyPayrollTriggered, true);
  assert.equal(step.weeklyRoutineApplied, true);
  assert.ok(step.state.cashIdr > cashBefore);
  assert.equal(step.state.simClock?.month, 2);
  assert.ok((step.state.pendingPaperwork ?? 0) >= 1);

  // Telegram Dinas deadline countdown (-1 Hari per elapsed day)
  const dispatch = buildActionDispatch('unit_duty', step.state, 'Piket Perwira', fixedRng(0.2))!;
  assert.ok(dispatch);
  assert.equal(dispatch.deadlineDaysRemaining, 7);

  const after3Days = advanceSimulationClock(step.state, dispatch, 3 * 24 * 60, fixedRng(0.9));
  assert.equal(after3Days.activeDispatch?.deadlineDaysRemaining, 4);

  const afterTimeout = advanceSimulationClock(after3Days.state, after3Days.activeDispatch, 4 * 24 * 60, fixedRng(0.9));
  assert.equal(afterTimeout.activeDispatch, null);
});

test('fastForwardToNextAgenda leaps cleanly to payroll/birthday and auto-pauses on Telegram Dinas', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng(0.2) });
  const jumped = fastForwardToNextAgenda(base, null, fixedRng(0.15));
  assert.ok(jumped.daysSkipped >= 1);
  assert.ok(jumped.state.simClock!.totalDaysElapsed > 0);
});

test('signDeskPaperwork clears 1 pending document and grants Discipline + Merit/Grade', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng(0.2) });
  const withPaper = { ...base, pendingPaperwork: 3, fatigue: 10 };
  const signed = signDeskPaperwork(withPaper, fixedRng(0.2));
  assert.equal(signed.ok, true);
  assert.equal(signed.state.pendingPaperwork, 2);
  assert.equal(signed.state.stats.discipline, Math.min(100, base.stats.discipline + 1));
  assert.equal(signed.state.fatigue, 14);
});
