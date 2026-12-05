import { ALL_REGION_IDS, REGION_TEMPLATES } from './nation';
import { recordCashLedgerTransaction } from './economy';
import { clampStat, formatIdr } from './engine';
import type {
  CharacterState,
  DomicileRegionId,
  InstitutionCategoryId,
  InstitutionCulture,
  InstitutionOrgNode,
  InstitutionState,
  JobSectorId,
  PersonalMessage,
  PersonalMessageCategoryId,
} from './types';

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

interface InstitutionSeedSpec {
  id: string;
  name: string;
  category: InstitutionCategoryId;
  regionId: DomicileRegionId;
  sector: JobSectorId;
  strategicObjective: string;
  culture: InstitutionCulture;
  leaderTitle: string;
  leaderName: string;
  midTitle: string;
  midName: string;
  staffTitle: string;
}

const INSTITUTION_SEED_CATALOG: InstitutionSeedSpec[] = [
  {
    id: 'inst_akmil_tidar',
    name: 'Akademi Militer & Kodam Lembah Tidar',
    category: 'MILITER',
    regionId: 'Magelang',
    sector: 'PEMERINTAHAN',
    strategicObjective: 'Mencetak perwira tangguh & menjaga kesiapsiagaan komando wilayah.',
    culture: { meritocracy: 82, bureaucracy: 78, innovation: 58, discipline: 94, transparency: 72, employeeWelfare: 76, internalCompetition: 80, leadershipQuality: 85 },
    leaderTitle: 'Panglima / Gubernur Akademi',
    leaderName: 'Mayjen TNI Haryanto Wibowo',
    midTitle: 'Komandan Batalyon / Kepala Staf',
    midName: 'Letkol Inf. Surya Pratama',
    staffTitle: 'Perwira Staf & Instruktur',
  },
  {
    id: 'inst_corp_nusantara',
    name: 'PT Nusantara Mandiri Tbk',
    category: 'SWASTA',
    regionId: 'Jakarta',
    sector: 'KEUANGAN',
    strategicObjective: 'Ekspansi portofolio komersial dan efisiensi korporasi nasional.',
    culture: { meritocracy: 84, bureaucracy: 62, innovation: 80, discipline: 76, transparency: 74, employeeWelfare: 82, internalCompetition: 86, leadershipQuality: 79 },
    leaderTitle: 'Direktur Utama',
    leaderName: 'Ir. Gunawan Tanoto',
    midTitle: 'General Manager Divisi',
    midName: 'Rina Kusumawati, M.B.A.',
    staffTitle: 'Analis & Manajer Operasional',
  },
  {
    id: 'inst_kemen_publik',
    name: 'Kementerian Pelayanan Publik & Pemerintahan',
    category: 'PEMERINTAHAN',
    regionId: 'Jakarta',
    sector: 'PELAYANAN_PUBLIK',
    strategicObjective: 'Reformasi birokrasi dan percepatan layanan tanggap darurat nasional.',
    culture: { meritocracy: 64, bureaucracy: 90, innovation: 54, discipline: 74, transparency: 68, employeeWelfare: 72, internalCompetition: 58, leadershipQuality: 70 },
    leaderTitle: 'Sekretaris Jenderal',
    leaderName: 'Dr. Hendro Wijaya, M.Si.',
    midTitle: 'Kepala Bidang Operasi',
    midName: 'Dra. Siti Rahayu',
    staffTitle: 'Analis Kebijakan & Pelaksana',
  },
  {
    id: 'inst_pelabuhan_sby',
    name: 'BUMN Maritim & Galangan Armada Timur',
    category: 'BUMN',
    regionId: 'Surabaya',
    sector: 'LOGISTIK',
    strategicObjective: 'Modernisasi pelabuhan logistik & armada kapal niaga antarpulau.',
    culture: { meritocracy: 74, bureaucracy: 72, innovation: 70, discipline: 80, transparency: 70, employeeWelfare: 78, internalCompetition: 72, leadershipQuality: 76 },
    leaderTitle: 'Direktur Operasi Maritim',
    leaderName: 'Capt. Bambang Sudarsono',
    midTitle: 'Kepala Divisi Terminal & Armada',
    midName: 'Ir. Teguh Santoso',
    staffTitle: 'Koordinator Pelabuhan & Teknik',
  },
  {
    id: 'inst_rs_sardjito',
    name: 'RSUP Nasional & Lembaga Riset Medis',
    category: 'RUMAH_SAKIT',
    regionId: 'Yogyakarta',
    sector: 'KESEHATAN',
    strategicObjective: 'Meningkatkan mutu layanan kesehatan rujukan dan riset klinis.',
    culture: { meritocracy: 86, bureaucracy: 68, innovation: 84, discipline: 84, transparency: 78, employeeWelfare: 76, internalCompetition: 66, leadershipQuality: 84 },
    leaderTitle: 'Direktur Utama Medis',
    leaderName: 'Prof. dr. Ratna Puspitasari',
    midTitle: 'Kepala Instalasi Pelayanan',
    midName: 'dr. Arif Nugroho, Sp.PD',
    staffTitle: 'Dokter Muda & Tenaga Klinis',
  },
  {
    id: 'inst_itn_bandung',
    name: 'Institut Teknologi & Industri Strategis',
    category: 'UNIVERSITAS',
    regionId: 'Bandung',
    sector: 'TEKNOLOGI',
    strategicObjective: 'Riset rekayasa pertahanan dan inovasi sistem digital nasional.',
    culture: { meritocracy: 88, bureaucracy: 52, innovation: 92, discipline: 74, transparency: 82, employeeWelfare: 77, internalCompetition: 74, leadershipQuality: 83 },
    leaderTitle: 'Rektor / Kepala Riset',
    leaderName: 'Prof. Dr. Dimas Dirgantara',
    midTitle: 'Dekan / Manajer Lab Rekayasa',
    midName: 'Dr. Citra Lestari',
    staffTitle: 'Dosen Peneliti & Insinyur',
  },
  {
    id: 'inst_ikn_bumn',
    name: 'Konsorsium Infrastruktur & Energi Kalimantan',
    category: 'BUMN',
    regionId: 'Balikpapan',
    sector: 'KONSTRUKSI',
    strategicObjective: 'Pembangunan koridor logistik dan fasilitas energi strategis.',
    culture: { meritocracy: 76, bureaucracy: 70, innovation: 75, discipline: 82, transparency: 71, employeeWelfare: 80, internalCompetition: 78, leadershipQuality: 77 },
    leaderTitle: 'Kepala Proyek Wilayah',
    leaderName: 'Ir. Bagus Panggabean',
    midTitle: 'Manajer Konstruksi & Tender',
    midName: 'Fajar Hidayat, S.T.',
    staffTitle: 'Pengawas Teknik & Pengadaan',
  },
];

