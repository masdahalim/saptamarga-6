import { PROVISIONAL_NPC_BALANCING } from './balancing';
import { recordCashLedgerTransaction } from './economy';
import { clampStat, formatIdr } from './engine';
import { ensureRelationDimensions } from './society';
import type {
  CharacterState,
  FloatingWorldPopup,
  MapZoneId,
  NpcContact,
  NpcPersonality,
} from './types';

export type NpcInteractionKind = 'sapa' | 'kolaborasi' | 'bimbingan' | 'konfrontasi';

export function createInitialNpcsForCharacter(
  state: CharacterState,
  rng: () => number = Math.random
): NpcContact[] {
  const isSoldier = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const baseAge = Math.max(18, state.age);
  const year = state.simClock?.year ?? state.birthYear + state.age;

  const list: NpcContact[] = [
    {
      id: 'npc_mentor_samapta',
      name: 'Serka (Purn.) Darmawan',
      age: Math.min(62, Math.max(38, baseAge + 24)),
      gender: 'L',
      role: 'Mentor',
      profession: 'Pelatih Jasmani Garnisun',
      personality: 'Tegas',
      ambition: 'Mencetak taruna dan prajurit berstamina baja.',
      reputation: 78,
      relationship: state.background === 'PRAJURIT' ? 42 : 25,
      trust: state.background === 'PRAJURIT' ? 45 : 30,
      loyalty: 65,
      alive: true,
      married: true,
      careerStage: 'Instruktur Senior Lapangan Samapta',
      homeZone: 'samapta',
      interactionHistory: [
        `[${year}] Mengawasi latihan jasmani di Lapangan Samapta.`,
      ],
      lastInteractionDay: -99,
    },
    {
      id: 'npc_rival_seangkatan',
      name: state.gender === 'L' ? 'Raka Pratama' : 'Nadya Kusuma',
      age: baseAge,
      gender: state.gender,
      role: 'Rival',
      profession: isSoldier ? 'Prajurit Seangkatan' : 'Pendaftar Seleksi TNI & Taruna',
      personality: 'Ambisius',
      ambition: 'Meraih peringkat teratas Sidang Pantukhir dan jabatan komando.',
      reputation: 64,
      relationship: 12,
      trust: 22,
      loyalty: 35,
      alive: true,
      married: false,
      careerStage: isSoldier ? 'Dinas Aktif Satu Angkatan' : 'Persiapan Seleksi',
      homeZone: 'markas',
      interactionHistory: [
        `[${year}] Ditemui di Balai Rekrutmen & Markas Komando.`,
      ],
      lastInteractionDay: -99,
    },
    {
      id: 'npc_kampus_academic',
      name: 'Dr. Dewi Lestari',
      age: Math.min(58, Math.max(32, baseAge + 14)),
      gender: 'P',
      role: 'Rekan',
      profession: 'Dosen Strategi & Pembina Akademik',
      personality: 'Loyal',
      ambition: 'Memajukan pendidikan perwira dan keilmuan pertahanan.',
      reputation: 81,
      relationship: 28,
      trust: 40,
      loyalty: 60,
      alive: true,
      married: rng() < 0.7,
      careerStage: 'Dosen Tetap Lemdik & Kampus',
      homeZone: 'kampus',
      interactionHistory: [
        `[${year}] Mengajar kelas taktik dan bahasa di Kampus.`,
      ],
      lastInteractionDay: -99,
    },
    {
      id: 'npc_bisnis_merchant',
      name: 'Hendra Kusuma',
      age: Math.min(55, Math.max(28, baseAge + 11)),
      gender: 'L',
      role: 'Rekanan Bisnis',
      profession: 'Pengusaha Logistik & Ritel Garnisun',
      personality: 'Pragmatis',
      ambition: 'Memperluas rantai pasok niaga di sekitar garnisun.',
      reputation: 68,
      relationship: 20,
      trust: 30,
      loyalty: 48,
      alive: true,
      married: true,
      careerStage: 'Pemilik Kios & Gudang Logistik',
      homeZone: 'bisnis',
      interactionHistory: [
        `[${year}] Membuka peluang kerja sama di Distrik Usaha.`,
      ],
      lastInteractionDay: -99,
    },
    {
      id: 'npc_markas_atasan',
      name: 'Mayor Inf. Budi Santoso',
      age: Math.min(56, Math.max(34, baseAge + 17)),
      gender: 'L',
      role: 'Atasan',
      profession: 'Perwira Staf Personel & Penguji',
      personality: 'Tegas',
      ambition: 'Menjaga standar disiplin dan rekrutmen yang bersih.',
      reputation: 82,
      relationship: 15,
      trust: 26,
      loyalty: 70,
      alive: true,
      married: true,
      careerStage: 'Perwira Menengah Staf Komando',
      homeZone: 'markas',
      interactionHistory: [
        `[${year}] Bertugas di meja administrasi Markas Komando.`,
      ],
      lastInteractionDay: -99,
    },
    {
      id: 'npc_bayangan_informan',
      name: 'Joko "Dermaga" Wijanarko',
      age: Math.min(59, Math.max(31, baseAge + 13)),
      gender: 'L',
      role: 'Kontak Bayangan',
      profession: 'Perantara Informasi Pelabuhan Tua',
      personality: 'Licik',
      ambition: 'Menguasai informasi arus barang dan pergerakan intelijen.',
      reputation: 34,
      relationship: 0,
      trust: 14,
      loyalty: 25,
      alive: true,
      married: false,
      careerStage: 'Informan Lepas Dermaga Tua',
      homeZone: 'bayangan',
      interactionHistory: [
        `[${year}] Terlihat mengawasi perairan di Dermaga Bayangan.`,
      ],
      lastInteractionDay: -99,
    },
  ];

  return list.map((npc) => ({
    ...npc,
    salaryBandIdr: npc.role === 'Atasan' ? 14_000_000 : npc.role === 'Rekanan Bisnis' ? 18_000_000 : 7_500_000,
    childrenCount: npc.married ? 1 : 0,
    domicile: state.domicile ?? 'Magelang',
    memoryTags: [],
    relationDimensions: ensureRelationDimensions(npc),
  }));
}

