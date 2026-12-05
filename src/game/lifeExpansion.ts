import { recordCashLedgerTransaction } from './economy';
import { clampStat, formatIdr } from './engine';
import { buildRegionState, ensureNationalWorld } from './nation';
import type {
  CharacterState,
  DomicileRegionId,
  HealthProfile,
  InsuranceCategoryId,
  InsurancePolicy,
  PersonalNeedsState,
  PropertyAsset,
  PropertyKindId,
  VehicleAsset,
} from './types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

// ============================================================================
// 1. INSURANCE SYSTEM (WAITING PERIOD, DEDUCTIBLE, ANTI-DUPLICATE CLAIM)
// ============================================================================

export interface InsurancePlanSpec {
  id: string;
  category: InsuranceCategoryId;
  planName: string;
  monthlyPremiumIdr: number;
  coverageLimitIdr: number;
  deductibleIdr: number;
  waitingPeriodDays: number;
  desc: string;
}

export const INSURANCE_PLANS: InsurancePlanSpec[] = [
  {
    id: 'ins_kes_individu',
    category: 'KESEHATAN_INDIVIDU',
    planName: 'BPJS & Asuransi Kesehatan Pribadi',
    monthlyPremiumIdr: 185_000,
    coverageLimitIdr: 25_000_000,
    deductibleIdr: 100_000,
    waitingPeriodDays: 14,
    desc: 'Menanggung biaya pengobatan klinik, rawat inap, dan pemulihan cedera.',
  },
  {
    id: 'ins_kes_keluarga',
    category: 'KESEHATAN_KELUARGA',
    planName: 'Perlindungan Kesehatan Keluarga Utama',
    monthlyPremiumIdr: 420_000,
    coverageLimitIdr: 65_000_000,
    deductibleIdr: 150_000,
    waitingPeriodDays: 14,
    desc: 'Menanggung seluruh anggota keluarga inti hingga Rp 65 Jt/tahun.',
  },
  {
    id: 'ins_properti',
    category: 'ASET_PROPERTI',
    planName: 'Asuransi Kebakaran & Properti',
    monthlyPremiumIdr: 260_000,
    coverageLimitIdr: 250_000_000,
    deductibleIdr: 500_000,
    waitingPeriodDays: 30,
    desc: 'Melindungi portofolio properti dari bencana alam dan kerusakan berat.',
  },
  {
    id: 'ins_kendaraan',
    category: 'KENDARAAN',
    planName: 'Asuransi Kendaraan All-Risk',
    monthlyPremiumIdr: 240_000,
    coverageLimitIdr: 120_000_000,
    deductibleIdr: 350_000,
    waitingPeriodDays: 7,
    desc: 'Menjamin biaya perbaikan kecelakaan dan risiko kehilangan kendaraan.',
  },
  {
    id: 'ins_jiwa',
    category: 'JIWA',
    planName: 'Asuransi Jiwa Warisan Keluarga',
    monthlyPremiumIdr: 310_000,
    coverageLimitIdr: 300_000_000,
    deductibleIdr: 0,
    waitingPeriodDays: 30,
    desc: 'Memberikan santunan tunai besar kepada ahli waris jika terjadi musibah fatal.',
  },
];

export function purchaseInsurancePolicy(
  state: CharacterState,
  planId: string
): { state: CharacterState; ok: boolean; message: string } {
  const spec = INSURANCE_PLANS.find((p) => p.id === planId);
  if (!spec) return { state, ok: false, message: 'Paket asuransi tidak ditemukan.' };
  const existing = state.insurancePolicies ?? [];
  if (existing.some((p) => p.category === spec.category && p.active)) {
    return { state, ok: false, message: `Sudah memiliki polis aktif kategori ${spec.planName}.` };
  }
  if (state.cashIdr < spec.monthlyPremiumIdr) {
    return { state, ok: false, message: `Kas kurang untuk premi perdana (${formatIdr(spec.monthlyPremiumIdr)}).` };
  }

  const day = state.simClock?.totalDaysElapsed ?? 0;
  const nextState = recordCashLedgerTransaction(state, {
    category: 'HEALTH',
    fromAccount: 'Kas Pribadi',
    toAccount: spec.planName,
    deltaCashIdr: -spec.monthlyPremiumIdr,
    note: `Aktivasi polis ${spec.planName} (Premi perdana)`,
  });

  const policy: InsurancePolicy = {
    id: `pol_${spec.id}_${day}`,
    category: spec.category,
    planName: spec.planName,
    monthlyPremiumIdr: spec.monthlyPremiumIdr,
    coverageLimitIdr: spec.coverageLimitIdr,
    deductibleIdr: spec.deductibleIdr,
    waitingPeriodDays: spec.waitingPeriodDays,
    startDay: day,
    renewalDay: day + 365,
    active: true,
    beneficiaryName: state.family.find((f) => f.alive)?.name ?? `${state.firstName} ${state.familyName}`,
    claimedTotalIdr: 0,
    claimedIncidentIds: [],
  };

  return {
    ok: true,
    message: `Polis ${spec.planName} aktif! Masa tunggu klaim ${spec.waitingPeriodDays} hari.`,
    state: {
      ...nextState,
      insurancePolicies: [policy, ...existing],
    },
  };
}

export function toggleInsurancePolicy(
  state: CharacterState,
  policyId: string
): { state: CharacterState; ok: boolean; message: string } {
  const existing = state.insurancePolicies ?? [];
  const pol = existing.find((p) => p.id === policyId);
  if (!pol) return { state, ok: false, message: 'Polis tidak ditemukan.' };
  const nextActive = !pol.active;
  return {
    ok: true,
    message: nextActive ? `Polis ${pol.planName} diaktifkan kembali.` : `Polis ${pol.planName} dihentikan.`,
    state: {
      ...state,
      insurancePolicies: existing.map((p) => (p.id === policyId ? { ...p, active: nextActive } : p)),
    },
  };
}