function buildInitialHierarchy(spec: InstitutionSeedSpec, playerIsMember: boolean, playerName: string, playerRoleTitle: string): InstitutionOrgNode[] {
  const rootId = `${spec.id}_node_1`;
  const midId = `${spec.id}_node_2`;
  const peerId = `${spec.id}_node_3`;
  const staffId = `${spec.id}_node_4`;
  return [
    {
      nodeId: rootId,
      title: spec.leaderTitle,
      holderName: spec.leaderName,
      isPlayer: false,
      parentNodeId: null,
      level: 1,
      authority: 95,
      workload: 76,
      salaryModifier: 2.8,
      performanceTarget: 82,
      ambition: 78,
      competence: 86,
    },
    {
      nodeId: midId,
      title: spec.midTitle,
      holderName: spec.midName,
      isPlayer: false,
      parentNodeId: rootId,
      level: 2,
      authority: 72,
      workload: 78,
      salaryModifier: 1.7,
      performanceTarget: 78,
      ambition: 82,
      competence: 79,
    },
    {
      nodeId: peerId,
      title: spec.staffTitle,
      holderName: playerIsMember ? playerName : 'Adi Suryadi',
      isPlayer: playerIsMember,
      parentNodeId: midId,
      level: 3,
      authority: 42,
      workload: 70,
      salaryModifier: 1.0,
      performanceTarget: 72,
      ambition: 75,
      competence: 74,
    },
    {
      nodeId: staffId,
      title: playerIsMember ? `${playerRoleTitle} (Junior/Rekan)` : 'Staf Pelaksana Muda',
      holderName: 'Nadia Permata',
      isPlayer: false,
      parentNodeId: midId,
      level: 3,
      authority: 34,
      workload: 68,
      salaryModifier: 0.9,
      performanceTarget: 70,
      ambition: 64,
      competence: 71,
    },
  ];
}

