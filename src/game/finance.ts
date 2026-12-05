import { MACRO_CYCLE_SPECS } from './balancing';
import { recordCashLedgerTransaction } from './economy';
import { getRankDef } from './ranks';
import type {
  AssetItem,
  BusinessOpsConfig,
  BusinessStaffLevel,
  CharacterState,
  InvestmentHoldings,
  InvestmentInstrumentId,
  LoanType,
  LogEntry,
  MonthlyCashflowPoint,
  SoldierLoan,
} from './types';

function formatIdrShort(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function makeFinanceLog(
  age: number,
  year: number,
  text: string,
  deltaSummary?: string,
  rng: () => number = Math.random
): LogEntry {
  return {
    id: `fin_${year}_${age}_${Math.floor(rng() * 1_000_000)}`,
    age,
    year,
    category: 'aset',
    text,
    deltaSummary,
  };
}

export interface InvestmentInstrumentSpec {
  id: InvestmentInstrumentId;
  name: string;
  subtitle: string;
  minYield: number;
  maxYield: number;
  riskLabel: string;
  minDepositIdr: number;
}

export const INVESTMENT_CATALOG: InvestmentInstrumentSpec[] = [
  {
    id: 'emas',
    name: 'Emas Antam (Logam Mulia)',
    subtitle: 'Lindung nilai inflasi jangka panjang · Imbal hasil fluktuatif 4%–12%/thn.',
    minYield: 0.04,
    maxYield: 0.12,
    riskLabel: 'Moderat · Likuid',
    minDepositIdr: 1_000_000,
  },
  {
    id: 'deposito',
    name: 'Deposito Bank Himbara',
    subtitle: 'Simpanan berjangka aman dijamin LPS · Bunga tetap 5,5%/thn.',
    minYield: 0.055,
    maxYield: 0.055,
    riskLabel: 'Rendah · Stabil',
    minDepositIdr: 1_000_000,
  },
  {
    id: 'sbn',
    name: 'SBN Ritel Negara (ORI / SBR)',
    subtitle: 'Obligasi ritel pembiayaan negara · Kupon tetap 6,8%/thn + penguatan mental.',
    minYield: 0.068,
    maxYield: 0.068,
    riskLabel: 'Dijamin Negara',
    minDepositIdr: 1_000_000,
  },
  {
    id: 'reksadana',
    name: 'Reksa Dana Campuran',
    subtitle: 'Portofolio terkelola pasar uang & ekuitas · Imbal hasil moderat -2% s.d. +12%/thn.',
    minYield: -0.02,
    maxYield: 0.12,
    riskLabel: 'Moderat · Diversifikasi',
    minDepositIdr: 1_000_000,
  },
  {
    id: 'obligasi',
    name: 'Obligasi Korporasi A+',
    subtitle: 'Surat utang korporasi peringkat investasi · Kupon 8,2%/thn, risiko gagal bayar rendah.',
    minYield: 0.06,
    maxYield: 0.085,
    riskLabel: 'Menengah · Kupon',
    minDepositIdr: 1_000_000,
  },
  {
    id: 'saham',
    name: 'Bursa Saham IDX (Bluechip)',
    subtitle: 'Saham perbankan & BUMN pertahanan · Potensi imbal hasil -8% s.d. +22%/thn.',
    minYield: -0.08,
    maxYield: 0.22,
    riskLabel: 'Agresif · Bursa',
    minDepositIdr: 1_000_000,
  },
  {
    id: 'kripto',
    name: 'Aset Kripto Nusantara',
    subtitle: 'Aset digital volatilitas tinggi · Peluang lonjakan +38% atau koreksi -24%/thn.',
    minYield: -0.24,
    maxYield: 0.38,
    riskLabel: 'Spekulatif · Tinggi',
    minDepositIdr: 1_000_000,
  },
];

export interface LoanOfferSpec {
  id: string;
  type: LoanType;
  name: string;
  amountIdr: number;
  annualRate: number;
  tenorYears: number;
  minAge: number;
  requireTniOrBusiness?: boolean;
  desc: string;
}

export const LOAN_OFFERS: LoanOfferSpec[] = [
  {
    id: 'kpr_reguler',
    type: 'KPR_PRAJURIT',
    name: 'KPR Swakelola Prajurit (Tipe 45)',
    amountIdr: 150_000_000,
    annualRate: 0.05,
    tenorYears: 10,
    minAge: 21,
    desc: 'Kredit pemilikan rumah subsidi bunga 5%/thn untuk prajurit & keluarga muda.',
  },
  {
    id: 'kpr_perwira',
    type: 'KPR_PRAJURIT',
    name: 'KPR Griya Perwira (Tipe 90)',
    amountIdr: 350_000_000,
    annualRate: 0.055,
    tenorYears: 15,
    minAge: 24,
    desc: 'Fasilitas kredit perumahan skala keluarga besar dengan tenor panjang 15 tahun.',
  },
  {
    id: 'kur_mikro',
    type: 'KUR_PRAJURIT',
    name: 'KUR Usaha Keluarga Mikro',
    amountIdr: 30_000_000,
    annualRate: 0.06,
    tenorYears: 3,
    minAge: 19,
    desc: 'Modal kerja cepat bunga 6%/thn untuk merintis kedai, waralaba, atau kebun produktif.',
  },
  {
    id: 'kur_ekspansi',
    type: 'KUR_PRAJURIT',
    name: 'KUR Ekspansi Usaha Mandiri',
    amountIdr: 80_000_000,
    annualRate: 0.06,
    tenorYears: 5,
    minAge: 22,
    desc: 'Pembiayaan ekspansi usaha produktif & tambahan modal stok barang.',
  },
  {
    id: 'gadai_sk',
    type: 'GADAI_SK',
    name: 'Gadai SK / Kredit Kilat Koperasi',
    amountIdr: 40_000_000,
    annualRate: 0.075,
    tenorYears: 4,
    minAge: 19,
    requireTniOrBusiness: true,
    desc: 'Pinjaman kilat beragunan SK Pengangkatan TNI / Ijazah untuk kebutuhan darurat atau modal usaha.',
  },
];

export function getInvestmentHoldings(state: CharacterState): InvestmentHoldings {
  const raw = state.investmentHoldings;
  const totalInv = Math.max(0, Math.round(state.investmentsIdr ?? 0));
  if (!raw) {
    return {
      emasIdr: 0,
      depositoIdr: totalInv,
      sbnIdr: 0,
      reksadanaIdr: 0,
      obligasiIdr: 0,
      sahamIdr: 0,
      kriptoIdr: 0,
    };
  }
  const emasIdr = Math.max(0, Math.round(raw.emasIdr ?? 0));
  const depositoIdr = Math.max(0, Math.round(raw.depositoIdr ?? 0));
  const sbnIdr = Math.max(0, Math.round(raw.sbnIdr ?? 0));
  const reksadanaIdr = Math.max(0, Math.round(raw.reksadanaIdr ?? 0));
  const obligasiIdr = Math.max(0, Math.round(raw.obligasiIdr ?? 0));
  const sahamIdr = Math.max(0, Math.round(raw.sahamIdr ?? 0));
  const kriptoIdr = Math.max(0, Math.round(raw.kriptoIdr ?? 0));
  const sum = emasIdr + depositoIdr + sbnIdr + reksadanaIdr + obligasiIdr + sahamIdr + kriptoIdr;
  if (sum !== totalInv && totalInv > 0 && sum === 0) {
    return { emasIdr: 0, depositoIdr: totalInv, sbnIdr: 0, reksadanaIdr: 0, obligasiIdr: 0, sahamIdr: 0, kriptoIdr: 0 };
  }
  return { emasIdr, depositoIdr, sbnIdr, reksadanaIdr, obligasiIdr, sahamIdr, kriptoIdr };
}

export function getTotalInvestments(holdings: InvestmentHoldings): number {
  return (
    holdings.emasIdr +
    holdings.depositoIdr +
    holdings.sbnIdr +
    (holdings.reksadanaIdr ?? 0) +
    (holdings.obligasiIdr ?? 0) +
    (holdings.sahamIdr ?? 0) +
    (holdings.kriptoIdr ?? 0)
  );
}

export function investInInstrument(
  state: CharacterState,
  instrument: InvestmentInstrumentId,
  amountIdr: number,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.prisonState) {
    return { state, ok: false, message: 'Transaksi investasi dibekukan selama masa tahanan.' };
  }
  if (state.age < 18) {
    return { state, ok: false, message: 'Usia minimal 18 tahun untuk membuka portofolio investasi.' };
  }
  const cleanAmount = Math.round(amountIdr);
  if (cleanAmount < 1_000_000) {
    return { state, ok: false, message: 'Nominal minimal penempatan investasi adalah Rp 1.000.000.' };
  }
  if (state.cashIdr < cleanAmount) {
    return { state, ok: false, message: `Kas bersih tidak cukup (butuh ${formatIdrShort(cleanAmount)}).` };
  }

  const holdings = getInvestmentHoldings(state);
  const spec = INVESTMENT_CATALOG.find((i) => i.id === instrument)!;
  const nextHoldings: InvestmentHoldings = { ...holdings };
  if (instrument === 'emas') nextHoldings.emasIdr += cleanAmount;
  else if (instrument === 'deposito') nextHoldings.depositoIdr += cleanAmount;
  else if (instrument === 'sbn') nextHoldings.sbnIdr += cleanAmount;
  else if (instrument === 'reksadana') nextHoldings.reksadanaIdr = (nextHoldings.reksadanaIdr ?? 0) + cleanAmount;
  else if (instrument === 'obligasi') nextHoldings.obligasiIdr = (nextHoldings.obligasiIdr ?? 0) + cleanAmount;
  else if (instrument === 'saham') nextHoldings.sahamIdr = (nextHoldings.sahamIdr ?? 0) + cleanAmount;
  else nextHoldings.kriptoIdr = (nextHoldings.kriptoIdr ?? 0) + cleanAmount;

  const nextTotal = getTotalInvestments(nextHoldings);
  const msg = `Menempatkan ${formatIdrShort(cleanAmount)} ke ${spec.name}.`;
  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      investmentsIdr: nextTotal,
      investmentHoldings: nextHoldings,
      logs: [
        makeFinanceLog(state.age, state.birthYear + state.age, msg, `+${formatIdrShort(cleanAmount)}`, rng),
        ...state.logs,
      ],
    },
    {
      category: 'INVESTMENT',
      fromAccount: 'Kas Pribadi',
      toAccount: spec.name,
      deltaCashIdr: -cleanAmount,
      note: msg,
    }
  );

  return {
    ok: true,
    message: msg,
    state: ledgered,
  };
}

