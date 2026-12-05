import { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Car,
  ChevronDown,
  ChevronUp,
  Compass,
  GitBranch,
  ShieldAlert,
  Sparkles,
  Target,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  DOMICILE_REGIONS,
  getLifeStageForAge,
  MACRO_CYCLE_SPECS,
} from '../game/balancing';
import {
  computeHouseholdExpenseDetails,
  computeMonthlyHouseholdBreakdown,
  computeNetWorth,
  computeWealthReconciliation,
} from '../game/economy';
import { formatIdr, getFullName } from '../game/engine';
import { getInvestmentHoldings, getTotalInvestments } from '../game/finance';
import { ensureInstitutionsForWorld } from '../game/institutions';
import { ensureLocationProfile } from '../game/nation';
import { getRankDef, getRankDisplayName, KORPS_BY_MATRA } from '../game/ranks';
import { computeDynastyScore } from '../game/retention';
import { ACHIEVEMENT_CATALOG } from '../game/selection';
import { computeZoneBubbles, resolvePlayerTransportMode } from '../game/worldMap';
import type {
  AncestorRecord,
  CharacterState,
  CharacterSubAttributes,
  TrainingType,
} from '../game/types';
import { DynamicPortrait } from './DynamicPortrait';
import { RankInsignia } from './RankInsignia';

interface CharacterDossierModalProps {
  character: CharacterState;
  ancestors?: AncestorRecord[];
  onClose: () => void;
}

type DossierTabId = 'profil' | 'analitik' | 'silsilah';
type AnalyticsSubTabId = 'finansial' | 'karier' | 'pribadi' | 'keluarga' | 'warisan';

const DRILL_LABELS: { key: TrainingType; label: string }[] = [
  { key: 'lari', label: 'Lari 12 Menit' },
  { key: 'pushup', label: 'Push-up & Pull-up' },
  { key: 'renang', label: 'Renang Militer' },
  { key: 'halang_rintang', label: 'Halang Rintang' },
  { key: 'menembak', label: 'Menembak Presisi' },
  { key: 'senjata', label: 'Bongkar Pasang Senjata' },
];

const SUB_ATTR_GROUPS: {
  title: string;
  fields: { key: keyof CharacterSubAttributes; label: string }[];
}[] = [
  {
    title: 'Fisik (6)',
    fields: [
      { key: 'strength', label: 'Kekuatan' },
      { key: 'stamina', label: 'Stamina' },
      { key: 'agility', label: 'Kelincahan' },
      { key: 'immunity', label: 'Imunitas' },
      { key: 'stressTolerance', label: 'Toleransi Stres' },
      { key: 'injuryRecovery', label: 'Pemulihan Cedera' },
    ],
  },
  {
    title: 'Kognitif (6)',
    fields: [
      { key: 'logic', label: 'Logika' },
      { key: 'memory', label: 'Daya Ingat' },
      { key: 'verbal', label: 'Verbal' },
      { key: 'focus', label: 'Fokus' },
      { key: 'learningSpeed', label: 'Kecepatan Belajar' },
      { key: 'strategicThinking', label: 'Berpikir Strategis' },
    ],
  },
  {
    title: 'Psikologis (6)',
    fields: [
      { key: 'emotionalStability', label: 'Stabilitas Emosi' },
      { key: 'resilience', label: 'Ketangguhan' },
      { key: 'confidence', label: 'Percaya Diri' },
      { key: 'empathy', label: 'Empati' },
      { key: 'impulseControl', label: 'Kontrol Impuls' },
      { key: 'burnout', label: 'Burnout (Kelelahan Kronis)' },
    ],
  },
  {
    title: 'Profesional (6)',
    fields: [
      { key: 'leadership', label: 'Kepemimpinan' },
      { key: 'tacticalSkill', label: 'Keahlian Taktis' },
      { key: 'adminSkill', label: 'Administrasi Staf' },
      { key: 'businessAcumen', label: 'Ketajaman Bisnis' },
      { key: 'financialLiteracy', label: 'Literasi Finansial' },
      { key: 'negotiation', label: 'Negosiasi' },
    ],
  },
  {
    title: 'Sosial (5)',
    fields: [
      { key: 'charisma', label: 'Karisma' },
      { key: 'persuasion', label: 'Persuasi' },
      { key: 'networking', label: 'Jejaring' },
      { key: 'familyHarmony', label: 'Keharmonisan Keluarga' },
      { key: 'publicCredibility', label: 'Kredibilitas Publik' },
    ],
  },
];