export function validateInstitutionDag(inst: InstitutionState): boolean {
  const map = new Map<string, InstitutionOrgNode>();
  for (const n of inst.hierarchy) map.set(n.nodeId, n);
  for (const node of inst.hierarchy) {
    const visited = new Set<string>();
    let cur: InstitutionOrgNode | undefined = node;
    while (cur && cur.parentNodeId) {
      if (visited.has(cur.nodeId)) return false; // cycle detected
      visited.add(cur.nodeId);
      cur = map.get(cur.parentNodeId);
    }
  }
  return true;
}

export function ensureInstitutionsForWorld(
  state: CharacterState,
  rng: () => number = Math.random
): InstitutionState[] {
  const playerName = `${state.firstName} ${state.familyName}`;
  const isTni = state.track !== 'SIPIL' && state.track !== 'PENSIUN';
  const civRole = state.civilianCareer?.roleId;

  if (Array.isArray(state.institutions) && state.institutions.length >= 5) {
    // Sync player's placement cleanly
    return state.institutions.map((inst) => {
      const shouldBeHere =
        (isTni && inst.category === 'MILITER') ||
        (!isTni && civRole && inst.regionId === (state.locationProfile?.workplaceRegion ?? state.domicile));
      const hasPlayer = inst.hierarchy.some((n) => n.isPlayer);
      if (shouldBeHere && !hasPlayer) {
        const updated = inst.hierarchy.map((n, idx) =>
          idx === 2
            ? { ...n, holderName: playerName, title: state.appointment || n.title, isPlayer: true }
            : { ...n, isPlayer: false }
        );
        return { ...inst, hierarchy: updated };
      }
      return inst;
    });
  }

  return INSTITUTION_SEED_CATALOG.map((spec) => {
    const playerInThis =
      (isTni && spec.category === 'MILITER') ||
      (!isTni && Boolean(civRole) && spec.regionId === (state.domicile ?? 'Magelang'));
    return {
      id: spec.id,
      name: spec.name,
      category: spec.category,
      regionId: spec.regionId,
      sector: spec.sector,
      reputation: 74 + Math.floor(rng() * 14),
      health: 76 + Math.floor(rng() * 14),
      budgetIdr: spec.category === 'MILITER' || spec.category === 'PEMERINTAHAN' ? 45_000_000_000 : 18_500_000_000,
      employeeCount: 120 + Math.floor(rng() * 480),
      leadershipName: spec.leaderName,
      vacancies: 2 + Math.floor(rng() * 4),
      performance: 75 + Math.floor(rng() * 12),
      strategicObjective: spec.strategicObjective,
      culture: { ...spec.culture },
      hierarchy: buildInitialHierarchy(spec, playerInThis, playerName, state.appointment),
      recentEvents: [`Organisasi aktif di ${spec.regionId} di bawah pimpinan ${spec.leaderName}.`],
    };
  });
}

const PROMOTED_LEADER_POOL = [
  'Brigjen TNI Wahyu Ramadhan',
  'Dr. Agus Prawira, M.Sc.',
  'Ir. Kartika Dewi',
  'Bapak Hendra Wijaya',
  'Laksma TNI Prasetyo Utomo',
  'Prof. Andi Makkasau',
];

