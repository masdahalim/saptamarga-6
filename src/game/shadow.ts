import { recordCashLedgerTransaction } from './economy';
import { getRankDisplayName } from './ranks';
import type {
  AmbushActionId,
  AssetItem,
  CharacterState,
  CrimeTier,
  EnforcementAgency,
  LogEntry,
  PendingTrialState,
  PrisonState,
  TrialDefenseId,
  TrialVerdict,
  VerdictType,
} from './types';

export type { AmbushActionId };

function clamp(val: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

function fmtIdr(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return amount < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

function mkLog(
  age: number,
  year: number,
  category: LogEntry['category'],
  text: string,
  deltaSummary?: string,
  rng: () => number = Math.random
): LogEntry {
  return {
    id: `log_sh_${year}_${age}_${Math.floor(rng() * 1_000_000)}`,
    age,
    year,
    category,
    text,
    deltaSummary,
  };
}

export const COUP_CASH_THRESHOLD_IDR = 10_000_000_000; // Rp 10 Miliar
export const COUP_MIN_ELITE_LOYALISTS = 3;
export const SURNAME_CHANGE_FEE_IDR = 25_000_000;
export const LAWYER_FEE_BY_TIER: Record<CrimeTier, number> = {
  1: 40_000_000,
  2: 90_000_000,
  3: 180_000_000,
  4: 350_000_000,
};

export interface HeatStatusInfo {
  heat: number;
  bankMonitored: boolean;
  promotionFrozen: boolean;
  ottImminent: boolean;
  tierLabel: string;
}

export function getMinimumHeatFloor(state: CharacterState): number {
  return Boolean(state.terrorCellJoined) || (state.terrorCellsCount ?? 0) > 0 ? 65 : 0;
}

export function getHeatLevel(state: CharacterState): number {
  const floor = getMinimumHeatFloor(state);
  return Math.max(floor, clamp(state.heat ?? 0, 0, 100));
}

export function isBankMonitored(state: CharacterState): boolean {
  return getHeatLevel(state) >= 50;
}

export function isPromotionFrozenByHeat(state: CharacterState): boolean {
  return getHeatLevel(state) >= 50;
}

export function getHeatStatusInfo(state: CharacterState): HeatStatusInfo {
  const heat = getHeatLevel(state);
  const bankMonitored = heat >= 50;
  const promotionFrozen = heat >= 50;
  const ottImminent = heat >= 80;
  let tierLabel = 'Aman (Tersembunyi)';
  if (heat >= 100) tierLabel = 'Darurat (Penyergapan OTT Aktif)';
  else if (heat >= 80) tierLabel = 'Kritis (Target OTT)';
  else if (heat >= 50) tierLabel = 'Diawasi (Rekening & Pangkat Beku)';
  else if (heat >= 25) tierLabel = 'Waspada (Jejak Terendus)';

  return {
    heat,
    bankMonitored,
    promotionFrozen,
    ottImminent,
    tierLabel,
  };
}

export function selectEnforcementAgency(
  state: CharacterState,
  crimeTier: CrimeTier
): EnforcementAgency {
  if (crimeTier === 3 || (state.terrorCellsCount ?? 0) > 0) {
    return 'Densus 88';
  }
  if (
    crimeTier === 4 ||
    (state.track !== 'SIPIL' && state.track !== 'PENSIUN' && state.rankOrder >= 0)
  ) {
    return 'POM TNI';
  }
  return 'KPK';
}

export function createPendingTrial(
  state: CharacterState,
  agency: EnforcementAgency,
  crimeTier: CrimeTier,
  chargeTitle: string,
  chargeSummary: string,
  phase: PendingTrialState['phase'] = 'AMBUSH'
): PendingTrialState {
  return {
    agency,
    chargeTitle,
    chargeSummary,
    crimeTier,
    evidenceHeat: Math.max(50, getHeatLevel(state)),
    phase,
  };
}

function applyHeatAndMaybeOtt(
  state: CharacterState,
  addedHeat: number,
  crimeTier: CrimeTier,
  chargeTitle: string,
  chargeSummary: string,
  logs: LogEntry[],
  rng: () => number
): { state: CharacterState; ottTriggered: boolean } {
  const floor = getMinimumHeatFloor(state);
  const scaledHeat = state.difficulty === 'HARDCORE' ? Math.round(addedHeat * 1.35) : addedHeat;
  const nextHeat = Math.max(floor, clamp((state.heat ?? 0) + scaledHeat, 0, 100));
  const nextCriminalTier = Math.max(state.criminalRecordTier ?? 0, crimeTier);
  const baseState: CharacterState = {
    ...state,
    heat: nextHeat,
    criminalRecordTier: nextCriminalTier,
    logs,
  };

  if (nextHeat >= 100 && !state.pendingTrial && !state.prisonState && state.alive) {
    const agency = selectEnforcementAgency(baseState, crimeTier);
    const year = state.birthYear + state.age;
    const ottLog = mkLog(
      state.age,
      year,
      'hukum',
      `RADAR INTELIJEN 100%! Tim gabungan ${agency} melakukan Penyergapan & Operasi Tangkap Tangan (OTT) atas dakwaan "${chargeTitle}".`,
      `Penyergapan ${agency} · OTT!`,
      rng
    );
    return {
      ottTriggered: true,
      state: {
        ...baseState,
        pendingTrial: createPendingTrial(
          baseState,
          agency,
          crimeTier,
          chargeTitle,
          chargeSummary,
          'AMBUSH'
        ),
        logs: [ottLog, ...baseState.logs],
      },
    };
  }

  return { state: baseState, ottTriggered: false };
}

// ============================================================================
// PENCUCIAN UANG (MONEY LAUNDERING) VIA LEGAL BUSINESS / ASSETS
// ============================================================================

export function isLaunderingEligibleAsset(asset: AssetItem): boolean {
  return (
    asset.category === 'usaha' ||
    asset.catalogId === 'kebun_kopi' ||
    asset.catalogId === 'kawasan_apartemen'
  );
}

export interface LaunderResult {
  state: CharacterState;
  ok: boolean;
  message: string;
  heatReduced: number;
}

export function launderMoneyThroughAsset(
  state: CharacterState,
  assetId: string,
  grossAmountIdr: number,
  rng: () => number = Math.random
): LaunderResult {
  if (!state.alive) {
    return { state, ok: false, message: 'Karakter sudah wafat.', heatReduced: 0 };
  }
  if (state.prisonState) {
    return { state, ok: false, message: 'Tidak dapat mencuci uang dari dalam sel penjara.', heatReduced: 0 };
  }
  const heat = getHeatLevel(state);
  const dirtyCash = state.dirtyCashIdr ?? 0;
  if (heat <= 0 && dirtyCash <= 0) {
    return {
      state,
      ok: false,
      message: 'Radar Intelijen 0% dan tidak ada Dana Gelap yang perlu dicuci.',
      heatReduced: 0,
    };
  }
  const asset = state.assets.find((a) => a.id === assetId);
  if (!asset) {
    return { state, ok: false, message: 'Aset usaha tidak ditemukan.', heatReduced: 0 };
  }
  if (!isLaunderingEligibleAsset(asset)) {
    return {
      state,
      ok: false,
      message: `${asset.name} bukan aset usaha/properti produktif yang dapat menyamarkan aliran dana.`,
      heatReduced: 0,
    };
  }
  const countThisYear = state.launderCountThisYear ?? 0;
  if (countThisYear >= 3) {
    return {
      state,
      ok: false,
      message: 'Batas aman pencucian uang tahun ini (3x/tahun) tercapai. Tunggu pergantian tahun pada kronometer agar PPATK tidak curiga.',
      heatReduced: 0,
    };
  }

  // Fee cut: usaha 15%, productive properti 22%
  const feeRate = asset.category === 'usaha' ? 0.15 : 0.22;
  const floor = getMinimumHeatFloor(state);
  const year = state.birthYear + state.age;

  if (dirtyCash > 0) {
    const amount = Math.min(dirtyCash, Math.max(10_000_000, Math.round(grossAmountIdr)));
    const feeCost = Math.round(amount * feeRate);
    const cleanCredit = Math.max(0, amount - feeCost);
    const scaleBonus = Math.min(18, Math.floor(amount / 15_000_000) * 4);
    const categoryBonus = asset.category === 'usaha' ? 14 : 8;
    const desiredDrop = categoryBonus + scaleBonus;
    const nextHeat = Math.max(floor, heat - desiredDrop);
    const actualDrop = Math.max(0, heat - nextHeat);

    const floorNote =
      floor >= 65 && nextHeat === 65
        ? ' (Radar tertahan di batas minimal 65% karena Sel Teroris aktif)'
        : '';
    const msg = `Pencucian Uang: Mengubah ${fmtIdr(amount)} Dana Gelap menjadi ${fmtIdr(cleanCredit)} Kas Bersih lewat ${asset.name} (potongan ${fmtIdr(feeCost)}). Radar turun -${actualDrop}% ke ${nextHeat}%${floorNote}.`;

    const ledgered = recordCashLedgerTransaction(
      {
        ...state,
        dirtyCashIdr: dirtyCash - amount,
        heat: nextHeat,
        launderedTotalIdr: (state.launderedTotalIdr ?? 0) + amount,
        launderCountThisYear: countThisYear + 1,
        logs: [
          mkLog(
            state.age,
            year,
            'kriminal',
            msg,
            `+${fmtIdr(cleanCredit)} Bersih · Heat -${actualDrop}%`,
            rng
          ),
          ...state.logs,
        ],
      },
      {
        category: 'SHADOW',
        fromAccount: `Pencucian Dana (${asset.name})`,
        toAccount: 'Kas Pribadi',
        deltaCashIdr: cleanCredit,
        note: `Pencucian dana melalui ${asset.name}`,
      }
    );

    return {
      ok: true,
      heatReduced: actualDrop,
      message: msg,
      state: ledgered,
    };
  }

  // Fallback when player already laundered all dirty cash but wants to scrub remaining Heat using legal cash
  const amount = Math.max(10_000_000, Math.round(grossAmountIdr));
  if (state.cashIdr < amount) {
    return {
      state,
      ok: false,
      message: `Dana tunai/gelap tidak mencukupi (butuh ${fmtIdr(amount)} untuk transaksi invoice fiktif).`,
      heatReduced: 0,
    };
  }
  const feeCost = Math.round(amount * feeRate);
  const scaleBonus = Math.min(18, Math.floor(amount / 15_000_000) * 4);
  const categoryBonus = asset.category === 'usaha' ? 14 : 8;
  const desiredDrop = categoryBonus + scaleBonus;
  const nextHeat = Math.max(floor, heat - desiredDrop);
  const actualDrop = Math.max(0, heat - nextHeat);

  const msg = `Kamuflase pembukuan ${fmtIdr(amount)} melalui ${asset.name} (biaya administrasi ${fmtIdr(feeCost)}). Radar Intelijen turun -${actualDrop}% menjadi ${nextHeat}%.`;

  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      heat: nextHeat,
      launderedTotalIdr: (state.launderedTotalIdr ?? 0) + amount,
      launderCountThisYear: countThisYear + 1,
      logs: [
        mkLog(state.age, year, 'kriminal', msg, `Heat -${actualDrop}% -> ${nextHeat}%`, rng),
        ...state.logs,
      ],
    },
    {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: `Biaya Kamuflase (${asset.name})`,
      deltaCashIdr: -feeCost,
      note: `Biaya administrasi pembukuan ${asset.name}`,
    }
  );

  return {
    ok: true,
    heatReduced: actualDrop,
    message: msg,
    state: ledgered,
  };
}

