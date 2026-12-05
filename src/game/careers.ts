import {
  DOMICILE_REGIONS,
  getDifficultyProfile,
  MACRO_CYCLE_SPECS,
} from './balancing';
import { recordCashLedgerTransaction } from './economy';
import { getRankDef } from './ranks';
import type {
  CharacterState,
  CivilianCareerCategory,
  CivilianCareerState,
  CivilianJobOffer,
  DomicileRegionId,
  Matra,
  MilitaryPersonnelRecord,
} from './types';

function clamp(v: number, min = 0, max = 100): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

export interface CivilianRoleSpec {
  category: CivilianCareerCategory;
  categoryLabel: string;
  roleId: string;
  companyName: string;
  titles: string[]; // 5 levels (1..5)
  baseSalariesIdr: number[]; // monthly base salary per level (PROVISIONAL BALANCING)
  minIntellect: number;
  minDiscipline: number;
  requiresS1?: boolean;
  probationMonths: number;
}

export const CIVILIAN_CAREER_CATALOG: CivilianRoleSpec[] = [
  {
    category: 'CORPORATE',
    categoryLabel: 'Korporasi & Swasta',
    roleId: 'corp_mgmt',
    companyName: 'PT Nusantara Mandiri Tbk',
    titles: ['Management Trainee / Staf', 'Analis Operasional', 'Manajer Divisi', 'General Manager', 'Direktur Utama (CEO)'],
    baseSalariesIdr: [4_800_000, 8_200_000, 14_500_000, 26_000_000, 48_000_000],
    minIntellect: 58,
    minDiscipline: 55,
    requiresS1: false,
    probationMonths: 3,
  },
  {
    category: 'CIVIL_SERVICE',
    categoryLabel: 'ASN / Birokrasi Sipil',
    roleId: 'asn_gov',
    companyName: 'Kementerian / Pemda RI',
    titles: ['Staf Pelaksana Gol. II/III', 'Analis Kebijakan Muda', 'Kepala Seksi / Bidang', 'Kepala Dinas Daerah', 'Sekretaris Jenderal / Eselon I'],
    baseSalariesIdr: [4_400_000, 6_800_000, 11_500_000, 19_500_000, 32_000_000],
    minIntellect: 62,
    minDiscipline: 64,
    requiresS1: true,
    probationMonths: 6,
  },
  {
    category: 'PROFESSIONAL',
    categoryLabel: 'Profesi Ahli (Medis/Teknik/Hukum/Akademik)',
    roleId: 'prof_specialist',
    companyName: 'Lembaga Profesi & Riset Nusantara',
    titles: ['Asisten Praktisi / Peneliti', 'Profesional Madya (Insinyur/Akuntan/Dosen)', 'Spesialis Senior / Advokat', 'Kepala Riset / Konsultan Utama', 'Guru Besar / Dewan Ahli Nasional'],
    baseSalariesIdr: [6_200_000, 11_000_000, 19_000_000, 31_000_000, 52_000_000],
    minIntellect: 74,
    minDiscipline: 60,
    requiresS1: true,
    probationMonths: 3,
  },
  {
    category: 'PUBLIC_SERVICE',
    categoryLabel: 'Layanan Publik & Penyelamatan',
    roleId: 'public_rescue',
    companyName: 'Basarnas / Damkar / Penanggulangan Bencana',
    titles: ['Petugas Penyelamat Pertama', 'Komandan Regu Lapangan', 'Koordinator Operasi Wilayah', 'Kepala Bidang Tanggap Darurat', 'Deputi Operasi Nasional'],
    baseSalariesIdr: [4_600_000, 7_200_000, 11_800_000, 18_500_000, 29_000_000],
    minIntellect: 50,
    minDiscipline: 68,
    requiresS1: false,
    probationMonths: 3,
  },
  {
    category: 'ENTREPRENEUR',
    categoryLabel: 'Wirausaha & Eksekutif Start-Up',
    roleId: 'ent_venture',
    companyName: 'Grup Usaha Karya Mandiri',
    titles: ['Perintis Usaha Mikro', 'Pemilik UKM Berkembang', 'Direktur CV / Ekspansi Regional', 'Komisaris Grup Perusahaan', 'Konglomerat Industri Nasional'],
    baseSalariesIdr: [3_800_000, 8_500_000, 16_500_000, 34_000_000, 68_000_000],
    minIntellect: 55,
    minDiscipline: 55,
    requiresS1: false,
    probationMonths: 0,
  },
  {
    category: 'POLITICAL',
    categoryLabel: 'Pelayanan Publik & Politik',
    roleId: 'pol_statesman',
    companyName: 'Dewan Perwakilan & Eksekutif Daerah/Pusat',
    titles: ['Aktivis & Staf Khusus Daerah', 'Anggota DPRD Kabupaten/Kota', 'Kepala Daerah / Anggota DPR RI', 'Menteri / Pimpinan Lembaga Negara', 'Tokoh Negarawan Nasional'],
    baseSalariesIdr: [5_000_000, 12_500_000, 24_000_000, 42_000_000, 72_000_000],
    minIntellect: 68,
    minDiscipline: 62,
    requiresS1: false,
    probationMonths: 0,
  },
];

