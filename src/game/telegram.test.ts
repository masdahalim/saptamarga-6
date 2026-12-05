import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCharacter } from './engine';
import { applySituationDispatchChoice, buildActionDispatch } from './telegram';

test('buildActionDispatch creates contextual military Telegram Dinas with 2-3 quick decisions', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  state = { ...state, rankOrder: 12, matra: 'AD', track: 'PERWIRA', appointment: 'Danton' };

  const dispatch = buildActionDispatch('unit_duty', state, 'Patroli Teritorial');
  assert.ok(dispatch);
  assert.ok(dispatch.choices.length >= 2 && dispatch.choices.length <= 3);
  assert.equal(dispatch.urgency, 'RAHASIA');

  const resolved = applySituationDispatchChoice(state, dispatch, dispatch.choices[0].id);
  assert.equal(resolved.ok, true);
  assert.ok(resolved.state.meritPoints > state.meritPoints);
  assert.ok(resolved.state.logs[0].text.includes(dispatch.code));
});

test('buildActionDispatch returns null when character is imprisoned or has pendingEvent', () => {
  const base = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  const imprisoned = {
    ...base,
    prisonState: {
      facilityName: 'Lapas Militer',
      yearsRemaining: 3,
      totalSentenceYears: 3,
      isLifeSentence: false,
      inmateNetworkLevel: 0,
      escapeAttempts: 0,
      remissionRequestedThisYear: false,
    },
  };
  assert.equal(buildActionDispatch('life_action', imprisoned), null);
});