// ============================================================================
// TIER 1: BUZZER & KORUPSI
// ============================================================================

export function runBuzzerOperation(
  state: CharacterState,
  target: 'opini_publik' | string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; ottTriggered: boolean; message: string } {
  if (!state.alive || state.prisonState || state.pendingTrial) {
    return { state, ok: false, ottTriggered: false, message: 'Aksi tidak tersedia dalam status saat ini.' };
  }
  if (state.age < 17) {
    return { state, ok: false, ottTriggered: false, message: 'Operasi Buzzer Siber baru dapat dijalankan mulai usia 17 tahun.' };
  }

  const cost = 3_000_000;
  if (state.cashIdr < cost) {
    return { state, ok: false, ottTriggered: false, message: `Butuh modal server & akun anonim ${fmtIdr(cost)}.` };
  }

  const year = state.birthYear + state.age;
  const heatGain = 11 + Math.floor(rng() * 5);

  if (target === 'opini_publik') {
    const dirtyGain = 18_000_000 + Math.floor(state.stats.intellect * 140_000);
    const nextRep = clamp(state.reputation + 8, 0, 100);
    const msg = `Operasi Buzzer Siber (Kontrak Politik): Memobilisasi ribuan akun anonim memanipulasi opini publik (+${fmtIdr(dirtyGain)} Dana Gelap, Reputasi +8, Heat +${heatGain}%).`;
    const nextLogs = [
      mkLog(state.age, year, 'kriminal', msg, `+${fmtIdr(dirtyGain)} Gelap · Heat +${heatGain}%`, rng),
      ...state.logs,
    ];
    const nextState = recordCashLedgerTransaction(
      {
        ...state,
        dirtyCashIdr: (state.dirtyCashIdr ?? 0) + dirtyGain,
        reputation: nextRep,
      },
      {
        category: 'SHADOW',
        fromAccount: 'Kas Pribadi',
        toAccount: 'Operasi Buzzer Siber',
        deltaCashIdr: -cost,
        note: 'Modal operasi buzzer siber (opini publik)',
      }
    );
    const res = applyHeatAndMaybeOtt(
      nextState,
      heatGain,
      1,
      'Manipulasi Informasi Elektronik & Kontrak Politik Buzzer Ilegal',
      'Jejak digital transaksi operasi buzzer siber dan rekening penampungan berhasil dilacak penyidik.',
      nextLogs,
      rng
    );
    return {
      ok: true,
      ottTriggered: res.ottTriggered,
      message: res.ottTriggered ? `${msg} RADAR 100% — PENYERGAPAN OTT!` : msg,
      state: res.state,
    };
  }

  const rivals = state.rivals ?? [];
  const rival = rivals.find((r) => r.id === target);
  if (!rival) {
    return { state, ok: false, ottTriggered: false, message: 'Target rival tidak ditemukan.' };
  }

  const nextRivals = rivals.map((r) =>
    r.id === rival.id
      ? {
          ...r,
          closeness: clamp(r.closeness - 18),
          rankOrder: r.rankOrder > 0 ? Math.max(0, r.rankOrder - 1) : r.rankOrder,
          samaptaScore: Math.max(40, r.samaptaScore - 6),
          sabotagedCount: (r.sabotagedCount ?? 0) + 1,
        }
      : r
  );
  const dirtyGain = 14_000_000;
  const msg = `Operasi Buzzer Siber terhadap ${rival.name}: Menyebar isu negatif hingga pamor & posisi rival merosot tajam (+${fmtIdr(dirtyGain)} Dana Gelap, Heat +${heatGain}%).`;
  const nextLogs = [
    mkLog(state.age, year, 'kriminal', msg, `Sabotase Rival · Heat +${heatGain}%`, rng),
    ...state.logs,
  ];
  const nextState = recordCashLedgerTransaction(
    {
      ...state,
      dirtyCashIdr: (state.dirtyCashIdr ?? 0) + dirtyGain,
      rivals: nextRivals,
    },
    {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: `Operasi Buzzer (${rival.name})`,
      deltaCashIdr: -cost,
      note: `Modal operasi siber terhadap ${rival.name}`,
    }
  );
  const res = applyHeatAndMaybeOtt(
    nextState,
    heatGain,
    1,
    'Kampanye Hitam Siber & Pencemaran Nama Baik Pejabat/Rival',
    `Serangan siber terkoordinasi terhadap ${rival.name} terlacak oleh tim patroli siber.`,
    nextLogs,
    rng
  );
  return {
    ok: true,
    ottTriggered: res.ottTriggered,
    message: res.ottTriggered ? `${msg} RADAR 100% — PENYERGAPAN OTT!` : msg,
    state: res.state,
  };
}

export function runIllegalBackingOrCorruption(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; ottTriggered: boolean; message: string } {
  if (!state.alive || state.prisonState || state.pendingTrial) {
    return { state, ok: false, ottTriggered: false, message: 'Aksi tidak tersedia dalam status saat ini.' };
  }
  if (state.age < 18) {
    return { state, ok: false, ottTriggered: false, message: 'Beking ilegal / korupsi proyek terbuka mulai usia 18 tahun.' };
  }

  const isTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const rankFactor = isTni ? Math.max(1, state.rankOrder + 2) : 3;
  const payout = Math.round((35_000_000 + rankFactor * 6_500_000) * (0.9 + rng() * 0.35));
  const heatGain = 19 + Math.floor(rng() * 7);
  const year = state.birthYear + state.age;
  const actionTitle = isTni
    ? 'Beking Tambang Ilegal & Mark-Up Pengadaan Proyek'
    : 'Korupsi Proyek Pengadaan & Penggelapan Dana';

  const msg = `${actionTitle}: Mengantongi ${fmtIdr(payout)} Dana Gelap! Cuci di bisnis legal agar aman (Heat +${heatGain}%, Disiplin -3, Reputasi -4).`;
  const nextLogs = [
    mkLog(state.age, year, 'kriminal', msg, `+${fmtIdr(payout)} Gelap · Heat +${heatGain}%`, rng),
    ...state.logs,
  ];
  const nextState: CharacterState = {
    ...state,
    dirtyCashIdr: (state.dirtyCashIdr ?? 0) + payout,
    reputation: clamp(state.reputation - 4),
    stats: {
      ...state.stats,
      discipline: clamp(state.stats.discipline - 3),
    },
  };

  const res = applyHeatAndMaybeOtt(
    nextState,
    heatGain,
    1,
    actionTitle,
    'Aliran dana suap proyek fiktif dan setoran beking ilegal terendus radar penyidik.',
    nextLogs,
    rng
  );

  return {
    ok: true,
    ottTriggered: res.ottTriggered,
    message: res.ottTriggered ? `${msg} RADAR 100% — PENYERGAPAN OTT!` : msg,
    state: res.state,
  };
}

// ============================================================================
// TIER 2: SINDIKAT & KARTEL
// ============================================================================

export function formOrExpandSyndicate(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; ottTriggered: boolean; message: string } {
  if (!state.alive || state.prisonState || state.pendingTrial) {
    return { state, ok: false, ottTriggered: false, message: 'Aksi tidak tersedia.' };
  }
  if (state.age < 18) {
    return { state, ok: false, ottTriggered: false, message: 'Jaringan sindikat terbuka mulai usia 18 tahun.' };
  }
  const currentSize = state.syndicateSize ?? 0;
  if (currentSize >= 5) {
    return { state, ok: false, ottTriggered: false, message: 'Jaringan sindikat sudah mencapai skala kartel penuh (Tier 5/5).' };
  }
  const cost = 20_000_000 + currentSize * 25_000_000;
  if (state.cashIdr < cost) {
    return { state, ok: false, ottTriggered: false, message: `Rekrut sel & senjata sindikat butuh dana ${fmtIdr(cost)}.` };
  }

  const nextSize = currentSize + 1;
  const nextLoyalty = currentSize === 0 ? 75 : clamp((state.syndicateLoyalty ?? 70) + 8);
  const heatGain = 14 + currentSize * 2;
  const year = state.birthYear + state.age;
  const msg =
    currentSize === 0
      ? `Membentuk jaringan Sindikat & Kartel Bersenjata (Skala 1/5, Loyalitas ${nextLoyalty}%, Modal ${fmtIdr(cost)}, Heat +${heatGain}%).`
      : `Memperluas jaringan Kartel bersenjata ke Skala ${nextSize}/5 (Modal ${fmtIdr(cost)}, Loyalitas ${nextLoyalty}%, Heat +${heatGain}%).`;

  const nextLogs = [
    mkLog(state.age, year, 'kriminal', msg, `Kartel ${nextSize}/5 · Heat +${heatGain}%`, rng),
    ...state.logs,
  ];
  const nextState = recordCashLedgerTransaction(
    {
      ...state,
      syndicateJoined: true,
      syndicateSize: nextSize,
      syndicateLoyalty: nextLoyalty,
      syndicateUpkeepPaidThisYear: true,
    },
    {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: `Sindikat Kartel Skala ${nextSize}/5`,
      deltaCashIdr: -cost,
      note: `Modal ekspansi jaringan sindikat Skala ${nextSize}/5`,
    }
  );

  const res = applyHeatAndMaybeOtt(
    nextState,
    heatGain,
    2,
    'Pembentukan Sindikat Kriminal Bersenjata',
    'Pertemuan perekrutan anggota sindikat penyelundupan bersenjata berhasil disusupi informan.',
    nextLogs,
    rng
  );
  return {
    ok: true,
    ottTriggered: res.ottTriggered,
    message: res.ottTriggered ? `${msg} RADAR 100% — OTT!` : msg,
    state: res.state,
  };
}