const DEFAULT_UNITS_BY_MATRA: Record<Matra, string[]> = {
  AD: ['Yonif Raider 300/BJW', 'Kodam IV/Diponegoro', 'Kopassus Grup 2/Sandi Yudha', 'Mabesad Jakarta'],
  AL: ['KRI Diponegoro-365', 'Koarmada II Surabaya', 'Brigif 1 Marinir', 'Mabesal Cilangkap'],
  AU: ['Skadron Udara 3 Iswahjudi', 'Lanud Adisutjipto', 'Kopasgat Wing 1', 'Mabesau Cilangkap'],
};

export function createDefaultMilitaryRecord(state: CharacterState): MilitaryPersonnelRecord {
  const yearNum = String(state.birthYear + 18).slice(-2);
  const tailNum = String(Math.abs(state.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0)) % 9000 + 1000);
  const matra: Matra = state.matra ?? 'AD';
  const tierIdx = Math.min(3, Math.floor(Math.max(0, state.rankOrder) / 6));
  const unit = DEFAULT_UNITS_BY_MATRA[matra][tierIdx] ?? DEFAULT_UNITS_BY_MATRA[matra][0];

  return {
    nrp: `${yearNum}${state.matra === 'AL' ? '2' : state.matra === 'AU' ? '3' : '1'}${tailNum}`,
    currentUnit: unit,
    branchSpecialty: state.korps ?? 'Umum',
    transferHistory: [],
    performanceRatings: [76],
    supervisorEndorsement: clamp(65 + Math.round((state.reputation - 50) * 0.4), 35, 98),
    disciplinaryNotes: state.serviceInfractions ?? 0,
    lastBoardScore: 0,
    lastBoardQuotaRank: 0,
    lastBoardTotalCandidates: 0,
  };
}

export function recordMilitaryTransfer(
  state: CharacterState,
  toUnit: string,
  newDomicile: DomicileRegionId,
  reason: string
): CharacterState {
  const rec = state.militaryRecord ?? createDefaultMilitaryRecord(state);
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const fromUnit = rec.currentUnit;
  const nextRec: MilitaryPersonnelRecord = {
    ...rec,
    currentUnit: toUnit,
    transferHistory: [
      {
        age: state.age,
        year,
        fromUnit,
        toUnit,
        domicile: newDomicile,
        reason,
      },
      ...rec.transferHistory,
    ].slice(0, 20),
  };

  return {
    ...state,
    domicile: newDomicile,
    militaryRecord: nextRec,
    logs: [
      {
        id: `log_mutasi_${year}_${state.age}_${Math.floor(Math.random() * 9999)}`,
        age: state.age,
        year,
        category: 'karier',
        text: `Mutasi Penugasan: Dipindah dari ${fromUnit} ke ${toUnit} (${newDomicile}) — ${reason}.`,
        deltaSummary: `Domisili: ${newDomicile}`,
      },
      ...state.logs,
    ],
  };
}