export function withdrawInvestment(
  state: CharacterState,
  instrument: InvestmentInstrumentId,
  amountIdr: number,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.prisonState) {
    return { state, ok: false, message: 'Rekening investasi dibekukan selama masa tahanan.' };
  }
  const holdings = getInvestmentHoldings(state);
  const current =
    instrument === 'emas'
      ? holdings.emasIdr
      : instrument === 'deposito'
      ? holdings.depositoIdr
      : instrument === 'sbn'
      ? holdings.sbnIdr
      : instrument === 'reksadana'
      ? holdings.reksadanaIdr ?? 0
      : instrument === 'obligasi'
      ? holdings.obligasiIdr ?? 0
      : instrument === 'saham'
      ? holdings.sahamIdr ?? 0
      : holdings.kriptoIdr ?? 0;
  if (current <= 0) {
    return { state, ok: false, message: 'Saldo instrumen investasi tersebut masih kosong.' };
  }
  const withdrawAmt = Math.min(current, Math.max(0, Math.round(amountIdr)));
  if (withdrawAmt <= 0) {
    return { state, ok: false, message: 'Nominal pencairan tidak valid.' };
  }

  const spec = INVESTMENT_CATALOG.find((i) => i.id === instrument)!;
  const nextHoldings: InvestmentHoldings = { ...holdings };
  if (instrument === 'emas') nextHoldings.emasIdr -= withdrawAmt;
  else if (instrument === 'deposito') nextHoldings.depositoIdr -= withdrawAmt;
  else if (instrument === 'sbn') nextHoldings.sbnIdr -= withdrawAmt;
  else if (instrument === 'reksadana') nextHoldings.reksadanaIdr = Math.max(0, (nextHoldings.reksadanaIdr ?? 0) - withdrawAmt);
  else if (instrument === 'obligasi') nextHoldings.obligasiIdr = Math.max(0, (nextHoldings.obligasiIdr ?? 0) - withdrawAmt);
  else if (instrument === 'saham') nextHoldings.sahamIdr = Math.max(0, (nextHoldings.sahamIdr ?? 0) - withdrawAmt);
  else nextHoldings.kriptoIdr = Math.max(0, (nextHoldings.kriptoIdr ?? 0) - withdrawAmt);

  const nextTotal = getTotalInvestments(nextHoldings);
  const msg = `Mencairkan ${formatIdrShort(withdrawAmt)} dari ${spec.name} ke Kas Bersih.`;
  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      investmentsIdr: nextTotal,
      investmentHoldings: nextHoldings,
      logs: [
        makeFinanceLog(state.age, state.birthYear + state.age, msg, `+${formatIdrShort(withdrawAmt)} Kas`, rng),
        ...state.logs,
      ],
    },
    {
      category: 'INVESTMENT',
      fromAccount: spec.name,
      toAccount: 'Kas Pribadi',
      deltaCashIdr: withdrawAmt,
      note: msg,
    }
  );

  return {
    ok: true,
    message: msg,
    state: ledgered,
  };
}