export function fileInsuranceClaim(
  state: CharacterState,
  policyId: string,
  incidentId: string,
  grossLossIdr: number
): { state: CharacterState; ok: boolean; paidIdr: number; message: string } {
  const policies = state.insurancePolicies ?? [];
  const pol = policies.find((p) => p.id === policyId);
  if (!pol || !pol.active) return { state, ok: false, paidIdr: 0, message: 'Polis tidak aktif.' };

  const day = state.simClock?.totalDaysElapsed ?? 0;
  if (day < pol.startDay + pol.waitingPeriodDays) {
    const left = pol.startDay + pol.waitingPeriodDays - day;
    return { state, ok: false, paidIdr: 0, message: `Klaim ditolak: masih dalam masa tunggu (${left} hari tersisa).` };
  }
  if (pol.claimedIncidentIds.includes(incidentId)) {
    return { state, ok: false, paidIdr: 0, message: 'Klaim ditolak: insiden ini sudah pernah diklaim (anti-duplikat).' };
  }

  const remainingLimit = Math.max(0, pol.coverageLimitIdr - pol.claimedTotalIdr);
  const netClaimable = Math.max(0, Math.round(grossLossIdr) - pol.deductibleIdr);
  const paidIdr = Math.min(remainingLimit, netClaimable);
  if (paidIdr <= 0) {
    return { state, ok: false, paidIdr: 0, message: 'Nilai klaim tidak melebihi risiko sendiri (deductible) atau plafon habis.' };
  }

  const nextState = recordCashLedgerTransaction(state, {
    category: 'HEALTH',
    fromAccount: `Klaim ${pol.planName}`,
    toAccount: 'Kas Pribadi',
    deltaCashIdr: paidIdr,
    note: `Pencairan klaim asuransi (${incidentId})`,
  });

  return {
    ok: true,
    paidIdr,
    message: `Klaim asuransi cair sebesar ${formatIdr(paidIdr)} (Deductible ${formatIdr(pol.deductibleIdr)}).`,
    state: {
      ...nextState,
      insurancePolicies: policies.map((p) =>
        p.id === policyId
          ? {
              ...p,
              claimedTotalIdr: p.claimedTotalIdr + paidIdr,
              lastClaimDay: day,
              claimedIncidentIds: [...p.claimedIncidentIds, incidentId],
            }
          : p
      ),
    },
  };
}

export function fileEligiblePolicyClaim(
  state: CharacterState,
  policyId: string
): { state: CharacterState; ok: boolean; paidIdr: number; message: string } {
  const policies = state.insurancePolicies ?? [];
  const pol = policies.find((p) => p.id === policyId);
  if (!pol || !pol.active) {
    return { state, ok: false, paidIdr: 0, message: 'Polis tidak ditemukan atau sedang nonaktif.' };
  }

  const day = state.simClock?.totalDaysElapsed ?? 0;
  if (day < pol.startDay + pol.waitingPeriodDays) {
    const left = pol.startDay + pol.waitingPeriodDays - day;
    return {
      state,
      ok: false,
      paidIdr: 0,
      message: `Klaim belum dibuka: masih dalam masa tunggu (${left} hari lagi).`,
    };
  }

  if (pol.category === 'JIWA') {
    return {
      state,
      ok: false,
      paidIdr: 0,
      message: 'Polis Asuransi Jiwa dicairkan otomatis sebagai santunan warisan ahli waris.',
    };
  }

  if (pol.category === 'KESEHATAN_INDIVIDU' || pol.category === 'KESEHATAN_KELUARGA') {
    const hp = ensureHealthProfile(state);
    const hasHealthNeed = hp.injuryStatus !== 'SEHAT' || state.stats.health < 78;
    if (!hasHealthNeed) {
      return {
        state,
        ok: false,
        paidIdr: 0,
        message: 'Kondisi kesehatan masih prima (Sehat & Kesehatan >= 78). Belum ada klaim medis aktif.',
      };
    }
    const grossLoss =
      hp.injuryStatus === 'RAWAT_INAP'
        ? 7_500_000
        : hp.injuryStatus === 'CEDERA_BERAT'
        ? 4_200_000
        : hp.injuryStatus === 'CEDERA_RINGAN'
        ? 1_850_000
        : 1_250_000;
    const incidentId = `claim_med_${pol.category}_${Math.floor(day / 7)}`;
    const claimRes = fileInsuranceClaim(state, pol.id, incidentId, grossLoss);
    if (!claimRes.ok) return claimRes;

    const recoveredHealth = clampStat(claimRes.state.stats.health + 6);
    return {
      ...claimRes,
      message: `${claimRes.message} Pemulihan medis +6 Kesehatan.`,
      state: {
        ...claimRes.state,
        stats: {
          ...claimRes.state.stats,
          health: recoveredHealth,
        },
        healthProfile: {
          ...ensureHealthProfile(claimRes.state),
          physicalCondition: recoveredHealth,
          injuryStatus: 'SEHAT',
          injuryDaysRemaining: 0,
        },
      },
    };
  }

  if (pol.category === 'KENDARAAN') {
    const vehicles = ensureVehicles(state);
    const damaged = [...vehicles].sort((a, b) => a.conditionPct - b.conditionPct).find((v) => v.conditionPct < 90);
    if (!damaged) {
      return {
        state,
        ok: false,
        paidIdr: 0,
        message: 'Semua kendaraan masih dalam kondisi prima (>= 90%). Belum ada klaim perbaikan.',
      };
    }
    const grossLoss = Math.max(950_000, (100 - damaged.conditionPct) * 110_000);
    const incidentId = `claim_veh_${damaged.id}_${Math.floor(day / 14)}`;
    const claimRes = fileInsuranceClaim(state, pol.id, incidentId, grossLoss);
    if (!claimRes.ok) return claimRes;

    return {
      ...claimRes,
      message: `${claimRes.message} Kondisi ${damaged.name} dipulihkan ke 96%.`,
      state: {
        ...claimRes.state,
        vehicles: vehicles.map((v) => (v.id === damaged.id ? { ...v, conditionPct: 96 } : v)),
      },
    };
  }

  // ASET_PROPERTI
  const props = state.properties ?? [];
  const wornProp = [...props].sort((a, b) => a.conditionPct - b.conditionPct).find((p) => p.conditionPct < 92);
  if (!wornProp) {
    return {
      state,
      ok: false,
      paidIdr: 0,
      message: 'Belum ada properti dengan kerusakan/penurunan kondisi (< 92%) untuk diklaim.',
    };
  }
  const grossLoss = Math.max(1_600_000, (100 - wornProp.conditionPct) * 260_000);
  const incidentId = `claim_prop_${wornProp.id}_${Math.floor(day / 30)}`;
  const claimRes = fileInsuranceClaim(state, pol.id, incidentId, grossLoss);
  if (!claimRes.ok) return claimRes;

  return {
    ...claimRes,
    message: `${claimRes.message} Kondisi ${wornProp.name} direnovasi ke 96%.`,
    state: {
      ...claimRes.state,
      properties: props.map((p) => (p.id === wornProp.id ? { ...p, conditionPct: 96 } : p)),
    },
  };
}

