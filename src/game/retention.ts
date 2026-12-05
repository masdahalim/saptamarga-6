import { recordCashLedgerTransaction } from './economy';
import { getMatraFullName, getRankDisplayName, KORPS_BY_MATRA } from './ranks';
import type {
  AncestorRecord,
  BatchRival,
  CharacterState,
  DossierCardSummary,
  Matra,
  MedalCatalogEntry,
  OperationStageChoice,
  OperationStageScenario,
  RetentionDayId,
  RetentionLegacyTraitId,
  RetentionProgress,
  SpecialAssignmentSpec,
  TacticalStance,
} from './types';

const RIVAL_FIRST_NAMES = [
  'Bagaskara',
  'Mahendra',
  'Naufal',
  'Rizky',
  'Rendra',
  'Dimas',
  'Farhan',
  'Andika',
  'Kurnia',
  'Surya',
  'Tegar',
  'Reza',
];

const RIVAL_LAST_NAMES = [
  'Kencana',
  'Wirawan',
  'Purnomo',
  'Hartono',
  'Harahap',
  'Utomo',
  'Setiawan',
  'Simanjuntak',
  'Adiputra',
  'Lesmana',
];

const RIVAL_CITIES = [
  'Magelang',
  'Bandung',
  'Surabaya',
  'Solo',
  'Medan',
  'Malang',
  'Semarang',
  'Makassar',
];

const PERSONALITIES: BatchRival['personality'][] = [
  'Ambisius',
  'Sportif',
  'Perfeksionis',
];

export function generateBatchRivals(
  player: Pick<CharacterState, 'firstName' | 'familyName' | 'matra' | 'samaptaScore' | 'rankOrder'>,
  stage: 'SMA' | 'DIKMA',
  rng: () => number = Math.random
): BatchRival[] {
  const playerFull = `${player.firstName} ${player.familyName}`;
  const matras: Matra[] = ['AD', 'AL', 'AU'];
  const usedNames = new Set<string>([playerFull]);
  const rivals: BatchRival[] = [];

  for (let i = 0; i < 3; i++) {
    let name = '';
    for (let attempt = 0; attempt < 20; attempt++) {
      const f = RIVAL_FIRST_NAMES[Math.floor(rng() * RIVAL_FIRST_NAMES.length)];
      const l = RIVAL_LAST_NAMES[Math.floor(rng() * RIVAL_LAST_NAMES.length)];
      const candidate = `${f} ${l}`;
      if (!usedNames.has(candidate)) {
        name = candidate;
        usedNames.add(candidate);
        break;
      }
    }
    if (!name) name = `Taruna Rival ${i + 1}`;

    const matra: Matra =
      stage === 'DIKMA' && player.matra && i === 0
        ? player.matra
        : matras[(i + Math.floor(rng() * 3)) % 3];
    const korpsPool = KORPS_BY_MATRA[matra];
    const korps = korpsPool[Math.floor(rng() * korpsPool.length)].id;
    const baseSamapta =
      stage === 'SMA'
        ? Math.max(42, Math.min(82, (player.samaptaScore || 55) + (i === 0 ? 6 : i === 1 ? 1 : -5)))
        : Math.max(66, Math.min(92, (player.samaptaScore || 75) + (i === 0 ? 5 : i === 1 ? 0 : -4)));
    const startRank =
      stage === 'SMA'
        ? -1
        : Math.max(0, player.rankOrder >= 0 ? player.rankOrder : i === 0 ? 12 : i === 1 ? 6 : 0);

    rivals.push({
      id: `rival_${stage.toLowerCase()}_${i + 1}`,
      name,
      originCity: RIVAL_CITIES[Math.floor(rng() * RIVAL_CITIES.length)],
      matra,
      korps,
      batchStage: stage,
      rankOrder: startRank,
      samaptaScore: Math.round(baseSamapta),
      medalsCount: stage === 'DIKMA' ? (i === 0 ? 1 : 0) : 0,
      personality: PERSONALITIES[i % PERSONALITIES.length],
      closeness: 48 + Math.floor(rng() * 18),
    });
  }

  return rivals;
}