export function computeAnnualLoanPayment(
  principalIdr: number,
  annualRate: number,
  tenorYears: number
): number {
  const totalInterest = principalIdr * annualRate * tenorYears * 0.58;
  return Math.round((principalIdr + totalInterest) / Math.max(1, tenorYears));
}

export function applyForSoldierLoan(
  state: CharacterState,
  offerId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.prisonState) {
    return { state, ok: false, message: 'Pengajuan kredit ditolak selama menjalani masa hukuman.' };
  }
  const offer = LOAN_OFFERS.find((o) => o.id === offerId);
  if (!offer) return { state, ok: false, message: 'Produk pembiayaan tidak ditemukan.' };
  if (state.age < offer.minAge) {
    return { state, ok: false, message: `Usia minimal pengajuan ${offer.name} adalah ${offer.minAge} tahun.` };
  }
  const activeLoans = state.loans ?? [];
  if (activeLoans.length >= 2) {
    return { state, ok: false, message: 'Maksimal memiliki 2 fasilitas KPR/KUR/Gadai SK aktif secara bersamaan.' };
  }
  if (activeLoans.some((l) => l.type === offer.type)) {
    const label =
      offer.type === 'KPR_PRAJURIT'
        ? 'KPR'
        : offer.type === 'KUR_PRAJURIT'
        ? 'KUR'
        : 'Gadai SK';
    return {
      state,
      ok: false,
      message: `Sudah terdapat fasilitas ${label} aktif. Lunasi terlebih dahulu.`,
    };
  }
  if (offer.requireTniOrBusiness && state.track === 'SIPIL' && !state.hasS1Degree && state.assets.length === 0) {
    return {
      state,
      ok: false,
      message: 'Gadai SK memerlukan status Prajurit TNI aktif, gelar S1, atau aset jaminan.',
    };
  }
  if ((state.heat ?? 0) >= 50) {
    return {
      state,
      ok: false,
      message: 'Pengajuan kredit ditolak bank karena rekening berada dalam pengawasan Radar Intelijen (Heat >= 50%).',
    };
  }

  const annualPaymentIdr = computeAnnualLoanPayment(
    offer.amountIdr,
    offer.annualRate,
    offer.tenorYears
  );
  const newLoan: SoldierLoan = {
    id: `loan_${offer.id}_${Date.now()}_${Math.floor(rng() * 1000)}`,
    type: offer.type,
    name: offer.name,
    principalIdr: offer.amountIdr,
    remainingIdr: annualPaymentIdr * offer.tenorYears,
    annualRate: offer.annualRate,
    yearsRemaining: offer.tenorYears,
    totalYears: offer.tenorYears,
    annualPaymentIdr,
  };

  const msg = `Pencairan ${offer.name} disetujui sebesar ${formatIdrShort(offer.amountIdr)} (Cicilan ${formatIdrShort(annualPaymentIdr)}/thn · ${offer.tenorYears} thn).`;
  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      loans: [...activeLoans, newLoan],
      logs: [
        makeFinanceLog(state.age, state.birthYear + state.age, msg, `+${formatIdrShort(offer.amountIdr)}`, rng),
        ...state.logs,
      ],
    },
    {
      category: 'LOAN',
      fromAccount: offer.name,
      toAccount: 'Kas Pribadi',
      deltaCashIdr: offer.amountIdr,
      note: msg,
    }
  );

  return {
    ok: true,
    message: msg,
    state: ledgered,
  };
}