export function advanceInstitutionsMonthly(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; notes: string[] } {
  const institutions = ensureInstitutionsForWorld(state, rng);
  const macro = state.macroEconomy;
  const gdpMod = macro ? macro.gdpGrowthPct * 0.25 : 0.8;
  const notes: string[] = [];

  const nextInsts = institutions.map((inst) => {
    let health = clamp(inst.health + gdpMod + (rng() - 0.48) * 3.5, 35, 98);
    let rep = clamp(inst.reputation + (health > 75 ? 0.5 : -0.8) + (rng() - 0.5) * 2, 30, 99);
    let vacancies = Math.max(0, Math.min(8, inst.vacancies + (rng() < 0.35 ? 1 : rng() < 0.25 ? -1 : 0)));
    let leadershipName = inst.leadershipName;
    const recentEvents = [...inst.recentEvents];
    let hierarchy = [...inst.hierarchy];

    // Autonomous leader rotation / internal NPC promotion
    if (rng() < 0.045) {
      const midNode = hierarchy.find((n) => n.level === 2 && !n.isPlayer);
      const rootIdx = hierarchy.findIndex((n) => n.level === 1);
      if (midNode && rootIdx >= 0 && !hierarchy[rootIdx]!.isPlayer) {
        const incomingName =
          midNode.competence >= 78
            ? midNode.holderName
            : PROMOTED_LEADER_POOL[Math.floor(rng() * PROMOTED_LEADER_POOL.length)]!;
        const oldLeader = hierarchy[rootIdx]!.holderName;
        if (incomingName !== oldLeader) {
          leadershipName = incomingName;
          hierarchy = hierarchy.map((n, idx) =>
            idx === rootIdx ? { ...n, holderName: incomingName, competence: clamp(n.competence + 2, 60, 96) } : n
          );
          const ev = `Pergantian pimpinan di ${inst.name}: ${incomingName} menggantikan ${oldLeader}.`;
          recentEvents.unshift(ev);
          notes.push(ev);
        }
      }
    }

    // Internal merit & competence growth
    hierarchy = hierarchy.map((n) =>
      n.isPlayer
        ? n
        : {
            ...n,
            competence: clamp(n.competence + (rng() < 0.3 ? 1 : 0), 50, 98),
          }
    );

    return {
      ...inst,
      health,
      reputation: rep,
      vacancies,
      leadershipName,
      performance: clamp((health * 0.5 + rep * 0.5), 40, 98),
      hierarchy,
      recentEvents: recentEvents.slice(0, 6),
    };
  });

  return {
    state: {
      ...state,
      institutions: nextInsts,
    },
    notes,
  };
}

export function advanceNpcRegionalMobility(
  state: CharacterState,
  rng: () => number = Math.random
): { state: CharacterState; notes: string[] } {
  const npcs = state.npcs ?? [];
  if (npcs.length === 0) return { state, notes: [] };
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const day = state.simClock?.totalDaysElapsed ?? 0;
  const notes: string[] = [];
  let nextMessages = [...(state.personalMessages ?? [])];

  const updatedNpcs = npcs.map((npc) => {
    if (!npc.alive || npc.retired) return npc;
    if (rng() < 0.04) {
      const targetRegion = ALL_REGION_IDS[Math.floor(rng() * (ALL_REGION_IDS.length - 1))]!;
      if (targetRegion !== npc.domicile) {
        const note = `${npc.name} (${npc.role}) mutasi / pindah tugas ke ${targetRegion}.`;
        notes.push(note);
        if (nextMessages.length < 25) {
          nextMessages.unshift({
            id: `msg_npc_mov_${npc.id}_${day}`,
            category: 'PEKERJAAN',
            senderName: npc.name,
            senderRole: `${npc.role} · ${npc.profession}`,
            regionId: targetRegion,
            title: `Kabar Penugasan Baru di ${targetRegion}`,
            body: `Halo ${state.firstName}, saya baru saja berpindah tugas ke ${targetRegion} (${REGION_TEMPLATES[targetRegion].regionName}). Jika berkunjung ke sini, kabari saya!`,
            receivedDay: day,
            read: false,
            responded: false,
            choices: [
              {
                id: 'congrats',
                label: 'Kirim Ucapan Selamat & Jaga Kontak',
                reputationDelta: 1,
                closenessDelta: 6,
                outcomeText: `Anda mengirim salam hangat kepada ${npc.name}. Hubungan jaringan antardaerah tetap terjaga.`,
              },
            ],
          });
        }
        return {
          ...npc,
          domicile: targetRegion,
          interactionHistory: [`[${year}] Pindah domisili ke ${targetRegion}.`, ...npc.interactionHistory].slice(0, 8),
        };
      }
    }
    return npc;
  });

  return {
    state: {
      ...state,
      npcs: updatedNpcs,
      personalMessages: nextMessages.slice(0, 25),
    },
    notes,
  };
}

