import type {
  AlternativeCareerId,
  CityOriginSpec,
  DifficultyMode,
  EnlistmentPathId,
  FamilyBackground,
  Matra,
  PhysicalTraitId,
  PointBuyFlawId,
  PointBuyTalentId,
  PsikotesQuestion,
  SchoolTrack,
  StartPrologMode,
  Stats,
  TalentId,
} from './types';

export const FAMILY_BACKGROUNDS: {
  id: FamilyBackground;
  name: string;
  shortLabel: string;
  startingCashIdr: number;
  fastTrackCashIdr: number;
  graduationGiftIdr: number;
  pocketMoneySdIdr: number;
  pocketMoneySmpIdr: number;
  fatherOccupation: string;
  statBonuses: Partial<Stats>;
  selectionReaction: string;
  desc: string;
}[] = [
  {
    id: 'PRASEJAHTERA',
    name: 'Keluarga Petani / Nelayan',
    shortLabel: 'Petani / Nelayan',
    startingCashIdr: 250_000,
    fastTrackCashIdr: 1_500_000,
    graduationGiftIdr: 750_000,
    pocketMoneySdIdr: 180_000,
    pocketMoneySmpIdr: 420_000,
    fatherOccupation: 'Petani / Nelayan Pesisir',
    statBonuses: { mental: 7, discipline: 5, fitness: 5 },
    selectionReaction:
      'Keluarga melepas dengan doa tulus dan tabungan seadanya; kelulusan menjadi kebanggaan seluruh kampung (+4 Mental saat lolos).',
    desc: 'Hidup sederhana penuh kerja fisik dari ladang & laut; menempa mental baja serta daya tahan tubuh alami.',
  },
  {
    id: 'PEKERJA',
    name: 'Keluarga Pekerja / Pegawai',
    shortLabel: 'Pekerja',
    startingCashIdr: 1_500_000,
    fastTrackCashIdr: 4_000_000,
    graduationGiftIdr: 1_500_000,
    pocketMoneySdIdr: 450_000,
    pocketMoneySmpIdr: 1_050_000,
    fatherOccupation: 'Guru Sekolah / Teknisi',
    statBonuses: { intellect: 5, mental: 3 },
    selectionReaction:
      'Orang tua mendukung penuh cita-cita prajurit selama finansial dan nilai akademik tetap terjaga stabil.',
    desc: 'Keluarga kelas menengah yang stabil dengan perhatian cukup pada pendidikan sekolah & kedisiplinan sipil.',
  },
  {
    id: 'PRAJURIT',
    name: 'Keluarga Prajurit / Veteran',
    shortLabel: 'Prajurit',
    startingCashIdr: 2_800_000,
    fastTrackCashIdr: 6_000_000,
    graduationGiftIdr: 2_500_000,
    pocketMoneySdIdr: 550_000,
    pocketMoneySmpIdr: 1_300_000,
    fatherOccupation: 'Purnawirawan Bintara TNI',
    statBonuses: { discipline: 9, fitness: 6 },
    selectionReaction:
      'Keluarga menuntut standar korps tinggi (+2 Pantukhir & peluang beasiswa Taruna), namun sangat kecewa jika gugur.',
    desc: 'Tumbuh dalam tradisi asrama militer yang keras, teratur, dan mewarisi jaringan pembinaan kesatuan.',
  },
  {
    id: 'ELIT',
    name: 'Keluarga Pengusaha / Tokoh',
    shortLabel: 'Pengusaha',
    startingCashIdr: 14_000_000,
    fastTrackCashIdr: 16_000_000,
    graduationGiftIdr: 8_000_000,
    pocketMoneySdIdr: 1_500_000,
    pocketMoneySmpIdr: 3_500_000,
    fatherOccupation: 'Pengusaha / Tokoh Daerah',
    statBonuses: { intellect: 8, mental: 4, health: 4 },
    selectionReaction:
      'Keluarga sempat mempertanyakan pilihan hidup barak dibanding bisnis, namun tetap menyokong modal besar.',
    desc: 'Dukungan modal besar dan akses bimbel/kesehatan terbaik, memudahkan biaya pendidikan & investasi awal.',
  },
];

export const EARLY_RETIREMENT_REASONS = [
  'Purnawirawan Dini — Cedera Operasi Seroja/Papua',
  'Purnawirawan Dini — Alih Tugas Sipil',
  'Purnawirawan Dini — Alih Status Instansi Pemerintah',
];

export const MAX_YEARLY_ACTIONS = 6;

export const ACTION_QUOTA_COSTS = {
  study: 1,
  workout: 1,
  medical: 1,
  invest: 1,
  charity: 1,
  vacation: 2,
  part_time_work: 3,
  special_mission: 2,
  pensiun_activity: 2,
  training_intense: 2,
  waiting_physio: 2,
  waiting_bimbel: 2,
  kuliah_s1: 3,
  alt_career_duty: 2,
  family_chat: 0,
  family_gift: 1,
  family_quality_time: 1,
  family_mentor: 1,
  balita_motorik: 0,
  balita_gambar: 0,
  staf_mabes_influence: 2,
} as const;

export const TACTICAL_STANCE_CATALOG: {
  id: import('./types').TacticalStance;
  name: string;
  riskOffset: number;
  rewardMult: number;
  healthCostOffset: number;
  summary: string;
}[] = [
  {
    id: 'hati_hati',
    name: 'Infiltrasi Terukur (Hati-hati)',
    riskOffset: -0.08,
    rewardMult: 0.85,
    healthCostOffset: -2,
    summary: 'Risiko gagal -8%, cedera lebih ringan, imbalan jasa & tunjangan 85%.',
  },
  {
    id: 'seimbang',
    name: 'Prosedur Taktis Standar',
    riskOffset: 0,
    rewardMult: 1,
    healthCostOffset: 0,
    summary: 'Keseimbangan penuh antara tingkat risiko operasi dan imbalan standar.',
  },
  {
    id: 'agresif',
    name: 'Serbuan Kilat (Agresif)',
    riskOffset: 0.07,
    rewardMult: 1.35,
    healthCostOffset: 3,
    summary: 'Risiko gagal +7% & lebih melelahkan, namun imbalan jasa & bonus +35%.',
  },
];

export const SCHOOL_TRACK_CATALOG: {
  id: SchoolTrack;
  name: string;
  shortLabel: string;
  annualTuitionIdr: number;
  annualGrantIdr: number;
  annualDelta: Partial<Stats>;
  pantukhirBonus: number;
  desc: string;
}[] = [
  {
    id: 'NEGERI',
    name: 'SD / SMP / SMA Negeri Umum',
    shortLabel: 'Sekolah Negeri',
    annualTuitionIdr: 0,
    annualGrantIdr: 0,
    annualDelta: { intellect: 1 },
    pantukhirBonus: 0,
    desc: 'Jalur sekolah umum bebas SPP dengan kurikulum seimbang. Akses Akademi terbuka jika lulus dengan Rapor >= 82.',
  },
  {
    id: 'SMA_IPA',
    name: 'SMA Negeri IPA Unggulan',
    shortLabel: 'SMA IPA',
    annualTuitionIdr: 300_000,
    annualGrantIdr: 0,
    annualDelta: { intellect: 3, discipline: 1 },
    pantukhirBonus: 2,
    desc: 'Jurusan sains unggulan (usia 15–17). Jika Rapor >= 82, membuka akses pendaftaran Akademi TNI (Akmil/AAL/AAU).',
  },
  {
    id: 'TARUNA_NUSANTARA',
    name: 'SMA Taruna Nusantara / Semi-Militer',
    shortLabel: 'SMA Taruna',
    annualTuitionIdr: 2_800_000,
    annualGrantIdr: 0,
    annualDelta: { discipline: 3, fitness: 2, intellect: 2 },
    pantukhirBonus: 5,
    desc: 'Pendidikan berasrama semi-militer ketat (usia 12–17). Membuka jalur langsung Akademi TNI & bonus Pantukhir +5.',
  },
  {
    id: 'SMK',
    name: 'SMK Teknik & Kejuruan / IPS',
    shortLabel: 'SMK / Kejuruan',
    annualTuitionIdr: 500_000,
    annualGrantIdr: 1_500_000,
    annualDelta: { intellect: 2, mental: 1, discipline: 1 },
    pantukhirBonus: 2,
    desc: 'Fokus praktik kejuruan & magang (+Rp 1,5 Jt/thn). Terbuka untuk jalur Tamtama, Bintara, atau Kuliah S1 menuju Pa PK.',
  },
];