export function repayLoanExtra(
  state: CharacterState,
  loanId: string,
  amountIdr?: number,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const activeLoans = state.loans ?? [];
  const loan = activeLoans.find((l) => l.id === loanId);
  if (!loan) return { state, ok: false, message: 'Fasilitas kredit tidak ditemukan.' };
  const targetPay = amountIdr ? Math.min(loan.remainingIdr, Math.round(amountIdr)) : loan.remainingIdr;
  if (targetPay <= 0) return { state, ok: false, message: 'Nominal pelunasan tidak valid.' };
  if (state.cashIdr < targetPay) {
    return { state, ok: false, message: `Kas bersih tidak mencukupi untuk pelunasan (${formatIdrShort(targetPay)}).` };
  }

  const nextRemaining = Math.max(0, loan.remainingIdr - targetPay);
  const fullyPaid = nextRemaining === 0;
  const nextLoans = fullyPaid
    ? activeLoans.filter((l) => l.id !== loanId)
    : activeLoans.map((l) =>
        l.id === loanId
          ? {
              ...l,
              remainingIdr: nextRemaining,
              yearsRemaining: Math.max(1, Math.ceil(nextRemaining / Math.max(1, l.annualPaymentIdr))),
            }
          : l
      );

  const msg = fullyPaid
    ? `Melunasi penuh ${loan.name} sebesar ${formatIdrShort(targetPay)}.`
    : `Membayar cicilan ekstra ${loan.name} sebesar ${formatIdrShort(targetPay)} (Sisa ${formatIdrShort(nextRemaining)}).`;
  const totalScheduled = Math.max(loan.principalIdr, loan.annualPaymentIdr * Math.max(1, loan.totalYears));
  const interestRatio = Math.max(0, (totalScheduled - loan.principalIdr) / totalScheduled);
  const interestPart = Math.round(targetPay * interestRatio);

  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      loans: nextLoans,
      lifetimeInterestExpenseIdr: (state.lifetimeInterestExpenseIdr ?? 0) + interestPart,
      reputation: fullyPaid ? clamp(state.reputation + 3, 0, 100) : state.reputation,
      logs: [
        makeFinanceLog(state.age, state.birthYear + state.age, msg, fullyPaid ? 'Lunas' : undefined, rng),
        ...state.logs,
      ],
    },
    {
      category: 'LOAN',
      fromAccount: 'Kas Pribadi',
      toAccount: loan.name,
      deltaCashIdr: -targetPay,
      note: msg,
    }
  );

  return {
    ok: true,
    message: msg,
    state: ledgered,
  };
}