export function generatePersonalMessages(
  state: CharacterState,
  rng: () => number = Math.random
): CharacterState {
  const day = state.simClock?.totalDaysElapsed ?? 0;
  const existing = state.personalMessages ?? [];
  if (existing.length > 0 && day - existing[0]!.receivedDay < 25) {
    return state;
  }

  const dom = state.locationProfile?.currentLocation ?? state.domicile ?? 'Magelang';
  const npcs = (state.npcs ?? []).filter((n) => n.alive);
  const sender = npcs.length > 0 ? npcs[Math.floor(rng() * npcs.length)]! : null;
  const spouse = state.family.find((m) => m.alive && m.relation === 'Pasangan');

  const templates: {
    category: PersonalMessageCategoryId;
    senderName: string;
    senderRole: string;
    title: string;
    body: string;
    choices: PersonalMessage['choices'];
  }[] = [
    {
      category: 'UNDANGAN',
      senderName: sender?.name ?? 'Panitia Forum Wilayah',
      senderRole: sender?.profession ?? 'Komunitas Profesi',
      title: `Undangan Pertemuan Jaringan ${dom}`,
      body: `Anda diundang menghadiri forum jejaring profesional & tokoh masyarakat di ${dom}. Kehadiran membangun reputasi.`,
      choices: [
        {
          id: 'attend',
          label: 'Hadiri Pertemuan (-Rp 150.000 jamuan)',
          cashDeltaIdr: -150_000,
          reputationDelta: 2,
          closenessDelta: 5,
          outcomeText: 'Anda memperluas relasi strategis dan nama baik di wilayah.',
        },
        {
          id: 'decline',
          label: 'Kirim Salam Maaf (Fokus Agenda Utama)',
          outcomeText: 'Anda menyampaikan permohonan maaf secara sopan.',
        },
      ],
    },
    {
      category: spouse ? 'KELUARGA' : 'PRIBADI',
      senderName: spouse?.name ?? 'Ibu di Rumah',
      senderRole: spouse ? 'Pasangan Hidup' : 'Keluarga Inti',
      title: 'Kabar Rumah Tangga & Pengelolaan Anggaran',
      body: `Bagaimana rencana agenda keluarga bulan ini di ${state.locationProfile?.familyResidence ?? dom}? Luangkan waktu berdiskusi.`,
      choices: [
        {
          id: 'call_warm',
          label: 'Telepon & Kirim Perhatian Keluarga',
          closenessDelta: 6,
          reputationDelta: 0,
          outcomeText: 'Kehangatan dan komunikasi keluarga semakin erat.',
        },
        {
          id: 'send_gift',
          label: 'Kirim Bingkisan (-Rp 250.000)',
          cashDeltaIdr: -250_000,
          closenessDelta: 10,
          outcomeText: 'Keluarga merasa diperhatikan meski jadwal Anda padat.',
        },
      ],
    },
    {
      category: 'BISNIS',
      senderName: 'Kamar Dagang Nusantara',
      senderRole: 'Mitra Pemasok & Tender',
      title: `Informasi Peluang Pengadaan di ${dom}`,
      body: 'Beberapa tender pengadaan lokal dibuka minggu ini. Pastikan reputasi usaha dan stok gudang siap.',
      choices: [
        {
          id: 'ack',
          label: 'Catat Peluang di Kalender Bisnis',
          reputationDelta: 1,
          outcomeText: 'Peluang tender regional tercatat di agenda bisnis Anda.',
        },
      ],
    },
  ];

  const picked = templates[Math.floor(rng() * templates.length)]!;
  const newMsg: PersonalMessage = {
    id: `pmsg_${day}_${Math.floor(rng() * 99999)}`,
    category: picked.category,
    senderName: picked.senderName,
    senderRole: picked.senderRole,
    regionId: dom,
    title: picked.title,
    body: picked.body,
    receivedDay: day,
    read: false,
    responded: false,
    choices: picked.choices,
  };

  return {
    ...state,
    personalMessages: [newMsg, ...existing].slice(0, 25),
  };
}