/**
 * Evaluates competitive promotion board against AI peers / BatchRivals.
 */
export function evaluateCompetitivePromotionBoard(
  state: CharacterState,
  rng: () => number = Math.random
): {
  passed: boolean;
  boardScore: number;
  boardRank: number;
  quotaSeats: number;
  totalCandidates: number;
  updatedRecord: MilitaryPersonnelRecord;
  summary: string;
} {
  const rec = state.militaryRecord ?? createDefaultMilitaryRecord(state);
  const diff = getDifficultyProfile(state.difficulty);
  const tierPressure = state.rankOrder >= 17 ? 14 : state.rankOrder >= 14 ? 9 : 4;
  const quotaSeats = state.rankOrder >= 18 ? 2 : state.rankOrder >= 14 ? 4 : 7;
  const totalCandidates = state.rankOrder >= 18 ? 10 : state.rankOrder >= 14 ? 12 : 14;

  const endorsement = rec.supervisorEndorsement ?? 70;
  const meritComponent = Math.min(28, Math.round(state.meritPoints / Math.max(8, getRankDef(state.rankOrder + 1).reqMerit / 22)));
  const playerScore = clamp(
    state.stats.discipline * 0.25 +
      state.stats.intellect * 0.22 +
      state.samaptaScore * 0.2 +
      endorsement * 0.18 +
      meritComponent * 0.6 +
      diff.selectionScoreOffset -
      (state.serviceInfractions * 6),
    20,
    99
  );

  // Build peer candidate scores (using real BatchRivals + institutional cohort)
  const peerScores: number[] = [];
  for (const r of state.rivals ?? []) {
    peerScores.push(clamp(55 + r.samaptaScore * 0.25 + r.medalsCount * 2 + tierPressure * 0.4 + (rng() - 0.5) * 8, 40, 96));
  }
  while (peerScores.length < totalCandidates - 1) {
    peerScores.push(clamp(56 + tierPressure + (rng() - 0.45) * 18, 42, 95));
  }

  const betterPeers = peerScores.filter((s) => s > playerScore).length;
  const boardRank = betterPeers + 1;
  const passed = boardRank <= quotaSeats;

  const updatedRecord: MilitaryPersonnelRecord = {
    ...rec,
    performanceRatings: [playerScore, ...rec.performanceRatings].slice(0, 12),
    lastBoardScore: playerScore,
    lastBoardQuotaRank: boardRank,
    lastBoardTotalCandidates: totalCandidates,
  };

  return {
    passed,
    boardScore: playerScore,
    boardRank,
    quotaSeats,
    totalCandidates,
    updatedRecord,
    summary: passed
      ? `Sidang Dewan Kepangkatan: Peringkat #${boardRank}/${totalCandidates} (Kuota ${quotaSeats} kursi · Skor ${playerScore}).`
      : `Kalah bersaing di Sidang Kepangkatan: Peringkat #${boardRank}/${totalCandidates} (Kuota hanya ${quotaSeats} kursi · Skor ${playerScore}).`,
  };
}