export function ensureNpcsForCharacter(
  state: CharacterState,
  rng: () => number = Math.random
): NpcContact[] {
  if (Array.isArray(state.npcs) && state.npcs.length >= 4) {
    return state.npcs;
  }
  return createInitialNpcsForCharacter(state, rng);
}

const PERSONALITY_PROMOTIONS: Record<NpcPersonality, string[]> = {
  Tegas: ['Komandan Detasemen', 'Instruktur Kepala', 'Perwira Penguji Utama'],
  Ambisius: ['Letnan Satu Lapangan', 'Kepala Seksi Operasi', 'Komandan Batalyon'],
  Loyal: ['Wakil Dekan Pertahanan', 'Koordinator Riset', 'Pembina Taruna'],
  Pragmatis: ['Direktur Logistik', 'Mitra Kontrak Sipil', 'Pemilik Jaringan Toko'],
  Licik: ['Broker Jalur Pelabuhan', 'Pengendali Arus Informasi', 'Kolektor Dermaga'],
};

export function advanceNpcsOverTime(
  npcs: NpcContact[],
  simYear: number,
  options: { isNewYear: boolean; isWeeklyTick?: boolean },
  rng: () => number = Math.random
): { npcs: NpcContact[]; notes: string[] } {
  const notes: string[] = [];

  const updated = npcs.map((npc) => {
    if (!npc.alive) return npc;

    let nextAge = npc.age;
    let nextMarried = npc.married;
    let nextCareer = npc.careerStage;
    let nextAlive: boolean = npc.alive;
    let nextRep = npc.reputation;
    let nextRel = npc.relationship;
    const nextHist = [...npc.interactionHistory];

    if (options.isNewYear) {
      nextAge += 1;

      if (!nextMarried && nextAge >= 23 && nextAge <= 42 && rng() < 0.14) {
        nextMarried = true;
        nextHist.unshift(`[${simYear}] Menikah dan membangun keluarga baru.`);
      }

      if (rng() < 0.18) {
        const pool = PERSONALITY_PROMOTIONS[npc.personality] ?? PERSONALITY_PROMOTIONS.Loyal;
        const candidate = pool[Math.floor(rng() * pool.length) % pool.length];
        if (candidate && candidate !== nextCareer) {
          nextCareer = candidate;
          nextRep = clampStat(nextRep + 3);
          nextHist.unshift(`[${simYear}] Perkembangan karier: ${candidate}.`);
          notes.push(`${npc.name} kini menjabat sebagai ${candidate}.`);
        }
      }

      // Natural mortality for older NPCs
      if (nextAge >= 72 && rng() < (nextAge - 68) * 0.04) {
        nextAlive = false;
        nextHist.unshift(`[${simYear}] Wafat pada usia ${nextAge} tahun.`);
        notes.push(`Kabar duka: ${npc.name} meninggal dunia pada usia ${nextAge} tahun.`);
      }
    } else if (options.isWeeklyTick && rng() < 0.06) {
      // Subtle ambient shift in relationship or reputation
      const drift = rng() < 0.5 ? 1 : -1;
      nextRel = Math.max(-100, Math.min(100, nextRel + drift));
    }

    return {
      ...npc,
      age: nextAge,
      alive: nextAlive,
      married: nextMarried,
      careerStage: nextCareer,
      reputation: nextRep,
      relationship: nextRel,
      interactionHistory: nextHist.slice(0, 12),
    };
  });

  return { npcs: updated, notes };
}