export function progressBatchRivalsOnYear(
  rivals: BatchRival[] | undefined,
  playerAge: number,
  playerTrack: CharacterState['track'],
  rng: () => number = Math.random
): BatchRival[] {
  if (!rivals || rivals.length === 0) return [];
  return rivals.map((r) => {
    let rankOrder = r.rankOrder;
    let batchStage = r.batchStage;
    let samaptaScore = r.samaptaScore;
    let medalsCount = r.medalsCount;

    // Auto-graduate rivals into TNI around age 18-19 if still at SMA stage
    if (batchStage === 'SMA' && playerAge >= 18) {
      batchStage = 'DIKMA';
      rankOrder = r.personality === 'Ambisius' ? 12 : r.personality === 'Perfeksionis' ? 6 : 0;
      samaptaScore = Math.max(samaptaScore, 68 + Math.floor(rng() * 12));
    } else if (batchStage === 'DIKMA' && playerAge < 58 && rankOrder >= 0 && rankOrder < 21) {
      // Realistic steady rank progression every few years
      const promoChance = r.personality === 'Ambisius' ? 0.34 : 0.26;
      if (rng() < promoChance) {
        rankOrder = Math.min(21, rankOrder + 1);
      }
      if (rng() < 0.16 && medalsCount < 8) {
        medalsCount += 1;
      }
      const deltaSam = Math.floor(rng() * 5) - 2;
      samaptaScore = Math.max(55, Math.min(98, samaptaScore + deltaSam));
    }

    // Small decay after age 50 unless retired
    if (playerTrack === 'PENSIUN' && playerAge >= 58) {
      samaptaScore = Math.max(45, samaptaScore - 2);
    }

    return {
      ...r,
      batchStage,
      rankOrder,
      samaptaScore,
      medalsCount,
    };
  });
}

// =========================================================================
// ROADMAP MISI 7 HARI (DAY 1 - DAY 7 RETENTION)
// =========================================================================

export interface RetentionMissionSpec {
  day: RetentionDayId;
  title: string;
  objective: string;
  rewardLabel: string;
  cashBonusIdr: number;
  statDelta?: { fitness?: number; discipline?: number; mental?: number; meritPoints?: number };
  checkComplete: (state: CharacterState, progress: RetentionProgress) => boolean;
}

export const RETENTION_MISSION_ROADMAP: RetentionMissionSpec[] = [
  {
    day: 1,
    title: 'Hari 1 · Langkah Awal Kesatria',
    objective: 'Mulai perjalanan hidup (capai usia 3+ thn atau mode Fast-Track 18 thn).',
    rewardLabel: '+Rp 1.000.000 · +4 Mental',
    cashBonusIdr: 1_000_000,
    statDelta: { mental: 4 },
    checkComplete: (s) => s.age >= 3,
  },
  {
    day: 2,
    title: 'Hari 2 · Tempa Fisik Samapta',
    objective: 'Selesaikan minimal 1 latihan di tab Latihan (Skor Samapta > 0).',
    rewardLabel: '+3 Fisik · +3 Disiplin',
    cashBonusIdr: 0,
    statDelta: { fitness: 3, discipline: 3 },
    checkComplete: (s) => s.samaptaScore > 0,
  },
  {
    day: 3,
    title: 'Hari 3 · Mengenal Rival & Korsa',
    objective: 'Aktifkan 3 Rival Seangkatan (usia 15+ / Dikma) atau bina interaksi keluarga.',
    rewardLabel: '+Rp 1.500.000 · +4 Mental',
    cashBonusIdr: 1_500_000,
    statDelta: { mental: 4 },
    checkComplete: (s) =>
      (s.rivals?.length ?? 0) >= 3 || s.family.some((m) => m.closeness >= 94),
  },
  {
    day: 4,
    title: 'Hari 4 · Sumpah Prajurit Muda',
    objective: 'Lulus seleksi TNI (pangkat minimal Prada/Serda/Letda) atau capai Reputasi >= 62.',
    rewardLabel: '+Rp 2.500.000 · +15 Jasa',
    cashBonusIdr: 2_500_000,
    statDelta: { meritPoints: 15 },
    checkComplete: (s) => s.rankOrder >= 0 || s.reputation >= 62,
  },
  {
    day: 5,
    title: 'Hari 5 · Uji Nyali Lapangan',
    objective: 'Tuntaskan 1 operasi lapangan / naik pangkat 1x / selesaikan 2x seleksi.',
    rewardLabel: '+20 Jasa · +5 Mental',
    cashBonusIdr: 0,
    statDelta: { meritPoints: 20, mental: 5 },
    checkComplete: (s, p) =>
      p.hasCompletedTacticalOp ||
      p.hasPromotedRank ||
      s.missionsCompleted >= 1 ||
      s.failedEnlistmentCount >= 2,
  },
  {
    day: 6,
    title: 'Hari 6 · Kemandirian & Kehormatan',
    objective: 'Miliki total harta >= Rp 25 Juta atau raih minimal 1 Satya Lencana.',
    rewardLabel: '+Rp 5.000.000 · +10 Jasa',
    cashBonusIdr: 5_000_000,
    statDelta: { meritPoints: 10 },
    checkComplete: (s) => {
      const assets = (s.assets ?? []).reduce((acc, a) => acc + a.valueIdr, 0);
      return s.cashIdr + s.investmentsIdr + assets >= 25_000_000 || s.medals.length >= 1;
    },
  },
  {
    day: 7,
    title: 'Hari 7 · Legasi Saptamarga',
    objective: 'Capai pangkat Bintara/Perwira (atau Generasi 2+) dan kumpulkan 1+ prestasi.',
    rewardLabel: 'Buka Legacy Trait Langka (Koneksi Mabes / Darah Komando)',
    cashBonusIdr: 7_500_000,
    statDelta: { meritPoints: 25, discipline: 4 },
    checkComplete: (s) =>
      (s.rankOrder >= 6 || s.generation >= 2 || s.peakRankOrder >= 6) &&
      (s.achievements.length >= 1 || s.missionsCompleted >= 1),
  },
];