export function generateCivilianJobOffers(
  state: CharacterState,
  rng: () => number = Math.random
): CivilianJobOffer[] {
  const domicile = state.domicile ?? 'Magelang';
  const region = DOMICILE_REGIONS[domicile] ?? DOMICILE_REGIONS.Magelang;
  const macro = state.macroEconomy;
  const demandMult = macro ? macro.consumerDemandIdx : 1.0;
  const isRetiredVeteran = state.track === 'PENSIUN';
  const offers: CivilianJobOffer[] = [];

  for (const spec of CIVILIAN_CAREER_CATALOG) {
    // Retired officers can enter at level 2 or 3 (post-military second career!)
    const startLvl = isRetiredVeteran ? (state.rankOrder >= 15 ? 3 : 2) : state.hasS1Degree ? 2 : 1;
    const lvlIdx = Math.max(0, Math.min(4, startLvl - 1));
    const rawSalary = Math.round(spec.baseSalariesIdr[lvlIdx] * region.salaryMult * Math.max(0.85, demandMult));
    const openings = Math.max(
      1,
      Math.round((3 * region.jobMarketActivity * demandMult) + (rng() > 0.5 ? 1 : 0))
    );

    offers.push({
      id: `offer_${spec.roleId}_${startLvl}_${Math.floor(rng() * 10000)}`,
      category: spec.category,
      roleId: spec.roleId,
      roleTitle: isRetiredVeteran && spec.category === 'CORPORATE'
        ? `Kepala Keamanan & Operasi (${spec.titles[lvlIdx]})`
        : spec.titles[lvlIdx],
      companyName: spec.companyName,
      level: startLvl,
      maxLevel: 5,
      monthlySalaryIdr: rawSalary,
      minIntellect: spec.minIntellect,
      minDiscipline: spec.minDiscipline,
      requiresS1: isRetiredVeteran ? false : spec.requiresS1,
      probationMonths: spec.probationMonths,
      openingsLeft: openings,
      location: domicile,
    });
  }

  return offers;
}

export function applyForCivilianJob(
  state: CharacterState,
  offerId: string,
  interviewBonusScore: number = 0,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; accepted: boolean; message: string } {
  if (!state.alive) return { state, ok: false, accepted: false, message: 'Karakter telah wafat.' };
  if (state.prisonState) return { state, ok: false, accepted: false, message: 'Tidak dapat melamar kerja selama dalam tahanan.' };
  if (state.age < 17) return { state, ok: false, accepted: false, message: 'Usia minimal 17 tahun untuk melamar pekerjaan penuh waktu.' };
  if (state.track !== 'SIPIL' && state.track !== 'PENSIUN') {
    return { state, ok: false, accepted: false, message: 'Prajurit aktif TNI tidak dapat mengambil pekerjaan penuh waktu sipil.' };
  }

  const offers = state.civilianCareer?.jobOffers?.length
    ? state.civilianCareer.jobOffers
    : generateCivilianJobOffers(state, rng);
  const offer = offers.find((o) => o.id === offerId) ?? offers.find((o) => o.roleId === offerId);
  if (!offer) return { state, ok: false, accepted: false, message: 'Lowongan kerja tidak ditemukan atau sudah tutup.' };

  if (offer.requiresS1 && !state.hasS1Degree) {
    return { state, ok: true, accepted: false, message: `Lamaran ditolak: ${offer.roleTitle} mensyaratkan gelar Sarjana S1.` };
  }
  if (!state.skckClean && (offer.category === 'CIVIL_SERVICE' || offer.category === 'PUBLIC_SERVICE')) {
    return { state, ok: true, accepted: false, message: `Lamaran ditolak: Instansi pemerintah mewajibkan SKCK bersih.` };
  }

  const score =
    state.stats.intellect * 0.4 +
    state.stats.discipline * 0.3 +
    state.reputation * 0.2 +
    interviewBonusScore * 0.35 +
    (rng() * 14);
  const reqScore = offer.minIntellect * 0.4 + offer.minDiscipline * 0.3 + 10;
  const accepted = score >= reqScore;

  const year = state.simClock?.year ?? state.birthYear + state.age;
  if (!accepted) {
    return {
      state: {
        ...state,
        logs: [
          {
            id: `log_job_fail_${year}_${state.age}_${Math.floor(rng() * 9999)}`,
            age: state.age,
            year,
            category: 'karier',
            text: `Wawancara kerja untuk posisi ${offer.roleTitle} di ${offer.companyName} belum berhasil (Skor ${Math.round(score)}/${Math.round(reqScore)}).`,
          },
          ...state.logs,
        ],
      },
      ok: true,
      accepted: false,
      message: `Wawancara belum lolos untuk ${offer.roleTitle} (Skor ${Math.round(score)} vs target ${Math.round(reqScore)}). Tingkatkan Cerdas/Disiplin atau kuasai wawancara!`,
    };
  }

  const prevHistory = state.civilianCareer?.careerHistory ?? [];
  const nextCareer: CivilianCareerState = {
    category: offer.category,
    roleId: offer.roleId,
    roleTitle: offer.roleTitle,
    companyName: offer.companyName,
    level: offer.level,
    maxLevel: offer.maxLevel,
    monthlySalaryIdr: offer.monthlySalaryIdr,
    performanceScore: 72,
    monthsInRole: 0,
    probationMonthsLeft: offer.probationMonths,
    unemployedMonths: 0,
    severanceReceivedIdr: state.civilianCareer?.severanceReceivedIdr ?? 0,
    layoffCount: state.civilianCareer?.layoffCount ?? 0,
    employerSatisfaction: 74,
    jobOffers: generateCivilianJobOffers(state, rng),
    careerHistory: [
      { year, roleTitle: offer.roleTitle, employer: offer.companyName, outcome: 'Diterima bekerja' },
      ...prevHistory,
    ].slice(0, 15),
  };

  return {
    ok: true,
    accepted: true,
    message: `Selamat! Diterima sebagai ${offer.roleTitle} di ${offer.companyName} (Gaji Rp ${offer.monthlySalaryIdr.toLocaleString('id-ID')}/bln).`,
    state: {
      ...state,
      appointment: state.track === 'SIPIL' ? offer.roleTitle : `${state.appointment} · ${offer.roleTitle}`,
      civilianCareer: nextCareer,
      logs: [
        {
          id: `log_job_pass_${year}_${state.age}_${Math.floor(rng() * 9999)}`,
          age: state.age,
          year,
          category: 'karier',
          text: `Resmi bergabung sebagai ${offer.roleTitle} di ${offer.companyName} dengan gaji pokok Rp ${offer.monthlySalaryIdr.toLocaleString('id-ID')}/bln.`,
          deltaSummary: offer.roleTitle,
          major: true,
        },
        ...state.logs,
      ],
    },
  };
}

