import { useCallback, useEffect, useRef, useState } from 'react';
import { computeAutoResolveSamaptaResult } from '../game/engine';
import type { CareerTrack, TrainingResult, TrainingType } from '../game/types';
import { tacticalAudio } from '../utils/audio';

interface PhysicalTrainingArenaProps {
  age: number;
  samaptaScore: number;
  samaptaBreakdown: Record<TrainingType, number>;
  yearlyTrainingCount: number;
  fatigue?: number;
  fitnessStat: number;
  rankOrder: number;
  track: CareerTrack;
  onCompleteTraining: (result: TrainingResult) => void;
}

const DRILLS: {
  id: TrainingType;
  shortLabel: string;
  title: string;
  juvenileTitle?: string;
  subtitle: string;
  baseTarget: number;
  unitLabel: string;
  difficulty: string;
  minAge: number;
}[] = [
  {
    id: 'pushup',
    shortLabel: 'Push-Up',
    title: 'Push-Up & Sit-Up Samapta',
    juvenileTitle: 'Push-Up Dasar',
    subtitle: 'Uji ketepatan ritme & ketahanan otot inti dalam 22 detik.',
    baseTarget: 18,
    unitLabel: 'rep',
    difficulty: 'Dasar / Sedang',
    minAge: 6,
  },
  {
    id: 'lari',
    shortLabel: 'Lari',
    title: 'Lari 12 Menit (Tes Cooper)',
    juvenileTitle: 'Lari Pagi Stamina',
    subtitle: 'Jaga irama langkah kaki kiri-kanan tanpa mengalami kram.',
    baseTarget: 2900,
    unitLabel: 'm',
    difficulty: 'Dasar / Menantang',
    minAge: 6,
  },
  {
    id: 'renang',
    shortLabel: 'Renang',
    title: 'Renang Dasar Militer',
    juvenileTitle: 'Renang Dasar',
    subtitle: 'Atur ritme kayuhan dan tarikan napas untuk melintasi kolam 50m.',
    baseTarget: 50,
    unitLabel: 'm',
    difficulty: 'Dasar',
    minAge: 6,
  },
  {
    id: 'halang_rintang',
    shortLabel: 'Rintangan',
    title: 'Halang Rintang Tempur',
    subtitle: 'Lompati tembok & parit, merayap di bawah kawat berduri.',
    baseTarget: 860,
    unitLabel: 'm / 26d',
    difficulty: 'Tinggi (18+)',
    minAge: 18,
  },
  {
    id: 'menembak',
    shortLabel: 'Menembak',
    title: 'Lapangan Tembak Presisi',
    subtitle: 'Koreksi arah angin & tahan napas sebelum menarik pelatuk.',
    baseTarget: 85,
    unitLabel: 'poin',
    difficulty: 'Tinggi (18+)',
    minAge: 18,
  },
  {
    id: 'senjata',
    shortLabel: 'Senjata SS2',
    title: 'Bongkar Pasang Senjata SS2',
    subtitle: 'Bongkar & rakit 6 komponen senapan Pindad SS2 sesuai urutan SOP.',
    baseTarget: 12,
    unitLabel: 'detik',
    difficulty: 'Tinggi (18+)',
    minAge: 18,
  },
];

function gradeFromScore(score: number): 'A' | 'B' | 'C' | 'D' {
  if (score >= 85) return 'A';
  if (score >= 68) return 'B';
  if (score >= 48) return 'C';
  return 'D';
}

function getTierScaling(track: CareerTrack, rankOrder: number): { label: string; mult: number } {
  if (track === 'SIPIL') return { label: 'Sipil (Pra-Seleksi)', mult: 1.0 };
  if (rankOrder >= 12) return { label: 'Perwira', mult: 1.32 };
  if (rankOrder >= 6) return { label: 'Bintara', mult: 1.2 };
  return { label: 'Tamtama', mult: 1.1 };
}