export function processMonthlyInsurancePremiums(state: CharacterState): { state: CharacterState; notes: string[] } {
  const activePolicies = (state.insurancePolicies ?? []).filter((p) => p.active);
  if (activePolicies.length === 0) return { state, notes: [] };

  let cur = state;
  const notes: string[] = [];
  for (const pol of activePolicies) {
    if (cur.cashIdr >= pol.monthlyPremiumIdr) {
      cur = recordCashLedgerTransaction(cur, {
        category: 'HEALTH',
        fromAccount: 'Kas Pribadi',
        toAccount: pol.planName,
        deltaCashIdr: -pol.monthlyPremiumIdr,
        note: `Premi bulanan ${pol.planName}`,
      });
    } else {
      cur = {
        ...cur,
        insurancePolicies: (cur.insurancePolicies ?? []).map((p) =>
          p.id === pol.id ? { ...p, active: false } : p
        ),
      };
      notes.push(`Polis ${pol.planName} nonaktif otomatis karena kas tidak cukup bayar premi.`);
    }
  }
  return { state: cur, notes };
}

// ============================================================================
// 2. HEALTH PROFILE & REGIONAL FACILITIES
// ============================================================================

export function ensureHealthProfile(state: CharacterState): HealthProfile {
  if (state.healthProfile) return state.healthProfile;
  return {
    physicalCondition: state.stats.health,
    mentalWellbeing: state.stats.mental,
    recoveryRate: 1.0,
    chronicRiskPct: Math.max(2, Math.round(Math.max(0, state.age - 30) * 0.45)),
    injuryStatus: state.injuryRecoveryYears > 0 ? 'CEDERA_RINGAN' : 'SEHAT',
    injuryDaysRemaining: state.injuryRecoveryYears * 90,
    medicalHistory: [],
  };
}

export type HealthFacilityId = 'KLINIK' | 'PUSKESMAS' | 'RUMAH_SAKIT' | 'KONSELING' | 'CHECKUP';

export function visitHealthFacility(
  state: CharacterState,
  facility: HealthFacilityId,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const dom = state.locationProfile?.currentLocation ?? state.domicile ?? 'Magelang';
  const world = ensureNationalWorld(state);
  const reg = world.regions[dom] ?? buildRegionState(dom);
  const healthQuality = reg.healthcareIndex / 100; // 0.7 .. 0.95

  const specs: Record<HealthFacilityId, { label: string; costIdr: number; healthGain: number; mentalGain: number; fatigueDrop: number }> = {
    KLINIK: { label: 'Klinik Umum Regional', costIdr: 180_000, healthGain: 7, mentalGain: 2, fatigueDrop: 10 },
    PUSKESMAS: { label: 'Puskesmas / Faskes Tingkat I', costIdr: 65_000, healthGain: 5, mentalGain: 1, fatigueDrop: 6 },
    RUMAH_SAKIT: { label: 'Rumah Sakit Rujukan', costIdr: 650_000, healthGain: 15, mentalGain: 4, fatigueDrop: 22 },
    KONSELING: { label: 'Layanan Konseling Psikologi', costIdr: 320_000, healthGain: 1, mentalGain: 12, fatigueDrop: 14 },
    CHECKUP: { label: 'Medical Check-Up Menyeluruh', costIdr: 480_000, healthGain: 6, mentalGain: 5, fatigueDrop: 8 },
  };

  const spec = specs[facility];
  if (state.cashIdr < spec.costIdr) {
    return { state, ok: false, message: `Kas kurang untuk biaya ${spec.label} (${formatIdr(spec.costIdr)}).` };
  }

  let nextState = recordCashLedgerTransaction(state, {
    category: 'HEALTH',
    fromAccount: 'Kas Pribadi',
    toAccount: `${spec.label} (${dom})`,
    deltaCashIdr: -spec.costIdr,
    note: `Layanan medis di ${spec.label} ${dom}`,
  });

  // Auto-apply active health insurance reimbursement if eligible
  const day = nextState.simClock?.totalDaysElapsed ?? 0;
  const year = nextState.simClock?.year ?? nextState.birthYear + nextState.age;
  const incidentId = `med_${facility}_${day}`;
  let coveredIdr = 0;
  const activeHealthPol = (nextState.insurancePolicies ?? []).find(
    (p) => p.active && (p.category === 'KESEHATAN_KELUARGA' || p.category === 'KESEHATAN_INDIVIDU')
  );
  if (activeHealthPol && day >= activeHealthPol.startDay + activeHealthPol.waitingPeriodDays) {
    const claimRes = fileInsuranceClaim(nextState, activeHealthPol.id, incidentId, spec.costIdr);
    if (claimRes.ok) {
      nextState = claimRes.state;
      coveredIdr = claimRes.paidIdr;
    }
  }

  const hGain = Math.max(1, Math.round(spec.healthGain * (0.85 + healthQuality * 0.35)));
  const mGain = Math.max(1, Math.round(spec.mentalGain * (0.85 + healthQuality * 0.35)));
  const prevHp = ensureHealthProfile(nextState);
  const nextHealth = clampStat(nextState.stats.health + hGain);
  const nextMental = clampStat(nextState.stats.mental + mGain);
  const nextHp: HealthProfile = {
    ...prevHp,
    physicalCondition: nextHealth,
    mentalWellbeing: nextMental,
    injuryStatus: facility === 'RUMAH_SAKIT' || prevHp.injuryStatus === 'CEDERA_RINGAN' ? 'SEHAT' : prevHp.injuryStatus,
    injuryDaysRemaining: facility === 'RUMAH_SAKIT' ? 0 : Math.max(0, prevHp.injuryDaysRemaining - 30),
    chronicRiskPct: facility === 'CHECKUP' ? Math.max(1, prevHp.chronicRiskPct - 2) : prevHp.chronicRiskPct,
    medicalHistory: [
      {
        id: incidentId,
        year,
        facility: `${spec.label} (${dom})`,
        event: facility === 'CHECKUP' ? 'Pemeriksaan menyeluruh' : 'Perawatan & pemulihan',
        costIdr: spec.costIdr,
        insuranceCoveredIdr: coveredIdr,
      },
      ...prevHp.medicalHistory,
    ].slice(0, 15),
  };

  return {
    ok: true,
    message: `${spec.label} selesai! Kesehatan +${hGain}, Mental +${mGain}${coveredIdr > 0 ? ` (Asuransi ganti ${formatIdr(coveredIdr)})` : ''}.`,
    state: {
      ...nextState,
      fatigue: clampStat((nextState.fatigue ?? 0) - spec.fatigueDrop, 0, 100),
      healthProfile: nextHp,
      stats: {
        ...nextState.stats,
        health: nextHealth,
        mental: nextMental,
      },
      personalNeeds: {
        ...(nextState.personalNeeds ?? { sleep: 80, energy: 80, social: 70, family: 75, mental: nextMental, purpose: 75 }),
        mental: nextMental,
      },
    },
  };
}