export const TALENT_CATALOG: {
  id: TalentId;
  name: string;
  statBonuses: Partial<Stats>;
  desc: string;
}[] = [
  {
    id: 'ATLETIS',
    name: 'Bakat Atletis',
    statBonuses: { fitness: 11, health: 4 },
    desc: 'Otot dan stamina berkembang 20% lebih cepat saat menjalani latihan jasmani.',
  },
  {
    id: 'TAKTIS',
    name: 'Cerdas Taktis',
    statBonuses: { intellect: 12 },
    desc: 'Unggul dalam tes psikotes seleksi TNI, pendidikan perwira, dan operasi taktis.',
  },
  {
    id: 'DISIPLIN_BESI',
    name: 'Disiplin Besi',
    statBonuses: { discipline: 11, mental: 5 },
    desc: 'Tahan tekanan barak dan sangat disegani dalam sidang kepangkatan.',
  },
  {
    id: 'KHARISMA',
    name: 'Kharisma Pemimpin',
    statBonuses: { mental: 10, discipline: 4, intellect: 4 },
    desc: 'Relasi keluarga cepat akrab dan unggul dalam pengangkatan jabatan komando.',
  },
];

export const PHYSICAL_TRAIT_CATALOG: {
  id: PhysicalTraitId;
  name: string;
  statBonuses: Partial<Stats>;
  desc: string;
}[] = [
  {
    id: 'POSTUR_PRIMA',
    name: 'Postur Tinggi Atletis',
    statBonuses: { fitness: 5, health: 4 },
    desc: 'Nilai plus pada pemeriksaan tinggi/berat badan dan postur saat Rikkes TNI.',
  },
  {
    id: 'MATA_ELANG',
    name: 'Mata Tajam Penembak',
    statBonuses: { discipline: 4, intellect: 3 },
    desc: 'Penglihatan 20/20 sempurna, memudahkan lolos Rikkes mata dan bidikan lapangan tembak.',
  },
  {
    id: 'PARU_BAJA',
    name: 'Ketahanan Kardio Prima',
    statBonuses: { health: 7, fitness: 4 },
    desc: 'Kapasitas paru besar untuk ketahanan lari Cooper 12 menit dan renang militer.',
  },
];

export const CITY_ORIGIN_CATALOG: CityOriginSpec[] = [
  {
    name: 'Magelang',
    regionLabel: 'Jawa Tengah · Lembah Tidar',
    quotaTier: 'KETAT',
    quotaLabel: 'Kuota Ketat (Persaingan Tinggi)',
    quotaPantukhirDelta: -3,
    matraAffinity: 'AD',
    matraAffinityBonus: 3,
    statBonuses: { discipline: 4, mental: 2 },
    desc: 'Kawah candradimuka Taruna (+4 Disiplin, +2 Mental, +3 TNI AD), namun persaingan kuota daerah sangat ketat.',
  },
  {
    name: 'Bandung',
    regionLabel: 'Jawa Barat · Pusat Diklat',
    quotaTier: 'KETAT',
    quotaLabel: 'Kuota Ketat (Persaingan Tinggi)',
    quotaPantukhirDelta: -3,
    matraAffinity: 'AU',
    matraAffinityBonus: 3,
    statBonuses: { intellect: 4, discipline: 2 },
    desc: 'Pusat pendidikan dirgantara & teknik (+4 Cerdas, +2 Disiplin, +3 TNI AU), kuota pendaftar sangat padat.',
  },
  {
    name: 'Surabaya',
    regionLabel: 'Jawa Timur · Pangkalan Armada',
    quotaTier: 'MENENGAH',
    quotaLabel: 'Kuota Menengah',
    quotaPantukhirDelta: 0,
    matraAffinity: 'AL',
    matraAffinityBonus: 5,
    statBonuses: { fitness: 4, mental: 2 },
    desc: 'Kota pahlawan & basis maritim Armada Timur (+4 Fisik, +2 Mental, +5 bonus seleksi TNI AL).',
  },
  {
    name: 'Makassar',
    regionLabel: 'Sulawesi Selatan · Maritim Timur',
    quotaTier: 'MENENGAH',
    quotaLabel: 'Kuota Menengah',
    quotaPantukhirDelta: 1,
    matraAffinity: 'AL',
    matraAffinityBonus: 5,
    statBonuses: { fitness: 4, health: 2 },
    desc: 'Semangat pelaut ulung (+4 Fisik, +2 Kesehatan, +5 bonus seleksi TNI AL) dengan kuota kompetitif.',
  },
  {
    name: 'Jayapura',
    regionLabel: 'Papua · Kodam Cenderawasih',
    quotaTier: 'AFIRMASI',
    quotaLabel: 'Kuota Afirmasi (+5 Seleksi Daerah)',
    quotaPantukhirDelta: 5,
    matraAffinity: 'AD',
    matraAffinityBonus: 3,
    statBonuses: { fitness: 4, mental: 4 },
    desc: 'Ketangguhan alam timur (+4 Fisik, +4 Mental) dengan jalur kuota afirmasi putra/putri daerah (+5).',
  },
  {
    name: 'Kupang (Perbatasan)',
    regionLabel: 'NTT · Sektor Perbatasan RI-RDTL',
    quotaTier: 'AFIRMASI',
    quotaLabel: 'Kuota Afirmasi (+6 Seleksi Perbatasan)',
    quotaPantukhirDelta: 6,
    matraAffinity: 'AD',
    matraAffinityBonus: 2,
    statBonuses: { mental: 4, fitness: 3 },
    desc: 'Wilayah garda terdepan perbatasan (+4 Mental, +3 Fisik) & prioritas kuota afirmasi perbatasan (+6).',
  },
  {
    name: 'Yogyakarta',
    regionLabel: 'DIY · Adisutjipto',
    quotaTier: 'MENENGAH',
    quotaLabel: 'Kuota Menengah',
    quotaPantukhirDelta: -1,
    matraAffinity: 'AU',
    matraAffinityBonus: 4,
    statBonuses: { intellect: 3, health: 2 },
    desc: 'Kota pelajar & tradisi karbol AAU (+3 Cerdas, +2 Kesehatan, +4 bonus seleksi TNI AU).',
  },
  {
    name: 'Medan',
    regionLabel: 'Sumatera Utara · Bukit Barisan',
    quotaTier: 'REGULER',
    quotaLabel: 'Kuota Reguler (+1)',
    quotaPantukhirDelta: 1,
    matraAffinity: 'AD',
    matraAffinityBonus: 2,
    statBonuses: { mental: 3, fitness: 2, discipline: 1 },
    desc: 'Karakter tegas pantang mundur (+3 Mental, +2 Fisik, +1 Disiplin) dengan peluang kuota seimbang.',
  },
  {
    name: 'Malang',
    regionLabel: 'Jawa Timur · Pangkalan Udara & Divif',
    quotaTier: 'REGULER',
    quotaLabel: 'Kuota Reguler (+1)',
    quotaPantukhirDelta: 1,
    matraAffinity: 'AU',
    matraAffinityBonus: 2,
    statBonuses: { fitness: 2, intellect: 2, health: 1 },
    desc: 'Iklim sejuk ideal pembinaan fisik (+2 Fisik, +2 Cerdas, +1 Kesehatan) di jalur kuota reguler.',
  },
  {
    name: 'Semarang',
    regionLabel: 'Jawa Tengah · Pesisir Utara',
    quotaTier: 'REGULER',
    quotaLabel: 'Kuota Reguler (+1)',
    quotaPantukhirDelta: 1,
    matraAffinity: null,
    matraAffinityBonus: 0,
    statBonuses: { discipline: 2, intellect: 2 },
    desc: 'Tertib & seimbang (+2 Disiplin, +2 Cerdas) untuk membuka peluang fleksibel di ketiga matra.',
  },
  {
    name: 'Solo',
    regionLabel: 'Jawa Tengah · Kandang Menjangan',
    quotaTier: 'REGULER',
    quotaLabel: 'Kuota Reguler (+1)',
    quotaPantukhirDelta: 1,
    matraAffinity: 'AD',
    matraAffinityBonus: 2,
    statBonuses: { discipline: 3, mental: 2 },
    desc: 'Etos kesatria Mataram (+3 Disiplin, +2 Mental) dengan dukungan jalur reguler TNI AD.',
  },
  {
    name: 'Bogor',
    regionLabel: 'Jawa Barat · Sentra Riset Pertahanan',
    quotaTier: 'MENENGAH',
    quotaLabel: 'Kuota Menengah',
    quotaPantukhirDelta: -1,
    matraAffinity: null,
    matraAffinityBonus: 0,
    statBonuses: { health: 3, intellect: 2 },
    desc: 'Lingkungan asri penunjang daya tahan (+3 Kesehatan, +2 Cerdas) dengan persaingan tingkat menengah.',
  },
];

