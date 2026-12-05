import { useState } from 'react';
import {
  Activity,
  Dumbbell,
  FileSignature,
  GraduationCap,
  Lock,
  Radio,
  ShieldAlert,
  Skull,
  Sliders,
  Users,
} from 'lucide-react';
import { formatIdr } from '../game/engine';
import type { LifeActionId } from '../game/engine';
import { getNextRankDef, getRankDef, getRankDisplayName } from '../game/ranks';
import { normalizeWeeklyRoutine, WEEKLY_ROUTINE_PRESETS } from '../game/realtime';
import type { PrisonActivityId } from '../game/shadow';
import {
  ALTERNATIVE_CAREER_CATALOG,
  CLUB_CATALOG,
  HOBBY_CATALOG,
  SCHOOL_TRACK_CATALOG,
} from '../game/selection';
import type {
  CharacterState,
  ClubId,
  HobbyId,
  SchoolTrack,
  TacticalStance,
  WeeklyRoutineConfig,
} from '../game/types';
import {
  SpecialAssignmentsSection,
  type OperationStageResultRecord,
} from './SpecialAssignmentsSection';

interface ActionsPanelProps {
  character: CharacterState;
  onAction: (id: LifeActionId) => void;
  onSelectSchoolTrack: (track: SchoolTrack) => void;
  onJoinClub: (clubId: ClubId) => void;
  onDoHobby: (hobbyId: HobbyId) => void;
  onTakeDrivingLicense: () => void;
  onClearSkck: () => void;
  onRehabilitateDiscipline: () => void;
  onExecuteSpecialAssignment: (assignmentId: string, stance: TacticalStance) => void;
  onExecuteOperationChain?: (
    assignmentId: string,
    stance: TacticalStance,
    stageResults: OperationStageResultRecord[]
  ) => void;
  onChangeWeeklyRoutine: (key: keyof WeeklyRoutineConfig, value: number) => void;
  onApplyRoutinePreset: (routine: WeeklyRoutineConfig) => void;
  onSignPaperwork: () => void;
  onPrisonActivity?: (activity: PrisonActivityId) => void;
  onOpenTraining: () => void;
  onOpenFamily?: () => void;
  onOpenRetentionRoadmap?: () => void;
  retentionClaimedCount?: number;
}

type ActionFilter = 'semua' | 'diri' | 'sosial' | 'karier';

const ROUTINE_TRACKS: {
  key: keyof WeeklyRoutineConfig;
  label: string;
  effectHint: string;
  accent: string;
}[] = [
  {
    key: 'physicalPct',
    label: 'Dinas & Latihan Fisik',
    effectHint: 'Fisik, Disiplin, Samapta & Jasa mingguan',
    accent: 'accent-[#22C55E]',
  },
  {
    key: 'studyStaffPct',
    label: 'Belajar / Akademis',
    effectHint: 'Cerdas, Disiplin & Rapor Sekolah',
    accent: 'accent-[#D4AF37]',
  },
  {
    key: 'businessPct',
    label: 'Kelola Bisnis & Aset',
    effectHint: 'Kas mingguan usaha & produktivitas aset',
    accent: 'accent-[#60A5FA]',
  },
  {
    key: 'familyPct',
    label: 'Waktu Keluarga',
    effectHint: 'Kedekatan keluarga & ketahanan Mental',
    accent: 'accent-[#F472B6]',
  },
  {
    key: 'restPct',
    label: 'Istirahat',
    effectHint: 'Menurunkan Kelelahan (Fatigue) & +Kesehatan',
    accent: 'accent-[#38BDF8]',
  },
];