export function createInitialRetentionProgress(today = new Date().toISOString().slice(0, 10)): RetentionProgress {
  return {
    claimedDays: [],
    unlockedLegacyTraits: [],
    hasCompletedTacticalOp: false,
    hasPromotedRank: false,
    firstPlayDate: today,
    lastPlayDate: today,
  };
}

export function isRetentionDayUnlocked(
  day: RetentionDayId,
  progress: RetentionProgress
): boolean {
  if (day === 1) return true;
  const prevDay = (day - 1) as RetentionDayId;
  return progress.claimedDays.includes(prevDay);
}

export function claimRetentionMission(
  state: CharacterState,
  progress: RetentionProgress,
  day: RetentionDayId,
  chosenLegacyTrait: RetentionLegacyTraitId = 'Koneksi Mabes'
): {
  ok: boolean;
  message: string;
  state: CharacterState;
  progress: RetentionProgress;
} {
  const spec = RETENTION_MISSION_ROADMAP.find((m) => m.day === day);
  if (!spec) {
    return { ok: false, message: 'Misi harian tidak ditemukan.', state, progress };
  }
  if (progress.claimedDays.includes(day)) {
    return { ok: false, message: `${spec.title} sudah diklaim.`, state, progress };
  }
  if (!isRetentionDayUnlocked(day, progress)) {
    return {
      ok: false,
      message: `Selesaikan dan klaim misi Hari ke-${day - 1} terlebih dahulu.`,
      state,
      progress,
    };
  }
  if (!spec.checkComplete(state, progress)) {
    return {
      ok: false,
      message: `Syarat misi belum terpenuhi: ${spec.objective}`,
      state,
      progress,
    };
  }

  const nextClaimed = [...progress.claimedDays, day];
  const nextLegacyTraits = [...progress.unlockedLegacyTraits];
  const nextCharTraits = [...(state.traits ?? [])];

  if (day === 7) {
    if (!nextLegacyTraits.includes(chosenLegacyTrait)) {
      nextLegacyTraits.push(chosenLegacyTrait);
    }
    if (!nextCharTraits.includes(chosenLegacyTrait)) {
      nextCharTraits.push(chosenLegacyTrait);
    }
  }

  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const nextStats = {
    ...state.stats,
    fitness: clamp(state.stats.fitness + (spec.statDelta?.fitness ?? 0)),
    discipline: clamp(state.stats.discipline + (spec.statDelta?.discipline ?? 0)),
    mental: clamp(state.stats.mental + (spec.statDelta?.mental ?? 0)),
  };

  let nextState: CharacterState = {
    ...state,
    meritPoints: state.meritPoints + (spec.statDelta?.meritPoints ?? 0),
    stats: nextStats,
    traits: nextCharTraits,
  };
  if (spec.cashBonusIdr > 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'EVENT',
      fromAccount: `Misi Harian (${spec.title})`,
      toAccount: 'Kas Pribadi',
      deltaCashIdr: spec.cashBonusIdr,
      note: `Hadiah ${spec.title}`,
    });
  }

  const nextProgress: RetentionProgress = {
    ...progress,
    claimedDays: nextClaimed,
    unlockedLegacyTraits: nextLegacyTraits,
  };

  const msg =
    day === 7
      ? `Target Operasi Hari ke-7 TUNTAS! Legacy Trait langka "${chosenLegacyTrait}" kini terbuka permanen lintas generasi!`
      : `Hadiah ${spec.title} diklaim: ${spec.rewardLabel}!`;

  return { ok: true, message: msg, state: nextState, progress: nextProgress };
}