export function getSyndicateAnnualUpkeep(state: CharacterState): number {
  const size = state.syndicateSize ?? 0;
  return size * 18_000_000;
}

export function paySyndicateHenchmen(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const size = state.syndicateSize ?? 0;
  if (size <= 0) {
    return { state, ok: false, message: 'Belum memiliki jaringan sindikat aktif.' };
  }
  const cost = getSyndicateAnnualUpkeep(state);
  if (state.cashIdr < cost) {
    return { state, ok: false, message: `Upah anak buah tahun ini butuh ${fmtIdr(cost)}.` };
  }
  const nextLoyalty = clamp((state.syndicateLoyalty ?? 50) + 25);
  const year = state.birthYear + state.age;
  const msg = `Membayar jatah & perlindungan anak buah sindikat (${fmtIdr(cost)}). Loyalitas melonjak ke ${nextLoyalty}%.`;
  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      syndicateLoyalty: nextLoyalty,
      syndicateUpkeepPaidThisYear: true,
      syndicateUnpaidYears: 0,
      logs: [mkLog(state.age, year, 'kriminal', msg, `Loyalitas ${nextLoyalty}%`, rng), ...state.logs],
    },
    {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Upah Jaringan Sindikat',
      deltaCashIdr: -cost,
      note: 'Pembayaran jatah & perlindungan anak buah sindikat',
    }
  );
  return {
    ok: true,
    message: msg,
    state: ledgered,
  };
}

export function runSyndicateOperation(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; ottTriggered: boolean; message: string } {
  if (!state.alive || state.prisonState || state.pendingTrial) {
    return { state, ok: false, ottTriggered: false, message: 'Aksi tidak tersedia.' };
  }
  const size = state.syndicateSize ?? 0;
  if (size <= 0) {
    return { state, ok: false, ottTriggered: false, message: 'Bentuk jaringan sindikat terlebih dahulu.' };
  }

  const loyalty = state.syndicateLoyalty ?? 60;
  const payout = Math.round((75_000_000 + size * 65_000_000) * (0.85 + rng() * 0.4));
  const heatGain = 18 + size * 2;
  const year = state.birthYear + state.age;

  // Risk immediate whistleblower if loyalty is < 40
  if (loyalty < 40 && rng() < 0.45) {
    const agency = selectEnforcementAgency(state, 2);
    const betrayMsg = `PENGKHIANATAN SINDIKAT! Anak buah berkhianat (Loyalitas ${loyalty}% < 40%) dan membocorkan operasi kartel ke ${agency}!`;
    return {
      ok: true,
      ottTriggered: true,
      message: betrayMsg,
      state: {
        ...state,
        heat: 100,
        criminalRecordTier: Math.max(state.criminalRecordTier ?? 0, 2),
        pendingTrial: createPendingTrial(
          { ...state, heat: 100 },
          agency,
          2,
          'Penyelundupan Bersenjata & Kejahatan Terorganisir (Saksi Pelapor)',
          'Salah satu anak buah sindikat membocorkan seluruh rute distribusi dan rekening rahasia kartel.',
          'AMBUSH'
        ),
        logs: [mkLog(state.age, year, 'hukum', betrayMsg, 'Dikhianati Anak Buah · OTT!', rng), ...state.logs],
      },
    };
  }

  const nextLoyalty = clamp(loyalty - 6);
  const msg = `Operasi Kartel Skala ${size}/5 sukses! Mengamankan ${fmtIdr(payout)} Dana Gelap (Heat +${heatGain}%, Loyalitas ${nextLoyalty}%).`;
  const nextLogs = [
    mkLog(state.age, year, 'kriminal', msg, `+${fmtIdr(payout)} Gelap · Heat +${heatGain}%`, rng),
    ...state.logs,
  ];
  const nextState: CharacterState = {
    ...state,
    dirtyCashIdr: (state.dirtyCashIdr ?? 0) + payout,
    syndicateLoyalty: nextLoyalty,
    reputation: clamp(state.reputation - 5),
  };

  const res = applyHeatAndMaybeOtt(
    nextState,
    heatGain,
    2,
    'Operasi Kartel & Penyelundupan Lintas Batas',
    'Satgas intelijen mencegat konvoi logistik kartel dan melacak komando utamanya.',
    nextLogs,
    rng
  );
  return {
    ok: true,
    ottTriggered: res.ottTriggered,
    message: res.ottTriggered ? `${msg} RADAR 100% — PENYERGAPAN OTT!` : msg,
    state: res.state,
  };
}

// ============================================================================
// TIER 3: ORGANISASI SEPARATIS / SEL TERORIS
// ============================================================================

export function canAccessTerrorTier(state: CharacterState): boolean {
  return (
    state.stats.mental < 25 ||
    Boolean(state.ptdh) ||
    Boolean(state.terrorCellJoined) ||
    (state.inheritedUndergroundLevel ?? 0) >= 2
  );
}

export function buildTerrorCell(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; ottTriggered: boolean; message: string } {
  if (!state.alive || state.prisonState || state.pendingTrial) {
    return { state, ok: false, ottTriggered: false, message: 'Aksi tidak tersedia.' };
  }
  if (!canAccessTerrorTier(state)) {
    return {
      state,
      ok: false,
      ottTriggered: false,
      message: 'Tier 3 hanya terbuka jika Mental < 25, berstatus PTDH, atau mewarisi jaringan bawah tanah.',
    };
  }
  const count = state.terrorCellsCount ?? 0;
  const cost = 35_000_000 + count * 30_000_000;
  if (state.cashIdr < cost) {
    return { state, ok: false, ottTriggered: false, message: `Membangun sel rahasia butuh kas bersih ${fmtIdr(cost)}.` };
  }

  const nextCells = count + 1;
  const heatGain = 20;
  const year = state.birthYear + state.age;
  const msg = `Membangun Sel Bawah Tanah / Separatis #${nextCells} (Biaya ${fmtIdr(cost)}, Heat +${heatGain}%). Radar Intelijen kini terkunci minimal 65%!`;
  const nextLogs = [
    mkLog(state.age, year, 'kriminal', msg, `Sel #${nextCells} · Min. Heat 65%`, rng),
    ...state.logs,
  ];
  const nextState = recordCashLedgerTransaction(
    {
      ...state,
      terrorCellJoined: true,
      terrorCellsCount: nextCells,
      eliteLoyalists: (state.eliteLoyalists ?? 0) + (nextCells >= 2 ? 1 : 0),
    },
    {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: `Sel Bawah Tanah #${nextCells}`,
      deltaCashIdr: -cost,
      note: `Pembangunan sel bawah tanah #${nextCells}`,
    }
  );

  const res = applyHeatAndMaybeOtt(
    nextState,
    heatGain,
    3,
    'Pembentukan Sel Separatis & Makar Teror Bersenjata',
    'Densus 88 mengendus komunikasi terenkripsi dan gudang logistik sel bawah tanah.',
    nextLogs,
    rng
  );
  return {
    ok: true,
    ottTriggered: res.ottTriggered,
    message: res.ottTriggered ? `${msg} Densus 88 mengepung markas!` : msg,
    state: res.state,
  };
}

export function runSabotageOperation(
  state: CharacterState,
  rng: () => number = Math.random
): {
  state: CharacterState;
  ok: boolean;
  ottTriggered: boolean;
  manhuntTriggered: boolean;
  message: string;
} {
  if (!state.alive || state.prisonState || state.pendingTrial) {
    return {
      state,
      ok: false,
      ottTriggered: false,
      manhuntTriggered: false,
      message: 'Aksi tidak tersedia.',
    };
  }
  if (!canAccessTerrorTier(state) || (state.terrorCellsCount ?? 0) <= 0) {
    return {
      state,
      ok: false,
      ottTriggered: false,
      manhuntTriggered: false,
      message: 'Bangun minimal 1 Sel Rahasia terlebih dahulu.',
    };
  }

  const cells = state.terrorCellsCount ?? 1;
  const payout = 140_000_000 + cells * 90_000_000;
  const heatGain = 24;
  const year = state.birthYear + state.age;

  // Armed manhunt by Special Forces (Pasukan Khusus / Densus 88)
  const baseRaidChance = Math.min(0.65, 0.22 + (getHeatLevel(state) / 100) * 0.35);
  const raidChance = state.difficulty === 'HARDCORE' ? Math.min(0.92, baseRaidChance * 2) : baseRaidChance;
  const manhuntRoll = rng();
  if (manhuntRoll < raidChance) {
    const surviveScore = state.stats.fitness * 0.5 + state.stats.mental * 0.5;
    const gunfightRoll = rng();
    if (gunfightRoll < 0.25 && surviveScore < 72) {
      const deadMsg =
        'PERBURUAN PASUKAN KHUSUS! Baku tembak sengit dengan Satgas Gabungan di markas persembunyian menewaskanmu di tempat.';
      return {
        ok: true,
        ottTriggered: false,
        manhuntTriggered: true,
        message: deadMsg,
        state: {
          ...state,
          alive: false,
          causeOfDeath: 'Tewas dalam baku tembak perburuan Pasukan Khusus Anti-Teror.',
          criminalRecordTier: Math.max(state.criminalRecordTier ?? 0, 3),
          stats: { ...state.stats, health: 0 },
          logs: [mkLog(state.age, year, 'hukum', deadMsg, 'Tewas Baku Tembak', rng), ...state.logs],
        },
      };
    }

    if (gunfightRoll < 0.7) {
      const capMsg =
        'PERBURUAN PASUKAN KHUSUS! Markas sel rahasiamu diserbu Densus 88 & Pasukan Khusus. Kamu berhasil dilumpuhkan hidup-hidup dan diseret ke pengadilan!';
      const capturedState: CharacterState = {
        ...state,
        heat: 100,
        criminalRecordTier: Math.max(state.criminalRecordTier ?? 0, 3),
        stats: { ...state.stats, health: clamp(state.stats.health - 22, 10, 100) },
      };
      return {
        ok: true,
        ottTriggered: true,
        manhuntTriggered: true,
        message: capMsg,
        state: {
          ...capturedState,
          pendingTrial: createPendingTrial(
            capturedState,
            'Densus 88',
            3,
            'Aksi Sabotase Infrastruktur & Terorisme Bersenjata',
            'Tertangkap tangan dalam operasi pengepungan Pasukan Khusus setelah aksi sabotase bersenjata.',
            'AMBUSH'
          ),
          logs: [mkLog(state.age, year, 'hukum', capMsg, 'Ditangkap Densus 88', rng), ...state.logs],
        },
      };
    }

    // Narrowly escaped gunfight
    const escapeMsg = `Aksi Sabotase tuntas (+${fmtIdr(payout)} Dana Gelap), namun memicu KONTAK TEMBAK PASUKAN KHUSUS! Berhasil kabur dari kepungan dengan luka berat (Kesehatan -18, Heat +${heatGain}%).`;
    const escapedState: CharacterState = {
      ...state,
      dirtyCashIdr: (state.dirtyCashIdr ?? 0) + payout,
      reputation: clamp(state.reputation - 10),
      stats: {
        ...state.stats,
        health: clamp(state.stats.health - 18, 5, 100),
        mental: clamp(state.stats.mental - 6),
      },
    };
    const res = applyHeatAndMaybeOtt(
      escapedState,
      heatGain,
      3,
      'Sabotase Fasilitas Strategis & Terorisme',
      'Jejak pelarian pasca-sabotase berhasil dikepung aparat keamanan.',
      [mkLog(state.age, year, 'kriminal', escapeMsg, 'Kontak Tembak · Heat↑', rng), ...state.logs],
      rng
    );
    return {
      ok: true,
      ottTriggered: res.ottTriggered,
      manhuntTriggered: true,
      message: res.ottTriggered ? `${escapeMsg} Terkepung ulang oleh Densus 88!` : escapeMsg,
      state: res.state,
    };
  }

  const msg = `Aksi Sabotase Sel #${cells} berhasil melumpuhkan logistik target (+${fmtIdr(payout)} Dana Gelap, Heat +${heatGain}%). Waspadai kontak tembak pasukan khusus!`;
  const nextLogs = [
    mkLog(state.age, year, 'kriminal', msg, `+${fmtIdr(payout)} Gelap · Heat +${heatGain}%`, rng),
    ...state.logs,
  ];
  const nextState: CharacterState = {
    ...state,
    dirtyCashIdr: (state.dirtyCashIdr ?? 0) + payout,
    reputation: clamp(state.reputation - 8),
  };

  const res = applyHeatAndMaybeOtt(
    nextState,
    heatGain,
    3,
    'Sabotase Terorisme & Perusakan Objek Vital',
    'Penyidik kontra-teror menemukan sidik jari komando sel sabotase.',
    nextLogs,
    rng
  );
  return {
    ok: true,
    ottTriggered: res.ottTriggered,
    manhuntTriggered: false,
    message: res.ottTriggered ? `${msg} Densus 88 melakukan penyergapan!` : msg,
    state: res.state,
  };
}

