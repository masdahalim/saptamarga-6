import { recordCashLedgerTransaction } from './economy';
import type {
  CharacterState,
  LogEntry,
  SituationDispatch,
} from './types';

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

export type DispatchTriggerKind =
  | 'enlist_pass'
  | 'promote'
  | 'unit_duty'
  | 'course'
  | 'deployment'
  | 'life_action';

export function buildActionDispatch(
  kind: DispatchTriggerKind,
  state: CharacterState,
  contextLabel?: string,
  rng: () => number = Math.random
): SituationDispatch | null {
  const built = buildActionDispatchInner(kind, state, contextLabel, rng);
  if (!built) return null;
  return {
    ...built,
    deadlineDaysRemaining: built.deadlineDaysRemaining ?? 7,
  };
}

function buildActionDispatchInner(
  kind: DispatchTriggerKind,
  state: CharacterState,
  contextLabel?: string,
  rng: () => number = Math.random
): SituationDispatch | null {
  if (!state.alive || state.prisonState || state.pendingEvent) return null;

  const year = state.birthYear + state.age;
  const regCode = `TR/${kind.toUpperCase().slice(0, 4)}/${year}-${Math.floor(100 + rng() * 899)}`;

  if (kind === 'enlist_pass') {
    return {
      id: `disp_${Date.now()}_${Math.floor(rng() * 1000)}`,
      code: regCode,
      urgency: 'KILAT',
      sender: 'PUSDIK / AKADEMI TNI',
      title: 'Penempatan Pembinaan Dasar Prajurit',
      message: `Selamat bergabung di jajaran ${state.matra ? `TNI ${state.matra}` : 'TNI'}. Komandan Resimen Induk meminta orientasi pembinaan minggu pertama Anda di kesatuan.`,
      choices: [
        {
          id: 'orientasi_fisik',
          label: 'Ajukan diri jadi pengambil apel lari pagi',
          hint: '+3 Fisik · +2 Disiplin',
          statDelta: { fitness: 3, discipline: 2 },
          resultText: 'Memimpin barisan lari pagi angkatan dan menanamkan standar fisik tinggi.',
        },
        {
          id: 'orientasi_doktrin',
          label: 'Dalami buku saku taktik & peraturan dinas',
          hint: '+3 Cerdas · +2 Mental',
          statDelta: { intellect: 3, mental: 2 },
          resultText: 'Menjadi prajurit yang paling memahami doktrin Sapta Marga sejak hari pertama.',
        },
        {
          id: 'orientasi_solid',
          label: 'Rangkul rekan sebarak & bantu persiapan perlengkapan',
          hint: '+3 Mental · +3 Reputasi',
          statDelta: { mental: 3 },
          reputationDelta: 3,
          resultText: 'Membangun jiwa korsa yang erat di barak latihan dasar.',
        },
      ],
    };
  }

  if (kind === 'promote') {
    return {
      id: `disp_${Date.now()}_${Math.floor(rng() * 1000)}`,
      code: regCode,
      urgency: 'PENTING',
      sender: 'STAF PERSONEL (SPERS)',
      title: 'Arahan Awal di Pangkat Baru',
      message: `Pelantikan pangkat baru membawa tanggung jawab jabatan (${state.appointment}). Tentukan fokus langkah pertama Anda di kesatuan.`,
      choices: [
        {
          id: 'promo_inspeksi',
          label: 'Gelar inspeksi mendadak kesiapan alutsista & gudang',
          hint: '+3 Disiplin · +3 Poin Jasa',
          statDelta: { discipline: 3 },
          meritDelta: 3,
          resultText: 'Inspeksi ketat mengungkap kekurangan logistik kecil yang langsung dibenahi.',
        },
        {
          id: 'promo_pembinaan',
          label: 'Adakan jam komandan & serap aspirasi anggota',
          hint: '+3 Mental · +3 Reputasi',
          statDelta: { mental: 3 },
          reputationDelta: 3,
          resultText: 'Moril anggota meningkat pesat berkat kepemimpinan yang mengayomi.',
        },
        {
          id: 'promo_hemat',
          label: 'Efisiensi anggaran pos operasional satuan',
          hint: '+Rp 1.500.000 Tunjangan Kinerja · +2 Cerdas',
          statDelta: { intellect: 2, cashIdr: 1_500_000 },
          resultText: 'Tata kelola administrasi satuan mendapat apresiasi insentif kinerja.',
        },
      ],
    };
  }

  if (kind === 'unit_duty') {
    return {
      id: `disp_${Date.now()}_${Math.floor(rng() * 1000)}`,
      code: regCode,
      urgency: 'RAHASIA',
      sender: 'POS KOMANDO SATUAN',
      title: `Laporan Situasi: ${contextLabel ?? 'Tugas Kesatuan'}`,
      message:
        'Saat apel evaluasi selesai, tim lapangan menemukan kejanggalan logistik distribusi di sektor pengamanan. Bagaimana tindak lanjut cepat Anda?',
      choices: [
        {
          id: 'duty_sita',
          label: 'Segel & buat berita acara resmi ke Komandan',
          hint: '+4 Jasa · +2 Disiplin · +2 Reputasi',
          statDelta: { discipline: 2 },
          meritDelta: 4,
          reputationDelta: 2,
          resultText: 'Laporan resmi menyelamatkan aset satuan dan mencatat poin jasa tambahan.',
        },
        {
          id: 'duty_pantau',
          label: 'Catat intelijen senyap & pasang pengawasan lanjutan',
          hint: '+3 Cerdas · +2 Mental',
          statDelta: { intellect: 3, mental: 2 },
          resultText: 'Informasi intelijen awal berhasil dipetakan tanpa memicu kepanikan.',
        },
        {
          id: 'duty_sosial',
          label: 'Alokasikan bantuan darurat bagi warga sekitar pos',
          hint: '-Rp 300.000 · +4 Reputasi · +2 Mental',
          statDelta: { cashIdr: -300_000, mental: 2 },
          reputationDelta: 4,
          resultText: 'Kemanunggalan TNI dan rakyat di sektor binaan semakin kokoh.',
        },
      ],
    };
  }

  if (kind === 'course') {
    return {
      id: `disp_${Date.now()}_${Math.floor(rng() * 1000)}`,
      code: regCode,
      urgency: 'PENTING',
      sender: 'LEMBAGA PENDIDIKAN TNI',
      title: `Evaluasi Pasca-Diklat: ${contextLabel ?? 'Kursus Militer'}`,
      message:
        'Instruktur meminta Anda mempraktikkan materi unggulan dari pendidikan yang baru saja diselesaikan di depan jajaran pelatih.',
      choices: [
        {
          id: 'course_praktik',
          label: 'Demonstrasi lapangan dengan intensitas penuh',
          hint: '+3 Fisik · +3 Jasa',
          statDelta: { fitness: 3 },
          meritDelta: 3,
          resultText: 'Demonstrasi lapangan memukau penguji dan menambah poin jasa.',
        },
        {
          id: 'course_kajian',
          label: 'Susun naskah kajian taktis untuk perpustakaan Pusdik',
          hint: '+4 Cerdas · +2 Reputasi',
          statDelta: { intellect: 4 },
          reputationDelta: 2,
          resultText: 'Karya tulis taktis Anda dijadikan bahan referensi angkatan berikutnya.',
        },
      ],
    };
  }

  if (kind === 'deployment') {
    return {
      id: `disp_${Date.now()}_${Math.floor(rng() * 1000)}`,
      code: regCode,
      urgency: 'KILAT',
      sender: 'MARKAS OPERASI SATGAS',
      title: `Briefing Awal Gelombang: ${contextLabel ?? 'Satgas Operasi'}`,
      message:
        'Pasukan baru saja mendarat di pos terdepan. Cuaca berkabut dan jalur logistik membutuhkan keputusan cepat.',
      choices: [
        {
          id: 'dep_benteng',
          label: 'Perkuat pos pengamanan & patroli perimeter malam',
          hint: '+3 Disiplin · +3 Mental · +3 Jasa',
          statDelta: { discipline: 3, mental: 3 },
          meritDelta: 3,
          resultText: 'Perimeter pos aman terkendali sejak malam pertama penugasan.',
        },
        {
          id: 'dep_komunikasi',
          label: 'Jalin silaturahmi dengan tokoh adat setempat',
          hint: '+5 Reputasi · +2 Cerdas',
          statDelta: { intellect: 2 },
          reputationDelta: 5,
          resultText: 'Tokoh masyarakat menyambut hangat dan memberi informasi medan.',
        },
      ],
    };
  }

  // life_action (only trigger ~65% so it feels organic, or always for meaningful ones)
  if (state.age <= 5) {
    return {
      id: `disp_${Date.now()}_${Math.floor(rng() * 1000)}`,
      code: regCode,
      urgency: 'PENTING',
      sender: 'CATATAN KELUARGA',
      title: 'Momen Tumbuh Kembang Balita',
      message: 'Ayah dan Ibu tersenyum melihat semangatmu hari ini. Apa yang ingin dilakukan selanjutnya?',
      choices: [
        {
          id: 'balita_main',
          label: 'Lari-larian ceria di halaman rumah',
          hint: '+2 Kesehatan · +2 Fisik',
          statDelta: { health: 2, fitness: 2 },
          resultText: 'Tubuh kecilmu makin lincah dan bugar.',
        },
        {
          id: 'balita_cerita',
          label: 'Dengarkan kisah pahlawan nasional sebelum tidur',
          hint: '+2 Cerdas · +2 Mental',
          statDelta: { intellect: 2, mental: 2 },
          resultText: 'Imajinasi dan semangat kepahlawanan tumbuh sejak dini.',
        },
      ],
    };
  }

  return {
    id: `disp_${Date.now()}_${Math.floor(rng() * 1000)}`,
    code: regCode,
    urgency: 'PENTING',
    sender: state.rankOrder >= 0 ? 'KOMANDO KESATUAN' : 'CATATAN SITUASI HARIAN',
    title: `Tindak Lanjut: ${contextLabel ?? 'Aktivitas Harian'}`,
    message: 'Setelah menyelesaikan aktivitas utama, muncul peluang tambahan yang menuntut keputusan cepat.',
    choices: [
      {
        id: 'act_ekstra',
        label: 'Tambahkan porsi latihan pendinginan & evaluasi diri',
        hint: '+2 Fisik · +2 Disiplin',
        statDelta: { fitness: 2, discipline: 2 },
        resultText: 'Evaluasi mandiri menjaga konsistensi performa sepanjang tahun.',
      },
      {
        id: 'act_catatan',
        label: 'Catat pembelajaran & susun rencana target bulan depan',
        hint: '+2 Cerdas · +2 Mental',
        statDelta: { intellect: 2, mental: 2 },
        resultText: 'Perencanaan matang membuat langkah karier lebih terarah.',
      },
      {
        id: 'act_relasi',
        label: 'Berbagi pengalaman dengan rekan & lingkungan sekitar',
        hint: '+3 Reputasi',
        reputationDelta: 3,
        resultText: 'Lingkungan sekitar semakin menaruh respek pada etos kerja Anda.',
      },
    ],
  };
}