export function processMonthlyCivilianCareerTick(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; note: string | null } {
  const career = state.civilianCareer;
  if (!career || (state.track !== 'SIPIL' && state.track !== 'PENSIUN')) {
    return { state, note: null };
  }
  if (state.prisonState) return { state, note: null };

  const year = state.simClock?.year ?? state.birthYear + state.age;
  if (!career.roleId) {
    return {
      state: {
        ...state,
        civilianCareer: {
          ...career,
          unemployedMonths: career.unemployedMonths + 1,
          jobOffers: generateCivilianJobOffers(state, rng),
        },
      },
      note: null,
    };
  }

  const macro = state.macroEconomy;
  const macroSpec = macro ? MACRO_CYCLE_SPECS[macro.phase] : MACRO_CYCLE_SPECS.EXPANSION;
  const diff = getDifficultyProfile(state.difficulty);
  const workEffort = ((state.weeklyRoutine?.studyStaffPct ?? 25) + (state.weeklyRoutine?.businessPct ?? 10)) * 0.4;
  const fatiguePenalty = (state.fatigue ?? 0) >= 85 ? -6 : 0;

  const nextPerf = clamp(
    career.performanceScore * 0.75 +
      (state.stats.discipline * 0.12 + state.stats.intellect * 0.1 + workEffort * 0.25 + fatiguePenalty) * 0.35 +
      (rng() - 0.45) * 6,
    15,
    99
  );
  const nextMonths = career.monthsInRole + 1;
  const nextProbation = Math.max(0, career.probationMonthsLeft - 1);

  // Layoff (PHK) risk rises during recession/slowdown or very low performance (Civil Service is far safer)
  const isGov = career.category === 'CIVIL_SERVICE' || career.category === 'PUBLIC_SERVICE';
  const baseLayoff = isGov ? 0.002 : macroSpec.layoffRiskQuarterly / 3;
  const perfRisk = nextPerf < 42 ? 0.08 : 0;
  const layoffProb = (baseLayoff + perfRisk) * diff.riskMult;

  if (rng() < layoffProb && career.monthsInRole >= 3) {
    const severanceIdr = Math.round(career.monthlySalaryIdr * Math.min(4, Math.max(1, Math.floor(nextMonths / 6))));
    let nextState = recordCashLedgerTransaction(
      {
        ...state,
        appointment: state.track === 'SIPIL' ? 'Pencari Kerja Sipil' : state.appointment,
        stats: { ...state.stats, mental: clamp(state.stats.mental - 8) },
        civilianCareer: {
          ...career,
          roleId: '',
          roleTitle: 'Tidak Bekerja (Terdampak PHK)',
          monthlySalaryIdr: 0,
          monthsInRole: 0,
          probationMonthsLeft: 0,
          unemployedMonths: 1,
          severanceReceivedIdr: career.severanceReceivedIdr + severanceIdr,
          layoffCount: career.layoffCount + 1,
          jobOffers: generateCivilianJobOffers(state, rng),
          careerHistory: [
            { year, roleTitle: career.roleTitle, employer: career.companyName, outcome: 'Terdampak PHK / Restrukturisasi' },
            ...career.careerHistory,
          ].slice(0, 15),
        },
        logs: [
          {
            id: `log_phk_${year}_${state.age}_${Math.floor(rng() * 9999)}`,
            age: state.age,
            year,
            category: 'karier',
            text: `PHK / Restrukturisasi: Posisi ${career.roleTitle} di ${career.companyName} berakhir karena kondisi pasar. Pesangon Rp ${severanceIdr.toLocaleString('id-ID')} diterima.`,
            deltaSummary: `+Pesangon Rp ${severanceIdr.toLocaleString('id-ID')}`,
            major: true,
          },
          ...state.logs,
        ],
      },
      {
        category: 'CAREER',
        fromAccount: career.companyName,
        toAccount: 'Kas Pribadi',
        deltaCashIdr: severanceIdr,
        note: `Pesangon PHK dari ${career.companyName}`,
      }
    );
    return { state: nextState, note: `Terdampak PHK dari ${career.companyName}. Pesangon +Rp ${severanceIdr.toLocaleString('id-ID')}.` };
  }

  // Promotion evaluation every 12 months if past probation and high performance
  let nextLevel = career.level;
  let nextTitle = career.roleTitle;
  let nextSalary = career.monthlySalaryIdr;
  let promoNote: string | null = null;
  const spec = CIVILIAN_CAREER_CATALOG.find((c) => c.roleId === career.roleId);

  if (spec && nextProbation === 0 && nextMonths % 12 === 0 && career.level < career.maxLevel && nextPerf >= 76) {
    nextLevel = career.level + 1;
    nextTitle = spec.titles[nextLevel - 1] ?? career.roleTitle;
    const region = DOMICILE_REGIONS[state.domicile ?? 'Magelang'] ?? DOMICILE_REGIONS.Magelang;
    nextSalary = Math.round((spec.baseSalariesIdr[nextLevel - 1] ?? career.monthlySalaryIdr) * region.salaryMult);
    promoNote = `Promosi Karier Sipil! Naik menjadi ${nextTitle} (Gaji Rp ${nextSalary.toLocaleString('id-ID')}/bln).`;
  }

  return {
    state: {
      ...state,
      appointment: state.track === 'SIPIL' ? nextTitle : state.appointment,
      civilianCareer: {
        ...career,
        level: nextLevel,
        roleTitle: nextTitle,
        monthlySalaryIdr: nextSalary,
        performanceScore: nextPerf,
        monthsInRole: nextMonths,
        probationMonthsLeft: nextProbation,
        employerSatisfaction: clamp(Math.round(nextPerf * 0.9 + 8)),
      },
      logs: promoNote
        ? [
            {
              id: `log_civ_promo_${year}_${state.age}_${Math.floor(rng() * 9999)}`,
              age: state.age,
              year,
              category: 'karier',
              text: promoNote,
              deltaSummary: nextTitle,
              major: true,
            },
            ...state.logs,
          ]
        : state.logs,
    },
    note: promoNote,
  };
}