// ============================================================================
// 3. REAL ESTATE PORTFOLIO & VEHICLE MAINTENANCE (RECONCILED)
// ============================================================================

export interface PropertyListingSpec {
  kind: PropertyKindId;
  name: string;
  basePriceIdr: number;
  baseMonthlyRentIdr: number;
  baseMaintenanceIdr: number;
}

export const PROPERTY_CATALOG: PropertyListingSpec[] = [
  { kind: 'RUMAH_SEDERHANA', name: 'Rumah Tapak Sederhana', basePriceIdr: 280_000_000, baseMonthlyRentIdr: 1_850_000, baseMaintenanceIdr: 220_000 },
  { kind: 'APARTEMEN', name: 'Unit Apartemen Strategis', basePriceIdr: 420_000_000, baseMonthlyRentIdr: 3_100_000, baseMaintenanceIdr: 450_000 },
  { kind: 'RUMAH_KELUARGA', name: 'Rumah Keluarga Mapan', basePriceIdr: 720_000_000, baseMonthlyRentIdr: 4_800_000, baseMaintenanceIdr: 550_000 },
  { kind: 'TANAH', name: 'Lahan Kavling Produktif', basePriceIdr: 195_000_000, baseMonthlyRentIdr: 950_000, baseMaintenanceIdr: 80_000 },
  { kind: 'RUKO', name: 'Ruko Komersial 2 Lantai', basePriceIdr: 580_000_000, baseMonthlyRentIdr: 4_200_000, baseMaintenanceIdr: 420_000 },
  { kind: 'GUDANG', name: 'Gudang Logistik Regional', basePriceIdr: 840_000_000, baseMonthlyRentIdr: 6_400_000, baseMaintenanceIdr: 620_000 },
];

export function buyPropertyAsset(
  state: CharacterState,
  kind: PropertyKindId,
  regionId?: DomicileRegionId
): { state: CharacterState; ok: boolean; message: string } {
  const spec = PROPERTY_CATALOG.find((p) => p.kind === kind);
  if (!spec) return { state, ok: false, message: 'Tipe properti tidak ditemukan.' };
  const targetRegion = regionId ?? state.locationProfile?.currentLocation ?? state.domicile ?? 'Magelang';
  const world = ensureNationalWorld(state);
  const reg = world.regions[targetRegion] ?? buildRegionState(targetRegion);
  const priceIdr = Math.round(spec.basePriceIdr * (reg.housingPriceIndex / 100));

  if (state.cashIdr < priceIdr) {
    return { state, ok: false, message: `Kas kurang: butuh ${formatIdr(priceIdr)} untuk membeli ${spec.name} di ${targetRegion}.` };
  }

  const nextState = recordCashLedgerTransaction(state, {
    category: 'ASSET',
    fromAccount: 'Kas Pribadi',
    toAccount: `Properti (${spec.name} ${targetRegion})`,
    deltaCashIdr: -priceIdr,
    note: `Pembelian ${spec.name} di ${targetRegion}`,
  });

  const prop: PropertyAsset = {
    id: `prop_${kind}_${Date.now()}`,
    kind,
    name: `${spec.name} ${targetRegion}`,
    regionId: targetRegion,
    purchasePriceIdr: priceIdr,
    currentValuationIdr: priceIdr,
    conditionPct: 95,
    monthlyMaintenanceIdr: Math.round(spec.baseMaintenanceIdr * (reg.costOfLivingIndex / 100)),
    monthlyRentPotentialIdr: Math.round(spec.baseMonthlyRentIdr * (reg.housingPriceIndex / 100)),
    rentedOut: true,
    occupancyPct: 85,
  };

  return {
    ok: true,
    message: `Membeli ${prop.name} seharga ${formatIdr(priceIdr)} (Disewakan aktif).`,
    state: {
      ...nextState,
      properties: [...(nextState.properties ?? []), prop],
    },
  };
}