export function getCityOriginSpec(cityName?: string): CityOriginSpec {
  return (
    CITY_ORIGIN_CATALOG.find((c) => c.name === cityName) ?? CITY_ORIGIN_CATALOG[0]
  );
}

export const BASE_POINT_BUY_BUDGET = 2;

export interface PointBuyTalentSpec {
  id: PointBuyTalentId;
  name: string;
  cost: number; // positive integer cost (e.g. 1)
  legacyTalent: TalentId;
  statBonuses: Partial<Stats>;
  pantukhirBonus: number;
  desc: string;
}

export const POINT_BUY_TALENTS: PointBuyTalentSpec[] = [
  {
    id: 'ATLETIS_ALAMI',
    name: 'Atletis Alami',
    cost: 1,
    legacyTalent: 'ATLETIS',
    statBonuses: { fitness: 9, health: 4 },
    pantukhirBonus: 1,
    desc: 'Pertumbuhan latihan Samapta 20% lebih cepat dan ketahanan fisik awal unggul.',
  },
  {
    id: 'OTAK_TAKTIS',
    name: 'Otak Taktis',
    cost: 1,
    legacyTalent: 'TAKTIS',
    statBonuses: { intellect: 10 },
    pantukhirBonus: 3,
    desc: 'Analisis tajam untuk Psikotes Akademi/Pa PK, kursus perwira, dan operasi rahasia.',
  },
  {
    id: 'JIWA_KOMANDO',
    name: 'Jiwa Komando',
    cost: 1,
    legacyTalent: 'KHARISMA',
    statBonuses: { mental: 8, discipline: 4 },
    pantukhirBonus: 2,
    desc: 'Kewibawaan memimpin regu, cepat akrab dengan komandan & mempercepat kenaikan jabatan.',
  },
  {
    id: 'DISIPLIN_BESI',
    name: 'Disiplin Besi',
    cost: 1,
    legacyTalent: 'DISIPLIN_BESI',
    statBonuses: { discipline: 9, mental: 4 },
    pantukhirBonus: 2,
    desc: 'Ketahanan mental tinggi terhadap tekanan barak serta minim pelanggaran dinas.',
  },
  {
    id: 'POSTUR_PRIMA',
    name: 'Postur & Kardio Prima',
    cost: 1,
    legacyTalent: 'ATLETIS',
    statBonuses: { health: 7, fitness: 5 },
    pantukhirBonus: 1,
    desc: 'Proporsi tubuh & kapasitas paru ideal untuk mendongkrak nilai Rikkes TNI.',
  },
];

export interface PointBuyFlawSpec {
  id: PointBuyFlawId;
  name: string;
  pointGain: number; // +1 or +2
  statPenalties: Partial<Stats>;
  annualExpenseIdr?: number;
  rikkesPenalty: number;
  desc: string;
}

export const POINT_BUY_FLAWS: PointBuyFlawSpec[] = [
  {
    id: 'MINUS_MATA',
    name: 'Minus Mata',
    pointGain: 1,
    statPenalties: { health: -5, discipline: -2 },
    rikkesPenalty: 6,
    desc: 'Mengenakan kacamata; berisiko pada Rikkes Mata (terutama jalur Penerbang TNI AU & Penembak).',
  },
  {
    id: 'ASMA_RINGAN',
    name: 'Asma Ringan',
    pointGain: 1,
    statPenalties: { health: -9, fitness: -4 },
    rikkesPenalty: 5,
    desc: 'Menurunkan Kesehatan & Fisik awal serta membatasi daya tahan lari/renang berat.',
  },
  {
    id: 'TULANG_PUNGGUNG',
    name: 'Tulang Punggung Keluarga',
    pointGain: 2,
    statPenalties: { mental: -2 },
    annualExpenseIdr: 1_800_000,
    rikkesPenalty: 0,
    desc: 'Wajib mengirim nafkah keluarga Rp 1,8 Jt/tahun mulai usia 18 thn; tekanan ekonomi tinggi.',
  },
];

export function computePointBuyBalance(
  pointTraits: PointBuyTalentId[],
  pointFlaws: PointBuyFlawId[]
): {
  budget: number;
  spent: number;
  gained: number;
  remaining: number;
} {
  const spent = pointTraits.reduce((acc, id) => {
    const spec = POINT_BUY_TALENTS.find((t) => t.id === id);
    return acc + (spec?.cost ?? 0);
  }, 0);
  const gained = pointFlaws.reduce((acc, id) => {
    const spec = POINT_BUY_FLAWS.find((f) => f.id === id);
    return acc + (spec?.pointGain ?? 0);
  }, 0);
  return {
    budget: BASE_POINT_BUY_BUDGET,
    spent,
    gained,
    remaining: BASE_POINT_BUY_BUDGET + gained - spent,
  };
}

export interface BuilderPreviewInput {
  background: FamilyBackground;
  birthPlace: string;
  dreamMatra: Matra | 'BEBAS';
  pointTraits: PointBuyTalentId[];
  pointFlaws: PointBuyFlawId[];
  difficulty: DifficultyMode;
  startMode: StartPrologMode;
}

export interface StarterBuildAnalysis {
  stats: Stats;
  startingCashIdr: number;
  age18ExpectedCashIdr: number;
  pointBalance: ReturnType<typeof computePointBuyBalance>;
  recommendedMatra: Matra;
  fitLabel: 'Sangat Cocok' | 'Cukup Cocok' | 'Berisiko';
  fitTone: 'good' | 'warn' | 'risk';
  warnings: string[];
  strengths: string[];
}