export function applySituationDispatchChoice(
  state: CharacterState,
  dispatch: SituationDispatch,
  choiceId: string,
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const choice = dispatch.choices.find((c) => c.id === choiceId);
  if (!choice) return { state, ok: false, message: 'Pilihan telegram tidak ditemukan.' };

  const d = choice.statDelta ?? {};
  const nextStats = {
    health: clamp(state.stats.health + (d.health ?? 0)),
    fitness: clamp(state.stats.fitness + (d.fitness ?? 0)),
    discipline: clamp(state.stats.discipline + (d.discipline ?? 0)),
    intellect: clamp(state.stats.intellect + (d.intellect ?? 0)),
    mental: clamp(state.stats.mental + (d.mental ?? 0)),
  };

  const nextRep = clamp(state.reputation + (choice.reputationDelta ?? 0));
  const nextMerit = Math.max(0, state.meritPoints + (choice.meritDelta ?? 0));

  const log: LogEntry = {
    id: `disp_log_${Date.now()}_${Math.floor(rng() * 1_000_000)}`,
    age: state.age,
    year: state.birthYear + state.age,
    category: state.rankOrder >= 0 ? 'karier' : 'kehidupan',
    text: `[Telegram ${dispatch.code}] ${choice.resultText}`,
    deltaSummary: choice.hint,
  };

  let nextState: CharacterState = {
    ...state,
    stats: nextStats,
    reputation: nextRep,
    meritPoints: nextMerit,
    logs: [log, ...state.logs],
  };

  if (d.cashIdr) {
    nextState = recordCashLedgerTransaction(nextState, {
      category: 'CAREER',
      fromAccount: d.cashIdr >= 0 ? `Telegram ${dispatch.code}` : 'Kas Pribadi',
      toAccount: d.cashIdr >= 0 ? 'Kas Pribadi' : `Telegram ${dispatch.code}`,
      deltaCashIdr: d.cashIdr,
      note: `[Telegram ${dispatch.code}] ${choice.label}`,
    });
  }

  return {
    ok: true,
    message: choice.resultText,
    state: nextState,
  };
}