export function sellPropertyAsset(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; ok: boolean; message: string } {
  const props = state.properties ?? [];
  const target = props.find((p) => p.id === propertyId);
  if (!target) return { state, ok: false, message: 'Properti tidak ditemukan.' };
  const netSaleIdr = Math.round(target.currentValuationIdr * 0.96); // 4% transaction/agent fee

  const nextState = recordCashLedgerTransaction(state, {
    category: 'ASSET',
    fromAccount: `Penjualan ${target.name}`,
    toAccount: 'Kas Pribadi',
    deltaCashIdr: netSaleIdr,
    note: `Penjualan properti ${target.name} (bersih setelah biaya transaksi 4%)`,
  });

  return {
    ok: true,
    message: `Menjual ${target.name} seharga bersih ${formatIdr(netSaleIdr)}.`,
    state: {
      ...nextState,
      properties: props.filter((p) => p.id !== propertyId),
    },
  };
}

export function togglePropertyRental(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; ok: boolean; message: string } {
  const props = state.properties ?? [];
  const target = props.find((p) => p.id === propertyId);
  if (!target) return { state, ok: false, message: 'Properti tidak ditemukan.' };
  const rentedOut = !target.rentedOut;
  return {
    ok: true,
    message: rentedOut ? `${target.name} disewakan.` : `${target.name} dialihkan untuk pemakaian pribadi.`,
    state: {
      ...state,
      properties: props.map((p) => (p.id === propertyId ? { ...p, rentedOut } : p)),
    },
  };
}

export function advancePropertyMonthly(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; notes: string[] } {
  const props = state.properties ?? [];
  if (props.length === 0) return { state, notes: [] };
  const world = ensureNationalWorld(state);
  const macro = state.macroEconomy;
  const notes: string[] = [];
  let totalRentNet = 0;

  const updatedProps = props.map((p) => {
    const reg = world.regions[p.regionId] ?? buildRegionState(p.regionId);
    // Paper appreciation only updates currentValuationIdr (NEVER mints cash!)
    const appRate = ((macro?.gdpGrowthPct ?? 4) * 0.0012) + (rng() - 0.45) * 0.004;
    const nextVal = Math.max(Math.round(p.purchasePriceIdr * 0.7), Math.round(p.currentValuationIdr * (1 + appRate)));
    const nextCond = Math.max(40, p.conditionPct - 1);
    const nextOcc = p.rentedOut ? clamp(Math.round(70 + (reg.economicIndex - 80) * 0.45 + (rng() - 0.5) * 10), 40, 98) : 0;

    if (p.rentedOut) {
      const grossRent = Math.round(p.monthlyRentPotentialIdr * (nextOcc / 100));
      totalRentNet += grossRent - p.monthlyMaintenanceIdr;
    } else {
      totalRentNet -= Math.round(p.monthlyMaintenanceIdr * 0.6);
    }

    return {
      ...p,
      currentValuationIdr: nextVal,
      conditionPct: nextCond,
      occupancyPct: nextOcc,
    };
  });

  let nextState: CharacterState = { ...state, properties: updatedProps };
  if (totalRentNet !== 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'ASSET',
      fromAccount: totalRentNet > 0 ? 'Pendapatan Sewa Properti' : 'Kas Pribadi',
      toAccount: totalRentNet > 0 ? 'Kas Pribadi' : 'Perawatan Properti',
      deltaCashIdr: totalRentNet,
      note: `Arus kas bersih sewa & perawatan ${props.length} properti`,
    });
    if (totalRentNet > 0) notes.push(`Sewa Properti bersih +${formatIdr(totalRentNet)}.`);
  }

  return { state: nextState, notes };
}

export function renovatePropertyAsset(
  state: CharacterState,
  propertyId: string
): { state: CharacterState; ok: boolean; message: string } {
  const props = state.properties ?? [];
  const target = props.find((p) => p.id === propertyId);
  if (!target) return { state, ok: false, message: 'Properti tidak ditemukan.' };
  if (target.conditionPct >= 95) {
    return { state, ok: false, message: `${target.name} sudah dalam kondisi prima (${target.conditionPct}%).` };
  }
  const cost = Math.min(
    45_000_000,
    Math.max(3_500_000, Math.round(target.purchasePriceIdr * 0.06))
  );
  if (state.cashIdr < cost) {
    return { state, ok: false, message: `Kas kurang untuk renovasi (${formatIdr(cost)}).` };
  }

  const nextState = recordCashLedgerTransaction(state, {
    category: 'ASSET',
    fromAccount: 'Kas Pribadi',
    toAccount: `Renovasi Properti (${target.name})`,
    deltaCashIdr: -cost,
    note: `Renovasi fisik ${target.name} (${target.regionId})`,
  });

  const nextVal = Math.round(target.currentValuationIdr * 1.045);
  const nextRent = Math.round(target.monthlyRentPotentialIdr * 1.04);

  return {
    ok: true,
    message: `${target.name} selesai direnovasi (Kondisi 98% · Valuasi ${formatIdr(nextVal)}).`,
    state: {
      ...nextState,
      properties: props.map((p) =>
        p.id === propertyId
          ? {
              ...p,
              conditionPct: 98,
              currentValuationIdr: nextVal,
              monthlyRentPotentialIdr: nextRent,
            }
          : p
      ),
    },
  };
}

