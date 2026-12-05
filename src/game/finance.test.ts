import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceYear, buyAsset, createInitialCharacter } from './engine';
import {
  applyForSoldierLoan,
  compute12MonthCashflow,
  computeBusinessFinancials,
  investInInstrument,
  repayLoanExtra,
  updateBusinessOperations,
  withdrawInvestment,
} from './finance';

test('Emas, Deposito, and SBN investments deposit, compound annually, and withdraw cleanly', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  state = { ...state, cashIdr: 50_000_000 };

  const inv1 = investInInstrument(state, 'emas', 10_000_000);
  assert.equal(inv1.ok, true);
  const inv2 = investInInstrument(inv1.state, 'sbn', 20_000_000);
  assert.equal(inv2.ok, true);
  assert.equal(inv2.state.cashIdr, 20_000_000);
  assert.equal(inv2.state.investmentsIdr, 30_000_000);
  assert.equal(inv2.state.investmentHoldings?.emasIdr, 10_000_000);
  assert.equal(inv2.state.investmentHoldings?.sbnIdr, 20_000_000);

  const nextYr = advanceYear(inv2.state, () => 0.5, { suppressRandomEvents: true });
  assert.ok(nextYr.investmentsIdr > 30_000_000, 'Investments should compound annually');

  const wd = withdrawInvestment(nextYr, 'sbn', 5_000_000);
  assert.equal(wd.ok, true);
  assert.ok(wd.state.cashIdr > nextYr.cashIdr);
  assert.ok((wd.state.investmentHoldings?.sbnIdr ?? 0) < (nextYr.investmentHoldings?.sbnIdr ?? 0));
});

test('KPR & KUR Soldier Loans disburse cash, deduct annual installment, and allow extra repayment', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  state = { ...state, age: 22, cashIdr: 10_000_000 };

  const loanRes = applyForSoldierLoan(state, 'kur_mikro');
  assert.equal(loanRes.ok, true);
  assert.equal(loanRes.state.cashIdr, 40_000_000);
  assert.equal(loanRes.state.loans?.length, 1);

  const loanBefore = loanRes.state.loans![0];
  const nextYr = advanceYear(loanRes.state, () => 0.5, { suppressRandomEvents: true });
  assert.equal(nextYr.loans?.length, 1);
  assert.ok(nextYr.loans![0].remainingIdr < loanBefore.remainingIdr);

  const payoff = repayLoanExtra(nextYr, nextYr.loans![0].id);
  assert.equal(payoff.ok, true);
  assert.equal(payoff.state.loans?.length, 0);
});

test('Business operations HPP & staff salary settings recalculate revenue, costs, and 12-month cashflow', () => {
  let state = createInitialCharacter({ startMode: 'FAST_TRACK_18' });
  state = { ...state, age: 22, cashIdr: 100_000_000 };

  const bought = buyAsset(state, 'kios_waralaba');
  assert.equal(bought.ok, true);
  const biz = bought.state.assets[0];
  assert.equal(biz.category, 'usaha');
  assert.ok(biz.businessOps);

  const lowHpp = computeBusinessFinancials(biz, {
    hppPct: 40,
    staffSalaryLevel: 'SEJAHTERA',
    staffCount: 3,
  });
  const highHpp = computeBusinessFinancials(biz, {
    hppPct: 72,
    staffSalaryLevel: 'HEMAT',
    staffCount: 3,
  });
  assert.ok(lowHpp.netProfitIdr !== highHpp.netProfitIdr);

  const updated = updateBusinessOperations(bought.state, biz.id, {
    hppPct: 48,
    staffSalaryLevel: 'SEJAHTERA',
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.state.assets[0].businessOps?.hppPct, 48);
  assert.equal(updated.state.assets[0].businessOps?.staffSalaryLevel, 'SEJAHTERA');

  const bars = compute12MonthCashflow(updated.state);
  assert.equal(bars.length, 12);
  assert.ok(bars.every((b) => b.incomeIdr >= 0 && b.expenseIdr >= 0));
});