// ============================================================================
// TIER 4: MAKAR & KUDETA (3-STAGE COUP)
// ============================================================================

export function getCommanderAllianceCount(state: CharacterState): number {
  const highClosenessRivals = (state.rivals ?? []).filter((r) => r.closeness > 85).length;
  return highClosenessRivals + (state.eliteLoyalists ?? 0);
}

export function recruitEliteLoyalist(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; ottTriggered: boolean; message: string } {
  if (!state.alive || state.prisonState || state.pendingTrial) {
    return { state, ok: false, ottTriggered: false, message: 'Aksi tidak tersedia.' };
  }
  const eligibleBase =
    (state.rankOrder >= 17 && state.track !== 'SIPIL' && state.track !== 'PENSIUN') ||
    (state.syndicateSize ?? 0) >= 3 ||
    (state.terrorCellsCount ?? 0) >= 2;
  if (!eligibleBase) {
    return {
      state,
      ok: false,
      ottTriggered: false,
      message: 'Butuh pangkat minimal Kolonel / Brigjen (atau pemimpin Kartel Skala 3+) untuk menggalang relasi komandan > 85%.',
    };
  }
  const cost = 150_000_000;
  if (state.cashIdr < cost) {
    return { state, ok: false, ottTriggered: false, message: `Penggalangan komandan loyalis butuh dana bersih ${fmtIdr(cost)}.` };
  }
  const nextCount = (state.eliteLoyalists ?? 0) + 1;
  const totalAlliances = getCommanderAllianceCount({ ...state, eliteLoyalists: nextCount });
  const heatGain = 12;
  const year = state.birthYear + state.age;
  const msg = `Mengamankan sumpah setia Komandan Loyalis (>85% loyalitas · Total ${totalAlliances}/3, Biaya ${fmtIdr(cost)}, Heat +${heatGain}%).`;
  const nextLogs = [
    mkLog(state.age, year, 'kriminal', msg, `Komandan Loyalis ${totalAlliances} · Heat +${heatGain}%`, rng),
    ...state.logs,
  ];
  const primed = recordCashLedgerTransaction(
    { ...state, eliteLoyalists: nextCount },
    {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Penggalangan Komandan Loyalis',
      deltaCashIdr: -cost,
      note: 'Dana taktis penggalangan komandan loyalis',
    }
  );
  const res = applyHeatAndMaybeOtt(
    primed,
    heatGain,
    4,
    'Permufakatan Jahat & Penggalangan Komandan Bersenjata',
    'Intelijen mendeteksi pertemuan rahasia penggalangan komandan & tokoh garis keras.',
    nextLogs,
    rng
  );
  return {
    ok: true,
    ottTriggered: res.ottTriggered,
    message: res.ottTriggered ? `${msg} OTT Terpicu!` : msg,
    state: res.state,
  };
}

export interface CoupEligibility {
  eligible: boolean;
  reasons: string[];
  hasLeaderRankOrNetwork: boolean;
  hasWarChest: boolean;
  hasLoyalists: boolean;
  commanderCount: number;
}

export function checkCoupEligibility(state: CharacterState): CoupEligibility {
  const isKolonelOrPati =
    state.rankOrder >= 17 && state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const isMajorUnderground =
    (state.syndicateSize ?? 0) >= 3 || (state.terrorCellsCount ?? 0) >= 2;
  const hasLeaderRankOrNetwork = isKolonelOrPati || isMajorUnderground;
  const hasWarChest = state.cashIdr > COUP_CASH_THRESHOLD_IDR;
  const commanderCount = getCommanderAllianceCount(state);
  const hasLoyalists = commanderCount >= COUP_MIN_ELITE_LOYALISTS;

  const reasons: string[] = [];
  if (!state.alive) reasons.push('Karakter sudah wafat.');
  if (state.prisonState) reasons.push('Sedang berada di dalam penjara.');
  if (state.isJuntaLeader) reasons.push('Sudah berkuasa sebagai Pemimpin Junta.');
  if (!hasLeaderRankOrNetwork) {
    reasons.push('Wajib berpangkat Kolonel / Brigjen+ (atau pemimpin Kartel Skala 3+ / 2+ Sel).');
  }
  if (!hasWarChest) {
    reasons.push(
      `Kas bersih operasi harus lebih dari ${fmtIdr(COUP_CASH_THRESHOLD_IDR)} (saat ini ${fmtIdr(state.cashIdr)}).`
    );
  }
  if (!hasLoyalists) {
    reasons.push(
      `Membutuhkan minimal ${COUP_MIN_ELITE_LOYALISTS} relasi komandan (>85%) / loyalis elite (saat ini ${commanderCount}/3).`
    );
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    hasLeaderRankOrNetwork,
    hasWarChest,
    hasLoyalists,
    commanderCount,
  };
}

export interface CoupStageSpec {
  stageNumber: 1 | 2 | 3;
  title: string;
  briefing: string;
  choices: {
    id: string;
    label: string;
    oddsMod: number; // additive % (-5..+8)
    desc: string;
  }[];
}

export const COUP_STAGES: CoupStageSpec[] = [
  {
    stageNumber: 1,
    title: 'Tahap 1: Penggalangan Pasukan',
    briefing: 'Kumpulkan garnisun bersenjata dan komandan garis keras sebelum fajar menyingsing.',
    choices: [
      {
        id: 'c_garnisun_diam',
        label: 'Mobilisasi Batalyon Loyalis secara Senyap',
        oddsMod: 4,
        desc: 'Pergerakan malam hari meminimalkan deteksi dini (+4% peluang).',
      },
      {
        id: 'c_suap_komandan',
        label: 'Buka Brankas Logistik untuk Komandan Lapangan',
        oddsMod: 6,
        desc: 'Komitmen senjata penuh dengan dana besar (+6% peluang).',
      },
    ],
  },
  {
    stageNumber: 2,
    title: 'Tahap 2: Penguasaan Objek Vital',
    briefing: 'Rebut stasiun penyiaran nasional, pusat komunikasi, dan akses Istana dalam 90 menit.',
    choices: [
      {
        id: 'c_blitz_komunikasi',
        label: 'Putus Jaringan Komunikasi & Kuasai Pusat Komando',
        oddsMod: 5,
        desc: 'Melumpuhkan koordinasi balasan markas pusat (+5% peluang).',
      },
      {
        id: 'c_kepung_istana',
        label: 'Pengepungan Langsung Kompleks Pemerintahan',
        oddsMod: 2,
        desc: 'Tekanan psikologis tinggi namun rawan bentrok garnisun (+2% peluang).',
      },
    ],
  },
  {
    stageNumber: 3,
    title: 'Tahap 3: Penentuan Hasil & Dekrit',
    briefing: 'Pasukan pengawal negara bersiap melakukan serangan balik. Ambil langkah penentu!',
    choices: [
      {
        id: 'c_dekrit_darurat',
        label: 'Bacakan Dekrit Junta & Klaim Komando Tertinggi',
        oddsMod: 4,
        desc: 'Langkah ultimatum terakhir untuk mematahkan loyalitas pengawal (+4% peluang).',
      },
      {
        id: 'c_negosiasi_paksa',
        label: 'Ultimatum Penyerahan Kekuasaan Terkendali',
        oddsMod: 3,
        desc: 'Mengajak komandan netral membelot di detik terakhir (+3% peluang).',
      },
    ],
  },
];

export function computeCoupSuccessProbability(
  state: CharacterState,
  chosenChoiceIds: string[]
): number {
  let stageBonus = 0;
  for (const s of COUP_STAGES) {
    const pick = s.choices.find((c) => chosenChoiceIds.includes(c.id));
    if (pick) stageBonus += pick.oddsMod;
  }
  const loyalBonus = Math.min(8, Math.max(0, (state.eliteLoyalists ?? 0) - 3) * 2);
  const meritOrRankBonus =
    state.rankOrder >= 18 ? 6 : state.rankOrder >= 15 ? 3 : 0;
  const rawPct = 14 + stageBonus + loyalBonus + meritOrRankBonus;
  // Intentionally small success window (max ~38%)
  return Math.min(0.38, Math.max(0.12, Number((rawPct / 100).toFixed(2))));
}