export function ensureVehicles(state: CharacterState): VehicleAsset[] {
  if (Array.isArray(state.vehicles) && state.vehicles.length > 0) {
    return state.vehicles;
  }
  const vehicleAssets = (state.assets ?? []).filter((a) => a.category === 'kendaraan');
  return vehicleAssets.map((a) => ({
    id: `veh_${a.id}`,
    name: a.name,
    modeId: a.catalogId.includes('mobil') ? 'mobil_pribadi' : 'sepeda_motor',
    purchasePriceIdr: a.valueIdr,
    currentValuationIdr: a.valueIdr,
    conditionPct: 92,
    fuelEfficiencyKmPerL: a.catalogId.includes('mobil') ? 13 : 42,
    mileageKm: 1200,
    lastServiceMileageKm: 0,
    insured: false,
  }));
}

export function serviceVehicle(
  state: CharacterState,
  vehicleId: string
): { state: CharacterState; ok: boolean; message: string } {
  const vehicles = ensureVehicles(state);
  const v = vehicles.find((x) => x.id === vehicleId);
  if (!v) return { state, ok: false, message: 'Kendaraan tidak ditemukan.' };
  const cost = v.modeId === 'mobil_pribadi' ? 750_000 : 185_000;
  if (state.cashIdr < cost) return { state, ok: false, message: `Kas kurang untuk servis (${formatIdr(cost)}).` };

  const nextState = recordCashLedgerTransaction(state, {
    category: 'LIVING',
    fromAccount: 'Kas Pribadi',
    toAccount: `Bengkel Servis (${v.name})`,
    deltaCashIdr: -cost,
    note: `Servis berkala ${v.name}`,
  });

  return {
    ok: true,
    message: `${v.name} selesai diservis (Kondisi 98% · -${formatIdr(cost)}).`,
    state: {
      ...nextState,
      vehicles: vehicles.map((x) =>
        x.id === vehicleId
          ? { ...x, conditionPct: 98, lastServiceMileageKm: x.mileageKm }
          : x
      ),
    },
  };
}

export function sellVehicle(
  state: CharacterState,
  vehicleId: string
): { state: CharacterState; ok: boolean; message: string; proceedsIdr: number } {
  const vehicles = ensureVehicles(state);
  const v = vehicles.find((x) => x.id === vehicleId);
  if (!v) return { state, ok: false, message: 'Kendaraan tidak ditemukan.', proceedsIdr: 0 };

  const condFactor = 0.65 + (Math.max(20, Math.min(100, v.conditionPct)) / 100) * 0.27;
  const proceedsIdr = Math.max(1_500_000, Math.round(v.currentValuationIdr * condFactor));

  const nextState = recordCashLedgerTransaction(state, {
    category: 'ASSET',
    fromAccount: `Likuidasi Kendaraan (${v.name})`,
    toAccount: 'Kas Pribadi',
    deltaCashIdr: proceedsIdr,
    note: `Jual kendaraan ${v.name} (Kondisi ${v.conditionPct}%)`,
  });

  const matchingAssetId = vehicleId.startsWith('veh_') ? vehicleId.slice(4) : '';
  const remainingAssets = (nextState.assets ?? []).filter(
    (a) => !(a.category === 'kendaraan' && (a.id === matchingAssetId || a.name === v.name))
  );

  return {
    ok: true,
    proceedsIdr,
    message: `${v.name} terjual seharga ${formatIdr(proceedsIdr)}.`,
    state: {
      ...nextState,
      vehicles: vehicles.filter((x) => x.id !== vehicleId),
      assets: remainingAssets,
    },
  };
}

export interface DailyScheduleConflictCheck {
  conflict: boolean;
  severity: 'NONE' | 'WARN' | 'BLOCK';
  warning?: string;
}

export function checkDailyScheduleConflict(
  state: CharacterState,
  mode: 'WORK' | 'ACTIVITY'
): DailyScheduleConflictCheck {
  const doneCount = (state.dailyActivitiesDoneToday ?? []).length;
  const workDone = Boolean(state.dailyWorkDoneToday);
  const fatigue = state.fatigue ?? 0;
  const needs = ensurePersonalNeeds(state);

  if (mode === 'WORK' && workDone) {
    return {
      conflict: true,
      severity: 'BLOCK',
      warning: 'Slot tugas dinas/kerja hari ini sudah terisi penuh (1x per hari).',
    };
  }
  if (mode === 'ACTIVITY' && doneCount >= 3) {
    return {
      conflict: true,
      severity: 'BLOCK',
      warning: 'Batas jadwal harian tercapai (3/3 agenda terisi hari ini).',
    };
  }
  if (fatigue >= 82 || needs.sleep <= 22) {
    return {
      conflict: true,
      severity: 'WARN',
      warning: `Kelelahan tinggi (${Math.round(fatigue)}%) / Tidur rendah (${Math.round(needs.sleep)}%) — prioritaskan Istirahat Penuh agar tidak burnout.`,
    };
  }
  if (workDone && doneCount >= 2) {
    return {
      conflict: true,
      severity: 'WARN',
      warning: 'Jadwal hari ini padat (Kerja + 2 agenda). Sisakan ruang pemulihan.',
    };
  }
  return { conflict: false, severity: 'NONE' };
}

// ============================================================================
// 4. PERSONAL NEEDS, DAILY ACTIVITIES & SCHEDULE CONFLICTS
// ============================================================================

export function ensurePersonalNeeds(state: CharacterState): PersonalNeedsState {
  if (state.personalNeeds) return state.personalNeeds;
  return {
    sleep: clampStat(100 - (state.fatigue ?? 10)),
    energy: clampStat(100 - (state.fatigue ?? 10)),
    social: 72,
    family: 76,
    mental: state.stats.mental,
    purpose: clampStat(state.reputation * 0.5 + 35),
  };
}

