import { Trophy, Trash2, Upload } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AMBITION_CATALOG_V34,
  DIFFICULTY_PROFILES,
  DOMICILE_REGIONS,
  STARTER_PRESETS_V34,
} from '../game/balancing';
import {
  computeBirthPreviewStats,
  formatIdr,
  INDONESIAN_CITIES,
  INDONESIAN_FAMILY_NAMES,
  INDONESIAN_FIRST_NAMES_F,
  INDONESIAN_FIRST_NAMES_M,
} from '../game/engine';
import {
  FAMILY_BACKGROUNDS,
  PHYSICAL_TRAIT_CATALOG,
  TALENT_CATALOG,
} from '../game/selection';
import type {
  DifficultyMode,
  DomicileRegionId,
  FamilyBackground,
  Gender,
  Matra,
  PhysicalTraitId,
  PlayerAmbitionId,
  SaveSlotMetadata,
  StarterPresetId,
  StartPrologMode,
  TalentId,
} from '../game/types';
import { GarudaCrestSvg } from './RankInsignia';

export interface StartNewOptions {
  firstName: string;
  familyName: string;
  gender: Gender;
  birthPlace: string;
  domicile: DomicileRegionId;
  background: FamilyBackground;
  talent: TalentId;
  physicalTrait: PhysicalTraitId;
  dreamMatra: Matra | 'BEBAS';
  startMode: StartPrologMode;
  difficulty: DifficultyMode;
  ironman?: boolean;
  starterPresetId?: StarterPresetId;
  ambitionId: PlayerAmbitionId;
}

interface TitleScreenProps {
  hasSavedRun: boolean;
  savedSummary: string | null;
  saveSlots?: (SaveSlotMetadata | null)[];
  hofCount: number;
  modalOpen: boolean;
  onStartNew: (opts: StartNewOptions) => void;
  onContinueSaved: () => void;
  onLoadFromSlot?: (slotId: number) => void;
  onImportJson?: (jsonText: string) => { ok: boolean; error?: string };
  onClearSaved: () => void;
  onOpenHallOfFame: () => void;
}

const VALID_DOMICILES = new Set<string>(Object.keys(DOMICILE_REGIONS));