export function executeCoupAttempt(
  state: CharacterState,
  chosenChoiceIds: string[],
  rng: () => number = Math.random
): {
  state: CharacterState;
  ok: boolean;
  success: boolean;
  successProbPct: number;
  message: string;
} {
  const elig = checkCoupEligibility(state);
  if (!elig.eligible) {
    return {
      state,
      ok: false,
      success: false,
      successProbPct: 0,
      message: elig.reasons[0] ?? 'Belum memenuhi syarat kudeta.',
    };
  }

  const prob = computeCoupSuccessProbability(state, chosenChoiceIds);
  const probPct = Math.round(prob * 100);
  const year = state.birthYear + state.age;
  const warCost = 2_500_000_000;
  const roll = rng();

  if (roll < prob) {
    const nextTraits = Array.from(new Set([...(state.traits ?? []), 'Pemimpin Junta']));
    const msg = `KUDETA BERHASIL (Peluang ${probPct}%)! Penggalangan pasukan dan penguasaan objek vital sukses total. Kamu resmi memproklamasikan diri sebagai PEMIMPIN JUNTA!`;
    const ledgered = recordCashLedgerTransaction(
      {
        ...state,
        isJuntaLeader: true,
        appointment: 'Pemimpin Junta Militer',
        heat: 0,
        reputation: 95,
        traits: nextTraits,
        criminalRecordTier: 4,
        logs: [
          mkLog(state.age, year, 'kriminal', msg, 'PEMIMPIN JUNTA', rng),
          ...state.logs,
        ],
      },
      {
        category: 'SHADOW',
        fromAccount: 'Kas Pribadi',
        toAccount: 'Operasi Kudeta Militer',
        deltaCashIdr: -warCost,
        note: 'Pendanaan operasi kudeta berhasil',
      }
    );
    return {
      ok: true,
      success: true,
      successProbPct: probPct,
      message: msg,
      state: ledgered,
    };
  }

  // Failed coup -> immediate capture & POM TNI Makar trial!
  const failMsg = `KUDETA GAGAL TOTAL (Peluang ${probPct}%)! Pasukan pengawal negara mematahkan kepungan objek vital. Kamu langsung diringkus atas tuduhan MAKAR & KUDETA BERDARAH!`;
  const failedState = recordCashLedgerTransaction(
    {
      ...state,
      heat: 100,
      criminalRecordTier: 4,
      reputation: clamp(state.reputation - 40),
    },
    {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Operasi Kudeta Gagal',
      deltaCashIdr: -warCost,
      note: 'Pendanaan operasi kudeta gagal',
    }
  );

  return {
    ok: true,
    success: false,
    successProbPct: probPct,
    message: failMsg,
    state: {
      ...failedState,
      pendingTrial: createPendingTrial(
        failedState,
        'POM TNI',
        4,
        'Makar & Percobaan Kudeta Bersenjata terhadap Negara',
        'Memimpin penggalangan pasukan bersenjata untuk menggulingkan pemerintahan sah melalui penguasaan objek vital.'
      ),
      logs: [
        mkLog(state.age, year, 'hukum', failMsg, 'MAKAR GAGAL · DITANGKAP', rng),
        ...failedState.logs,
      ],
    },
  };
}

// ============================================================================
// SISTEM PENYERGAPAN (OTT), MAHKAMAH, PENJARA & VONIS HUKUMAN MATI
// ============================================================================

export function resolveAmbushAction(
  state: CharacterState,
  action: AmbushActionId,
  rng: () => number = Math.random
): {
  state: CharacterState;
  ok: boolean;
  escaped?: boolean;
  died?: boolean;
  message: string;
} {
  const trial = state.pendingTrial;
  if (!trial || !state.alive) {
    return { state, ok: false, message: 'Tidak ada penyergapan aktif.' };
  }
  const year = state.birthYear + state.age;

  if (action === 'surrender') {
    const msg = `Kamu menyerahkan diri secara kooperatif kepada tim ${trial.agency} dan dibawa menuju Mahkamah Persidangan.`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        pendingTrial: {
          ...trial,
          phase: 'TRIAL',
          ambushOutcomeNote: msg,
        },
        logs: [mkLog(state.age, year, 'hukum', msg, 'Menyerah · Sidang', rng), ...state.logs],
      },
    };
  }

  if (action === 'burn_evidence') {
    const checkOdds = Math.min(0.85, 0.25 + state.stats.intellect * 0.0055);
    const success = rng() < checkOdds;
    if (success) {
      const reducedTier = Math.max(1, trial.crimeTier - 1) as CrimeTier;
      const reducedHeat = Math.max(55, trial.evidenceHeat - 35);
      const msg = `UJI CERDAS BERHASIL! Sebelum pintu didobrak ${trial.agency}, kamu memusnahkan dokumen & server utama. Berat dakwaan turun menjadi Tingkat ${reducedTier} saat menghadapi Mahkamah!`;
      return {
        ok: true,
        message: msg,
        state: {
          ...state,
          pendingTrial: {
            ...trial,
            crimeTier: reducedTier,
            evidenceHeat: reducedHeat,
            evidenceBurned: true,
            phase: 'TRIAL',
            ambushOutcomeNote: msg,
          },
          logs: [mkLog(state.age, year, 'hukum', msg, 'Bukti Terbakar · Sidang', rng), ...state.logs],
        },
      };
    }

    const failMsg = `UJI CERDAS GAGAL! Petugas ${trial.agency} keburu menyita brankas berkas. Upaya perintangan penyidikan dicatat di berita acara Mahkamah.`;
    return {
      ok: true,
      message: failMsg,
      state: {
        ...state,
        pendingTrial: {
          ...trial,
          evidenceHeat: 100,
          phase: 'TRIAL',
          ambushOutcomeNote: failMsg,
        },
        logs: [mkLog(state.age, year, 'hukum', failMsg, 'Gagal Bakar Bukti', rng), ...state.logs],
      },
    };
  }

  // resist_armed: gunfight!
  const roll = rng();
  if (roll < 0.28) {
    const deathMsg = `BAKU TEMBAK PENYERGAPAN! Kamu melawan secara bersenjata dan tewas di tempat diterjang tim taktis ${trial.agency}.`;
    return {
      ok: true,
      died: true,
      message: deathMsg,
      state: {
        ...state,
        alive: false,
        causeOfDeath: `Tewas di tempat saat melawan bersenjata dalam penyergapan ${trial.agency}.`,
        stats: { ...state.stats, health: 0 },
        logs: [mkLog(state.age, year, 'hukum', deathMsg, 'Tewas Penyergapan', rng), ...state.logs],
      },
    };
  }

  if (roll < 0.62) {
    const nextTraits = Array.from(new Set([...(state.traits ?? []), 'Buronan DPO']));
    const escMsg = `LOLOS DARI PENYERGAPAN! Setelah kontak tembak sengit dengan ${trial.agency}, kamu meloloskan diri dan resmi berstatus BURONAN DPO NEGARA (Heat 85%).`;
    return {
      ok: true,
      escaped: true,
      message: escMsg,
      state: {
        ...state,
        pendingTrial: null,
        heat: 85,
        appointment: 'Buronan (DPO Negara)',
        traits: nextTraits,
        stats: {
          ...state.stats,
          health: clamp(state.stats.health - 15, 10, 100),
        },
        logs: [mkLog(state.age, year, 'kriminal', escMsg, 'Kabur · DPO', rng), ...state.logs],
      },
    };
  }

  const capMsg = `TERLUKA & TERTANGKAP! Peluru aparat ${trial.agency} melumpuhkanmu saat baku tembak. Kamu diseret ke Mahkamah dengan luka tembak (Kesehatan -24).`;
  return {
    ok: true,
    message: capMsg,
    state: {
      ...state,
      stats: {
        ...state.stats,
        health: clamp(state.stats.health - 24, 10, 100),
      },
      pendingTrial: {
        ...trial,
        phase: 'TRIAL',
        ambushOutcomeNote: capMsg,
      },
      logs: [mkLog(state.age, year, 'hukum', capMsg, 'Tertangkap Luka · Sidang', rng), ...state.logs],
    },
  };
}