export function getDefaultBusinessOps(asset: AssetItem): BusinessOpsConfig {
  if (asset.businessOps) return asset.businessOps;
  const staffCount =
    asset.catalogId === 'kontraktor_pertahanan'
      ? 14
      : asset.catalogId === 'ruko_sewa'
      ? 4
      : asset.catalogId === 'kios_waralaba'
      ? 3
      : 2;
  return {
    hppPct: 50,
    staffSalaryLevel: 'STANDAR',
    staffCount,
  };
}

export interface BusinessFinancialBreakdown {
  grossRevenueIdr: number;
  hppCostIdr: number;
  payrollCostIdr: number;
  overheadCostIdr: number;
  netProfitIdr: number;
  demandMultiplier: number;
  ops: BusinessOpsConfig;
}

export function computeBusinessFinancials(
  asset: AssetItem,
  overrideOps?: BusinessOpsConfig
): BusinessFinancialBreakdown {
  const ops = overrideOps ?? getDefaultBusinessOps(asset);
  const hppPct = clamp(Math.round(ops.hppPct), 35, 75);
  const baseNet = asset.baseRevenueIdr ?? Math.max(1_200_000, asset.annualIncomeIdr * 2.1);

  // Quality/demand multiplier: lower HPP (<45%) cuts ingredient quality so demand drops slightly;
  // balanced HPP (45-58%) gives strong value; very high HPP (>65%) boosts quality slightly but eats margin.
  const hppDemand =
    hppPct < 45
      ? 0.84 + (hppPct - 35) * 0.015
      : hppPct <= 58
      ? 1.0 + (hppPct - 45) * 0.008
      : 1.1 + (hppPct - 58) * 0.004;

  const staffMultMap: Record<BusinessStaffLevel, number> = {
    HEMAT: 0.86,
    STANDAR: 1.0,
    SEJAHTERA: 1.2,
  };
  const wagePerStaffMap: Record<BusinessStaffLevel, number> = {
    HEMAT: Math.round(baseNet * 0.032),
    STANDAR: Math.round(baseNet * 0.048),
    SEJAHTERA: Math.round(baseNet * 0.072),
  };

  const demandMultiplier = Number((hppDemand * staffMultMap[ops.staffSalaryLevel]).toFixed(2));
  const grossRevenueIdr = Math.round(baseNet * demandMultiplier);
  const hppCostIdr = Math.round(grossRevenueIdr * (hppPct / 100));
  const payrollCostIdr = Math.round(wagePerStaffMap[ops.staffSalaryLevel] * ops.staffCount);
  const overheadCostIdr = Math.round(baseNet * 0.06);
  const totalCostIdr = hppCostIdr + payrollCostIdr + overheadCostIdr;
  const netProfitIdr = grossRevenueIdr - totalCostIdr;

  return {
    grossRevenueIdr,
    hppCostIdr,
    payrollCostIdr,
    overheadCostIdr,
    netProfitIdr,
    demandMultiplier,
    ops: { ...ops, hppPct },
  };
}

