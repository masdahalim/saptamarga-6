import { useState } from 'react';
import {
  Briefcase,
  Building2,
  Clock,
  Coins,
  Dumbbell,
  EyeOff,
  FileSignature,
  GraduationCap,
  HeartHandshake,
  Home,
  Landmark,
  Lock,
  MessageSquare,
  Receipt,
  Sliders,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { formatIdr, type FamilyInteractionType, type LifeActionId } from '../game/engine';
import { getNpcsForZone, type NpcInteractionKind } from '../game/npcs';
import { COURSES_CATALOG, getRankDef, getRankDisplayName } from '../game/ranks';
import { normalizeWeeklyRoutine, WEEKLY_ROUTINE_PRESETS } from '../game/realtime';
import {
  CLUB_CATALOG,
  COURSE_EXAM_SCENARIOS,
  HOBBY_CATALOG,
  SCHOOL_TRACK_CATALOG,
} from '../game/selection';
import type { PrisonActivityId } from '../game/shadow';
import { ensureRelationDimensions } from '../game/society';
import {
  checkDailyScheduleConflict,
  DAILY_ACTIVITY_CATALOG,
  ensurePersonalNeeds,
  type HealthFacilityId,
  type WorkTaskPriorityMode,
} from '../game/lifeExpansion';
import { getZoneSpec, HOME_RENOVATION_LEVELS, isZoneOpenAtHour } from '../game/worldMap';
import type {
  BusinessOpsConfig,
  CharacterState,
  ClubId,
  DomicileRegionId,
  EnlistmentPathId,
  HobbyId,
  InvestmentInstrumentId,
  MapZoneId,
  Matra,
  ParentingStyle,
  PlayerAmbitionId,
  PropertyKindId,
  SchoolTrack,
  SelectionStageName,
  StandardOfLivingId,
  TacticalStance,
  TrainingResult,
  UnitDutyId,
  WeeklyRoutineConfig,
} from '../game/types';
import { AssetsPanel } from './AssetsPanel';
import { CareerPanel } from './CareerPanel';
import { FamilyPanel } from './FamilyPanel';
import { PhysicalTrainingArena } from './PhysicalTrainingArena';
import { ShadowPanel } from './ShadowPanel';
import type { OperationStageResultRecord } from './SpecialAssignmentsSection';

interface ZoneActionSheetProps {
  zoneId: MapZoneId;
  character: CharacterState;
  onClose: () => void;
  onSwitchZone: (zoneId: MapZoneId) => void;
  onAction: (id: LifeActionId) => void;
  onSelectSchoolTrack: (track: SchoolTrack) => void;
  onJoinClub: (clubId: ClubId) => void;
  onDoHobby: (hobbyId: HobbyId) => void;
  onTakeDrivingLicense: () => void;
  onClearSkck: () => void;
  onRehabilitateDiscipline: () => void;
  onCompleteTraining: (result: TrainingResult) => void;
  onEnlist: (matra: Matra, path: EnlistmentPathId, korpsId: string) => void;
  onRecordEnlistmentFail: (
    path: EnlistmentPathId,
    stage: SelectionStageName,
    reasons: string[]
  ) => void;
  onPromote: () => void;
  onTakeCourse: (courseId: string, options?: { honors?: boolean }) => void;
  onPerformUnitDuty: (dutyId: UnitDutyId) => void;
  onChangeKorps: (korpsId: string) => void;
  onStartDeployment: (deploymentId: string) => void;
  onExecuteSpecialAssignment: (assignmentId: string, stance: TacticalStance) => void;
  onExecuteOperationChain: (
    assignmentId: string,
    stance: TacticalStance,
    stageResults: OperationStageResultRecord[]
  ) => void;
  onRequestEarlyRetirement: () => void;
  onInteractMember: (memberId: string, interaction: FamilyInteractionType) => void;
  onSparRival: (rivalId: string) => void;
  onBuyAsset: (catalogId: string) => void;
  onSellAsset: (assetId: string) => void;
  onLaunderMoney: (assetId: string, amountIdr: number) => void;
  onInvestInstrument: (instrument: InvestmentInstrumentId, amountIdr: number) => void;
  onWithdrawInvestment: (instrument: InvestmentInstrumentId, amountIdr: number) => void;
  onApplyLoan: (offerId: string) => void;
  onRepayLoan: (loanId: string, amountIdr?: number) => void;
  onUpdateBusinessOps: (assetId: string, ops: Partial<BusinessOpsConfig>) => void;
  onChangeWeeklyRoutine: (key: keyof WeeklyRoutineConfig, value: number) => void;
  onApplyRoutinePreset: (routine: WeeklyRoutineConfig) => void;
  onSignPaperwork: () => void;
  onRestAtHome: () => void;
  onRenovateHome: () => void;
  onCollectDailySetoran: () => void;
  onPayMonthlyBill: () => void;
  onRunBuzzer: (target: 'opini_publik' | string) => void;
  onRunCorruption: () => void;
  onExpandSyndicate: () => void;
  onPaySyndicate: () => void;
  onRunSyndicateOp: () => void;
  onBuildTerrorCell: () => void;
  onRunSabotage: () => void;
  onRecruitLoyalist: () => void;
  onExecuteCoup: (chosenChoiceIds: string[]) => void;
  onPrisonActivity: (activity: PrisonActivityId) => void;
  onChangeSurname: (newSurname: string) => void;
  onInheritUnderground: () => void;
  onNpcInteract?: (npcId: string, action: NpcInteractionKind) => void;
  onWaitUntilZoneOpen?: (zoneId: MapZoneId) => void;
  onChangeStandardOfLiving?: (sol: StandardOfLivingId) => void;
  onTransferReserve?: (
    target: 'savings' | 'emergency',
    amountIdr: number,
    direction: 'deposit' | 'withdraw'
  ) => void;
  onWithdrawDividend?: (assetId: string, amountIdr: number) => void;
  onInjectCapital?: (assetId: string, amountIdr: number) => void;
  onToggleBusinessManager?: (assetId: string) => void;
  onResolveBusinessCrisis?: (assetId: string, success: boolean, bonusCashIdr: number) => void;
  onApplyCivilianJob?: (offerId: string, interviewBonus: number) => void;
  onResignCivilianJob?: () => void;
  onChangeDomicile?: (regionId: DomicileRegionId) => void;
  onResolveCommandMiniGame?: (
    kind: 'staff_triage' | 'leadership_eval',
    scoreBonus: number
  ) => void;
  onSetParentingStyle?: (style: ParentingStyle) => void;
  onDivorceSpouse?: (custody: 'BERSAMA' | 'HAK_ASUH_PEMAIN' | 'HAK_ASUH_MANTAN') => void;
  onSelectAmbition?: (ambitionId: PlayerAmbitionId) => void;
  onRunCareerDailyWork?: (mode: WorkTaskPriorityMode) => void;
  onOrderSupplier?: (productId: string, units: number, supplierId: string) => void;
  onUpdateProductStrategy?: (productId: string, unitPriceIdr: number, capacity: number) => void;
  onAcquireAICompany?: (aiCompanyId: string) => void;
  onSubmitTenderBid?: (tenderId: string, bidPriceIdr: number) => void;
  onBuyProperty?: (kind: PropertyKindId) => void;
  onSellProperty?: (propertyId: string) => void;
  onRenovateProperty?: (propertyId: string) => void;
  onTogglePropertyRental?: (propertyId: string) => void;
  onServiceVehicle?: (vehicleId: string) => void;
  onSellVehicle?: (vehicleId: string) => void;
  onPurchaseInsurance?: (planId: string) => void;
  onToggleInsurance?: (policyId: string) => void;
  onClaimInsurance?: (policyId: string) => void;
  onApplyInstitution?: (institutionId: string) => void;
  onNetworkInstitution?: (institutionId: string) => void;
  onPromoteInstitution?: (institutionId: string) => void;
  onVisitHealthFacility?: (facility: HealthFacilityId) => void;
  onRespondMessage?: (msgId: string, choiceId: string) => void;
  onPerformDailyActivity?: (activityId: string) => void;
}

const ZONE_ICONS: Record<MapZoneId, typeof Building2> = {
  samapta: Dumbbell,
  kampus: GraduationCap,
  markas: Building2,
  rumah: Home,
  bisnis: Briefcase,
  bank: Landmark,
  bayangan: EyeOff,
};

export function ZoneActionSheet(props: ZoneActionSheetProps) {
  const { zoneId, character, onClose, onSwitchZone } = props;
  const spec = getZoneSpec(zoneId);
  const Icon = ZONE_ICONS[zoneId];
  const [examCourseId, setExamCourseId] = useState<string | null>(null);
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);

  const fatigue = Math.round(character.fatigue ?? 0);
  const exhaustionBlocked = fatigue >= 95;
  const isTniActive = character.track !== 'SIPIL' && character.track !== 'PENSIUN';
  const currentRank = getRankDef(character.rankOrder);
  const routine = normalizeWeeklyRoutine(character.weeklyRoutine);
  const pendingPaperwork = character.pendingPaperwork ?? 0;
  const pendingBill = Math.max(0, Math.round(character.pendingBillIdr ?? 0));
  const renoLevel = Math.max(0, Math.min(3, character.homeRenovationLevel ?? 0));
  const nextReno = renoLevel < 3 ? HOME_RENOVATION_LEVELS[renoLevel + 1] : null;
  const currentReno = HOME_RENOVATION_LEVELS[renoLevel] ?? HOME_RENOVATION_LEVELS[0];

  const isShadow = zoneId === 'bayangan';
  const currentHour = character.simClock?.hour ?? 8;
  const openStatus = isZoneOpenAtHour(zoneId, currentHour);
  const zoneNpcs = getNpcsForZone(character, zoneId);
  const isClosed = !openStatus.open;

  return (
    <aside
      data-testid="zone-action-sheet"
      data-active-zone={zoneId}
      aria-label={spec.title}
      className={`pointer-events-auto flex h-full w-full max-w-[560px] flex-col rounded-lg border shadow-2xl overflow-hidden ${
        isShadow
          ? 'border-[#7F1D1D] bg-[#141112]'
          : 'border-[#D4AF37]/45 bg-[#141915]'
      }`}
    >
      {/* Sheet Header */}
      <div
        className={`flex items-start justify-between gap-3 border-b px-4 py-3 ${
          isShadow ? 'border-[#3B1B1B] bg-[#1C1214]' : 'border-[#2C352D] bg-[#101410]'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#D4AF37] uppercase">
            <span className="inline-flex items-center gap-1">
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{spec.categoryTag}</span>
            </span>
            <span
              data-testid="zone-hours-badge"
              className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                isClosed
                  ? 'border-[#991B1B] bg-[#241313] text-[#FCA5A5]'
                  : 'border-[#2C4A33] bg-[#132217] text-[#86EFAC]'
              }`}
            >
              {isClosed ? `TUTUP · ${openStatus.scheduleLabel}` : `BUKA · ${openStatus.scheduleLabel}`}
            </span>
          </div>
          <h2 className="mt-0.5 font-display text-lg font-bold tracking-wide text-[#F3F1EB]">
            {spec.title}
          </h2>
          <p className="text-[11px] text-[#9CA69B]">{spec.subtitle}</p>
        </div>

        <button
          type="button"
          data-testid="close-zone-sheet"
          onClick={onClose}
          aria-label="Tutup Panel Lokasi"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#343E35] bg-[#1A211B] text-[#E5E3DC] hover:border-[#D4AF37] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="dossier-scroll flex-1 space-y-4 overflow-y-auto p-4">
        {/* Closed Hours Notice + Quick Wait Action */}
        {isClosed && (
          <div
            data-testid="zone-closed-banner"
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[#92400E] bg-[#231B10] p-3 text-xs"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#FBBF24]">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>Di Luar Jam Operasional ({openStatus.scheduleLabel})</span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#E5D5B5]">{openStatus.closedReason}</p>
            </div>
            {props.onWaitUntilZoneOpen && (
              <button
                type="button"
                data-wait-zone-open="true"
                onClick={() => props.onWaitUntilZoneOpen?.(zoneId)}
                className="rounded bg-[#D4AF37] px-3 py-1.5 font-mono text-[11px] font-bold text-[#111311] hover:bg-[#E5C150] cursor-pointer whitespace-nowrap"
              >
                Tunggu s.d. {String(openStatus.openHour).padStart(2, '0')}:00
              </button>
            )}
          </div>
        )}

        {/* Contextual Locked Requirements Explanation Banner */}
        {((zoneId === 'markas' && character.track === 'SIPIL') ||
          (zoneId === 'kampus' && !isTniActive) ||
          (zoneId === 'bayangan' && character.age < 18)) && (
          <div
            data-testid="zone-locked-requirements"
            className="rounded-lg border border-[#343E35] bg-[#181A17] p-3 text-xs space-y-1.5"
          >
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
              <Lock className="h-3.5 w-3.5" />
              <span>Akses Terkunci (Sesuai Status Saat Ini)</span>
            </div>
            {zoneId === 'markas' && character.track === 'SIPIL' && (
              <p className="text-[11px] text-[#B2BBB0]">
                <span className="font-semibold text-[#EAE5D9]">
                  Sidang Kenaikan Pangkat, Piket Kesatriaan &amp; Operasi Khusus:
                </span>{' '}
                Terkunci — Membutuhkan status Prajurit Aktif TNI (daftar seleksi masuk TNI di bawah, usia min. 18 tahun).
              </p>
            )}
            {zoneId === 'kampus' && !isTniActive && (
              <p className="text-[11px] text-[#B2BBB0]">
                <span className="font-semibold text-[#EAE5D9]">
                  Diklat Spesialisasi, ALCPT, Sesko &amp; Lemhannas:
                </span>{' '}
                Terkunci — Khusus Prajurit Aktif TNI setelah lulus pendidikan dasar militer.
              </p>
            )}
            {zoneId === 'bayangan' && character.age < 18 && (
              <p className="text-[11px] text-[#B2BBB0]">
                <span className="font-semibold text-[#EAE5D9]">
                  Jaringan Bawah Tanah &amp; Pasar Gelap:
                </span>{' '}
                Terkunci — Karakter harus berusia minimal 18 tahun.
              </p>
            )}
          </div>
        )}
        {/* 1. LAPANGAN SAMAPTA & GYM */}
        {zoneId === 'samapta' && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
              <div>
                <div className="text-xs font-bold text-[#F3F1EB]">
                  Jogging Mandiri &amp; Kalistenik Lapangan
                </div>
                <div className="text-[11px] text-[#9CA69B]">
                  Aksi cepat harian (+2–3 Fisik, +1 Kesehatan, Kelelahan +12%).
                </div>
              </div>
              <button
                type="button"
                data-zone-action="workout"
                disabled={character.age < 6 || exhaustionBlocked || Boolean(character.prisonState)}
                onClick={() => props.onAction('workout')}
                className="rounded bg-[#D4AF37] px-3.5 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Lari / Push-up Cepat
              </button>
            </div>

            <PhysicalTrainingArena
              age={character.age}
              samaptaScore={character.samaptaScore}
              samaptaBreakdown={character.samaptaBreakdown}
              yearlyTrainingCount={character.yearlyTrainingCount}
              fatigue={character.fatigue ?? 0}
              fitnessStat={character.stats.fitness}
              rankOrder={character.rankOrder}
              track={character.track}
              onCompleteTraining={props.onCompleteTraining}
            />
          </>
        )}

        {/* 2. KAMPUS / SEKOLAH / LEMDIK */}
        {zoneId === 'kampus' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
                <div>
                  <div className="text-xs font-bold text-[#F3F1EB]">Belajar &amp; Membaca Taktik</div>
                  <p className="mt-1 text-[11px] text-[#9CA69B]">
                    Tingkatkan Cerdas (+2–4), Disiplin (+1), dan Rapor Sekolah (+4 jika usia sekolah).
                  </p>
                </div>
                <button
                  type="button"
                  data-zone-action="study"
                  disabled={character.age < 5 || exhaustionBlocked || Boolean(character.prisonState)}
                  onClick={() => props.onAction('study')}
                  className="mt-3 w-full rounded bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:opacity-40 cursor-pointer"
                >
                  Belajar Taktik (Kelelahan +10%)
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
                <div>
                  <div className="text-xs font-bold text-[#F3F1EB]">
                    {character.hasS1Degree ? 'Gelar Sarjana S1 Aktif' : 'Kuliah Sarjana S1 (Jalur Pa PK)'}
                  </div>
                  <p className="mt-1 text-[11px] text-[#9CA69B]">
                    Membuka pendaftaran Perwira Karier (Pa PK) hingga usia 28 tahun (+10 Cerdas).
                  </p>
                </div>
                <button
                  type="button"
                  data-zone-action="kuliah_s1"
                  disabled={character.age < 18 || character.hasS1Degree || exhaustionBlocked}
                  onClick={() => props.onAction('kuliah_s1')}
                  className="mt-3 w-full rounded border border-[#D4AF37]/60 bg-[#202318] px-3 py-1.5 text-xs font-bold text-[#D4AF37] hover:bg-[#2C3020] disabled:opacity-40 cursor-pointer"
                >
                  {character.hasS1Degree ? 'S1 Selesai' : 'Tempuh Kuliah S1'}
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
                <div>
                  <div className="text-xs font-bold text-[#F3F1EB]">Bimbel Psikotes &amp; Samapta</div>
                  <p className="mt-1 text-[11px] text-[#9CA69B]">
                    Persiapan intensif masuk TNI (+5 Cerdas, +4 Fisik, +5 Samapta). Biaya Rp 800rb.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={character.age < 17 || character.cashIdr < 800_000 || exhaustionBlocked}
                  onClick={() => props.onAction('waiting_bimbel')}
                  className="mt-3 w-full rounded border border-[#343E35] bg-[#1C231D] px-3 py-1.5 text-xs font-semibold text-[#F3F1EB] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                >
                  Ikuti Bimbel
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
                <div>
                  <div className="text-xs font-bold text-[#F3F1EB]">
                    {character.hasDrivingLicense ? 'SIM A & C Aktif' : 'Ujian SIM A & C'}
                  </div>
                  <p className="mt-1 text-[11px] text-[#9CA69B]">
                    Syarat kelengkapan administrasi kendaraan &amp; dinas lapangan (Biaya Rp 500rb).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={character.age < 17 || character.hasDrivingLicense || character.cashIdr < 500_000}
                  onClick={props.onTakeDrivingLicense}
                  className="mt-3 w-full rounded border border-[#343E35] bg-[#1C231D] px-3 py-1.5 text-xs font-semibold text-[#F3F1EB] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                >
                  {character.hasDrivingLicense ? 'Sudah Punya SIM' : 'Ikuti Ujian SIM'}
                </button>
              </div>
            </div>

            {/* School Track & Ekskul */}
            {character.age >= 6 && character.age <= 17 && character.track === 'SIPIL' && (
              <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5 space-y-2.5">
                <div className="text-xs font-bold tracking-wide text-[#D4AF37] uppercase">
                  Pilihan Jalur Sekolah (Rapor: {character.schoolGradeAvg}/100)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SCHOOL_TRACK_CATALOG.map((school) => {
                    const selected = character.schoolTrack === school.id;
                    return (
                      <button
                        key={school.id}
                        type="button"
                        disabled={selected}
                        onClick={() => props.onSelectSchoolTrack(school.id)}
                        className={`rounded border p-2.5 text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#D4AF37] bg-[#1D2218] text-[#F3F1EB]'
                            : 'border-[#283129] bg-[#111512] text-[#B2BBB0] hover:border-[#D4AF37]/60'
                        }`}
                      >
                        <div className="font-bold text-[#F3F1EB]">{school.name}</div>
                        <div className="mt-0.5 text-[10px] text-[#D4AF37]">
                          {selected ? 'Jalur Aktif' : school.annualTuitionIdr === 0 ? 'Gratis · Pilih' : `SPP ${formatIdr(school.annualTuitionIdr)}/thn`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {character.age <= 18 && character.track === 'SIPIL' && (
              <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5 space-y-2">
                <div className="text-xs font-bold tracking-wide text-[#D4AF37] uppercase">
                  Ekstrakurikuler &amp; Organisasi Pelajar
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CLUB_CATALOG.map((club) => {
                    const active = character.activeClub === club.id;
                    return (
                      <button
                        key={club.id}
                        type="button"
                        disabled={active}
                        onClick={() => props.onJoinClub(club.id)}
                        className={`rounded border px-2.5 py-2 text-left text-[11px] cursor-pointer ${
                          active
                            ? 'border-[#D4AF37] bg-[#1D2218] text-[#4ADE80]'
                            : 'border-[#283129] bg-[#111512] text-[#E5E3DC] hover:border-[#D4AF37]/60'
                        }`}
                      >
                        <div className="font-bold">{club.name}</div>
                        <div className="text-[10px] text-[#9CA69B]">
                          {active ? 'Aktif' : 'Gabung'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lemdik / Diklat TNI & Kursus Bahasa ALCPT */}
            {isTniActive && (
              <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5 space-y-3">
                <div className="text-xs font-bold tracking-wide text-[#D4AF37] uppercase">
                  Lemdik TNI: Diklat Spesialisasi, ALCPT, Sesko &amp; Lemhannas
                </div>

                {examCourseId && COURSE_EXAM_SCENARIOS[examCourseId] ? (() => {
                  const scenarios = COURSE_EXAM_SCENARIOS[examCourseId];
                  const course = COURSES_CATALOG.find((c) => c.id === examCourseId)!;
                  const allDone = scenarios.every((q) => typeof examAnswers[q.id] === 'number');
                  const score = scenarios.reduce(
                    (acc, q) => acc + (examAnswers[q.id] === q.correctIndex ? 1 : 0),
                    0
                  );
                  return (
                    <div className="space-y-3 rounded border border-[#D4AF37] bg-[#111512] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#F3F1EB]">
                          Ujian {course.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setExamCourseId(null)}
                          className="text-[11px] text-[#9CA69B] hover:text-[#F3F1EB] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                      {scenarios.map((q, idx) => (
                        <div key={q.id} className="space-y-1.5 text-xs">
                          <div className="font-semibold text-[#E5E3DC]">
                            {idx + 1}. {q.prompt}
                          </div>
                          {q.options.map((opt, optIdx) => {
                            const picked = examAnswers[q.id] === optIdx;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={examSubmitted}
                                onClick={() => setExamAnswers((p) => ({ ...p, [q.id]: optIdx }))}
                                className={`block w-full rounded border px-2.5 py-1.5 text-left text-[11px] cursor-pointer ${
                                  picked
                                    ? 'border-[#D4AF37] bg-[#222014] text-[#F3F1EB]'
                                    : 'border-[#2A332B] bg-[#161B17] text-[#B2BBB0]'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                      {!examSubmitted ? (
                        <button
                          type="button"
                          disabled={!allDone}
                          onClick={() => setExamSubmitted(true)}
                          className="w-full rounded bg-[#D4AF37] py-1.5 text-xs font-bold text-[#111512] disabled:opacity-40 cursor-pointer"
                        >
                          Serahkan Lembar Ujian
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const honors = score >= 2;
                            setExamCourseId(null);
                            props.onTakeCourse(course.id, { honors });
                          }}
                          className="w-full rounded bg-[#22C55E] py-1.5 text-xs font-bold text-[#111512] cursor-pointer"
                        >
                          Lulus ({score}/{scenarios.length}) — Sahkan Brevet
                        </button>
                      )}
                    </div>
                  );
                })() : (
                  <div className="space-y-2">
                    {COURSES_CATALOG.map((course) => {
                      const earned = character.certifications.includes(course.id);
                      const rankOk = character.rankOrder >= course.minRankOrder;
                      const cashOk = character.cashIdr >= course.costIdr;
                      const genLocked = Boolean(course.minGeneration && character.generation < course.minGeneration);
                      const minRankName = getRankDisplayName(course.minRankOrder, character.matra);
                      return (
                        <div
                          key={course.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#283129] bg-[#111512] p-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-[#F3F1EB]">{course.name}</div>
                            <div className="font-mono text-[10px] text-[#D4AF37]">
                              Min. {minRankName} · {formatIdr(course.costIdr)} · +{course.meritGain} Jasa
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={earned || !rankOk || !cashOk || genLocked}
                            onClick={() => {
                              if (COURSE_EXAM_SCENARIOS[course.id]) {
                                setExamCourseId(course.id);
                                setExamAnswers({});
                                setExamSubmitted(false);
                              } else {
                                props.onTakeCourse(course.id);
                              }
                            }}
                            className={`rounded px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                              earned
                                ? 'bg-[#1D3523] text-[#4ADE80]'
                                : 'bg-[#D4AF37] text-[#111512] disabled:opacity-40'
                            }`}
                          >
                            {earned ? 'Lulus' : 'Ikuti'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 3. BALAI REKRUTMEN & MARKAS KOMANDO */}
        {zoneId === 'markas' && (
          <div className="space-y-4">
            {/* Meja Kerja Taktis & Paraf Berkas */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="inline-flex items-center gap-1 font-bold text-[#D4AF37]">
                      <FileSignature className="h-3.5 w-3.5" />
                      MEJA KERJA KOMANDO
                    </span>
                    <span className="font-bold text-[#FBBF24]">{pendingPaperwork} Berkas</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#9CA69B]">
                    Paraf dokumen dinas untuk menambah Disiplin (+1) &amp; Poin Jasa (+2).
                  </p>
                </div>
                <button
                  type="button"
                  data-sign-paperwork="true"
                  disabled={!character.alive || pendingPaperwork <= 0 || exhaustionBlocked}
                  onClick={props.onSignPaperwork}
                  className="mt-2.5 w-full rounded border border-[#D4AF37]/60 bg-[#222014] px-3 py-1.5 font-mono text-[11px] font-bold text-[#D4AF37] hover:bg-[#2F2B19] disabled:opacity-40 cursor-pointer"
                >
                  {pendingPaperwork > 0 ? 'Paraf Berkas (1x)' : 'Meja Berkas Bersih'}
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3">
                <div>
                  <div className="flex items-center gap-1 font-mono text-[11px] font-bold text-[#D4AF37]">
                    <Sliders className="h-3.5 w-3.5" />
                    RUTINITAS MINGGUAN
                  </div>
                  <p className="mt-1 text-[11px] text-[#9CA69B]">
                    Fisik {routine.physicalPct}% · Staf {routine.studyStaffPct}% · Bisnis {routine.businessPct}% · Istirahat {routine.restPct}%
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {WEEKLY_ROUTINE_PRESETS.map((preset) => {
                    const active =
                      preset.routine.physicalPct === routine.physicalPct &&
                      preset.routine.studyStaffPct === routine.studyStaffPct &&
                      preset.routine.restPct === routine.restPct;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => props.onApplyRoutinePreset(preset.routine)}
                        className={`rounded border px-2 py-1 font-mono text-[10px] font-bold cursor-pointer ${
                          active
                            ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111512]'
                            : 'border-[#2E382F] bg-[#111512] text-[#C8CFC6]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {!character.skckClean && (
              <div className="flex items-center justify-between gap-3 rounded border border-[#7C2D2D] bg-[#241313] p-3 text-xs">
                <span className="text-[#FCA5A5]">SKCK Tercatat Pelanggaran (Rp 3 Jt untuk pulihkan)</span>
                <button
                  type="button"
                  disabled={character.cashIdr < 3_000_000}
                  onClick={props.onClearSkck}
                  className="rounded bg-[#D4AF37] px-3 py-1.5 font-bold text-[#111512] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Pulihkan SKCK
                </button>
              </div>
            )}

            {character.serviceInfractions > 0 && (
              <div className="flex items-center justify-between gap-3 rounded border border-[#7C2D2D] bg-[#241313] p-3 text-xs">
                <span className="text-[#FCA5A5]">
                  Pelanggaran Dinas ({character.serviceInfractions}) membekukan UKP (Rp 2 Jt)
                </span>
                <button
                  type="button"
                  disabled={character.cashIdr < 2_000_000}
                  onClick={props.onRehabilitateDiscipline}
                  className="rounded bg-[#D4AF37] px-3 py-1.5 font-bold text-[#111512] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  Pembinaan
                </button>
              </div>
            )}

            <CareerPanel
              character={character}
              onEnlist={props.onEnlist}
              onRecordEnlistmentFail={props.onRecordEnlistmentFail}
              onPromote={props.onPromote}
              onTakeCourse={props.onTakeCourse}
              onPerformUnitDuty={props.onPerformUnitDuty}
              onChangeKorps={props.onChangeKorps}
              onStartDeployment={props.onStartDeployment}
              onExecuteSpecialAssignment={props.onExecuteSpecialAssignment}
              onExecuteOperationChain={props.onExecuteOperationChain}
              onRequestEarlyRetirement={props.onRequestEarlyRetirement}
              onOpenTraining={() => onSwitchZone('samapta')}
              onOpenActions={() => onSwitchZone('kampus')}
              onOpenShadow={() => onSwitchZone('bayangan')}
              onApplyCivilianJob={props.onApplyCivilianJob}
              onResignCivilianJob={props.onResignCivilianJob}
              onChangeDomicile={props.onChangeDomicile}
              onResolveCommandMiniGame={props.onResolveCommandMiniGame}
              onRunCareerDailyWork={props.onRunCareerDailyWork}
              onApplyInstitution={props.onApplyInstitution}
              onNetworkInstitution={props.onNetworkInstitution}
              onPromoteInstitution={props.onPromoteInstitution}
            />
          </div>
        )}

        {/* 4. RUMAH KELUARGA / ASRAMA DINAS */}
        {zoneId === 'rumah' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-lg border border-[#3E583D] bg-[#161E17] p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#4ADE80]">
                    <HeartHandshake className="h-4 w-4" />
                    <span>Pulang Istirahat ({currentReno.name})</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#B2BBB0]">
                    Turunkan Kelelahan drastis (-{32 + currentReno.restBonus}%), pulihkan Kesehatan &amp; Mental (1x/hari).
                  </p>
                </div>
                <button
                  type="button"
                  data-zone-action="rest-home"
                  disabled={!character.alive || Boolean(character.prisonState)}
                  onClick={props.onRestAtHome}
                  className="mt-3 w-full rounded bg-[#D4AF37] px-3 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:opacity-40 cursor-pointer"
                >
                  Istirahat di Rumah (Lelah: {fatigue}%)
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                    <Wrench className="h-4 w-4" />
                    <span>Renovasi Hunian (Lv.{renoLevel}/3)</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#B2BBB0]">
                    {nextReno
                      ? `Tingkatkan ke ${nextReno.name} (${formatIdr(nextReno.costIdr)}) · Pemulihan istirahat & Mental naik.`
                      : 'Hunian keluarga telah mencapai tingkat Kediaman Utama maksimal.'}
                  </p>
                </div>
                <button
                  type="button"
                  data-zone-action="renovate-home"
                  disabled={!nextReno || character.cashIdr < nextReno.costIdr}
                  onClick={props.onRenovateHome}
                  className="mt-3 w-full rounded border border-[#D4AF37]/60 bg-[#202318] px-3 py-2 text-xs font-bold text-[#D4AF37] hover:bg-[#2C3020] disabled:opacity-40 cursor-pointer"
                >
                  {nextReno ? `Renovasi (${formatIdr(nextReno.costIdr)})` : 'Tingkat Maksimal'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2C352D] bg-[#161B17] p-3">
              <div className="text-xs text-[#D6D3CB]">
                Pemeriksaan Medis RSPAD ·{' '}
                <span className="font-mono text-[#4ADE80]">
                  Subsidi Pangkat {currentRank.benefit.medicalCoveragePct}%
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => props.onAction('medical')}
                  className="rounded border border-[#49574A] bg-[#1D241E] px-3 py-1.5 text-xs font-semibold text-[#F3F1EB] hover:border-[#D4AF37] cursor-pointer"
                >
                  Cek Medis RSPAD
                </button>
                {character.traits.includes('Cedera Kambuhan') && (
                  <button
                    type="button"
                    onClick={() => props.onAction('waiting_physio')}
                    className="rounded bg-[#991B1B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#B91C1C] cursor-pointer"
                  >
                    Fisioterapi Cedera
                  </button>
                )}
              </div>
            </div>

            {character.age <= 5 && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => props.onAction('balita_motorik')}
                  className="rounded border border-[#49574A] bg-[#161B17] p-3 text-left text-xs hover:border-[#D4AF37] cursor-pointer"
                >
                  <div className="font-bold text-[#F3F1EB]">Latih Motorik Balita</div>
                  <div className="text-[10px] text-[#4ADE80]">Fisik +2 · Mental +2</div>
                </button>
                <button
                  type="button"
                  onClick={() => props.onAction('balita_gambar')}
                  className="rounded border border-[#49574A] bg-[#161B17] p-3 text-left text-xs hover:border-[#D4AF37] cursor-pointer"
                >
                  <div className="font-bold text-[#F3F1EB]">Puzzle Peta Nusantara</div>
                  <div className="text-[10px] text-[#4ADE80]">Cerdas +2 · Disiplin +1</div>
                </button>
              </div>
            )}

            {/* v35 Personal Needs (6 Bars) & Anti-Spam Daily Activities */}
            {(() => {
              const needs = ensurePersonalNeeds(character);
              const doneToday = character.dailyActivitiesDoneToday ?? [];
              const schedCheck = checkDailyScheduleConflict(character, 'ACTIVITY');
              return (
                <div
                  data-testid="personal-needs-daily-section"
                  className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#D4AF37] uppercase">
                      Kebutuhan Pribadi &amp; Agenda Harian ({doneToday.length}/3)
                    </span>
                    <span className="font-mono text-[10px] text-[#9CA69B]">
                      Anti-spam maks. 3 aktivitas/hari
                    </span>
                  </div>

                  {schedCheck.conflict && schedCheck.warning && (
                    <div
                      data-testid="schedule-conflict-banner"
                      className={`rounded border px-2.5 py-1.5 font-mono text-[10px] ${
                        schedCheck.severity === 'BLOCK'
                          ? 'border-[#7F1D1D] bg-[#241313] text-[#FCA5A5]'
                          : 'border-[#78350F] bg-[#241D11] text-[#FCD34D]'
                      }`}
                    >
                      {schedCheck.warning}
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 font-mono text-[10px]">
                    {(
                      [
                        { label: 'Tidur', val: needs.sleep },
                        { label: 'Energi', val: needs.energy },
                        { label: 'Sosial', val: needs.social },
                        { label: 'Keluarga', val: needs.family },
                        { label: 'Mental', val: needs.mental },
                        { label: 'Tujuan', val: needs.purpose },
                      ] as const
                    ).map((bar) => (
                      <div key={bar.label} className="space-y-1">
                        <div className="flex justify-between text-[#9CA69B]">
                          <span>{bar.label}</span>
                          <span className="font-bold text-[#EAE5D9]">{Math.round(bar.val)}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242C25]">
                          <div
                            className={`h-full ${
                              bar.val >= 60 ? 'bg-[#4ADE80]' : bar.val >= 35 ? 'bg-[#FBBF24]' : 'bg-[#EF4444]'
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, bar.val))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {props.onPerformDailyActivity && (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {DAILY_ACTIVITY_CATALOG.map((act) => {
                        const already = doneToday.includes(act.id);
                        const limitReached = doneToday.length >= 3;
                        return (
                          <button
                            key={act.id}
                            type="button"
                            data-daily-activity={act.id}
                            disabled={already || limitReached || !character.alive}
                            onClick={() => props.onPerformDailyActivity?.(act.id)}
                            className="rounded border border-[#283129] bg-[#111512] p-2 text-left text-[10px] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-1 font-bold text-[#EAE5D9]">
                              <span>{act.label}</span>
                              <span className="font-mono text-[#C99A2E]">
                                {already ? 'Selesai' : act.costIdr === 0 ? 'Gratis' : formatIdr(act.costIdr)}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[#9CA69B]">{act.desc}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            <FamilyPanel
              character={character}
              onAction={props.onAction}
              onInteractMember={props.onInteractMember}
              onSparRival={props.onSparRival}
              onSetParentingStyle={props.onSetParentingStyle}
              onDivorceSpouse={props.onDivorceSpouse}
              onSelectAmbition={props.onSelectAmbition}
              onPurchaseInsurance={props.onPurchaseInsurance}
              onToggleInsurance={props.onToggleInsurance}
              onClaimInsurance={props.onClaimInsurance}
              onVisitHealthFacility={props.onVisitHealthFacility}
              onRespondMessage={props.onRespondMessage}
            />

            {character.age >= 12 && (
              <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4AF37] uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Hobi &amp; Ketangkasan Keluarga</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {HOBBY_CATALOG.map((hb) => (
                    <button
                      key={hb.id}
                      type="button"
                      disabled={exhaustionBlocked || character.cashIdr < hb.costIdr}
                      onClick={() => props.onDoHobby(hb.id)}
                      className="rounded border border-[#283129] bg-[#111512] p-2 text-left text-[11px] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                    >
                      <div className="font-bold text-[#F3F1EB]">{hb.name}</div>
                      <div className="font-mono text-[10px] text-[#D4AF37]">
                        {hb.costIdr === 0 ? 'Gratis' : formatIdr(hb.costIdr)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. DISTRIK USAHA & PERTOKOAN */}
        {zoneId === 'bisnis' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex flex-col justify-between rounded-lg border border-[#D4AF37]/45 bg-[#1B1E14] p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                    <Coins className="h-4 w-4" />
                    <span>Tagih Setoran Harian Usaha</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#B2BBB0]">
                    Ambil pendapatan harian dari warung, kafe, logistik, atau proyek niaga lokal (1x/hari).
                  </p>
                </div>
                <button
                  type="button"
                  data-zone-action="collect-setoran"
                  disabled={character.age < 14 || exhaustionBlocked || Boolean(character.prisonState)}
                  onClick={props.onCollectDailySetoran}
                  className="mt-3 w-full rounded bg-[#D4AF37] px-3 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:opacity-40 cursor-pointer"
                >
                  Tagih Setoran Hari Ini
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5">
                <div>
                  <div className="text-xs font-bold text-[#F3F1EB]">Kerja Paruh Waktu Toko</div>
                  <p className="mt-1 text-[11px] text-[#9CA69B]">
                    Upah tunai Rp 3,2–5,0 Jt + Disiplin (+2) untuk warga sipil usia 14+.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={character.age < 14 || character.track !== 'SIPIL' || exhaustionBlocked}
                  onClick={() => props.onAction('part_time_work')}
                  className="mt-3 w-full rounded border border-[#343E35] bg-[#1C231D] px-3 py-2 text-xs font-semibold text-[#F3F1EB] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                >
                  {character.track === 'SIPIL' ? 'Ambil Shift Kerja' : 'Khusus Sipil'}
                </button>
              </div>
            </div>

            <AssetsPanel
              key="assets-bisnis"
              character={character}
              initialFilter="usaha"
              onBuyAsset={props.onBuyAsset}
              onSellAsset={props.onSellAsset}
              onLaunderMoney={props.onLaunderMoney}
              onUpdateBusinessOps={props.onUpdateBusinessOps}
              onChangeStandardOfLiving={props.onChangeStandardOfLiving}
              onTransferReserve={props.onTransferReserve}
              onWithdrawDividend={props.onWithdrawDividend}
              onInjectCapital={props.onInjectCapital}
              onToggleBusinessManager={props.onToggleBusinessManager}
              onResolveBusinessCrisis={props.onResolveBusinessCrisis}
              onOrderSupplier={props.onOrderSupplier}
              onUpdateProductStrategy={props.onUpdateProductStrategy}
              onAcquireAICompany={props.onAcquireAICompany}
              onSubmitTenderBid={props.onSubmitTenderBid}
              onBuyProperty={props.onBuyProperty}
              onSellProperty={props.onSellProperty}
              onRenovateProperty={props.onRenovateProperty}
              onTogglePropertyRental={props.onTogglePropertyRental}
              onServiceVehicle={props.onServiceVehicle}
              onSellVehicle={props.onSellVehicle}
            />
          </div>
        )}

        {/* 6. BANK NUSANTARA & BURSA EFEK */}
        {zoneId === 'bank' && (
          <div className="space-y-4">
            <div
              data-testid="bank-bill-card"
              className={`rounded-lg border p-3.5 ${
                pendingBill > 0
                  ? 'border-[#EF4444] bg-[#241313]'
                  : 'border-[#2C352D] bg-[#161B17]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#D4AF37]">
                    <Receipt className="h-4 w-4" />
                    <span>Tagihan Bulanan Tanggal 15 &amp; Payroll Tgl 1</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#D6D3CB]">
                    {pendingBill > 0
                      ? `Tagihan listrik, asrama, & cicilan jatuh tempo sebesar ${formatIdr(pendingBill)}.`
                      : 'Tidak ada tagihan jatuh tempo. Gaji & tunjangan cair otomatis setiap Tanggal 1.'}
                  </p>
                </div>
                <button
                  type="button"
                  data-zone-action="pay-bill"
                  disabled={pendingBill <= 0 || character.cashIdr < pendingBill}
                  onClick={props.onPayMonthlyBill}
                  className="rounded bg-[#D4AF37] px-3.5 py-2 text-xs font-bold text-[#111512] hover:bg-[#E5C150] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  {pendingBill > 0 ? `Bayar ${formatIdr(pendingBill)}` : 'Tagihan Lunas'}
                </button>
              </div>
            </div>

            <AssetsPanel
              key="assets-bank"
              character={character}
              initialFilter="semua"
              onBuyAsset={props.onBuyAsset}
              onSellAsset={props.onSellAsset}
              onLaunderMoney={props.onLaunderMoney}
              onInvestInstrument={props.onInvestInstrument}
              onWithdrawInvestment={props.onWithdrawInvestment}
              onApplyLoan={props.onApplyLoan}
              onRepayLoan={props.onRepayLoan}
              onUpdateBusinessOps={props.onUpdateBusinessOps}
              onChangeStandardOfLiving={props.onChangeStandardOfLiving}
              onTransferReserve={props.onTransferReserve}
              onWithdrawDividend={props.onWithdrawDividend}
              onInjectCapital={props.onInjectCapital}
              onToggleBusinessManager={props.onToggleBusinessManager}
              onResolveBusinessCrisis={props.onResolveBusinessCrisis}
              onOrderSupplier={props.onOrderSupplier}
              onUpdateProductStrategy={props.onUpdateProductStrategy}
              onAcquireAICompany={props.onAcquireAICompany}
              onSubmitTenderBid={props.onSubmitTenderBid}
              onBuyProperty={props.onBuyProperty}
              onSellProperty={props.onSellProperty}
              onRenovateProperty={props.onRenovateProperty}
              onTogglePropertyRental={props.onTogglePropertyRental}
              onServiceVehicle={props.onServiceVehicle}
              onSellVehicle={props.onSellVehicle}
            />
          </div>
        )}

        {/* 7. DERMAGA TUA / LORONG BAYANGAN */}
        {zoneId === 'bayangan' && (
          <ShadowPanel
            character={character}
            onRunBuzzer={props.onRunBuzzer}
            onRunCorruption={props.onRunCorruption}
            onExpandSyndicate={props.onExpandSyndicate}
            onPaySyndicate={props.onPaySyndicate}
            onRunSyndicateOp={props.onRunSyndicateOp}
            onBuildTerrorCell={props.onBuildTerrorCell}
            onRunSabotage={props.onRunSabotage}
            onRecruitLoyalist={props.onRecruitLoyalist}
            onExecuteCoup={props.onExecuteCoup}
            onLaunderMoney={props.onLaunderMoney}
            onPrisonActivity={props.onPrisonActivity}
            onChangeSurname={props.onChangeSurname}
            onInheritUnderground={props.onInheritUnderground}
            onOpenAssets={() => onSwitchZone('bank')}
          />
        )}

        {/* Contextual Zone NPC Contacts & Living Memory */}
        {zoneNpcs.length > 0 && props.onNpcInteract && (
          <section
            data-testid="zone-npc-panel"
            className="rounded-lg border border-[#2C352D] bg-[#181A17] p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#D4AF37] uppercase">
                <Users className="h-3.5 w-3.5" />
                <span>Kontak Lokal &amp; Tokoh Zona ({zoneNpcs.length})</span>
              </div>
              <span className="font-mono text-[10px] text-[#9CA69B]">1x interaksi/hari</span>
            </div>

            <div className="space-y-2.5">
              {zoneNpcs.map((npc) => {
                const sameDay =
                  npc.lastInteractionDay === (character.simClock?.totalDaysElapsed ?? 0);
                const dims = ensureRelationDimensions(npc);
                return (
                  <div
                    key={npc.id}
                    data-npc-id={npc.id}
                    className="rounded border border-[#2C352D] bg-[#111311] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#F3F1EB]">
                          <span>{npc.name}</span>
                          <span className="rounded border border-[#343E35] bg-[#1E211D] px-1.5 py-0.5 font-mono text-[9px] text-[#D4AF37]">
                            {npc.role}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9CA69B]">
                          {npc.careerStage} · Sifat: {npc.personality} · {npc.alive ? `Usia ${npc.age}` : 'Wafat'}
                        </div>
                      </div>
                      <div className="text-right font-mono text-[10px]">
                        <div className="text-[#EAE5D9]">Relasi: {npc.relationship}</div>
                        <div className="text-[#D4AF37]">Trust: {dims.trust}%</div>
                      </div>
                    </div>

                    {/* NPC 2.0 Multi-Dimensional Relationship Meters */}
                    <div className="grid grid-cols-5 gap-1.5 font-mono text-[9px]">
                      {(
                        [
                          { label: 'Trust', val: dims.trust, tone: 'bg-[#22C55E]' },
                          { label: 'Respect', val: dims.respect, tone: 'bg-[#D4AF37]' },
                          { label: 'Affection', val: dims.affection, tone: 'bg-[#38BDF8]' },
                          { label: 'Rivalry', val: dims.rivalry, tone: 'bg-[#F59E0B]' },
                          { label: 'Resent', val: dims.resentment, tone: 'bg-[#EF4444]' },
                        ] as const
                      ).map((m) => (
                        <div key={m.label} className="space-y-0.5">
                          <div className="flex justify-between text-[#9CA69B]">
                            <span>{m.label}</span>
                            <span className="text-[#EAE5D9]">{Math.round(m.val)}</span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-[#242C25]">
                            <div
                              className={`h-full ${m.tone}`}
                              style={{ width: `${Math.min(100, Math.max(0, m.val))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {npc.memoryTags && npc.memoryTags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {npc.memoryTags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="rounded border border-[#2C352D] bg-[#161A17] px-1.5 py-0.5 font-mono text-[9px] text-[#B2BBB0]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {npc.interactionHistory[0] && (
                      <div className="flex items-start gap-1.5 rounded border border-[#252B25] bg-[#161916] px-2.5 py-1.5 text-[10px] text-[#C8CFC6]">
                        <MessageSquare className="mt-0.5 h-3 w-3 shrink-0 text-[#D4AF37]" />
                        <span>{npc.interactionHistory[0]}</span>
                      </div>
                    )}

                    {npc.alive && (
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        <button
                          type="button"
                          data-npc-action={`${npc.id}:sapa`}
                          disabled={sameDay || !character.alive}
                          onClick={() => props.onNpcInteract?.(npc.id, 'sapa')}
                          className="rounded border border-[#343E35] bg-[#1E211D] px-2 py-1 text-[10px] font-bold text-[#EAE5D9] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                        >
                          Sapa
                        </button>
                        <button
                          type="button"
                          data-npc-action={`${npc.id}:bimbingan`}
                          disabled={sameDay || !character.alive || npc.trust < 25}
                          title={npc.trust < 25 ? 'Butuh Trust >= 25' : 'Minta bimbingan keahlian'}
                          onClick={() => props.onNpcInteract?.(npc.id, 'bimbingan')}
                          className="rounded border border-[#343E35] bg-[#1E211D] px-2 py-1 text-[10px] font-bold text-[#D4AF37] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                        >
                          Bimbingan
                        </button>
                        <button
                          type="button"
                          data-npc-action={`${npc.id}:kolaborasi`}
                          disabled={sameDay || !character.alive || npc.trust < 30}
                          title={npc.trust < 30 ? 'Butuh Trust >= 30' : 'Jalankan kerja sama'}
                          onClick={() => props.onNpcInteract?.(npc.id, 'kolaborasi')}
                          className="rounded border border-[#2C4A33] bg-[#142318] px-2 py-1 text-[10px] font-bold text-[#86EFAC] hover:border-[#4ADE80] disabled:opacity-40 cursor-pointer"
                        >
                          Kolaborasi
                        </button>
                        <button
                          type="button"
                          data-npc-action={`${npc.id}:konfrontasi`}
                          disabled={sameDay || !character.alive}
                          onClick={() => props.onNpcInteract?.(npc.id, 'konfrontasi')}
                          className="rounded border border-[#5B2323] bg-[#241313] px-2 py-1 text-[10px] font-bold text-[#FCA5A5] hover:border-[#EF4444] disabled:opacity-40 cursor-pointer"
                        >
                          Tegas
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