export function resolveTrialDefense(
  state: CharacterState,
  defense: TrialDefenseId,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const trial = state.pendingTrial;
  if (!trial) {
    return { state, ok: false, message: 'Tidak ada persidangan aktif.' };
  }
  if (trial.verdict) {
    return { state, ok: false, message: 'Vonis hakim sudah dibacakan.' };
  }

  let nextState = state;
  let syndicateSize = state.syndicateSize ?? 0;
  let syndicateLoyalty = state.syndicateLoyalty ?? 50;
  let terrorCellsCount = state.terrorCellsCount ?? 0;
  let reputation = state.reputation;
  const year = state.birthYear + state.age;
  let defenseNote = '';

  if (defense === 'lawyer') {
    const fee = LAWYER_FEE_BY_TIER[trial.crimeTier];
    if (nextState.cashIdr < fee) {
      return {
        state,
        ok: false,
        message: `Menyewa tim pengacara papan atas membutuhkan biaya ${fmtIdr(fee)}.`,
      };
    }
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Biaya Tim Pengacara Pidana',
      deltaCashIdr: -fee,
      note: `Sewa tim pengacara elite (${trial.agency})`,
    });
    defenseNote = `Tim pengacara elite (${fmtIdr(fee)}) membantah pasal pemberatan.`;
  } else if (defense === 'whistleblower') {
    syndicateSize = 0;
    syndicateLoyalty = 0;
    terrorCellsCount = 0;
    reputation = clamp(reputation - 20);
    defenseNote =
      'Menjadi Justice Collaborator: Membongkar seluruh jaringan sindikat & sel rekan demi pemotongan hukuman drastis (Waspadai pembalasan di dalam sel!).';
  } else {
    defenseNote = 'Mengakui seluruh perbuatan di hadapan majelis hakim.';
  }

  // Determine verdict tier based on crimeTier + defense mitigation
  let verdictType: VerdictType = 'PRISON_TERM';
  let years = 5;
  let assetConfiscated = false;

  if (trial.crimeTier === 4) {
    // Makar gagal -> default DEATH_PENALTY; Justice Collaborator / elite lawyer can commute to LIFE_SENTENCE
    if (defense === 'whistleblower' && rng() < 0.45) {
      verdictType = 'LIFE_SENTENCE';
      years = 99;
      assetConfiscated = true;
    } else if (defense === 'lawyer' && rng() < 0.3) {
      verdictType = 'LIFE_SENTENCE';
      years = 99;
      assetConfiscated = true;
    } else {
      verdictType = 'DEATH_PENALTY';
      years = 0;
      assetConfiscated = true;
    }
  } else if (trial.crimeTier === 3) {
    // Terorisme berat -> Death Penalty or Life Sentence, mitigated by defense
    if (defense === 'whistleblower') {
      verdictType = rng() < 0.72 ? 'PRISON_TERM' : 'LIFE_SENTENCE';
      years = verdictType === 'PRISON_TERM' ? 6 + Math.floor(rng() * 4) : 99;
      assetConfiscated = verdictType === 'LIFE_SENTENCE';
    } else if (defense === 'lawyer') {
      verdictType = rng() < 0.5 ? 'LIFE_SENTENCE' : 'DEATH_PENALTY';
      years = verdictType === 'LIFE_SENTENCE' ? 99 : 0;
      assetConfiscated = true;
    } else {
      verdictType = rng() < 0.55 ? 'DEATH_PENALTY' : 'LIFE_SENTENCE';
      years = verdictType === 'LIFE_SENTENCE' ? 99 : 0;
      assetConfiscated = true;
    }
  } else if (trial.crimeTier === 2) {
    // Sindikat & Kartel -> 3-15 thn atau Seumur Hidup
    if (defense === 'lawyer') {
      verdictType = 'PRISON_TERM';
      years = 4 + Math.floor(rng() * 4); // 4..7
    } else if (defense === 'whistleblower') {
      verdictType = 'PRISON_TERM';
      years = 3 + Math.floor(rng() * 3); // 3..5 (drastically reduced)
    } else {
      const lifeRoll = rng();
      if (lifeRoll < 0.35) {
        verdictType = 'LIFE_SENTENCE';
        years = 99;
        assetConfiscated = true;
      } else {
        verdictType = 'PRISON_TERM';
        years = 9 + Math.floor(rng() * 7); // 9..15
      }
    }
  } else {
    // Tier 1: Buzzer / Korupsi -> 3-10 thn
    if (defense === 'lawyer') {
      verdictType = 'PRISON_TERM';
      years = 3 + Math.floor(rng() * 3); // 3..5
    } else if (defense === 'whistleblower') {
      verdictType = 'PRISON_TERM';
      years = 2 + Math.floor(rng() * 2); // 2..3
    } else {
      verdictType = 'PRISON_TERM';
      years = 5 + Math.floor(rng() * 6); // 5..10
    }
  }

  const wasTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const verdictLabel =
    verdictType === 'DEATH_PENALTY'
      ? 'VONIS HUKUMAN MATI (REGU TEMBAK)'
      : verdictType === 'LIFE_SENTENCE'
      ? 'PENJARA SEUMUR HIDUP (SEL ISOLASI + PENYITAAN ASET)'
      : `PENJARA ${years} TAHUN${wasTni ? ' + PTDH' : ''}`;

  const verdict: TrialVerdict = {
    type: verdictType,
    years,
    assetConfiscated,
    ptdhApplied: wasTni || Boolean(state.ptdh),
    clemencyYearsLeft: verdictType === 'DEATH_PENALTY' ? 1 : undefined,
    summary: `${defenseNote} Majelis Hakim (${trial.agency}) menjatuhkan vonis: ${verdictLabel}.`,
  };

  return {
    ok: true,
    message: verdict.summary,
    state: {
      ...nextState,
      reputation,
      syndicateSize,
      syndicateJoined: syndicateSize > 0,
      syndicateLoyalty,
      terrorCellsCount,
      terrorCellJoined: terrorCellsCount > 0,
      pendingTrial: {
        ...trial,
        phase: verdictType === 'DEATH_PENALTY' ? 'DEATH_ROW_CLEMENCY' : 'TRIAL',
        defenseChosen: defense,
        verdict,
      },
      logs: [
        mkLog(state.age, year, 'hukum', verdict.summary, verdictLabel, rng),
        ...state.logs,
      ],
    },
  };
}

export function confirmPrisonVerdict(
  state: CharacterState,
  rng: () => number = Math.random
): {
  state: CharacterState;
  ok: boolean;
  executedImmediately?: boolean;
  verdictType?: VerdictType;
  message: string;
} {
  const trial = state.pendingTrial;
  const verdict = trial?.verdict;
  if (!trial || !verdict) {
    return { state, ok: false, message: 'Belum ada vonis yang dijatuhkan.' };
  }
  if (verdict.type === 'DEATH_PENALTY') {
    return {
      state,
      ok: false,
      message: 'Vonis Hukuman Mati harus diproses lewat Grasi atau Surat Wasiat Terakhir.',
    };
  }

  const year = state.birthYear + state.age;
  const isTniBefore = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const nextTraits = new Set(state.traits ?? []);
  if (isTniBefore || state.ptdh) {
    nextTraits.add('PTDH');
  }
  if (verdict.type === 'LIFE_SENTENCE') {
    nextTraits.add('Narapidana Seumur Hidup');
  }

  const facilityName =
    verdict.type === 'LIFE_SENTENCE'
      ? 'Lapas Super Maximum Nusakambangan (Sel Isolasi)'
      : trial.agency === 'POM TNI'
      ? 'Lembaga Pemasyarakatan Militer (Lemasmil)'
      : 'Lapas Kelas I Sukamiskin / Cipinang';

  const prisonState: PrisonState = {
    facilityName,
    yearsRemaining: verdict.years,
    totalSentenceYears: verdict.years,
    isLifeSentence: verdict.type === 'LIFE_SENTENCE',
    inmateNetworkLevel: 0,
    escapeAttempts: 0,
    remissionRequestedThisYear: false,
    isJusticeCollaboratorTarget: trial.defenseChosen === 'whistleblower',
  };

  const msg =
    verdict.type === 'LIFE_SENTENCE'
      ? `Dieksekusi menuju ${facilityName}. Seluruh kas & aset pribadi resmi DISITA NEGARA!`
      : `Masuk ${facilityName} menjalani vonis ${verdict.years} tahun penjara${isTniBefore ? ' (Resmi PTDH dari dinas TNI)' : ''}.`;

  let nextVerdictState: CharacterState = {
    ...state,
    ptdh: isTniBefore || Boolean(state.ptdh),
    track: 'SIPIL',
    rankOrder: -1,
    appointment:
      verdict.type === 'LIFE_SENTENCE' ? 'Tahanan Sel Isolasi' : 'Narapidana',
    activeDeployment: null,
    heat: 0,
    skckClean: false,
    dirtyCashIdr: verdict.assetConfiscated ? 0 : (state.dirtyCashIdr ?? 0),
    investmentsIdr: verdict.assetConfiscated ? 0 : state.investmentsIdr,
    assets: verdict.assetConfiscated ? [] : state.assets,
    traits: Array.from(nextTraits),
    pendingTrial: null,
    prisonState,
    logs: [
      mkLog(
        state.age,
        year,
        'hukum',
        msg,
        verdict.type === 'LIFE_SENTENCE' ? 'Seumur Hidup · Aset Disita' : `Vonis ${verdict.years} Thn`,
        rng
      ),
      ...state.logs,
    ],
  };

  if (verdict.assetConfiscated && state.cashIdr > 0) {
    nextVerdictState = recordCashLedgerTransaction(nextVerdictState, {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Penyitaan Kas Negara (Vonis Pengadilan)',
      deltaCashIdr: -state.cashIdr,
      note: 'Penyitaan kas akibat putusan pengadilan',
    });
  }

  return {
    ok: true,
    executedImmediately: false,
    verdictType: verdict.type,
    message: msg,
    state: nextVerdictState,
  };
}

export function handleDeathPenaltyAction(
  state: CharacterState,
  action: 'request_clemency' | 'execute_verdict',
  lastWillText = '',
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; clemencyGranted?: boolean; message: string } {
  const trial = state.pendingTrial;
  const verdict = trial?.verdict;
  if (!trial || !verdict || verdict.type !== 'DEATH_PENALTY') {
    return { state, ok: false, message: 'Tidak ada vonis hukuman mati aktif.' };
  }

  const year = state.birthYear + state.age;

  if (action === 'request_clemency') {
    if (verdict.clemencyRequested) {
      return { state, ok: false, message: 'Pengajuan grasi sudah pernah diputuskan.' };
    }
    const clemencyOdds =
      (trial.crimeTier === 3 ? 0.22 : 0.14) +
      (trial.defenseChosen === 'whistleblower' ? 0.08 : 0) +
      (state.medals.length >= 2 ? 0.06 : 0);
    const granted = rng() < clemencyOdds;

    if (granted) {
      const msg =
        'GRASI DIKABULKAN! Setelah 1 tahun penantian di sel mati, hukuman diringankan menjadi Penjara Seumur Hidup di Sel Isolasi dengan penyitaan seluruh aset.';
      const nextVerdict: TrialVerdict = {
        ...verdict,
        type: 'LIFE_SENTENCE',
        years: 99,
        assetConfiscated: true,
        clemencyRequested: true,
        clemencyGranted: true,
        clemencyYearsLeft: 0,
        summary: msg,
      };
      return {
        ok: true,
        clemencyGranted: true,
        message: msg,
        state: {
          ...state,
          pendingTrial: { ...trial, phase: 'TRIAL', verdict: nextVerdict },
          logs: [mkLog(state.age, year, 'hukum', msg, 'Grasi Dikabulkan', rng), ...state.logs],
        },
      };
    }

    const rejectMsg =
      'PERMOHONAN GRASI DITOLAK PRESIDEN! Masa tunggu 1 tahun berakhir. Regu Tembak telah bersiap — tuliskan Surat Wasiat Terakhir untuk anakmu.';
    return {
      ok: true,
      clemencyGranted: false,
      message: rejectMsg,
      state: {
        ...state,
        pendingTrial: {
          ...trial,
          phase: 'FIRING_SQUAD',
          verdict: {
            ...verdict,
            clemencyRequested: true,
            clemencyGranted: false,
            clemencyYearsLeft: 0,
          },
        },
        logs: [mkLog(state.age, year, 'hukum', rejectMsg, 'Grasi Ditolak', rng), ...state.logs],
      },
    };
  }

  // execute_verdict -> Firing squad death!
  const cleanedWill = lastWillText.trim();
  const willSnippet = cleanedWill
    ? ` Surat Wasiat Terakhir: "${cleanedWill}"`
    : ' Tanpa meninggalkan surat wasiat tertulis.';
  const execMsg = `EKSEKUSI REGU TEMBAK: ${state.firstName} ${state.familyName} dieksekusi di tiang tembak atas dakwaan ${trial.chargeTitle}.${willSnippet}`;

  let deadState: CharacterState = {
    ...state,
    alive: false,
    ptdh: true,
    track: 'SIPIL',
    rankOrder: -1,
    dirtyCashIdr: 0,
    investmentsIdr: 0,
    assets: [],
    stats: { ...state.stats, health: 0 },
    lastWillText: cleanedWill || undefined,
    causeOfDeath: `Dieksekusi Regu Tembak atas vonis ${trial.chargeTitle}.`,
    pendingTrial: {
      ...trial,
      phase: 'FIRING_SQUAD',
      verdict: { ...verdict, lastWill: cleanedWill || undefined },
    },
    logs: [mkLog(state.age, year, 'hukum', execMsg, 'Hukuman Mati', rng), ...state.logs],
  };

  if (state.cashIdr > 0) {
    deadState = recordCashLedgerTransaction(deadState, {
      category: 'SHADOW',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Penyitaan Kas Negara (Eksekusi Vonis)',
      deltaCashIdr: -state.cashIdr,
      note: 'Penyitaan kas pada eksekusi putusan mati',
    });
  }

  return {
    ok: true,
    message: execMsg,
    state: deadState,
  };
}