export function updateBusinessOperations(
  state: CharacterState,
  assetId: string,
  nextOps: Partial<BusinessOpsConfig>,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const target = state.assets.find((a) => a.id === assetId);
  if (!target || target.category !== 'usaha') {
    return { state, ok: false, message: 'Unit usaha tidak ditemukan.' };
  }
  const currentOps = getDefaultBusinessOps(target);
  const mergedOps: BusinessOpsConfig = {
    hppPct: clamp(Math.round(nextOps.hppPct ?? currentOps.hppPct), 35, 75),
    staffSalaryLevel: nextOps.staffSalaryLevel ?? currentOps.staffSalaryLevel,
    staffCount: nextOps.staffCount ?? currentOps.staffCount,
  };
  const breakdown = computeBusinessFinancials(target, mergedOps);
  const updatedAssets = state.assets.map((a) =>
    a.id === assetId
      ? {
          ...a,
          baseRevenueIdr: a.baseRevenueIdr ?? Math.max(1_200_000, a.annualIncomeIdr * 2.1),
          businessOps: mergedOps,
          annualIncomeIdr: breakdown.grossRevenueIdr,
          annualCostIdr: breakdown.hppCostIdr + breakdown.payrollCostIdr + breakdown.overheadCostIdr,
        }
      : a
  );

  const msg = `Setelan ${target.name}: HPP ${mergedOps.hppPct}% · Gaji ${mergedOps.staffSalaryLevel} · Proyeksi Laba ${formatIdrShort(breakdown.netProfitIdr)}/thn.`;
  return {
    ok: true,
    message: msg,
    state: {
      ...state,
      assets: updatedAssets,
      reputation:
        mergedOps.staffSalaryLevel === 'SEJAHTERA' && currentOps.staffSalaryLevel !== 'SEJAHTERA'
          ? clamp(state.reputation + 1, 0, 100)
          : state.reputation,
      logs: [
        makeFinanceLog(state.age, state.birthYear + state.age, msg, undefined, rng),
        ...state.logs,
      ],
    },
  };
}