export function respondToPersonalMessage(
  state: CharacterState,
  msgId: string,
  choiceId: string
): { state: CharacterState; ok: boolean; message: string } {
  const list = state.personalMessages ?? [];
  const target = list.find((m) => m.id === msgId);
  if (!target) return { state, ok: false, message: 'Pesan tidak ditemukan.' };

  const choice = (target.choices ?? []).find((c) => c.id === choiceId);
  if (!choice) {
    return {
      ok: true,
      state: {
        ...state,
        personalMessages: list.map((m) => (m.id === msgId ? { ...m, read: true, responded: true } : m)),
      },
      message: 'Pesan ditandai telah dibaca.',
    };
  }

  if ((choice.cashDeltaIdr ?? 0) < 0 && state.cashIdr < Math.abs(choice.cashDeltaIdr!)) {
    return { state, ok: false, message: `Kas tidak cukup (${formatIdr(Math.abs(choice.cashDeltaIdr!))}).` };
  }

  let nextState = state;
  if (choice.cashDeltaIdr && choice.cashDeltaIdr !== 0) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'FAMILY',
      fromAccount: choice.cashDeltaIdr < 0 ? 'Kas Pribadi' : target.senderName,
      toAccount: choice.cashDeltaIdr < 0 ? target.senderName : 'Kas Pribadi',
      deltaCashIdr: choice.cashDeltaIdr,
      note: `${target.title}: ${choice.label}`,
    });
  }

  const closenessDelta = choice.closenessDelta ?? 0;
  nextState = {
    ...nextState,
    reputation: clampStat(nextState.reputation + (choice.reputationDelta ?? 0)),
    family:
      closenessDelta > 0
        ? nextState.family.map((m) => (m.alive ? { ...m, closeness: clampStat(m.closeness + closenessDelta) } : m))
        : nextState.family,
    personalMessages: list.map((m) =>
      m.id === msgId ? { ...m, read: true, responded: true } : m
    ),
  };

  return {
    ok: true,
    state: nextState,
    message: choice.outcomeText,
  };
}

export function applyToInstitution(
  state: CharacterState,
  institutionId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) return { state, ok: false, message: 'Karakter telah wafat.' };
  if (state.prisonState) return { state, ok: false, message: 'Tidak bisa melamar institusi saat berstatus tahanan.' };
  if (state.age < 18) return { state, ok: false, message: 'Minimal usia 18 tahun untuk bergabung ke struktur institusi.' };
  if ((state.fatigue ?? 0) >= 92) return { state, ok: false, message: 'Kelelahan terlalu tinggi. Istirahat terlebih dahulu.' };

  const institutions = ensureInstitutionsForWorld(state, rng);
  const target = institutions.find((i) => i.id === institutionId);
  if (!target) return { state, ok: false, message: 'Institusi tidak ditemukan.' };
  if (target.hierarchy.some((n) => n.isPlayer)) {
    return { state, ok: false, message: `Anda sudah terdaftar aktif di ${target.name}.` };
  }
  if (target.vacancies <= 0) {
    return { state, ok: false, message: `Saat ini tidak ada formasi lowong di ${target.name}.` };
  }

  const playerName = `${state.firstName} ${state.familyName}`;
  const playerBaseCompetence = clamp(
    Math.round(state.stats.intellect * 0.48 + state.stats.discipline * 0.34 + state.reputation * 0.18),
    48,
    94
  );

  const nextInsts = institutions.map((inst) => {
    const clearedHierarchy = inst.hierarchy.map((n) => ({ ...n, isPlayer: false }));
    if (inst.id !== institutionId) {
      return { ...inst, hierarchy: clearedHierarchy };
    }
    const staffIdx = clearedHierarchy.findIndex((n) => n.level === 3);
    const joinIdx = staffIdx >= 0 ? staffIdx : clearedHierarchy.length - 1;
    const nextHierarchy = clearedHierarchy.map((n, idx) =>
      idx === joinIdx
        ? {
            ...n,
            isPlayer: true,
            holderName: playerName,
            competence: Math.max(n.competence, playerBaseCompetence),
          }
        : n
    );
    const ev = `${playerName} resmi bergabung di ${inst.name} (${nextHierarchy[joinIdx]?.title ?? 'Staf'}).`;
    return {
      ...inst,
      vacancies: Math.max(0, inst.vacancies - 1),
      employeeCount: inst.employeeCount + 1,
      hierarchy: nextHierarchy,
      recentEvents: [ev, ...inst.recentEvents].slice(0, 6),
    };
  });

  const year = state.simClock?.year ?? state.birthYear + state.age;
  const day = state.simClock?.totalDaysElapsed ?? 0;
  const prevNeeds = state.personalNeeds ?? {
    sleep: 80,
    energy: 80,
    social: 72,
    family: 76,
    mental: state.stats.mental,
    purpose: 70,
  };

  return {
    ok: true,
    message: `Berhasil bergabung ke ${target.name}! Bangun relasi & kompetensi untuk naik ke level pimpinan.`,
    state: {
      ...state,
      institutions: nextInsts,
      fatigue: clampStat((state.fatigue ?? 0) + 6, 0, 100),
      reputation: clampStat(state.reputation + 1),
      personalNeeds: {
        ...prevNeeds,
        purpose: clampStat(prevNeeds.purpose + 4),
      },
      logs: [
        {
          id: `log_inst_join_${institutionId}_${year}_${day}`,
          age: state.age,
          year,
          category: 'karier',
          text: `Bergabung ke struktur ${target.name} (${target.regionId}).`,
          deltaSummary: 'Reputasi +1',
        },
        ...state.logs,
      ],
    },
  };
}