export type PrisonActivityId =
  | 'cell_workout'
  | 'inmate_network'
  | 'request_remission'
  | 'attempt_escape';

export function performPrisonActivity(
  state: CharacterState,
  activity: PrisonActivityId,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; escaped?: boolean; died?: boolean; message: string } {
  const prison = state.prisonState;
  if (!state.alive || !prison) {
    return { state, ok: false, message: 'Tidak sedang menjalani masa tahanan.' };
  }
  const year = state.birthYear + state.age;

  // Justice Collaborator retaliation risk inside prison (when interacting in yard / network)
  if (
    prison.isJusticeCollaboratorTarget &&
    activity !== 'attempt_escape' &&
    rng() < 0.16
  ) {
    const assMsg = `PEMBALASAN DI BALIK JERUJI! Sebagai Justice Collaborator yang membongkar sindikat, kamu disergap dan dibunuh oleh pembunuh bayaran di dalam ${prison.facilityName}!`;
    return {
      ok: true,
      died: true,
      message: assMsg,
      state: {
        ...state,
        alive: false,
        causeOfDeath: `Dibunuh di dalam sel ${prison.facilityName} oleh sindikat pembalas (Risiko Justice Collaborator).`,
        stats: { ...state.stats, health: 0 },
        logs: [mkLog(state.age, year, 'hukum', assMsg, 'Dibunuh di Sel', rng), ...state.logs],
      },
    };
  }

  if (activity === 'cell_workout') {
    const nextFit = clamp(state.stats.fitness + 5);
    const nextHealth = clamp(state.stats.health + 3);
    const nextMental = clamp(state.stats.mental + 2);
    const msg = `Olahraga Sel Mandiri (push-up & lari di lapangan blok lapas): Fisik +5, Kesehatan +3, Mental +2.`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        stats: {
          ...state.stats,
          fitness: nextFit,
          health: nextHealth,
          mental: nextMental,
        },
        logs: [mkLog(state.age, year, 'kehidupan', msg, 'Fisik +5 · Mental +2', rng), ...state.logs],
      },
    };
  }

  if (activity === 'inmate_network') {
    if (prison.isLifeSentence && prison.inmateNetworkLevel >= 2) {
      return {
        state,
        ok: false,
        message: 'Akses sel isolasi membatasi perluasan jaringan napi lebih jauh.',
      };
    }
    const nextLvl = prison.inmateNetworkLevel + 1;
    const msg = `Membangun Koneksi Napi & Jaringan Bawah Tanah di dalam Lapas (Level Jaringan ${nextLvl}). Koneksi kartel & loyalis bertambah saat bebas nanti!`;
    return {
      ok: true,
      message: msg,
      state: {
        ...state,
        prisonState: { ...prison, inmateNetworkLevel: nextLvl },
        syndicateSize: Math.min(5, (state.syndicateSize ?? 0) + 1),
        eliteLoyalists: (state.eliteLoyalists ?? 0) + 1,
        stats: { ...state.stats, mental: clamp(state.stats.mental + 3) },
        logs: [mkLog(state.age, year, 'kriminal', msg, `Jaringan Napi Lv.${nextLvl}`, rng), ...state.logs],
      },
    };
  }

  if (activity === 'request_remission') {
    if (prison.isLifeSentence) {
      return {
        state,
        ok: false,
        message: 'Narapidana Seumur Hidup di Sel Isolasi tidak berhak atas remisi tahunan.',
      };
    }
    if (prison.remissionRequestedThisYear) {
      return {
        state,
        ok: false,
        message: 'Pengajuan remisi hanya dapat diajukan 1 kali per tahun.',
      };
    }
    const odds = 0.45 + state.stats.discipline * 0.004;
    if (rng() < odds) {
      const cut = Math.min(prison.yearsRemaining - 1, 1 + Math.floor(rng() * 2));
      const actualCut = Math.max(1, cut);
      const nextRemaining = Math.max(0, prison.yearsRemaining - actualCut);
      if (nextRemaining === 0) {
        const freeMsg = `Pengajuan Remisi disetujui penuh (-${actualCut} thn)! Sisa masa hukuman tuntas, kamu resmi bebas bersyarat dari ${prison.facilityName}.`;
        return {
          ok: true,
          message: freeMsg,
          state: {
            ...state,
            prisonState: null,
            appointment: state.ptdh ? 'Mantan Napi (PTDH)' : 'Mantan Napi',
            logs: [mkLog(state.age, year, 'hukum', freeMsg, 'Bebas Remisi', rng), ...state.logs],
          },
        };
      }
      const msg = `Remisi disetujui! Masa tahanan dipotong ${actualCut} tahun (sisa ${nextRemaining} tahun).`;
      return {
        ok: true,
        message: msg,
        state: {
          ...state,
          prisonState: {
            ...prison,
            yearsRemaining: nextRemaining,
            remissionRequestedThisYear: true,
          },
          logs: [mkLog(state.age, year, 'hukum', msg, `Remisi -${actualCut} Thn`, rng), ...state.logs],
        },
      };
    }

    const denyMsg = 'Permohonan remisi tahun ini ditolak oleh Kanwil Kemenkumham / Oditurat.';
    return {
      ok: true,
      message: denyMsg,
      state: {
        ...state,
        prisonState: { ...prison, remissionRequestedThisYear: true },
        logs: [mkLog(state.age, year, 'hukum', denyMsg, 'Remisi Ditolak', rng), ...state.logs],
      },
    };
  }

  // attempt_escape (high lethal risk!)
  const escapeSkill =
    state.stats.fitness * 0.003 +
    state.stats.intellect * 0.002 +
    prison.inmateNetworkLevel * 0.08;
  const escapeChance = Math.min(
    0.55,
    (prison.isLifeSentence ? 0.14 : 0.24) + escapeSkill
  );
  const roll = rng();

  if (roll < escapeChance) {
    const nextTraits = Array.from(new Set([...(state.traits ?? []), 'DPO Negara']));
    const msg = `PELARIAN BERHASIL! Memanfaatkan celah pergantian sipir dan jaringan napi, kamu kabur dari ${prison.facilityName}! Status: BURONAN DPO NEGARA (Heat 80%).`;
    return {
      ok: true,
      escaped: true,
      message: msg,
      state: {
        ...state,
        prisonState: null,
        heat: 80,
        appointment: 'Buronan (DPO Negara)',
        traits: nextTraits,
        logs: [mkLog(state.age, year, 'kriminal', msg, 'Kabur · DPO Negara', rng), ...state.logs],
      },
    };
  }

  // Failed escape -> risk lethal shot by guards!
  const lethalRoll = rng();
  if (lethalRoll < 0.35 || state.stats.health <= 25) {
    const deathMsg = `PERCOBAAN KABUR GAGAL FATAL! Sirine lapas berbunyi dan tembakan regu jaga menewaskanmu di pagar kawat ${prison.facilityName}.`;
    return {
      ok: true,
      escaped: false,
      died: true,
      message: deathMsg,
      state: {
        ...state,
        alive: false,
        causeOfDeath: `Tewas ditembak sipir saat mencoba kabur dari ${prison.facilityName}.`,
        stats: { ...state.stats, health: 0 },
        logs: [mkLog(state.age, year, 'hukum', deathMsg, 'Tewas Kabur Penjara', rng), ...state.logs],
      },
    };
  }

  const extraYears = prison.isLifeSentence ? 0 : 2;
  const failMsg = prison.isLifeSentence
    ? `Percobaan kabur gagal! Kamu dilumpuhkan petugas, dikembalikan ke sel isolasi dengan luka berat (Kesehatan -24).`
    : `Percobaan kabur gagal! Hukuman ditambah +${extraYears} tahun dan kesehatan menurun (-24).`;
  return {
    ok: true,
    escaped: false,
    died: false,
    message: failMsg,
    state: {
      ...state,
      prisonState: {
        ...prison,
        yearsRemaining: prison.yearsRemaining + extraYears,
        escapeAttempts: prison.escapeAttempts + 1,
      },
      stats: {
        ...state.stats,
        health: clamp(state.stats.health - 24, 5, 100),
        mental: clamp(state.stats.mental - 10),
      },
      logs: [mkLog(state.age, year, 'hukum', failMsg, 'Kabur Gagal', rng), ...state.logs],
    },
  };
}

export function progressPrisonYear(
  state: CharacterState,
  nextAge: number,
  nextYear: number,
  rng: () => number
): {
  prisonState: PrisonState | null;
  released: boolean;
  killedInCell?: boolean;
  appointment: string;
  log: LogEntry;
} {
  const prison = state.prisonState!;

  // Justice Collaborator retaliation inside cell
  if (prison.isJusticeCollaboratorTarget && rng() < 0.18) {
    return {
      prisonState: prison,
      released: false,
      killedInCell: true,
      appointment: 'Wafat di Sel Tahanan',
      log: mkLog(
        nextAge,
        nextYear,
        'hukum',
        `PEMBALASAN SINDIKAT DI PENJARA! Sebagai Justice Collaborator, kamu dihabisi jaringan pembunuh bayaran di dalam ${prison.facilityName}.`,
        'Dibunuh di Sel',
        rng
      ),
    };
  }

  if (prison.isLifeSentence) {
    return {
      prisonState: { ...prison, remissionRequestedThisYear: false },
      released: false,
      appointment: 'Tahanan Sel Isolasi',
      log: mkLog(
        nextAge,
        nextYear,
        'hukum',
        `Menjalani tahun hukuman Seumur Hidup di ${prison.facilityName}. Seluruh kontak luar dibatasi.`,
        'Sel Isolasi',
        rng
      ),
    };
  }

  const rem = prison.yearsRemaining - 1;
  if (rem <= 0) {
    return {
      prisonState: null,
      released: true,
      appointment: state.ptdh ? 'Mantan Napi (PTDH)' : 'Mantan Napi',
      log: mkLog(
        nextAge,
        nextYear,
        'hukum',
        `Masa tahanan ${prison.totalSentenceYears} tahun selesai! Resmi bebas dari ${prison.facilityName}.`,
        'Bebas Penjara',
        rng
      ),
    };
  }

  return {
    prisonState: {
      ...prison,
      yearsRemaining: rem,
      remissionRequestedThisYear: false,
    },
    released: false,
    appointment: 'Narapidana',
    log: mkLog(
      nextAge,
      nextYear,
      'hukum',
      `Menjalani hukuman di ${prison.facilityName} (sisa ${rem} tahun).`,
      `Sisa ${rem} Thn`,
      rng
    ),
  };
}