export function processAnnualFinance(
  state: CharacterState,
  rng: () => number = Math.random
): {
  cashDelta: number;
  interestPaidIdr: number;
  updatedInvestmentsIdr: number;
  updatedHoldings: InvestmentHoldings;
  updatedLoans: SoldierLoan[];
  arrearsAdded: number;
  mentalBonus: number;
  logs: LogEntry[];
} {
  const age = state.age + 1;
  const year = state.birthYear + age;
  const logs: LogEntry[] = [];
  let cashDelta = 0;
  let interestPaidIdr = 0;
  let arrearsAdded = 0;
  let mentalBonus = 0;

  // 1. Investment compounding (Emas, Deposito, SBN, Saham, Kripto) driven by MacroEconomy cycle
  const macro = state.macroEconomy;
  const macroSpec = macro ? MACRO_CYCLE_SPECS[macro.phase] : MACRO_CYCLE_SPECS.EXPANSION;
  const holdings = getInvestmentHoldings(state);
  const emasYieldRate = 0.04 + (macro?.inflationPct ?? 3.5) * 0.006 + rng() * 0.06;
  const emasGain = Math.round(holdings.emasIdr * emasYieldRate);
  const depRate = macro ? Math.max(0.04, (macro.interestRatePct - 0.5) / 100) : 0.055;
  const sbnRate = macro ? Math.max(0.055, (macro.interestRatePct + 0.8) / 100) : 0.068;
  const depGain = Math.round(holdings.depositoIdr * depRate);
  const sbnGain = Math.round(holdings.sbnIdr * sbnRate);
  const reksaYield = macroSpec.stockDriftMonthly * 4.5 + (-0.015 + rng() * 0.11);
  const obligasiYield = macro?.phase === 'RECESSION' ? 0.045 + rng() * 0.03 : 0.072 + rng() * 0.016;
  const reksaGain = Math.round((holdings.reksadanaIdr ?? 0) * reksaYield);
  const obligasiGain = Math.round((holdings.obligasiIdr ?? 0) * obligasiYield);
  const sahamYield = macroSpec.stockDriftMonthly * 10 + (-0.06 + rng() * 0.16);
  const kriptoYield = macroSpec.cryptoDriftMonthly * 10 + (-0.18 + rng() * 0.42);
  const sahamGain = Math.round((holdings.sahamIdr ?? 0) * sahamYield);
  const kriptoGain = Math.round((holdings.kriptoIdr ?? 0) * kriptoYield);

  const updatedHoldings: InvestmentHoldings = {
    emasIdr: holdings.emasIdr + emasGain,
    depositoIdr: holdings.depositoIdr + depGain,
    sbnIdr: holdings.sbnIdr + sbnGain,
    reksadanaIdr: Math.max(0, (holdings.reksadanaIdr ?? 0) + reksaGain),
    obligasiIdr: Math.max(0, (holdings.obligasiIdr ?? 0) + obligasiGain),
    sahamIdr: Math.max(0, (holdings.sahamIdr ?? 0) + sahamGain),
    kriptoIdr: Math.max(0, (holdings.kriptoIdr ?? 0) + kriptoGain),
  };
  const updatedInvestmentsIdr = getTotalInvestments(updatedHoldings);
  const totalInvGain = emasGain + depGain + sbnGain + reksaGain + obligasiGain + sahamGain + kriptoGain;

  if (totalInvGain !== 0) {
    if (holdings.sbnIdr >= 10_000_000) mentalBonus += 1;
    logs.push(
      makeFinanceLog(
        age,
        year,
        totalInvGain >= 0
          ? `Imbal hasil portofolio investasi & bursa bertumbuh ${formatIdrShort(totalInvGain)}.`
          : `Koreksi pasar bursa menurunkan nilai portofolio sebesar ${formatIdrShort(Math.abs(totalInvGain))}.`,
        totalInvGain >= 0 ? `+${formatIdrShort(totalInvGain)}` : `-${formatIdrShort(Math.abs(totalInvGain))}`,
        rng
      )
    );
  }

  // 2. Annual KPR / KUR Loan Installments
  const currentLoans = state.loans ?? [];
  const updatedLoans: SoldierLoan[] = [];
  for (const loan of currentLoans) {
    const due = Math.min(loan.remainingIdr, loan.annualPaymentIdr);
    if (state.cashIdr + cashDelta >= due) {
      cashDelta -= due;
      const totalScheduled = Math.max(loan.principalIdr, loan.annualPaymentIdr * Math.max(1, loan.totalYears));
      const interestRatio = Math.max(0, (totalScheduled - loan.principalIdr) / totalScheduled);
      interestPaidIdr += Math.round(due * interestRatio);
      const rem = Math.max(0, loan.remainingIdr - due);
      const yrs = Math.max(0, loan.yearsRemaining - 1);
      if (rem > 0 && yrs > 0) {
        updatedLoans.push({ ...loan, remainingIdr: rem, yearsRemaining: yrs });
      } else {
        logs.push(
          makeFinanceLog(
            age,
            year,
            `Cicilan ${loan.name} telah lunas sepenuhnya!`,
            'Kredit Lunas',
            rng
          )
        );
      }
    } else {
      arrearsAdded += 1;
      updatedLoans.push({ ...loan, remainingIdr: loan.remainingIdr + Math.round(due * 0.05) });
      logs.push(
        makeFinanceLog(
          age,
          year,
          `Tunggakan angsuran ${loan.name} (${formatIdrShort(due)}) karena saldo kas kurang.`,
          'Tunggakan Kredit',
          rng
        )
      );
    }
  }

  return {
    cashDelta,
    interestPaidIdr,
    updatedInvestmentsIdr,
    updatedHoldings,
    updatedLoans,
    arrearsAdded,
    mentalBonus,
    logs,
  };
}