function clampPreviewStat(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function computeBuilderPreviewStats(input: {
  background: FamilyBackground;
  birthPlace: string;
  pointTraits: PointBuyTalentId[];
  pointFlaws: PointBuyFlawId[];
  startMode: StartPrologMode;
}): Stats {
  const bgDef =
    FAMILY_BACKGROUNDS.find((b) => b.id === input.background) ?? FAMILY_BACKGROUNDS[1];
  const citySpec = getCityOriginSpec(input.birthPlace);
  const isFast18 = input.startMode === 'FAST_TRACK_18';

  let health = 69 + (bgDef.statBonuses.health ?? 0) + (citySpec.statBonuses.health ?? 0) + (isFast18 ? 6 : 0);
  let fitness = 35 + (bgDef.statBonuses.fitness ?? 0) + (citySpec.statBonuses.fitness ?? 0) + (isFast18 ? 28 : 0);
  let discipline = 33 + (bgDef.statBonuses.discipline ?? 0) + (citySpec.statBonuses.discipline ?? 0) + (isFast18 ? 28 : 0);
  let intellect = 35 + (bgDef.statBonuses.intellect ?? 0) + (citySpec.statBonuses.intellect ?? 0) + (isFast18 ? 28 : 0);
  let mental = 58 + (bgDef.statBonuses.mental ?? 0) + (citySpec.statBonuses.mental ?? 0) + (isFast18 ? 8 : 0);

  for (const tid of input.pointTraits) {
    const spec = POINT_BUY_TALENTS.find((t) => t.id === tid);
    if (!spec) continue;
    health += spec.statBonuses.health ?? 0;
    fitness += spec.statBonuses.fitness ?? 0;
    discipline += spec.statBonuses.discipline ?? 0;
    intellect += spec.statBonuses.intellect ?? 0;
    mental += spec.statBonuses.mental ?? 0;
  }

  for (const fid of input.pointFlaws) {
    const spec = POINT_BUY_FLAWS.find((f) => f.id === fid);
    if (!spec) continue;
    health += spec.statPenalties.health ?? 0;
    fitness += spec.statPenalties.fitness ?? 0;
    discipline += spec.statPenalties.discipline ?? 0;
    intellect += spec.statPenalties.intellect ?? 0;
    mental += spec.statPenalties.mental ?? 0;
  }

  return {
    health: clampPreviewStat(health),
    fitness: clampPreviewStat(fitness),
    discipline: clampPreviewStat(discipline),
    intellect: clampPreviewStat(intellect),
    mental: clampPreviewStat(mental),
  };
}

export function analyzeStarterBuild(input: BuilderPreviewInput): StarterBuildAnalysis {
  const stats = computeBuilderPreviewStats(input);
  const bgDef =
    FAMILY_BACKGROUNDS.find((b) => b.id === input.background) ?? FAMILY_BACKGROUNDS[1];
  const citySpec = getCityOriginSpec(input.birthPlace);
  const pointBalance = computePointBuyBalance(input.pointTraits, input.pointFlaws);

  const adScore = stats.fitness * 0.4 + stats.discipline * 0.35 + stats.mental * 0.25 + (citySpec.matraAffinity === 'AD' ? citySpec.matraAffinityBonus : 0);
  const alScore = stats.fitness * 0.4 + stats.health * 0.35 + stats.mental * 0.25 + (citySpec.matraAffinity === 'AL' ? citySpec.matraAffinityBonus : 0);
  const auScore = stats.intellect * 0.45 + stats.health * 0.35 + stats.discipline * 0.2 + (citySpec.matraAffinity === 'AU' ? citySpec.matraAffinityBonus : 0) - (input.pointFlaws.includes('MINUS_MATA') ? 10 : 0);

  const recommendedMatra: Matra =
    auScore >= adScore && auScore >= alScore
      ? 'AU'
      : alScore >= adScore
      ? 'AL'
      : 'AD';

  const warnings: string[] = [];
  const strengths: string[] = [];

  if (pointBalance.remaining < 0) {
    warnings.push(
      `Defisit ${Math.abs(pointBalance.remaining)} Poin Bakat: kurangi Bakat Unggulan atau pilih Tantangan Bawaan.`
    );
  }

  if (input.pointFlaws.includes('MINUS_MATA')) {
    if (input.dreamMatra === 'AU') {
      warnings.push(
        'Kekurangan Minus Mata berisiko berat pada Rikkes Mata seleksi TNI AU / AAU Penerbang.'
      );
    } else {
      warnings.push(
        'Minus Mata (-6 nilai Rikkes): pertimbangkan jalur darat/laut atau siapkan koreksi medis sebelum daftar.'
      );
    }
  }

  if (input.pointFlaws.includes('ASMA_RINGAN')) {
    warnings.push(
      `Asma Ringan menekan Kesehatan awal (${stats.health}); latih fisik bertahap & jaga kebugaran sebelum Rikkes.`
    );
  }

  if (input.pointFlaws.includes('TULANG_PUNGGUNG')) {
    warnings.push(
      'Tulang Punggung Keluarga memotong Rp 1,8 Jt/tahun mulai usia 18 thn — siapkan pendapatan sampingan atau kas awal.'
    );
  }

  const isFast = input.startMode === 'FAST_TRACK_18';
  const lowHealthThresh = isFast ? 66 : 62;
  const lowStatThresh = isFast ? 62 : 35;

  if (stats.health < lowHealthThresh && !input.pointFlaws.includes('ASMA_RINGAN')) {
    warnings.push(`Kesehatan awal (${stats.health}) agak tipis untuk standar Rikkes TNI.`);
  }
  if (stats.fitness < lowStatThresh) {
    warnings.push(`Fisik awal (${stats.fitness}) relatif rendah; butuh porsi latihan Samapta ekstra.`);
  }
  if (stats.discipline < lowStatThresh) {
    warnings.push(`Disiplin awal (${stats.discipline}) rendah; awasi jalur Akademi TNI yang menuntut disiplin tinggi.`);
  }
  if (stats.intellect < lowStatThresh && (input.dreamMatra === 'AU' || input.dreamMatra === 'BEBAS')) {
    warnings.push(`Kecerdasan awal (${stats.intellect}) rendah untuk target Psikotes Perwira / TNI AU.`);
  }

  if (citySpec.quotaTier === 'KETAT') {
    warnings.push(
      `Kuota daerah ${citySpec.name} ketat (${citySpec.quotaPantukhirDelta} poin Pantukhir) — imbangi dengan skor Samapta & Psikotes tinggi.`
    );
  } else if (citySpec.quotaTier === 'AFIRMASI') {
    strengths.push(
      `Jalur Kuota Afirmasi ${citySpec.name} memberi keunggulan +${citySpec.quotaPantukhirDelta} poin seleksi daerah.`
    );
  }

  if (input.dreamMatra !== 'BEBAS' && citySpec.matraAffinity === input.dreamMatra) {
    strengths.push(
      `Kelahiran ${citySpec.name} selaras dengan TNI ${input.dreamMatra} (+${citySpec.matraAffinityBonus} bonus seleksi matra).`
    );
  }

  if (input.difficulty === 'HARDCORE') {
    warnings.push('Mode Hardcore aktif: ambang seleksi TNI lebih ketat & risiko operasi 2x lipat (Skor Dinasti 2x).');
  }

  if (input.background === 'PRAJURIT') {
    strengths.push('Latar Keluarga Prajurit memberi +2 bonus Pantukhir & peluang beasiswa SMA Taruna.');
  } else if (input.background === 'ELIT') {
    strengths.push(`Modal awal besar (${new Intl.NumberFormat('id-ID').format(bgDef.fastTrackCashIdr)} di usia 18) mempermudah diklat & aset.`);
  }

  const severeIssues =
    pointBalance.remaining < 0 ||
    (input.dreamMatra === 'AU' && input.pointFlaws.includes('MINUS_MATA')) ||
    stats.health < (isFast ? 62 : 58) ||
    (input.dreamMatra === 'AU' && stats.intellect < lowStatThresh);

  const fitLabel: StarterBuildAnalysis['fitLabel'] = severeIssues
    ? 'Berisiko'
    : warnings.length <= 1 && (input.dreamMatra === 'BEBAS' || input.dreamMatra === recommendedMatra || citySpec.matraAffinity === input.dreamMatra)
    ? 'Sangat Cocok'
    : 'Cukup Cocok';

  const fitTone: StarterBuildAnalysis['fitTone'] =
    fitLabel === 'Sangat Cocok' ? 'good' : fitLabel === 'Cukup Cocok' ? 'warn' : 'risk';

  return {
    stats,
    startingCashIdr: isFast ? bgDef.fastTrackCashIdr : 0,
    age18ExpectedCashIdr: bgDef.fastTrackCashIdr,
    pointBalance,
    recommendedMatra,
    fitLabel,
    fitTone,
    warnings,
    strengths,
  };
}

export interface EnlistmentPathSpec {
  id: EnlistmentPathId;
  title: string;
  schoolName: string;
  startRankLabel: string;
  difficultyLabel: string;
  minAge: number;
  maxAge: number;
  minHealth: number;
  minFitness: number;
  minDiscipline: number;
  minIntellect: number;
  minSamapta: number;
  minSchoolGrade: number;
  minTrainedDrills: number;
  trainingYears: number;
  feeIdr: number;
  requiresCleanSkck: boolean;
  requiresS1?: boolean;
  psikotesCount: number;
  psikotesDifficulty: 'dasar' | 'menengah' | 'sulit';
  passingCompositeScore: number;
  desc: string;
}

export const ENLISTMENT_SPECS: EnlistmentPathSpec[] = [
  {
    id: 'TAMTAMA',
    title: 'Jalur Tamtama (Secata PK)',
    schoolName: 'Secata PK',
    startRankLabel: 'Prada / Kelasi Dua',
    difficultyLabel: 'Menantang',
    minAge: 18,
    maxAge: 22,
    minHealth: 66,
    minFitness: 64,
    minDiscipline: 58,
    minIntellect: 50,
    minSamapta: 58,
    minSchoolGrade: 62,
    minTrainedDrills: 3,
    trainingYears: 1,
    feeIdr: 500_000,
    requiresCleanSkck: false,
    psikotesCount: 4,
    psikotesDifficulty: 'dasar',
    passingCompositeScore: 64,
    desc: 'Batas usia 18–22 thn. Wajib Rapor >= 62, min. 3 cabang latihan fisik (Samapta 58+), psikotes 4 soal, & Dikma 1 tahun.',
  },
  {
    id: 'BINTARA',
    title: 'Jalur Bintara (Secaba PK)',
    schoolName: 'Secaba PK',
    startRankLabel: 'Sersan Dua (Serda)',
    difficultyLabel: 'Ketat',
    minAge: 18,
    maxAge: 24,
    minHealth: 74,
    minFitness: 72,
    minDiscipline: 70,
    minIntellect: 65,
    minSamapta: 70,
    minSchoolGrade: 74,
    minTrainedDrills: 4,
    trainingYears: 1,
    feeIdr: 1_000_000,
    requiresCleanSkck: true,
    psikotesCount: 5,
    psikotesDifficulty: 'menengah',
    passingCompositeScore: 76,
    desc: 'Batas usia 18–24 thn. Wajib SKCK bersih, Rapor >= 74, min. 4 cabang latihan (Samapta 70+), psikotes 5 soal, & Dikma 1 tahun.',
  },
  {
    id: 'PERWIRA',
    title: 'Akademi TNI (Akmil / AAL / AAU)',
    schoolName: 'Akademi TNI',
    startRankLabel: 'Letnan Dua (Letda)',
    difficultyLabel: 'Sangat Sulit (Elit)',
    minAge: 18,
    maxAge: 22,
    minHealth: 80,
    minFitness: 78,
    minDiscipline: 78,
    minIntellect: 78,
    minSamapta: 80,
    minSchoolGrade: 82,
    minTrainedDrills: 4,
    trainingYears: 4,
    feeIdr: 2_000_000,
    requiresCleanSkck: true,
    psikotesCount: 6,
    psikotesDifficulty: 'sulit',
    passingCompositeScore: 86,
    desc: 'Khusus lulusan SMA Taruna / SMA IPA berprestasi (Rapor >= 82), usia 18–22, Samapta 80+ (4+ cabang), & Taruna 4 tahun.',
  },
  {
    id: 'PA_PK',
    title: 'Perwira Karier (Jalur S1 Pa PK TNI)',
    schoolName: 'Sepa PK TNI',
    startRankLabel: 'Letnan Dua (Letda)',
    difficultyLabel: 'Elit Sarjana',
    minAge: 21,
    maxAge: 28,
    minHealth: 76,
    minFitness: 72,
    minDiscipline: 75,
    minIntellect: 80,
    minSamapta: 72,
    minSchoolGrade: 70,
    minTrainedDrills: 3,
    trainingYears: 1,
    feeIdr: 2_200_000,
    requiresCleanSkck: true,
    requiresS1: true,
    psikotesCount: 6,
    psikotesDifficulty: 'sulit',
    passingCompositeScore: 80,
    desc: 'Jalur Sarjana S1 hingga usia maksimal 28 tahun! Wajib lulus Kuliah S1, SKCK bersih, Cerdas 80+, Samapta 72+, & Dikma 1 tahun.',
  },
];

export const ALTERNATIVE_CAREER_CATALOG: {
  id: AlternativeCareerId;
  title: string;
  roleLabel: string;
  annualIncomeIdr: number;
  dutyPayoutIdr: number;
  desc: string;
}[] = [
  {
    id: 'BASARNAS',
    title: 'Badan Nasional Pencarian & Pertolongan (Basarnas)',
    roleLabel: 'Rescuer Ahli Basarnas',
    annualIncomeIdr: 42_000_000,
    dutyPayoutIdr: 6_500_000,
    desc: 'Mengabdikan ketangguhan fisik dan mental dalam misi SAR penyelamatan jiwa lintas darat, laut, dan udara.',
  },
  {
    id: 'DAMKAR',
    title: 'Dinas Pemadam Kebakaran & Penyelamatan',
    roleLabel: 'Komandan Regu Damkar',
    annualIncomeIdr: 36_000_000,
    dutyPayoutIdr: 5_500_000,
    desc: 'Garda terdepan penyelamatan warga sipil dalam insiden kebakaran, evakuasi darurat, dan bencana kota.',
  },
  {
    id: 'KOMCAD',
    title: 'Komponen Cadangan Pertahanan Negara (Komcad)',
    roleLabel: 'Prajurit Komponen Cadangan',
    annualIncomeIdr: 32_000_000,
    dutyPayoutIdr: 5_000_000,
    desc: 'Melanjutkan pengabdian bela negara resmi di bawah pembinaan Kemenhan RI sambil tetap berkarya di masyarakat.',
  },
  {
    id: 'LOGISTIK',
    title: 'Pengusaha Logistik & Jasa Angkutan Strategis',
    roleLabel: 'Direktur Armada Logistik Nusantara',
    annualIncomeIdr: 58_000_000,
    dutyPayoutIdr: 9_500_000,
    desc: 'Membangun usaha rantai pasok nasional untuk menopang ekonomi keluarga dan mewariskan modal kuat ke generasi berikutnya.',
  },
];

export const PSIKOTES_BANK: PsikotesQuestion[] = [
  // DASAR
  {
    id: 'psi_d1',
    difficulty: 'dasar',
    prompt: 'Lanjutkan deret angka berikut: 4, 8, 12, 16, ...',
    options: ['18', '20', '22', '24'],
    correctIndex: 1,
  },
  {
    id: 'psi_d2',
    difficulty: 'dasar',
    prompt: 'Manakah yang merupakan dasar negara Republik Indonesia?',
    options: ['Saptamarga', 'Pancasila', 'Tridharma', 'Bhineka'],
    correctIndex: 1,
  },
  {
    id: 'psi_d3',
    difficulty: 'dasar',
    prompt: 'KOMPAS berhubungan dengan ARAH, sebagaimana JAM berhubungan dengan ...',
    options: ['JARUM', 'WAKTU', 'ANGKA', 'LENGAN'],
    correctIndex: 1,
  },
  {
    id: 'psi_d4',
    difficulty: 'dasar',
    prompt: 'Jika 1 regu terdiri dari 10 prajurit, berapa prajurit dalam 3 peleton (masing-masing 3 regu)?',
    options: ['30', '60', '90', '100'],
    correctIndex: 2,
  },

  // MENENGAH
  {
    id: 'psi_m1',
    difficulty: 'menengah',
    prompt: 'Lanjutkan pola bilangan: 3, 6, 12, 24, 48, ...',
    options: ['72', '84', '96', '108'],
    correctIndex: 2,
  },
  {
    id: 'psi_m2',
    difficulty: 'menengah',
    prompt: 'Hari Juang Kartika (Hari TNI AD) diperingati mengenang Pertempuran Ambarawa setiap tanggal ...',
    options: ['5 Oktober', '10 November', '15 Desember', '17 Agustus'],
    correctIndex: 2,
  },
  {
    id: 'psi_m3',
    difficulty: 'menengah',
    prompt: 'Jika semua Taruna disiplin, dan Raka adalah seorang Taruna, maka ...',
    options: [
      'Raka mungkin tidak disiplin',
      'Raka pasti disiplin',
      'Sebagian Taruna bukan Raka',
      'Tidak dapat disimpulkan',
    ],
    correctIndex: 1,
  },
  {
    id: 'psi_m4',
    difficulty: 'menengah',
    prompt: 'Sebuah konvoi logistik menempuh 180 km dalam 3 jam. Berapa kecepatan rata-ratanya?',
    options: ['45 km/jam', '55 km/jam', '60 km/jam', '65 km/jam'],
    correctIndex: 2,
  },
  {
    id: 'psi_m5',
    difficulty: 'menengah',
    prompt: 'Pedoman hidup prajurit TNI yang berisi 7 butir ikrar disebut ...',
    options: ['Sumpah Prajurit', 'Sapta Marga', 'Delapan Wajib TNI', 'Dasa Darma'],
    correctIndex: 1,
  },

  // SULIT
  {
    id: 'psi_s1',
    difficulty: 'sulit',
    prompt: 'Pola bilangan: 2, 5, 11, 23, 47, ... Angka selanjutnya adalah:',
    options: ['91', '94', '95', '99'],
    correctIndex: 2,
  },
  {
    id: 'psi_s2',
    difficulty: 'sulit',
    prompt: 'Pada peta skala 1:50.000, jarak pos ke sasaran adalah 6 cm. Jarak sebenarnya adalah:',
    options: ['300 meter', '3 kilometer', '30 kilometer', '6 kilometer'],
    correctIndex: 1,
  },
  {
    id: 'psi_s3',
    difficulty: 'sulit',
    prompt: 'Dalam doktrin Pertahanan Semesta (Sishankamrata), komponen utama pertahanan negara adalah:',
    options: ['Polri', 'TNI', 'Bela Negara Sipil', 'Satpol PP'],
    correctIndex: 1,
  },
  {
    id: 'psi_s4',
    difficulty: 'sulit',
    prompt: 'Dua regu patroli berangkat berlawanan arah dari titik A: 12 km ke utara, lalu masing-masing belok 5 km ke timur dan barat? Berapa jarak regu pertama dari titik A?',
    options: ['13 km', '15 km', '17 km', '14 km'],
    correctIndex: 0,
  },
  {
    id: 'psi_s5',
    difficulty: 'sulit',
    prompt: 'Siapakah Panglima Besar TNI pertama yang memimpin perang gerilya meski dalam kondisi sakit?',
    options: [
      'Jenderal Ahmad Yani',
      'Jenderal Besar Soedirman',
      'Jenderal A.H. Nasution',
      'Jenderal Gatot Soebroto',
    ],
    correctIndex: 1,
  },
  {
    id: 'psi_s6',
    difficulty: 'sulit',
    prompt: 'Baterai artileri menembak dengan sudut elevasi tetap. Jika pasokan munisi 480 butir habis dalam 12 salvo untuk 4 pucuk meriam, berapa butir tiap pucuk per salvo?',
    options: ['8 butir', '10 butir', '12 butir', '15 butir'],
    correctIndex: 1,
  },
];

export const ASSET_CATALOG: {
  catalogId: string;
  name: string;
  category: 'kendaraan' | 'properti' | 'usaha';
  priceIdr: number;
  annualIncomeIdr: number;
  annualCostIdr: number;
  minGeneration?: number;
  desc: string;
}[] = [
  {
    catalogId: 'motor_trail',
    name: 'Motor Trail Pribadi',
    category: 'kendaraan',
    priceIdr: 28_000_000,
    annualIncomeIdr: 0,
    annualCostIdr: 1_200_000,
    desc: 'Kendaraan tangguh untuk mobilitas pribadi di segala medan.',
  },
  {
    catalogId: 'mobil_suv',
    name: 'Mobil Keluarga SUV',
    category: 'kendaraan',
    priceIdr: 240_000_000,
    annualIncomeIdr: 0,
    annualCostIdr: 6_500_000,
    desc: 'Kenyamanan perjalanan jauh bersama pasangan dan anak-anak.',
  },
  {
    catalogId: 'kios_mikro',
    name: 'Warung & Kedai Kopi Mikro',
    category: 'usaha',
    priceIdr: 3_500_000,
    annualIncomeIdr: 1_800_000,
    annualCostIdr: 600_000,
    desc: 'Usaha legal modal kecil untuk arus kas harian maupun gerbang awal pencucian dana gelap.',
  },
  {
    catalogId: 'kios_waralaba',
    name: 'Usaha Kuliner & Waralaba Mikro',
    category: 'usaha',
    priceIdr: 45_000_000,
    annualIncomeIdr: 9_000_000,
    annualCostIdr: 2_000_000,
    desc: 'Bisnis legal skala kecil yang sah untuk arus kas harian maupun kamuflase pembukuan.',
  },
  {
    catalogId: 'kebun_kopi',
    name: 'Lahan Kebun Produktif',
    category: 'properti',
    priceIdr: 150_000_000,
    annualIncomeIdr: 18_000_000,
    annualCostIdr: 3_000_000,
    desc: 'Menghasilkan panen tahunan bersih dan nilai tanah terus naik.',
  },
  {
    catalogId: 'rumah_pribadi',
    name: 'Rumah Pribadi Permanen',
    category: 'properti',
    priceIdr: 450_000_000,
    annualIncomeIdr: 0,
    annualCostIdr: 4_500_000,
    desc: 'Hunian hak milik untuk keluarga setelah purna tugas.',
  },
  {
    catalogId: 'ruko_sewa',
    name: 'Ruko Komersial 2 Lantai',
    category: 'usaha',
    priceIdr: 720_000_000,
    annualIncomeIdr: 64_000_000,
    annualCostIdr: 8_000_000,
    desc: 'Pendapatan sewa tahunan besar untuk membangun kekayaan dinasti.',
  },
  {
    catalogId: 'kontraktor_pertahanan',
    name: 'Perusahaan Kontraktor & Logistik Pertahanan',
    category: 'usaha',
    priceIdr: 1_800_000_000,
    annualIncomeIdr: 210_000_000,
    annualCostIdr: 25_000_000,
    minGeneration: 2,
    desc: 'Eksklusif Generasi ke-2+: Bisnis skala besar rantai pasok strategis nasional beromzet ratusan juta per tahun.',
  },
  {
    catalogId: 'kawasan_apartemen',
    name: 'Kawasan Properti Terpadu & Apartemen',
    category: 'properti',
    priceIdr: 2_600_000_000,
    annualIncomeIdr: 295_000_000,
    annualCostIdr: 35_000_000,
    minGeneration: 2,
    desc: 'Eksklusif Generasi ke-2+: Kompleks hunian modern dengan arus kas sewa masif untuk menjaga kejayaan dinasti.',
  },
];

export const CLUB_CATALOG: {
  id: 'PRAMUKA' | 'PASKIBRA' | 'SILAT' | 'PMR' | 'SAINS';
  name: string;
  minAge: number;
  annualDelta: Partial<Stats>;
  desc: string;
}[] = [
  {
    id: 'PRAMUKA',
    name: 'Gerakan Pramuka (Saka Wira Kartika)',
    minAge: 7,
    annualDelta: { discipline: 1, fitness: 1 },
    desc: 'Melatih kemandirian, survival hutan, dan kepemimpinan regu sejak dini.',
  },
  {
    id: 'PASKIBRA',
    name: 'Paskibra Sekolah',
    minAge: 12,
    annualDelta: { discipline: 2, fitness: 1 },
    desc: 'Baris-berbaris tegap dan disiplin apel yang membantu kelulusan seleksi TNI.',
  },
  {
    id: 'SILAT',
    name: 'Perguruan Pencak Silat Nasional',
    minAge: 8,
    annualDelta: { fitness: 2, mental: 1 },
    desc: 'Meningkatkan kebugaran fisik, refleks pertarungan, dan ketahanan tubuh.',
  },
  {
    id: 'PMR',
    name: 'Palang Merah Remaja (PMR)',
    minAge: 10,
    annualDelta: { health: 1, intellect: 1 },
    desc: 'Membekali pengetahuan pertolongan pertama lapangan dan kepedulian sosial.',
  },
  {
    id: 'SAINS',
    name: 'Klub Matematika & Strategi',
    minAge: 9,
    annualDelta: { intellect: 2 },
    desc: 'Mengasah logika spasial untuk menembus Psikotes Akademi TNI.',
  },
];

export const HOBBY_CATALOG: {
  id: 'CATUR' | 'MANCING' | 'PERBAKIN' | 'FOTOGRAFI';
  name: string;
  costIdr: number;
  minAge: number;
  actionCost: number;
  delta: Partial<Stats>;
  samaptaBoost?: number;
  desc: string;
}[] = [
  {
    id: 'CATUR',
    name: 'Turnamen Catur Taktis',
    costIdr: 0,
    minAge: 7,
    actionCost: 1,
    delta: { intellect: 3, mental: 6, discipline: 1 },
    desc: 'Gratis! Mengasah strategi taktis dan meredakan kepenatan pikiran.',
  },
  {
    id: 'MANCING',
    name: 'Memancing & Rekreasi Alam',
    costIdr: 350_000,
    minAge: 10,
    actionCost: 1,
    delta: { mental: 10, health: 2 },
    desc: 'Memulihkan stres berat akibat tekanan barak maupun pekerjaan.',
  },
  {
    id: 'PERBAKIN',
    name: 'Klub Menembak Perbakin',
    costIdr: 1_800_000,
    minAge: 16,
    actionCost: 2,
    delta: { discipline: 3, mental: 5 },
    samaptaBoost: 4,
    desc: 'Latihan membidik sasaran berbayar yang turut mendongkrak skor Samapta.',
  },
  {
    id: 'FOTOGRAFI',
    name: 'Fotografi & Jelajah Nusantara',
    costIdr: 750_000,
    minAge: 14,
    actionCost: 1,
    delta: { mental: 8, intellect: 2, fitness: 1 },
    desc: 'Mengenal keragaman wilayah Nusantara sambil menyegarkan mental.',
  },
];

export const DEPLOYMENT_CATALOG: {
  id: string;
  name: string;
  durationYears: number;
  minRankOrder: number;
  annualBonusIdr: number;
  meritReward: number;
  medalReward: string;
  desc: string;
}[] = [
  {
    id: 'satgas_pamtas',
    name: 'Satgas Pengamanan Perbatasan (Pamtas)',
    durationYears: 1,
    minRankOrder: 0,
    annualBonusIdr: 18_000_000,
    meritReward: 22,
    medalReward: 'Satya Lencana Dharma Nusa',
    desc: 'Penugasan garis depan menjaga kedaulatan patok perbatasan darat/laut selama 1 tahun.',
  },
  {
    id: 'satgas_pulau_terluar',
    name: 'Satgas Pulau Terluar & Perairan Natuna',
    durationYears: 1,
    minRankOrder: 3,
    annualBonusIdr: 24_000_000,
    meritReward: 26,
    medalReward: 'Satya Lencana Wira Dharma',
    desc: 'Menjaga wilayah kepulauan strategis NKRI dengan tunjangan operasi khusus.',
  },
  {
    id: 'garuda_pbb',
    name: 'Kontingen Garuda PBB (Misi Perdamaian Dunia)',
    durationYears: 2,
    minRankOrder: 6,
    annualBonusIdr: 36_000_000,
    meritReward: 42,
    medalReward: 'Satya Lencana Santi Dharma PBB',
    desc: 'Penugasan bergengsi 2 tahun di luar negeri mengenakan Baret Biru Perserikatan Bangsa-Bangsa.',
  },
  {
    id: 'komando_gabungan',
    name: 'Komando Tugas Gabungan Strategis Nasional',
    durationYears: 2,
    minRankOrder: 14,
    annualBonusIdr: 48_000_000,
    meritReward: 55,
    medalReward: 'Bintang Kartika / Jalasena / Swa Bhuwana Nararya',
    desc: 'Operasi strategis lintas matra khusus Perwira untuk memantapkan karier menuju Pati.',
  },
];

export const SPECIAL_ASSIGNMENTS_CATALOG: import('./types').SpecialAssignmentSpec[] = [
  {
    id: 'ops_patroli_senyap',
    codename: 'OPS SANDI RIMBA',
    title: 'Infiltrasi & Pengintaian Perbatasan',
    minRankOrder: 0,
    recommendedFitness: 68,
    recommendedMental: 65,
    baseFailureRate: 0.34,
    actionCost: 2,
    reputationGain: 10,
    meritGain: 24,
    cashBonusIdr: 12_000_000,
    successHealthCost: 8,
    successMentalCost: 6,
    failureHealthLoss: 20,
    failureMentalLoss: 14,
    failureDeathChance: 0.04,
    desc: 'Patroli pengintaian senyap lintas medan berat untuk memetakan jalur penyelundupan bersenjata.',
  },
  {
    id: 'ops_pembebasan_sandera',
    codename: 'OPS KILAT GARUDA',
    title: 'Penyerbuan & Pembebasan Sandera',
    minRankOrder: 3,
    recommendedFitness: 78,
    recommendedMental: 76,
    baseFailureRate: 0.44,
    actionCost: 2,
    reputationGain: 15,
    meritGain: 36,
    cashBonusIdr: 20_000_000,
    medalReward: 'Satya Lencana Dharma Bakti Khusus',
    successHealthCost: 11,
    successMentalCost: 9,
    failureHealthLoss: 26,
    failureMentalLoss: 18,
    failureDeathChance: 0.08,
    desc: 'Operasi kilat anti-teror berisiko baku tembak jarak dekat untuk menyelamatkan warga sipil.',
  },
  {
    id: 'ops_maritim_siber',
    codename: 'OPS TRISULA NUSANTARA',
    title: 'Penumpasan Pembajakan Laut & Aset Vital',
    minRankOrder: 6,
    recommendedFitness: 82,
    recommendedMental: 82,
    baseFailureRate: 0.5,
    actionCost: 2,
    reputationGain: 19,
    meritGain: 48,
    cashBonusIdr: 28_000_000,
    medalReward: 'Satya Lencana Kesetiaan Operasi',
    successHealthCost: 12,
    successMentalCost: 10,
    failureHealthLoss: 30,
    failureMentalLoss: 20,
    failureDeathChance: 0.11,
    desc: 'Pengamanan objek vital maritim dan perebutan kapal berisiko tinggi di perairan rawan.',
  },
  {
    id: 'ops_komando_rahasia',
    codename: 'OPS RAJAWALI UTAMA',
    title: 'Operasi Khusus Kedaulatan Strategis',
    minRankOrder: 12,
    recommendedFitness: 86,
    recommendedMental: 88,
    baseFailureRate: 0.56,
    actionCost: 2,
    reputationGain: 24,
    meritGain: 64,
    cashBonusIdr: 40_000_000,
    medalReward: 'Bintang Jasa Yudha Pratama',
    successHealthCost: 14,
    successMentalCost: 12,
    failureHealthLoss: 34,
    failureMentalLoss: 24,
    failureDeathChance: 0.15,
    desc: 'Misi rahasia tingkat komando dengan tekanan psikologis ekstrem demi kepentingan strategis negara.',
  },
];

export const ACHIEVEMENT_CATALOG: {
  id: string;
  title: string;
  desc: string;
}[] = [
  { id: 'ach_paskibra', title: 'Aktivis Muda Teladan', desc: 'Aktif bergabung dalam ekstrakurikuler atau organisasi pelajar.' },
  { id: 'ach_sim', title: 'Pengendara Tertib', desc: 'Lulus ujian Surat Izin Mengemudi (SIM) resmi.' },
  { id: 'ach_tni', title: 'Sumpah Prajurit', desc: 'Resmi dilantik menjadi prajurit aktif TNI AD, AL, atau AU.' },
  { id: 'ach_samapta_90', title: 'Fisik Baja 90+', desc: 'Mencapai skor Latihan Samapta minimal 90/100.' },
  { id: 'ach_brevet_2', title: 'Kolektor Brevet Elit', desc: 'Meraih minimal 2 sertifikasi / brevet spesialisasi TNI.' },
  { id: 'ach_un_peacekeeper', title: 'Baret Biru Garuda', desc: 'Menuntaskan penugasan operasi Kontingen Garuda atau Satgas TNI.' },
  { id: 'ach_perwira_menengah', title: 'Komandan Batalyon', desc: 'Mencapai jenjang Perwira Menengah (Mayor / Letkol / Kolonel).' },
  { id: 'ach_pati', title: 'Perwira Tinggi Bintang', desc: 'Menembus pangkat Perwira Tinggi TNI (Bintang 1–4).' },
  { id: 'ach_jutawan', title: 'Keluarga Sejahtera', desc: 'Memiliki total kekayaan bersih (Kas + Deposito + Aset) di atas Rp 500 Juta.' },
  { id: 'ach_dinasti', title: 'Penerus Dinasti Prajurit', desc: 'Memasuki Generasi ke-2 atau lebih dalam satu silsilah keluarga.' },
];

export const UNIT_DUTIES_CATALOG: import('./types').UnitDutySpec[] = [
  {
    id: 'piket_kesatriaan',
    title: 'Piket Kesatriaan & Patroli Satuan',
    minRankOrder: 0,
    actionCost: 1,
    meritGain: 5,
    reputationGain: 2,
    cashBonusIdr: 1_500_000,
    disciplineGain: 2,
    fitnessGain: 1,
    mentalGain: 1,
    samaptaBoost: 0,
    desc: 'Menjaga kesiapsiagaan markas, pengecekan gudang senjata, dan patroli disiplin kesatriaan.',
  },
  {
    id: 'tmmd_bakti',
    title: 'Bakti TNI Manunggal Membangun Desa (TMMD)',
    minRankOrder: 0,
    actionCost: 2,
    meritGain: 11,
    reputationGain: 5,
    cashBonusIdr: 3_500_000,
    disciplineGain: 2,
    fitnessGain: 2,
    mentalGain: 3,
    samaptaBoost: 1,
    desc: 'Karya bakti pembangunan jembatan dan fasilitas desa terpencil bersama rakyat.',
  },
  {
    id: 'latgab_matra',
    title: 'Latihan Gabungan (Latgab) Antar-Matra',
    minRankOrder: 3,
    actionCost: 2,
    meritGain: 16,
    reputationGain: 4,
    cashBonusIdr: 5_500_000,
    disciplineGain: 2,
    fitnessGain: 3,
    mentalGain: 2,
    samaptaBoost: 3,
    desc: 'Manuver tempur gabungan darat-laut-udara untuk menguji kesiapan operasi satuan.',
  },
  {
    id: 'pengamanan_vvip',
    title: 'Komando Pengamanan VVIP & KTT Nasional',
    minRankOrder: 12,
    actionCost: 2,
    meritGain: 24,
    reputationGain: 7,
    cashBonusIdr: 10_000_000,
    disciplineGain: 3,
    fitnessGain: 1,
    mentalGain: 3,
    samaptaBoost: 0,
    desc: 'Memimpin sektor pengamanan kepala negara dan konferensi tingkat tinggi strategis.',
  },
];

export const COURSE_EXAM_SCENARIOS: Record<
  string,
  import('./types').CourseExamQuestion[]
> = {
  'Para Dasar': [
    {
      id: 'ex_para_1',
      prompt: 'Saat melakukan pendaratan terjun payung statik (PLF), bagian tubuh mana yang wajib menyentuh tanah terlebih dahulu secara berurutan?',
      options: [
        'Bola telapak kaki → betis → paha → pinggul → punggung',
        'Tumit lurus dengan lutut terkunci rapat',
        'Kedua telapak tangan terlebih dahulu menahan badan',
      ],
      correctIndex: 0,
      explanation: 'Parachute Landing Fall (PLF) mendistribusikan benturan merata untuk mencegah cedera engkel.',
    },
    {
      id: 'ex_para_2',
      prompt: 'Jika terjadi kegagalan pengembangan payung utama setelah keluar dari pintu pesawat, prosedur darurat pertama adalah...',
      options: [
        'Menunggu ketinggian 100 meter baru bertindak',
        'Menarik tuas payung cadangan sambil menjaga posisi tubuh stabil',
        'Melepas helm dan rompi pelampung',
      ],
      correctIndex: 1,
      explanation: 'Aktivasi cepat payung cadangan pada sikap tubuh stabil memastikan bukaan maksimal.',
    },
  ],
  'Raider / Komando': [
    {
      id: 'ex_raider_1',
      prompt: 'Dalam taktik pertempuran jarak dekat (PJD / CQB) regu Raider memasuki ruangan tertutup, prinsip utama komando adalah...',
      options: [
        'Masuk satu per satu dengan jeda 10 detik',
        'Kecepatan, kejutan, dan kontrol sektor tembak 360 derajat (Speed, Surprise, Violence of Action)',
        'Menunggu bantuan artileri berat untuk seluruh ruangan',
      ],
      correctIndex: 1,
      explanation: 'PJD mengandalkan momentum dinamis dan pembagian sektor tembak tanpa celah.',
    },
    {
      id: 'ex_raider_2',
      prompt: 'Saat regu mobil udara menghadapi penyergapan mendadak di jarak dekat (near ambush), reaksi drill yang benar adalah...',
      options: [
        'Tiarap diam di zona tembak musuh',
        'Menyerbu balik langsung ke arah sumber tembakan sambil menembak menekan',
        'Mundur terpisah tanpa koordinasi',
      ],
      correctIndex: 1,
      explanation: 'Dalam near ambush, keluar dari zona mati dengan serangan balik agresif menyelamatkan regu.',
    },
  ],
  'Bahasa Asing & Diplomasi': [
    {
      id: 'ex_lang_1',
      prompt: 'Dalam operasi perdamaian PBB (Kontingen Garuda), komunikasi dengan warga sipil lintas negara mengutamakan...',
      options: [
        'Pendekatan CIMIC (Civil-Military Coordination) yang netral & menghormati budaya lokal',
        'Isolasi total tanpa kontak komunikasi',
        'Penggunaan sandi tempur internal kepada warga',
      ],
      correctIndex: 0,
      explanation: 'CIMIC membangun kepercayaan masyarakat lokal yang krusial bagi mandat misi PBB.',
    },
    {
      id: 'ex_lang_2',
      prompt: 'Dalam protokol diplomasi Atase Pertahanan, laporan intelijen strategis disampaikan melalui...',
      options: [
        'Siaran pers terbuka media lokal',
        'Saluran diplomatik terenkripsi dan laporan resmi Atase ke Mabes TNI',
        'Percakapan informal forum publik',
      ],
      correctIndex: 1,
      explanation: 'Kerahasiaan dan akurasi jalur resmi menjaga kredibilitas pertahanan negara.',
    },
  ],
  'S2 Pertahanan Unhan': [
    {
      id: 'ex_unhan_1',
      prompt: 'Konsep Sistem Pertahanan dan Keamanan Rakyat Semesta (Sishankamrata) menempatkan TNI sebagai...',
      options: [
        'Komponen Utama pertahanan negara yang didukung Komponen Cadangan & Pendukung',
        'Satu-satunya elemen tanpa keterlibatan sipil',
        'Pasukan cadangan pasif',
      ],
      correctIndex: 0,
      explanation: 'Sesuai doktrin Sishankamrata, TNI adalah Komponen Utama dengan dukungan rakyat semesta.',
    },
    {
      id: 'ex_unhan_2',
      prompt: 'Dalam menghadapi ancaman perang hibrida modern, fokus kebijakan pertahanan strategis meliputi...',
      options: [
        'Sinergi pertahanan siber, ketahanan logistik, dan diplomasi maritim',
        'Penghapusan seluruh sistem radar pengawasan',
        'Hanya mengandalkan infanteri konvensional tanpa komunikasi',
      ],
      correctIndex: 0,
      explanation: 'Ancaman hibrida menuntut kesiapan multi-domain termasuk siber, logistik, dan maritim.',
    },
  ],
  'Sesko TNI': [
    {
      id: 'ex_sesko_1',
      prompt: 'Pada tingkat operasional komando gabungan (Sesko), tugas utama Perwira Staf Operasi dalam menyusun Rencana Operasi (RO) adalah...',
      options: [
        'Menyelaraskan sasaran strategis, daya tempur antar-matra, dan dukungan logistik berkelanjutan',
        'Mengambil alih seluruh tugas juru masak batalyon',
        'Menghindari koordinasi dengan matra lain',
      ],
      correctIndex: 0,
      explanation: 'Integrasi matra darat, laut, udara, dan logistik adalah inti perencanaan staf komando.',
    },
    {
      id: 'ex_sesko_2',
      prompt: 'Ketika jalur pasokan logistik komando tugas terhambat medan ekstrem, keputusan komandan yang tepat adalah...',
      options: [
        'Mengaktifkan rute cadangan & dukungan bekal udara (airdrop) sambil mengamankan koridor',
        'Melanjutkan serangan penuh tanpa amunisi cadangan',
        'Membubarkan pos komando tanpa laporan',
      ],
      correctIndex: 0,
      explanation: 'Keberlanjutan logistik menentukan daya tahan tempur satuan di lapangan.',
    },
  ],
  'Lemhannas RI': [
    {
      id: 'ex_lem_1',
      prompt: 'Sebagai calon pimpinan tingkat nasional (Pati TNI), perspektif Ketahanan Nasional (Astagrata) memadukan...',
      options: [
        'Trigatra (geografi, kekayaan alam, demografi) dan Pancagatra (ideologi, politik, ekonomi, sosbud, hankam)',
        'Hanya aspek persenjataan taktis semata',
        'Kepentingan sektoral daerah secara terpisah',
      ],
      correctIndex: 0,
      explanation: 'Astagrata merupakan kerangka paripurna ketahanan nasional Indonesia.',
    },
    {
      id: 'ex_lem_2',
      prompt: 'Dalam krisis geopolitik kawasan maritim Nusantara, langkah strategis Perwira Tinggi TNI adalah...',
      options: [
        'Menjaga kesiagaan daya tangkal (deterrence) sekaligus mendukung diplomasi stabilitas kawasan',
        'Menutup seluruh jalur pelayaran internasional secara sepihak tanpa mandat',
        'Mengabaikan koordinasi lintas kementerian',
      ],
      correctIndex: 0,
      explanation: 'Daya tangkal terukur dan sinergi diplomasi menjaga kedaulatan sekaligus stabilitas.',
    },
  ],
};