export function checkAnnualSyndicateBetrayal(
  state: CharacterState,
  nextAge: number,
  nextYear: number,
  rng: () => number
): {
  syndicateLoyalty: number;
  syndicateUnpaidYears: number;
  pendingTrial: PendingTrialState | null;
  heat: number;
  log: LogEntry | null;
} {
  const size = state.syndicateSize ?? 0;
  let loyalty = state.syndicateLoyalty ?? 70;
  let unpaidYears = state.syndicateUnpaidYears ?? 0;
  let heat = getHeatLevel(state);

  if (size <= 0 || state.prisonState || state.pendingTrial || !state.alive) {
    return {
      syndicateLoyalty: loyalty,
      syndicateUnpaidYears: unpaidYears,
      pendingTrial: state.pendingTrial ?? null,
      heat,
      log: null,
    };
  }

  if (!state.syndicateUpkeepPaidThisYear) {
    unpaidYears += 1;
    loyalty = clamp(loyalty - 18);
  } else {
    unpaidYears = 0;
  }

  // Risk whistleblower if unpaid or loyalty < 40
  const baseBetrayalChance =
    unpaidYears >= 2 || loyalty < 25 ? 0.65 : unpaidYears >= 1 || loyalty < 40 ? 0.35 : 0;
  const betrayalChance =
    state.difficulty === 'HARDCORE' ? Math.min(0.95, baseBetrayalChance * 2) : baseBetrayalChance;

  if (betrayalChance > 0 && rng() < betrayalChance) {
    const agency = selectEnforcementAgency(state, 2);
    heat = 100;
    const trial = createPendingTrial(
      { ...state, heat: 100 },
      agency,
      2,
      'Kejahatan Terorganisir & Sindikat Bersenjata (Whistleblower)',
      'Anak buah sindikat yang tidak menerima upah berkhianat menjadi saksi pelapor ke aparat penegak hukum!'
    );
    return {
      syndicateLoyalty: loyalty,
      syndicateUnpaidYears: unpaidYears,
      pendingTrial: trial,
      heat,
      log: mkLog(
        nextAge,
        nextYear,
        'hukum',
        `PENGKHIANATAN ANAK BUAH! Jatah sindikat tak terbayar (Loyalitas ${loyalty}%). Salah satu bawahan menyerahkan diri sebagai saksi pelapor ke ${agency}!`,
        `OTT ${agency} · Whistleblower`,
        rng
      ),
    };
  }

  return {
    syndicateLoyalty: loyalty,
    syndicateUnpaidYears: unpaidYears,
    pendingTrial: null,
    heat,
    log:
      !state.syndicateUpkeepPaidThisYear && size > 0
        ? mkLog(
            nextAge,
            nextYear,
            'kriminal',
            `Anak buah sindikat gelisah karena jatah tahunan belum dibayar (Loyalitas turun ke ${loyalty}%).`,
            `Loyalitas ${loyalty}%`,
            rng
          )
        : null,
  };
}

// ============================================================================
// STIGMA DINASTI & GENERASI PENERUS
// ============================================================================

export function hasSevereCriminalDisgrace(state: CharacterState): boolean {
  if (state.isJuntaLeader) return false; // Successful junta rewrote the regime
  const hadSeverePrison =
    Boolean(state.prisonState?.isLifeSentence) ||
    (state.prisonState?.totalSentenceYears ?? 0) >= 6 ||
    (state.traits ?? []).includes('Narapidana Seumur Hidup');
  const hadExecution =
    state.pendingTrial?.verdict?.type === 'DEATH_PENALTY' ||
    /Regu Tembak/i.test(state.causeOfDeath ?? '');
  const hadPtdhCrime =
    Boolean(state.ptdh) && (state.criminalRecordTier ?? 0) >= 1;
  return hadSeverePrison || hadExecution || hadPtdhCrime;
}

export function buildDisgraceSummary(state: CharacterState): {
  disgraced: boolean;
  scandalSummary?: string;
  verdictLabel?: string;
} {
  if (!hasSevereCriminalDisgrace(state)) {
    return { disgraced: false };
  }
  if (/Regu Tembak/i.test(state.causeOfDeath ?? '')) {
    return {
      disgraced: true,
      verdictLabel: 'Hukuman Mati (Regu Tembak)',
      scandalSummary: `Dieksekusi regu tembak. Aib kelam mencoreng nama keluarga ${state.familyName}.`,
    };
  }
  if (state.prisonState?.isLifeSentence || (state.traits ?? []).includes('Narapidana Seumur Hidup')) {
    return {
      disgraced: true,
      verdictLabel: 'Penjara Seumur Hidup + Sita Aset',
      scandalSummary: `Divonis seumur hidup dengan penyitaan aset. Keturunan mewarisi "Catatan Keluarga Kelam".`,
    };
  }
  return {
    disgraced: true,
    verdictLabel: state.ptdh ? 'PTDH & Vonis Penjara Berat' : 'Vonis Penjara Berat',
    scandalSummary: `Tersandung kasus kriminal berat hingga divonis penjara/PTDH, meninggalkan stigma Litpers bagi penerus.`,
  };
}

export function changeFamilyIdentitySurname(
  state: CharacterState,
  newSurnameRaw: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive || state.prisonState) {
    return { state, ok: false, message: 'Tidak dapat mengganti identitas saat ini.' };
  }
  if (state.age < 17) {
    return { state, ok: false, message: 'Penggantian marga identitas secara hukum baru dapat diajukan mulai usia 17 tahun.' };
  }
  const hasStigma = (state.traits ?? []).includes('Catatan Keluarga Kelam');
  if (!hasStigma) {
    return { state, ok: false, message: 'Tidak ada stigma Catatan Keluarga Kelam yang perlu dihapus.' };
  }
  const cleanSurname = newSurnameRaw.trim().replace(/\s+/g, ' ');
  if (cleanSurname.length < 3 || cleanSurname.length > 24) {
    return { state, ok: false, message: 'Nama marga baru harus 3–24 karakter.' };
  }
  if (cleanSurname.toLowerCase() === state.familyName.toLowerCase()) {
    return { state, ok: false, message: 'Pilih nama marga baru yang berbeda dari marga lama.' };
  }
  if (state.cashIdr < SURNAME_CHANGE_FEE_IDR) {
    return {
      state,
      ok: false,
      message: `Pengurusan ganti akta marga & identitas bersih membutuhkan ${fmtIdr(SURNAME_CHANGE_FEE_IDR)}.`,
    };
  }

  const oldSurname = state.familyName;
  const year = state.birthYear + state.age;
  const nextTraits = (state.traits ?? []).filter((t) => t !== 'Catatan Keluarga Kelam');
  nextTraits.push('Identitas Baru');

  const msg = `Resmi mengganti marga keluarga dari "${oldSurname}" menjadi "${cleanSurname}" (${fmtIdr(SURNAME_CHANGE_FEE_IDR)}). Catatan Keluarga Kelam terhapus dari Litpers!`;
  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      familyName: cleanSurname,
      traits: nextTraits,
      skckClean: true,
      logs: [
        mkLog(state.age, year, 'kehidupan', msg, `Marga Baru: ${cleanSurname}`, rng),
        ...state.logs,
      ],
    },
    {
      category: 'LIVING',
      fromAccount: 'Kas Pribadi',
      toAccount: 'Administrasi Ganti Marga',
      deltaCashIdr: -SURNAME_CHANGE_FEE_IDR,
      note: `Ganti marga keluarga menjadi ${cleanSurname}`,
    }
  );
  return {
    ok: true,
    message: msg,
    state: ledgered,
  };
}

export function inheritUndergroundNetwork(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive || state.prisonState) {
    return { state, ok: false, message: 'Tidak dapat mengaktifkan jaringan saat ini.' };
  }
  if (state.age < 17) {
    return { state, ok: false, message: 'Jaringan bawah tanah warisan baru dapat diambil alih mulai usia 17 tahun.' };
  }
  const legacyLevel = state.inheritedUndergroundLevel ?? 0;
  const hasStigma = (state.traits ?? []).includes('Catatan Keluarga Kelam');
  if (legacyLevel <= 0 && !hasStigma) {
    return { state, ok: false, message: 'Tidak ada jaringan bawah tanah warisan orang tua.' };
  }
  if (state.syndicateJoined) {
    return { state, ok: false, message: 'Kamu sudah mengambil alih kendali jaringan bawah tanah.' };
  }

  const startSyndicate = Math.max(2, Math.min(4, legacyLevel));
  const startLoyalists = Math.max(1, legacyLevel - 1);
  const warChest = 35_000_000 + legacyLevel * 20_000_000;
  const year = state.birthYear + state.age;

  const msg = `Mewarisi jaringan bawah tanah orang tua! Kendali Sindikat Skala ${startSyndicate}/5, ${startLoyalists} Loyalis Elite, dan brankas rahasia ${fmtIdr(warChest)} aktif.`;
  const ledgered = recordCashLedgerTransaction(
    {
      ...state,
      syndicateJoined: true,
      syndicateSize: startSyndicate,
      syndicateLoyalty: 78,
      syndicateUpkeepPaidThisYear: true,
      terrorCellJoined: legacyLevel >= 3 || Boolean(state.terrorCellJoined),
      terrorCellsCount: legacyLevel >= 3 ? Math.max(1, state.terrorCellsCount ?? 0) : (state.terrorCellsCount ?? 0),
      eliteLoyalists: (state.eliteLoyalists ?? 0) + startLoyalists,
      heat: Math.max(state.heat ?? 0, 15),
      logs: [
        mkLog(state.age, year, 'kriminal', msg, `Warisi Kartel ${startSyndicate}/5`, rng),
        ...state.logs,
      ],
    },
    {
      category: 'INHERITANCE',
      fromAccount: 'Brankas Jaringan Warisan',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: warChest,
      note: `Aktivasi warisan brankas jaringan bawah tanah`,
    }
  );
  return {
    ok: true,
    message: msg,
    state: ledgered,
  };
}