// =========================================================================
// MINI-GAME KEPUTUSAN OPERASI (2-3 SKENARIO BERANTAI)
// =========================================================================

export const OPERATION_STAGE_SCENARIOS: OperationStageScenario[] = [
  {
    stageNumber: 1,
    title: 'Tahap 1 · Penyusupan & Akses Sektor',
    briefing: 'Patroli musuh melintas di jalur utama malam hari sebelum mencapai titik sasaran.',
    choices: [
      {
        id: 'op_s1_intel',
        label: 'Peta Celah Buta Radar & Sinyal Sandi (Uji Cerdas)',
        primaryStat: 'intellect',
        difficultyMod: 0,
        bonusMerit: 5,
        successNote: 'Analisis peta menembus celah patroli tanpa terdeteksi.',
        failNote: 'Sensor perimeter sempat berbunyi; regu berpindah cepat.',
      },
      {
        id: 'op_s1_samapta',
        label: 'Lintas Medan Terjal & Panjat Tebing (Uji Samapta)',
        primaryStat: 'samapta',
        difficultyMod: 2,
        bonusMerit: 6,
        successNote: 'Stamina prima menaklukkan tebing curam dalam senyap.',
        failNote: 'Medan licin menguras stamina fisik sebelum kontak.',
      },
      {
        id: 'op_s1_mental',
        label: 'Kamufase Hening Menunggu Pergantian Jaga (Uji Mental)',
        primaryStat: 'mental',
        difficultyMod: -2,
        bonusMerit: 4,
        successNote: 'Ketahanan mental tinggi menjaga regu tak bergerak hingga aman.',
        failNote: 'Tekanan dingin hutan menurunkan fokus regu.',
      },
    ],
  },
  {
    stageNumber: 2,
    title: 'Tahap 2 · Titik Kontak & Eksekusi',
    briefing: 'Penjaga bersenjata berada di perimeter inti sasaran dengan jarak pandang terbatas.',
    choices: [
      {
        id: 'op_s2_intel',
        label: 'Ganggu Frekuensi Radio & Serangan Pengalih (Uji Cerdas)',
        primaryStat: 'intellect',
        difficultyMod: 2,
        bonusMerit: 7,
        successNote: 'Komunikasi lawan lumpuh total; posisi sasaran diamankan!',
        failNote: 'Frekuensi cadangan lawan aktif memicu tembakan balasan.',
      },
      {
        id: 'op_s2_samapta',
        label: 'Serbuan Taktis Jarak Dekat Berantai (Uji Samapta)',
        primaryStat: 'samapta',
        difficultyMod: 4,
        bonusMerit: 8,
        successNote: 'Kecepatan manuver & bidikan Samapta melumpuhkan penjaga seketika!',
        failNote: 'Baku tembak singkat menyebabkan goresan luka ringan.',
      },
      {
        id: 'op_s2_mental',
        label: 'Komando Tenang & Negosiasi Tekanan Psikologis (Uji Mental)',
        primaryStat: 'mental',
        difficultyMod: 0,
        bonusMerit: 5,
        successNote: 'Kewibawaan komando membuat lawan menyerah tanpa korban jiwa.',
        failNote: 'Negosiasi buntu memaksa regu mengambil jalur evakuasi darurat.',
      },
    ],
  },
  {
    stageNumber: 3,
    title: 'Tahap 3 · Ekstraksi & Penyelamatan Regu',
    briefing: 'Bantuan lawan mulai merapat ke zona pendaratan helikopter; waktu ekstraksi 4 menit.',
    choices: [
      {
        id: 'op_s3_intel',
        label: 'Hitung Koordinat Asap & Titik Jemput Alternatif (Uji Cerdas)',
        primaryStat: 'intellect',
        difficultyMod: 0,
        bonusMerit: 6,
        successNote: 'Helikopter mendarat tepat di titik jemput sekunder tanpa hambatan.',
        failNote: 'Koordinat terkendala kabut; pendaratan mundur beberapa menit.',
      },
      {
        id: 'op_s3_samapta',
        label: 'Lari Paksa Bawa Beban Penuh Menuju Zona Hijau (Uji Samapta)',
        primaryStat: 'samapta',
        difficultyMod: 2,
        bonusMerit: 7,
        successNote: 'Daya tahan lari Samapta membawa seluruh anggota & berkas selamat.',
        failNote: 'Kelelahan fisik berat saat mencapai titik ekstraksi.',
      },
      {
        id: 'op_s3_mental',
        label: 'Tahan Barisan Belakang Hingga Semua Naik (Uji Mental)',
        primaryStat: 'mental',
        difficultyMod: 3,
        bonusMerit: 9,
        successNote: 'Keberanian komandan menyelamatkan seluruh regu penuh kehormatan!',
        failNote: 'Tekanan tembakan penutup menguras energi mental regu.',
      },
    ],
  },
];