export interface DailyActivitySpec {
  id: string;
  label: string;
  costIdr: number;
  fatigueDelta: number;
  needsDelta: Partial<PersonalNeedsState>;
  statDelta: { health?: number; fitness?: number; intellect?: number; mental?: number; discipline?: number };
  requiresAdult?: boolean;
  desc: string;
}

export const DAILY_ACTIVITY_CATALOG: DailyActivitySpec[] = [
  {
    id: 'act_jogging',
    label: 'Lari Pagi & Kebugaran Wilayah',
    costIdr: 0,
    fatigueDelta: 10,
    needsDelta: { energy: -8, sleep: -4, mental: 5, purpose: 4 },
    statDelta: { fitness: 1, health: 1 },
    desc: 'Menjaga kebugaran fisik tanpa biaya. (+Fisik, +Kesehatan)',
  },
  {
    id: 'act_baca_strategi',
    label: 'Belajar & Membaca Literatur Strategi',
    costIdr: 0,
    fatigueDelta: 7,
    needsDelta: { energy: -5, mental: 3, purpose: 6 },
    statDelta: { intellect: 1, discipline: 1 },
    desc: 'Mengasah pengetahuan karier, finansial, & tata kelola. (+Cerdas, +Disiplin)',
  },
  {
    id: 'act_kopi_sosial',
    label: 'Silaturahmi Komunitas / Jaringan Sosial',
    costIdr: 95_000,
    fatigueDelta: 5,
    needsDelta: { social: 14, mental: 6 },
    statDelta: { mental: 1 },
    desc: 'Menghindari isolasi sosial dan memelihara relasi wilayah. (+Sosial +14)',
  },
  {
    id: 'act_rekreasi_keluarga',
    label: 'Makan Malam / Rekreasi Keluarga',
    costIdr: 220_000,
    fatigueDelta: -8,
    needsDelta: { family: 16, social: 6, mental: 8 },
    statDelta: { mental: 2 },
    desc: 'Meningkatkan keharmonisan rumah tangga dan memulihkan stres. (+Keluarga +16)',
  },
  {
    id: 'act_tidur_berkualitas',
    label: 'Istirahat Penuh & Pemulihan Tidur',
    costIdr: 0,
    fatigueDelta: -24,
    needsDelta: { sleep: 26, energy: 22, mental: 8 },
    statDelta: { health: 1, mental: 1 },
    desc: 'Memulihkan kelelahan akut dan mencegah burnout kerja. (-Kelelahan -24)',
  },
];

export function performDailyActivity(
  state: CharacterState,
  activityId: string
): { state: CharacterState; ok: boolean; message: string } {
  const spec = DAILY_ACTIVITY_CATALOG.find((a) => a.id === activityId);
  if (!spec) return { state, ok: false, message: 'Aktivitas harian tidak dikenal.' };
  const doneToday = state.dailyActivitiesDoneToday ?? [];
  if (doneToday.includes(activityId)) {
    return { state, ok: false, message: `${spec.label} sudah dikerjakan hari ini (anti-spam harian).` };
  }
  if (doneToday.length >= 3) {
    return { state, ok: false, message: 'Batas jadwal harian tercapai (maks. 3 agenda tambahan per hari).' };
  }
  if (state.cashIdr < spec.costIdr) {
    return { state, ok: false, message: `Kas kurang untuk ${spec.label} (${formatIdr(spec.costIdr)}).` };
  }

  let nextState = state;
  if (spec.costIdr > 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'LIVING',
      fromAccount: 'Kas Pribadi',
      toAccount: spec.label,
      deltaCashIdr: -spec.costIdr,
      note: `Aktivitas harian: ${spec.label}`,
    });
  }

  const prevNeeds = ensurePersonalNeeds(nextState);
  const nextNeeds: PersonalNeedsState = {
    sleep: clampStat(prevNeeds.sleep + (spec.needsDelta.sleep ?? 0)),
    energy: clampStat(prevNeeds.energy + (spec.needsDelta.energy ?? 0)),
    social: clampStat(prevNeeds.social + (spec.needsDelta.social ?? 0)),
    family: clampStat(prevNeeds.family + (spec.needsDelta.family ?? 0)),
    mental: clampStat(prevNeeds.mental + (spec.needsDelta.mental ?? 0)),
    purpose: clampStat(prevNeeds.purpose + (spec.needsDelta.purpose ?? 0)),
  };

  const nextFamily =
    activityId === 'act_rekreasi_keluarga'
      ? nextState.family.map((m) => (m.alive ? { ...m, closeness: clampStat(m.closeness + 3) } : m))
      : nextState.family;

  return {
    ok: true,
    message: `${spec.label} selesai!`,
    state: {
      ...nextState,
      fatigue: clampStat((nextState.fatigue ?? 0) + spec.fatigueDelta, 0, 100),
      personalNeeds: nextNeeds,
      dailyActivitiesDoneToday: [...doneToday, activityId],
      family: nextFamily,
      stats: {
        ...nextState.stats,
        health: clampStat(nextState.stats.health + (spec.statDelta.health ?? 0)),
        fitness: clampStat(nextState.stats.fitness + (spec.statDelta.fitness ?? 0)),
        intellect: clampStat(nextState.stats.intellect + (spec.statDelta.intellect ?? 0)),
        discipline: clampStat(nextState.stats.discipline + (spec.statDelta.discipline ?? 0)),
        mental: clampStat(nextState.stats.mental + (spec.statDelta.mental ?? 0)),
      },
    },
  };
}