export function ActionsPanel({
  character,
  onAction,
  onSelectSchoolTrack,
  onJoinClub,
  onDoHobby,
  onTakeDrivingLicense,
  onClearSkck,
  onRehabilitateDiscipline,
  onExecuteSpecialAssignment,
  onExecuteOperationChain,
  onChangeWeeklyRoutine,
  onApplyRoutinePreset,
  onSignPaperwork,
  onPrisonActivity,
  onOpenTraining,
  onOpenFamily,
  onOpenRetentionRoadmap,
  retentionClaimedCount = 0,
}: ActionsPanelProps) {
  const [filter, setFilter] = useState<ActionFilter>('semua');

  const prison = character.prisonState ?? null;
  if (prison) {
    return (
      <div data-testid="actions-prison-mode" className="space-y-4">
        <section className="rounded-lg border border-[#991B1B] bg-[#1D1313] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#F87171] uppercase">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Mode Penjara · Aktivitas Blok Sel</span>
              </div>
              <h2 className="mt-0.5 font-display text-xl font-bold text-[#F3F1EB]">
                {prison.facilityName}
              </h2>
              <p className="mt-1 text-xs text-[#E5C7C7]">
                {prison.isLifeSentence
                  ? 'Vonis Penjara Seumur Hidup (Sel Isolasi). Seluruh aset disita negara dan status TNI dicabut.'
                  : `Menjalani sisa masa hukuman ${prison.yearsRemaining} tahun dari total ${prison.totalSentenceYears} tahun. Jalankan kronometer waktu atau percepat agenda di arsip kiri.`}
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-[11px] text-[#FCA5A5]">Jaringan Napi</div>
              <div className="text-lg font-bold text-[#F3F1EB]">
                Level {prison.inmateNetworkLevel}
              </div>
            </div>
          </div>

          {character.ptdh && (
            <div className="mt-3 flex items-center gap-2 rounded border border-[#7C2D2D] bg-[#291515] p-2.5 text-xs text-[#FCA5A5]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>
                Status Dinas: <strong>PTDH (Pemberhentian Tidak Dengan Hormat)</strong>. Jalur dinas aktif TNI telah tertutup permanen.
              </span>
            </div>
          )}

          {prison.isJusticeCollaboratorTarget && (
            <div className="mt-2.5 flex items-center gap-2 rounded border border-[#B45309] bg-[#281A10] p-2.5 text-xs text-[#FCD34D]">
              <Skull className="h-4 w-4 shrink-0" />
              <span>
                <strong>Target Pembalasan Justice Collaborator:</strong> Sindikat yang kamu bongkar menyewa pembunuh di dalam lapas. Setiap interaksi atau pergantian tahun berisiko nyawa!
              </span>
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            data-actions-prison="cell_workout"
            disabled={!character.alive || !onPrisonActivity}
            onClick={() => onPrisonActivity?.('cell_workout')}
            className="flex flex-col items-start gap-1.5 rounded-lg border border-[#343E35] bg-[#161B17] p-4 text-left transition-colors hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-[#F3F1EB]">
              <Dumbbell className="h-4 w-4 text-[#D4AF37]" />
              <span>Olahraga Sel</span>
            </span>
            <span className="text-xs text-[#B2BBB0]">
              Push-up &amp; lari di halaman blok tahanan untuk menjaga kondisi tubuh (+5 Fisik, +3 Kesehatan, +2 Mental).
            </span>
          </button>

          <button
            type="button"
            data-actions-prison="inmate_network"
            disabled={!character.alive || !onPrisonActivity}
            onClick={() => onPrisonActivity?.('inmate_network')}
            className="flex flex-col items-start gap-1.5 rounded-lg border border-[#343E35] bg-[#161B17] p-4 text-left transition-colors hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-[#F3F1EB]">
              <Users className="h-4 w-4 text-[#D4AF37]" />
              <span>Bangun Koneksi Napi</span>
            </span>
            <span className="text-xs text-[#B2BBB0]">
              Jalin aliansi dengan narapidana kelas kakap untuk memperbesar Sindikat &amp; Loyalis saat bebas nanti (+3 Mental).
            </span>
          </button>

          <button
            type="button"
            data-actions-prison="request_remission"
            disabled={!character.alive || !onPrisonActivity || prison.isLifeSentence || prison.remissionRequestedThisYear}
            onClick={() => onPrisonActivity?.('request_remission')}
            className="flex flex-col items-start gap-1.5 rounded-lg border border-[#343E35] bg-[#161B17] p-4 text-left transition-colors hover:border-[#4ADE80] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
          >
            <span className="text-sm font-bold text-[#F3F1EB]">
              {prison.remissionRequestedThisYear ? 'Remisi Diajukan Tahun Ini' : 'Ajukan Remisi'}
            </span>
            <span className="text-xs text-[#B2BBB0]">
              {prison.isLifeSentence
                ? 'Tertutup bagi narapidana vonis Seumur Hidup di sel isolasi.'
                : 'Ajukan pemotongan masa tahanan 1–2 tahun berdasarkan disiplin (maks. 1x/tahun).'}
            </span>
          </button>

          <button
            type="button"
            data-actions-prison="attempt_escape"
            disabled={!character.alive || !onPrisonActivity}
            onClick={() => onPrisonActivity?.('attempt_escape')}
            className="flex flex-col items-start gap-1.5 rounded-lg border border-[#991B1B] bg-[#281414] p-4 text-left transition-colors hover:bg-[#381B1B] disabled:opacity-40 cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-[#FCA5A5]">
              <Skull className="h-4 w-4" />
              <span>Rencanakan Kabur</span>
            </span>
            <span className="text-xs text-[#E5C7C7]">
              Terobos pagar kawat &amp; pos sipir. Risiko tinggi tewas ditembak! Jika lolos berstatus Buronan DPO Negara.
            </span>
          </button>
        </section>
      </div>
    );
  }

  const isBalita = character.age <= 5;
  const usedIds = character.yearlyFamilyChatIds ?? [];
  const motorikUsed = usedIds.includes('act_balita_motorik');
  const gambarUsed = usedIds.includes('act_balita_gambar');
  const isTniActive = character.track !== 'SIPIL' && character.track !== 'PENSIUN';
  const isRetired = character.track === 'PENSIUN';
  const currentRank = getRankDef(character.rankOrder);
  const nextRank = getNextRankDef(character.rankOrder);
  const coverage = currentRank.benefit.medicalCoveragePct / 100;
  const rspadCost = Math.round(1_500_000 * (1 - coverage));
  const fatigue = Math.max(0, Math.min(100, Math.round(character.fatigue ?? 0)));
  const exhaustionBlocked = fatigue >= 95;
  const pendingPaperwork = character.pendingPaperwork ?? 0;
  const routine = normalizeWeeklyRoutine(character.weeklyRoutine);

  const projectedWeeklyFatigueDelta = Math.round(
    (routine.physicalPct * 0.25 + routine.studyStaffPct * 0.16 + routine.businessPct * 0.1) -
      (routine.restPct * 0.42 + routine.familyPct * 0.14)
  );

  // Analog MDDP / Education Target calculation
  let mddpTitle = 'Target Pendidikan Dasar';
  let mddpProgressPct = 0;
  let mddpSubtext = `Rapor ${character.schoolGradeAvg}/100`;
  if (isTniActive && nextRank) {
    const reqYears = Math.max(1, currentRank.minYearsInRank);
    mddpProgressPct = Math.min(100, Math.round((character.yearsInCurrentRank / reqYears) * 100));
    mddpTitle = `Target UKP: ${getRankDisplayName(nextRank.order, character.matra)}`;
    mddpSubtext = `MDDP ${character.yearsInCurrentRank}/${reqYears} Thn · Jasa ${character.meritPoints}/${nextRank.reqMerit}`;
  } else if (isTniActive && !nextRank) {
    mddpTitle = 'Pangkat Puncak TNI';
    mddpProgressPct = 100;
    mddpSubtext = `Total Dinas ${character.totalYearsServed} Thn`;
  } else if (isRetired) {
    mddpTitle = 'Masa Purna Bakti';
    mddpProgressPct = 100;
    mddpSubtext = `Purnawirawan · Jasa ${character.meritPoints}`;
  } else if (character.age < 6) {
    mddpTitle = 'Pra-Sekolah & Motorik';
    mddpProgressPct = Math.min(100, Math.round((character.age / 6) * 100));
    mddpSubtext = `Menuju Masuk SD (${6 - character.age} thn lagi)`;
  } else if (character.age <= 18) {
    mddpTitle = character.schoolTrack === 'TARUNA_NUSANTARA' ? 'Taruna Nusantara' : 'Pendidikan Sekolah';
    mddpProgressPct = Math.min(100, character.schoolGradeAvg);
    mddpSubtext = `Rapor ${character.schoolGradeAvg}/100 · Samapta ${character.samaptaScore}`;
  } else {
    mddpTitle = character.hasS1Degree ? 'Sarjana S1 · Siap Pa PK' : 'Kandidat Rekrutmen TNI';
    mddpProgressPct = Math.min(100, character.samaptaScore);
    mddpSubtext = `Samapta ${character.samaptaScore}/100 · Rapor ${character.schoolGradeAvg}`;
  }

  const radioFreq = isTniActive
    ? character.matra === 'AL'
      ? 'VHF 156.80 MHz · KOARMADA'
      : character.matra === 'AU'
      ? 'UHF 243.00 MHz · KOHANUDNAS'
      : 'HF 142.85 MHz · KODAM NET'
    : 'FM 102.4 MHz · KANWIL SIPIL';
  const radioAlert =
    character.pendingEvent
      ? 'TELEGRAM MASUK · STANDBY'
      : (character.heat ?? 0) >= 50
      ? 'SINYAL RADAR TERDETEKSI'
      : 'SALURAN AMAN & JERNIH';

  const activeClubName =
    CLUB_CATALOG.find((c) => c.id === character.activeClub)?.name ?? 'Belum Ada';
  const traits = character.traits ?? [];
  const hasInjury = traits.includes('Cedera Kambuhan');
  const altSpec = character.alternativeCareer
    ? ALTERNATIVE_CAREER_CATALOG.find((a) => a.id === character.alternativeCareer) ?? null
    : null;

  const coreSelfActions: {
    id: LifeActionId;
    title: string;
    desc: string;
    costOrReq: string;
    disabled: boolean;
  }[] = [
    {
      id: 'study',
      title: 'Belajar & Membaca Taktik',
      desc: 'Tingkatkan kecerdasan akademik, strategi militer, dan disiplin.',
      costOrReq:
        character.age < 5
          ? 'Dibuka mulai usia 5 tahun · Kelelahan +10%'
          : exhaustionBlocked
          ? 'Kelelahan kritis (95%+) — pulihkan tenaga dahulu'
          : 'Kelelahan +10% · Cerdas +2–4 · Disiplin +1',
      disabled: character.age < 5 || exhaustionBlocked,
    },
    {
      id: 'workout',
      title: 'Olahraga Mandiri (Jogging & Kalistenik)',
      desc: 'Latihan rutin ringan untuk menjaga kebugaran dan kesehatan.',
      costOrReq:
        character.age < 6
          ? 'Dibuka mulai usia 6 tahun · Kelelahan +12%'
          : exhaustionBlocked
          ? 'Kelelahan kritis (95%+) — pulihkan tenaga dahulu'
          : 'Kelelahan +12% · Fisik +2–3 · Kesehatan +1',
      disabled: character.age < 6 || exhaustionBlocked,
    },
    {
      id: 'medical',
      title: 'Pemeriksaan Medis RSPAD',
      desc: 'Pemulihan kondisi fisik, mental, dan menurunkan Kelelahan secara drastis.',
      costOrReq:
        rspadCost === 0
          ? 'GRATIS (Fasilitas Pangkat TNI) · Kelelahan -25% · Kesehatan +14–21'
          : `Biaya ${formatIdr(rspadCost)} (Subsidi Pangkat ${currentRank.benefit.medicalCoveragePct}%) · Kelelahan -25%`,
      disabled: character.cashIdr < rspadCost,
    },
    {
      id: 'invest',
      title: 'Simpanan Berjangka Koperasi',
      desc: 'Tabungan aman dengan imbal hasil 6% per tahun untuk warisan keluarga.',
      costOrReq:
        character.age < 15
          ? 'Dibuka mulai usia 15 tahun'
          : `Setor ${formatIdr(10_000_000)} · Saldo Deposito: ${formatIdr(character.investmentsIdr)}`,
      disabled: character.age < 15 || character.cashIdr < 10_000_000,
    },
  ];

  const careerActions: {
    id: LifeActionId;
    title: string;
    desc: string;
    costOrReq: string;
    disabled: boolean;
    accent?: boolean;
    visible: boolean;
  }[] = [
    {
      id: 'alt_career_duty',
      title: altSpec ? `Tugas Pengabdian: ${altSpec.roleLabel}` : 'Tugas Pengabdian Sipil',
      desc: altSpec?.desc ?? 'Menjalankan proyek pengabdian sipil.',
      costOrReq: altSpec
        ? `Imbalan ${formatIdr(altSpec.dutyPayoutIdr)} · Reputasi +4 · Mental +4 · Kelelahan +14%`
        : '',
      disabled: !altSpec || exhaustionBlocked,
      accent: true,
      visible: character.track === 'SIPIL' && Boolean(altSpec),
    },
    {
      id: 'part_time_work',
      title: 'Kerja Paruh Waktu Warga Sipil',
      desc: 'Membantu usaha logistik & toko lokal untuk menambah tabungan dan etos disiplin.',
      costOrReq:
        character.age < 14
          ? 'Dibuka mulai usia 14 tahun · Kelelahan +14%'
          : 'Upah ~Rp 3,2–5,0 Jt · Disiplin +2 · Kelelahan +14%',
      disabled: character.age < 14 || character.track !== 'SIPIL' || exhaustionBlocked,
      visible: character.track === 'SIPIL',
    },
    {
      id: 'special_mission',
      title: 'Ajukan Penugasan Khusus Risiko Tinggi',
      desc: 'Operasi rahasia & taktis berisiko tinggi dengan lonjakan reputasi dan jasa besar (Tersedia setelah menjadi prajurit aktif TNI).',
      costOrReq: 'Khusus Prajurit TNI Aktif (Mulai usia 18+)',
      disabled: true,
      accent: true,
      visible: character.track === 'SIPIL' && !altSpec,
    },
    {
      id: 'pensiun_activity',
      title: 'Seminar Pertahanan & Pembina Menwa',
      desc: 'Mengisi kuliah umum bela negara dan membimbing Resimen Mahasiswa di masa purna tugas.',
      costOrReq: `Honor ${formatIdr(12_000_000 + Math.max(0, character.peakRankOrder) * 1_000_000)} · Reputasi +5 · Kelelahan +10%`,
      disabled: !isRetired || exhaustionBlocked,
      accent: true,
      visible: isRetired,
    },
    {
      id: 'staf_mabes_influence',
      title: 'Pengaruh Politik & Staf Mabes Pertahanan (Gen 2+)',
      desc: 'Forum kebijakan strategis & konsolidasi pimpinan tinggi pertahanan negara (Khusus Generasi ke-2+, min. Kapten / Purnawirawan).',
      costOrReq:
        character.generation < 2
          ? 'Terbuka mulai Generasi ke-2 dinasti'
          : character.rankOrder < 14 && !isRetired
          ? 'Min. pangkat Kapten (Perwira) atau Purnawirawan'
          : '+10 Reputasi · +22 Jasa · Rp 25.000.000 · Kelelahan +12%',
      disabled:
        character.generation < 2 ||
        (character.rankOrder < 14 && !isRetired) ||
        exhaustionBlocked,
      accent: false,
      visible: character.age >= 18,
    },
  ];

  const waitingActions: {
    id: LifeActionId;
    title: string;
    desc: string;
    costOrReq: string;
    disabled: boolean;
    urgent?: boolean;
  }[] = [
    {
      id: 'waiting_physio',
      title: hasInjury
        ? 'Fisioterapi & Operasi Medis (Sembuhkan Cedera Kambuhan)'
        : 'Fisioterapi & Koreksi Postur Rikkes',
      desc: 'Pemulihan intensif otot/sendi agar lolos pemeriksaan kesehatan Rikkes TNI (+16 Kesehatan, Kelelahan -18%).',
      costOrReq: `${character.cashIdr >= 1_200_000 ? formatIdr(1_200_000) : 'Subsidi BPJS Gratis'} · Kelelahan -18%`,
      disabled: false,
      urgent: hasInjury,
    },
    {
      id: 'waiting_bimbel',
      title: 'Bimbel Jasmani & Psikotes Terpadu',
      desc: 'Latihan intensif soal psikotes dan teknik samapta (+5 Cerdas, +4 Fisik, +3 Disiplin, +5 Samapta).',
      costOrReq: `Biaya ${formatIdr(800_000)} · Kelelahan +12%`,
      disabled: character.cashIdr < 800_000 || exhaustionBlocked,
    },
    {
      id: 'kuliah_s1',
      title: character.hasS1Degree
        ? 'Studi Sarjana S1 (Selesai · Jalur Pa PK Aktif)'
        : 'Kuliah Sarjana S1 (Buka Jalur Pa PK s.d. Usia 28 Thn)',
      desc: 'Meraih gelar S1 agar bisa mendaftar Perwira Karier (Pa PK TNI) hingga usia 28 tahun (+10 Cerdas, +4 Disiplin).',
      costOrReq: character.hasS1Degree
        ? 'Gelar S1 aktif'
        : character.age < 18
        ? 'Dibuka mulai usia 18 tahun'
        : `${character.cashIdr >= 2_500_000 ? formatIdr(2_500_000) : 'Beasiswa Penuh Gratis'} · Kelelahan +14%`,
      disabled: character.age < 18 || character.hasS1Degree || exhaustionBlocked,
    },
  ];

  const showDiri = filter === 'semua' || filter === 'diri';
  const showSosial = filter === 'semua' || filter === 'sosial';
  const showKarier = filter === 'semua' || filter === 'karier';

  return (
    <div className="space-y-4">
      {/* Meja Kerja Taktis Header + 3 Analog Status Instruments */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-[#F3F1EB] sm:text-xl">
              JADWAL RUTINITAS MINGGUAN &amp; MEJA KERJA
            </h2>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#D4AF37]">
              {character.track === 'SIPIL' && character.age >= 6 && character.age <= 18
                ? `Rapor ${character.schoolGradeAvg}/100 · `
                : ''}
              Reputasi {character.reputation}/100 · SIM A &amp; C:{' '}
              {character.hasDrivingLicense ? 'Aktif' : 'Belum Ada'} · Kelelahan: {fatigue}%
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTraining}
            className="rounded-md bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka Simulasi Latihan Fisik
          </button>
        </div>

        {/* 3 Analog Status Instruments Strip */}
        <div
          data-testid="tactical-desk-status-strip"
          className="grid grid-cols-1 gap-2.5 md:grid-cols-3"
        >
          {/* 1. Indikator Radio Satuan */}
          <div className="rounded border border-[#2A332B] bg-[#111512] p-3">
            <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] font-bold tracking-wider text-[#9CA69B] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <Radio className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Radio Satuan</span>
              </span>
              <span
                className={`h-2 w-2 rounded-full ${
                  character.pendingEvent || (character.heat ?? 0) >= 50
                    ? 'bg-[#EF4444]'
                    : 'bg-[#22C55E]'
                }`}
              />
            </div>
            <div className="mt-1.5 font-mono text-[11px] font-bold text-[#F3F1EB]">
              {radioFreq}
            </div>
            <div
              className={`mt-0.5 font-mono text-[10px] ${
                character.pendingEvent || (character.heat ?? 0) >= 50
                  ? 'text-[#FBBF24]'
                  : 'text-[#4ADE80]'
              }`}
            >
              {radioAlert}
            </div>
          </div>

          {/* 2. Tumpukan Berkas Menunggu Tanda Tangan */}
          <div className="flex flex-col justify-between rounded border border-[#2A332B] bg-[#111512] p-3">
            <div>
              <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] font-bold tracking-wider text-[#9CA69B] uppercase">
                <span className="inline-flex items-center gap-1.5">
                  <FileSignature className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>Tumpukan Berkas</span>
                </span>
                <span
                  data-testid="pending-paperwork-count"
                  className={`shrink-0 whitespace-nowrap font-mono text-xs font-bold tabular-nums ${
                    pendingPaperwork > 0 ? 'text-[#FBBF24]' : 'text-[#4ADE80]'
                  }`}
                >
                  {pendingPaperwork} Berkas
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[#B2BBB0]">
                {pendingPaperwork > 0
                  ? 'Menunggu paraf komando (+Disiplin, +Jasa/Rapor).'
                  : 'Meja administrasi bersih.'}
              </div>
            </div>
            <button
              type="button"
              data-sign-paperwork="true"
              disabled={!character.alive || pendingPaperwork <= 0 || exhaustionBlocked}
              onClick={onSignPaperwork}
              className="mt-2 w-full whitespace-nowrap rounded border border-[#D4AF37]/60 bg-[#222014] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#D4AF37] hover:bg-[#2F2B19] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              {pendingPaperwork > 0 ? 'Paraf Berkas (1x)' : 'Tidak Ada Berkas'}
            </button>
          </div>

          {/* 3. Target MDDP / Pendidikan Berjalan */}
          <div className="rounded border border-[#2A332B] bg-[#111512] p-3">
            <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] font-bold tracking-wider text-[#9CA69B] uppercase">
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Target MDDP / Didik</span>
              </span>
              <span className="font-mono text-[11px] font-bold tabular-nums text-[#D4AF37]">
                {mddpProgressPct}%
              </span>
            </div>
            <div className="mt-1.5 truncate text-xs font-bold text-[#F3F1EB]">{mddpTitle}</div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#252D26]">
              <div
                className="h-full bg-[#D4AF37] transition-all duration-300"
                style={{ width: `${mddpProgressPct}%` }}
              />
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#9CA69B]">{mddpSubtext}</div>
          </div>
        </div>

        {/* Jadwal Rutinitas Mingguan (Weekly Routine Sliders & Presets) */}
        <div
          data-testid="weekly-routine-panel"
          className="rounded-md border border-[#343E35] bg-[#121713] p-3.5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-[#D4AF37] uppercase">
                <Sliders className="h-3.5 w-3.5" />
                <span>Jadwal Rutinitas Mingguan (100% Alokasi)</span>
              </div>
              <p className="text-[11px] text-[#9CA69B]">
                Menentukan pertumbuhan atribut &amp; saldo usaha tiap 7 hari serta kontrol Kelelahan.
              </p>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
              <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span className="text-[#9CA69B]">Laju Kelelahan/Mg:</span>
              <span
                className={`font-bold ${
                  projectedWeeklyFatigueDelta > 4
                    ? 'text-[#F87171]'
                    : projectedWeeklyFatigueDelta <= 0
                    ? 'text-[#4ADE80]'
                    : 'text-[#FBBF24]'
                }`}
              >
                {projectedWeeklyFatigueDelta > 0
                  ? `+${projectedWeeklyFatigueDelta}%`
                  : `${projectedWeeklyFatigueDelta}%`}
              </span>
            </div>
          </div>

          {/* Preset Toggles */}
          <div className="flex flex-wrap gap-1.5">
              {WEEKLY_ROUTINE_PRESETS.map((preset) => {
              const isMatch =
                preset.routine.physicalPct === routine.physicalPct &&
                preset.routine.studyStaffPct === routine.studyStaffPct &&
                preset.routine.businessPct === routine.businessPct &&
                preset.routine.familyPct === routine.familyPct &&
                preset.routine.restPct === routine.restPct;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-routine-preset={preset.id}
                  onClick={() => onApplyRoutinePreset(preset.routine)}
                  className={`rounded border px-2.5 py-1 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                    isMatch
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111512]'
                      : 'border-[#2E382F] bg-[#19201A] text-[#C8CFC6] hover:border-[#D4AF37]/60'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* 5 Allocation Sliders */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {ROUTINE_TRACKS.map((track) => {
              const val = routine[track.key];
              const isFullSpan = track.key === 'restPct';
              return (
                <label
                  key={track.key}
                  className={`block rounded border border-[#242C25] bg-[#161B17] px-3 py-2 ${
                    isFullSpan ? 'sm:col-span-2' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F3F1EB]">{track.label}</span>
                    <span className="font-mono font-bold tabular-nums text-[#D4AF37]">
                      {val}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={val}
                    aria-label={track.label}
                    data-routine-slider={track.key}
                    onChange={(e) => onChangeWeeklyRoutine(track.key, Number(e.target.value))}
                    className={`mt-1.5 h-1.5 w-full cursor-pointer ${track.accent}`}
                  />
                  <div className="mt-0.5 text-[10px] text-[#8E988D]">{track.effectHint}</div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Sub-filter Segmented Control */}
        <div
          role="tablist"
          aria-label="Filter Aktivitas"
          className="flex items-center gap-1 overflow-x-auto rounded-md border border-[#283129] bg-[#111512] p-1 sm:grid sm:grid-cols-4"
        >
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'diri', label: 'Diri & Hobi' },
              { id: 'sosial', label: 'Ekskul & SIM' },
              { id: 'karier', label: 'Karier & Purna' },
            ] as { id: ActionFilter; label: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-w-fit flex-1 rounded px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37] text-[#111512]'
                    : 'text-[#9CA69B] hover:bg-[#1C231D] hover:text-[#F3F1EB]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Target Operasi 7 Hari Banner */}
      {onOpenRetentionRoadmap && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4AF37]/45 bg-[#1B1F16] px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[11px] font-bold tracking-wide text-[#D4AF37] uppercase">
              Target Operasi 7 Hari ({retentionClaimedCount}/7 Tuntas)
            </div>
            <p className="text-xs text-[#D6D3CB]">
              Klaim misi harian berjenjang untuk membuka Legacy Trait langka (Koneksi Mabes / Darah Komando).
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenRetentionRoadmap}
            className="rounded-md bg-[#D4AF37] px-3.5 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka Roadmap 7H
          </button>
        </div>
      )}

      {/* SKCK Rehabilitation Banner */}
      {!character.skckClean && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#7C2D2D] bg-[#241313] p-4">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="font-display text-base font-semibold text-[#FCA5A5]">
              Rehabilitasi Catatan SKCK
            </h3>
            <p className="text-xs text-[#E5C7C7]">
              Catatan hukum/SKCK bermasalah menghambat seleksi Bintara &amp; Akademi TNI. Ikuti program pembinaan pengabdian masyarakat untuk memulihkannya.
            </p>
            <p className="font-mono text-[11px] tabular-nums text-[#FCD34D]">
              Biaya Administrasi: {formatIdr(3_000_000)}
            </p>
          </div>
          <button
            type="button"
            disabled={character.cashIdr < 3_000_000}
            onClick={onClearSkck}
            className="rounded-md bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pulihkan SKCK
          </button>
        </div>
      )}

      {/* Military Discipline Infraction Rehabilitation Banner */}
      {character.serviceInfractions > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#7C2D2D] bg-[#241313] p-4">
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="font-display text-base font-semibold text-[#FCA5A5]">
              Pembinaan Pelanggaran Dinas ({character.serviceInfractions} Aktif)
            </h3>
            <p className="text-xs text-[#E5C7C7]">
              Catatan pelanggaran dinas membekukan pengajuan kenaikan pangkat. Jalani pembinaan kesatriaan untuk menghapus 1 catatan pelanggaran.
            </p>
            <p className="font-mono text-[11px] tabular-nums text-[#FCD34D]">
              Biaya Administrasi: {formatIdr(2_000_000)}
            </p>
          </div>
          <button
            type="button"
            disabled={character.cashIdr < 2_000_000}
            onClick={onRehabilitateDiscipline}
            className="rounded-md bg-[#D4AF37] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jalankan Pembinaan
          </button>
        </div>
      )}

      {/* Balita (0-5) Featured Interactive Phase */}
      {isBalita && (
        <div
          data-testid="balita-phase-card"
          className="space-y-3 rounded-lg border border-[#49574A] bg-[#171E18] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#D4AF37]">
                FASE TUMBUH KEMBANG BALITA (USIA {character.age} TAHUN)
              </div>
              <h3 className="font-display text-base font-bold text-[#F3F1EB]">
                Aktivitas Harian Anak &amp; Pengenalan Tanah Air
              </h3>
              <p className="text-xs text-[#B2BBB0]">
                Seluruh aktivitas balita bebas kelelahan dan bisa dilakukan masing-masing 1x per tahun.
              </p>
            </div>
            {onOpenFamily && (
              <button
                type="button"
                onClick={onOpenFamily}
                className="rounded border border-[#D4AF37] bg-[#D4AF37]/15 px-3 py-1.5 text-xs font-bold text-[#D4AF37] hover:bg-[#D4AF37]/25 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Interaksi Ayah &amp; Ibu
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex flex-col justify-between rounded border border-[#2C352D] bg-[#111512] p-3">
              <div>
                <div className="text-xs font-bold text-[#F3F1EB]">
                  Latihan Motorik &amp; Ketangkasan Dini
                </div>
                <p className="mt-0.5 text-[11px] text-[#B2BBB0]">
                  Jalan tegap, merangkak rintangan bantal, dan senam pagi ceria.
                </p>
                <div className="mt-1 font-mono text-[11px] text-[#4ADE80]">
                  Fisik +2 · Kes +1 · Mental +2 · Bebas Lelah
                </div>
              </div>
              <button
                type="button"
                disabled={motorikUsed}
                onClick={() => onAction('balita_motorik')}
                className="mt-2.5 w-full rounded bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:cursor-not-allowed disabled:bg-[#232924] disabled:text-[#7A8479] cursor-pointer"
              >
                {motorikUsed ? 'Sudah Dilatih Tahun Ini' : 'Latih Motorik'}
              </button>
            </div>

            <div className="flex flex-col justify-between rounded border border-[#2C352D] bg-[#111512] p-3">
              <div>
                <div className="text-xs font-bold text-[#F3F1EB]">
                  Puzzle Peta Nusantara &amp; Bendera
                </div>
                <p className="mt-0.5 text-[11px] text-[#B2BBB0]">
                  Mengenal pulau Indonesia, warna bendera, dan tokoh pejuang.
                </p>
                <div className="mt-1 font-mono text-[11px] text-[#4ADE80]">
                  Cerdas +2 · Disiplin +1 · Mental +2 · Bebas Lelah
                </div>
              </div>
              <button
                type="button"
                disabled={gambarUsed}
                onClick={() => onAction('balita_gambar')}
                className="mt-2.5 w-full rounded bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:cursor-not-allowed disabled:bg-[#232924] disabled:text-[#7A8479] cursor-pointer"
              >
                {gambarUsed ? 'Sudah Bermain Tahun Ini' : 'Susun Puzzle Peta'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isBalita && (
        <details className="rounded-lg border border-[#2C352D] bg-[#141915] p-3">
          <summary className="cursor-pointer text-xs font-semibold text-[#9CA69B] hover:text-[#F3F1EB]">
            Daftar Aktivitas Usia Sekolah &amp; Dewasa (Terbuka Usia 5–18+ Tahun)
          </summary>
          <p className="mt-2 text-xs text-[#8D978C]">
            Ekstrakurikuler, Ujian SIM, Bakti Sosial, Kerja Paruh Waktu, Hobi, dan Simpanan Berjangka akan terbuka otomatis seiring berjalannya waktu menuju SD (6 thn), SMP (12 thn), dan dewasa (18 thn).
          </p>
        </details>
      )}

      {/* Karier & Purna Tugas Actions */}
      {!isBalita && showKarier && (
        <div className="space-y-3">
          <div className="text-xs font-semibold tracking-wider text-[#9CA69B] uppercase">
            Kerja &amp; Tugas Lapangan
          </div>
          {isTniActive && (
            <SpecialAssignmentsSection
              character={character}
              onExecuteSpecialAssignment={onExecuteSpecialAssignment}
              onExecuteOperationChain={onExecuteOperationChain}
            />
          )}
          {character.track === 'SIPIL' && character.age >= 17 && !altSpec && (
            <div
              data-testid="waiting-period-actions"
              className="space-y-2.5 rounded-lg border border-[#D4AF37]/40 bg-[#171E18] p-4"
            >
              <div>
                <div className="text-xs font-bold tracking-wide text-[#D4AF37] uppercase">
                  Aktivitas Masa Tunggu &amp; Persiapan Seleksi TNI
                </div>
                <p className="text-xs text-[#B2BBB0]">
                  Manfaatkan waktu berjalan untuk pemulihan medis, bimbel psikotes/samapta, atau menempuh Kuliah S1.
                </p>
              </div>
              <div className="space-y-2">
                {waitingActions.map((act) => (
                  <div
                    key={act.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded border p-3 ${
                      act.urgent
                        ? 'border-[#B91C1C]/60 bg-[#241414]'
                        : 'border-[#283129] bg-[#111512]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-bold text-[#F3F1EB]">{act.title}</div>
                      <p className="text-[11px] text-[#B2BBB0]">{act.desc}</p>
                      <p className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                        {act.costOrReq}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={act.disabled}
                      onClick={() => onAction(act.id)}
                      className="rounded-md bg-[#D4AF37] px-3.5 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Jalankan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {careerActions
            .filter((a) => a.visible)
            .map((act) => (
              <div
                key={act.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2C352D] bg-[#171C18] p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="font-display text-base font-semibold text-[#F3F1EB]">
                    {act.title}
                  </h3>
                  <p className="text-xs text-[#B2BBB0]">{act.desc}</p>
                  <p className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                    {act.costOrReq}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={act.disabled}
                  onClick={() => onAction(act.id)}
                  className={`rounded-md px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    act.accent
                      ? 'bg-[#B91C1C] text-[#F3F1EB] hover:bg-[#DC2626]'
                      : 'border border-[#3D483E] bg-[#222A23] text-[#F3F1EB] hover:bg-[#2E3930]'
                  } disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  Jalankan
                </button>
              </div>
            ))}
        </div>
      )}

      {/* Pilihan Jalur Sekolah & Ekskul Pelajar */}
      {!isBalita && showSosial && (
        <div className="space-y-3">
          {character.age >= 6 && character.age <= 17 && character.track === 'SIPIL' && (
            <div
              data-testid="school-track-selector"
              className="space-y-2.5 rounded-lg border border-[#384735] bg-[#161B17] p-4"
            >
              <div>
                <h3 className="font-display text-base font-semibold text-[#F3F1EB]">
                  Pilihan Jalur Sekolah (Usia {character.age} Tahun)
                </h3>
                <p className="text-xs text-[#9CA69B]">
                  Jalur aktif:{' '}
                  <span className="font-semibold text-[#D4AF37]">
                    {SCHOOL_TRACK_CATALOG.find((s) => s.id === character.schoolTrack)?.name ??
                      'SD / SMP / SMA Negeri'}
                  </span>{' '}
                  · Menentukan pertumbuhan tahunan mulai SMP/SMA (usia 12–17).
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SCHOOL_TRACK_CATALOG.map((school) => {
                  const selected = character.schoolTrack === school.id;
                  return (
                    <div
                      key={school.id}
                      data-school-track={school.id}
                      className={`flex flex-col justify-between rounded border p-3 ${
                        selected
                          ? 'border-[#D4AF37] bg-[#1D2218]'
                          : 'border-[#283129] bg-[#111512]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#F3F1EB]">{school.name}</div>
                        <p className="text-[11px] leading-relaxed text-[#B2BBB0]">{school.desc}</p>
                        <div className="font-mono text-[10px] text-[#D4AF37]">
                          {school.annualTuitionIdr === 0
                            ? 'SPP Gratis'
                            : `SPP ${formatIdr(school.annualTuitionIdr)}/thn`}
                          {school.pantukhirBonus > 0 ? ` · Pantukhir +${school.pantukhirBonus}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={selected}
                        onClick={() => onSelectSchoolTrack(school.id)}
                        className={`mt-2.5 w-full rounded px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#1D3523] text-[#4ADE80]'
                            : 'bg-[#D4AF37] text-[#111512] hover:bg-[#E5C150]'
                        } disabled:cursor-not-allowed`}
                      >
                        {selected ? 'Dipilih' : 'Pilih Sekolah'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {character.age <= 18 && character.track === 'SIPIL' && (
            <div className="space-y-2.5 rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#F3F1EB]">
                    Ekstrakurikuler &amp; Organisasi Pelajar
                  </h3>
                  <p className="text-xs text-[#9CA69B]">
                    Aktif saat ini: <span className="font-semibold text-[#D4AF37]">{activeClubName}</span> · Memberikan bonus atribut otomatis setiap kenaikan umur.
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {CLUB_CATALOG.map((club) => {
                  const isActive = character.activeClub === club.id;
                  const tooYoung = character.age < club.minAge;
                  return (
                    <div
                      key={club.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#283129] bg-[#111512] p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#F3F1EB]">{club.name}</div>
                        <div className="text-[11px] text-[#B2BBB0]">{club.desc}</div>
                        <div className="mt-1 font-mono text-[11px] tabular-nums text-[#D4AF37]">
                          Min. Usia {club.minAge} thn
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isActive || tooYoung}
                        onClick={() => onJoinClub(club.id)}
                        className={`rounded px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-[#1D3523] text-[#4ADE80]'
                            : 'bg-[#D4AF37] text-[#111512] hover:bg-[#E5C150]'
                        } disabled:cursor-not-allowed disabled:opacity-45`}
                      >
                        {isActive ? 'Aktif' : tooYoung ? `Usia ${club.minAge}+` : 'Gabung'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-xs font-semibold tracking-wider text-[#9CA69B] uppercase">
            Lisensi, Sosial &amp; Rekreasi Keluarga
          </div>

          {/* SIM A & C */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2C352D] bg-[#171C18] p-4">
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-display text-base font-semibold text-[#F3F1EB]">
                Ujian SIM A &amp; SIM C Resmi
              </h3>
              <p className="text-xs text-[#B2BBB0]">
                Syarat ketertiban lalu lintas untuk menghindari tilang razia dan menambah disiplin berkendara.
              </p>
              <p className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                {character.hasDrivingLicense
                  ? 'Sudah memiliki SIM A & C resmi'
                  : character.age < 17
                  ? 'Dibuka mulai usia 17 tahun'
                  : `Biaya Ujian ${formatIdr(750_000)}`}
              </p>
            </div>
            <button
              type="button"
              disabled={
                character.hasDrivingLicense ||
                character.age < 17 ||
                character.cashIdr < 750_000
              }
              onClick={onTakeDrivingLicense}
              className="rounded-md border border-[#3D483E] bg-[#222A23] px-4 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#2E3930] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {character.hasDrivingLicense ? 'Lulus' : 'Ikut Ujian'}
            </button>
          </div>

          {/* Charity */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2C352D] bg-[#171C18] p-4">
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-display text-base font-semibold text-[#F3F1EB]">
                Bakti Sosial &amp; Donor Darah
              </h3>
              <p className="text-xs text-[#B2BBB0]">
                Mengabdi kepada masyarakat sekitar untuk meningkatkan reputasi publik dan ketenangan mental.
              </p>
              <p className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                {character.age < 15
                  ? 'Minimal usia 15 tahun · Kelelahan +6%'
                  : `Donasi ${formatIdr(500_000)} · Reputasi +7 · Mental +6 · Kelelahan +6%`}
              </p>
            </div>
            <button
              type="button"
              disabled={character.age < 15 || character.cashIdr < 500_000 || exhaustionBlocked}
              onClick={() => onAction('charity')}
              className="rounded-md border border-[#3D483E] bg-[#222A23] px-4 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#2E3930] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Jalankan
            </button>
          </div>

          {/* Family Vacation */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2C352D] bg-[#171C18] p-4">
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-display text-base font-semibold text-[#F3F1EB]">
                Liburan Keluarga Nusantara
              </h3>
              <p className="text-xs text-[#B2BBB0]">
                Melepas penat tugas dengan mengajak seluruh keluarga berwisata bersama.
              </p>
              <p className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                {character.age < 18
                  ? 'Minimal usia 18 tahun · Kelelahan -30%'
                  : `Biaya ${formatIdr(6_000_000)} · Mental +15 · Semua Keluarga +10 · Kelelahan -30%`}
              </p>
            </div>
            <button
              type="button"
              disabled={character.age < 18 || character.cashIdr < 6_000_000}
              onClick={() => onAction('vacation')}
              className="rounded-md border border-[#3D483E] bg-[#222A23] px-4 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#2E3930] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Berangkat
            </button>
          </div>
        </div>
      )}

      {/* Core Self-Development & Hobbies */}
      {!isBalita && showDiri && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold tracking-wider text-[#9CA69B] uppercase">
            Pengembangan Diri &amp; Keuangan
          </div>
          {coreSelfActions.map((act) => (
            <div
              key={act.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2C352D] bg-[#171C18] p-4"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="font-display text-base font-semibold text-[#F3F1EB]">
                  {act.title}
                </h3>
                <p className="text-xs text-[#B2BBB0]">{act.desc}</p>
                <p className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                  {act.costOrReq}
                </p>
              </div>
              <button
                type="button"
                disabled={act.disabled}
                onClick={() => onAction(act.id)}
                className="rounded-md border border-[#3D483E] bg-[#222A23] px-4 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#2E3930] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Jalankan
              </button>
            </div>
          ))}

          <div className="pt-2 text-xs font-semibold tracking-wider text-[#9CA69B] uppercase">
            Hobi &amp; Pemulihan Mental
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {HOBBY_CATALOG.map((hobby) => {
              const disabled =
                character.age < hobby.minAge || character.cashIdr < hobby.costIdr;
              return (
                <div
                  key={hobby.id}
                  className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#171C18] p-3.5"
                >
                  <div className="space-y-1">
                    <h4 className="font-display text-sm font-semibold text-[#F3F1EB]">
                      {hobby.name}
                    </h4>
                    <p className="text-[11px] leading-relaxed text-[#B2BBB0]">{hobby.desc}</p>
                    <p className="font-mono text-[11px] tabular-nums text-[#D4AF37]">
                      {hobby.costIdr === 0 ? 'Gratis' : formatIdr(hobby.costIdr)} · Min. {hobby.minAge} thn · Kelelahan -14%
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onDoHobby(hobby.id)}
                    className="mt-3 w-full rounded border border-[#3D483E] bg-[#222A23] px-3 py-1.5 text-xs font-bold text-[#F3F1EB] hover:bg-[#2E3930] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    Lakukan Hobi
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