const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function compute12MonthCashflow(state: CharacterState): MonthlyCashflowPoint[] {
  const rank = getRankDef(state.rankOrder);
  const civWage = state.civilianCareer?.roleId ? state.civilianCareer.monthlySalaryIdr : 0;
  const salaryMonthly =
    state.prisonState
      ? 0
      : state.track === 'SIPIL'
      ? civWage > 0
        ? civWage
        : state.age >= 19
        ? 3_200_000
        : 0
      : state.track === 'PENSIUN'
      ? Math.round((rank.monthlySalaryIdr + rank.benefit.positionAllowanceIdr) * 0.65) + civWage
      : rank.monthlySalaryIdr + rank.benefit.positionAllowanceIdr;

  const deploymentMonthly = state.activeDeployment
    ? Math.round(state.activeDeployment.annualBonusIdr / 12)
    : 0;

  const assetIncomeMonthly = Math.round(
    state.assets.reduce((acc, a) => acc + a.annualIncomeIdr, 0) / 12
  );
  const assetCostMonthly = Math.round(
    state.assets.reduce((acc, a) => acc + a.annualCostIdr, 0) / 12
  );

  const holdings = getInvestmentHoldings(state);
  const invMonthly = Math.round(
    (holdings.emasIdr * 0.08 +
      holdings.depositoIdr * 0.055 +
      holdings.sbnIdr * 0.068 +
      (holdings.reksadanaIdr ?? 0) * 0.075 +
      (holdings.obligasiIdr ?? 0) * 0.08 +
      (holdings.sahamIdr ?? 0) * 0.09 +
      (holdings.kriptoIdr ?? 0) * 0.1) /
      12
  );

  const loanMonthly = Math.round(
    (state.loans ?? []).reduce((acc, l) => acc + l.annualPaymentIdr, 0) / 12
  );

  const baseLivingCost =
    state.age < 18
      ? 150_000
      : state.track === 'SIPIL'
      ? 1_450_000
      : Math.round(900_000 + Math.max(0, state.rankOrder) * 165_000);

  const familyCount = state.family.filter(
    (f) => f.alive && (f.relation === 'Pasangan' || f.relation === 'Anak')
  ).length;
  const familyMonthlyCost = familyCount * 650_000;

  return MONTHS_ID.map((month, idx) => {
    // Realistic Indonesian seasonal spikes: Jun (Gaji 13) & Des (tunjangan akhir tahun / libur),
    // plus subtle operational variance across business quarters.
    const isGaji13Month = idx === 5 && salaryMonthly > 0;
    const isHolidayExpense = idx === 3 || idx === 11;
    const bizSeasonalFactor = 1 + Math.sin((idx / 11) * Math.PI * 2) * 0.08;

    const incomeIdr = Math.round(
      salaryMonthly * (isGaji13Month ? 1.55 : 1) +
        deploymentMonthly +
        assetIncomeMonthly * bizSeasonalFactor +
        invMonthly
    );
    const expenseIdr = Math.round(
      baseLivingCost * (isHolidayExpense ? 1.18 : 1) +
        familyMonthlyCost +
        assetCostMonthly +
        loanMonthly
    );

    return { month, incomeIdr, expenseIdr };
  });
}

export function computeMonthlyBillAmount(state: CharacterState): number {
  if (state.age < 18 || state.prisonState) return 0;
  const rankFee =
    state.track === 'SIPIL'
      ? 450_000
      : 350_000 + Math.max(0, state.rankOrder) * 60_000;
  const familyDependents = state.family.filter(
    (f) => f.alive && (f.relation === 'Pasangan' || f.relation === 'Anak')
  ).length;
  const propertyMaint = state.assets
    .filter((a) => a.category === 'properti')
    .reduce((acc, a) => acc + Math.round(a.annualCostIdr / 12), 0);
  const loanMonthly = Math.round(
    (state.loans ?? []).reduce((acc, l) => acc + l.annualPaymentIdr, 0) / 12
  );
  return Math.max(250_000, rankFee + familyDependents * 280_000 + propertyMaint + loanMonthly);
}

export function payMonthlyBankBill(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string; paidAmountIdr: number } {
  const bill = Math.max(0, Math.round(state.pendingBillIdr ?? 0));
  if (bill <= 0) {
    return {
      state,
      ok: false,
      message: 'Tidak ada tagihan jatuh tempo tanggal 15 yang tertunggak.',
      paidAmountIdr: 0,
    };
  }
  if (state.cashIdr < bill) {
    return {
      state,
      ok: false,
      message: `Kas bersih kurang untuk membayar tagihan (${formatIdrShort(bill)}). Gunakan Gadai SK atau cairkan investasi.`,
      paidAmountIdr: 0,
    };
  }

  const year = state.simClock?.year ?? state.birthYear + state.age;
  const msg = `Melunasi tagihan bulanan tanggal 15 (Listrik, Asrama, KPR/Keluarga) sebesar ${formatIdrShort(bill)} di Bank Nusantara.`;
  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      pendingBillIdr: 0,
      reputation: clamp(state.reputation + 1, 0, 100),
      logs: [makeFinanceLog(state.age, year, msg, `-${formatIdrShort(bill)}`, rng), ...state.logs],
    },
    {
      category: 'LIVING',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Bank Nusantara / Tagihan',
      deltaCashIdr: -bill,
      note: msg,
    }
  );

  return {
    ok: true,
    paidAmountIdr: bill,
    message: msg,
    state: ledgered,
  };
}