export function advanceDailyNeedsAndHealth(state: CharacterState): CharacterState {
  const needs = ensurePersonalNeeds(state);
  const routine = state.weeklyRoutine;
  const restPct = routine?.restPct ?? 25;
  const famPct = routine?.familyPct ?? 15;
  const fatigue = state.fatigue ?? 15;

  // Normal nightly sleep recovery when restPct >= 15 and fatigue isn't extreme; minors under parental care rest well
  const sleepRecovery =
    state.age < 14
      ? 6
      : restPct >= 20 && fatigue < 82
      ? 4
      : restPct >= 15
      ? 1
      : -3;
  const famDelta = state.age < 14 ? 1 : famPct >= 15 ? 1 : -1;
  const socialDelta = (state.simClock?.day ?? 1) % 3 === 0 ? -1 : 0;

  const nextNeeds: PersonalNeedsState = {
    sleep: clampStat(needs.sleep + sleepRecovery - (fatigue >= 85 ? 4 : 0), 10, 100),
    energy: clampStat(100 - fatigue),
    social: clampStat(needs.social + socialDelta, 15, 100),
    family: clampStat(needs.family + famDelta, 15, 100),
    mental: clampStat(needs.mental + (sleepRecovery >= 4 ? 0 : -1), 15, 100),
    purpose: clampStat(needs.purpose),
  };

  let healthDelta = 0;
  if (state.age >= 16 && nextNeeds.sleep <= 12 && fatigue >= 90 && (state.simClock?.day ?? 1) % 7 === 0) {
    healthDelta = -1;
  }

  return {
    ...state,
    dailyActivitiesDoneToday: [],
    dailyWorkDoneToday: false,
    personalNeeds: nextNeeds,
    stats:
      healthDelta !== 0
        ? { ...state.stats, health: clampStat(state.stats.health + healthDelta) }
        : state.stats,
  };
}

// ============================================================================
// 5. CAREER DIFFERENTIATION 3.0 (DAILY WORK LOOPS + TASK PRIORITIZATION)
// ============================================================================

export type WorkTaskPriorityMode = 'STRATEGIS' | 'OPERASIONAL' | 'PELAYANAN_KLIEN' | 'LEMBUR_MAKSIMAL';

export function runCareerDailyWork(
  state: CharacterState,
  mode: WorkTaskPriorityMode,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) return { state, ok: false, message: 'Karakter telah wafat.' };
  if (state.prisonState) return { state, ok: false, message: 'Tidak bisa bekerja dinas dari dalam tahanan.' };
  if (state.dailyWorkDoneToday) {
    return { state, ok: false, message: 'Tugas kerja harian hari ini sudah diselesaikan.' };
  }

  const isTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const civ = state.civilianCareer;
  const hasBiz = (state.assets ?? []).some((a) => a.category === 'usaha');

  if (!isTni && !civ?.roleId && !hasBiz && !state.alternativeCareer) {
    return { state, ok: false, message: 'Belum memiliki pekerjaan aktif atau unit usaha untuk dijalankan.' };
  }

  let fatigueAdd = 10;
  let perfGain = 3;
  let meritGain = 0;
  let repGain = 0;
  let bonusCashIdr = 0;
  let disciplineGain = 0;
  let intellectGain = 0;

  if (mode === 'STRATEGIS') {
    fatigueAdd = 8;
    perfGain = 4;
    intellectGain = 1;
    repGain = 1;
  } else if (mode === 'OPERASIONAL') {
    fatigueAdd = 11;
    perfGain = 5;
    disciplineGain = 1;
    meritGain = isTni ? 3 : 0;
  } else if (mode === 'PELAYANAN_KLIEN') {
    fatigueAdd = 9;
    perfGain = 4;
    repGain = 2;
    bonusCashIdr = hasBiz || civ?.category === 'CORPORATE' ? 120_000 : 0;
  } else {
    // LEMBUR_MAKSIMAL
    fatigueAdd = 18;
    perfGain = 7;
    meritGain = isTni ? 4 : 0;
    bonusCashIdr = 180_000;
  }

  let nextState = state;
  if (bonusCashIdr > 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: hasBiz && !civ?.roleId && !isTni ? 'BUSINESS' : 'CAREER',
      fromAccount: isTni ? 'Uang Lauk/Lembur Satuan' : 'Insentif Kinerja Harian',
      toAccount: 'Kas Pribadi',
      deltaCashIdr: bonusCashIdr,
      note: `Insentif kerja harian (${mode})`,
    });
  }

  const nextCiv =
    civ && civ.roleId
      ? {
          ...civ,
          performanceScore: clampStat(civ.performanceScore + perfGain, 15, 99),
          employerSatisfaction: clampStat(civ.employerSatisfaction + Math.round(perfGain * 0.8), 15, 99),
        }
      : civ;

  const year = nextState.simClock?.year ?? nextState.birthYear + nextState.age;
  const day = nextState.simClock?.totalDaysElapsed ?? 0;

  return {
    ok: true,
    message: `Tugas kerja harian (${mode}) tuntas! Kinerja +${perfGain}${bonusCashIdr > 0 ? `, Insentif +${formatIdr(bonusCashIdr)}` : ''}.`,
    state: {
      ...nextState,
      dailyWorkDoneToday: true,
      fatigue: clampStat((nextState.fatigue ?? 0) + fatigueAdd, 0, 100),
      meritPoints: nextState.meritPoints + meritGain,
      reputation: clampStat(nextState.reputation + repGain),
      civilianCareer: nextCiv,
      stats: {
        ...nextState.stats,
        discipline: clampStat(nextState.stats.discipline + disciplineGain),
        intellect: clampStat(nextState.stats.intellect + intellectGain),
      },
      logs: [
        {
          id: `log_work_${year}_${day}_${Math.floor(rng() * 999)}`,
          age: nextState.age,
          year,
          category: 'karier',
          text: `Menuntaskan fokus kerja harian (${mode}). Kinerja +${perfGain}${bonusCashIdr > 0 ? `, +${formatIdr(bonusCashIdr)}` : ''}.`,
          deltaSummary: bonusCashIdr > 0 ? `+${formatIdr(bonusCashIdr)}` : `Kinerja +${perfGain}`,
        },
        ...nextState.logs,
      ],
    },
  };
}