export function resignCivilianJob(state: CharacterState): { state: CharacterState; ok: boolean; message: string } {
  const career = state.civilianCareer;
  if (!career || !career.roleId) {
    return { state, ok: false, message: 'Saat ini tidak sedang memegang jabatan karier sipil.' };
  }
  const year = state.simClock?.year ?? state.birthYear + state.age;
  return {
    ok: true,
    message: `Mengundurkan diri secara terhormat dari ${career.roleTitle}.`,
    state: {
      ...state,
      appointment: state.track === 'SIPIL' ? 'Warga Sipil / Pencari Peluang' : state.appointment,
      civilianCareer: {
        ...career,
        roleId: '',
        roleTitle: 'Mengundurkan Diri (Mencari Peluang)',
        monthlySalaryIdr: 0,
        monthsInRole: 0,
        probationMonthsLeft: 0,
        jobOffers: generateCivilianJobOffers(state),
        careerHistory: [
          { year, roleTitle: career.roleTitle, employer: career.companyName, outcome: 'Mengundurkan diri terhormat' },
          ...career.careerHistory,
        ].slice(0, 15),
      },
    },
  };
}

export function changeDomicileRegion(
  state: CharacterState,
  regionId: DomicileRegionId,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (state.prisonState) {
    return { state, ok: false, message: 'Tidak dapat pindah domisili selama masa tahanan.' };
  }
  if ((state.domicile ?? 'Magelang') === regionId) {
    return { state, ok: false, message: `Sudah berdomisili di ${regionId}.` };
  }
  const relocationFee = regionId === 'Luar Negeri' ? 12_000_000 : 2_500_000;
  if (state.cashIdr < relocationFee) {
    return { state, ok: false, message: `Butuh biaya pindah/akomodasi sebesar Rp ${relocationFee.toLocaleString('id-ID')}.` };
  }

  let nextState = recordCashLedgerTransaction(state, {
    category: 'LIVING',
    fromAccount: 'Kas Pribadi',
    toAccount: `Relokasi ${regionId}`,
    deltaCashIdr: -relocationFee,
    note: `Biaya relokasi domisili ke ${DOMICILE_REGIONS[regionId].label}`,
  });

  if (nextState.track !== 'SIPIL' && nextState.track !== 'PENSIUN') {
    nextState = recordMilitaryTransfer(
      nextState,
      `Komando Wilayah ${regionId}`,
      regionId,
      'Relokasi Penugasan Wilayah'
    );
  } else {
    const year = nextState.simClock?.year ?? nextState.birthYear + nextState.age;
    nextState = {
      ...nextState,
      domicile: regionId,
      civilianCareer: nextState.civilianCareer
        ? { ...nextState.civilianCareer, jobOffers: generateCivilianJobOffers({ ...nextState, domicile: regionId }, rng) }
        : nextState.civilianCareer,
      logs: [
        {
          id: `log_reloc_${year}_${nextState.age}_${Math.floor(rng() * 9999)}`,
          age: nextState.age,
          year,
          category: 'kehidupan',
          text: `Berpindah domisili ke ${DOMICILE_REGIONS[regionId].label}. Indeks biaya hidup & pasar kerja lokal disesuaikan.`,
          deltaSummary: regionId,
        },
        ...nextState.logs,
      ],
    };
  }

  return {
    ok: true,
    state: nextState,
    message: `Berhasil pindah ke ${DOMICILE_REGIONS[regionId].label} (-Rp ${relocationFee.toLocaleString('id-ID')}).`,
  };
}