export function networkInInstitution(
  state: CharacterState,
  institutionId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) return { state, ok: false, message: 'Karakter telah wafat.' };
  if (state.prisonState) return { state, ok: false, message: 'Tidak dapat berjejaring dari dalam tahanan.' };
  if ((state.fatigue ?? 0) >= 90) {
    return { state, ok: false, message: 'Terlalu lelah untuk rapat & lobi institusi. Istirahat dulu.' };
  }

  const institutions = ensureInstitutionsForWorld(state, rng);
  const target = institutions.find((i) => i.id === institutionId);
  if (!target) return { state, ok: false, message: 'Institusi tidak ditemukan.' };

  const playerName = `${state.firstName} ${state.familyName}`;
  const isMember = target.hierarchy.some((n) => n.isPlayer);
  const compGain = isMember ? 3 : 0;
  const repGain = target.culture.transparency >= 72 || rng() < 0.65 ? 2 : 1;

  const nextInsts = institutions.map((inst) => {
    if (inst.id !== institutionId) return inst;
    const nextHierarchy = inst.hierarchy.map((n) =>
      n.isPlayer
        ? {
            ...n,
            competence: clamp(n.competence + compGain, 45, 99),
            ambition: clamp(n.ambition + 2, 40, 99),
          }
        : n
    );
    const ev = `${playerName} menjalin koordinasi strategis dengan pimpinan ${inst.name}.`;
    return {
      ...inst,
      reputation: clamp(inst.reputation + 1, 30, 99),
      hierarchy: nextHierarchy,
      recentEvents: [ev, ...inst.recentEvents].slice(0, 6),
    };
  });

  const prevNeeds = state.personalNeeds ?? {
    sleep: 80,
    energy: 80,
    social: 72,
    family: 76,
    mental: state.stats.mental,
    purpose: 70,
  };

  return {
    ok: true,
    message: isMember
      ? `Koordinasi internal ${target.name} berhasil! Kompetensi +${compGain}, Reputasi +${repGain}.`
      : `Silaturahmi profesional dengan ${target.name} selesai! Reputasi +${repGain}, Sosial +5.`,
    state: {
      ...state,
      institutions: nextInsts,
      fatigue: clampStat((state.fatigue ?? 0) + 5, 0, 100),
      reputation: clampStat(state.reputation + repGain),
      personalNeeds: {
        ...prevNeeds,
        social: clampStat(prevNeeds.social + 5),
        purpose: clampStat(prevNeeds.purpose + 3),
      },
      stats: {
        ...state.stats,
        intellect: clampStat(state.stats.intellect + (rng() < 0.45 ? 1 : 0)),
      },
    },
  };
}