export interface NpcInteractionResult {
  state: CharacterState;
  ok: boolean;
  message: string;
  popups: Omit<FloatingWorldPopup, 'id'>[];
}

export function getNpcsForZone(state: CharacterState, zoneId: MapZoneId): NpcContact[] {
  const list = ensureNpcsForCharacter(state);
  return list.filter((n) => n.homeZone === zoneId);
}

export function interactWithNpc(
  state: CharacterState,
  npcId: string,
  action: NpcInteractionKind,
  rng: () => number = Math.random
): NpcInteractionResult {
  if (!state.alive) {
    return { state, ok: false, message: 'Karakter telah wafat.', popups: [] };
  }

  const npcs = ensureNpcsForCharacter(state);
  const target = npcs.find((n) => n.id === npcId);
  if (!target) {
    return { state, ok: false, message: 'Kontak NPC tidak ditemukan.', popups: [] };
  }
  if (!target.alive) {
    return { state, ok: false, message: `${target.name} telah wafat.`, popups: [] };
  }

  const clockDay = state.simClock?.totalDaysElapsed ?? 0;
  const year = state.simClock?.year ?? state.birthYear + state.age;
  if (target.lastInteractionDay === clockDay) {
    return {
      state,
      ok: false,
      message: `Sudah berinteraksi dengan ${target.name} hari ini. Kembali lagi esok hari.`,
      popups: [],
    };
  }

  let relDelta = 0;
  let trustDelta = 0;
  let loyaltyDelta = 0;
  let cashDelta = 0;
  let meritDelta = 0;
  let intellectDelta = 0;
  let fitnessDelta = 0;
  let mentalDelta = 0;
  let heatDelta = 0;
  let historyLine = '';
  let message = '';
  const popups: Omit<FloatingWorldPopup, 'id'>[] = [];

  if (action === 'sapa') {
    relDelta = PROVISIONAL_NPC_BALANCING.BASE_REL_GAIN;
    trustDelta = PROVISIONAL_NPC_BALANCING.BASE_TRUST_GAIN;
    mentalDelta = 1;
    historyLine = `[${year}] Berbincang akrab dengan Anda di ${target.homeZone}.`;
    message = `Berbincang hangat dengan ${target.name} (Relasi +${relDelta}, Kepercayaan +${trustDelta}).`;
    popups.push({ zoneId: target.homeZone, text: `+${relDelta} Relasi`, tone: 'gold' });
  } else if (action === 'bimbingan') {
    if (target.trust < 25) {
      return {
        state,
        ok: false,
        message: `${target.name} belum cukup percaya (butuh Trust >= 25, saat ini ${target.trust}). Sapa dahulu.`,
        popups: [],
      };
    }
    relDelta = 4;
    trustDelta = 5;
    if (target.homeZone === 'samapta') {
      fitnessDelta = 2;
      historyLine = `[${year}] Memberi teknik latihan samapta intensif (+2 Fisik).`;
      message = `${target.name} melatih teknik napas & postur Anda (+2 Fisik).`;
      popups.push({ zoneId: 'samapta', text: '+2 Fisik', tone: 'green' });
    } else if (target.homeZone === 'kampus') {
      intellectDelta = 2;
      historyLine = `[${year}] Membimbing analisis taktik & riset (+2 Cerdas).`;
      message = `${target.name} membagikan materi strategi & evaluasi (+2 Cerdas).`;
      popups.push({ zoneId: 'kampus', text: '+2 Cerdas', tone: 'green' });
    } else if (target.homeZone === 'markas') {
      meritDelta = PROVISIONAL_NPC_BALANCING.MENTOR_MERIT_BONUS;
      historyLine = `[${year}] Memberi catatan pembinaan karier (+${meritDelta} Jasa).`;
      message = `${target.name} memberi arahan penilaian dinas (+${meritDelta} Poin Jasa).`;
      popups.push({ zoneId: 'markas', text: `+${meritDelta} Jasa`, tone: 'gold' });
    } else {
      intellectDelta = 1;
      mentalDelta = 1;
      historyLine = `[${year}] Berbagi pengalaman lapangan (+1 Cerdas, +1 Mental).`;
      message = `Diskusi taktis dengan ${target.name} (+1 Cerdas, +1 Mental).`;
      popups.push({ zoneId: target.homeZone, text: '+1 Mental', tone: 'gold' });
    }
  } else if (action === 'kolaborasi') {
    if (target.trust < 30) {
      return {
        state,
        ok: false,
        message: `Butuh Trust >= 30 untuk kolaborasi dengan ${target.name} (saat ini ${target.trust}).`,
        popups: [],
      };
    }
    relDelta = 5;
    trustDelta = 6;
    loyaltyDelta = 4;
    if (target.homeZone === 'bisnis') {
      cashDelta = PROVISIONAL_NPC_BALANCING.BIZ_PARTNER_BONUS_IDR + Math.round(rng() * 125_000);
      historyLine = `[${year}] Kolaborasi suplai niaga menghasilkan ${formatIdr(cashDelta)}.`;
      message = `Proyek pasokan bersama ${target.name} sukses (+${formatIdr(cashDelta)}).`;
      popups.push({ zoneId: 'bisnis', text: `+${formatIdr(cashDelta)}`, tone: 'gold' });
    } else if (target.homeZone === 'bayangan') {
      heatDelta = -4;
      historyLine = `[${year}] Membantu meredam jejak informasi intelijen (Heat -4%).`;
      message = `${target.name} mengalihkan perhatian radar intelijen (Heat -4%).`;
      popups.push({ zoneId: 'bayangan', text: '-4% Heat', tone: 'green' });
    } else {
      meritDelta = 2;
      historyLine = `[${year}] Kolaborasi koordinasi tugas berjalan lancar (+2 Jasa).`;
      message = `Kolaborasi dengan ${target.name} meningkatkan reputasi & poin jasa (+2).`;
      popups.push({ zoneId: target.homeZone, text: '+2 Jasa', tone: 'gold' });
    }
  } else {
    // konfrontasi
    relDelta = -16;
    trustDelta = -12;
    loyaltyDelta = -10;
    mentalDelta = 2;
    historyLine = `[${year}] Terlibat silang pendapat tegas dengan Anda.`;
    message = `Anda bersikap tegas terhadap ${target.name} (+2 Mental, Relasi ${relDelta}).`;
    popups.push({ zoneId: target.homeZone, text: '+2 Mental', tone: 'red' });
  }

  const nextNpcs = npcs.map((n) => {
    if (n.id !== npcId) return n;
    const dims = ensureRelationDimensions(n);
    const nextDims = {
      ...dims,
      familiarity: clampStat(dims.familiarity + (action === 'konfrontasi' ? 2 : 5)),
      trust: clampStat(n.trust + trustDelta),
      respect: clampStat(dims.respect + (action === 'bimbingan' || action === 'kolaborasi' ? 4 : action === 'konfrontasi' ? -6 : 2)),
      affection: clampStat(dims.affection + (action === 'sapa' ? 5 : action === 'konfrontasi' ? -8 : 2)),
      loyalty: clampStat(n.loyalty + loyaltyDelta),
      rivalry: clampStat(dims.rivalry + (action === 'konfrontasi' ? 8 : -2)),
      resentment: clampStat(dims.resentment + (action === 'konfrontasi' ? 12 : -2)),
    };
    const nextTags = [...(n.memoryTags ?? [])];
    if (action === 'kolaborasi' && !nextTags.includes('Rekan Kolaborasi')) nextTags.unshift('Rekan Kolaborasi');
    if (action === 'konfrontasi' && !nextTags.includes('Pernah Berselisih')) nextTags.unshift('Pernah Berselisih');
    return {
      ...n,
      relationship: Math.max(-100, Math.min(100, n.relationship + relDelta)),
      trust: clampStat(n.trust + trustDelta),
      loyalty: clampStat(n.loyalty + loyaltyDelta),
      relationDimensions: nextDims,
      memoryTags: nextTags.slice(0, 6),
      lastInteractionDay: clockDay,
      interactionHistory: [historyLine, ...n.interactionHistory].slice(0, 12),
    };
  });

  const nextHeat = Math.max(0, Math.min(100, (state.heat ?? 0) + heatDelta));

  let nextState: CharacterState = {
    ...state,
    npcs: nextNpcs,
    meritPoints: state.meritPoints + meritDelta,
    heat: nextHeat,
    fatigue: clampStat((state.fatigue ?? 0) + 3, 0, 100),
    stats: {
      ...state.stats,
      fitness: clampStat(state.stats.fitness + fitnessDelta),
      intellect: clampStat(state.stats.intellect + intellectDelta),
      mental: clampStat(state.stats.mental + mentalDelta),
    },
    logs: [
      {
        id: `log_npc_${npcId}_${clockDay}_${Math.floor(rng() * 9999)}`,
        age: state.age,
        year,
        category: target.homeZone === 'bisnis' ? 'aset' : 'kehidupan',
        text: message,
        deltaSummary: cashDelta > 0 ? `+${formatIdr(cashDelta)}` : `${target.role}`,
      },
      ...state.logs,
    ],
  };

  if (cashDelta > 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'BUSINESS',
      fromAccount: target.name,
      toAccount: 'Kas Pribadi',
      deltaCashIdr: cashDelta,
      note: message,
    });
  }

  return {
    ok: true,
    message,
    popups,
    state: nextState,
  };
}