export function CharacterDossierModal({
  character,
  ancestors = [],
  onClose,
}: CharacterDossierModalProps) {
  const [activeTab, setActiveTab] = useState<DossierTabId>('profil');
  const [analyticsSubTab, setAnalyticsSubTab] = useState<AnalyticsSubTabId>('finansial');
  const [showSubAttrs, setShowSubAttrs] = useState(false);

  const rankTitle = getRankDisplayName(character.rankOrder, character.matra);
  const rankDef = getRankDef(character.rankOrder);
  const isSoldier = character.rankOrder >= 0 && character.track !== 'SIPIL';
  const isPrisoner = Boolean(character.prisonState);
  const transport = resolvePlayerTransportMode(character);
  const korpsName =
    character.matra && character.korps
      ? KORPS_BY_MATRA[character.matra]?.find((k) => k.id === character.korps)?.name ??
        character.korps
      : null;

  const npcs = character.npcs ?? [];
  const aliveFamilyCount = character.family.filter((m) => m.alive).length;
  const netWorthSummary = computeNetWorth(character);
  const totalEstate = netWorthSummary.netWorthIdr;
  const householdBreakdown = computeMonthlyHouseholdBreakdown(character);
  const holdings = getInvestmentHoldings(character);
  const totalInvestments = getTotalInvestments(holdings);
  const urgentZones = computeZoneBubbles(character, null).filter((z) => z.urgent).length;

  const subAttrs = character.subAttributes;
  const personalValues = character.personalValues;
  const ambition = character.ambition;
  const milRecord = character.militaryRecord;
  const civCareer = character.civilianCareer;
  const domicileLabel = character.domicile
    ? DOMICILE_REGIONS[character.domicile]?.label ?? character.domicile
    : character.birthPlace;
  const locProfile = ensureLocationProfile(character);
  const institutionsCount = ensureInstitutionsForWorld(character).length;
  const unreadMessagesCount = (character.personalMessages ?? []).filter((m) => !m.read).length;
  const wealthReconciliation = computeWealthReconciliation(character);
  const expenseDetails = computeHouseholdExpenseDetails(character);
  const lifeStage = getLifeStageForAge(character.age);
  const dynastyScoreLive = computeDynastyScore(character);
  const totalDynastyScore =
    dynastyScoreLive + ancestors.reduce((acc, a) => acc + (a.dynastyScore ?? 0), 0);

  const analytics = character.analyticsHistory ?? [];
  const ledger = [...(character.financialLedger ?? [])].reverse().slice(0, 40);
  const maxChartNetWorth = Math.max(
    1_000_000,
    ...analytics.map((pt) => Math.abs(pt.netWorthIdr))
  );
  const maxChartFlow = Math.max(
    1_000_000,
    ...analytics.map((pt) => Math.max(pt.annualIncomeIdr, pt.annualExpenseIdr))
  );

  const partner = character.family.find((f) => f.relation === 'Pasangan');
  const children = character.family.filter((f) => f.relation === 'Anak');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="character-dossier-title"
      data-testid="character-dossier-modal"
      className="fixed inset-0 z-[58] flex items-center justify-center bg-[#090B09]/85 p-3 sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-[#D4AF37]/50 bg-[#181A17] text-[#EAE5D9] shadow-2xl">
        {/* Header + Tabs */}
        <div className="border-b border-[#2C352D] bg-[#111311] px-5 pt-3.5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#D4AF37] uppercase">
                BERKAS IDENTITAS, ANALITIK &amp; REKAM JEJAK PERSONEL
              </div>
              <h2
                id="character-dossier-title"
                className="mt-0.5 font-display text-xl font-bold tracking-wide text-[#F3F1EB]"
              >
                DOSSIER KARAKTER: {getFullName(character).toUpperCase()}
              </h2>
            </div>
            <button
              type="button"
              data-testid="close-character-dossier"
              onClick={onClose}
              aria-label="Tutup Dossier Karakter"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#343E35] bg-[#1E211D] text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Bagian Dossier Karakter"
            className="mt-3 grid grid-cols-3 gap-1.5 rounded border border-[#2C352D] bg-[#161916] p-1"
          >
            {(
              [
                { id: 'profil', label: 'Profil & Atribut', icon: User },
                { id: 'analitik', label: `Analitik & Ledger (${ledger.length})`, icon: BarChart3 },
                { id: 'silsilah', label: `Silsilah & Warisan (${ancestors.length + 1} Gen)`, icon: GitBranch },
              ] as { id: DossierTabId; label: string; icon: typeof User }[]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-dossier-tab={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4AF37] text-[#111311]'
                      : 'text-[#9CA69B] hover:bg-[#1E211D] hover:text-[#EAE5D9]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="dossier-scroll flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {activeTab === 'profil' && (
            <>
              {/* Top Profile Card (Archive Paper Insert) */}
              <div className="grid grid-cols-1 gap-4 rounded-md border border-[#B8AE98] bg-[#EAE5D9] p-4 text-[#1C1C1A] md:grid-cols-[auto_1fr]">
                <div className="flex flex-col items-center gap-2">
                  <div className="relative h-28 w-28 overflow-hidden rounded-md border-2 border-[#1C1C1A] bg-[#141814] shadow-md">
                    <DynamicPortrait
                      gender={character.gender}
                      avatarConfig={character.avatarConfig}
                      age={character.age}
                      schoolTrack={character.schoolTrack}
                      isSoldier={isSoldier}
                      rankOrder={character.rankOrder}
                      matra={character.matra}
                      track={character.track}
                      korps={character.korps}
                      fatigue={character.fatigue}
                      health={character.stats.health}
                      mental={character.stats.mental}
                      isPrisoner={isPrisoner}
                      alive={character.alive}
                      size="lg"
                      className="h-full w-full border-0"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-[#3F463F]">
                    <RankInsignia rankOrder={character.rankOrder} matra={character.matra} size="sm" />
                    <span>Generasi {character.generation}</span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-[#B2A78F] pb-2">
                    <div>
                      <h3 className="font-display text-lg font-bold tracking-wide text-[#1C1C1A]">
                        {getFullName(character)}
                      </h3>
                      <p className="font-mono text-xs font-semibold text-[#4A5048]">
                        {rankTitle} · {civCareer ? `${civCareer.roleTitle} (${civCareer.companyName})` : character.appointment}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <div className="font-bold text-[#7C5B10]">Reputasi: {character.reputation}/100</div>
                      <div className="text-[11px] text-[#4A5048]">Poin Jasa: {character.meritPoints}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-3">
                    <div>
                      <span className="block font-mono text-[10px] text-[#5C645A]">Usia &amp; Domisili</span>
                      <span className="font-semibold">{character.age} Thn · {domicileLabel}</span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] text-[#5C645A]">Matra &amp; NRP</span>
                      <span className="font-semibold">
                        {character.matra ? `TNI ${character.matra}` : 'Sipil'}
                        {korpsName ? ` (${korpsName})` : ''}
                        {milRecord?.nrp ? ` · ${milRecord.nrp}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] text-[#5C645A]">Pendidikan</span>
                      <span className="font-semibold">{character.educationLevel}</span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] text-[#5C645A]">Bakat &amp; Kesulitan</span>
                      <span className="font-semibold">
                        {character.talent} · {character.difficulty ?? 'REALISTIC'}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] text-[#5C645A]">Moda Transportasi</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1B4332]">
                        <Car className="h-3.5 w-3.5" />
                        {transport.label}
                      </span>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] text-[#5C645A]">Kekayaan Bersih</span>
                      <span className="font-mono font-bold">{formatIdr(totalEstate)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[11px]">
                    <span className="rounded border border-[#A59A82] bg-[#DFD8C6] px-2 py-0.5">
                      Lama Dinas: {character.totalYearsServed} Thn
                    </span>
                    <span className="rounded border border-[#A59A82] bg-[#DFD8C6] px-2 py-0.5">
                      Misi Tuntas: {character.missionsCompleted}
                    </span>
                    <span className="rounded border border-[#A59A82] bg-[#DFD8C6] px-2 py-0.5">
                      Keluarga Aktif: {aliveFamilyCount} Jiwa
                    </span>
                    <span className="rounded border border-[#A59A82] bg-[#DFD8C6] px-2 py-0.5">
                      Era: {character.nationalWorld?.eraLabel ?? 'Masa Transisi'}
                    </span>
                    <span className="rounded border border-[#A59A82] bg-[#DFD8C6] px-2 py-0.5">
                      Lokasi: {locProfile.currentLocation} · Rumah: {locProfile.primaryResidence} · Kerja: {locProfile.workplaceRegion}
                    </span>
                    <span className="rounded border border-[#A59A82] bg-[#DFD8C6] px-2 py-0.5">
                      Institusi: {institutionsCount} · Pesan Baru: {unreadMessagesCount}
                    </span>
                    {urgentZones > 0 && (
                      <span className="rounded border border-[#92400E]/60 bg-[#FEF3C7] px-2 py-0.5 font-bold text-[#78350F]">
                        {urgentZones} Zona Siaga
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Active Ambition & Milestones */}
              {ambition && (
                <div
                  data-testid="dossier-ambition-card"
                  className="rounded-md border border-[#D4AF37]/45 bg-[#1E211D] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                      <Target className="h-4 w-4" />
                      <span>Ambisi Hidup: {ambition.title}</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#4ADE80]">
                      {ambition.completed ? `TUNTAS (Usia ${ambition.completedAtAge})` : `${ambition.progressPct}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#111311]">
                    <div
                      className="h-full bg-[#D4AF37] transition-all"
                      style={{ width: `${Math.min(100, ambition.progressPct)}%` }}
                    />
                  </div>
                  {ambition.milestonesDone.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {ambition.milestonesDone.map((m) => (
                        <span
                          key={m}
                          className="rounded border border-[#2A4B33] bg-[#142318] px-2 py-0.5 font-mono text-[10px] text-[#86EFAC]"
                        >
                          ✓ {m}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Grid: Core Stats & Samapta 6-Drill Breakdown */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                    <User className="h-4 w-4" />
                    <span>Kondisi &amp; Atribut Dasar</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {[
                      { label: 'Kesehatan', val: character.stats.health, color: 'bg-[#22C55E]' },
                      { label: 'Fisik', val: character.stats.fitness, color: 'bg-[#4ADE80]' },
                      { label: 'Disiplin', val: character.stats.discipline, color: 'bg-[#D4AF37]' },
                      { label: 'Kecerdasan', val: character.stats.intellect, color: 'bg-[#60A5FA]' },
                      { label: 'Mental', val: character.stats.mental, color: 'bg-[#FBBF24]' },
                      {
                        label: 'Kelelahan (Fatigue)',
                        val: Math.round(character.fatigue ?? 0),
                        color: (character.fatigue ?? 0) >= 70 ? 'bg-[#EF4444]' : 'bg-[#38BDF8]',
                      },
                    ].map((s) => (
                      <div key={s.label}>
                        <div className="mb-0.5 flex justify-between font-mono text-[11px]">
                          <span className="text-[#C8CFC6]">{s.label}</span>
                          <span className="font-bold tabular-nums text-[#F3F1EB]">{s.val}/100</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#111311]">
                          <div className={`h-full ${s.color}`} style={{ width: `${Math.min(100, s.val)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-[#2C352D] pt-2 text-[11px] text-[#9CA69B]">
                    Hak Jabatan Saat Ini: {rankDef.benefit.housing} · {rankDef.benefit.vehicle} · Subsidi RS {rankDef.benefit.medicalCoveragePct}%
                  </div>
                </div>

                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-xs font-bold text-[#D4AF37] uppercase">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4" />
                      <span>Rekam Samapta &amp; Kemahiran</span>
                    </span>
                    <span className="text-[#F3F1EB]">Total: {character.samaptaScore}/100</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {DRILL_LABELS.map((d) => {
                      const val = Math.round(character.samaptaBreakdown?.[d.key] ?? 0);
                      return (
                        <div key={d.key} className="rounded border border-[#2C352D] bg-[#141714] px-2.5 py-1.5">
                          <div className="text-[10px] text-[#9CA69B]">{d.label}</div>
                          <div className="font-mono text-xs font-bold text-[#D4AF37] tabular-nums">
                            {val}/100
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="border-t border-[#2C352D] pt-2 text-[11px] text-[#C8CFC6]">
                    <span className="font-semibold text-[#D4AF37]">Moda Transportasi:</span> {transport.desc}
                  </div>
                </div>
              </div>

              {/* 5 Personal Values + Expandable 29 Sub-Attributes */}
              {(personalValues || subAttrs) && (
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                      <Compass className="h-4 w-4" />
                      <span>5 Nilai Pribadi &amp; 29 Sub-Atribut Mendalam</span>
                    </div>
                    {subAttrs && (
                      <button
                        type="button"
                        data-testid="toggle-sub-attributes"
                        aria-expanded={showSubAttrs}
                        onClick={() => setShowSubAttrs((p) => !p)}
                        className="inline-flex items-center gap-1 rounded border border-[#343E35] bg-[#141714] px-2.5 py-1 font-mono text-[10px] font-bold text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer"
                      >
                        <span>{showSubAttrs ? 'Sembunyikan 29 Sub-Atribut' : 'Lihat 29 Sub-Atribut'}</span>
                        {showSubAttrs ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    )}
                  </div>

                  {personalValues && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      {[
                        { label: 'Integritas', val: personalValues.integrity },
                        { label: 'Ambisi', val: personalValues.ambition },
                        { label: 'Empati Sosial', val: personalValues.compassion },
                        { label: 'Keberanian Risiko', val: personalValues.riskAppetite },
                        { label: 'Tradisi Korps', val: personalValues.tradition },
                      ].map((pv) => (
                        <div key={pv.label} className="rounded border border-[#2C352D] bg-[#141714] px-2.5 py-2">
                          <div className="text-[10px] text-[#9CA69B]">{pv.label}</div>
                          <div className="font-mono text-xs font-bold text-[#F3F1EB]">{Math.round(pv.val)}/100</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {showSubAttrs && subAttrs && (
                    <div data-testid="sub-attributes-grid" className="grid grid-cols-1 gap-3 pt-1 md:grid-cols-2">
                      {SUB_ATTR_GROUPS.map((grp) => (
                        <div key={grp.title} className="rounded border border-[#2C352D] bg-[#141714] p-3 space-y-1.5">
                          <div className="font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                            {grp.title}
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                            {grp.fields.map((f) => {
                              const val = Math.round(subAttrs[f.key] ?? 0);
                              const isBurnout = f.key === 'burnout';
                              return (
                                <div key={f.key} className="flex items-center justify-between border-b border-[#222822] py-0.5">
                                  <span className="text-[#B2BBB0]">{f.label}</span>
                                  <span
                                    className={`font-mono font-bold ${
                                      isBurnout && val >= 65
                                        ? 'text-[#F87171]'
                                        : val >= 70
                                        ? 'text-[#4ADE80]'
                                        : 'text-[#EAE5D9]'
                                    }`}
                                  >
                                    {val}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Military Personnel Record */}
              {milRecord && (
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2">
                  <div className="flex items-center justify-between font-mono text-xs font-bold text-[#D4AF37] uppercase">
                    <span>Rekam Administrasi Personel TNI</span>
                    <span className="text-[#EAE5D9]">NRP: {milRecord.nrp}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Satuan Aktif</div>
                      <div className="font-semibold text-[#F3F1EB] truncate">{milRecord.currentUnit}</div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Rekomendasi Atasan</div>
                      <div className="font-mono font-bold text-[#4ADE80]">{milRecord.supervisorEndorsement}/100</div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Skor Dewan UKP</div>
                      <div className="font-mono font-bold text-[#D4AF37]">{milRecord.lastBoardScore || '-'}</div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Peringkat Kuota</div>
                      <div className="font-mono font-bold text-[#F3F1EB]">
                        {milRecord.lastBoardTotalCandidates > 0
                          ? `#${milRecord.lastBoardQuotaRank}/${milRecord.lastBoardTotalCandidates}`
                          : '-'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Medals, Traits & Legal/Service Record */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                    <Award className="h-4 w-4" />
                    <span>Tanda Jasa, Brevet &amp; Trait ({character.medals.length + character.certifications.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {character.medals.length === 0 && character.certifications.length === 0 && character.traits.length === 0 && (
                      <span className="text-xs text-[#9CA69B]">Belum memiliki tanda jasa atau brevet khusus.</span>
                    )}
                    {character.medals.map((m) => (
                      <span key={m} className="rounded border border-[#D4AF37]/60 bg-[#252216] px-2 py-0.5 text-[11px] font-semibold text-[#D4AF37]">
                        {m}
                      </span>
                    ))}
                    {character.certifications.map((c) => (
                      <span key={c} className="rounded border border-[#38BDF8]/50 bg-[#142029] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#7DD3FC]">
                        Brevet: {c}
                      </span>
                    ))}
                    {character.traits.map((t) => (
                      <span key={t} className="rounded border border-[#49574A] bg-[#141814] px-2 py-0.5 text-[10px] text-[#EAE5D9]">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                    <ShieldAlert className="h-4 w-4" />
                    <span>Catatan Hukum &amp; Disiplin</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Status SKCK</div>
                      <div className={character.skckClean ? 'font-bold text-[#4ADE80]' : 'font-bold text-[#F87171]'}>
                        {character.skckClean ? 'BERSIH' : 'TERCATAT'}
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Radar Intel (Heat)</div>
                      <div className={(character.heat ?? 0) >= 50 ? 'font-bold text-[#F87171]' : 'font-bold text-[#EAE5D9]'}>
                        {Math.round(character.heat ?? 0)}%
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Pelanggaran Dinas</div>
                      <div className="font-bold text-[#EAE5D9]">{character.serviceInfractions}x</div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Dana Gelap</div>
                      <div className="font-bold text-[#FBBF24]">{formatIdr(character.dirtyCashIdr ?? 0)}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* NPC Network Summary */}
              {npcs.length > 0 && (
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                    <Users className="h-4 w-4" />
                    <span>Jejaring Kontak &amp; Tokoh Masyarakat ({npcs.length})</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {npcs.map((npc) => {
                      const dims = npc.relationDimensions;
                      return (
                        <div key={npc.id} className="rounded border border-[#2C352D] bg-[#141714] p-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-[#F3F1EB] truncate">{npc.name}</span>
                            <span className="font-mono text-[10px] text-[#D4AF37]">{npc.role}</span>
                          </div>
                          <div className="text-[10px] text-[#9CA69B] truncate">{npc.careerStage}</div>
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span>Trust {Math.round(dims?.trust ?? npc.trust)}%</span>
                            <span>Hormat {Math.round(dims?.respect ?? 50)}%</span>
                            <span className={npc.alive ? 'text-[#4ADE80]' : 'text-[#F87171]'}>
                              {npc.alive ? `Usia ${npc.age}` : 'Wafat'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'analitik' && (
            <div data-testid="dossier-analytics-panel" className="space-y-4">
              {/* 5 Analytics Sub-Tabs */}
              <div
                role="tablist"
                aria-label="Kategori Analitik Kehidupan"
                className="grid grid-cols-2 gap-1 rounded border border-[#2C352D] bg-[#141714] p-1 sm:grid-cols-5"
              >
                {(
                  [
                    { id: 'finansial', label: 'Finansial & Ledger' },
                    { id: 'karier', label: 'Karier & Rival' },
                    { id: 'pribadi', label: 'Pribadi & Mental' },
                    { id: 'keluarga', label: 'Keluarga & Jejaring' },
                    { id: 'warisan', label: 'Warisan & Prestasi' },
                  ] as { id: AnalyticsSubTabId; label: string }[]
                ).map((sub) => {
                  const isSubActive = analyticsSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      role="tab"
                      aria-selected={isSubActive}
                      data-analytics-subtab={sub.id}
                      onClick={() => setAnalyticsSubTab(sub.id)}
                      className={`rounded px-2 py-1.5 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                        isSubActive
                          ? 'bg-[#D4AF37] text-[#111311]'
                          : 'text-[#9CA69B] hover:bg-[#1E211D] hover:text-[#EAE5D9]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>

              {analyticsSubTab === 'finansial' && (
                <>
                  {/* Financial Breakdown Summary */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-xs">
                    <div className="rounded border border-[#2C352D] bg-[#1E211D] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Kas + Cadangan</div>
                      <div className="font-bold text-[#4ADE80]">
                        {formatIdr(
                          character.cashIdr +
                            (character.householdFinance?.savingsIdr ?? 0) +
                            (character.householdFinance?.emergencyFundIdr ?? 0)
                        )}
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#1E211D] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Portofolio Investasi</div>
                      <div className="font-bold text-[#60A5FA]">{formatIdr(totalInvestments)}</div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#1E211D] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Aset Riil / Usaha</div>
                      <div className="font-bold text-[#D4AF37]">
                        {formatIdr(netWorthSummary.assetsValueIdr + netWorthSummary.businessCashIdr)}
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#1E211D] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Total Utang · Biaya/bln</div>
                      <div className="font-bold text-[#F87171]">
                        {formatIdr(netWorthSummary.debtIdr)} · {formatIdr(householdBreakdown.totalMonthlyExpenseIdr)}
                      </div>
                    </div>
                  </div>

                  {/* Portfolio Instruments Distribution */}
                  <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-3.5">
                    <div className="mb-2 font-mono text-[11px] font-bold text-[#D4AF37] uppercase">
                      Sebaran 7 Instrumen Investasi
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-[10px]">
                      {[
                        { label: 'Deposito', val: holdings.depositoIdr },
                        { label: 'Emas', val: holdings.emasIdr },
                        { label: 'SBN Ritel', val: holdings.sbnIdr },
                        { label: 'Reksa Dana', val: holdings.reksadanaIdr ?? 0 },
                        { label: 'Obligasi', val: holdings.obligasiIdr ?? 0 },
                        { label: 'Saham', val: holdings.sahamIdr ?? 0 },
                        { label: 'Aset Kripto', val: holdings.kriptoIdr ?? 0 },
                      ].map((inst) => (
                        <div key={inst.label} className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <div className="text-[#9CA69B]">{inst.label}</div>
                          <div className="font-bold text-[#EAE5D9]">{formatIdr(inst.val)}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* v35 Wealth Reconciliation & Household Expense Reconciliation */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div
                      data-testid="dossier-wealth-reconciliation"
                      className="rounded-md border border-[#2C352D] bg-[#1E211D] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between font-mono text-[11px] font-bold text-[#D4AF37] uppercase">
                        <span>Rekonsiliasi Kekayaan Bersih</span>
                        <span className="text-[#4ADE80]">
                          Selisih Audit: {formatIdr(wealthReconciliation.unexplainedDriftIdr)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Arus Masuk Gaji</span>
                          <div className="font-bold text-[#4ADE80]">+{formatIdr(wealthReconciliation.salaryInflowIdr)}</div>
                        </div>
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Arus Usaha / Modal</span>
                          <div className="font-bold text-[#D4AF37]">
                            +{formatIdr(wealthReconciliation.businessInflowIdr)} / -{formatIdr(wealthReconciliation.businessCapitalOutflowIdr)}
                          </div>
                        </div>
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Biaya Hidup &amp; Pajak</span>
                          <div className="font-bold text-[#F87171]">-{formatIdr(wealthReconciliation.livingAndTaxOutflowIdr)}</div>
                        </div>
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Aset, Investasi &amp; Kredit</span>
                          <div className="font-bold text-[#EAE5D9]">
                            {formatIdr(
                              wealthReconciliation.assetNetFlowIdr +
                                wealthReconciliation.investmentNetFlowIdr +
                                wealthReconciliation.loanNetFlowIdr
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      data-testid="dossier-expense-reconciliation"
                      className="rounded-md border border-[#2C352D] bg-[#1E211D] p-3.5 space-y-2"
                    >
                      <div className="font-mono text-[11px] font-bold text-[#D4AF37] uppercase">
                        Rekonsiliasi Biaya Hidup Rumah Tangga
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Baseline Dewasa / Bln</span>
                          <div className="font-bold text-[#EAE5D9]">{formatIdr(expenseDetails.adultBaselineMonthlyIdr)}</div>
                        </div>
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Estimasi Bersubsidi / Bln</span>
                          <div className="font-bold text-[#4ADE80]">{formatIdr(expenseDetails.estimatedMonthlyExpenseIdr)}</div>
                        </div>
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Terbayar MTD / Harian</span>
                          <div className="font-bold text-[#FBBF24]">
                            {formatIdr(expenseDetails.actualMonthToDateExpenseIdr)} ({formatIdr(expenseDetails.dailyExpenseIdr)}/hr)
                          </div>
                        </div>
                        <div className="rounded border border-[#2C352D] bg-[#141714] px-2 py-1.5">
                          <span className="text-[#9CA69B]">Sisa Kewajiban Bln Ini</span>
                          <div className="font-bold text-[#F87171]">{formatIdr(expenseDetails.remainingMonthlyObligationIdr)}</div>
                        </div>
                      </div>
                      <div className="text-[10px] text-[#9CA69B]">{expenseDetails.subsidyNote}</div>
                    </div>
                  </div>

                  {/* Historical Charts from real character.analyticsHistory */}
                  <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                        <BarChart3 className="h-4 w-4" />
                        <span>Grafik Historis Kekayaan Bersih &amp; Arus Kas Tahunan</span>
                      </div>
                      <span className="font-mono text-[10px] text-[#9CA69B]">
                        {analytics.length} Rekam Tahunan Tercatat
                      </span>
                    </div>

                    {analytics.length === 0 ? (
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-4 text-xs text-[#9CA69B]">
                        Belum ada snapshot tahunan. Jalankan waktu hingga ulang tahun berikutnya untuk merekam kurva kekayaan, kesehatan, dan pendapatan riil.
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="rounded border border-[#2C352D] bg-[#141714] p-3">
                            <div className="mb-2 text-[11px] font-semibold text-[#D4AF37]">
                              Kekayaan Bersih per Usia
                            </div>
                            <div className="flex h-28 items-end gap-1">
                              {analytics.slice(-16).map((pt, idx) => {
                                const hPct = Math.max(6, Math.round((Math.abs(pt.netWorthIdr) / maxChartNetWorth) * 100));
                                return (
                                  <div
                                    key={`${pt.year}_${pt.age}_${idx}`}
                                    title={`Usia ${pt.age}: ${formatIdr(pt.netWorthIdr)} (${MACRO_CYCLE_SPECS[pt.macroPhase]?.label ?? pt.macroPhase})`}
                                    className="flex flex-1 flex-col items-center gap-1"
                                  >
                                    <div className="flex h-20 w-full items-end">
                                      <div
                                        className={`w-full rounded-t-[2px] ${pt.netWorthIdr >= 0 ? 'bg-[#D4AF37]' : 'bg-[#EF4444]'}`}
                                        style={{ height: `${hPct}%` }}
                                      />
                                    </div>
                                    <span className="font-mono text-[9px] text-[#8E988D]">{pt.age}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          <div className="rounded border border-[#2C352D] bg-[#141714] p-3">
                            <div className="mb-2 text-[11px] font-semibold text-[#F3F1EB]">
                              Pemasukan vs Pengeluaran Tahunan
                            </div>
                            <div className="flex h-28 items-end gap-1">
                              {analytics.slice(-16).map((pt, idx) => {
                                const incPct = Math.max(5, Math.round((pt.annualIncomeIdr / maxChartFlow) * 100));
                                const expPct = Math.max(5, Math.round((pt.annualExpenseIdr / maxChartFlow) * 100));
                                return (
                                  <div
                                    key={`flow_${pt.year}_${pt.age}_${idx}`}
                                    title={`Usia ${pt.age}: +${formatIdr(pt.annualIncomeIdr)} / -${formatIdr(pt.annualExpenseIdr)}`}
                                    className="flex flex-1 flex-col items-center gap-1"
                                  >
                                    <div className="flex h-20 w-full items-end justify-center gap-0.5">
                                      <div className="w-1.5 rounded-t-[1px] bg-[#4ADE80]" style={{ height: `${incPct}%` }} />
                                      <div className="w-1.5 rounded-t-[1px] bg-[#F87171]" style={{ height: `${expPct}%` }} />
                                    </div>
                                    <span className="font-mono text-[9px] text-[#8E988D]">{pt.age}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="overflow-x-auto rounded border border-[#2C352D] bg-[#141714]">
                          <table className="w-full text-left font-mono text-[11px]">
                            <thead className="border-b border-[#2C352D] bg-[#111311] text-[10px] text-[#9CA69B]">
                              <tr>
                                <th className="px-2.5 py-1.5">Usia</th>
                                <th className="px-2.5 py-1.5">Status Karier</th>
                                <th className="px-2.5 py-1.5">Kekayaan Bersih</th>
                                <th className="px-2.5 py-1.5">Burnout</th>
                                <th className="px-2.5 py-1.5">Makro</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#222822]">
                              {[...analytics].reverse().slice(0, 10).map((pt, idx) => (
                                <tr key={`row_${pt.year}_${pt.age}_${idx}`}>
                                  <td className="px-2.5 py-1.5 font-bold text-[#D4AF37]">{pt.age} Thn</td>
                                  <td className="px-2.5 py-1.5 text-[#EAE5D9] truncate max-w-[180px]">{pt.careerLabel}</td>
                                  <td className="px-2.5 py-1.5 text-[#4ADE80]">{formatIdr(pt.netWorthIdr)}</td>
                                  <td className="px-2.5 py-1.5 text-[#FBBF24]">{pt.burnout}%</td>
                                  <td className="px-2.5 py-1.5 text-[#9CA69B]">{pt.macroPhase}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Double-Entry Financial Ledger */}
                  <div
                    data-testid="double-entry-ledger"
                    className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                        <BookOpen className="h-4 w-4" />
                        <span>Buku Besar Akuntansi Ganda (Financial Ledger)</span>
                      </div>
                      <span className="font-mono text-[10px] text-[#9CA69B]">
                        Menampilkan {ledger.length} transaksi terbaru
                      </span>
                    </div>

                    {ledger.length === 0 ? (
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-4 text-xs text-[#9CA69B]">
                        Belum ada transaksi tercatat di buku besar. Transaksi gaji, biaya hidup, pajak, investasi, dan usaha akan tercatat atomik di sini.
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded border border-[#2C352D] bg-[#141714]">
                        <table className="w-full text-left font-mono text-[11px]">
                          <thead className="border-b border-[#2C352D] bg-[#111311] text-[10px] text-[#9CA69B]">
                            <tr>
                              <th className="px-2.5 py-1.5">Tanggal</th>
                              <th className="px-2.5 py-1.5">Kategori</th>
                              <th className="px-2.5 py-1.5">Alur Akun</th>
                              <th className="px-2.5 py-1.5 text-right">Nominal</th>
                              <th className="px-2.5 py-1.5 text-right">Saldo Kas</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#222822]">
                            {ledger.map((tx) => {
                              const isOutflow = tx.afterCashIdr < tx.beforeCashIdr;
                              return (
                                <tr key={tx.id}>
                                  <td className="px-2.5 py-1.5 whitespace-nowrap text-[#9CA69B]">{tx.dateLabel}</td>
                                  <td className="px-2.5 py-1.5 font-bold text-[#D4AF37]">{tx.category}</td>
                                  <td className="px-2.5 py-1.5 text-[#EAE5D9]">
                                    <div>{tx.note}</div>
                                    <div className="text-[9px] text-[#8E988D]">
                                      {tx.fromAccount} → {tx.toAccount}
                                    </div>
                                  </td>
                                  <td
                                    className={`px-2.5 py-1.5 text-right font-bold whitespace-nowrap ${
                                      isOutflow ? 'text-[#F87171]' : 'text-[#4ADE80]'
                                    }`}
                                  >
                                    {isOutflow ? '-' : '+'}
                                    {formatIdr(tx.amountIdr)}
                                  </td>
                                  <td className="px-2.5 py-1.5 text-right text-[#F3F1EB] whitespace-nowrap">
                                    {formatIdr(tx.afterCashIdr)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}

              {analyticsSubTab === 'karier' && (
                <div className="space-y-3">
                  <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                    <div className="font-mono text-xs font-bold text-[#D4AF37] uppercase">
                      Ringkasan Rekam Karier &amp; Dewan Kenaikan Pangkat
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Jalur &amp; Pangkat</div>
                        <div className="font-bold text-[#F3F1EB]">{rankTitle}</div>
                      </div>
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Masa Dinas / Gagal Seleksi</div>
                        <div className="font-mono font-bold text-[#D4AF37]">
                          {character.totalYearsServed} thn · {character.failedEnlistmentCount}x gagal
                        </div>
                      </div>
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Skor Dewan UKP Terakhir</div>
                        <div className="font-mono font-bold text-[#4ADE80]">
                          {milRecord?.lastBoardScore ? `${milRecord.lastBoardScore}/100` : 'Belum Sidang'}
                        </div>
                      </div>
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Peringkat Kuota / PHK</div>
                        <div className="font-mono font-bold text-[#EAE5D9]">
                          {milRecord && milRecord.lastBoardTotalCandidates > 0
                            ? `#${milRecord.lastBoardQuotaRank}/${milRecord.lastBoardTotalCandidates}`
                            : `${civCareer?.layoffCount ?? 0}x PHK`}
                        </div>
                      </div>
                    </div>

                    {civCareer && civCareer.careerHistory.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-mono text-[10px] font-bold text-[#9CA69B] uppercase">
                          Riwayat Karier Sipil
                        </div>
                        <div className="space-y-1">
                          {civCareer.careerHistory.slice(-6).reverse().map((h, i) => (
                            <div
                              key={`${h.year}_${i}`}
                              className="flex items-center justify-between rounded border border-[#2C352D] bg-[#141714] px-3 py-1.5 text-[11px]"
                            >
                              <span className="text-[#F3F1EB]">
                                {h.year} · {h.roleTitle} ({h.employer})
                              </span>
                              <span className="font-mono text-[#D4AF37]">{h.outcome}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {(character.rivals?.length ?? 0) > 0 && (
                    <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-2">
                      <div className="font-mono text-xs font-bold text-[#D4AF37] uppercase">
                        Komparasi Rekan Seangkatan (Batch Rivals)
                      </div>
                      <div className="space-y-1.5">
                        {[...(character.rivals ?? [])]
                          .sort((a, b) => b.rankOrder - a.rankOrder)
                          .map((r) => (
                            <div
                              key={r.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2C352D] bg-[#141714] px-3 py-2 text-xs"
                            >
                              <div>
                                <div className="font-bold text-[#F3F1EB]">{r.name}</div>
                                <div className="text-[10px] text-[#9CA69B]">
                                  {r.originCity} · TNI {r.matra} · Sifat {r.personality}
                                </div>
                              </div>
                              <div className="text-right font-mono text-[11px]">
                                <div className="text-[#D4AF37]">
                                  {getRankDisplayName(r.rankOrder, r.matra)}
                                </div>
                                <div className="text-[#4ADE80]">
                                  Samapta {r.samaptaScore} · {r.medalsCount} Medali
                                </div>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {analyticsSubTab === 'pribadi' && (
                <div className="space-y-3">
                  <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono text-xs font-bold text-[#D4AF37] uppercase">
                        Tahap Hidup &amp; Kesehatan Kognitif
                      </div>
                      <span className="font-mono text-[11px] text-[#EAE5D9]">
                        {lifeStage.label} · Domisili {domicileLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-xs">
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Burnout Kronis</div>
                        <div className="font-bold text-[#FBBF24]">
                          {Math.round(subAttrs?.burnout ?? 0)}/100
                        </div>
                      </div>
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Toleransi Stres</div>
                        <div className="font-bold text-[#4ADE80]">
                          {Math.round(subAttrs?.stressTolerance ?? 60)}/100
                        </div>
                      </div>
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Literasi Finansial</div>
                        <div className="font-bold text-[#60A5FA]">
                          {Math.round(subAttrs?.financialLiteracy ?? 45)}/100
                        </div>
                      </div>
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                        <div className="text-[10px] text-[#9CA69B]">Kepemimpinan</div>
                        <div className="font-bold text-[#D4AF37]">
                          {Math.round(subAttrs?.leadership ?? 45)}/100
                        </div>
                      </div>
                    </div>

                    {analytics.length > 0 && (
                      <div className="rounded border border-[#2C352D] bg-[#141714] p-3">
                        <div className="mb-2 text-[11px] font-semibold text-[#F3F1EB]">
                          Kurva Kesehatan &amp; Burnout Historis
                        </div>
                        <div className="flex h-24 items-end gap-1">
                          {analytics.slice(-16).map((pt, idx) => (
                            <div
                              key={`pers_${pt.year}_${pt.age}_${idx}`}
                              title={`Usia ${pt.age}: Kes ${pt.health} / Burnout ${pt.burnout}%`}
                              className="flex flex-1 flex-col items-center gap-1"
                            >
                              <div className="flex h-16 w-full items-end justify-center gap-0.5">
                                <div className="w-1.5 rounded-t-[1px] bg-[#22C55E]" style={{ height: `${Math.max(5, pt.health)}%` }} />
                                <div className="w-1.5 rounded-t-[1px] bg-[#F59E0B]" style={{ height: `${Math.max(5, pt.burnout)}%` }} />
                              </div>
                              <span className="font-mono text-[9px] text-[#8E988D]">{pt.age}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {analyticsSubTab === 'keluarga' && (
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-xs font-bold text-[#D4AF37] uppercase">
                      Analitik Keluarga &amp; Jejaring Sosial
                    </div>
                    <span className="font-mono text-[10px] text-[#EAE5D9]">
                      Gaya Asuh: {character.parentingStyle ?? 'DEMOKRATIS'} · Cerai: {character.divorceCount ?? 0}x
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 font-mono text-xs">
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Keharmonisan Rumah Tangga</div>
                      <div className="font-bold text-[#4ADE80]">
                        {Math.round(subAttrs?.familyHarmony ?? 75)}/100
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Kredibilitas Publik</div>
                      <div className="font-bold text-[#60A5FA]">
                        {Math.round(subAttrs?.publicCredibility ?? character.reputation)}/100
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Kontak NPC Aktif</div>
                      <div className="font-bold text-[#D4AF37]">
                        {npcs.filter((n) => n.alive).length} / {npcs.length}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {character.family.map((m) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2C352D] bg-[#141714] px-3 py-1.5 text-xs"
                      >
                        <span>
                          <strong className="text-[#F3F1EB]">{m.name}</strong> ({m.relation} · {m.age}th · {m.occupation})
                        </span>
                        <span className="font-mono text-[10px] text-[#4ADE80]">
                          Kedekatan {m.closeness}% · {m.alive ? 'Hidup' : 'Wafat'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {analyticsSubTab === 'warisan' && (
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono text-xs font-bold text-[#D4AF37] uppercase">
                      Warisan Dinasti, Prestasi &amp; Puncak Pengabdian
                    </div>
                    <span className="font-mono text-xs font-bold text-[#4ADE80]">
                      Skor Dinasti Total: {totalDynastyScore}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 font-mono text-xs">
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Puncak Pangkat</div>
                      <div className="font-bold text-[#D4AF37]">
                        {getRankDisplayName(character.peakRankOrder, character.matra)}
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Medali &amp; Brevet</div>
                      <div className="font-bold text-[#EAE5D9]">
                        {character.medals.length} / {character.certifications.length}
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Generasi Dinasti</div>
                      <div className="font-bold text-[#4ADE80]">
                        Gen-{character.generation} ({ancestors.length} leluhur)
                      </div>
                    </div>
                    <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                      <div className="text-[10px] text-[#9CA69B]">Ambisi Hidup</div>
                      <div className="font-bold text-[#FBBF24]">
                        {ambition ? `${ambition.progressPct}%` : 'Belum dipilih'}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-mono text-[10px] font-bold text-[#9CA69B] uppercase">
                      Pencapaian Terbuka ({character.achievements.length}/{ACHIEVEMENT_CATALOG.length})
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {ACHIEVEMENT_CATALOG.map((ach) => {
                        const unlocked = character.achievements.includes(ach.id);
                        return (
                          <div
                            key={ach.id}
                            className={`rounded border px-2.5 py-1.5 text-[11px] ${
                              unlocked
                                ? 'border-[#D4AF37]/60 bg-[#212015] text-[#F3F1EB]'
                                : 'border-[#252B25] bg-[#141714] text-[#788277]'
                            }`}
                          >
                            <div className="font-bold">
                              {unlocked ? '★ ' : '○ '}
                              {ach.title}
                            </div>
                            <div className="text-[10px] opacity-85">{ach.desc}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'silsilah' && (
            <div data-testid="dossier-dynasty-tree" className="space-y-4">
              <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#D4AF37] uppercase">
                    <GitBranch className="h-4 w-4" />
                    <span>Pohon Silsilah &amp; Estafet Dinasti</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#9CA69B]">
                    Gaya Asuh: {character.parentingStyle ?? 'DEMOKRATIS'}
                  </span>
                </div>

                {/* Ancestors chain */}
                {ancestors.length > 0 && (
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] font-bold text-[#9CA69B] uppercase">
                      Leluhur &amp; Pendahulu Dinasti
                    </div>
                    {[...ancestors].reverse().map((anc, ancIdx) => (
                      <div
                        key={`anc_${anc.generation}_${anc.fullName}_${ancIdx}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2C352D] bg-[#141714] p-3 text-xs"
                      >
                        <div>
                          <div className="font-mono text-[10px] text-[#D4AF37]">
                            Generasi {anc.generation} · {anc.peakRankName}
                          </div>
                          <div className="font-bold text-[#F3F1EB]">{anc.fullName}</div>
                          <div className="text-[11px] text-[#9CA69B]">
                            Wafat usia {anc.ageAtDeath} thn ({anc.causeOfDeath})
                            {anc.ambitionCompleted ? ` · Ambisi: ${anc.ambitionCompleted}` : ''}
                          </div>
                        </div>
                        <div className="text-right font-mono text-[11px]">
                          <div className="text-[#4ADE80]">Warisan {formatIdr(anc.finalCashIdr)}</div>
                          {anc.dynastyScore !== undefined && (
                            <div className="text-[#D4AF37]">Skor Dinasti: {anc.dynastyScore}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Active Character Node */}
                <div className="rounded-md border-2 border-[#D4AF37] bg-[#1A1D16] p-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                        Generasi Aktif ke-{character.generation}
                      </div>
                      <div className="font-display text-base font-bold text-[#F3F1EB]">
                        {getFullName(character)}
                      </div>
                      <div className="text-[11px] text-[#C8CFC6]">
                        {rankTitle} · {civCareer ? civCareer.roleTitle : character.appointment} ·{' '}
                        {character.alive ? `Usia ${character.age} Thn` : `Wafat (${character.causeOfDeath})`}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px]">
                      <div className="text-[#4ADE80]">Kekayaan: {formatIdr(totalEstate)}</div>
                      {character.custodyStatus && (
                        <div className="text-[#FBBF24]">Hak Asuh: {character.custodyStatus}</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Partner & Heirs */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded border border-[#2C352D] bg-[#141714] p-3 text-xs space-y-1">
                    <div className="font-mono text-[10px] font-bold text-[#9CA69B] uppercase">
                      Pasangan
                    </div>
                    {partner ? (
                      <>
                        <div className="font-bold text-[#F3F1EB]">{partner.name}</div>
                        <div className="text-[11px] text-[#B2BBB0]">
                          {partner.occupation} · Kedekatan {partner.closeness}% ·{' '}
                          {partner.maritalStatus ?? 'AKTIF'}
                        </div>
                      </>
                    ) : (
                      <div className="text-[#9CA69B]">Belum memiliki pasangan hidup.</div>
                    )}
                  </div>

                  <div className="rounded border border-[#2C352D] bg-[#141714] p-3 text-xs space-y-1.5">
                    <div className="font-mono text-[10px] font-bold text-[#9CA69B] uppercase">
                      Anak &amp; Calon Pewaris ({children.length})
                    </div>
                    {children.length === 0 ? (
                      <div className="text-[#9CA69B]">Belum memiliki keturunan penerus.</div>
                    ) : (
                      children.map((ch) => (
                        <div
                          key={ch.id}
                          className="flex items-center justify-between border-b border-[#222822] pb-1 last:border-0"
                        >
                          <div>
                            <span className="font-bold text-[#F3F1EB]">{ch.name}</span>
                            <span className="ml-1.5 text-[10px] text-[#9CA69B]">
                              ({ch.age} thn · {ch.educationStatus ?? ch.occupation})
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-[#4ADE80]">
                            +{ch.inheritedFitnessBonus}F / +{ch.inheritedDisciplineBonus}D
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