export function computeOperationChoiceOdds(
  state: CharacterState,
  choice: OperationStageChoice,
  stance: TacticalStance = 'seimbang'
): number {
  const statVal =
    choice.primaryStat === 'intellect'
      ? state.stats.intellect
      : choice.primaryStat === 'samapta'
      ? Math.max(state.samaptaScore, Math.round((state.stats.fitness + state.samaptaScore) / 2))
      : state.stats.mental;

  const hasCommandoTrait = (state.traits ?? []).includes('Darah Komando') ? 10 : 0;
  const stanceBonus = stance === 'hati_hati' ? 6 : stance === 'agresif' ? -5 : 0;
  const raw = 38 + (statVal - 50) * 0.72 - choice.difficultyMod + stanceBonus + hasCommandoTrait;
  const basePassOdds = Math.max(25, Math.min(96, Math.round(raw)));
  if (state.difficulty === 'HARDCORE') {
    const failOdds = 100 - basePassOdds;
    return Math.max(15, Math.min(92, Math.round(100 - failOdds * 2)));
  }
  return basePassOdds;
}

export function resolveOperationChainOutcome(
  state: CharacterState,
  spec: SpecialAssignmentSpec,
  stance: TacticalStance,
  stageResults: { stageNumber: number; passed: boolean; bonusMerit: number; note: string }[],
  rng: () => number = Math.random
): {
  state: CharacterState;
  success: boolean;
  message: string;
} {
  const passes = stageResults.filter((r) => r.passed).length;
  const totalStages = stageResults.length;
  const success = passes >= Math.ceil(totalStages * 0.66); // e.g. 2 of 3 stages passed
  const extraMerit = stageResults.reduce((acc, r) => acc + (r.passed ? r.bonusMerit : 0), 0);
  const stanceMult = stance === 'agresif' ? 1.35 : stance === 'hati_hati' ? 0.85 : 1;
  const year = state.birthYear + state.age;
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  if (success) {
    const newMedals = [...state.medals];
    const earnedNewMedal = Boolean(spec.medalReward && !newMedals.includes(spec.medalReward));
    if (spec.medalReward && earnedNewMedal) {
      newMedals.push(spec.medalReward);
    }
    const repGain = Math.round(spec.reputationGain * stanceMult);
    const meritGain = Math.round((spec.meritGain + extraMerit) * stanceMult);
    const cashBonus = Math.round(spec.cashBonusIdr * stanceMult);
    const healthCost = Math.max(2, spec.successHealthCost - (passes === totalStages ? 2 : 0));

    const msg = `${spec.codename} TUNTAS (${passes}/${totalStages} Tahap Taktis Berhasil)! Reputasi +${repGain}, Jasa +${meritGain}, Tunjangan ${new Intl.NumberFormat('id-ID').format(cashBonus)}.${earnedNewMedal ? ` Meraih ${spec.medalReward}!` : ''}`;

    const ledgered = recordCashLedgerTransaction(
      {
        ...state,
        fatigue: clamp((state.fatigue ?? 0) + 20),
        reputation: clamp(state.reputation + repGain),
        meritPoints: state.meritPoints + meritGain,
        missionsCompleted: state.missionsCompleted + 1,
        medals: newMedals,
        stats: {
          ...state.stats,
          fitness: clamp(state.stats.fitness + 2),
          discipline: clamp(state.stats.discipline + 3),
          intellect: clamp(state.stats.intellect + 2),
          health: clamp(state.stats.health - healthCost),
          mental: clamp(state.stats.mental - Math.max(2, spec.successMentalCost - 2)),
        },
        logs: [
          {
            id: `log_op_${year}_${Math.floor(rng() * 1_000_000)}`,
            age: state.age,
            year,
            category: 'operasi',
            text: msg,
            deltaSummary: `Operasi ${passes}/${totalStages} · +${meritGain} Jasa`,
          },
          ...state.logs,
        ],
      },
      {
        category: 'CAREER',
        fromAccount: `Tunjangan Operasi ${spec.codename}`,
        toAccount: 'Kas Pribadi',
        deltaCashIdr: cashBonus,
        note: `Tunjangan operasi khusus ${spec.codename}`,
      }
    );

    return {
      success: true,
      message: msg,
      state: ledgered,
    };
  }

  const healthLoss = Math.max(8, spec.failureHealthLoss - passes * 3);
  const mentalLoss = Math.max(6, spec.failureMentalLoss - passes * 2);
  const nextHealth = clamp(state.stats.health - healthLoss);
  const alive = nextHealth > 0;
  const msg = !alive
    ? `${spec.codename} GAGAL (${passes}/${totalStages} Tahap): Gugur dalam kontak senjata.`
    : `${spec.codename} GAGAL (${passes}/${totalStages} Tahap Taktis Berhasil). Regu mundur dengan cedera (Kes -${healthLoss}, Mental -${mentalLoss}).`;

  return {
    success: false,
    message: msg,
    state: {
      ...state,
      alive,
      causeOfDeath: alive ? state.causeOfDeath : `Gugur dalam operasi ${spec.codename}.`,
      fatigue: clamp((state.fatigue ?? 0) + 22),
      reputation: clamp(state.reputation - 5),
      meritPoints: Math.max(0, state.meritPoints - 4),
      injuryRecoveryYears: Math.max(state.injuryRecoveryYears, 1),
      stats: {
        ...state.stats,
        health: nextHealth,
        mental: clamp(state.stats.mental - mentalLoss),
      },
      logs: [
        {
          id: `log_opf_${year}_${Math.floor(rng() * 1_000_000)}`,
          age: state.age,
          year,
          category: 'operasi',
          text: msg,
          deltaSummary: `Gagal ${passes}/${totalStages} · Kes -${healthLoss}`,
        },
        ...state.logs,
      ],
    },
  };
}