export function PhysicalTrainingArena({
  age,
  samaptaScore,
  samaptaBreakdown,
  yearlyTrainingCount,
  fatigue = 0,
  fitnessStat,
  rankOrder,
  track,
  onCompleteTraining,
}: PhysicalTrainingArenaProps) {
  const [activeDrill, setActiveDrill] = useState<TrainingType | null>(null);
  const [lastResult, setLastResult] = useState<TrainingResult | null>(null);
  const tierInfo = getTierScaling(track, rankOrder);
  const fatigueSafe = Math.round(fatigue) < 95;

  const finishDrill = useCallback(
    (result: TrainingResult) => {
      setLastResult(result);
      setActiveDrill(null);
      if (result.grade === 'A' || result.grade === 'B') {
        tacticalAudio.playFanfare();
      } else {
        tacticalAudio.playClick();
      }
      onCompleteTraining(result);
    },
    [onCompleteTraining]
  );

  // Balita (0–5 tahun): Kunci total seluruh menu Latihan Fisik & Tempur
  if (age <= 5) {
    return (
      <div
        data-testid="training-locked-balita"
        className="space-y-4 rounded-lg border border-[#343E35] bg-[#161B17] p-6"
      >
        <div className="relative overflow-hidden rounded-lg border border-[#2C352D] bg-[#111512]">
          <img
            src="/src/assets/images/training_ground_bg_1796214255052.jpg"
            alt="Lapangan Latihan Jasmani dan Tembak TNI"
            referrerPolicy="no-referrer"
            className="h-32 w-full object-cover opacity-25 grayscale"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111512] via-[#111512]/70 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4">
            <p className="text-xs font-semibold text-[#C99A2E]">
              Fase Balita (Usia {age} Tahun) · Akses Terkunci
            </p>
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F3F1EB]">
              MENU LATIHAN TEMPUR &amp; FISIK TERKUNCI
            </h2>
          </div>
        </div>

        <div className="rounded-md border border-[#3E3320] bg-[#1D1810] p-4 text-xs leading-relaxed text-[#E7D8B6]">
          Karakter masih berada pada fase Balita (0–5 tahun). Latihan fisik dasar (Lari Pagi, Push-Up Dasar, Renang) baru dibuka saat memasuki Sekolah Dasar pada{' '}
          <span className="font-bold text-[#F3F1EB]">usia 6 tahun</span>, sedangkan latihan tempur &amp; senjata penuh dibuka pada{' '}
          <span className="font-bold text-[#F3F1EB]">usia 18 tahun</span>.
        </div>

        <p className="text-xs text-[#9CA69B]">
          Fokuskan masa balita pada interaksi keluarga di tab <strong className="text-[#F3F1EB]">Relasi</strong> (Minta Cerita Kepahlawanan, Main Perang-perangan, Belajar Berhitung) sambil menjalankan kronometer waktu untuk bertumbuh.
        </p>
      </div>
    );
  }

  if (activeDrill === 'pushup') {
    return (
      <PushupMiniGame
        fitnessStat={fitnessStat}
        diffMult={tierInfo.mult}
        onCancel={() => setActiveDrill(null)}
        onFinish={finishDrill}
      />
    );
  }
  if (activeDrill === 'lari') {
    return (
      <CooperRunMiniGame
        fitnessStat={fitnessStat}
        diffMult={tierInfo.mult}
        onCancel={() => setActiveDrill(null)}
        onFinish={finishDrill}
      />
    );
  }
  if (activeDrill === 'renang') {
    return (
      <SwimmingMiniGame
        fitnessStat={fitnessStat}
        diffMult={tierInfo.mult}
        onCancel={() => setActiveDrill(null)}
        onFinish={finishDrill}
      />
    );
  }
  if (activeDrill === 'halang_rintang') {
    return (
      <ObstacleCourseMiniGame
        fitnessStat={fitnessStat}
        diffMult={tierInfo.mult}
        onCancel={() => setActiveDrill(null)}
        onFinish={finishDrill}
      />
    );
  }
  if (activeDrill === 'menembak') {
    return (
      <ShootingRangeMiniGame
        diffMult={tierInfo.mult}
        onCancel={() => setActiveDrill(null)}
        onFinish={finishDrill}
      />
    );
  }
  if (activeDrill === 'senjata') {
    return (
      <WeaponAssemblyMiniGame
        diffMult={tierInfo.mult}
        onCancel={() => setActiveDrill(null)}
        onFinish={finishDrill}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header banner with training ground illustration */}
      <div className="relative overflow-hidden rounded-lg border border-[#343E35] bg-[#161B17]">
        <img
          src="/src/assets/images/training_ground_bg_1796214255052.jpg"
          alt="Lapangan Latihan Jasmani dan Tembak TNI"
          referrerPolicy="no-referrer"
          className="h-36 w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111512] via-[#111512]/65 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4">
          <div>
            <p className="text-xs font-medium text-[#C99A2E]">
              Tingkat {tierInfo.label} · Kelelahan +14%/Sesi (Saat ini {Math.round(fatigue)}%) · Sesi Aman: {yearlyTrainingCount}/3
            </p>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#F3F1EB]">
              {age < 18 ? 'LATIHAN FISIK DASAR PELAJAR' : 'SIMULASI LATIHAN FISIK & TEMPUR'}
            </h2>
          </div>
          <div className="text-right">
            <div className="text-xs text-[#9CA69B]">
              {age < 17 ? 'Samapta (Maks Pelajar 55)' : 'Samapta Terpadu'}
            </div>
            <div className="font-mono text-2xl font-bold tabular-nums text-[#EAB308]">
              {samaptaScore}
              <span className="text-sm font-normal text-[#9CA69B]">/100</span>
            </div>
          </div>
        </div>
      </div>

      {/* Phase cap notice for age 6–17 */}
      {age < 18 && (
        <div className="rounded-lg border border-[#3D4B38] bg-[#182119] px-4 py-2.5 text-xs text-[#C7D7C2]">
          <strong className="text-[#EAB308]">Fase Pelajar (Usia {age} Thn):</strong>{' '}
          {age < 17
            ? 'Hanya Latihan Fisik Dasar (Push-Up Dasar, Lari Pagi, Renang Dasar) yang dibuka dan skor Samapta dibatasi maksimal 55/100 sebelum usia 17 tahun.'
            : 'Latihan Fisik Dasar terbuka penuh tanpa batas skor pelajar. Menu Halang Rintang, Menembak, & Senjata SS2 terbuka pada usia 18 tahun.'}
        </div>
      )}

      {/* 6-Drill Composite Breakdown */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#E5E3DC]">
            Rapor 6 Cabang Samapta (Lulus Seleksi butuh 3–4 cabang &ge; 45)
          </span>
          <span className="font-mono text-[11px] text-[#9CA69B]">
            Skor menyusut tiap tahun
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 text-center sm:grid-cols-6">
          {DRILLS.map((d) => {
            const val = samaptaBreakdown[d.id] ?? 0;
            const ready = val >= 45;
            const lockedAge = age < d.minAge;
            return (
              <div
                key={d.id}
                className={`rounded border px-1.5 py-2 ${
                  lockedAge
                    ? 'border-[#252B25] bg-[#101411] opacity-60'
                    : ready
                    ? 'border-[#2E5438] bg-[#16271B]'
                    : 'border-[#283129] bg-[#111512]'
                }`}
              >
                <div className="truncate text-[10px] text-[#9CA69B]">{d.shortLabel}</div>
                <div
                  className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                    val >= 80
                      ? 'text-[#4ADE80]'
                      : ready
                      ? 'text-[#EAB308]'
                      : 'text-[#7A8479]'
                  }`}
                >
                  {lockedAge ? '18+' : val}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {!fatigueSafe && (
        <div className="rounded-lg border border-[#7C2D2D] bg-[#241313] px-4 py-2.5 text-xs text-[#FCA5A5]">
          <strong>Kelelahan Kritis ({Math.round(fatigue)}%):</strong> Pulihkan tenaga lewat jadwal <strong>Waktu Keluarga &amp; Pemulihan</strong> atau RSPAD di tab Aksi sebelum latihan berat.
        </div>
      )}

      {yearlyTrainingCount >= 3 && fatigueSafe && (
        <div className="rounded-lg border border-[#7C2D2D] bg-[#241313] px-4 py-2.5 text-xs text-[#FCA5A5]">
          <strong>Peringatan Overtraining:</strong> Kamu sudah berlatih {yearlyTrainingCount}x tahun ini. Memaksakan latihan tambahan sebelum pergantian tahun memicu cedera otot (-10 Kesehatan)!
        </div>
      )}

      {lastResult && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#3A473B] bg-[#1D251E] px-4 py-3">
          <div>
            <div className="text-xs font-semibold text-[#C99A2E]">
              Hasil Latihan Terakhir · Nilai {lastResult.grade}
            </div>
            <p className="text-sm text-[#E5E3DC]">{lastResult.detailText}</p>
          </div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#F3F1EB]">
            Skor {lastResult.score}/100
          </div>
        </div>
      )}

      {/* 6 Drill Cards (2-col grid) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {DRILLS.map((drill) => {
          const lockedByAge = age < drill.minAge;
          const displayTitle = age < 18 && drill.juvenileTitle ? drill.juvenileTitle : drill.title;
          const rawScaled = drill.baseTarget * (0.94 + tierInfo.mult * 0.08);
          const scaledTarget =
            drill.id === 'senjata'
              ? `< ${Math.max(8, Math.round(drill.baseTarget / tierInfo.mult))} ${drill.unitLabel}`
              : drill.id === 'menembak'
              ? `${drill.baseTarget}+ ${drill.unitLabel} (Angin x${tierInfo.mult.toFixed(1)})`
              : drill.id === 'renang'
              ? `${drill.baseTarget} ${drill.unitLabel}`
              : drill.id === 'pushup'
              ? `${Math.round(rawScaled)}+ ${drill.unitLabel}`
              : `${Math.round(rawScaled / 10) * 10}+ ${drill.unitLabel}`;
          const btnDisabled = lockedByAge || !fatigueSafe;
          return (
            <div
              key={drill.id}
              data-drill-id={drill.id}
              className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                lockedByAge
                  ? 'border-[#242B24] bg-[#121613] opacity-75'
                  : 'border-[#2C352D] bg-[#171C18] hover:border-[#536252]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#9CA69B]">
                  <span>Tingkat: {drill.difficulty}</span>
                  <span className="font-mono text-[#C99A2E]">
                    {lockedByAge ? `Usia ${drill.minAge}+` : `Target A: ${scaledTarget} · Kelelahan +14%`}
                  </span>
                </div>
                <h3 className="font-display text-lg font-semibold tracking-wide text-[#F3F1EB]">
                  {displayTitle}
                </h3>
                <p className="text-xs leading-relaxed text-[#B2BBB0]">
                  {lockedByAge
                    ? `Menu tempur & senjata khusus dibuka setelah lulus SMA / mencapai usia ${drill.minAge} tahun.`
                    : drill.subtitle}
                </p>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={btnDisabled}
                  onClick={() => {
                    tacticalAudio.playClick();
                    setActiveDrill(drill.id);
                  }}
                  className="inline-flex flex-1 items-center justify-center rounded-md bg-[#C99A2E] px-3 py-2 text-xs font-bold text-[#111512] transition-colors hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:bg-[#232924] disabled:text-[#7A8479] whitespace-nowrap cursor-pointer"
                >
                  {lockedByAge
                    ? `Terkunci (Usia ${drill.minAge}+)`
                    : !fatigueSafe
                    ? 'Kelelahan Kritis (95%+)'
                    : 'Mulai Simulasi'}
                </button>
                {!lockedByAge && (
                  <button
                    type="button"
                    data-auto-resolve-drill={drill.id}
                    disabled={btnDisabled}
                    title="Selesaikan otomatis berdasarkan Kebugaran, Disiplin, Usia, dan Kelelahan karakter"
                    onClick={() => {
                      const res = computeAutoResolveSamaptaResult(drill.id, {
                        age,
                        fitnessStat,
                        fatigue,
                        rankOrder,
                        track,
                      });
                      finishDrill(res);
                    }}
                    className="rounded-md border border-[#3E4A3F] bg-[#1D241E] px-3 py-2 font-mono text-[11px] font-bold text-[#EAE5D9] transition-colors hover:border-[#C99A2E] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    Auto-Resolve
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. PUSH-UP & SIT-UP PRECISION TIMING MINI-GAME                             */
/* -------------------------------------------------------------------------- */

function PushupMiniGame({
  fitnessStat,
  diffMult,
  onCancel,
  onFinish,
}: {
  fitnessStat: number;
  diffMult: number;
  onCancel: () => void;
  onFinish: (res: TrainingResult) => void;
}) {
  const initialWidth = Math.max(14, Math.round(28 / diffMult));
  const [timeLeft, setTimeLeft] = useState(22);
  const [reps, setReps] = useState(0);
  const [combo, setCombo] = useState(0);
  const [fatigue, setFatigue] = useState(0);
  const [resting, setResting] = useState(false);
  const [feedback, setFeedback] = useState('Tekan SPASI atau tombol saat jarum di zona hijau!');
  const [cursorPos, setCursorPos] = useState(50);
  const [zone, setZone] = useState<[number, number]>([50 - Math.floor(initialWidth / 2), 50 + Math.ceil(initialWidth / 2)]);
  const [poseDown, setPoseDown] = useState(false);

  const stateRef = useRef({
    cursor: 50,
    dir: 1,
    speed: Math.round(95 * diffMult),
    fatigue: 0,
    resting: false,
    reps: 0,
    combo: 0,
    timeLeft: 22,
    zone: [50 - Math.floor(initialWidth / 2), 50 + Math.ceil(initialWidth / 2)] as [number, number],
    finished: false,
  });

  const handleStrike = useCallback(() => {
    const s = stateRef.current;
    if (s.finished || s.resting) return;

    const [zStart, zEnd] = s.zone;
    if (s.cursor >= zStart && s.cursor <= zEnd) {
      s.reps += 1;
      s.combo += 1;
      s.fatigue = Math.max(0, Math.min(100, s.fatigue + Math.max(4, 10 - fitnessStat * 0.04)));
      s.speed = Math.min(Math.round(215 * diffMult), Math.round(95 * diffMult) + s.combo * 7);
      const width = Math.max(11, Math.round(28 / diffMult) - Math.floor(s.combo * 0.8));
      const newStart = 12 + Math.random() * (76 - width);
      s.zone = [Math.round(newStart), Math.round(newStart + width)];
      setZone(s.zone);
      setReps(s.reps);
      setCombo(s.combo);
      setFatigue(Math.round(s.fatigue));
      setPoseDown(true);
      setTimeout(() => setPoseDown(false), 140);
      setFeedback(`Repetisi #${s.reps} Sempurna! (Kombo x${s.combo})`);
      tacticalAudio.playHit(1 + Math.min(0.4, s.combo * 0.03));
    } else {
      s.combo = 0;
      s.fatigue = Math.min(100, s.fatigue + 24);
      s.speed = Math.max(90, s.speed - 20);
      setCombo(0);
      setFatigue(Math.round(s.fatigue));
      setFeedback('Meleset! Napas terengah-engah.');
      tacticalAudio.playMiss();
    }

    if (s.fatigue >= 98) {
      s.resting = true;
      setResting(true);
      setFeedback('Asam laktat penuh! Tarik napas 1.2 detik...');
      setTimeout(() => {
        s.resting = false;
        s.fatigue = 45;
        setResting(false);
        setFatigue(45);
        setFeedback('Lanjutkan dorongan!');
      }, 1200);
    }
  }, [fitnessStat]);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = stateRef.current;

      if (s.finished) return;

      s.timeLeft = Math.max(0, s.timeLeft - dt);
      if (!s.resting) {
        s.cursor += s.dir * s.speed * dt;
        if (s.cursor >= 100) {
          s.cursor = 100;
          s.dir = -1;
        } else if (s.cursor <= 0) {
          s.cursor = 0;
          s.dir = 1;
        }
        s.fatigue = Math.max(0, s.fatigue - dt * 11);
      }

      setCursorPos(s.cursor);
      setFatigue(Math.round(s.fatigue));
      setTimeLeft(Number(s.timeLeft.toFixed(1)));

      if (s.timeLeft <= 0 && !s.finished) {
        s.finished = true;
        const targetReps = Math.round(18 * (0.94 + diffMult * 0.08));
        const score = Math.min(100, Math.round((s.reps / targetReps) * 100));
        onFinish({
          type: 'pushup',
          score,
          grade: gradeFromScore(score),
          detailText: `${s.reps} repetisi push-up & sit-up (Standar target ${targetReps} rep).`,
        });
        return;
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [diffMult, onFinish]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleStrike();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStrike]);

  return (
    <div className="space-y-4 rounded-lg border border-[#343E35] bg-[#161B17] p-5">
      <div className="flex items-center justify-between gap-4 border-b border-[#29312A] pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F3F1EB]">
            PUSH-UP &amp; SIT-UP SAMAPTA
          </h3>
          <p className="text-xs text-[#9CA69B]">
            Tekan Spasi atau tombol Dorong tepat saat penanda berada di zona hijau.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[#3D483E] px-3 py-1.5 text-xs text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
        >
          Batal
        </button>
      </div>

      {/* 3-Babak Progress Strip */}
      <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
        {[
          { idx: 1, label: 'Babak 1 · Pemanasan', active: timeLeft > 14 },
          { idx: 2, label: 'Babak 2 · Ritme Puncak', active: timeLeft <= 14 && timeLeft > 6 },
          { idx: 3, label: 'Babak 3 · Sprint Akhir', active: timeLeft <= 6 },
        ].map((p) => (
          <div
            key={p.idx}
            className={`rounded border px-2 py-1 text-center font-bold ${
              p.active
                ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#C99A2E]'
                : 'border-[#252D26] bg-[#111512] text-[#7A8479]'
            }`}
          >
            {p.label}
          </div>
        ))}
      </div>

      {/* Live metrics */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded bg-[#111512] p-3">
          <div className="text-xs text-[#9CA69B]">Sisa Waktu</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#EAB308]">
            {timeLeft.toFixed(1)}d
          </div>
        </div>
        <div className="rounded bg-[#111512] p-3">
          <div className="text-xs text-[#9CA69B]">Repetisi</div>
          <div className="font-mono text-2xl font-bold tabular-nums text-[#F3F1EB]">
            {reps}
          </div>
        </div>
        <div className="rounded bg-[#111512] p-3">
          <div className="text-xs text-[#9CA69B]">Kelelahan</div>
          <div
            className={`font-mono text-2xl font-bold tabular-nums ${
              fatigue > 75 ? 'text-[#EF4444]' : 'text-[#22C55E]'
            }`}
          >
            {fatigue}%
          </div>
        </div>
      </div>

      {/* Animated SVG Soldier Silhouette */}
      <div className="flex flex-col items-center justify-center rounded-lg bg-[#111512] py-5">
        <svg viewBox="0 0 220 90" className="h-24 w-56" aria-hidden="true">
          <line x1="15" y1="76" x2="205" y2="76" stroke="#3F4B40" strokeWidth="3" />
          {poseDown ? (
            <g>
              <line x1="45" y1="70" x2="145" y2="66" stroke="#84A974" strokeWidth="8" strokeLinecap="round" />
              <circle cx="158" cy="64" r="9" fill="#C99A2E" />
              <line x1="138" y1="66" x2="144" y2="76" stroke="#6E8F61" strokeWidth="5" strokeLinecap="round" />
            </g>
          ) : (
            <g>
              <line x1="45" y1="72" x2="142" y2="44" stroke="#84A974" strokeWidth="8" strokeLinecap="round" />
              <circle cx="155" cy="39" r="9" fill="#C99A2E" />
              <line x1="135" y1="46" x2="142" y2="76" stroke="#6E8F61" strokeWidth="5" strokeLinecap="round" />
            </g>
          )}
        </svg>
        <p className="mt-2 text-xs font-medium text-[#D6D3CB]">{feedback}</p>
      </div>

      {/* Timing Bar */}
      <div className="space-y-2">
        <div className="relative h-8 w-full overflow-hidden rounded-md border border-[#343E35] bg-[#111512]">
          <div
            className="absolute inset-y-0 bg-[#15803D]/70 border-x border-[#4ADE80]"
            style={{ left: `${zone[0]}%`, width: `${zone[1] - zone[0]}%` }}
          />
          <div
            className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-[#FACC15]"
            style={{ left: `${cursorPos}%` }}
          />
        </div>

        <button
          type="button"
          disabled={resting}
          onClick={handleStrike}
          className="w-full rounded-md bg-[#C99A2E] py-3 text-sm font-bold text-[#111512] transition-colors hover:bg-[#DFB244] disabled:opacity-45 cursor-pointer"
        >
          {resting ? 'Mengatur Napas...' : 'Dorong / Angkat! [Spasi]'}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. LARI 12 MENIT (COOPER TEST CANVAS TRACK RUNNER)                          */
/* -------------------------------------------------------------------------- */

function CooperRunMiniGame({
  fitnessStat,
  diffMult,
  onCancel,
  onFinish,
}: {
  fitnessStat: number;
  diffMult: number;
  onCancel: () => void;
  onFinish: (res: TrainingResult) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    timeLeft: 22,
    distance: 0,
    pace: 0,
    heartRate: 95,
    cramped: false,
  });

  const simRef = useRef({
    timeLeft: 22,
    distance: 0,
    pace: 35,
    heartRate: 95,
    lastStep: 'R' as 'L' | 'R',
    stridePhase: 0,
    crampedTimer: 0,
    finished: false,
  });

  const triggerStep = useCallback(
    (leg: 'L' | 'R' | 'ANY') => {
      const s = simRef.current;
      if (s.finished || s.crampedTimer > 0) return;

      const isAlternate = leg === 'ANY' || leg !== s.lastStep;
      s.lastStep = leg === 'ANY' ? (s.lastStep === 'L' ? 'R' : 'L') : leg;

      const boost = isAlternate ? 12 + fitnessStat * 0.04 : 4;
      s.pace = Math.min(100, s.pace + boost);
      s.heartRate = Math.min(198, s.heartRate + (isAlternate ? 4.2 : 6.5) * (0.92 + diffMult * 0.08));
      s.stridePhase += 1;
      tacticalAudio.playClick();
    },
    [diffMult, fitnessStat]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        triggerStep('L');
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        triggerStep('R');
      } else if (e.code === 'Space') {
        e.preventDefault();
        triggerStep('ANY');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerStep]);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = simRef.current;
      if (s.finished) return;

      s.timeLeft = Math.max(0, s.timeLeft - dt);

      if (s.crampedTimer > 0) {
        s.crampedTimer = Math.max(0, s.crampedTimer - dt);
        s.pace = Math.max(15, s.pace - dt * 45);
        s.heartRate = Math.max(105, s.heartRate - dt * 28);
      } else {
        // Natural deceleration & heart rate recovery
        s.pace = Math.max(15, s.pace - dt * 26);
        const recoveryRate = s.pace < 60 ? 22 : 10;
        s.heartRate = Math.max(88, s.heartRate - dt * recoveryRate);

        if (s.heartRate >= 194) {
          s.crampedTimer = 1.6;
          tacticalAudio.playMiss();
        }
      }

      // Distance gain scaled so optimal ~75-85 pace over 22s yields ~3000m
      const metersPerSec = 40 + s.pace * 1.25;
      s.distance += metersPerSec * dt;

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#141B15';
          ctx.fillRect(0, 0, w, h);

          // Track oval lanes
          ctx.fillStyle = '#7C2D12';
          ctx.fillRect(0, h - 76, w, 76);
          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, h - 52);
          ctx.lineTo(w, h - 52);
          ctx.stroke();

          // Scrolling distance poles every 100m
          const offsetPx = (s.distance * 2.5) % 140;
          ctx.fillStyle = '#CBD5E1';
          for (let x = 140 - offsetPx; x < w; x += 140) {
            ctx.fillRect(x, h - 102, 3, 26);
          }

          // Runner silhouette
          const bob = Math.sin(s.distance * 0.22) * 4;
          const rx = 100;
          const ry = h - 78 + bob;
          ctx.fillStyle = s.crampedTimer > 0 ? '#EF4444' : '#EAB308';
          ctx.beginPath();
          ctx.arc(rx, ry - 26, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#84A974';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rx, ry - 16);
          ctx.lineTo(rx - 4, ry);
          ctx.stroke();

          // Legs animation
          const legSwing = Math.sin(s.distance * 0.32) * 14;
          ctx.strokeStyle = '#D9D6CE';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(rx - 4, ry);
          ctx.lineTo(rx - 4 + legSwing, ry + 18);
          ctx.moveTo(rx - 4, ry);
          ctx.lineTo(rx - 4 - legSwing, ry + 18);
          ctx.stroke();
        }
      }

      setHud({
        timeLeft: Number(s.timeLeft.toFixed(1)),
        distance: Math.round(s.distance),
        pace: Math.round(s.pace),
        heartRate: Math.round(s.heartRate),
        cramped: s.crampedTimer > 0,
      });

      if (s.timeLeft <= 0 && !s.finished) {
        s.finished = true;
        const dist = Math.round(s.distance);
        const targetDist = Math.round(3050 * (0.94 + diffMult * 0.08));
        const score = Math.min(100, Math.max(20, Math.round((dist / targetDist) * 100)));
        onFinish({
          type: 'lari',
          score,
          grade: gradeFromScore(score),
          detailText: `Menempuh jarak ${dist} meter dalam simulasi Tes Cooper (Target ${targetDist}m).`,
        });
        return;
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [diffMult, onFinish]);

  return (
    <div className="space-y-4 rounded-lg border border-[#343E35] bg-[#161B17] p-5">
      <div className="flex items-center justify-between gap-4 border-b border-[#29312A] pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F3F1EB]">
            LARI 12 MENIT (TES COOPER)
          </h3>
          <p className="text-xs text-[#9CA69B]">
            Tekan bergantian A / D (atau tombol Kiri / Kanan). Jangan sampai detak jantung menyentuh 194 bpm!
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[#3D483E] px-3 py-1.5 text-xs text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
        >
          Batal
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
        {[
          { idx: 1, label: 'Babak 1 · Pacing Awal', active: hud.timeLeft > 14 },
          { idx: 2, label: 'Babak 2 · Tanjakan', active: hud.timeLeft <= 14 && hud.timeLeft > 6 },
          { idx: 3, label: 'Babak 3 · Kick Terakhir', active: hud.timeLeft <= 6 },
        ].map((p) => (
          <div
            key={p.idx}
            className={`rounded border px-2 py-1 text-center font-bold ${
              p.active
                ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#C99A2E]'
                : 'border-[#252D26] bg-[#111512] text-[#7A8479]'
            }`}
          >
            {p.label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Waktu</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#EAB308]">
            {hud.timeLeft.toFixed(1)}d
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Jarak Tempuh</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#F3F1EB]">
            {hud.distance} m
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Detak Jantung</div>
          <div
            className={`font-mono text-xl font-bold tabular-nums ${
              hud.cramped || hud.heartRate > 175 ? 'text-[#EF4444]' : 'text-[#22C55E]'
            }`}
          >
            {hud.heartRate} bpm
          </div>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={170}
        data-testid="cooper-canvas"
        className="w-full rounded-lg border border-[#2C352D]"
      />

      {hud.cramped && (
        <p className="text-center text-xs font-semibold text-[#EF4444]">
          Otot kaki kram! Tahan napas sejenak hingga detak jantung turun.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => triggerStep('L')}
          className="rounded-md bg-[#2A352B] py-3 text-sm font-bold text-[#F3F1EB] hover:bg-[#364437] active:scale-[0.98] cursor-pointer"
        >
          Langkah Kiri [A]
        </button>
        <button
          type="button"
          onClick={() => triggerStep('R')}
          className="rounded-md bg-[#C99A2E] py-3 text-sm font-bold text-[#111512] hover:bg-[#DFB244] active:scale-[0.98] cursor-pointer"
        >
          Langkah Kanan [D]
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. HALANG RINTANG TEMPUR (CANVAS OBSTACLE COURSE)                          */
/* -------------------------------------------------------------------------- */

interface ObstacleItem {
  x: number;
  kind: 'wall' | 'wire' | 'ration';
  hit: boolean;
}

function ObstacleCourseMiniGame({
  fitnessStat,
  diffMult,
  onCancel,
  onFinish,
}: {
  fitnessStat: number;
  diffMult: number;
  onCancel: () => void;
  onFinish: (res: TrainingResult) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({ timeLeft: 26, distance: 0, hits: 0 });

  const simRef = useRef({
    timeLeft: 26,
    distance: 0,
    speed: Math.round(255 * Math.sqrt(diffMult)) + fitnessStat * 0.55,
    playerY: 0, // 0 is ground, >0 is air
    playerVy: 0,
    crouching: false,
    stumbleTimer: 0,
    boostTimer: 0,
    hits: 0,
    spawnTimer: 0.7,
    obstacles: [
      { x: 420, kind: 'wall', hit: false },
      { x: 640, kind: 'wire', hit: false },
    ] as ObstacleItem[],
    finished: false,
  });

  const doJump = useCallback(() => {
    const s = simRef.current;
    if (s.playerY <= 1 && !s.finished) {
      s.playerVy = 490;
      s.crouching = false;
      tacticalAudio.playClick();
    }
  }, []);

  const setCrouch = useCallback((active: boolean) => {
    simRef.current.crouching = active;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        doJump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setCrouch(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        setCrouch(false);
      }
    };
    const onBlur = () => setCrouch(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [doJump, setCrouch]);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = simRef.current;
      if (s.finished) return;

      s.timeLeft = Math.max(0, s.timeLeft - dt);
      if (s.stumbleTimer > 0) s.stumbleTimer = Math.max(0, s.stumbleTimer - dt);
      if (s.boostTimer > 0) s.boostTimer = Math.max(0, s.boostTimer - dt);

      const curSpeed =
        s.stumbleTimer > 0 ? 115 : s.boostTimer > 0 ? s.speed * 1.25 : s.speed;
      s.distance += (curSpeed * dt) / 7.5;

      // Vertical physics
      if (s.playerY > 0 || s.playerVy > 0) {
        s.playerY += s.playerVy * dt;
        s.playerVy -= 1350 * dt;
        if (s.playerY <= 0) {
          s.playerY = 0;
          s.playerVy = 0;
        }
      }

      // Spawn obstacles
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const roll = Math.random();
        const kind: ObstacleItem['kind'] =
          roll < 0.45 ? 'wall' : roll < 0.85 ? 'wire' : 'ration';
        s.obstacles.push({ x: 590, kind, hit: false });
        s.spawnTimer = 1.05 + Math.random() * 0.7;
      }

      // Move & collide obstacles
      const playerX = 86;
      const playerH = s.crouching ? 22 : 44;
      const playerBottom = s.playerY;
      const playerTop = s.playerY + playerH;

      for (const obs of s.obstacles) {
        obs.x -= curSpeed * dt;
        if (!obs.hit && Math.abs(obs.x - playerX) < 22) {
          if (obs.kind === 'wall' && playerBottom < 28) {
            obs.hit = true;
            s.stumbleTimer = 0.65;
            s.hits += 1;
            tacticalAudio.playMiss();
          } else if (obs.kind === 'wire' && playerTop > 26) {
            obs.hit = true;
            s.stumbleTimer = 0.65;
            s.hits += 1;
            tacticalAudio.playMiss();
          } else if (obs.kind === 'ration') {
            obs.hit = true;
            s.boostTimer = 2.0;
            tacticalAudio.playHit(1.1);
          }
        }
      }
      s.obstacles = s.obstacles.filter((o) => o.x > -50);

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const groundY = h - 38;

          ctx.fillStyle = '#121814';
          ctx.fillRect(0, 0, w, h);

          // Ground
          ctx.fillStyle = '#3B3023';
          ctx.fillRect(0, groundY, w, 38);
          ctx.fillStyle = '#536252';
          ctx.fillRect(0, groundY, w, 3);

          // Draw Obstacles
          for (const obs of s.obstacles) {
            if (obs.kind === 'wall') {
              ctx.fillStyle = obs.hit ? '#7F1D1D' : '#92400E';
              ctx.fillRect(obs.x - 12, groundY - 34, 24, 34);
              ctx.strokeStyle = '#F59E0B';
              ctx.strokeRect(obs.x - 12, groundY - 34, 24, 34);
            } else if (obs.kind === 'wire') {
              ctx.strokeStyle = obs.hit ? '#EF4444' : '#94A3B8';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.rect(obs.x - 18, groundY - 58, 36, 28);
              ctx.stroke();
              // Barbed X
              ctx.beginPath();
              ctx.moveTo(obs.x - 18, groundY - 58);
              ctx.lineTo(obs.x + 18, groundY - 30);
              ctx.moveTo(obs.x + 18, groundY - 58);
              ctx.lineTo(obs.x - 18, groundY - 30);
              ctx.stroke();
            } else if (!obs.hit) {
              ctx.fillStyle = '#22C55E';
              ctx.beginPath();
              ctx.arc(obs.x, groundY - 22, 8, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Draw Player
          const pTopY = groundY - s.playerY - playerH;
          ctx.fillStyle = s.stumbleTimer > 0 ? '#EF4444' : s.boostTimer > 0 ? '#4ADE80' : '#C99A2E';
          ctx.fillRect(playerX - 11, pTopY + 10, 22, playerH - 10);
          ctx.fillStyle = '#E5E3DC';
          ctx.beginPath();
          ctx.arc(playerX, pTopY + 6, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      setHud({
        timeLeft: Number(s.timeLeft.toFixed(1)),
        distance: Math.round(s.distance),
        hits: s.hits,
      });

      if (s.timeLeft <= 0 && !s.finished) {
        s.finished = true;
        const dist = Math.round(s.distance);
        const targetDist = Math.round(880 * (0.94 + diffMult * 0.08));
        const penalty = s.hits * 5;
        const score = Math.min(100, Math.max(20, Math.round((dist / targetDist) * 100) - penalty));
        onFinish({
          type: 'halang_rintang',
          score,
          grade: gradeFromScore(score),
          detailText: `Menembus ${dist}m rintangan tempur dengan ${s.hits} benturan.`,
        });
        return;
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [diffMult, onFinish]);

  return (
    <div className="space-y-4 rounded-lg border border-[#343E35] bg-[#161B17] p-5">
      <div className="flex items-center justify-between gap-4 border-b border-[#29312A] pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F3F1EB]">
            HALANG RINTANG TEMPUR
          </h3>
          <p className="text-xs text-[#9CA69B]">
            Lompati tembok kayu [W / Spasi], merayap di bawah kawat duri [Tahan S / Bawah], ambil ransum hijau.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[#3D483E] px-3 py-1.5 text-xs text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
        >
          Batal
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
        {[
          { idx: 1, label: 'Babak 1 · Zona Tembok', active: hud.timeLeft > 17 },
          { idx: 2, label: 'Babak 2 · Kawat Duri', active: hud.timeLeft <= 17 && hud.timeLeft > 8 },
          { idx: 3, label: 'Babak 3 · Sprint Akhir', active: hud.timeLeft <= 8 },
        ].map((p) => (
          <div
            key={p.idx}
            className={`rounded border px-2 py-1 text-center font-bold ${
              p.active
                ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#C99A2E]'
                : 'border-[#252D26] bg-[#111512] text-[#7A8479]'
            }`}
          >
            {p.label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Waktu</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#EAB308]">
            {hud.timeLeft.toFixed(1)}d
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Jarak</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#F3F1EB]">
            {hud.distance} m
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Benturan</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#EF4444]">
            {hud.hits}
          </div>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={200}
        data-testid="obstacle-canvas"
        className="w-full rounded-lg border border-[#2C352D]"
      />

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onPointerDown={() => setCrouch(true)}
          onPointerUp={() => setCrouch(false)}
          onPointerLeave={() => setCrouch(false)}
          className="rounded-md bg-[#2A352B] py-3 text-sm font-bold text-[#F3F1EB] hover:bg-[#364437] cursor-pointer"
        >
          Merayap [Tahan S / ↓]
        </button>
        <button
          type="button"
          onClick={doJump}
          className="rounded-md bg-[#C99A2E] py-3 text-sm font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
        >
          Lompat [W / Spasi]
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. LAPANGAN TEMBAK PRESISI (CANVAS RIFLE RANGE)                            */
/* -------------------------------------------------------------------------- */

function ShootingRangeMiniGame({
  diffMult,
  onCancel,
  onFinish,
}: {
  diffMult: number;
  onCancel: () => void;
  onFinish: (res: TrainingResult) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hud, setHud] = useState({
    round: 1,
    totalPoints: 0,
    wind: Number((1.4 * diffMult).toFixed(1)),
    holdingBreath: false,
    lastHitMsg: 'Bidik lingkaran tengah & koreksi arah angin!',
  });

  const simRef = useRef({
    round: 1,
    maxRounds: 8,
    totalPoints: 0,
    wind: Number((1.4 * diffMult).toFixed(1)), // negative left, positive right
    targetX: 280,
    targetY: 115,
    targetDir: 1,
    aimX: 280,
    aimY: 115,
    holdingBreath: false,
    breathReserve: 100,
    swayT: 0,
    holes: [] as { x: number; y: number }[],
    finished: false,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') simRef.current.holdingBreath = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') simRef.current.holdingBreath = false;
    };
    const onBlur = () => {
      simRef.current.holdingBreath = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = simRef.current;
      if (s.finished) return;

      s.swayT += dt;
      if (s.holdingBreath && s.breathReserve > 0) {
        s.breathReserve = Math.max(0, s.breathReserve - dt * 55);
      } else {
        s.holdingBreath = false;
        s.breathReserve = Math.min(100, s.breathReserve + dt * 28);
      }

      // Move target on rounds >= 4
      if (s.round >= 4) {
        const speed = 55 + s.round * 12;
        s.targetX += s.targetDir * speed * dt;
        if (s.targetX > 460) {
          s.targetX = 460;
          s.targetDir = -1;
        } else if (s.targetX < 100) {
          s.targetX = 100;
          s.targetDir = 1;
        }
      }

      const swayAmp = (s.holdingBreath && s.breathReserve > 0 ? 5 : 22) * Math.sqrt(diffMult);
      const reticleX = s.aimX + Math.sin(s.swayT * 2.7) * swayAmp;
      const reticleY = s.aimY + Math.cos(s.swayT * 3.4) * (swayAmp * 0.75);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.fillStyle = '#18211A';
          ctx.fillRect(0, 0, w, h);

          // Range berm background
          ctx.fillStyle = '#2A3327';
          ctx.fillRect(0, 0, w, 65);

          // Target rings
          const rings = [
            { r: 44, fill: '#E5E3DC' },
            { r: 30, fill: '#334155' },
            { r: 17, fill: '#B91C1C' },
            { r: 7, fill: '#FACC15' },
          ];
          for (const ring of rings) {
            ctx.fillStyle = ring.fill;
            ctx.beginPath();
            ctx.arc(s.targetX, s.targetY, ring.r, 0, Math.PI * 2);
            ctx.fill();
          }

          // Bullet holes
          ctx.fillStyle = '#0B0D0B';
          for (const hole of s.holes) {
            ctx.beginPath();
            ctx.arc(hole.x, hole.y, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }

          // Crosshair reticle
          ctx.strokeStyle = s.holdingBreath ? '#4ADE80' : '#FACC15';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(reticleX, reticleY, 18, 0, Math.PI * 2);
          ctx.moveTo(reticleX - 26, reticleY);
          ctx.lineTo(reticleX + 26, reticleY);
          ctx.moveTo(reticleX, reticleY - 26);
          ctx.lineTo(reticleX, reticleY + 26);
          ctx.stroke();
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    simRef.current.aimX = (e.clientX - rect.left) * scaleX;
    simRef.current.aimY = (e.clientY - rect.top) * scaleY;
  };

  const handleFire = () => {
    const s = simRef.current;
    if (s.finished) return;

    tacticalAudio.playShot();

    const swayAmp = (s.holdingBreath && s.breathReserve > 0 ? 5 : 22) * Math.sqrt(diffMult);
    const impactX = s.aimX + Math.sin(s.swayT * 2.7) * swayAmp + s.wind * 7;
    const impactY = s.aimY + Math.cos(s.swayT * 3.4) * (swayAmp * 0.75);
    s.holes.push({ x: impactX, y: impactY });

    const dist = Math.hypot(impactX - s.targetX, impactY - s.targetY);
    let pts = 0;
    let msg = 'Meleset dari sasaran!';
    if (dist <= 9) {
      pts = 12.5;
      msg = 'TEPAT BULLSEYE! (+12.5 poin)';
    } else if (dist <= 20) {
      pts = 10;
      msg = 'Lingkaran Dalam! (+10 poin)';
    } else if (dist <= 32) {
      pts = 7;
      msg = 'Lingkaran Tengah (+7 poin)';
    } else if (dist <= 46) {
      pts = 4;
      msg = 'Tepi Sasaran (+4 poin)';
    }

    s.totalPoints += pts;

    if (s.round >= s.maxRounds) {
      s.finished = true;
      const finalScore = Math.min(100, Math.round(s.totalPoints));
      onFinish({
        type: 'menembak',
        score: finalScore,
        grade: gradeFromScore(finalScore),
        detailText: `Skor menembak ${finalScore}/100 dari 8 butir peluru tajam.`,
      });
      return;
    }

    s.round += 1;
    s.wind = Number(((Math.random() - 0.5) * 5.2 * diffMult).toFixed(1));
    s.holes = [];
    setHud({
      round: s.round,
      totalPoints: Math.round(s.totalPoints),
      wind: s.wind,
      holdingBreath: s.holdingBreath,
      lastHitMsg: msg,
    });
  };

  return (
    <div className="space-y-4 rounded-lg border border-[#343E35] bg-[#161B17] p-5">
      <div className="flex items-center justify-between gap-4 border-b border-[#29312A] pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F3F1EB]">
            LAPANGAN TEMBAK PRESISI 100M
          </h3>
          <p className="text-xs text-[#9CA69B]">
            Arahkan bidikan dengan kursor, tahan [Shift] atau tombol Napas untuk stabil, klik sasaran untuk menembak.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[#3D483E] px-3 py-1.5 text-xs text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
        >
          Batal
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
        {[
          { idx: 1, label: 'Babak 1 · Jarak Statis', active: hud.round <= 3 },
          { idx: 2, label: 'Babak 2 · Angin Lintas', active: hud.round >= 4 && hud.round <= 6 },
          { idx: 3, label: 'Babak 3 · Target Bergerak', active: hud.round >= 7 },
        ].map((p) => (
          <div
            key={p.idx}
            className={`rounded border px-2 py-1 text-center font-bold ${
              p.active
                ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#C99A2E]'
                : 'border-[#252D26] bg-[#111512] text-[#7A8479]'
            }`}
          >
            {p.label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Peluru</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#F3F1EB]">
            {hud.round} / 8
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Arah Angin</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#EAB308]">
            {hud.wind > 0 ? `→ +${hud.wind}` : hud.wind < 0 ? `← ${hud.wind}` : '0.0'} m/s
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Total Poin</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#4ADE80]">
            {hud.totalPoints}
          </div>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={560}
        height={230}
        data-testid="shooting-canvas"
        onMouseMove={handleMouseMove}
        onClick={handleFire}
        className="w-full cursor-crosshair rounded-lg border border-[#2C352D]"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-[#D6D3CB]">{hud.lastHitMsg}</p>
        <button
          type="button"
          onPointerDown={() => {
            simRef.current.holdingBreath = true;
          }}
          onPointerUp={() => {
            simRef.current.holdingBreath = false;
          }}
          onPointerLeave={() => {
            simRef.current.holdingBreath = false;
          }}
          className="rounded-md bg-[#2A352B] px-4 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#364437] cursor-pointer"
        >
          Tahan Napas [Shift]
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. BONGKAR PASANG SENJATA PINDAD SS2-V4 MINI-GAME                          */
/* -------------------------------------------------------------------------- */

const SS2_PARTS = [
  { id: 'laras', name: 'Laras & Pipa Gas', code: 'A1' },
  { id: 'bolt', name: 'Bolt & Carrier', code: 'B2' },
  { id: 'receiver', name: 'Rumah Peluru', code: 'C3' },
  { id: 'popor', name: 'Popor Lipat', code: 'D4' },
  { id: 'optik', name: 'Bidikan Optik', code: 'E5' },
  { id: 'magazen', name: 'Magazen & Pengaman', code: 'F6' },
] as const;

type PartId = (typeof SS2_PARTS)[number]['id'];

const DISASSEMBLE_ORDER: PartId[] = [
  'magazen',
  'optik',
  'popor',
  'receiver',
  'bolt',
  'laras',
];

const ASSEMBLE_ORDER: PartId[] = [
  'laras',
  'bolt',
  'receiver',
  'popor',
  'optik',
  'magazen',
];

function shuffleParts(parts: typeof SS2_PARTS[number][]) {
  const arr = [...parts];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function WeaponAssemblyMiniGame({
  diffMult,
  onCancel,
  onFinish,
}: {
  diffMult: number;
  onCancel: () => void;
  onFinish: (res: TrainingResult) => void;
}) {
  const [phase, setPhase] = useState<'bongkar' | 'rakit'>('bongkar');
  const [stepIdx, setStepIdx] = useState(0);
  const [penaltySec, setPenaltySec] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [feedback, setFeedback] = useState('Klik komponen sesuai urutan SOP pembongkaran.');
  const [trayParts, setTrayParts] = useState(() => shuffleParts([...SS2_PARTS]));

  const startRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!finishedRef.current) {
        setElapsedSec((Date.now() - startRef.current) / 1000);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, []);

  const sequence = phase === 'bongkar' ? DISASSEMBLE_ORDER : ASSEMBLE_ORDER;
  const targetPartId = sequence[stepIdx];
  const targetPart = SS2_PARTS.find((p) => p.id === targetPartId)!;
  const completedCount = (phase === 'rakit' ? 6 : 0) + stepIdx;

  const handlePickPart = (partId: PartId) => {
    if (finishedRef.current) return;

    if (partId === targetPartId) {
      tacticalAudio.playHit();
      const nextIdx = stepIdx + 1;

      if (nextIdx >= sequence.length) {
        if (phase === 'bongkar') {
          setPhase('rakit');
          setStepIdx(0);
          setTrayParts(shuffleParts([...SS2_PARTS]));
          setFeedback('Bongkar tuntas! Sekarang rakit kembali senapan mulai dari Laras & Pipa Gas.');
          return;
        }

        // Complete both rounds
        finishedRef.current = true;
        const rawSec = (Date.now() - startRef.current) / 1000;
        const effectiveSec = Number((rawSec + penaltySec).toFixed(1));
        const goldSec = Math.max(7.5, 11.5 - (diffMult - 1) * 5);
        let score = 45;
        if (effectiveSec <= goldSec) score = 98;
        else if (effectiveSec <= goldSec + 4) score = Math.round(96 - (effectiveSec - goldSec) * 3);
        else if (effectiveSec <= goldSec + 12) score = Math.round(84 - (effectiveSec - (goldSec + 4)) * 2.4);
        else score = Math.max(40, Math.round(64 - (effectiveSec - (goldSec + 12)) * 1.5));

        onFinish({
          type: 'senjata',
          score: Math.min(100, Math.max(40, score)),
          grade: gradeFromScore(score),
          detailText: `Bongkar-pasang SS2 selesai dalam ${effectiveSec} detik (${mistakes} kesalahan).`,
        });
        return;
      }

      setStepIdx(nextIdx);
      const upcoming = SS2_PARTS.find((p) => p.id === sequence[nextIdx])!;
      setFeedback(`Tepat! Selanjutnya: ${upcoming.name}.`);
    } else {
      tacticalAudio.playMiss();
      const pen = diffMult > 1.15 ? 2.0 : 1.5;
      setMistakes((m) => m + 1);
      setPenaltySec((p) => p + pen);
      setFeedback(`Salah urutan (+${pen.toFixed(1)}d penalti)! Target: ${targetPart.name}.`);
    }
  };

  const isPartDone = (id: PartId) => {
    const idx = sequence.indexOf(id);
    return idx >= 0 && idx < stepIdx;
  };

  const partActiveInBlueprint = (id: PartId) =>
    phase === 'bongkar' ? !isPartDone(id) : isPartDone(id);

  return (
    <div className="space-y-4 rounded-lg border border-[#343E35] bg-[#161B17] p-5">
      <div className="flex items-center justify-between gap-4 border-b border-[#29312A] pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F3F1EB]">
            BONGKAR PASANG SENJATA PINDAD SS2-V4
          </h3>
          <p className="text-xs text-[#9CA69B]">
            {phase === 'bongkar'
              ? 'Tahap 1/2: Bongkar komponen dari luar ke inti laras.'
              : 'Tahap 2/2: Rakit kembali komponen dari laras hingga pengaman.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[#3D483E] px-3 py-1.5 text-xs text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
        >
          Batal
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Progres SOP</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#F3F1EB]">
            {completedCount} / 12
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Waktu (+Penalti)</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#EAB308]">
            {(elapsedSec + penaltySec).toFixed(1)}d
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Salah Urut</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#EF4444]">
            {mistakes}x
          </div>
        </div>
      </div>

      {/* Tactical Rifle Schematic */}
      <div className="rounded-lg border border-[#2C352D] bg-[#111512] p-4">
        <svg
          viewBox="0 0 520 130"
          className="mx-auto h-28 w-full max-w-lg"
          role="img"
          aria-label="Skema Senapan Serbu SS2"
        >
          {/* Popor Lipat */}
          <path
            d="M25 48 L120 44 L120 72 L40 94 L22 94 Z"
            fill={partActiveInBlueprint('popor') ? '#4E5B45' : '#1E251F'}
            stroke={targetPartId === 'popor' ? '#EAB308' : '#3C473D'}
            strokeWidth="2"
          />
          {/* Receiver / Rumah Peluru */}
          <rect
            x="124"
            y="42"
            width="158"
            height="34"
            rx="3"
            fill={partActiveInBlueprint('receiver') ? '#56644D' : '#1E251F'}
            stroke={targetPartId === 'receiver' ? '#EAB308' : '#3C473D'}
            strokeWidth="2"
          />
          {/* Bolt & Carrier */}
          <rect
            x="162"
            y="49"
            width="74"
            height="12"
            rx="2"
            fill={partActiveInBlueprint('bolt') ? '#C99A2E' : '#252D26'}
            stroke={targetPartId === 'bolt' ? '#EAB308' : '#3C473D'}
            strokeWidth="1.5"
          />
          {/* Bidikan Optik */}
          <rect
            x="154"
            y="20"
            width="86"
            height="16"
            rx="3"
            fill={partActiveInBlueprint('optik') ? '#6E7D63' : '#1E251F'}
            stroke={targetPartId === 'optik' ? '#EAB308' : '#3C473D'}
            strokeWidth="2"
          />
          {/* Magazen & Pengaman */}
          <path
            d="M208 76 L246 76 L258 122 L218 122 Z"
            fill={partActiveInBlueprint('magazen') ? '#C99A2E' : '#1E251F'}
            stroke={targetPartId === 'magazen' ? '#EAB308' : '#3C473D'}
            strokeWidth="2"
          />
          {/* Laras & Pipa Gas */}
          <rect
            x="284"
            y="44"
            width="210"
            height="14"
            rx="2"
            fill={partActiveInBlueprint('laras') ? '#5B6A51' : '#1E251F'}
            stroke={targetPartId === 'laras' ? '#EAB308' : '#3C473D'}
            strokeWidth="2"
          />
        </svg>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#242C25] pt-2.5 text-xs">
          <span className="font-semibold text-[#EAB308]">
            Target Langkah {stepIdx + 1}/6: {targetPart.name}
          </span>
          <span className="text-[#9CA69B]">{feedback}</span>
        </div>
      </div>

      {/* Component Tray */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {trayParts.map((part) => {
          const done = isPartDone(part.id);
          return (
            <button
              key={part.id}
              type="button"
              data-part-id={part.id}
              disabled={done}
              onClick={() => handlePickPart(part.id)}
              className={`rounded-md border px-3 py-3 text-left transition-colors cursor-pointer ${
                done
                  ? 'border-[#253B29] bg-[#142217] text-[#4ADE80]/60 opacity-55 cursor-not-allowed'
                  : 'border-[#384439] bg-[#1D241E] text-[#F3F1EB] hover:border-[#C99A2E] hover:bg-[#273128]'
              }`}
            >
              <div className="font-mono text-[10px] text-[#C99A2E]">{part.code}</div>
              <div className="mt-0.5 text-xs font-bold">{part.name}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. RENANG DASAR MILITER (SWIMMING 50M RHYTHM & BREATHING MINI-GAME)        */
/* -------------------------------------------------------------------------- */

function SwimmingMiniGame({
  fitnessStat,
  diffMult,
  onCancel,
  onFinish,
}: {
  fitnessStat: number;
  diffMult: number;
  onCancel: () => void;
  onFinish: (res: TrainingResult) => void;
}) {
  const [timeLeft, setTimeLeft] = useState(18);
  const [distance, setDistance] = useState(0);
  const [oxygen, setOxygen] = useState(100);
  const [feedback, setFeedback] = useState('Kayuh bergantian Lengan Kiri [A] / Kanan [D] dan Ambil Napas [Spasi] saat oksigen menipis!');

  const simRef = useRef({
    timeLeft: 18,
    distance: 0,
    oxygen: 100,
    lastArm: 'R' as 'L' | 'R',
    finished: false,
  });

  const handleStroke = useCallback(
    (arm: 'L' | 'R') => {
      const s = simRef.current;
      if (s.finished) return;
      if (s.oxygen <= 8) {
        tacticalAudio.playMiss();
        setFeedback('Napas habis! Tekan Ambil Napas [Spasi] terlebih dahulu!');
        return;
      }
      const alternate = arm !== s.lastArm;
      s.lastArm = arm;
      const meterGain = (alternate ? 2.6 : 1.1) + fitnessStat * 0.012;
      s.distance = Math.min(50, s.distance + meterGain);
      s.oxygen = Math.max(0, s.oxygen - (alternate ? 6 : 10));
      setDistance(Number(s.distance.toFixed(1)));
      setOxygen(Math.round(s.oxygen));
      tacticalAudio.playClick();

      if (s.distance >= 50 && !s.finished) {
        s.finished = true;
        const timeBonus = Math.round(s.timeLeft * 2.5);
        const score = Math.min(100, Math.max(68, 72 + timeBonus));
        onFinish({
          type: 'renang',
          score,
          grade: gradeFromScore(score),
          detailText: `Menuntaskan lintasan renang 50m dengan sisa waktu ${s.timeLeft.toFixed(1)} detik.`,
        });
      }
    },
    [fitnessStat, onFinish]
  );

  const handleBreathe = useCallback(() => {
    const s = simRef.current;
    if (s.finished) return;
    s.oxygen = Math.min(100, s.oxygen + 36);
    setOxygen(Math.round(s.oxygen));
    setFeedback('Napas segar! Lanjutkan kayuhan cepat.');
    tacticalAudio.playHit(1.05);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStroke('L');
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight') {
        e.preventDefault();
        handleStroke('R');
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleBreathe();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBreathe, handleStroke]);

  useEffect(() => {
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = simRef.current;
      if (s.finished) return;

      s.timeLeft = Math.max(0, s.timeLeft - dt);
      s.oxygen = Math.max(0, s.oxygen - dt * (5.5 * diffMult));
      setTimeLeft(Number(s.timeLeft.toFixed(1)));
      setOxygen(Math.round(s.oxygen));

      if (s.timeLeft <= 0 && !s.finished) {
        s.finished = true;
        const pct = Math.round((s.distance / 50) * 90);
        const score = Math.min(95, Math.max(25, pct));
        onFinish({
          type: 'renang',
          score,
          grade: gradeFromScore(score),
          detailText: `Menempuh ${s.distance.toFixed(1)}m dari target lintasan renang 50m.`,
        });
        return;
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [diffMult, onFinish]);

  return (
    <div className="space-y-4 rounded-lg border border-[#343E35] bg-[#161B17] p-5">
      <div className="flex items-center justify-between gap-4 border-b border-[#29312A] pb-3">
        <div>
          <h3 className="font-display text-xl font-bold text-[#F3F1EB]">
            RENANG DASAR MILITER 50M
          </h3>
          <p className="text-xs text-[#9CA69B]">{feedback}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[#3D483E] px-3 py-1.5 text-xs text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
        >
          Batal
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Waktu</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#EAB308]">
            {timeLeft.toFixed(1)}d
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Jarak Kolam</div>
          <div className="font-mono text-xl font-bold tabular-nums text-[#F3F1EB]">
            {distance.toFixed(1)} / 50m
          </div>
        </div>
        <div className="rounded bg-[#111512] p-2.5">
          <div className="text-xs text-[#9CA69B]">Oksigen</div>
          <div
            className={`font-mono text-xl font-bold tabular-nums ${
              oxygen < 25 ? 'text-[#EF4444]' : 'text-[#38BDF8]'
            }`}
          >
            {oxygen}%
          </div>
        </div>
      </div>

      <div className="relative h-14 w-full overflow-hidden rounded-lg border border-[#244354] bg-[#0F2430]">
        <div
          className="absolute inset-y-0 left-0 bg-[#155E75]/60 transition-all"
          style={{ width: `${Math.min(100, (distance / 50) * 100)}%` }}
        />
        <div className="relative z-10 flex h-full items-center justify-between px-4 font-mono text-xs text-[#E0F2FE]">
          <span>Start 0m</span>
          <span className="font-bold text-[#FACC15]">Perenang ({Math.round((distance / 50) * 100)}%)</span>
          <span>Finish 50m</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => handleStroke('L')}
          className="rounded-md bg-[#2A352B] py-3 text-xs font-bold text-[#F3F1EB] hover:bg-[#364437] cursor-pointer"
        >
          Kayuh Kiri [A]
        </button>
        <button
          type="button"
          onClick={handleBreathe}
          className="rounded-md bg-[#0E7490] py-3 text-xs font-bold text-[#F3F1EB] hover:bg-[#0891B2] cursor-pointer"
        >
          Ambil Napas [Spasi]
        </button>
        <button
          type="button"
          onClick={() => handleStroke('R')}
          className="rounded-md bg-[#C99A2E] py-3 text-xs font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
        >
          Kayuh Kanan [D]
        </button>
      </div>
    </div>
  );
}