export function TitleScreen({
  hasSavedRun,
  savedSummary,
  saveSlots = [],
  hofCount,
  modalOpen,
  onStartNew,
  onContinueSaved,
  onLoadFromSlot,
  onImportJson,
  onClearSaved,
  onOpenHallOfFame,
}: TitleScreenProps) {
  const [starterPresetId, setStarterPresetId] = useState<StarterPresetId | 'CUSTOM'>('CUSTOM');
  const [firstName, setFirstName] = useState('Satria');
  const [familyName, setFamilyName] = useState('Wijaya');
  const [gender, setGender] = useState<Gender>('L');
  const [birthPlace, setBirthPlace] = useState('Magelang');
  const [domicile, setDomicile] = useState<DomicileRegionId>('Magelang');
  const [background, setBackground] = useState<FamilyBackground>('PEKERJA');
  const [talent, setTalent] = useState<TalentId>('ATLETIS');
  const [physicalTrait, setPhysicalTrait] = useState<PhysicalTraitId>('POSTUR_PRIMA');
  const [dreamMatra, setDreamMatra] = useState<Matra | 'BEBAS'>('BEBAS');
  const [startMode, setStartMode] = useState<StartPrologMode>('FULL_0');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('REALISTIC');
  const [ironman, setIronman] = useState(false);
  const [showAdvancedSetup, setShowAdvancedSetup] = useState(false);
  const [ambitionId, setAmbitionId] = useState<PlayerAmbitionId>('PERWIRA_TINGGI');
  const [confirmClear, setConfirmClear] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const selectedPreset =
    starterPresetId === 'CUSTOM'
      ? null
      : STARTER_PRESETS_V34.find((p) => p.id === starterPresetId) ?? null;
  const selectedBg =
    FAMILY_BACKGROUNDS.find((b) => b.id === background) ?? FAMILY_BACKGROUNDS[1];
  const selectedTalent =
    TALENT_CATALOG.find((t) => t.id === talent) ?? TALENT_CATALOG[0];
  const selectedTrait =
    PHYSICAL_TRAIT_CATALOG.find((p) => p.id === physicalTrait) ??
    PHYSICAL_TRAIT_CATALOG[0];
  const previewStats = computeBirthPreviewStats(background, talent, physicalTrait);
  const difficultySpec = DIFFICULTY_PROFILES[difficulty === 'REGULER' ? 'REALISTIC' : difficulty];

  const applyStarterPreset = (presetChoice: StarterPresetId | 'CUSTOM') => {
    setStarterPresetId(presetChoice);
    if (presetChoice === 'CUSTOM') return;
    const spec = STARTER_PRESETS_V34.find((p) => p.id === presetChoice);
    if (!spec) return;
    setBackground(spec.background);
    setBirthPlace(spec.birthPlace);
    setDomicile(
      VALID_DOMICILES.has(spec.birthPlace) ? (spec.birthPlace as DomicileRegionId) : 'Magelang'
    );
    setDreamMatra(spec.dreamMatra);
    setTalent(spec.talent);
    setPhysicalTrait(spec.physicalTrait);
    setStartMode(spec.startMode);
    setAmbitionId(spec.defaultAmbition);
  };

  const randomizeAll = () => {
    const g: Gender = Math.random() < 0.72 ? 'L' : 'P';
    const firstPool = g === 'L' ? INDONESIAN_FIRST_NAMES_M : INDONESIAN_FIRST_NAMES_F;
    const fn = firstPool[Math.floor(Math.random() * firstPool.length)];
    const ln =
      INDONESIAN_FAMILY_NAMES[
        Math.floor(Math.random() * INDONESIAN_FAMILY_NAMES.length)
      ];
    const city =
      INDONESIAN_CITIES[Math.floor(Math.random() * INDONESIAN_CITIES.length)];
    const bg =
      FAMILY_BACKGROUNDS[Math.floor(Math.random() * FAMILY_BACKGROUNDS.length)].id;
    const tl = TALENT_CATALOG[Math.floor(Math.random() * TALENT_CATALOG.length)].id;
    const tr =
      PHYSICAL_TRAIT_CATALOG[
        Math.floor(Math.random() * PHYSICAL_TRAIT_CATALOG.length)
      ].id;
    const matras: (Matra | 'BEBAS')[] = ['BEBAS', 'AD', 'AL', 'AU'];
    const dm = matras[Math.floor(Math.random() * matras.length)];

    setStarterPresetId('CUSTOM');
    setGender(g);
    setFirstName(fn);
    setFamilyName(ln);
    setBirthPlace(city);
    setDomicile(VALID_DOMICILES.has(city) ? (city as DomicileRegionId) : 'Magelang');
    setBackground(bg);
    setTalent(tl);
    setPhysicalTrait(tr);
    setDreamMatra(dm);
  };

  const handleBegin = useCallback(() => {
    onStartNew({
      firstName: firstName.trim() || 'Satria',
      familyName: familyName.trim() || 'Wijaya',
      gender,
      birthPlace,
      domicile,
      background,
      talent,
      physicalTrait,
      dreamMatra,
      startMode,
      difficulty,
      ironman,
      starterPresetId: starterPresetId === 'CUSTOM' ? undefined : starterPresetId,
      ambitionId,
    });
  }, [
    onStartNew,
    firstName,
    familyName,
    gender,
    birthPlace,
    domicile,
    background,
    talent,
    physicalTrait,
    dreamMatra,
    startMode,
    difficulty,
    ironman,
    starterPresetId,
    ambitionId,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modalOpen) return;
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON' || tag === 'TEXTAREA' || targetEl?.isContentEditable) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleBegin();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBegin, modalOpen]);

  return (
    <main className="relative flex min-h-screen w-full flex-col justify-between overflow-x-hidden bg-[#111512]">
      {/* Key Art Backdrop */}
      <img
        src="/src/assets/images/title_tni_backdrop_1796214256028.jpg"
        alt="Ilustrasi Prajurit TNI Memandang Kepulauan Nusantara"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-right opacity-80"
      />
      {/* Left negative space scrim for crisp typography contrast */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#0E120F] via-[#0E120F]/90 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0E120F] via-transparent to-[#0E120F]/45" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-3 sm:px-10">
        <div className="max-w-2xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3.5">
              <GarudaCrestSvg className="h-10 w-10 shrink-0 sm:h-12 sm:w-12" />
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#C99A2E]">
                  Simulator Kehidupan Prajurit Indonesia
                </p>
                <h1 className="font-display text-2xl font-bold tracking-wide text-[#F3F1EB] sm:text-4xl">
                  SAPTAMARGA
                </h1>
              </div>
            </div>

            {hofCount > 0 && (
              <button
                type="button"
                onClick={onOpenHallOfFame}
                className="inline-flex items-center gap-1.5 rounded border border-[#3A453B] bg-[#161B17]/90 px-3 py-1.5 text-xs font-semibold text-[#C99A2E] hover:bg-[#1E251F] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Hall of Fame ({hofCount})</span>
              </button>
            )}
          </div>

          <p className="max-w-xl text-xs leading-snug text-[#D0CEC6]">
            Bentuk karakter dari usia 0 tahun, tempa fisik di 6 simulasi samapta,
            lalui seleksi bertahap Tamtama hingga Akademi TNI, kelola aset &amp;
            keluarga, serta wariskan dinasti lintas generasi.
          </p>

          {/* Complex Identity & Origin Dossier Setup */}
          <div className="space-y-2 rounded-lg border border-[#343E35] bg-[#161B17]/95 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
                {startMode === 'FAST_TRACK_18'
                  ? 'PROLOG CEPAT (USIA 18 TAHUN · SIAP SELEKSI TNI)'
                  : 'KUSTOMISASI KELAHIRAN & BAKAT AWAL (USIA 0 TAHUN)'}
              </h2>
              <button
                type="button"
                onClick={randomizeAll}
                className="text-xs font-medium text-[#C99A2E] hover:underline cursor-pointer"
              >
                Acak Profil
              </button>
            </div>

            {/* 10 Starter Presets & Difficulty Mode (v34) */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-[#C99A2E]">
                  Preset Awal Karakter (10 Latar Cerita)
                </span>
                <select
                  data-testid="starter-preset-selector"
                  value={starterPresetId}
                  onChange={(e) =>
                    applyStarterPreset(e.target.value as StarterPresetId | 'CUSTOM')
                  }
                  className="w-full rounded border border-[#364137] bg-[#101411] px-3 py-1.5 text-sm text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  <option value="CUSTOM">Kustom Penuh (Atur Sendiri)</option>
                  {STARTER_PRESETS_V34.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <span className="block text-[11px] leading-snug text-[#9CA69B]">
                  {selectedPreset
                    ? `${selectedPreset.tagline} · ${
                        selectedPreset.initialAgeOverride
                          ? `Mulai Usia ${selectedPreset.initialAgeOverride} Thn`
                          : 'Mulai Usia 0 Thn'
                      }`
                    : 'Susun latar belakang, bakat, domisili, dan cita-cita secara mandiri.'}
                </span>
              </label>

              <div className="space-y-1" data-testid="difficulty-selector">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-[11px] font-semibold text-[#C99A2E]">
                    Mode Kesulitan &amp; Realisme
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold text-[#FBBF24] cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="ironman-checkbox"
                      checked={ironman}
                      onChange={(e) => setIronman(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#D4AF37]"
                    />
                    <span>Ironman</span>
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['STORY', 'REALISTIC', 'HARDCORE'] as const).map(
                    (dMode) => {
                      const spec = DIFFICULTY_PROFILES[dMode];
                      const active = difficulty === dMode;
                      return (
                        <button
                          key={dMode}
                          type="button"
                          data-difficulty-option={dMode}
                          aria-pressed={active}
                          onClick={() => setDifficulty(dMode)}
                          className={`rounded border px-1.5 py-1.5 text-center font-mono text-[10px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[#C99A2E] bg-[#C99A2E] text-[#111512]'
                              : 'border-[#2E382F] bg-[#101411] text-[#B2BBB0] hover:border-[#C99A2E]/60'
                          }`}
                        >
                          {spec.label}
                        </button>
                      );
                    }
                  )}
                </div>
                <span className="block text-[11px] leading-snug text-[#9CA69B]">
                  {difficultySpec.shortDesc}{ironman ? ' (Ironman: 1 Slot Simpan)' : ''}
                </span>
              </div>
            </div>

            {/* Opsi Start Prolog: Mode Penuh vs Fast-Track 18 */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Pilih Mode Mulai">
              <button
                type="button"
                role="radio"
                aria-checked={startMode === 'FULL_0'}
                data-start-mode="FULL_0"
                onClick={() => {
                  setStarterPresetId('CUSTOM');
                  setStartMode('FULL_0');
                }}
                className={`rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                  startMode === 'FULL_0'
                    ? 'border-[#C99A2E] bg-[#C99A2E]/15 text-[#F3F1EB]'
                    : 'border-[#2E382F] bg-[#101411] text-[#9CA69B] hover:border-[#4A574B]'
                }`}
              >
                <div className="text-xs font-bold text-[#F3F1EB]">Usia 0 Tahun (Mode Penuh)</div>
                <div className="mt-0.5 text-[11px] leading-snug text-[#B2BBB0]">
                  Tumbuh dari balita, pilih jalur sekolah SMA, dan bentuk dinasti dari nol.
                </div>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={startMode === 'FAST_TRACK_18'}
                data-start-mode="FAST_TRACK_18"
                onClick={() => {
                  setStarterPresetId('CUSTOM');
                  setStartMode('FAST_TRACK_18');
                }}
                className={`rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                  startMode === 'FAST_TRACK_18'
                    ? 'border-[#C99A2E] bg-[#C99A2E]/15 text-[#F3F1EB]'
                    : 'border-[#2E382F] bg-[#101411] text-[#9CA69B] hover:border-[#4A574B]'
                }`}
              >
                <div className="text-xs font-bold text-[#C99A2E]">Usia 18 Tahun (Langsung Seleksi TNI)</div>
                <div className="mt-0.5 text-[11px] leading-snug text-[#B2BBB0]">
                  Lulusan SMA IPA berprestasi, Samapta &amp; kas siap tes militer di 3 menit pertama.
                </div>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] text-[#9CA69B]">Nama Depan</span>
                <input
                  type="text"
                  maxLength={18}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded border border-[#364137] bg-[#101411] px-3 py-1.5 text-sm text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#9CA69B]">Nama Keluarga / Marga</span>
                <input
                  type="text"
                  maxLength={18}
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  className="w-full rounded border border-[#364137] bg-[#101411] px-3 py-1.5 text-sm text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#9CA69B]">Jenis Kelamin</span>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender)}
                  className="w-full rounded border border-[#364137] bg-[#101411] px-3 py-1.5 text-sm text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  <option value="L">Laki-laki (Taruna / Prajurit)</option>
                  <option value="P">Perempuan (Kowad / Kowal / Wara)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-[#9CA69B]">Domisili &amp; Wilayah Awal (11 Wilayah)</span>
                <select
                  data-testid="domicile-selector"
                  value={domicile}
                  onChange={(e) => setDomicile(e.target.value as DomicileRegionId)}
                  className="w-full rounded border border-[#364137] bg-[#101411] px-3 py-1.5 text-sm text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  {Object.values(DOMICILE_REGIONS).map((reg) => (
                    <option key={reg.id} value={reg.id}>
                      {reg.label} · Biaya {reg.costOfLivingMult.toFixed(2)}x
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 sm:col-span-2">
                <span className="text-[11px] text-[#9CA69B]">Ambisi Hidup Utama</span>
                <select
                  data-testid="ambition-selector"
                  value={ambitionId}
                  onChange={(e) => setAmbitionId(e.target.value as PlayerAmbitionId)}
                  className="w-full rounded border border-[#364137] bg-[#101411] px-3 py-1.5 text-sm text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  {Object.values(AMBITION_CATALOG_V34).map((amb) => (
                    <option key={amb.id} value={amb.id}>
                      {amb.title} — {amb.desc}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <button
                type="button"
                data-testid="toggle-advanced-setup"
                onClick={() => setShowAdvancedSetup((p) => !p)}
                className="text-[11px] font-semibold text-[#C99A2E] hover:underline cursor-pointer"
              >
                {showAdvancedSetup
                  ? '▲ Sembunyikan Kustomisasi Latar, Bakat & Fisik'
                  : '▼ Kustomisasi Latar, Bakat & Fisik Lengkap'}
              </button>

              {showAdvancedSetup && (
                <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 rounded border border-[#283129] bg-[#101411] p-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#9CA69B]">Kota Kelahiran</span>
                    <select
                      value={birthPlace}
                      onChange={(e) => setBirthPlace(e.target.value)}
                      className="w-full rounded border border-[#364137] bg-[#161B17] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                    >
                      {INDONESIAN_CITIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#9CA69B]">Latar Belakang Keluarga</span>
                    <select
                      value={background}
                      onChange={(e) => setBackground(e.target.value as FamilyBackground)}
                      className="w-full rounded border border-[#364137] bg-[#161B17] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                    >
                      {FAMILY_BACKGROUNDS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <span className="block text-[10px] leading-snug text-[#9CA69B]">
                      Kas lahir Rp 0 · Uang saku SD {formatIdr(selectedBg.pocketMoneySdIdr)}/thn
                    </span>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#9CA69B]">Cita-Cita Matra</span>
                    <select
                      value={dreamMatra}
                      onChange={(e) => setDreamMatra(e.target.value as Matra | 'BEBAS')}
                      className="w-full rounded border border-[#364137] bg-[#161B17] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                    >
                      <option value="BEBAS">Fleksibel (Terbuka Semua Matra)</option>
                      <option value="AD">TNI Angkatan Darat</option>
                      <option value="AL">TNI Angkatan Laut</option>
                      <option value="AU">TNI Angkatan Udara</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] text-[#9CA69B]">Bakat Bawaan</span>
                    <select
                      value={talent}
                      onChange={(e) => setTalent(e.target.value as TalentId)}
                      className="w-full rounded border border-[#364137] bg-[#161B17] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                    >
                      {TALENT_CATALOG.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <span className="block text-[10px] leading-snug text-[#9CA69B]">
                      {selectedTalent.desc}
                    </span>
                  </label>

                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-[11px] text-[#9CA69B]">Ciri Fisik Utama</span>
                    <select
                      value={physicalTrait}
                      onChange={(e) => setPhysicalTrait(e.target.value as PhysicalTraitId)}
                      className="w-full rounded border border-[#364137] bg-[#161B17] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                    >
                      {PHYSICAL_TRAIT_CATALOG.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {p.desc}
                        </option>
                      ))}
                    </select>
                    <span className="block text-[10px] leading-snug text-[#9CA69B]">
                      {selectedTrait.desc}
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Live Birth / Prolog Stat Expectation Strip */}
            <div
              data-testid="birth-stat-preview"
              className="rounded border border-[#283129] bg-[#101411] px-3 py-2"
            >
              <div className="mb-1 text-[11px] font-medium text-[#9CA69B]">
                {selectedPreset
                  ? `Preset Aktif: ${selectedPreset.label} · ${difficultySpec.label}`
                  : startMode === 'FAST_TRACK_18'
                  ? 'Estimasi Atribut Usia 18 Tahun (Bonus SMA IPA + Latihan Samapta Awal ~60)'
                  : 'Estimasi Atribut Awal (berdasarkan latar, bakat & ciri fisik)'}
              </div>
              <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums sm:grid-cols-5">
                <div>
                  <span className="text-[#9CA69B]">Kes </span>
                  <span className="font-bold text-[#4ADE80]">
                    {Math.min(100, previewStats.health + (startMode === 'FAST_TRACK_18' ? 6 : 0))}
                  </span>
                </div>
                <div>
                  <span className="text-[#9CA69B]">Fis </span>
                  <span className="font-bold text-[#F3F1EB]">
                    {Math.min(100, previewStats.fitness + (startMode === 'FAST_TRACK_18' ? 28 : 0))}
                  </span>
                </div>
                <div>
                  <span className="text-[#9CA69B]">Dis </span>
                  <span className="font-bold text-[#F3F1EB]">
                    {Math.min(100, previewStats.discipline + (startMode === 'FAST_TRACK_18' ? 28 : 0))}
                  </span>
                </div>
                <div>
                  <span className="text-[#9CA69B]">Cer </span>
                  <span className="font-bold text-[#F3F1EB]">
                    {Math.min(100, previewStats.intellect + (startMode === 'FAST_TRACK_18' ? 28 : 0))}
                  </span>
                </div>
                <div>
                  <span className="text-[#9CA69B]">Men </span>
                  <span className="font-bold text-[#C99A2E]">
                    {Math.min(100, previewStats.mental + (startMode === 'FAST_TRACK_18' ? 8 : 0))}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
              <button
                type="button"
                data-start="true"
                onClick={handleBegin}
                className="flex-1 rounded-md bg-[#C99A2E] px-5 py-2.5 text-sm font-bold text-[#111512] transition-colors hover:bg-[#DFB244] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {startMode === 'FAST_TRACK_18' ? 'Mulai Seleksi TNI (Usia 18)' : 'Mulai Hidup Baru'}
              </button>

              {hasSavedRun && !confirmClear && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onContinueSaved}
                    className="rounded-md border border-[#49574A] bg-[#1E251F] px-4 py-2.5 text-sm font-semibold text-[#F3F1EB] transition-colors hover:bg-[#273128] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Lanjutkan{savedSummary ? ` (${savedSummary})` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    aria-label="Hapus Simpanan"
                    title="Hapus Simpanan"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#5B2323] bg-[#241313] text-[#FCA5A5] hover:bg-[#321919] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}

              {hasSavedRun && confirmClear && (
                <div className="flex items-center gap-2 rounded-md border border-[#7C2D2D] bg-[#241313] px-3 py-1.5 text-xs">
                  <span className="text-[#FCA5A5] whitespace-nowrap">Hapus simpanan?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearSaved();
                      setConfirmClear(false);
                    }}
                    className="rounded bg-[#B91C1C] px-2.5 py-1 font-bold text-[#F3F1EB] hover:bg-[#DC2626] cursor-pointer"
                  >
                    Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded border border-[#49574A] px-2 py-1 text-[#D6D3CB] hover:bg-[#1E251F] cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              )}

              {onImportJson && (
                <>
                  <button
                    type="button"
                    data-testid="title-import-json"
                    onClick={() => importInputRef.current?.click()}
                    title="Impor Simpanan JSON"
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#364137] bg-[#101411] px-3 py-2.5 text-xs font-semibold text-[#D4AF37] hover:border-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Impor JSON</span>
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        const txt = typeof reader.result === 'string' ? reader.result : '';
                        const res = onImportJson(txt);
                        if (!res.ok) {
                          setImportError(res.error ?? 'Berkas simpan JSON tidak valid.');
                        } else {
                          setImportError(null);
                        }
                      };
                      reader.readAsText(file);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </>
              )}
            </div>

            {importError && (
              <div className="rounded border border-[#991B1B] bg-[#241313] px-3 py-2 text-xs text-[#FCA5A5]">
                {importError}
              </div>
            )}

            {onLoadFromSlot && saveSlots.some(Boolean) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                <span className="font-mono text-[#9CA69B]">Slot Simpan:</span>
                {saveSlots.map((slot, idx) =>
                  slot ? (
                    <button
                      key={slot.slotId}
                      type="button"
                      onClick={() => onLoadFromSlot(slot.slotId)}
                      className="rounded border border-[#364137] bg-[#101411] px-2 py-1 font-mono text-[10px] text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
                    >
                      Slot {idx + 1}: {slot.fullName} ({slot.age}th)
                    </button>
                  ) : null
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Flat bottom hint */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-4 text-xs text-[#9CA69B] sm:px-10">
        Enter atau Spasi untuk Mulai · 6 Simulasi Latihan Fisik · Seleksi 3 Tahap · 22 Pangkat TNI · Regenerasi Keturunan
      </div>
    </main>
  );
}
