import {
  BarChart3,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  Coins,
  Home,
  Landmark,
  Package,
  RefreshCw,
  ShieldAlert,
  Sliders,
  TrendingUp,
  Truck,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import {
  MACRO_CYCLE_SPECS,
  STANDARD_OF_LIVING_SPECS,
} from '../game/balancing';
import {
  computeDebtServiceRatio,
  computeHouseholdExpenseDetails,
  computeMonthlyHouseholdBreakdown,
  computeNetWorth,
} from '../game/economy';
import { formatIdr } from '../game/engine';
import {
  compute12MonthCashflow,
  computeBusinessFinancials,
  getDefaultBusinessOps,
  getInvestmentHoldings,
  INVESTMENT_CATALOG,
  LOAN_OFFERS,
} from '../game/finance';
import { ensureVehicles, PROPERTY_CATALOG } from '../game/lifeExpansion';
import {
  ensureAICompanies,
  ensureProductCatalog,
  generateRegionalTenders,
  INDUSTRY_SPECS,
  SUPPLIER_CATALOG,
} from '../game/market';
import { ASSET_CATALOG } from '../game/selection';
import { getHeatStatusInfo, isLaunderingEligibleAsset } from '../game/shadow';
import type {
  BusinessOpsConfig,
  BusinessStaffLevel,
  CharacterState,
  InvestmentInstrumentId,
  PropertyKindId,
  StandardOfLivingId,
} from '../game/types';

interface AssetsPanelProps {
  character: CharacterState;
  initialFilter?: AssetCategoryFilter;
  onBuyAsset: (catalogId: string) => void;
  onSellAsset: (assetId: string) => void;
  onLaunderMoney?: (assetId: string, amountIdr: number) => void;
  onInvestInstrument?: (instrument: InvestmentInstrumentId, amountIdr: number) => void;
  onWithdrawInvestment?: (instrument: InvestmentInstrumentId, amountIdr: number) => void;
  onApplyLoan?: (offerId: string) => void;
  onRepayLoan?: (loanId: string, amountIdr?: number) => void;
  onUpdateBusinessOps?: (assetId: string, ops: Partial<BusinessOpsConfig>) => void;
  onChangeStandardOfLiving?: (sol: StandardOfLivingId) => void;
  onTransferReserve?: (
    target: 'savings' | 'emergency',
    amountIdr: number,
    direction: 'deposit' | 'withdraw'
  ) => void;
  onWithdrawDividend?: (assetId: string, amountIdr: number) => void;
  onInjectCapital?: (assetId: string, amountIdr: number) => void;
  onToggleBusinessManager?: (assetId: string) => void;
  onResolveBusinessCrisis?: (assetId: string, success: boolean, bonusCashIdr: number) => void;
  onOrderSupplier?: (productId: string, units: number, supplierId: string) => void;
  onUpdateProductStrategy?: (productId: string, unitPriceIdr: number, capacity: number) => void;
  onAcquireAICompany?: (aiCompanyId: string) => void;
  onSubmitTenderBid?: (tenderId: string, bidPriceIdr: number) => void;
  onBuyProperty?: (kind: PropertyKindId) => void;
  onSellProperty?: (propertyId: string) => void;
  onRenovateProperty?: (propertyId: string) => void;
  onTogglePropertyRental?: (propertyId: string) => void;
  onServiceVehicle?: (vehicleId: string) => void;
  onSellVehicle?: (vehicleId: string) => void;
}

type AssetCategoryFilter = 'semua' | 'kendaraan' | 'properti' | 'usaha';

const STAFF_LEVELS: { id: BusinessStaffLevel; label: string; desc: string }[] = [
  { id: 'HEMAT', label: 'Hemat', desc: 'Biaya rendah, minat -14%' },
  { id: 'STANDAR', label: 'Standar', desc: 'Operasional seimbang' },
  { id: 'SEJAHTERA', label: 'Sejahtera', desc: 'Omzet +20%, +Rep' },
];

export function AssetsPanel({
  character,
  initialFilter = 'semua',
  onBuyAsset,
  onSellAsset,
  onLaunderMoney,
  onInvestInstrument,
  onWithdrawInvestment,
  onApplyLoan,
  onRepayLoan,
  onUpdateBusinessOps,
  onChangeStandardOfLiving,
  onTransferReserve,
  onWithdrawDividend,
  onInjectCapital,
  onToggleBusinessManager,
  onResolveBusinessCrisis,
  onOrderSupplier,
  onUpdateProductStrategy,
  onAcquireAICompany,
  onSubmitTenderBid,
  onBuyProperty,
  onSellProperty,
  onRenovateProperty,
  onTogglePropertyRental,
  onServiceVehicle,
  onSellVehicle,
}: AssetsPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<AssetCategoryFilter>(initialFilter);
  const eligibleLaunderAssets = character.assets.filter(isLaunderingEligibleAsset);
  const [selectedLaunderAssetId, setSelectedLaunderAssetId] = useState<string>('');
  const [launderAmountIdr, setLaunderAmountIdr] = useState<number>(60_000_000);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(5); // Default Jun (Gaji 13 highlight)
  const [crisisAssetId, setCrisisAssetId] = useState<string | null>(null);
  const [crisisRound, setCrisisRound] = useState<1 | 2 | 3>(1);
  const [crisisScore, setCrisisScore] = useState<number>(0);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(SUPPLIER_CATALOG[1]?.id ?? 'sup_nusantara');

  const heatInfo = getHeatStatusInfo(character);
  const activeLaunderAsset =
    eligibleLaunderAssets.find((a) => a.id === selectedLaunderAssetId) ??
    eligibleLaunderAssets[0] ??
    null;

  const nwSummary = computeNetWorth(character);
  const assetsValue = nwSummary.assetsValueIdr;
  const totalLoansDebt = nwSummary.debtIdr;
  const netWorth = nwSummary.netWorthIdr;
  const annualNetPassive = character.assets.reduce(
    (acc, a) => acc + (a.annualIncomeIdr - a.annualCostIdr),
    0
  );

  const macro = character.macroEconomy;
  const macroSpec = MACRO_CYCLE_SPECS[macro?.phase ?? 'EXPANSION'];
  const hhFinance = character.householdFinance;
  const hhBreakdown = computeMonthlyHouseholdBreakdown(character);
  const hhExpenseDetails = computeHouseholdExpenseDetails(character);
  const products = ensureProductCatalog(character);
  const aiCompetitors = ensureAICompanies(character);
  const tenders = character.tenders?.length ? character.tenders : generateRegionalTenders(character);
  const contracts = character.contracts ?? [];
  const regionalProps = character.properties ?? [];
  const vehicles = ensureVehicles(character);
  const activeRegion = character.locationProfile?.currentLocation ?? character.domicile ?? 'Magelang';
  const holdings = character.investmentHoldings ?? {
    emasIdr: 0,
    depositoIdr: character.investmentsIdr,
    sbnIdr: 0,
    sahamIdr: 0,
    kriptoIdr: 0,
  };
  const cashflow12m = compute12MonthCashflow(character);
  const maxBarValue = Math.max(
    1_000_000,
    ...cashflow12m.map((p) => Math.max(p.incomeIdr, p.expenseIdr))
  );
  const totalAnnualIncome = cashflow12m.reduce((acc, p) => acc + p.incomeIdr, 0);
  const totalAnnualExpense = cashflow12m.reduce((acc, p) => acc + p.expenseIdr, 0);
  const totalAnnualSurplus = totalAnnualIncome - totalAnnualExpense;
  const dsrPct = Math.round(
    computeDebtServiceRatio(character, Math.max(1, Math.round(totalAnnualIncome / 12))) * 100
  );
  const inspectedPoint = cashflow12m[selectedMonthIdx] ?? cashflow12m[0];

  const filteredCatalog =
    categoryFilter === 'semua'
      ? ASSET_CATALOG
      : ASSET_CATALOG.filter((item) => item.category === categoryFilter);

  const getIcon = (category: 'kendaraan' | 'properti' | 'usaha') => {
    if (category === 'kendaraan') return <Car className="h-4 w-4 text-[#C99A2E]" />;
    if (category === 'properti') return <Home className="h-4 w-4 text-[#C99A2E]" />;
    return <Briefcase className="h-4 w-4 text-[#C99A2E]" />;
  };

  return (
    <div className="space-y-5">
      {/* Net Worth Summary */}
      <div className="rounded-lg border border-[#343E35] bg-[#161B17] p-4">
        <h2 className="font-display text-xl font-bold tracking-wide text-[#F3F1EB]">
          MANAJEMEN ASET &amp; KEUANGAN KELUARGA
        </h2>
        <p className="mt-1 text-xs text-[#B2BBB0]">
          Kelola portofolio properti, investasi (Emas, Deposito, SBN), fasilitas KPR/KUR prajurit, serta kendali HPP &amp; gaji usaha produktif.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded border border-[#283129] bg-[#111512] p-3">
            <div className="text-[11px] text-[#9CA69B]">Total Kekayaan Bersih</div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#EAB308]">
              {formatIdr(netWorth)}
            </div>
            {totalLoansDebt > 0 && (
              <div className="mt-0.5 font-mono text-[10px] text-[#F87171]">
                Kewajiban Utang: -{formatIdr(totalLoansDebt)}
              </div>
            )}
          </div>
          <div className="rounded border border-[#283129] bg-[#111512] p-3">
            <div className="text-[11px] text-[#9CA69B]">
              Aset ({character.assets.length}) &amp; Investasi
            </div>
            <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#F3F1EB]">
              {formatIdr(assetsValue + character.investmentsIdr)}
            </div>
          </div>
          <div className="rounded border border-[#283129] bg-[#111512] p-3">
            <div className="text-[11px] text-[#9CA69B]">Arus Kas Aset / Thn</div>
            <div
              className={`mt-0.5 font-mono text-base font-bold tabular-nums ${
                annualNetPassive >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'
              }`}
            >
              {annualNetPassive >= 0 ? `+${formatIdr(annualNetPassive)}` : formatIdr(annualNetPassive)}
            </div>
          </div>
        </div>
      </div>

      {/* Macro Economy & Household Standard of Living / Reserves (v34) */}
      <div
        data-testid="macro-household-panel"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>Ekonomi Makro &amp; Keuangan Rumah Tangga</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
            <span className="rounded border border-[#364137] bg-[#111512] px-2 py-0.5 font-bold text-[#EAE5D9]">
              Siklus: {macroSpec.label}
            </span>
            <span className="text-[#9CA69B]">
              Inflasi {(macro?.inflationPct ?? 3.4).toFixed(1)}%/thn · DSR {dsrPct}%
            </span>
          </div>
        </div>

        {/* Standard of Living selector */}
        {onChangeStandardOfLiving && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#9CA69B]">Standar Gaya Hidup Keluarga:</span>
              <span className="font-mono font-bold text-[#F87171]">
                Est. Beban: {formatIdr(hhBreakdown.totalMonthlyExpenseIdr)}/bln
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
              {(['SUBSISTENCE', 'FRUGAL', 'MODEST', 'COMFORTABLE', 'UPPER', 'LUXURY'] as StandardOfLivingId[]).map((solId) => {
                const spec = STANDARD_OF_LIVING_SPECS[solId];
                const active = (hhFinance?.standardOfLiving ?? 'MODEST') === solId;
                return (
                  <button
                    key={solId}
                    type="button"
                    data-sol-option={solId}
                    onClick={() => onChangeStandardOfLiving(solId)}
                    className={`rounded border px-2 py-1.5 text-left text-[10px] cursor-pointer ${
                      active
                        ? 'border-[#C99A2E] bg-[#C99A2E]/15 text-[#F3F1EB]'
                        : 'border-[#283129] bg-[#111512] text-[#9CA69B] hover:border-[#C99A2E]/60'
                    }`}
                  >
                    <div className="font-bold text-[#EAE5D9]">{spec.label}</div>
                    <div className="font-mono text-[9px] text-[#C99A2E]">
                      Mental {spec.mentalBonusMonthly >= 0 ? `+${spec.mentalBonusMonthly}` : spec.mentalBonusMonthly}/bln
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Reconciled Household Expense Breakdown (v35) */}
        <div
          data-testid="household-expense-reconciliation"
          className="rounded border border-[#283129] bg-[#111512] p-2.5 text-[11px] space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="font-bold text-[#EAE5D9]">Rekonsiliasi Beban Rumah Tangga ({activeRegion})</span>
            <span className="text-[#4ADE80]">{hhExpenseDetails.subsidyNote}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4">
            <div>
              <span className="text-[#9CA69B]">Dasar Dewasa</span>
              <div className="font-bold text-[#EAE5D9]">{formatIdr(hhExpenseDetails.adultBaselineMonthlyIdr)}</div>
            </div>
            <div>
              <span className="text-[#9CA69B]">Est. Bulan Ini</span>
              <div className="font-bold text-[#FBBF24]">{formatIdr(hhExpenseDetails.estimatedMonthlyExpenseIdr)}</div>
            </div>
            <div>
              <span className="text-[#9CA69B]">Dibayar MTD</span>
              <div className="font-bold text-[#4ADE80]">{formatIdr(hhExpenseDetails.actualMonthToDateExpenseIdr)}</div>
            </div>
            <div>
              <span className="text-[#9CA69B]">Sisa Kewajiban</span>
              <div className="font-bold text-[#F87171]">{formatIdr(hhExpenseDetails.remainingMonthlyObligationIdr)}</div>
            </div>
          </div>
        </div>

        {/* Savings & Emergency Reserve Transfer Controls */}
        {onTransferReserve && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                { key: 'savings', label: 'Tabungan Keluarga', bal: hhFinance?.savingsIdr ?? 0 },
                { key: 'emergency', label: 'Dana Darurat', bal: hhFinance?.emergencyFundIdr ?? 0 },
              ] as const
            ).map((acc) => (
              <div
                key={acc.key}
                className="rounded border border-[#283129] bg-[#111512] p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9CA69B]">{acc.label}</span>
                  <span className="font-mono font-bold text-[#4ADE80]">{formatIdr(acc.bal)}</span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    disabled={character.cashIdr < 500_000}
                    onClick={() => onTransferReserve(acc.key, 500_000, 'deposit')}
                    className="rounded border border-[#364137] bg-[#19201A] py-1 font-mono text-[10px] font-bold text-[#C99A2E] disabled:opacity-40 cursor-pointer"
                  >
                    +500 Rb
                  </button>
                  <button
                    type="button"
                    disabled={character.cashIdr < 2_000_000}
                    onClick={() => onTransferReserve(acc.key, 2_000_000, 'deposit')}
                    className="rounded border border-[#364137] bg-[#19201A] py-1 font-mono text-[10px] font-bold text-[#C99A2E] disabled:opacity-40 cursor-pointer"
                  >
                    +2 Jt
                  </button>
                  <button
                    type="button"
                    disabled={acc.bal < 100_000}
                    onClick={() => onTransferReserve(acc.key, Math.min(acc.bal, 2_000_000), 'withdraw')}
                    className="rounded border border-[#443535] bg-[#1E1616] py-1 font-mono text-[10px] font-bold text-[#FCA5A5] disabled:opacity-40 cursor-pointer"
                  >
                    Tarik 2 Jt
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 12-Month Minimalist Gold-Red Cashflow Bar Chart */}
      <div
        data-testid="cashflow-12m-chart"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Grafik Arus Kas 12 Bulan (Pemasukan vs Pengeluaran)</span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#9CA69B]">
              Klik batang bulan untuk memeriksa rincian gaji, bisnis, investasi, biaya hidup, dan cicilan kredit.
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#EAB308]">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#C99A2E]" />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#FCA5A5]">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#EF4444]" />
              Pengeluaran
            </span>
          </div>
        </div>

        {/* Bars */}
        <div className="mt-4 grid grid-cols-12 items-end gap-1.5 rounded-md border border-[#262E27] bg-[#111512] px-2.5 pt-4 pb-2.5">
          {cashflow12m.map((point, idx) => {
            const incPct = Math.max(4, Math.round((point.incomeIdr / maxBarValue) * 100));
            const expPct = Math.max(4, Math.round((point.expenseIdr / maxBarValue) * 100));
            const active = selectedMonthIdx === idx;
            return (
              <button
                key={point.month}
                type="button"
                onClick={() => setSelectedMonthIdx(idx)}
                className={`group flex flex-col items-center rounded px-0.5 py-1 transition-colors cursor-pointer ${
                  active ? 'bg-[#1D241E] ring-1 ring-[#C99A2E]/60' : 'hover:bg-[#181E19]'
                }`}
                title={`${point.month}: Masuk ${formatIdr(point.incomeIdr)} · Keluar ${formatIdr(point.expenseIdr)}`}
              >
                <div className="flex h-24 w-full items-end justify-center gap-0.5">
                  <div
                    className="w-2 rounded-t-[2px] bg-[#C99A2E] transition-all group-hover:bg-[#E5B84B]"
                    style={{ height: `${incPct}%` }}
                  />
                  <div
                    className="w-2 rounded-t-[2px] bg-[#EF4444]/85 transition-all group-hover:bg-[#F87171]"
                    style={{ height: `${expPct}%` }}
                  />
                </div>
                <span
                  className={`mt-1.5 font-mono text-[10px] ${
                    active ? 'font-bold text-[#C99A2E]' : 'text-[#8C968B]'
                  }`}
                >
                  {point.month}
                </span>
              </button>
            );
          })}
        </div>

        {/* Inspected Month & Annual Surplus Strip */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded border border-[#262E27] bg-[#111512] px-3 py-2 font-mono text-[11px] tabular-nums">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-[#F3F1EB]">Bulan {inspectedPoint.month}:</span>
            <span className="text-[#EAB308]">+{formatIdr(inspectedPoint.incomeIdr)}</span>
            <span className="text-[#F87171]">-{formatIdr(inspectedPoint.expenseIdr)}</span>
          </div>
          <div
            className={`font-bold ${
              totalAnnualSurplus >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'
            }`}
          >
            Proyeksi Netto Setahun: {totalAnnualSurplus >= 0 ? `+${formatIdr(totalAnnualSurplus)}` : formatIdr(totalAnnualSurplus)}
          </div>
        </div>
      </div>

      {/* Investment Instruments: Emas, Deposito, SBN, Saham IDX & Kripto */}
      {onInvestInstrument && onWithdrawInvestment && (
        <div
          data-testid="investment-portfolio"
          className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
                <Coins className="h-3.5 w-3.5" />
                <span>Portofolio Investasi &amp; Bursa Efek (Emas, SBN, Saham &amp; Kripto)</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#9CA69B]">
                Indeks IDX ({((character.stockMarketIndex ?? 1) * 100).toFixed(0)} pt) · Kripto ({((character.cryptoMarketIndex ?? 1) * 100).toFixed(0)} pt). Cairkan kapan saja ke Kas Bersih.
              </p>
            </div>
            <div className="font-mono text-xs font-bold tabular-nums text-[#EAB308]">
              Total Portofolio: {formatIdr(character.investmentsIdr)}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {INVESTMENT_CATALOG.map((spec) => {
              const balance =
                spec.id === 'emas'
                  ? holdings.emasIdr
                  : spec.id === 'deposito'
                  ? holdings.depositoIdr
                  : spec.id === 'sbn'
                  ? holdings.sbnIdr
                  : spec.id === 'reksadana'
                  ? holdings.reksadanaIdr ?? 0
                  : spec.id === 'obligasi'
                  ? holdings.obligasiIdr ?? 0
                  : spec.id === 'saham'
                  ? holdings.sahamIdr ?? 0
                  : holdings.kriptoIdr ?? 0;
              const disabledReason = Boolean(character.prisonState) || character.age < 18;
              return (
                <div
                  key={spec.id}
                  data-investment-id={spec.id}
                  className="flex flex-col justify-between rounded border border-[#283129] bg-[#111512] p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                      <span className="font-bold text-[#C99A2E] uppercase">{spec.riskLabel}</span>
                      <span className={spec.minYield < 0 ? 'text-[#FBBF24]' : 'text-[#4ADE80]'}>
                        {spec.minYield === spec.maxYield
                          ? `${(spec.minYield * 100).toFixed(1)}%/thn`
                          : `${(spec.minYield * 100).toFixed(0)}–${(spec.maxYield * 100).toFixed(0)}%/thn`}
                      </span>
                    </div>
                    <h4 className="mt-1 text-xs font-bold text-[#F3F1EB]">{spec.name}</h4>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#9CA69B]">{spec.subtitle}</p>
                    <div className="mt-2 font-mono text-sm font-bold tabular-nums text-[#F3F1EB]">
                      Saldo: {formatIdr(balance)}
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5">
                    <div className="grid grid-cols-3 gap-1">
                      {[1_000_000, 5_000_000, 25_000_000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          disabled={disabledReason || character.cashIdr < amt}
                          onClick={() => onInvestInstrument(spec.id, amt)}
                          className="rounded border border-[#364137] bg-[#19201A] px-1.5 py-1.5 font-mono text-[10px] font-bold text-[#C99A2E] hover:border-[#C99A2E] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          +{amt / 1_000_000} Jt
                        </button>
                      ))}
                    </div>
                    {balance > 0 && (
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          disabled={Boolean(character.prisonState)}
                          onClick={() => onWithdrawInvestment(spec.id, Math.min(balance, 5_000_000))}
                          className="rounded border border-[#443535] bg-[#1E1616] py-1 font-mono text-[10px] font-semibold text-[#FCA5A5] hover:bg-[#2B1D1D] disabled:opacity-40 cursor-pointer"
                        >
                          Cairkan 5 Jt
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(character.prisonState)}
                          onClick={() => onWithdrawInvestment(spec.id, balance)}
                          className="rounded border border-[#443535] bg-[#1E1616] py-1 font-mono text-[10px] font-semibold text-[#FCA5A5] hover:bg-[#2B1D1D] disabled:opacity-40 cursor-pointer"
                        >
                          Cairkan Semua
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Soldier Loans: KPR & KUR */}
      {onApplyLoan && onRepayLoan && (
        <div
          data-testid="soldier-loans-section"
          className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
                <Landmark className="h-3.5 w-3.5" />
                <span>Fasilitas Kredit KPR &amp; KUR Prajurit</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#9CA69B]">
                Pembiayaan rumah &amp; modal usaha berbunga ringan. Cicilan tahunan terpotong otomatis saat pergantian tahun.
              </p>
            </div>
            <div className="font-mono text-xs tabular-nums text-[#E5E3DC]">
              Pinjaman Aktif: {(character.loans ?? []).length}/2
            </div>
          </div>

          {(character.loans ?? []).length > 0 && (
            <div className="mt-3 space-y-2">
              {(character.loans ?? []).map((loan) => (
                <div
                  key={loan.id}
                  data-active-loan={loan.type}
                  className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#5B491D] bg-[#1B1912] p-3"
                >
                  <div>
                    <div className="text-xs font-bold text-[#F3F1EB]">{loan.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#D6D3CB]">
                      Sisa Kewajiban:{' '}
                      <span className="font-bold text-[#F87171]">{formatIdr(loan.remainingIdr)}</span>{' '}
                      · Cicilan: {formatIdr(loan.annualPaymentIdr)}/thn · Tenor Sisa {loan.yearsRemaining} Thn
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={character.cashIdr < Math.min(loan.remainingIdr, 5_000_000)}
                      onClick={() => onRepayLoan(loan.id, 5_000_000)}
                      className="rounded border border-[#49574A] bg-[#1D241E] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#F3F1EB] hover:bg-[#2A342B] disabled:opacity-40 cursor-pointer"
                    >
                      Cicil +5 Jt
                    </button>
                    <button
                      type="button"
                      disabled={character.cashIdr < loan.remainingIdr}
                      onClick={() => onRepayLoan(loan.id)}
                      className="rounded bg-[#C99A2E] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#111512] hover:bg-[#DFB244] disabled:opacity-40 cursor-pointer"
                    >
                      Lunasi
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {LOAN_OFFERS.map((offer) => {
              const hasSameType = (character.loans ?? []).some((l) => l.type === offer.type);
              const maxLoansReached = (character.loans ?? []).length >= 2;
              const ageBlocked = character.age < offer.minAge;
              const disabled =
                hasSameType ||
                maxLoansReached ||
                ageBlocked ||
                Boolean(character.prisonState) ||
                heatInfo.heat >= 50;

              return (
                <div
                  key={offer.id}
                  data-loan-offer={offer.id}
                  className="flex flex-col justify-between rounded border border-[#283129] bg-[#111512] p-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="font-bold text-[#C99A2E]">
                        {offer.type === 'KPR_PRAJURIT'
                          ? 'KPR PRAJURIT'
                          : offer.type === 'KUR_PRAJURIT'
                          ? 'KUR PRAJURIT'
                          : 'GADAI SK / KILAT'}
                      </span>
                      <span className="text-[#9CA69B]">
                        Bunga {(offer.annualRate * 100).toFixed(1)}% · {offer.tenorYears} Thn
                      </span>
                    </div>
                    <h4 className="mt-1 text-xs font-bold text-[#F3F1EB]">{offer.name}</h4>
                    <p className="mt-0.5 text-[11px] text-[#B2BBB0]">{offer.desc}</p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#222A23] pt-2">
                    <span className="font-mono text-xs font-bold tabular-nums text-[#4ADE80]">
                      Plafon {formatIdr(offer.amountIdr)}
                    </span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onApplyLoan(offer.id)}
                      className="rounded bg-[#273629] px-3 py-1.5 text-[11px] font-bold text-[#F3F1EB] hover:bg-[#354B38] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                    >
                      {hasSameType
                        ? 'Aktif'
                        : ageBlocked
                        ? `Min. Usia ${offer.minAge}`
                        : 'Ajukan Kredit'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Pencucian Uang (Money Laundering) */}
      {(heatInfo.heat > 0 || (character.dirtyCashIdr ?? 0) > 0 || eligibleLaunderAssets.length > 0) && onLaunderMoney && (
        <div
          data-testid="money-laundering-section"
          className={`rounded-lg border p-4 ${
            heatInfo.bankMonitored
              ? 'border-[#B45309] bg-[#1F1912]'
              : 'border-[#2C352D] bg-[#161B17]'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Pencucian Uang (Bisnis Legal)</span>
              </div>
              <p className="mt-1 text-xs text-[#B2BBB0]">
                Ubah Dana Gelap menjadi Kas Bersih melalui pembukuan bisnis &amp; properti produktif untuk menurunkan Radar Intelijen (maks. 3x/tahun).
              </p>
            </div>
            <div className="text-right font-mono text-xs tabular-nums">
              <div className="text-[#9CA69B]">
                Dana Gelap: <span className="font-bold text-[#F59E0B]">{formatIdr(character.dirtyCashIdr ?? 0)}</span>
              </div>
              <div className={heatInfo.bankMonitored ? 'font-bold text-[#F59E0B]' : 'font-bold text-[#C99A2E]'}>
                Radar {heatInfo.heat}% {heatInfo.bankMonitored ? '(Rekening Diawasi!)' : ''}
              </div>
            </div>
          </div>

          {heatInfo.bankMonitored && (
            <div className="mt-2.5 flex items-center gap-2 rounded border border-[#92400E] bg-[#281E10] p-2.5 text-xs text-[#FCD34D]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                Heat &gt;= 50%: Rekening bank diawasi ketat &amp; promosi TNI dibekukan hingga Heat turun di bawah 50%.
              </span>
            </div>
          )}

          {eligibleLaunderAssets.length === 0 ? (
            <p className="mt-3 text-xs text-[#FCA5A5]">
              Kamu belum memiliki aset Usaha atau Kebun Produktif. Beli <strong>Usaha Kuliner &amp; Waralaba Mikro (Rp 45 Jt)</strong> atau <strong>Lahan Kebun Produktif</strong> di pasar bawah ini untuk mencuci uang.
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <label className="flex-1 text-[11px] text-[#9CA69B]">
                Bisnis / Properti Penyamaran:
                <select
                  value={activeLaunderAsset?.id ?? ''}
                  onChange={(e) => setSelectedLaunderAssetId(e.target.value)}
                  className="mt-1 w-full rounded border border-[#364137] bg-[#111512] px-2.5 py-2 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  {eligibleLaunderAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.category === 'usaha' ? 'Potongan 15%' : 'Potongan 22%'})
                    </option>
                  ))}
                </select>
              </label>

              <label className="w-full text-[11px] text-[#9CA69B] sm:w-44">
                Nominal Pencucian:
                <select
                  value={launderAmountIdr}
                  onChange={(e) => setLaunderAmountIdr(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-[#364137] bg-[#111512] px-2.5 py-2 font-mono text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  <option value={25_000_000}>Rp 25.000.000</option>
                  <option value={60_000_000}>Rp 60.000.000</option>
                  <option value={150_000_000}>Rp 150.000.000</option>
                </select>
              </label>

              <button
                type="button"
                data-action="launder-money"
                disabled={
                  !activeLaunderAsset ||
                  (heatInfo.heat <= 0 && (character.dirtyCashIdr ?? 0) <= 0) ||
                  Boolean(character.prisonState) ||
                  ((character.dirtyCashIdr ?? 0) <= 0 && character.cashIdr < launderAmountIdr) ||
                  (character.launderCountThisYear ?? 0) >= 3
                }
                onClick={() => activeLaunderAsset && onLaunderMoney(activeLaunderAsset.id, launderAmountIdr)}
                className="rounded-md bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                Cuci Uang ({character.launderCountThisYear ?? 0}/3)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Owned Assets + Business HPP & Staff Controls */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
        <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
          ASET YANG DIMILIKI ({character.assets.length})
        </h3>
        {character.assets.length === 0 ? (
          <p className="mt-2 text-xs text-[#9CA69B]">
            Belum ada aset pribadi terdaftar. Mulai beli kendaraan, usaha warung kopi, atau lahan produktif di bawah mulai usia 18 tahun.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {character.assets.map((asset) => {
              const net = asset.annualIncomeIdr - asset.annualCostIdr;
              const isBusiness = asset.category === 'usaha';
              const ops = isBusiness ? getDefaultBusinessOps(asset) : null;
              const bizBreakdown = isBusiness && ops ? computeBusinessFinancials(asset, ops) : null;
              const ent = isBusiness ? character.businessEntities?.[asset.id] : undefined;

              return (
                <div
                  key={asset.id}
                  data-owned-asset={asset.catalogId}
                  className="space-y-2.5 rounded border border-[#2C352D] bg-[#111512] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5">{getIcon(asset.category)}</div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#F3F1EB]">
                          <span>{asset.name}</span>
                          {ent?.bankrupt && (
                            <span className="rounded bg-[#7F1D1D] px-1.5 py-0.5 font-mono text-[9px] text-[#FCA5A5]">
                              PAILIT
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#9CA69B]">
                          Nilai Pasar: {formatIdr(asset.valueIdr)} · Arus Kas:{' '}
                          <span className={net >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'}>
                            {net >= 0 ? `+${formatIdr(net)}/thn` : `${formatIdr(net)}/thn`}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSellAsset(asset.id)}
                      className="rounded border border-[#49574A] bg-[#1D241E] px-3 py-1.5 text-xs font-semibold text-[#F3F1EB] hover:bg-[#29332A] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Jual ({formatIdr(asset.valueIdr)})
                    </button>
                  </div>

                  {/* Business Entity 2.0 Cash, Dividend, Capital & Manager Controls (v34) */}
                  {isBusiness && ent && (
                    <div
                      data-testid={`biz-entity-${asset.catalogId}`}
                      className="space-y-2 rounded border border-[#242C25] bg-[#161B17] p-2.5 text-[11px]"
                    >
                      <div className="grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4">
                        <div>
                          <span className="text-[#9CA69B]">Kas Perusahaan</span>
                          <div className={ent.companyCashIdr >= 0 ? 'font-bold text-[#4ADE80]' : 'font-bold text-[#F87171]'}>
                            {formatIdr(ent.companyCashIdr)}
                          </div>
                        </div>
                        <div>
                          <span className="text-[#9CA69B]">Omzet Bln Lalu</span>
                          <div className="font-bold text-[#EAE5D9]">{formatIdr(ent.revenueLastMonthIdr)}</div>
                        </div>
                        <div>
                          <span className="text-[#9CA69B]">Laba Bln Lalu</span>
                          <div className={ent.profitLastMonthIdr >= 0 ? 'font-bold text-[#4ADE80]' : 'font-bold text-[#F87171]'}>
                            {formatIdr(ent.profitLastMonthIdr)}
                          </div>
                        </div>
                        <div>
                          <span className="text-[#9CA69B]">Daya Serap Pasar</span>
                          <div className="font-bold text-[#C99A2E]">{Math.round(ent.demandScore * 100)}%</div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {onWithdrawDividend && (
                          <button
                            type="button"
                            disabled={ent.bankrupt || ent.companyCashIdr < 500_000}
                            onClick={() =>
                              onWithdrawDividend(asset.id, Math.min(ent.companyCashIdr, 2_000_000))
                            }
                            className="rounded border border-[#C99A2E]/60 bg-[#202318] px-2.5 py-1 font-mono text-[10px] font-bold text-[#C99A2E] disabled:opacity-40 cursor-pointer"
                          >
                            Tarik Dividen
                          </button>
                        )}
                        {onInjectCapital && (
                          <button
                            type="button"
                            disabled={character.cashIdr < 1_000_000}
                            onClick={() => onInjectCapital(asset.id, 1_000_000)}
                            className="rounded border border-[#364137] bg-[#19201A] px-2.5 py-1 font-mono text-[10px] font-bold text-[#4ADE80] disabled:opacity-40 cursor-pointer"
                          >
                            Suntik Modal 1 Jt
                          </button>
                        )}
                        {onToggleBusinessManager && (
                          <button
                            type="button"
                            onClick={() => onToggleBusinessManager(asset.id)}
                            className="rounded border border-[#364137] bg-[#111512] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#EAE5D9] hover:border-[#C99A2E] cursor-pointer"
                          >
                            {ent.managerHired ? 'Manajer: Aktif (Berhentikan)' : 'Rekrut Manajer'}
                          </button>
                        )}
                        {onResolveBusinessCrisis && !ent.bankrupt && (
                          <button
                            type="button"
                            data-testid={`open-biz-crisis-${asset.catalogId}`}
                            onClick={() => {
                              setCrisisAssetId(asset.id);
                              setCrisisRound(1);
                              setCrisisScore(0);
                            }}
                            className="rounded border border-[#D4AF37]/50 bg-[#222014] px-2.5 py-1 font-mono text-[10px] font-bold text-[#FBBF24] cursor-pointer"
                          >
                            Negosiasi Vendor (3 Ronde)
                          </button>
                        )}
                      </div>

                      {/* 3-Round Interactive Business Crisis & Vendor Negotiation Mini-Game */}
                      {crisisAssetId === asset.id && onResolveBusinessCrisis && (
                        <div
                          data-testid="business-crisis-minigame"
                          className="mt-2 space-y-2 rounded border border-[#D4AF37] bg-[#111512] p-3"
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold text-[#D4AF37]">
                            <span>SIMULASI NEGOSIASI BISNIS · RONDE {crisisRound}/3</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                data-testid="crisis-auto-resolve"
                                onClick={() => {
                                  const autoWin =
                                    character.stats.intellect + character.stats.discipline >= 115;
                                  setCrisisAssetId(null);
                                  onResolveBusinessCrisis(
                                    asset.id,
                                    autoWin,
                                    autoWin ? 3_500_000 : 1_000_000
                                  );
                                }}
                                className="rounded border border-[#3E4A3F] bg-[#1A211B] px-2 py-0.5 font-mono text-[9px] text-[#EAE5D9] cursor-pointer"
                              >
                                Auto-Resolve
                              </button>
                              <button
                                type="button"
                                onClick={() => setCrisisAssetId(null)}
                                className="text-[10px] text-[#9CA69B] cursor-pointer"
                              >
                                Tutup
                              </button>
                            </div>
                          </div>

                          <p className="text-[11px] text-[#EAE5D9]">
                            {crisisRound === 1
                              ? 'Ronde 1: Harga bahan baku pemasok naik 14%. Sikap negosiasi?'
                              : crisisRound === 2
                              ? 'Ronde 2: Pelanggan menuntut pengiriman lebih cepat di akhir pekan.'
                              : 'Ronde 3: Kontrak pasok jangka panjang ditawarkan dengan syarat jaminan mutu.'}
                          </p>

                          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                            {(
                              crisisRound === 1
                                ? [
                                    { label: 'Kunci Kontrak Volume Triwulan (-Biaya)', pts: 2 },
                                    { label: 'Terima Kenaikan Sementara', pts: 1 },
                                  ]
                                : crisisRound === 2
                                ? [
                                    { label: 'Atur Shift Lembur Terjadwal (+Loyalitas)', pts: 2 },
                                    { label: 'Tunda Pengiriman ke Senin', pts: 0 },
                                  ]
                                : [
                                    { label: 'Audit Kualitas & Tandatangan MoU', pts: 2 },
                                    { label: 'Ambil Kesepakatan Lepas Tanpa Jaminan', pts: 1 },
                                  ]
                            ).map((opt) => (
                              <button
                                key={opt.label}
                                type="button"
                                onClick={() => {
                                  const nextScore = crisisScore + opt.pts;
                                  if (crisisRound < 3) {
                                    setCrisisScore(nextScore);
                                    setCrisisRound((crisisRound + 1) as 1 | 2 | 3);
                                  } else {
                                    setCrisisAssetId(null);
                                    const win = nextScore >= 4;
                                    onResolveBusinessCrisis(
                                      asset.id,
                                      win,
                                      win ? 4_200_000 : 1_200_000
                                    );
                                  }
                                }}
                                className="rounded border border-[#343E35] bg-[#161B17] px-2.5 py-1.5 text-left text-[11px] font-semibold text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Business Operational Controls: HPP & Gaji Karyawan */}
                  {isBusiness && ops && bizBreakdown && onUpdateBusinessOps && (
                    <div
                      data-testid={`biz-ops-${asset.catalogId}`}
                      className="space-y-2.5 border-t border-[#222A23] pt-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#C99A2E]">
                          <Sliders className="h-3.5 w-3.5" />
                          Kendali HPP &amp; Gaji Karyawan ({ops.staffCount} Staf)
                        </span>
                        <span className="font-mono text-[10px] text-[#B2BBB0]">
                          Omzet {formatIdr(bizBreakdown.grossRevenueIdr)} · HPP {formatIdr(bizBreakdown.hppCostIdr)} · Gaji {formatIdr(bizBreakdown.payrollCostIdr)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block space-y-1">
                          <div className="flex items-center justify-between font-mono text-[11px]">
                            <span className="text-[#9CA69B]">Rasio HPP (Bahan Baku):</span>
                            <span className="font-bold text-[#EAB308]">{ops.hppPct}%</span>
                          </div>
                          <input
                            type="range"
                            min={35}
                            max={75}
                            step={5}
                            value={ops.hppPct}
                            onChange={(e) =>
                              onUpdateBusinessOps(asset.id, { hppPct: Number(e.target.value) })
                            }
                            aria-label={`Rasio HPP ${asset.name}`}
                            className="w-full accent-[#C99A2E] cursor-pointer"
                          />
                        </label>

                        <div className="space-y-1">
                          <div className="font-mono text-[11px] text-[#9CA69B]">
                            Skema Gaji Karyawan:
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {STAFF_LEVELS.map((lvl) => {
                              const active = ops.staffSalaryLevel === lvl.id;
                              return (
                                <button
                                  key={lvl.id}
                                  type="button"
                                  onClick={() =>
                                    onUpdateBusinessOps(asset.id, { staffSalaryLevel: lvl.id })
                                  }
                                  title={lvl.desc}
                                  className={`rounded border px-2 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                                    active
                                      ? 'border-[#C99A2E] bg-[#C99A2E] text-[#111512]'
                                      : 'border-[#313B32] bg-[#161B17] text-[#B2BBB0] hover:text-[#F3F1EB]'
                                  }`}
                                >
                                  {lvl.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* v35 Competitive Market, Suppliers & AI Competitors (10 Industry Specializations) */}
      <div
        data-testid="market-products-competitors"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
            <Package className="h-3.5 w-3.5" />
            <span>Pasar Produk, Rantai Pasok &amp; Kompetitor AI</span>
          </div>
          <span className="font-mono text-[10px] text-[#9CA69B]">
            10 Spesialisasi Industri Aktif · Wilayah {activeRegion}
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {Object.values(INDUSTRY_SPECS).map((spec) => (
            <span
              key={spec.sector}
              className="rounded border border-[#283129] bg-[#111512] px-1.5 py-0.5 font-mono text-[9px] text-[#B2BBB0]"
              title={`HPP ${spec.baseHppPct}% · Pembusukan ${spec.spoilageRiskPct}% · Fixed ${formatIdr(spec.baseFixedCostIdr)}`}
            >
              {spec.label}
            </span>
          ))}
        </div>

        {/* Supplier selector & Product listings */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#EAE5D9]">
              Katalog Produk Usaha Anda ({products.length})
            </span>
            <select
              aria-label="Pilih Pemasok Stok"
              value={selectedSupplierId}
              onChange={(e) => setSelectedSupplierId(e.target.value)}
              className="rounded border border-[#364137] bg-[#111512] px-2 py-1 font-mono text-[10px] text-[#EAE5D9]"
            >
              {SUPPLIER_CATALOG.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name} ({Math.round(sup.unitCostMult * 100)}% HPP · Rel {sup.reliabilityPct}% · {sup.paymentTerms})
                </option>
              ))}
            </select>
          </div>

          {products.length === 0 ? (
            <p className="rounded border border-[#242C25] bg-[#111512] p-2.5 text-[11px] text-[#9CA69B]">
              Belum ada unit usaha untuk memproduksi katalog barang. Beli aset Usaha di bawah untuk mengaktifkan stok, pemasok, dan tender proyek.
            </p>
          ) : (
            <div className="space-y-2">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  data-testid={`product-listing-${prod.id}`}
                  className="rounded border border-[#283129] bg-[#111512] p-3 space-y-2 text-[11px]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#F3F1EB]">{prod.name}</div>
                      <div className="font-mono text-[10px] text-[#9CA69B]">
                        Harga {formatIdr(prod.unitPriceIdr)} · HPP {formatIdr(prod.hppIdr)} · Rep {prod.productReputation}% · Defect {prod.defectRatePct}%
                      </div>
                    </div>
                    <div className="text-right font-mono text-[10px]">
                      <div className="font-bold text-[#4ADE80]">Stok: {prod.stockUnits} unit</div>
                      <div className="text-[#C99A2E]">
                        Permintaan: {prod.demandUnits} · Terjual bln lalu: {prod.soldLastMonthUnits}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {onOrderSupplier && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOrderSupplier(prod.id, 15, selectedSupplierId)}
                          className="rounded border border-[#C99A2E]/60 bg-[#202318] px-2.5 py-1 font-mono text-[10px] font-bold text-[#C99A2E] cursor-pointer"
                        >
                          Pesan +15 Stok
                        </button>
                        <button
                          type="button"
                          onClick={() => onOrderSupplier(prod.id, 40, selectedSupplierId)}
                          className="rounded border border-[#C99A2E]/60 bg-[#202318] px-2.5 py-1 font-mono text-[10px] font-bold text-[#C99A2E] cursor-pointer"
                        >
                          Pesan +40 Stok
                        </button>
                      </>
                    )}
                    {onUpdateProductStrategy && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProductStrategy(
                              prod.id,
                              Math.round(prod.unitPriceIdr * 0.92),
                              prod.productionCapacity
                            )
                          }
                          className="rounded border border-[#364137] bg-[#161B17] px-2 py-1 font-mono text-[10px] text-[#EAE5D9] cursor-pointer"
                        >
                          Diskon Harga -8%
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProductStrategy(
                              prod.id,
                              Math.round(prod.unitPriceIdr * 1.08),
                              prod.productionCapacity + 15
                            )
                          }
                          className="rounded border border-[#364137] bg-[#161B17] px-2 py-1 font-mono text-[10px] text-[#EAE5D9] cursor-pointer"
                        >
                          Naik Harga +8% &amp; Kapasitas +15
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI Business Competitors */}
        <div className="space-y-2 border-t border-[#242C25] pt-3">
          <div className="text-xs font-semibold text-[#EAE5D9]">
            Kompetitor Bisnis Nasional ({aiCompetitors.length} Entitas AI)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {aiCompetitors.slice(0, 6).map((comp) => {
              const buyoutPrice = comp.bankrupt
                ? Math.max(15_000_000, Math.round(comp.capitalIdr * 0.35))
                : Math.max(25_000_000, Math.round(comp.capitalIdr * 1.15));
              return (
                <div
                  key={comp.id}
                  data-testid={`ai-competitor-${comp.id}`}
                  className="rounded border border-[#283129] bg-[#111512] p-2.5 text-[11px] flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 font-bold text-[#F3F1EB]">
                      <span className="truncate">{comp.name}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] ${
                          comp.bankrupt
                            ? 'bg-[#7F1D1D] text-[#FCA5A5]'
                            : 'bg-[#1F271F] text-[#C99A2E]'
                        }`}
                      >
                        {comp.bankrupt ? 'PAILIT' : `${comp.marketSharePct}% Pangsa`}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[#9CA69B]">
                      {INDUSTRY_SPECS[comp.sector].label} · {comp.regionId} · {comp.strategy}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#B2BBB0]">
                      Mutu {comp.productQuality} · Omzet {formatIdr(comp.monthlyRevenueIdr)}/bln
                    </div>
                  </div>
                  {onAcquireAICompany && (
                    <button
                      type="button"
                      disabled={character.cashIdr < buyoutPrice}
                      onClick={() => onAcquireAICompany(comp.id)}
                      className="w-full rounded border border-[#C99A2E]/60 bg-[#1B1D14] py-1 font-mono text-[10px] font-bold text-[#C99A2E] hover:bg-[#272A1C] disabled:opacity-40 cursor-pointer"
                    >
                      Akuisisi ({formatIdr(buyoutPrice)})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* v35 Project Tenders & Active Contracts */}
      <div
        data-testid="market-tenders-contracts"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Tender Proyek Wilayah &amp; Kontrak Aktif ({contracts.length})</span>
          </div>
          <span className="font-mono text-[10px] text-[#9CA69B]">
            Pembayaran 3 Termin · Denda Wanprestasi 12%
          </span>
        </div>

        <div className="space-y-2">
          {tenders.slice(0, 4).map((t) => {
            const competitiveBid = Math.round(t.contractValueIdr * 0.94);
            const premiumBid = t.contractValueIdr;
            return (
              <div
                key={t.id}
                data-testid={`tender-card-${t.id}`}
                className="rounded border border-[#283129] bg-[#111512] p-3 text-[11px] space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#F3F1EB]">{t.projectName}</div>
                    <div className="font-mono text-[10px] text-[#9CA69B]">
                      {t.procuringInstitution} · {t.regionId} · Min. Rep {t.minReputation}
                    </div>
                  </div>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                      t.status === 'WON' || t.status === 'COMPLETED'
                        ? 'bg-[#1D3523] text-[#4ADE80]'
                        : t.status === 'LOST'
                        ? 'bg-[#3B1B1B] text-[#FCA5A5]'
                        : 'bg-[#282414] text-[#FBBF24]'
                    }`}
                  >
                    {t.status} {t.status === 'WON' ? `(${t.milestonesPaid}/${t.totalMilestones})` : ''}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-[#C99A2E]">
                  Pagu {formatIdr(t.contractValueIdr)} · Est. Biaya {formatIdr(t.estimatedCostIdr)}
                </div>
                {t.evaluationNote && (
                  <div className="text-[10px] text-[#B2BBB0]">{t.evaluationNote}</div>
                )}
                {t.status === 'OPEN' && onSubmitTenderBid && (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSubmitTenderBid(t.id, competitiveBid)}
                      className="rounded bg-[#C99A2E] px-2.5 py-1 font-mono text-[10px] font-bold text-[#111512] cursor-pointer"
                    >
                      Tawar Kompetitif ({formatIdr(competitiveBid)})
                    </button>
                    <button
                      type="button"
                      onClick={() => onSubmitTenderBid(t.id, premiumBid)}
                      className="rounded border border-[#364137] bg-[#161B17] px-2.5 py-1 font-mono text-[10px] text-[#EAE5D9] cursor-pointer"
                    >
                      Tawar Penuh ({formatIdr(premiumBid)})
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {contracts.length > 0 && (
          <div className="space-y-1.5 border-t border-[#242C25] pt-2.5">
            <div className="font-mono text-[10px] font-bold text-[#9CA69B] uppercase">
              Riwayat Kontrak Resmi
            </div>
            {contracts.slice(0, 4).map((c) => {
              const remDays = Math.max(0, c.expirationDay - (character.simClock?.totalDaysElapsed ?? 0));
              return (
                <div
                  key={c.id}
                  data-testid={`contract-row-${c.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#242C25] bg-[#111512] px-2.5 py-1.5 text-[10px]"
                >
                  <div>
                    <div>
                      <span className="font-bold text-[#EAE5D9]">{c.title}</span>
                      <span className="ml-1.5 text-[#9CA69B]">({c.counterparty})</span>
                    </div>
                    <div className="font-mono text-[9px] text-[#9CA69B]">
                      Sisa {remDays} hari · Kewajiban {formatIdr(c.monthlyObligationIdr)}/bln · Penalti {formatIdr(c.penaltyClauseIdr)}
                    </div>
                  </div>
                  <span className="font-mono text-[#4ADE80]">{c.status}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* v35 Regional Real Estate Portfolio & Vehicle Maintenance */}
      <div
        data-testid="property-vehicle-portfolio"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
            <Building2 className="h-3.5 w-3.5" />
            <span>Portofolio Properti Regional ({regionalProps.length}) &amp; Armada ({vehicles.length})</span>
          </div>
          <span className="font-mono text-[10px] text-[#9CA69B]">
            Lokasi Beli Saat Ini: {activeRegion}
          </span>
        </div>

        {regionalProps.length > 0 && (
          <div className="space-y-2">
            {regionalProps.map((prop) => (
              <div
                key={prop.id}
                data-testid={`regional-prop-${prop.id}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#283129] bg-[#111512] p-2.5 text-[11px]"
              >
                <div>
                  <div className="font-bold text-[#F3F1EB]">
                    {prop.name} ({prop.regionId})
                  </div>
                  <div className="font-mono text-[10px] text-[#9CA69B]">
                    Valuasi {formatIdr(prop.currentValuationIdr)} · Kondisi {prop.conditionPct}% · Okupansi {prop.occupancyPct}% · Sewa {formatIdr(prop.monthlyRentPotentialIdr)}/bln
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {onTogglePropertyRental && (
                    <button
                      type="button"
                      onClick={() => onTogglePropertyRental(prop.id)}
                      className="rounded border border-[#364137] bg-[#161B17] px-2 py-1 font-mono text-[10px] text-[#EAE5D9] cursor-pointer"
                    >
                      {prop.rentedOut ? 'Status: Disewakan' : 'Pakai Pribadi'}
                    </button>
                  )}
                  {onRenovateProperty && prop.conditionPct < 95 && (
                    <button
                      type="button"
                      data-testid={`renovate-prop-${prop.id}`}
                      onClick={() => onRenovateProperty(prop.id)}
                      className="rounded border border-[#C99A2E]/60 bg-[#202318] px-2 py-1 font-mono text-[10px] font-bold text-[#C99A2E] cursor-pointer"
                    >
                      Renovasi
                    </button>
                  )}
                  {onSellProperty && (
                    <button
                      type="button"
                      onClick={() => onSellProperty(prop.id)}
                      className="rounded border border-[#5B2323] bg-[#241313] px-2 py-1 font-mono text-[10px] font-bold text-[#FCA5A5] cursor-pointer"
                    >
                      Jual ({formatIdr(Math.round(prop.currentValuationIdr * 0.96))})
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {onBuyProperty && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {PROPERTY_CATALOG.map((spec) => (
              <div
                key={spec.kind}
                className="rounded border border-[#242C25] bg-[#111512] p-2.5 flex flex-col justify-between gap-2 text-[11px]"
              >
                <div>
                  <div className="font-bold text-[#EAE5D9]">{spec.name}</div>
                  <div className="font-mono text-[10px] text-[#C99A2E]">
                    Dasar {formatIdr(spec.basePriceIdr)} · Sewa {formatIdr(spec.baseMonthlyRentIdr)}/bln
                  </div>
                </div>
                <button
                  type="button"
                  disabled={character.age < 18}
                  onClick={() => onBuyProperty(spec.kind)}
                  className="w-full rounded border border-[#C99A2E]/60 bg-[#202318] py-1 font-mono text-[10px] font-bold text-[#C99A2E] disabled:opacity-40 cursor-pointer"
                >
                  Beli di {activeRegion}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Vehicles Maintenance */}
        <div className="space-y-2 border-t border-[#242C25] pt-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#EAE5D9] uppercase">
            <Truck className="h-3.5 w-3.5 text-[#C99A2E]" />
            <span>Kondisi &amp; Perawatan Kendaraan</span>
          </div>
          {vehicles.length === 0 ? (
            <p className="text-[11px] text-[#9CA69B]">
              Belum ada kendaraan tercatat. Beli Motor atau Mobil di katalog bawah untuk membuka perjalanan darat pribadi &amp; servis berkala.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {vehicles.map((veh) => {
                const estResale = Math.max(
                  1_500_000,
                  Math.round(veh.currentValuationIdr * (0.65 + (Math.max(20, Math.min(100, veh.conditionPct)) / 100) * 0.27))
                );
                return (
                  <div
                    key={veh.id}
                    data-testid={`vehicle-card-${veh.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#283129] bg-[#111512] p-2.5 text-[11px]"
                  >
                    <div>
                      <div className="font-bold text-[#F3F1EB]">{veh.name}</div>
                      <div className="font-mono text-[10px] text-[#9CA69B]">
                        Odometer {veh.mileageKm.toLocaleString('id-ID')} km · Kondisi{' '}
                        <span className={veh.conditionPct >= 75 ? 'text-[#4ADE80]' : 'text-[#F87171]'}>
                          {veh.conditionPct}%
                        </span>{' '}
                        · Nilai {formatIdr(estResale)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {onServiceVehicle && (
                        <button
                          type="button"
                          onClick={() => onServiceVehicle(veh.id)}
                          className="inline-flex items-center gap-1 rounded border border-[#364137] bg-[#161B17] px-2.5 py-1 font-mono text-[10px] font-bold text-[#C99A2E] hover:border-[#C99A2E] cursor-pointer"
                        >
                          <Wrench className="h-3 w-3" />
                          <span>Servis</span>
                        </button>
                      )}
                      {onSellVehicle && (
                        <button
                          type="button"
                          data-testid={`sell-vehicle-${veh.id}`}
                          onClick={() => onSellVehicle(veh.id)}
                          className="rounded border border-[#5B2323] bg-[#241313] px-2 py-1 font-mono text-[10px] font-bold text-[#FCA5A5] cursor-pointer"
                        >
                          Jual
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Asset Marketplace */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
            PASAR PROPERTI, KENDARAAN &amp; USAHA
          </h3>

          <div
            role="tablist"
            aria-label="Filter Kategori Aset"
            className="flex max-w-full items-center gap-1 overflow-x-auto rounded border border-[#283129] bg-[#111512] p-0.5 sm:grid sm:grid-cols-4"
          >
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'kendaraan', label: 'Kendaraan' },
                { id: 'properti', label: 'Properti' },
                { id: 'usaha', label: 'Usaha' },
              ] as { id: AssetCategoryFilter; label: string }[]
            ).map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`min-w-fit flex-1 rounded px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#C99A2E] text-[#111512]'
                      : 'text-[#9CA69B] hover:text-[#F3F1EB]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {filteredCatalog.map((item) => {
            const genLocked = Boolean(item.minGeneration && character.generation < item.minGeneration);
            const canBuy = !genLocked && character.age >= 18 && character.cashIdr >= item.priceIdr;
            const net = item.annualIncomeIdr - item.annualCostIdr;
            return (
              <div
                key={item.catalogId}
                data-asset-category={item.category}
                data-catalog-id={item.catalogId}
                className={`flex flex-wrap items-center justify-between gap-3 rounded border p-3.5 ${
                  genLocked
                    ? 'border-[#3B331E] bg-[#151510]'
                    : 'border-[#283129] bg-[#111512]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <div className="mt-0.5">{getIcon(item.category)}</div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#F3F1EB]">{item.name}</span>
                      {item.minGeneration && item.minGeneration >= 2 && (
                        <span className="rounded bg-[#C99A2E]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C99A2E]">
                          Gen {item.minGeneration}+
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#B2BBB0]">{item.desc}</div>
                    <div className="mt-1 font-mono text-[11px] tabular-nums text-[#C99A2E]">
                      Harga {formatIdr(item.priceIdr)} · Arus Kas Bersih:{' '}
                      <span className={net >= 0 ? 'text-[#4ADE80]' : 'text-[#F87171]'}>
                        {net >= 0 ? `+${formatIdr(net)}/thn` : `${formatIdr(net)}/thn`}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuyAsset(item.catalogId)}
                  className="rounded-md bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:bg-[#273028] disabled:text-[#7D887C] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {genLocked
                    ? `Terbuka di Gen ke-${item.minGeneration}`
                    : character.age < 18
                    ? 'Min. Usia 18'
                    : 'Beli Aset'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
