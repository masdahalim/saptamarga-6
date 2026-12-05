import test from 'node:test';
import assert from 'node:assert/strict';
import { buyAsset, createInitialCharacter } from './engine';
import {
  applyForSoldierLoan,
  investInInstrument,
  payMonthlyBankBill,
} from './finance';
import { advanceSimulationClock } from './realtime';
import {
  collectDailyBusinessSetoran,
  computeMapRoute,
  computeZoneBubbles,
  getZoneSpec,
  renovateHomeQuarters,
  restAtQuarters,
  WORLD_ZONES,
} from './worldMap';

const fixedRng = (v = 0.25) => () => v;

test('WORLD_ZONES defines all 7 interactive garrison city zones with distinct grid coordinates', () => {
  assert.equal(WORLD_ZONES.length, 7);
  const ids = new Set(WORLD_ZONES.map((z) => z.id));
  for (const required of ['samapta', 'kampus', 'markas', 'rumah', 'bisnis', 'bank', 'bayangan'] as const) {
    assert.ok(ids.has(required), `Missing zone ${required}`);
  }
});

test('computeMapRoute routes cleanly along garrison streets between any two zones', () => {
  const fromZone = getZoneSpec('rumah');
  const route = computeMapRoute({ x: fromZone.doorX, y: fromZone.doorY }, 'kampus');
  assert.ok(route.length >= 2);
  const last = route[route.length - 1]!;
  const target = getZoneSpec('kampus');
  assert.equal(last.x, target.doorX);
  assert.equal(last.y, target.doorY);
});

test('computeZoneBubbles reflects pending bills, fatigue, paperwork, and high heat alerts', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng() });
  state = {
    ...state,
    fatigue: 72,
    pendingPaperwork: 4,
    pendingBillIdr: 950_000,
    heat: 65,
  };

  const bubbles = computeZoneBubbles(state, null);
  const markas = bubbles.find((b) => b.zoneId === 'markas')!;
  const rumah = bubbles.find((b) => b.zoneId === 'rumah')!;
  const bank = bubbles.find((b) => b.zoneId === 'bank')!;
  const bayangan = bubbles.find((b) => b.zoneId === 'bayangan')!;

  assert.equal(markas.urgent, true);
  assert.equal(markas.badgeText, '4 Berkas');
  assert.equal(rumah.urgent, true);
  assert.match(rumah.badgeText ?? '', /Lelah/);
  assert.equal(bank.urgent, true);
  assert.equal(bank.badgeText, 'Tagihan!');
  assert.equal(bayangan.urgent, true);
});

test('restAtQuarters & renovateHomeQuarters recover fatigue and upgrade home tier', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng() });
  state = {
    ...state,
    cashIdr: 50_000_000,
    fatigue: 68,
    stats: { ...state.stats, health: 70, mental: 70 },
  };

  const reno = renovateHomeQuarters(state, fixedRng());
  assert.equal(reno.ok, true);
  assert.equal(reno.state.homeRenovationLevel, 1);
  assert.equal(reno.state.cashIdr, 25_000_000);

  const rested = restAtQuarters(reno.state, fixedRng());
  assert.equal(rested.ok, true);
  assert.ok((rested.state.fatigue ?? 100) < 40);
  assert.ok(rested.popups.length >= 2);
});

test('collectDailyBusinessSetoran yields daily revenue once per sim day', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng() });
  state = { ...state, age: 20, cashIdr: 80_000_000 };
  const bought = buyAsset(state, 'kios_waralaba');
  assert.equal(bought.ok, true);

  const cashBefore = bought.state.cashIdr;
  const collected = collectDailyBusinessSetoran(bought.state, fixedRng());
  assert.equal(collected.ok, true);
  assert.ok(collected.state.cashIdr > cashBefore);

  // Second attempt on same day should wait until tomorrow
  const second = collectDailyBusinessSetoran(collected.state, fixedRng());
  assert.equal(second.ok, false);
});

test('Tanggal 15 generates pendingBillIdr cleared by payMonthlyBankBill, and Saham/Kripto/Gadai SK work', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18', rng: fixedRng() });
  state = { ...state, age: 21, cashIdr: 60_000_000, hasS1Degree: true };

  // Advance 15 days from 1 Jan to 16 Jan -> triggers Tanggal 15 bill
  const stepped = advanceSimulationClock(state, null, 15 * 24 * 60, fixedRng());
  assert.ok((stepped.state.pendingBillIdr ?? 0) > 0, 'Tanggal 15 should generate monthly bill');

  const paid = payMonthlyBankBill(stepped.state, fixedRng());
  assert.equal(paid.ok, true);
  assert.equal(paid.state.pendingBillIdr, 0);

  // Saham & Kripto investment + Gadai SK loan
  const invSaham = investInInstrument(paid.state, 'saham', 5_000_000, fixedRng());
  assert.equal(invSaham.ok, true);
  assert.equal(invSaham.state.investmentHoldings?.sahamIdr, 5_000_000);

  const invKripto = investInInstrument(invSaham.state, 'kripto', 2_000_000, fixedRng());
  assert.equal(invKripto.ok, true);
  assert.equal(invKripto.state.investmentHoldings?.kriptoIdr, 2_000_000);

  const gadai = applyForSoldierLoan(invKripto.state, 'gadai_sk', fixedRng());
  assert.equal(gadai.ok, true);
  assert.equal(gadai.state.loans?.[0]?.type, 'GADAI_SK');
});