export function pursueInstitutionPromotion(
  state: CharacterState,
  institutionId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  if (!state.alive) return { state, ok: false, message: 'Karakter telah wafat.' };
  if (state.prisonState) return { state, ok: false, message: 'Status tahanan menghalangi promosi jabatan.' };
  if ((state.fatigue ?? 0) >= 92) return { state, ok: false, message: 'Kelelahan terlalu tinggi untuk uji kelayakan promosi.' };

  const institutions = ensureInstitutionsForWorld(state, rng);
  const target = institutions.find((i) => i.id === institutionId);
  if (!target) return { state, ok: false, message: 'Institusi tidak ditemukan.' };

  const playerIdx = target.hierarchy.findIndex((n) => n.isPlayer);
  if (playerIdx < 0) {
    return { state, ok: false, message: `Anda belum tercatat sebagai anggota di ${target.name}.` };
  }
  const playerNode = target.hierarchy[playerIdx]!;
  if (playerNode.level <= 1) {
    return { state, ok: false, message: `Anda sudah menduduki jabatan tertinggi (${playerNode.title}) di ${target.name}.` };
  }

  const targetLevel = playerNode.level - 1;
  const upperIdx = target.hierarchy.findIndex((n) => n.level === targetLevel);
  if (upperIdx < 0) {
    return { state, ok: false, message: 'Slot jabatan di atas Anda belum tersedia pada struktur ini.' };
  }

  const readiness = Math.round(
    playerNode.competence * 0.46 +
      state.stats.intellect * 0.22 +
      state.stats.discipline * 0.16 +
      state.reputation * 0.16
  );
  const meritAdj = Math.round((75 - target.culture.meritocracy) * 0.08);
  const threshold = (targetLevel === 2 ? 64 : 76) + meritAdj;

  if (readiness < threshold) {
    return {
      state,
      ok: false,
      message: `Kesiapan promosi baru ${readiness}/${threshold}. Lakukan Jalin Relasi atau tingkatkan Cerdas/Disiplin/Reputasi.`,
    };
  }

  const playerName = `${state.firstName} ${state.familyName}`;
  const upperNode = target.hierarchy[upperIdx]!;
  const displacedHolder = upperNode.holderName;
  const promotedComp = clamp(playerNode.competence + 4, 65, 99);

  const nextInsts = institutions.map((inst) => {
    if (inst.id !== institutionId) return inst;
    const nextHierarchy = inst.hierarchy.map((n, idx) => {
      if (idx === upperIdx) {
        return {
          ...n,
          isPlayer: true,
          holderName: playerName,
          competence: Math.max(n.competence, promotedComp),
        };
      }
      if (idx === playerIdx) {
        return {
          ...n,
          isPlayer: false,
          holderName: displacedHolder,
        };
      }
      return n;
    });
    const ev = `Promosi jabatan di ${inst.name}: ${playerName} dilantik menjadi ${upperNode.title} (Lv.${targetLevel}).`;
    return {
      ...inst,
      leadershipName: targetLevel === 1 ? playerName : inst.leadershipName,
      performance: clamp(inst.performance + 2, 40, 99),
      hierarchy: nextHierarchy,
      recentEvents: [ev, ...inst.recentEvents].slice(0, 6),
    };
  });

  const year = state.simClock?.year ?? state.birthYear + state.age;
  const day = state.simClock?.totalDaysElapsed ?? 0;

  return {
    ok: true,
    message: `Promosi disetujui! Anda kini menjabat ${upperNode.title} (Lv.${targetLevel}) di ${target.name}.`,
    state: {
      ...state,
      institutions: nextInsts,
      fatigue: clampStat((state.fatigue ?? 0) + 6, 0, 100),
      meritPoints: state.meritPoints + 15,
      reputation: clampStat(state.reputation + 3),
      logs: [
        {
          id: `log_inst_promo_${institutionId}_${targetLevel}_${year}_${day}`,
          age: state.age,
          year,
          category: 'karier',
          text: `Promosi di ${target.name}: menjabat ${upperNode.title} (Lv.${targetLevel}).`,
          deltaSummary: 'Reputasi +3, Merit +15',
        },
        ...state.logs,
      ],
    },
  };
}

