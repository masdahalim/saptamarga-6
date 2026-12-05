import {
  DOMICILE_REGIONS,
  getDifficultyProfile,
  MACRO_CYCLE_SPECS,
  PROVISIONAL_SAVE_CONFIG,
  SIMULATION_TAX_CONFIG,
  STANDARD_OF_LIVING_SPECS,
} from './balancing';
import type {
  AssetItem,
  BusinessEntityState,
  CharacterState,
  CumulativeLedgerSummary,
  FinancialTransaction,
  FinancialTxCategory,
  HouseholdExpenseReconciliation,
  HouseholdFinanceState,
  MacroEconomyState,
  StandardOfLivingId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function safeInt(v: number, fallback = 0): number {
  if (!Number.isFinite(v)) return fallback;
  return Math.round(v);
}

export function createInitialMacroEconomy(): MacroEconomyState {
  const spec = MACRO_CYCLE_SPECS.EXPANSION;
  return {
    phase: 'EXPANSION',
    phaseQuartersElapsed: 0,
    inflationPct: spec.baseInflationPct,
    gdpGrowthPct: spec.baseGdpGrowthPct,
    unemploymentPct: spec.baseUnemploymentPct,
    interestRatePct: spec.baseInterestRatePct,
    consumerDemandIdx: spec.consumerDemandIdx,
    propertyPriceIdx: 1.0,
    marketSentiment: 0.25,
    govBudgetIdx: 1.02,
  };
}

export function advanceMacroQuarter(
  macro: MacroEconomyState | undefined,
  rng: () => number = Math.random
): { macro: MacroEconomyState; phaseChanged: boolean; note: string | null } {
  const cur = macro ?? createInitialMacroEconomy();
  const spec = MACRO_CYCLE_SPECS[cur.phase] ?? MACRO_CYCLE_SPECS.EXPANSION;
  const nextQuarters = cur.phaseQuartersElapsed + 1;

  let nextPhase = cur.phase;
  let phaseChanged = false;
  let resetQuarters = nextQuarters;

  if (nextQuarters >= spec.maxQuarters || (nextQuarters >= spec.minQuarters && rng() < 0.42)) {
    nextPhase = spec.nextPhase;
    phaseChanged = true;
    resetQuarters = 0;
  }

  const target = MACRO_CYCLE_SPECS[nextPhase];
  const jitter = (scale: number) => (rng() - 0.5) * 2 * scale;

  const nextMacro: MacroEconomyState = {
    phase: nextPhase,
    phaseQuartersElapsed: resetQuarters,
    inflationPct: Number(clamp(cur.inflationPct * 0.4 + (target.baseInflationPct + jitter(0.5)) * 0.6, 1.5, 11.5).toFixed(2)),
    gdpGrowthPct: Number(clamp(cur.gdpGrowthPct * 0.35 + (target.baseGdpGrowthPct + jitter(0.6)) * 0.65, -3.5, 7.5).toFixed(2)),
    unemploymentPct: Number(clamp(cur.unemploymentPct * 0.45 + (target.baseUnemploymentPct + jitter(0.35)) * 0.55, 3.0, 11.5).toFixed(2)),
    interestRatePct: Number(clamp(cur.interestRatePct * 0.5 + (target.baseInterestRatePct + jitter(0.25)) * 0.5, 3.75, 9.5).toFixed(2)),
    consumerDemandIdx: Number(clamp(cur.consumerDemandIdx * 0.4 + (target.consumerDemandIdx + jitter(0.04)) * 0.6, 0.7, 1.32).toFixed(3)),
    propertyPriceIdx: Number(clamp(cur.propertyPriceIdx * (1 + target.propertyAppreciationAnnual / 4 + jitter(0.005)), 0.8, 2.5).toFixed(3)),
    marketSentiment: Number(clamp((target.stockDriftMonthly >= 0 ? 0.35 : -0.4) + jitter(0.25), -1, 1).toFixed(2)),
    govBudgetIdx: Number(clamp(1 + target.baseGdpGrowthPct * 0.015 + jitter(0.02), 0.8, 1.25).toFixed(3)),
  };

  return {
    macro: nextMacro,
    phaseChanged,
    note: phaseChanged
      ? `Siklus Ekonomi Makro beralih ke fase ${target.label} (Inflasi ${nextMacro.inflationPct}%, PDB ${nextMacro.gdpGrowthPct}%).`
      : null,
  };
}

/**
 * Simulation-parameter progressive monthly income tax & pension insurance deduction.
 */
export function computeSimulationTax(monthlyGrossIdr: number): {
  taxIdr: number;
  insuranceIdr: number;
  netMonthlyIdr: number;
} {
  const gross = Math.max(0, safeInt(monthlyGrossIdr));
  if (gross <= 0) return { taxIdr: 0, insuranceIdr: 0, netMonthlyIdr: 0 };

  const insuranceIdr = Math.round(gross * SIMULATION_TAX_CONFIG.pensionInsurancePct);
  let taxable = Math.max(0, gross - insuranceIdr - SIMULATION_TAX_CONFIG.nonTaxableMonthlyIdr);
  let taxIdr = 0;
  let prevCap = 0;

  for (const b of SIMULATION_TAX_CONFIG.brackets) {
    if (taxable <= 0) break;
    const span = b.upToMonthlyIdr === Infinity ? taxable : Math.max(0, b.upToMonthlyIdr - prevCap);
    const slice = Math.min(taxable, span);
    taxIdr += Math.round(slice * b.rate);
    taxable -= slice;
    prevCap = b.upToMonthlyIdr;
  }

  return {
    taxIdr,
    insuranceIdr,
    netMonthlyIdr: Math.max(0, gross - taxIdr - insuranceIdr),
  };
}

export function createDefaultHouseholdFinance(
  state?: Partial<CharacterState>
): HouseholdFinanceState {
  const sol: StandardOfLivingId =
    (state?.rankOrder ?? -1) >= 15
      ? 'UPPER'
      : (state?.rankOrder ?? -1) >= 6
      ? 'COMFORTABLE'
      : 'MODEST';
  return {
    standardOfLiving: sol,
    savingsIdr: 0,
    emergencyFundIdr: 0,
    receivablesIdr: 0,
    monthlyBreakdown: {
      housingIdr: 0,
      foodIdr: 750_000,
      transportIdr: 200_000,
      healthIdr: 100_000,
      educationIdr: 0,
      familySupportIdr: 0,
      lifestyleIdr: 250_000,
      debtServiceIdr: 0,
    },
  };
}

export function computeMonthlyHouseholdBreakdown(state: CharacterState): {
  totalMonthlyExpenseIdr: number;
  breakdown: HouseholdFinanceState['monthlyBreakdown'];
} {
  // Children < 18 living with parents don't pay full adult household upkeep
  if (state.age < 18 && state.track === 'SIPIL') {
    const edu = state.schoolTrack === 'TARUNA_NUSANTARA' ? 230_000 : state.schoolTrack === 'SMA_IPA' ? 25_000 : 0;
    return {
      totalMonthlyExpenseIdr: edu,
      breakdown: {
        housingIdr: 0,
        foodIdr: 0,
        transportIdr: 0,
        healthIdr: 0,
        educationIdr: edu,
        familySupportIdr: 0,
        lifestyleIdr: 0,
        debtServiceIdr: 0,
      },
    };
  }

  const solId: StandardOfLivingId = state.householdFinance?.standardOfLiving ?? 'MODEST';
  const solSpec = STANDARD_OF_LIVING_SPECS[solId] ?? STANDARD_OF_LIVING_SPECS.MODEST;
  const domicileSpec = DOMICILE_REGIONS[state.domicile ?? 'Magelang'] ?? DOMICILE_REGIONS.Magelang;
  const diff = getDifficultyProfile(state.difficulty);
  const inflationFactor = 1 + Math.max(0, ((state.macroEconomy?.inflationPct ?? 3.5) - 3.0) * 0.015);
  const mult = domicileSpec.costOfLivingMult * diff.livingCostMult * inflationFactor;

  const isTniActive = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const ownsHouse = (state.assets ?? []).some((a) => a.catalogId === 'rumah_pribadi' || a.catalogId === 'kawasan_apartemen');
  const dependents = (state.family ?? []).filter(
    (m) => m.alive && (m.relation === 'Anak' || m.relation === 'Pasangan')
  ).length;
  const livesWithParents =
    state.track === 'SIPIL' &&
    state.age <= 22 &&
    dependents === 0 &&
    !state.civilianCareer?.roleId &&
    !state.alternativeCareer;

  const housingBase = livesWithParents ? 0 : isTniActive && state.rankOrder >= 6 ? 250_000 : ownsHouse ? 350_000 : 950_000;

  const childrenCount = (state.family ?? []).filter(
    (m) => m.alive && m.relation === 'Anak' && m.age >= 6 && m.age <= 22
  ).length;

  const parentSubsidyMult = livesWithParents ? 0.22 : 1;
  const housingIdr = Math.round(housingBase * mult);
  const foodIdr = Math.round((solSpec.monthlyBaseCostIdr * 0.5 * parentSubsidyMult + dependents * 380_000) * mult);
  const transportIdr = Math.round((solSpec.monthlyBaseCostIdr * 0.16 * parentSubsidyMult) * mult);
  const healthIdr = Math.round((isTniActive ? 60_000 : livesWithParents ? 40_000 : 180_000) * mult);
  const educationIdr = Math.round(childrenCount * 220_000 * mult);
  const familySupportIdr = (state.selectedPointFlaws ?? []).includes('TULANG_PUNGGUNG') ? 150_000 : 0;
  const lifestyleIdr = Math.round((solSpec.monthlyBaseCostIdr * 0.34 * parentSubsidyMult) * mult);
  const debtServiceIdr = Math.round(
    (state.loans ?? []).reduce((sum, l) => sum + Math.round(l.annualPaymentIdr / 12), 0)
  );

  const totalMonthlyExpenseIdr =
    housingIdr +
    foodIdr +
    transportIdr +
    healthIdr +
    educationIdr +
    familySupportIdr +
    lifestyleIdr +
    debtServiceIdr;

  return {
    totalMonthlyExpenseIdr,
    breakdown: {
      housingIdr,
      foodIdr,
      transportIdr,
      healthIdr,
      educationIdr,
      familySupportIdr,
      lifestyleIdr,
      debtServiceIdr,
    },
  };
}

/**
 * Separates Estimated Monthly Expense (subsidized & adult baseline),
 * Actual Month-to-Date Expense, Daily Expense, and Remaining Monthly Obligation.
 */
export function computeHouseholdExpenseDetails(state: CharacterState): HouseholdExpenseReconciliation {
  const { totalMonthlyExpenseIdr } = computeMonthlyHouseholdBreakdown(state);
  const solId: StandardOfLivingId = state.householdFinance?.standardOfLiving ?? 'MODEST';
  const solSpec = STANDARD_OF_LIVING_SPECS[solId] ?? STANDARD_OF_LIVING_SPECS.MODEST;
  const domicileSpec = DOMICILE_REGIONS[state.domicile ?? 'Magelang'] ?? DOMICILE_REGIONS.Magelang;
  const diff = getDifficultyProfile(state.difficulty);
  const inflationFactor = 1 + Math.max(0, ((state.macroEconomy?.inflationPct ?? 3.5) - 3.0) * 0.015);
  const mult = domicileSpec.costOfLivingMult * diff.livingCostMult * inflationFactor;
  const adultBaselineMonthlyIdr = Math.round((solSpec.monthlyBaseCostIdr + 950_000 + 180_000) * mult);

  const isTniActive = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const dependents = (state.family ?? []).filter(
    (m) => m.alive && (m.relation === 'Anak' || m.relation === 'Pasangan')
  ).length;
  const livesWithParents =
    state.track === 'SIPIL' &&
    state.age <= 22 &&
    dependents === 0 &&
    !state.civilianCareer?.roleId &&
    !state.alternativeCareer;

  const notes: string[] = [];
  if (state.age < 18 && state.track === 'SIPIL') {
    notes.push('Pelajar di bawah 18 thn (biaya ditanggung keluarga)');
  } else if (livesWithParents) {
    notes.push('Subsidi orang tua (tinggal bersama keluarga, sewa Rp 0 & koef. 0.22x)');
  } else if (isTniActive && state.rankOrder >= 6) {
    notes.push('Subsidi rumah dinas asrama TNI');
  }
  notes.push(`Pengali wilayah ${state.domicile ?? 'Magelang'} ${domicileSpec.costOfLivingMult.toFixed(2)}x`);

  const dayOfMonth = state.simClock?.day ?? 1;
  const monthKey = state.simClock ? `${state.simClock.year}-${state.simClock.month}` : '';
  const mtdRecorded = state.lastLivingPaidMonthKey === monthKey ? state.monthToDateLivingPaidIdr ?? 0 : 0;
  const actualMonthToDateExpenseIdr =
    mtdRecorded > 0 ? mtdRecorded : dayOfMonth >= 1 ? totalMonthlyExpenseIdr : 0;
  const dailyExpenseIdr = Math.round(totalMonthlyExpenseIdr / 30);
  const remainingMonthlyObligationIdr = Math.max(
    0,
    (state.pendingBillIdr ?? 0) + Math.max(0, totalMonthlyExpenseIdr - actualMonthToDateExpenseIdr)
  );

  return {
    adultBaselineMonthlyIdr,
    estimatedMonthlyExpenseIdr: totalMonthlyExpenseIdr,
    actualMonthToDateExpenseIdr,
    dailyExpenseIdr,
    remainingMonthlyObligationIdr,
    subsidyNote: notes.join(' · '),
  };
}

export function createCumulativeLedgerSummary(initialCashBaseIdr = 0): CumulativeLedgerSummary {
  return {
    initialCashBaseIdr: Math.max(0, safeInt(initialCashBaseIdr, 0)),
    salaryInflowIdr: 0,
    businessInflowIdr: 0,
    businessCapitalOutflowIdr: 0,
    investmentNetFlowIdr: 0,
    assetNetFlowIdr: 0,
    livingAndTaxOutflowIdr: 0,
    loanNetFlowIdr: 0,
    eventAndCareerInflowIdr: 0,
    totalSignedDeltaIdr: 0,
    totalTransactionsCount: 0,
  };
}

/**
 * Atomic cash mutation + double-entry-style ledger recording.
 * Guarantees cash never becomes NaN or silently drifts without an audit trail.
 */
export function recordCashLedgerTransaction(
  state: CharacterState,
  params: {
    category: FinancialTxCategory;
    fromAccount: string;
    toAccount: string;
    deltaCashIdr: number;
    note: string;
    allowNegativeFloor?: boolean;
  }
): CharacterState {
  const before = safeInt(state.cashIdr, 0);
  const delta = safeInt(params.deltaCashIdr, 0);
  const after = params.allowNegativeFloor ? before + delta : Math.max(0, before + delta);
  const actualDelta = after - before;
  if (actualDelta === 0 && delta === 0) return state;

  const clock = state.simClock;
  const year = clock?.year ?? state.birthYear + state.age;
  const dateLabel = clock
    ? `${String(clock.day).padStart(2, '0')}/${String(clock.month).padStart(2, '0')}/${clock.year}`
    : `${year}`;

  const tx: FinancialTransaction = {
    id: `tx_${year}_${state.age}_${(state.financialLedger?.length ?? 0) + 1}_${Math.abs(actualDelta) % 997}`,
    dateLabel,
    age: state.age,
    year,
    category: params.category,
    fromAccount: params.fromAccount,
    toAccount: params.toAccount,
    amountIdr: Math.abs(actualDelta),
    beforeCashIdr: before,
    afterCashIdr: after,
    note: params.note,
  };

  const prevLedger = state.financialLedger ?? [];
  const baseCum: CumulativeLedgerSummary =
    state.cumulativeLedger ??
    createCumulativeLedgerSummary(
      prevLedger.length > 0
        ? prevLedger[prevLedger.length - 1]!.beforeCashIdr
        : before
    );

  const nextCum: CumulativeLedgerSummary = {
    ...baseCum,
    totalSignedDeltaIdr: baseCum.totalSignedDeltaIdr + actualDelta,
    totalTransactionsCount: baseCum.totalTransactionsCount + 1,
  };

  if (params.category === 'SALARY' || params.category === 'PAYROLL') {
    nextCum.salaryInflowIdr += actualDelta;
  } else if (params.category === 'BUSINESS') {
    if (actualDelta >= 0) nextCum.businessInflowIdr += actualDelta;
    else nextCum.businessCapitalOutflowIdr += Math.abs(actualDelta);
  } else if (params.category === 'INVESTMENT') {
    nextCum.investmentNetFlowIdr += actualDelta;
  } else if (params.category === 'ASSET') {
    nextCum.assetNetFlowIdr += actualDelta;
  } else if (
    params.category === 'LIVING' ||
    params.category === 'TAX' ||
    ((params.category === 'HEALTH' || params.category === 'EDUCATION') && actualDelta < 0)
  ) {
    if (actualDelta < 0) nextCum.livingAndTaxOutflowIdr += Math.abs(actualDelta);
    else nextCum.eventAndCareerInflowIdr += actualDelta;
  } else if (params.category === 'LOAN') {
    nextCum.loanNetFlowIdr += actualDelta;
  } else {
    nextCum.eventAndCareerInflowIdr += actualDelta;
  }

  return {
    ...state,
    cashIdr: after,
    cumulativeLedger: nextCum,
    financialLedger: [tx, ...prevLedger].slice(0, PROVISIONAL_SAVE_CONFIG.MAX_LEDGER_ENTRIES),
  };
}

export function setHouseholdStandardOfLiving(
  state: CharacterState,
  sol: StandardOfLivingId
): { state: CharacterState; ok: boolean; message: string } {
  const hh = state.householdFinance ?? createDefaultHouseholdFinance(state);
  const updated: CharacterState = {
    ...state,
    householdFinance: {
      ...hh,
      standardOfLiving: sol,
    },
  };
  const { breakdown, totalMonthlyExpenseIdr } = computeMonthlyHouseholdBreakdown(updated);
  const finalState: CharacterState = {
    ...updated,
    householdFinance: {
      ...updated.householdFinance!,
      monthlyBreakdown: breakdown,
    },
  };
  const spec = STANDARD_OF_LIVING_SPECS[sol];
  return {
    ok: true,
    state: finalState,
    message: `Gaya hidup rumah tangga disetel ke ${spec.label} (est. Rp ${totalMonthlyExpenseIdr.toLocaleString('id-ID')}/bln).`,
  };
}

export function transferToSavingsOrEmergency(
  state: CharacterState,
  target: 'savings' | 'emergency',
  amountIdr: number,
  direction: 'deposit' | 'withdraw'
): { state: CharacterState; ok: boolean; message: string } {
  const cleanAmt = Math.max(0, safeInt(amountIdr));
  if (cleanAmt < 100_000) {
    return { state, ok: false, message: 'Nominal minimal transaksi tabungan adalah Rp 100.000.' };
  }
  const hh = state.householdFinance ?? createDefaultHouseholdFinance(state);
  if (direction === 'deposit') {
    if (state.cashIdr < cleanAmt) {
      return { state, ok: false, message: 'Kas bersih tidak mencukupi untuk disisihkan.' };
    }
    const nextHh: HouseholdFinanceState = {
      ...hh,
      savingsIdr: target === 'savings' ? hh.savingsIdr + cleanAmt : hh.savingsIdr,
      emergencyFundIdr: target === 'emergency' ? hh.emergencyFundIdr + cleanAmt : hh.emergencyFundIdr,
    };
    const nextState = recordCashLedgerTransaction(
      { ...state, householdFinance: nextHh },
      {
        category: 'LIVING',
        fromAccount: 'Kas Pribadi',
        toAccount: target === 'emergency' ? 'Dana Darurat' : 'Tabungan Keluarga',
        deltaCashIdr: -cleanAmt,
        note: `Sisihkan ke ${target === 'emergency' ? 'Dana Darurat' : 'Tabungan Keluarga'}`,
      }
    );
    return { ok: true, state: nextState, message: `Berhasil menyisihkan Rp ${cleanAmt.toLocaleString('id-ID')}.` };
  } else {
    const avail = target === 'emergency' ? hh.emergencyFundIdr : hh.savingsIdr;
    const draw = Math.min(avail, cleanAmt);
    if (draw <= 0) {
      return { state, ok: false, message: 'Saldo rekening tujuan masih Rp 0.' };
    }
    const nextHh: HouseholdFinanceState = {
      ...hh,
      savingsIdr: target === 'savings' ? hh.savingsIdr - draw : hh.savingsIdr,
      emergencyFundIdr: target === 'emergency' ? hh.emergencyFundIdr - draw : hh.emergencyFundIdr,
    };
    const nextState = recordCashLedgerTransaction(
      { ...state, householdFinance: nextHh },
      {
        category: 'LIVING',
        fromAccount: target === 'emergency' ? 'Dana Darurat' : 'Tabungan Keluarga',
        toAccount: 'Kas Pribadi',
        deltaCashIdr: draw,
        note: `Tarik dari ${target === 'emergency' ? 'Dana Darurat' : 'Tabungan Keluarga'}`,
      }
    );
    return { ok: true, state: nextState, message: `Berhasil menarik Rp ${draw.toLocaleString('id-ID')} ke Kas Bersih.` };
  }
}

// ============================================================================
// BUSINESS ENGINE 2.0 (SEPARATED COMPANY CASH, INVENTORY, BREAK-EVEN, BANKRUPTCY)
// ============================================================================

export function createDefaultBusinessEntity(asset: AssetItem): BusinessEntityState {
  const baseMonthlyRev = Math.max(400_000, Math.round((asset.baseRevenueIdr ?? asset.annualIncomeIdr * 1.45) / 12));
  const unitPriceIdr = asset.catalogId === 'kontraktor_pertahanan' ? 2_500_000 : asset.catalogId === 'ruko_sewa' ? 1_200_000 : 45_000;
  const capacityUnits = Math.max(12, Math.round(baseMonthlyRev / unitPriceIdr));
  const hppPct = asset.businessOps?.hppPct ?? 55;
  return {
    assetId: asset.id,
    name: asset.name,
    companyCashIdr: Math.round(asset.valueIdr * 0.12),
    inventoryUnits: Math.round(capacityUnits * 0.8),
    unitPriceIdr,
    unitCostIdr: Math.round(unitPriceIdr * (hppPct / 100)),
    demandScore: 1.0,
    capacityUnits,
    qualityScore: 72,
    competitorPressure: 28,
    managerHired: false,
    debtIdr: 0,
    cumulativeLossIdr: 0,
    bankrupt: false,
    revenueLastMonthIdr: 0,
    profitLastMonthIdr: 0,
  };
}

export function ensureBusinessEntities(state: CharacterState): Record<string, BusinessEntityState> {
  const current = { ...(state.businessEntities ?? {}) };
  for (const asset of state.assets ?? []) {
    if (asset.category === 'usaha' && !current[asset.id]) {
      current[asset.id] = createDefaultBusinessEntity(asset);
    }
  }
  return current;
}

export function simulateMonthlyBusinessCycle(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; notes: string[] } {
  const businessAssets = (state.assets ?? []).filter((a) => a.category === 'usaha');
  if (businessAssets.length === 0) return { state, notes: [] };

  const entities = ensureBusinessEntities(state);
  const macro = state.macroEconomy ?? createInitialMacroEconomy();
  const bizRoutineBonus = ((state.weeklyRoutine?.businessPct ?? 10) / 100) * 0.25;
  const notes: string[] = [];

  for (const asset of businessAssets) {
    const ent = { ...(entities[asset.id] ?? createDefaultBusinessEntity(asset)) };
    if (ent.bankrupt) {
      entities[asset.id] = ent;
      continue;
    }

    const ops = asset.businessOps ?? { hppPct: 55, staffSalaryLevel: 'STANDAR', staffCount: 2 };
    const mgrFactor = ent.managerHired ? 1.12 : 1.0 + bizRoutineBonus;
    const compFactor = Math.max(0.55, 1.15 - ent.competitorPressure * 0.004);
    const qualityFactor = 0.72 + (ent.qualityScore / 100) * 0.48;
    const demandMultiplier = macro.consumerDemandIdx * compFactor * qualityFactor * mgrFactor * (0.9 + rng() * 0.2);

    const unitsSold = Math.min(ent.capacityUnits, Math.max(1, Math.round(ent.capacityUnits * demandMultiplier * 0.82)));
    const revenueIdr = unitsSold * ent.unitPriceIdr;
    const cogsIdr = Math.round(revenueIdr * (ops.hppPct / 100));
    const salaryPerStaff = ops.staffSalaryLevel === 'HEMAT' ? 1_100_000 : ops.staffSalaryLevel === 'SEJAHTERA' ? 2_250_000 : 1_650_000;
    const payrollIdr = Math.round((ops.staffCount * salaryPerStaff + (ent.managerHired ? 3_500_000 : 0)) * (asset.valueIdr < 20_000_000 ? 0.25 : 1));
    const overheadIdr = Math.round(asset.annualCostIdr / 12);

    const monthlyProfit = revenueIdr - cogsIdr - payrollIdr - overheadIdr;
    let nextCompanyCash = ent.companyCashIdr + monthlyProfit;
    let nextLoss = ent.cumulativeLossIdr;
    let bankrupt = false;

    if (monthlyProfit < 0) {
      nextLoss += Math.abs(monthlyProfit);
    } else {
      nextLoss = Math.max(0, nextLoss - Math.round(monthlyProfit * 0.5));
    }

    if (nextCompanyCash < -Math.round(asset.valueIdr * 0.45)) {
      bankrupt = true;
      notes.push(`PERINGATAN BISNIS: ${ent.name} dinyatakan PAILIT akibat defisit kas operasional berkepanjangan!`);
    }

    entities[asset.id] = {
      ...ent,
      companyCashIdr: nextCompanyCash,
      inventoryUnits: Math.max(0, ent.capacityUnits - unitsSold),
      demandScore: Number(clamp(demandMultiplier, 0.5, 1.6).toFixed(2)),
      competitorPressure: clamp(Math.round(ent.competitorPressure + (rng() - 0.45) * 4), 10, 85),
      cumulativeLossIdr: nextLoss,
      bankrupt,
      revenueLastMonthIdr: revenueIdr,
      profitLastMonthIdr: monthlyProfit,
    };
  }

  return {
    state: {
      ...state,
      businessEntities: entities,
    },
    notes,
  };
}

export function withdrawBusinessDividend(
  state: CharacterState,
  assetId: string,
  amountIdr: number
): { state: CharacterState; ok: boolean; message: string } {
  const entities = ensureBusinessEntities(state);
  const ent = entities[assetId];
  if (!ent) return { state, ok: false, message: 'Entitas usaha tidak ditemukan.' };
  if (ent.bankrupt) return { state, ok: false, message: 'Usaha berstatus pailit; tidak dapat menarik dividen.' };

  const cleanAmt = Math.max(0, safeInt(amountIdr));
  if (cleanAmt < 100_000) return { state, ok: false, message: 'Minimal penarikan dividen Rp 100.000.' };
  if (ent.companyCashIdr < cleanAmt) {
    return { state, ok: false, message: `Kas perusahaan ${ent.name} hanya Rp ${ent.companyCashIdr.toLocaleString('id-ID')}.` };
  }

  const nextEntities = {
    ...entities,
    [assetId]: { ...ent, companyCashIdr: ent.companyCashIdr - cleanAmt },
  };
  const nextState = recordCashLedgerTransaction(
    { ...state, businessEntities: nextEntities },
    {
      category: 'BUSINESS',
      fromAccount: `Kas Perusahaan (${ent.name})`,
      toAccount: 'Kas Pribadi',
      deltaCashIdr: cleanAmt,
      note: `Tarik dividen/gaji pemilik dari ${ent.name}`,
    }
  );
  return { ok: true, state: nextState, message: `Dividen Rp ${cleanAmt.toLocaleString('id-ID')} dicairkan ke Kas Pribadi.` };
}

export function injectBusinessCapital(
  state: CharacterState,
  assetId: string,
  amountIdr: number
): { state: CharacterState; ok: boolean; message: string } {
  const entities = ensureBusinessEntities(state);
  const ent = entities[assetId];
  if (!ent) return { state, ok: false, message: 'Entitas usaha tidak ditemukan.' };
  const cleanAmt = Math.max(0, safeInt(amountIdr));
  if (cleanAmt < 250_000) return { state, ok: false, message: 'Minimal suntik modal Rp 250.000.' };
  if (state.cashIdr < cleanAmt) return { state, ok: false, message: 'Kas pribadi tidak mencukupi untuk suntik modal.' };

  const nextEntities = {
    ...entities,
    [assetId]: {
      ...ent,
      companyCashIdr: ent.companyCashIdr + cleanAmt,
      bankrupt: ent.companyCashIdr + cleanAmt > 0 ? false : ent.bankrupt,
    },
  };
  const nextState = recordCashLedgerTransaction(
    { ...state, businessEntities: nextEntities },
    {
      category: 'BUSINESS',
      fromAccount: 'Kas Pribadi',
      toAccount: `Kas Perusahaan (${ent.name})`,
      deltaCashIdr: -cleanAmt,
      note: `Suntikan modal kerja ke ${ent.name}`,
    }
  );
  return { ok: true, state: nextState, message: `Modal Rp ${cleanAmt.toLocaleString('id-ID')} disuntikkan ke ${ent.name}.` };
}

export function toggleBusinessManager(
  state: CharacterState,
  assetId: string
): { state: CharacterState; ok: boolean; message: string } {
  const entities = ensureBusinessEntities(state);
  const ent = entities[assetId];
  if (!ent) return { state, ok: false, message: 'Entitas usaha tidak ditemukan.' };
  const nextHired = !ent.managerHired;
  return {
    ok: true,
    state: {
      ...state,
      businessEntities: {
        ...entities,
        [assetId]: { ...ent, managerHired: nextHired },
      },
    },
    message: nextHired
      ? `Manajer Operasional direkrut untuk ${ent.name} (+12% efisiensi permintaan, beban gaji Rp 3,5 Jt/bln).`
      : `Manajer Operasional ${ent.name} diberhentikan untuk efisiensi biaya.`,
  };
}

export function computeNetWorth(state: CharacterState): {
  cashIdr: number;
  savingsAndEmergencyIdr: number;
  investmentsIdr: number;
  assetsValueIdr: number;
  businessCashIdr: number;
  debtIdr: number;
  netWorthIdr: number;
} {
  const cashIdr = safeInt(state.cashIdr);
  const hh = state.householdFinance;
  const savingsAndEmergencyIdr = safeInt((hh?.savingsIdr ?? 0) + (hh?.emergencyFundIdr ?? 0));
  const investmentsIdr = safeInt(state.investmentsIdr);
  const assetsValueIdr = (state.assets ?? []).reduce((sum, a) => sum + safeInt(a.valueIdr), 0);
  const businessCashIdr = Object.values(state.businessEntities ?? {}).reduce(
    (sum, b) => sum + Math.max(0, safeInt(b.companyCashIdr)),
    0
  );
  const debtIdr = (state.loans ?? []).reduce((sum, l) => sum + Math.max(0, safeInt(l.remainingIdr)), 0);
  const netWorthIdr = cashIdr + savingsAndEmergencyIdr + investmentsIdr + assetsValueIdr + businessCashIdr - debtIdr;
  return {
    cashIdr,
    savingsAndEmergencyIdr,
    investmentsIdr,
    assetsValueIdr,
    businessCashIdr,
    debtIdr,
    netWorthIdr,
  };
}

export function computeDebtServiceRatio(state: CharacterState, monthlyGrossIncomeIdr: number): number {
  const monthlyDebt = (state.loans ?? []).reduce((sum, l) => sum + Math.round(l.annualPaymentIdr / 12), 0);
  if (monthlyGrossIncomeIdr <= 0) return monthlyDebt > 0 ? 1 : 0;
  return Number((monthlyDebt / monthlyGrossIncomeIdr).toFixed(3));
}

export interface WealthReconciliationReport {
  initialCashBaseIdr: number;
  salaryInflowIdr: number;
  businessInflowIdr: number;
  businessCapitalOutflowIdr: number;
  investmentNetFlowIdr: number;
  assetNetFlowIdr: number;
  livingAndTaxOutflowIdr: number;
  loanNetFlowIdr: number;
  eventAndCareerInflowIdr: number;
  expectedCashIdr: number;
  actualCashIdr: number;
  lifetimeInterestExpenseIdr: number;
  currentNetWorthIdr: number;
  ledgerEntryCount: number;
  unexplainedDriftIdr: number;
}

export function computeWealthReconciliation(state: CharacterState): WealthReconciliationReport {
  const ledger = state.financialLedger ?? [];
  const nw = computeNetWorth(state);
  const actualCashIdr = safeInt(state.cashIdr, 0);
  const lifetimeInterestExpenseIdr = safeInt(state.lifetimeInterestExpenseIdr ?? 0, 0);

  if (state.cumulativeLedger) {
    const c = state.cumulativeLedger;
    const expectedCashIdr = c.initialCashBaseIdr + c.totalSignedDeltaIdr;
    const unexplainedDriftIdr = actualCashIdr - expectedCashIdr;
    return {
      initialCashBaseIdr: c.initialCashBaseIdr,
      salaryInflowIdr: c.salaryInflowIdr,
      businessInflowIdr: c.businessInflowIdr,
      businessCapitalOutflowIdr: c.businessCapitalOutflowIdr,
      investmentNetFlowIdr: c.investmentNetFlowIdr,
      assetNetFlowIdr: c.assetNetFlowIdr,
      livingAndTaxOutflowIdr: c.livingAndTaxOutflowIdr,
      loanNetFlowIdr: c.loanNetFlowIdr,
      eventAndCareerInflowIdr: c.eventAndCareerInflowIdr,
      expectedCashIdr,
      actualCashIdr,
      lifetimeInterestExpenseIdr,
      currentNetWorthIdr: nw.netWorthIdr,
      ledgerEntryCount: c.totalTransactionsCount,
      unexplainedDriftIdr,
    };
  }

  let salaryInflowIdr = 0;
  let businessInflowIdr = 0;
  let businessCapitalOutflowIdr = 0;
  let investmentNetFlowIdr = 0;
  let assetNetFlowIdr = 0;
  let livingAndTaxOutflowIdr = 0;
  let loanNetFlowIdr = 0;
  let eventAndCareerInflowIdr = 0;
  let signedTotal = 0;

  for (const tx of ledger) {
    const isInflow = tx.afterCashIdr >= tx.beforeCashIdr;
    const signed = isInflow ? tx.amountIdr : -tx.amountIdr;
    signedTotal += signed;
    if (tx.category === 'SALARY' || tx.category === 'PAYROLL') salaryInflowIdr += signed;
    else if (tx.category === 'BUSINESS') {
      if (signed >= 0) businessInflowIdr += signed;
      else businessCapitalOutflowIdr += Math.abs(signed);
    } else if (tx.category === 'INVESTMENT') investmentNetFlowIdr += signed;
    else if (tx.category === 'ASSET') assetNetFlowIdr += signed;
    else if (
      tx.category === 'LIVING' ||
      tx.category === 'TAX' ||
      ((tx.category === 'HEALTH' || tx.category === 'EDUCATION') && !isInflow)
    ) {
      if (!isInflow) livingAndTaxOutflowIdr += Math.abs(signed);
      else eventAndCareerInflowIdr += signed;
    } else if (tx.category === 'LOAN') loanNetFlowIdr += signed;
    else eventAndCareerInflowIdr += signed;
  }

  const initialCashBaseIdr =
    ledger.length > 0 ? ledger[ledger.length - 1]!.beforeCashIdr : actualCashIdr;
  const expectedCashIdr = initialCashBaseIdr + signedTotal;
  const unexplainedDriftIdr = actualCashIdr - expectedCashIdr;

  return {
    initialCashBaseIdr,
    salaryInflowIdr,
    businessInflowIdr,
    businessCapitalOutflowIdr,
    investmentNetFlowIdr,
    assetNetFlowIdr,
    livingAndTaxOutflowIdr,
    loanNetFlowIdr,
    eventAndCareerInflowIdr,
    expectedCashIdr,
    actualCashIdr,
    lifetimeInterestExpenseIdr,
    currentNetWorthIdr: nw.netWorthIdr,
    ledgerEntryCount: ledger.length,
    unexplainedDriftIdr,
  };
}