// =========================================================================
// LEMARI MEDALI & RINGKASAN KARTU ARSIP PRAJURIT
// =========================================================================

export const MEDAL_GALLERY_CATALOG: MedalCatalogEntry[] = [
  {
    id: 'satya_dharma_nusa',
    name: 'Satya Lencana Dharma Nusa',
    category: 'Satgas',
    howToEarn: 'Tuntaskan Satgas Pengamanan Perbatasan (Pamtas).',
  },
  {
    id: 'satya_wira_dharma',
    name: 'Satya Lencana Wira Dharma',
    category: 'Satgas',
    howToEarn: 'Selesaikan penugasan Satgas Pulau Terluar & Perairan Natuna.',
  },
  {
    id: 'satya_santi_dharma',
    name: 'Satya Lencana Santi Dharma PBB',
    category: 'Satgas',
    howToEarn: 'Bertugas pada Misi Perdamaian Dunia Kontingen Garuda PBB.',
  },
  {
    id: 'satya_wira_karya',
    name: 'Satya Lencana Wira Karya',
    category: 'Pengabdian',
    howToEarn: 'Tuntaskan 5+ misi operasi teritorial & lapangan TNI.',
  },
  {
    id: 'satya_dharma_bakti_khusus',
    name: 'Satya Lencana Dharma Bakti Khusus',
    category: 'Operasi Khusus',
    howToEarn: 'Berhasil menuntaskan OPS KILAT GARUDA (Pembebasan Sandera).',
  },
  {
    id: 'satya_kesetiaan_operasi',
    name: 'Satya Lencana Kesetiaan Operasi',
    category: 'Operasi Khusus',
    howToEarn: 'Berhasil dalam OPS TRISULA NUSANTARA (Keamanan Maritim).',
  },
  {
    id: 'bintang_yudha',
    name: 'Bintang Jasa Yudha Pratama',
    category: 'Kehormatan Tinggi',
    howToEarn: 'Menuntaskan OPS RAJAWALI UTAMA (Operasi Strategis Rahasia).',
  },
  {
    id: 'bintang_nararya',
    name: 'Bintang Kartika / Jalasena / Swa Bhuwana Nararya',
    category: 'Kehormatan Tinggi',
    howToEarn: 'Menuntaskan Komando Tugas Gabungan Strategis Nasional.',
  },
];

export function computeDynastyScore(state: CharacterState): number {
  const assetTotal = (state.assets ?? []).reduce((acc, a) => acc + a.valueIdr, 0);
  const netWorth = Math.max(0, state.cashIdr + state.investmentsIdr + assetTotal);
  const raw = Math.max(
    10,
    (Math.max(0, state.peakRankOrder + 1)) * 140 +
      state.missionsCompleted * 75 +
      state.medals.length * 100 +
      state.totalYearsServed * 20 +
      Math.min(2000, Math.floor(netWorth / 25_000_000) * 10) +
      state.generation * 150 +
      (state.ambition?.completed ? 250 : 0) -
      (state.ptdh || state.prisonState ? 300 : 0)
  );
  if (state.difficulty === 'IRONMAN') return Math.round(raw * 2.4);
  if (state.difficulty === 'HARDCORE') return raw * 2;
  if (state.difficulty === 'STORY') return Math.round(raw * 0.85);
  return raw;
}

export function buildDossierCardSummary(
  character: CharacterState,
  ancestors: AncestorRecord[]
): DossierCardSummary {
  const activeAssets = (character.assets ?? []).reduce((acc, a) => acc + a.valueIdr, 0);
  const activeNetWorth = character.cashIdr + character.investmentsIdr + activeAssets;
  const ancestorWealth = ancestors.reduce((acc, a) => acc + a.finalCashIdr, 0);

  const highestRankOrder = Math.max(
    character.peakRankOrder,
    ...ancestors.map((a) => a.peakRankOrder)
  );
  const highestMatra =
    character.peakRankOrder >= highestRankOrder
      ? character.matra
      : ancestors.find((a) => a.peakRankOrder === highestRankOrder)?.matra ?? character.matra;

  const uniqueMedals = new Set<string>([
    ...character.medals,
    ...ancestors.flatMap((a) => a.medals),
  ]);

  const ancestorScore = ancestors.reduce((acc, a) => acc + (a.dynastyScore ?? 0), 0);
  const totalDynastyScore = computeDynastyScore(character) + ancestorScore;

  return {
    fullName: `${character.firstName} ${character.familyName}`,
    generation: character.generation,
    matraName: getMatraFullName(character.matra),
    peakRankName: getRankDisplayName(highestRankOrder, highestMatra),
    appointment: character.appointment,
    missionsCompleted: character.missionsCompleted,
    medalsCount: uniqueMedals.size,
    dynastyWealthIdr: activeNetWorth + ancestorWealth,
    legacyTraits: (character.traits ?? []).filter(
      (t) => t === 'Koneksi Mabes' || t === 'Darah Komando' || t === 'Tuntaskan Mimpi Ayah'
    ),
    yearsServed: character.totalYearsServed,
    difficulty: character.difficulty ?? 'REGULER',
    dynastyScore: totalDynastyScore,
  };
}
