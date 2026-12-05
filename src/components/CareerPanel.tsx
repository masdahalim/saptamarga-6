import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  GraduationCap,
  MapPin,
  Network,
  ShieldAlert,
  Stethoscope,
  Truck,
} from 'lucide-react';
import { DOMICILE_REGIONS } from '../game/balancing';
import { generateCivilianJobOffers } from '../game/careers';
import { ensureInstitutionsForWorld, validateInstitutionDag } from '../game/institutions';
import type { WorkTaskPriorityMode } from '../game/lifeExpansion';
import {
  ensureLocationProfile,
  generateRegionalJobOffers,
  JOB_SECTOR_CATALOG,
} from '../game/nation';
import {
  checkPromotionEligibility,
  evaluatePantukhir,
  evaluateSelectionStage1,
  formatIdr,
  getPsikotesQuestionsForPath,
  getTrainedDrillCount,
  hasAcademyAccess,
  isPastAllTniAgeCaps,
} from '../game/engine';
import {
  COURSES_CATALOG,
  getMatraFullName,
  getRankDef,
  getRankDisplayName,
  KORPS_BY_MATRA,
  TNI_RANKS,
} from '../game/ranks';
import {
  ACHIEVEMENT_CATALOG,
  ALTERNATIVE_CAREER_CATALOG,
  COURSE_EXAM_SCENARIOS,
  DEPLOYMENT_CATALOG,
  ENLISTMENT_SPECS,
  UNIT_DUTIES_CATALOG,
} from '../game/selection';
import type {
  CharacterState,
  DomicileRegionId,
  EnlistmentPathId,
  Matra,
  SelectionStageName,
  TacticalStance,
  UnitDutyId,
} from '../game/types';
import { RankInsignia } from './RankInsignia';
import {
  SpecialAssignmentsSection,
  type OperationStageResultRecord,
} from './SpecialAssignmentsSection';

interface CareerPanelProps {
  character: CharacterState;
  onEnlist: (
    matra: Matra,
    path: EnlistmentPathId,
    korpsId: string
  ) => void;
  onRecordEnlistmentFail: (
    path: EnlistmentPathId,
    stage: SelectionStageName,
    reasons: string[]
  ) => void;
  onPromote: () => void;
  onTakeCourse: (courseId: string, options?: { honors?: boolean }) => void;
  onPerformUnitDuty?: (dutyId: UnitDutyId) => void;
  onChangeKorps: (korpsId: string) => void;
  onStartDeployment: (deploymentId: string) => void;
  onExecuteSpecialAssignment: (assignmentId: string, stance: TacticalStance) => void;
  onExecuteOperationChain?: (
    assignmentId: string,
    stance: TacticalStance,
    stageResults: OperationStageResultRecord[]
  ) => void;
  onRequestEarlyRetirement: () => void;
  onOpenTraining: () => void;
  onOpenActions?: () => void;
  onOpenShadow?: () => void;
  onApplyCivilianJob?: (offerId: string, interviewBonus: number) => void;
  onResignCivilianJob?: () => void;
  onChangeDomicile?: (regionId: DomicileRegionId) => void;
  onResolveCommandMiniGame?: (
    kind: 'staff_triage' | 'leadership_eval',
    scoreBonus: number
  ) => void;
  onRunCareerDailyWork?: (mode: WorkTaskPriorityMode) => void;
  onApplyInstitution?: (institutionId: string) => void;
  onNetworkInstitution?: (institutionId: string) => void;
  onPromoteInstitution?: (institutionId: string) => void;
}

type SelectionStage = 'idle' | 'stage1_rikkes' | 'stage2_psikotes' | 'stage3_pantukhir';

export function CareerPanel({
  character,
  onEnlist,
  onRecordEnlistmentFail,
  onPromote,
  onTakeCourse,
  onPerformUnitDuty,
  onChangeKorps,
  onStartDeployment,
  onExecuteSpecialAssignment,
  onExecuteOperationChain,
  onRequestEarlyRetirement,
  onOpenTraining,
  onOpenActions,
  onOpenShadow,
  onApplyCivilianJob,
  onResignCivilianJob,
  onChangeDomicile,
  onResolveCommandMiniGame,
  onRunCareerDailyWork,
  onApplyInstitution,
  onNetworkInstitution,
  onPromoteInstitution,
}: CareerPanelProps) {
  const initialMatra: Matra =
    character.dreamMatra !== 'BEBAS' ? character.dreamMatra : 'AD';
  const [selectedMatra, setSelectedMatra] = useState<Matra>(initialMatra);
  const [selectedKorps, setSelectedKorps] = useState<string>(
    KORPS_BY_MATRA[initialMatra][0].id
  );
  const [activePath, setActivePath] = useState<EnlistmentPathId | null>(null);
  const [stage, setStage] = useState<SelectionStage>('idle');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [confirmRetire, setConfirmRetire] = useState(false);
  const [examCourseId, setExamCourseId] = useState<string | null>(null);
  const [examAnswers, setExamAnswers] = useState<Record<string, number>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [satgasBriefingId, setSatgasBriefingId] = useState<string | null>(null);
  const [satgasStage, setSatgasStage] = useState<1 | 2>(1);
  const [satgasPlanNotes, setSatgasPlanNotes] = useState<string[]>([]);
  const [interviewOfferId, setInterviewOfferId] = useState<string | null>(null);
  const [interviewRound, setInterviewRound] = useState<1 | 2 | 3>(1);
  const [interviewPts, setInterviewPts] = useState<number>(0);
  const [cmdMiniGame, setCmdMiniGame] = useState<'staff_triage' | 'leadership_eval' | null>(null);
  const [cmdRound, setCmdRound] = useState<1 | 2 | 3>(1);
  const [cmdScore, setCmdScore] = useState<number>(0);
  const [selectedInstId, setSelectedInstId] = useState<string>('');
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<string>('ALL');

  const currentRank = getRankDef(character.rankOrder);
  const promoCheck = checkPromotionEligibility(character);
  const isTniActive = character.track !== 'SIPIL' && character.track !== 'PENSIUN';
  const locProfile = ensureLocationProfile(character);
  const currentLoc = locProfile.currentLocation;
  const currentMonth = character.simClock?.month ?? 1;
  const regionalOffers = useMemo(() => {
    let seed = 17 + currentMonth * 31;
    const seededRng = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    return generateRegionalJobOffers(character, currentLoc, seededRng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLoc, currentMonth, character.age, character.track, character.hasS1Degree]);
  const civOffersBase =
    character.civilianCareer?.jobOffers?.length
      ? character.civilianCareer.jobOffers
      : generateCivilianJobOffers(character);
  const civOffers = [...civOffersBase, ...regionalOffers.filter((r) => !civOffersBase.some((b) => b.id === r.id))];
  const institutions = ensureInstitutionsForWorld(character);
  const selectedInst =
    institutions.find((i) => i.id === selectedInstId) ??
    institutions.find((i) => i.regionId === locProfile.currentLocation) ??
    institutions[0];
  const activeDomicile = locProfile.currentLocation ?? character.domicile ?? 'Magelang';

  const renderDomicileCard = () =>
    onChangeDomicile ? (
      <div
        data-testid="domicile-relocation-card"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#C99A2E] uppercase">
            <MapPin className="h-3.5 w-3.5" />
            <span>Domisili &amp; Mutasi Wilayah ({DOMICILE_REGIONS[activeDomicile].label})</span>
          </div>
          <span className="font-mono text-[10px] text-[#9CA69B]">
            Indeks Biaya {DOMICILE_REGIONS[activeDomicile].costOfLivingMult.toFixed(2)}x · Gaji{' '}
            {DOMICILE_REGIONS[activeDomicile].salaryMult.toFixed(2)}x
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {(Object.keys(DOMICILE_REGIONS) as DomicileRegionId[]).map((regId) => {
            const reg = DOMICILE_REGIONS[regId];
            const current = activeDomicile === regId;
            return (
              <button
                key={regId}
                type="button"
                disabled={current || Boolean(character.prisonState)}
                onClick={() => onChangeDomicile(regId)}
                className={`rounded border px-2 py-1.5 text-left text-[10px] cursor-pointer ${
                  current
                    ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#F3F1EB]'
                    : 'border-[#283129] bg-[#111512] text-[#B2BBB0] hover:border-[#C99A2E] disabled:opacity-45'
                }`}
              >
                <div className="font-bold text-[#EAE5D9]">{reg.label}</div>
                <div className="font-mono text-[9px] text-[#C99A2E]">
                  {current ? 'Aktif' : `Pindah ${regId === 'Luar Negeri' ? '12 Jt' : '2,5 Jt'}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  const renderCareerDailyWorkCard = () => {
    if (!onRunCareerDailyWork) return null;
    const hasActiveWork =
      isTniActive ||
      Boolean(character.civilianCareer?.roleId) ||
      (character.assets ?? []).some((a) => a.category === 'usaha') ||
      Boolean(character.alternativeCareer);
    const done = Boolean(character.dailyWorkDoneToday);
    return (
      <div
        data-testid="career-daily-work-card"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
              Fokus Tugas Kerja Harian (Career 3.0)
            </div>
            <p className="text-[11px] text-[#9CA69B]">
              Pilih prioritas kerja hari ini untuk meningkatkan kinerja, reputasi, atau insentif lembur (1x/hari).
            </p>
          </div>
          <span
            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
              done
                ? 'border-[#2A4B33] bg-[#142318] text-[#4ADE80]'
                : 'border-[#364137] bg-[#111512] text-[#D4AF37]'
            }`}
          >
            {done ? 'TUNTAS HARI INI' : hasActiveWork ? 'SIAP BEKERJA' : 'BUTUH KARIER/USAHA'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {(
            [
              { id: 'STRATEGIS', label: 'Strategis', sub: '+Cerdas · +4 Kinerja' },
              { id: 'OPERASIONAL', label: 'Operasional', sub: '+Disiplin · +5 Kinerja' },
              { id: 'PELAYANAN_KLIEN', label: 'Klien / Mitra', sub: '+Rep · Insentif' },
              { id: 'LEMBUR_MAKSIMAL', label: 'Lembur Penuh', sub: '+7 Kinerja · +180 Rb' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              data-work-mode={mode.id}
              disabled={!hasActiveWork || done || !character.alive || Boolean(character.prisonState)}
              onClick={() => onRunCareerDailyWork(mode.id)}
              className="rounded border border-[#343E35] bg-[#111512] p-2 text-left hover:border-[#C99A2E] disabled:opacity-45 cursor-pointer"
            >
              <div className="text-[11px] font-bold text-[#F3F1EB]">{mode.label}</div>
              <div className="font-mono text-[9px] text-[#C99A2E]">{mode.sub}</div>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderLivingInstitutionsCard = () => {
    if (!selectedInst) return null;
    const dagValid = validateInstitutionDag(selectedInst);
    const cultureBars: { key: keyof typeof selectedInst.culture; label: string }[] = [
      { key: 'meritocracy', label: 'Meritokrasi' },
      { key: 'bureaucracy', label: 'Birokrasi' },
      { key: 'innovation', label: 'Inovasi' },
      { key: 'discipline', label: 'Disiplin' },
      { key: 'transparency', label: 'Transparansi' },
      { key: 'employeeWelfare', label: 'Kesejahteraan' },
      { key: 'internalCompetition', label: 'Kompetisi' },
      { key: 'leadershipQuality', label: 'Kepemimpinan' },
    ];
    return (
      <div
        data-testid="living-institutions-card"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
            <Network className="h-3.5 w-3.5" />
            <span>Institusi Hidup &amp; Hierarki Organisasi ({institutions.length})</span>
          </div>
          <span className="font-mono text-[10px] text-[#4ADE80]">
            DAG: {dagValid ? 'Bebas Siklus (Valid)' : 'Perlu Audit'}
          </span>
        </div>

        <select
          aria-label="Pilih Institusi Hidup"
          data-testid="institution-selector"
          value={selectedInst.id}
          onChange={(e) => setSelectedInstId(e.target.value)}
          className="w-full rounded border border-[#364137] bg-[#111512] px-2.5 py-1.5 text-xs font-semibold text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
        >
          {institutions.map((inst) => (
            <option key={inst.id} value={inst.id}>
              {inst.name} ({inst.regionId} · {inst.category})
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4">
          <div className="rounded border border-[#283129] bg-[#111512] p-2">
            <span className="text-[#9CA69B]">Pimpinan</span>
            <div className="font-bold text-[#F3F1EB] truncate">{selectedInst.leadershipName}</div>
          </div>
          <div className="rounded border border-[#283129] bg-[#111512] p-2">
            <span className="text-[#9CA69B]">Kesehatan Org.</span>
            <div className="font-bold text-[#4ADE80]">{Math.round(selectedInst.health)}/100</div>
          </div>
          <div className="rounded border border-[#283129] bg-[#111512] p-2">
            <span className="text-[#9CA69B]">Reputasi</span>
            <div className="font-bold text-[#D4AF37]">{Math.round(selectedInst.reputation)}/100</div>
          </div>
          <div className="rounded border border-[#283129] bg-[#111512] p-2">
            <span className="text-[#9CA69B]">Lowongan</span>
            <div className="font-bold text-[#EAE5D9]">{selectedInst.vacancies} Posisi</div>
          </div>
        </div>

        <div className="text-[11px] text-[#B2BBB0]">
          <span className="font-semibold text-[#EAE5D9]">Mandat:</span> {selectedInst.strategicObjective}
        </div>

        {/* 8 Culture Bars */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-4">
          {cultureBars.map((c) => {
            const val = Math.round(selectedInst.culture[c.key]);
            return (
              <div key={c.key} className="space-y-0.5">
                <div className="flex justify-between font-mono text-[9px]">
                  <span className="text-[#9CA69B]">{c.label}</span>
                  <span className="text-[#EAE5D9]">{val}</span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-[#242C25]">
                  <div className="h-full bg-[#C99A2E]" style={{ width: `${Math.min(100, val)}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Organizational Hierarchy Nodes */}
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] font-bold text-[#9CA69B] uppercase">
            Struktur Hierarki Jabatan
          </div>
          <div className="space-y-1">
            {[...selectedInst.hierarchy]
              .sort((a, b) => a.level - b.level)
              .map((node) => (
                <div
                  key={node.nodeId}
                  style={{ marginLeft: `${Math.min(3, Math.max(0, node.level - 1)) * 12}px` }}
                  className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-[11px] ${
                    node.isPlayer
                      ? 'border-[#C99A2E] bg-[#C99A2E]/15 text-[#F3F1EB]'
                      : 'border-[#283129] bg-[#111512] text-[#C8CFC6]'
                  }`}
                >
                  <div>
                    <span className="font-bold">{node.title}</span>
                    <span className="ml-1.5 text-[10px] text-[#9CA69B]">
                      · {node.holderName} {node.isPlayer ? '(Anda)' : ''}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] text-[#D4AF37]">
                    Lv.{node.level} · Komp {Math.round(node.competence)}
                  </span>
                </div>
              ))}
          </div>
        </div>

        {/* Interactive Living Institution Actions */}
        {(() => {
          const playerNode = selectedInst.hierarchy.find((n) => n.isPlayer);
          const blocked = !character.alive || Boolean(character.prisonState);
          return (
            <div className="space-y-2 border-t border-[#262E27] pt-2.5">
              <div className="flex flex-wrap gap-2">
                {!playerNode && onApplyInstitution && (
                  <button
                    type="button"
                    data-testid="inst-apply-btn"
                    disabled={blocked || character.age < 18 || selectedInst.vacancies <= 0}
                    onClick={() => onApplyInstitution(selectedInst.id)}
                    className="rounded bg-[#C99A2E] px-3 py-1.5 text-[11px] font-bold text-[#111512] hover:bg-[#DFB244] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    {character.age < 18
                      ? 'Gabung Institusi (Min. 18 Thn)'
                      : selectedInst.vacancies <= 0
                      ? 'Formasi Penuh'
                      : `Gabung Institusi (${selectedInst.vacancies} Lowong)`}
                  </button>
                )}

                {onNetworkInstitution && (
                  <button
                    type="button"
                    data-testid="inst-network-btn"
                    disabled={blocked}
                    onClick={() => onNetworkInstitution(selectedInst.id)}
                    className="rounded border border-[#49574A] bg-[#1D241E] px-3 py-1.5 text-[11px] font-semibold text-[#EAE5D9] hover:border-[#C99A2E] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    {playerNode ? 'Koordinasi & Tingkatkan Kompetensi' : 'Jalin Relasi & Lobi'}
                  </button>
                )}

                {playerNode && onPromoteInstitution && playerNode.level > 1 && (
                  <button
                    type="button"
                    data-testid="inst-promote-btn"
                    disabled={blocked}
                    onClick={() => onPromoteInstitution(selectedInst.id)}
                    className="rounded border border-[#C99A2E]/70 bg-[#222417] px-3 py-1.5 text-[11px] font-bold text-[#FDE047] hover:bg-[#2F321E] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    Ajukan Promosi Jabatan (Lv.{playerNode.level - 1})
                  </button>
                )}

                {playerNode && playerNode.level === 1 && (
                  <span className="inline-flex items-center rounded border border-[#2A4B33] bg-[#142318] px-2.5 py-1 font-mono text-[10px] font-bold text-[#4ADE80]">
                    Puncak Hierarki (Pimpinan Utama)
                  </span>
                )}
              </div>

              {selectedInst.recentEvents[0] && (
                <div className="rounded border border-[#242C25] bg-[#111512] px-2.5 py-1.5 text-[10px] text-[#9CA69B]">
                  <span className="font-mono font-bold text-[#C99A2E]">Kabar Org:</span>{' '}
                  {selectedInst.recentEvents[0]}
                </div>
              )}
            </div>
          );
        })()}
      </div>
    );
  };

  const renderRegionalLaborMarket = () => {
    if (!onApplyCivilianJob) return null;
    const filteredOffers =
      selectedSectorFilter === 'ALL'
        ? regionalOffers
        : regionalOffers.filter((o) => o.industry === selectedSectorFilter);
    return (
      <div
        data-testid="regional-labor-market"
        className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
              Bursa Kerja Regional 12 Sektor ({locProfile.currentLocation})
            </div>
            <p className="text-[11px] text-[#9CA69B]">
              Lowongan dinamis dipengaruhi indeks ekonomi, era, dan persaingan pelamar di {locProfile.currentLocation}.
            </p>
          </div>
          <select
            aria-label="Filter Sektor Pekerjaan"
            value={selectedSectorFilter}
            onChange={(e) => setSelectedSectorFilter(e.target.value)}
            className="rounded border border-[#364137] bg-[#111512] px-2.5 py-1 text-[11px] text-[#F3F1EB]"
          >
            <option value="ALL">Semua 12 Sektor</option>
            {JOB_SECTOR_CATALOG.map((sec) => (
              <option key={sec.sector} value={sec.sector}>
                {sec.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          {filteredOffers.slice(0, 6).map((offer) => {
            const s1Blocked = Boolean(offer.requiresS1 && !character.hasS1Degree);
            const ageBlocked = character.age < 17;
            return (
              <div
                key={offer.id}
                data-regional-offer={offer.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#283129] bg-[#111512] p-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-[#F3F1EB]">{offer.roleTitle}</span>
                    <span className="rounded border border-[#364137] bg-[#181C18] px-1.5 py-0.5 font-mono text-[9px] text-[#D4AF37]">
                      {offer.industry}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#9CA69B]">
                    {offer.companyName} · {offer.contractType} · {offer.applicantCount} Pelamar
                  </div>
                  <div className="font-mono text-[10px] text-[#4ADE80]">
                    {formatIdr(offer.salaryMinIdr)} – {formatIdr(offer.salaryMaxIdr)}/bln
                  </div>
                </div>
                <button
                  type="button"
                  disabled={ageBlocked || s1Blocked || Boolean(character.prisonState)}
                  onClick={() => {
                    setInterviewOfferId(offer.id);
                    setInterviewRound(1);
                    setInterviewPts(0);
                  }}
                  className="rounded bg-[#C99A2E] px-2.5 py-1.5 text-[11px] font-bold text-[#111512] hover:bg-[#DFB244] disabled:opacity-40 cursor-pointer"
                >
                  {ageBlocked ? 'Min. 17' : s1Blocked ? 'Butuh S1' : 'Lamar'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderCivilianCareerEcosystem = () => {
    if (!onApplyCivilianJob) return null;
    const civ = character.civilianCareer;
    const activeRole = Boolean(civ?.roleId);
    const activeInterviewOffer = interviewOfferId
      ? civOffers.find((o) => o.id === interviewOfferId) ?? null
      : null;

    return (
      <div
        data-testid="civilian-career-market"
        className="space-y-3 rounded-lg border border-[#2C352D] bg-[#161B17] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
              <Briefcase className="h-3.5 w-3.5" />
              <span>
                {character.track === 'PENSIUN'
                  ? 'Karier Kedua Purnawirawan (Bursa Kerja Sipil 6 Jalur)'
                  : 'Ekosistem Karier Sipil (6 Jalur & Bursa Lowongan)'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#9CA69B]">
              Korporasi, ASN, Profesi Ahli, Layanan Publik, Wirausaha &amp; Politik. Lulus masa percobaan &amp; raih promosi level 1–5.
            </p>
          </div>
          {activeRole && civ && onResignCivilianJob && (
            <button
              type="button"
              onClick={onResignCivilianJob}
              className="rounded border border-[#5B2323] bg-[#241313] px-2.5 py-1 text-[11px] font-bold text-[#FCA5A5] hover:bg-[#321919] cursor-pointer"
            >
              Resign Jabatan
            </button>
          )}
        </div>

        {activeRole && civ && (
          <div className="rounded border border-[#C99A2E]/60 bg-[#1B1E14] p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-[#F3F1EB]">
                  {civ.roleTitle} (Level {civ.level}/{civ.maxLevel})
                </div>
                <div className="text-[11px] text-[#B2BBB0]">
                  {civ.companyName} · Kinerja {Math.round(civ.performanceScore)}/100 · Kepuasan Atasan{' '}
                  {Math.round(civ.employerSatisfaction)}%
                </div>
              </div>
              <div className="text-right font-mono">
                <div className="font-bold text-[#4ADE80]">{formatIdr(civ.monthlySalaryIdr)}/bln</div>
                <div className="text-[10px] text-[#C99A2E]">
                  {civ.probationMonthsLeft > 0
                    ? `Masa Percobaan: ${civ.probationMonthsLeft} bln`
                    : `Masa Kerja: ${civ.monthsInRole} bln`}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeInterviewOffer ? (
          <div
            data-testid="civilian-interview-minigame"
            className="space-y-2.5 rounded border border-[#C99A2E] bg-[#111512] p-3"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#C99A2E]">
                WAWANCARA KERJA ({interviewRound}/3): {activeInterviewOffer.roleTitle}
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  data-testid="interview-auto-resolve"
                  onClick={() => {
                    const id = activeInterviewOffer.id;
                    setInterviewOfferId(null);
                    onApplyCivilianJob(id, 18);
                  }}
                  className="rounded border border-[#3E4A3F] bg-[#1A211B] px-2 py-0.5 font-mono text-[10px] text-[#EAE5D9] cursor-pointer"
                >
                  Auto-Resolve
                </button>
                <button
                  type="button"
                  onClick={() => setInterviewOfferId(null)}
                  className="text-[11px] text-[#9CA69B] cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>

            <p className="text-xs text-[#F3F1EB]">
              {interviewRound === 1
                ? 'Ronde 1: Penguji menanyakan pendekatan manajemen target di bawah tenggat ketat.'
                : interviewRound === 2
                ? 'Ronde 2: Bagaimana sikap Anda menghadapi konflik prioritas antar-divisi?'
                : 'Ronde 3: Komitmen integritas dan kesiapan penempatan wilayah?' }
            </p>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {(
                interviewRound === 1
                  ? [
                      { label: 'Paparkan rencana metrik & mitigasi risiko terukur', pts: 12 },
                      { label: 'Jawab normatif mengikuti prosedur umum saja', pts: 4 },
                    ]
                  : interviewRound === 2
                  ? [
                      { label: 'Koordinasi lintas tim dengan data objektif & tenggat jelas', pts: 12 },
                      { label: 'Serahkan seluruh keputusan kepada atasan langsung', pts: 5 },
                    ]
                  : [
                      { label: 'Siap penuh menjaga pakta integritas & mutasi wilayah', pts: 14 },
                      { label: 'Minta kelonggaran jam kerja dan menolak mutasi', pts: 2 },
                    ]
              ).map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    const nextPts = interviewPts + opt.pts;
                    if (interviewRound < 3) {
                      setInterviewPts(nextPts);
                      setInterviewRound((interviewRound + 1) as 1 | 2 | 3);
                    } else {
                      const id = activeInterviewOffer.id;
                      setInterviewOfferId(null);
                      onApplyCivilianJob(id, nextPts);
                    }
                  }}
                  className="rounded border border-[#343E35] bg-[#161B17] p-2.5 text-left text-[11px] font-semibold text-[#EAE5D9] hover:border-[#C99A2E] cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {civOffers.slice(0, 6).map((offer) => {
              const s1Blocked = Boolean(offer.requiresS1 && !character.hasS1Degree);
              const skckBlocked = Boolean(
                !character.skckClean &&
                  (offer.category === 'CIVIL_SERVICE' || offer.category === 'PUBLIC_SERVICE')
              );
              const ageBlocked = character.age < 17;
              return (
                <div
                  key={offer.id}
                  data-civilian-offer={offer.roleId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#283129] bg-[#111512] p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#F3F1EB]">{offer.roleTitle}</div>
                    <div className="text-[11px] text-[#9CA69B]">
                      {offer.companyName} · {offer.location} · Min Cerdas {offer.minIntellect}
                      {offer.requiresS1 ? ' · Wajib S1' : ''}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#4ADE80]">
                      {formatIdr(offer.monthlySalaryIdr)}/bln · Kuota {offer.openingsLeft}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={ageBlocked || s1Blocked || skckBlocked || Boolean(character.prisonState)}
                      onClick={() => {
                        setInterviewOfferId(offer.id);
                        setInterviewRound(1);
                        setInterviewPts(0);
                      }}
                      className="rounded bg-[#C99A2E] px-2.5 py-1.5 text-[11px] font-bold text-[#111512] hover:bg-[#DFB244] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                    >
                      {ageBlocked
                        ? 'Min. 17 Thn'
                        : s1Blocked
                        ? 'Butuh S1'
                        : skckBlocked
                        ? 'Butuh SKCK'
                        : 'Wawancara'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const handleSelectMatra = (m: Matra) => {
    setSelectedMatra(m);
    setSelectedKorps(KORPS_BY_MATRA[m][0].id);
  };

  const beginGauntlet = (path: EnlistmentPathId) => {
    setActivePath(path);
    setAnswers({});
    setStage('stage1_rikkes');
  };

  const cancelGauntlet = () => {
    setStage('idle');
    setActivePath(null);
    setAnswers({});
  };

  if (character.track === 'SIPIL') {
    const trainedDrills = getTrainedDrillCount(character.samaptaBreakdown);
    const korpsList = KORPS_BY_MATRA[selectedMatra];
    const academyAccess = hasAcademyAccess(character);
    const pastAllCaps = isPastAllTniAgeCaps(character);
    const traits = character.traits ?? [];
    const altSpec = character.alternativeCareer
      ? ALTERNATIVE_CAREER_CATALOG.find((a) => a.id === character.alternativeCareer)
      : null;

    if (stage !== 'idle' && activePath) {
      const spec = ENLISTMENT_SPECS.find((s) => s.id === activePath) ?? ENLISTMENT_SPECS[0];
      const stage1 = evaluateSelectionStage1(character, activePath);
      const questions = getPsikotesQuestionsForPath(activePath);
      const allAnswered = questions.every((q) => typeof answers[q.id] === 'number');
      const correctCount = questions.reduce(
        (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
        0
      );
      const pantukhir = evaluatePantukhir(
        character,
        activePath,
        correctCount,
        questions.length
      );
      const canReportStage1Fail =
        !character.enlistmentAttemptedThisYear &&
        character.age >= spec.minAge &&
        character.age <= spec.maxAge;

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#343E35] bg-[#161B17] p-4">
            <div>
              <div className="text-xs font-semibold text-[#C99A2E]">
                {getMatraFullName(selectedMatra)} · Korps {selectedKorps} · Tingkat {spec.difficultyLabel}
              </div>
              <h2 className="font-display text-xl font-bold text-[#F3F1EB]">
                SELEKSI MASUK: {spec.title.toUpperCase()}
              </h2>
            </div>
            <button
              type="button"
              onClick={cancelGauntlet}
              className="rounded border border-[#3A453B] bg-[#1D241E] px-3 py-1.5 text-xs font-semibold text-[#D6D3CB] hover:bg-[#263027] cursor-pointer"
            >
              Kembali ke Daftar Jalur
            </button>
          </div>

          {/* Step Indicator Strip */}
          <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold">
            <div
              className={`rounded border px-2 py-2 ${
                stage === 'stage1_rikkes'
                  ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#F3F1EB]'
                  : 'border-[#2C352D] bg-[#141915] text-[#9CA69B]'
              }`}
            >
              1. Rikmin, Litpers &amp; Rikkes
            </div>
            <div
              className={`rounded border px-2 py-2 ${
                stage === 'stage2_psikotes'
                  ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#F3F1EB]'
                  : 'border-[#2C352D] bg-[#141915] text-[#9CA69B]'
              }`}
            >
              2. Psikotes ({questions.length} Soal)
            </div>
            <div
              className={`rounded border px-2 py-2 ${
                stage === 'stage3_pantukhir'
                  ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#F3F1EB]'
                  : 'border-[#2C352D] bg-[#141915] text-[#9CA69B]'
              }`}
            >
              3. Samapta &amp; Pantukhir
            </div>
          </div>

          {/* STAGE 1 */}
          {stage === 'stage1_rikkes' && (
            <div className="space-y-4 rounded-lg border border-[#2C352D] bg-[#171C18] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
                    Pemeriksaan Administrasi, Litpers, SKCK &amp; Kesehatan (Rikkes)
                  </h3>
                  <p className="text-xs text-[#B2BBB0]">
                    SKCK: {character.skckClean ? 'Bersih (Memenuhi Syarat)' : 'Tercatat Pelanggaran'} · Litpers:{' '}
                    {traits.includes('Catatan Keluarga Kelam') ? 'Gagal (Catatan Keluarga Kelam)' : 'Bersih'}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-[11px] text-[#9CA69B]">Nilai Rikkes</div>
                  <div className="text-xl font-bold text-[#C99A2E]">{stage1.rikkesScore}/100</div>
                </div>
              </div>

              {stage1.passed ? (
                <div className="rounded border border-[#2A4B33] bg-[#16271B] p-3 text-xs text-[#86EFAC]">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Lulus Pemeriksaan Administrasi &amp; Kesehatan! Siap mengikuti Tes Psikotes.</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 rounded border border-[#5B2323] bg-[#261414] p-3 text-xs text-[#FCA5A5]">
                  <div className="font-semibold">
                    Gugur pada Tahap {stage1.failedStage} — Penyebab Spesifik:
                  </div>
                  <ul className="list-disc space-y-1 pl-4">
                    {stage1.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-2.5">
                {stage1.passed ? (
                  <button
                    type="button"
                    onClick={() => setStage('stage2_psikotes')}
                    className="rounded-md bg-[#C99A2E] px-5 py-2.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
                  >
                    Lanjut ke Tahap 2: Tes Psikotes
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={cancelGauntlet}
                      className="rounded-md border border-[#3E4A3F] bg-[#202721] px-4 py-2 text-xs font-semibold text-[#F3F1EB] hover:bg-[#2B352C] cursor-pointer"
                    >
                      Mundur &amp; Siapkan Diri
                    </button>
                    {canReportStage1Fail && (
                      <button
                        type="button"
                        data-record-fail-stage1="true"
                        onClick={() => {
                          onRecordEnlistmentFail(activePath, stage1.failedStage, stage1.reasons);
                          cancelGauntlet();
                        }}
                        className="rounded border border-[#7C2D2D] bg-[#2D1717] px-4 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#3A1E1E] cursor-pointer"
                      >
                        Terima Hasil Gugur Tahap {stage1.failedStage} (Masa Tunggu)
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* STAGE 2 */}
          {stage === 'stage2_psikotes' && (
            <div className="space-y-4 rounded-lg border border-[#2C352D] bg-[#171C18] p-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
                  Ujian Psikotes &amp; Pengetahuan Kebangsaan ({spec.psikotesDifficulty.toUpperCase()})
                </h3>
                <p className="text-xs text-[#B2BBB0]">
                  Jawab seluruh {questions.length} pertanyaan berikut dengan cermat untuk penilaian Sidang Pantukhir.
                </p>
              </div>

              <div className="space-y-4">
                {questions.map((q, qIdx) => (
                  <div key={q.id} className="rounded border border-[#2B342C] bg-[#111512] p-3.5">
                    <p className="text-xs font-semibold text-[#F3F1EB]">
                      {qIdx + 1}. {q.prompt}
                    </p>
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {q.options.map((opt, optIdx) => {
                        const chosen = answers[q.id] === optIdx;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`rounded border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                              chosen
                                ? 'border-[#C99A2E] bg-[#C99A2E]/20 font-semibold text-[#F3F1EB]'
                                : 'border-[#2E382F] bg-[#171C18] text-[#B2BBB0] hover:border-[#4A574B] hover:text-[#F3F1EB]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStage('stage1_rikkes')}
                  className="rounded border border-[#3A453B] bg-[#1D241E] px-4 py-2 text-xs font-semibold text-[#D6D3CB] hover:bg-[#263027] cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={!allAnswered}
                  onClick={() => setStage('stage3_pantukhir')}
                  className="rounded-md bg-[#C99A2E] px-5 py-2.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Kirim Jawaban ke Sidang Pantukhir
                </button>
              </div>
            </div>
          )}

          {/* STAGE 3 */}
          {stage === 'stage3_pantukhir' && (
            <div className="space-y-4 rounded-lg border border-[#2C352D] bg-[#171C18] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
                    Evaluasi Jasmani Samapta &amp; Sidang Pantukhir Pusat
                  </h3>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-[#C99A2E]">
                    Benar Psikotes: {correctCount}/{questions.length} · {pantukhir.breakdown}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-[11px] text-[#9CA69B]">Nilai Gabungan</div>
                  <div
                    className={`text-2xl font-bold ${
                      pantukhir.passed ? 'text-[#4ADE80]' : 'text-[#EF4444]'
                    }`}
                  >
                    {pantukhir.compositeScore}/{pantukhir.passingScore}
                  </div>
                </div>
              </div>

              {character.samaptaScore < spec.minSamapta && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#7C5B10] bg-[#241D11] p-3 text-xs text-[#FCD34D]">
                  <span>
                    Skor Latihan Samapta kamu ({character.samaptaScore}) masih di bawah syarat minimal {spec.minSamapta}. Ikuti simulasi di tab Latihan Fisik!
                  </span>
                  <button
                    type="button"
                    onClick={onOpenTraining}
                    className="rounded bg-[#C99A2E] px-3 py-1.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] whitespace-nowrap cursor-pointer"
                  >
                    Buka Latihan Fisik
                  </button>
                </div>
              )}

              {pantukhir.passed ? (
                <div className="space-y-3">
                  <div className="rounded border border-[#2A4B33] bg-[#16271B] p-3 text-xs text-[#86EFAC]">
                    Selamat! Dewan Pantukhir menyatakan kamu memenuhi standar menjadi prajurit{' '}
                    <strong>{getMatraFullName(selectedMatra)}</strong> di Korps{' '}
                    <strong>{selectedKorps}</strong>.
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onEnlist(selectedMatra, activePath, selectedKorps);
                      cancelGauntlet();
                    }}
                    className="w-full rounded-md bg-[#C99A2E] px-5 py-3 text-sm font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
                  >
                    Lantik Resmi Sebagai Prajurit TNI
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded border border-[#5B2323] bg-[#261414] p-3 text-xs text-[#FCA5A5]">
                    Nilai akhir Pantukhir belum melampaui ambang batas kelulusan ({pantukhir.passingScore}) atau Samapta/cabang latihan belum mencukupi. Usia bertambah +1 tahun dan aktivitas masa tunggu tersedia di tab Aksi.
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const failReasons: string[] = [];
                        if (character.samaptaScore < spec.minSamapta) {
                          failReasons.push(`Nilai Samapta ${character.samaptaScore} belum mencapai minimal ${spec.minSamapta}`);
                        }
                        if (trainedDrills < spec.minTrainedDrills) {
                          failReasons.push(`Cabang latihan baru ${trainedDrills}/${spec.minTrainedDrills}`);
                        }
                        if (pantukhir.compositeScore < pantukhir.passingScore) {
                          failReasons.push(`Nilai gabungan Pantukhir ${pantukhir.compositeScore}/${pantukhir.passingScore}`);
                        }
                        onRecordEnlistmentFail(
                          activePath,
                          'Samapta / Pantukhir',
                          failReasons.length > 0 ? failReasons : [pantukhir.breakdown]
                        );
                        cancelGauntlet();
                      }}
                      className="rounded border border-[#7C2D2D] bg-[#2D1717] px-4 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#3A1E1E] cursor-pointer"
                    >
                      Terima Keputusan Gugur (Masa Tunggu)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {character.isJuntaLeader && (
          <div className="rounded-lg border border-[#C99A2E] bg-[#221F12] p-4 text-xs text-[#F3F1EB]">
            <div className="font-bold tracking-wider text-[#C99A2E] uppercase">
              Pemimpin Junta Militer
            </div>
            <p className="mt-1 text-[#D6D3CB]">
              Kudeta berhasil menempatkanmu di puncak kekuasaan negara di luar jalur birokrasi reguler.
            </p>
          </div>
        )}

        {(character.ptdh || character.prisonState || traits.includes('Catatan Keluarga Kelam')) && (
          <div
            data-testid="career-stigma-notice"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#7C2D2D] bg-[#241414] p-4 text-xs text-[#FCA5A5]"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-bold text-[#F87171]">
                {character.prisonState
                  ? 'SEDANG MENJALANI HUKUMAN PENJARA'
                  : character.ptdh
                  ? 'STATUS PTDH (PEMBERHENTIAN TIDAK DENGAN HORMAT)'
                  : 'STIGMA LITPERS: CATATAN KELUARGA KELAM'}
              </div>
              <p className="text-[#E5C7C7]">
                {character.prisonState
                  ? 'Karier TNI/Sipil dibekukan selama di Lapas. Jalankan aktivitas sel di Tab Aksi atau Tab Bayangan.'
                  : character.ptdh
                  ? 'Hak keanggotaan TNI dicabut permanen. Jalur bawah tanah Tier 3 kini terbuka di Tab Bayangan.'
                  : 'Pendaftar akan otomatis gugur di tahap Litpers. Tempuh bisnis sipil, warisi jaringan orang tua, atau Ganti Marga Identitas di Tab Bayangan.'}
              </p>
            </div>
            {onOpenShadow && (
              <button
                type="button"
                onClick={onOpenShadow}
                className="rounded bg-[#991B1B] px-3 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#B91C1C] whitespace-nowrap cursor-pointer"
              >
                Buka Tab Bayangan
              </button>
            )}
          </div>
        )}

        {/* Alternative Career Active Card if Past Hard Cap */}
        {altSpec && (
          <div
            data-testid="alt-career-card"
            className="rounded-lg border border-[#C99A2E]/70 bg-[#1B2219] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
                  <Briefcase className="h-4 w-4" />
                  <span>Jalan Pengabdian Lain · Karier Sipil Aktif</span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
                  {altSpec.title}
                </h3>
                <p className="text-xs font-semibold text-[#86EFAC]">
                  Jabatan: {altSpec.roleLabel} · Penghasilan {formatIdr(altSpec.annualIncomeIdr)}/thn
                </p>
                <p className="text-xs text-[#B2BBB0]">{altSpec.desc}</p>
                <p className="pt-1 text-[11px] text-[#FCD34D]">
                  Misi generasi penerus: Anakmu kelak mewarisi trait "Tuntaskan Mimpi Ayah" (+bonus Disiplin &amp; Fisik) untuk mencoba kembali gerbang TNI.
                </p>
              </div>
              {onOpenActions && (
                <button
                  type="button"
                  onClick={onOpenActions}
                  className="rounded-md bg-[#C99A2E] px-3.5 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Jalankan Tugas di Tab Aksi
                </button>
              )}
            </div>
          </div>
        )}

        {renderCareerDailyWorkCard()}
        {renderCivilianCareerEcosystem()}
        {renderRegionalLaborMarket()}
        {renderLivingInstitutionsCard()}
        {renderDomicileCard()}

        {/* Specific Failure Report & Waiting Period Callout */}
        {character.lastSelectionFailure && (
          <div
            data-testid="selection-failure-report"
            className="space-y-2 rounded-lg border border-[#7C2D2D] bg-[#241414] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#FCA5A5]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  LAPORAN KEGAGALAN SELEKSI TERAKHIR · TAHAP{' '}
                  {character.lastSelectionFailure.stage.toUpperCase()}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#FCD34D]">
                {character.lastSelectionFailure.pathLabel} · Usia {character.lastSelectionFailure.ageAtFailure} Thn
              </span>
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-[#F5CACA]">
              {character.lastSelectionFailure.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#5B2323] pt-2.5 text-[11px] text-[#E5C7C7]">
              <span>
                Masa Tunggu 1 Tahun aktif: Jalani Fisioterapi, Bimbel Jasmani/Psikotes, Kuliah S1 (buka Pa PK s.d. 28 thn), atau Kerja Paruh Waktu.
              </span>
              {onOpenActions && (
                <button
                  type="button"
                  onClick={onOpenActions}
                  className="rounded bg-[#C99A2E] px-3 py-1 font-bold text-[#111512] hover:bg-[#DFB244] whitespace-nowrap cursor-pointer"
                >
                  Buka Aktivitas Masa Tunggu
                </button>
              )}
            </div>
          </div>
        )}

        <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl font-bold tracking-wide text-[#F3F1EB]">
                REKRUTMEN BERTINGKAT PRAJURIT TNI
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#B2BBB0]">
                Batas usia keras: Tamtama &amp; Akademi (18–22 thn), Bintara (18–24 thn), dan Jalur Sarjana Pa PK (21–28 thn). Gagal 3x membuka trait permanen "Veteran Seleksi" (+8 Pantukhir).
              </p>
            </div>
            <div className="shrink-0 text-right font-mono text-xs tabular-nums">
              <div className={character.skckClean ? 'text-[#4ADE80]' : 'text-[#EF4444]'}>
                SKCK: {character.skckClean ? 'BERSIH' : 'BERMASALAH'}
              </div>
              <div className="mt-0.5 text-[#C99A2E]">
                Rapor: {character.schoolGradeAvg}/100 · Cabang: {trainedDrills}/5
              </div>
              <div className="mt-0.5 text-[#B2BBB0]">
                Gagal Seleksi: {character.failedEnlistmentCount}x{' '}
                {traits.includes('Veteran Seleksi') ? '(Veteran Aktif)' : `(${Math.max(0, 3 - character.failedEnlistmentCount)}x lg -> Veteran)`}
              </div>
            </div>
          </div>

          {pastAllCaps && !altSpec && (
            <div className="mt-3 rounded border border-[#7C5B10] bg-[#241D11] p-3 text-xs text-[#FCD34D]">
              Usiamu telah melewati batas maksimal rekrutmen aktif TNI. Jalankan kronometer waktu hingga pergantian tahun usia untuk menentukan Jalan Pengabdian Lain atau lanjutkan dinasti ke generasi penerus.
            </div>
          )}

          {/* Matra selector */}
          <div className="mt-4">
            <div className="mb-1.5 text-xs font-medium text-[#9CA69B]">
              Pilih Matra Angkatan:
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['AD', 'AL', 'AU'] as Matra[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleSelectMatra(m)}
                  className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedMatra === m
                      ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#F3F1EB]'
                      : 'border-[#2E382F] bg-[#111512] text-[#9CA69B] hover:text-[#F3F1EB]'
                  }`}
                >
                  {m === 'AD' ? 'TNI AD (Darat)' : m === 'AL' ? 'TNI AL (Laut)' : 'TNI AU (Udara)'}
                </button>
              ))}
            </div>
          </div>

          {/* Korps selector */}
          <div className="mt-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#9CA69B]">
                Pilih Kecabangan / Korps Penempatan:
              </span>
              <select
                value={selectedKorps}
                onChange={(e) => setSelectedKorps(e.target.value)}
                className="w-full rounded border border-[#364137] bg-[#111512] px-3 py-2 text-xs font-semibold text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
              >
                {korpsList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name} — {k.desc}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="space-y-3">
          {ENLISTMENT_SPECS.map((spec) => {
            const pathAgeOk = character.age >= spec.minAge && character.age <= spec.maxAge;
            const stage1Ok = evaluateSelectionStage1(character, spec.id).passed;
            const meetsAll =
              pathAgeOk &&
              !character.enlistmentAttemptedThisYear &&
              stage1Ok &&
              character.samaptaScore >= spec.minSamapta;

            let btnLabel = 'Mulai Seleksi 3 Tahap';
            if (character.enlistmentAttemptedThisYear) {
              btnLabel = 'Tunggu Periode Seleksi Berikutnya';
            } else if (character.age < spec.minAge) {
              btnLabel = `Tunggu Usia ${spec.minAge} (${character.age} thn)`;
            } else if (character.age > spec.maxAge) {
              btnLabel = `Lewat Batas Usia (${spec.maxAge} thn)`;
            }

            return (
              <div
                key={spec.id}
                data-enlistment-path={spec.id}
                className="rounded-lg border border-[#2C352D] bg-[#171C18] p-4"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#C99A2E]">
                      Pangkat Awal: {spec.startRankLabel} · Pendidikan: {spec.trainingYears} Thn · Batas Usia {spec.minAge}–{spec.maxAge} Thn
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#F3F1EB]">
                      {spec.title}
                    </h3>
                    <p className="mt-1 text-xs text-[#B2BBB0]">{spec.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!pathAgeOk || character.enlistmentAttemptedThisYear}
                    onClick={() => beginGauntlet(spec.id)}
                    className={`rounded-md px-4 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      meetsAll
                        ? 'bg-[#C99A2E] text-[#111512] hover:bg-[#DFB244]'
                        : 'border border-[#3C463D] bg-[#202721] text-[#D6D3CB] hover:bg-[#2A332B]'
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    {btnLabel}
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#262E27] pt-2.5 text-[11px] font-mono tabular-nums">
                  <span className={pathAgeOk ? 'text-[#4ADE80]' : 'text-[#EF4444]'}>
                    Usia {spec.minAge}–{spec.maxAge}
                  </span>
                  {spec.id === 'PERWIRA' && (
                    <span className={academyAccess ? 'text-[#4ADE80]' : 'text-[#EF4444]'}>
                      {academyAccess ? 'Jalur SMA Taruna/IPA Memenuhi' : 'Wajib SMA Taruna / IPA (82+)'}
                    </span>
                  )}
                  {spec.requiresS1 && (
                    <span className={character.hasS1Degree ? 'text-[#4ADE80]' : 'text-[#F59E0B]'}>
                      {character.hasS1Degree ? 'Ijazah S1 Aktif' : 'Wajib Kuliah S1'}
                    </span>
                  )}
                  <span className={character.schoolGradeAvg >= spec.minSchoolGrade ? 'text-[#4ADE80]' : 'text-[#9CA69B]'}>
                    Rapor {character.schoolGradeAvg}/{spec.minSchoolGrade}
                  </span>
                  <span className={trainedDrills >= spec.minTrainedDrills ? 'text-[#4ADE80]' : 'text-[#F59E0B]'}>
                    Cabang {trainedDrills}/{spec.minTrainedDrills}
                  </span>
                  <span className={character.samaptaScore >= spec.minSamapta ? 'text-[#4ADE80]' : 'text-[#F59E0B]'}>
                    Samapta {character.samaptaScore}/{spec.minSamapta}
                  </span>
                  <span className={character.stats.health >= spec.minHealth ? 'text-[#4ADE80]' : 'text-[#9CA69B]'}>
                    Kes {character.stats.health}/{spec.minHealth}
                  </span>
                  <span className={character.stats.fitness >= spec.minFitness ? 'text-[#4ADE80]' : 'text-[#9CA69B]'}>
                    Fisik {character.stats.fitness}/{spec.minFitness}
                  </span>
                  <span className={character.stats.discipline >= spec.minDiscipline ? 'text-[#4ADE80]' : 'text-[#9CA69B]'}>
                    Disiplin {character.stats.discipline}/{spec.minDiscipline}
                  </span>
                  <span className={character.stats.intellect >= spec.minIntellect ? 'text-[#4ADE80]' : 'text-[#9CA69B]'}>
                    Cerdas {character.stats.intellect}/{spec.minIntellect}
                  </span>
                  <span className={character.cashIdr >= spec.feeIdr ? 'text-[#4ADE80]' : 'text-[#9CA69B]'}>
                    Biaya {formatIdr(spec.feeIdr)}
                  </span>
                  {spec.requiresCleanSkck && (
                    <span className={character.skckClean ? 'text-[#4ADE80]' : 'text-[#EF4444]'}>
                      {character.skckClean ? 'SKCK Bersih' : 'Wajib SKCK Bersih'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Achievements Tracker visible even while preparing as civilian */}
        <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
          <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
            PENCAPAIAN KARIER &amp; KEHIDUPAN ({character.achievements.length}/{ACHIEVEMENT_CATALOG.length})
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ACHIEVEMENT_CATALOG.map((ach) => {
              const unlocked = character.achievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`rounded border px-3 py-2.5 text-xs ${
                    unlocked
                      ? 'border-[#C99A2E] bg-[#C99A2E]/10 text-[#F3F1EB]'
                      : 'border-[#262E27] bg-[#111512] text-[#7A8479]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>{ach.title}</span>
                    <span className="font-mono text-[10px] text-[#C99A2E]">
                      {unlocked ? 'TERCAPAI' : 'TERKUNCI'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-85">{ach.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const totalMonthlyPay =
    currentRank.monthlySalaryIdr + currentRank.benefit.positionAllowanceIdr;
  const korpsOptions = character.matra ? KORPS_BY_MATRA[character.matra] : [];

  return (
    <div className="space-y-5">
      {/* Current Rank & Jabatan Dossier Card */}
      <div className="rounded-lg border border-[#343E35] bg-[#161B17] p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <RankInsignia rankOrder={character.rankOrder} matra={character.matra} size="lg" />
            <div>
              <div className="text-xs text-[#C99A2E]">
                {getMatraFullName(character.matra)}
                {character.korps ? ` · Korps ${character.korps}` : ''} · Dinas {character.totalYearsServed} Thn
              </div>
              <h2 className="font-display text-2xl font-bold text-[#F3F1EB]">
                {getRankDisplayName(character.rankOrder, character.matra)}
              </h2>
              <p className="text-xs font-semibold text-[#E5E3DC]">
                Jabatan: {character.appointment}
              </p>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-[#B2BBB0]">
                Gaji + Tunjangan Jabatan: {formatIdr(totalMonthlyPay)} / bln
              </p>
            </div>
          </div>

          <div className="text-right font-mono tabular-nums">
            <div className="text-xs text-[#9CA69B]">Poin Jasa / Prestasi</div>
            <div className="text-xl font-bold text-[#F3F1EB]">{character.meritPoints}</div>
          </div>
        </div>

        {/* Promotion Box */}
        {character.track !== 'PENSIUN' && promoCheck.nextRank && (
          <div className="mt-4 rounded-md border border-[#2C352D] bg-[#111512] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-[#9CA69B]">
                  {promoCheck.bridgeName
                    ? `Pendidikan Alih Golongan: ${promoCheck.bridgeName}`
                    : `Target Kenaikan Pangkat Berikutnya · MDDP ${character.yearsInCurrentRank}/${currentRank.minYearsInRank} thn`}
                </div>
                <div className="font-display text-lg font-semibold text-[#F3F1EB]">
                  {getRankDisplayName(promoCheck.nextRank.order, character.matra)}
                </div>
              </div>
              <button
                type="button"
                disabled={!promoCheck.eligible}
                onClick={onPromote}
                className="rounded-md bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] transition-colors hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:bg-[#2A322B] disabled:text-[#7B857A] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ajukan Kenaikan Pangkat
              </button>
            </div>

            {/* Visual Promotion Progress Meters */}
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                {
                  label: 'MDDP (Masa Dinas)',
                  current: character.yearsInCurrentRank,
                  target: Math.max(1, currentRank.minYearsInRank),
                  unit: 'thn',
                },
                {
                  label: 'Samapta',
                  current: character.samaptaScore,
                  target: Math.max(1, promoCheck.nextRank.reqSamapta),
                  unit: '',
                },
                {
                  label: 'Poin Jasa',
                  current: character.meritPoints,
                  target: Math.max(1, promoCheck.nextRank.reqMerit),
                  unit: '',
                  isZeroOk: promoCheck.nextRank.reqMerit === 0,
                },
              ].map((meter) => {
                const pct = meter.isZeroOk
                  ? 100
                  : Math.min(100, Math.round((meter.current / meter.target) * 100));
                const met = meter.isZeroOk || meter.current >= meter.target;
                return (
                  <div
                    key={meter.label}
                    className="rounded border border-[#242C25] bg-[#161B17] px-2.5 py-2"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9CA69B]">{meter.label}</span>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          met ? 'text-[#4ADE80]' : 'text-[#E5E3DC]'
                        }`}
                      >
                        {meter.current}/{meter.isZeroOk ? 0 : meter.target}
                        {meter.unit ? ` ${meter.unit}` : ''}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#242C25]">
                      <div
                        className={`h-full transition-all duration-300 ${
                          met ? 'bg-[#4ADE80]' : 'bg-[#C99A2E]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {promoCheck.eligible ? (
              <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#4ADE80]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Seluruh persyaratan kepangkatan, jasa, &amp; Samapta terpenuhi!</span>
              </p>
            ) : (
              <ul className="mt-2.5 space-y-1 text-xs text-[#D6A645]">
                {promoCheck.reasons.map((r) => (
                  <li key={r} className="flex items-start gap-1.5">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Apex Rank Celebration (Bintang 4) */}
        {character.rankOrder === 21 && (
          <div className="mt-4 rounded-md border border-[#C99A2E] bg-[#C99A2E]/15 p-3.5">
            <div className="text-xs font-bold tracking-wider text-[#C99A2E] uppercase">
              Puncak Pengabdian Prajurit · Perwira Tinggi Bintang 4
            </div>
            <p className="mt-1 text-xs text-[#F3F1EB]">
              Kamu telah menapaki puncak tertinggi kepemimpinan {getMatraFullName(character.matra)} sebagai {getRankDisplayName(21, character.matra)}.
            </p>
          </div>
        )}

        {/* Purnawirawan Dossier Summary & Second Career */}
        {character.track === 'PENSIUN' && (
          <div className="mt-4 space-y-3">
            <div className="rounded-md border border-[#3E4A3F] bg-[#111512] p-3.5">
              <div className="text-xs font-bold tracking-wider text-[#C99A2E] uppercase">
                Status Purnawirawan Terhormat
              </div>
              <p className="mt-1 text-xs text-[#D6D3CB]">
                Purna tugas setelah mengabdi {character.totalYearsServed} tahun dengan pangkat puncak{' '}
                <span className="font-semibold text-[#F3F1EB]">
                  {getRankDisplayName(character.peakRankOrder, character.matra)}
                </span>
                , {character.medals.length} Satya Lencana, dan {character.certifications.length} brevet/sertifikasi. Kamu tetap menerima pensiun pokok dan dapat menempuh Karier Kedua di sektor sipil/politik.
              </p>
            </div>
            {renderCivilianCareerEcosystem()}
            {renderDomicileCard()}
          </div>
        )}

        {/* Early Retirement Option (15+ Years Served) */}
        {isTniActive && character.totalYearsServed >= 15 && !character.activeDeployment && (
          <div className="mt-4 border-t border-[#262E27] pt-3">
            {!confirmRetire ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#9CA69B]">
                  Memenuhi masa dinas 15+ tahun untuk pengajuan pensiun dini dengan pesangon dinas.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmRetire(true)}
                  className="rounded border border-[#49574A] bg-[#1C231D] px-3 py-1.5 text-xs font-semibold text-[#E5E3DC] hover:bg-[#252E26] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ajukan Pensiun Dini Terhormat
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#7C5B10] bg-[#241D11] p-3 text-xs">
                <span className="text-[#FCD34D]">
                  Konfirmasi purna tugas sekarang? Status beralih ke Purnawirawan dan menerima pesangon penuh.
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onRequestEarlyRetirement();
                      setConfirmRetire(false);
                    }}
                    className="rounded bg-[#C99A2E] px-3 py-1 font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
                  >
                    Sahkan Pensiun
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRetire(false)}
                    className="rounded border border-[#49574A] bg-[#1C231D] px-3 py-1 text-[#D6D3CB] hover:bg-[#252E26] cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Military Personnel Board Record & Command Mini-Games (v34) */}
      {isTniActive && (
        <div
          data-testid="military-board-record"
          className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
                DOSIER PERSONEL &amp; DEWAN SELEKSI KEPANGKATAN
              </h3>
              <p className="text-[11px] text-[#9CA69B]">
                NRP {character.militaryRecord?.nrp ?? '—'} · Kesatuan{' '}
                {character.militaryRecord?.currentUnit ?? 'Satuan Induk'} · Rekomendasi Komandan{' '}
                {character.militaryRecord?.supervisorEndorsement ?? 70}%
              </p>
            </div>
            {character.militaryRecord && character.militaryRecord.lastBoardTotalCandidates > 0 && (
              <span className="rounded border border-[#C99A2E]/60 bg-[#202318] px-2.5 py-1 font-mono text-[10px] font-bold text-[#C99A2E]">
                Peringkat Dewan Terakhir: #{character.militaryRecord.lastBoardQuotaRank}/
                {character.militaryRecord.lastBoardTotalCandidates} (Skor{' '}
                {character.militaryRecord.lastBoardScore})
              </span>
            )}
          </div>

          {onResolveCommandMiniGame && (
            <div className="space-y-2">
              {cmdMiniGame ? (
                <div
                  data-testid="command-minigame-box"
                  className="space-y-2 rounded border border-[#C99A2E] bg-[#111512] p-3"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#C99A2E]">
                    <span>
                      {cmdMiniGame === 'staff_triage'
                        ? `PRIORITAS DOKUMEN STAF · RONDE ${cmdRound}/3`
                        : `EVALUASI KEPEMIMPINAN KOMANDO · RONDE ${cmdRound}/3`}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        data-testid="cmd-auto-resolve"
                        onClick={() => {
                          const mode = cmdMiniGame;
                          setCmdMiniGame(null);
                          onResolveCommandMiniGame(mode, 4);
                        }}
                        className="rounded border border-[#3E4A3F] bg-[#1A211B] px-2 py-0.5 font-mono text-[10px] text-[#EAE5D9] cursor-pointer"
                      >
                        Auto-Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => setCmdMiniGame(null)}
                        className="text-[10px] text-[#9CA69B] cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[#EAE5D9]">
                    {cmdMiniGame === 'staff_triage'
                      ? cmdRound === 1
                        ? 'Surat sandi logistik amunisi tiba bersamaan dengan memo administrasi rutin.'
                        : cmdRound === 2
                        ? 'Ada selisih inventaris BBM kendaraan taktis pada laporan mingguan.'
                        : 'Komandan meminta ringkasan kesiapan personel dalam 15 menit.'
                      : cmdRound === 1
                      ? 'Dua komandan peleton berbeda pendapat mengenai jadwal latihan malam.'
                      : cmdRound === 2
                      ? 'Prajurit muda mengalami kelelahan berat menjelang inspeksi satuan.'
                      : 'Tekanan media lokal muncul akibat penutupan jalan saat konvoi latihan.'}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {[
                      { label: 'Prioritaskan kesiapan & audit cepat berjenjang', pts: 2 },
                      { label: 'Tunda pembahasan ke rapat evaluasi pekan depan', pts: 1 },
                    ].map((choice) => (
                      <button
                        key={choice.label}
                        type="button"
                        onClick={() => {
                          const total = cmdScore + choice.pts;
                          if (cmdRound < 3) {
                            setCmdScore(total);
                            setCmdRound((cmdRound + 1) as 1 | 2 | 3);
                          } else {
                            const mode = cmdMiniGame;
                            setCmdMiniGame(null);
                            onResolveCommandMiniGame(mode, total);
                          }
                        }}
                        className="rounded border border-[#343E35] bg-[#161B17] p-2 text-left text-[11px] font-semibold text-[#EAE5D9] hover:border-[#C99A2E] cursor-pointer"
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="open-staff-triage"
                    onClick={() => {
                      setCmdMiniGame('staff_triage');
                      setCmdRound(1);
                      setCmdScore(0);
                    }}
                    className="rounded border border-[#C99A2E]/60 bg-[#202318] px-3 py-1.5 text-xs font-bold text-[#C99A2E] hover:bg-[#2C3020] cursor-pointer"
                  >
                    Simulasi Prioritas Dokumen Staf
                  </button>
                  <button
                    type="button"
                    data-testid="open-leadership-eval"
                    disabled={character.rankOrder < 6}
                    onClick={() => {
                      setCmdMiniGame('leadership_eval');
                      setCmdRound(1);
                      setCmdScore(0);
                    }}
                    className="rounded border border-[#364137] bg-[#111512] px-3 py-1.5 text-xs font-bold text-[#EAE5D9] hover:border-[#C99A2E] disabled:opacity-40 cursor-pointer"
                  >
                    {character.rankOrder < 6
                      ? 'Evaluasi Kepemimpinan (Min. Bintara)'
                      : 'Simulasi Evaluasi Kepemimpinan'}
                  </button>
                </div>
              )}
            </div>
          )}

          {renderCareerDailyWorkCard()}
          {renderLivingInstitutionsCard()}
          {renderDomicileCard()}
        </div>
      )}

      {!isTniActive && (
        <>
          {renderCareerDailyWorkCard()}
          {renderLivingInstitutionsCard()}
        </>
      )}

      {/* Fasilitas & Benefit Pangkat */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
        <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
          FASILITAS &amp; BENEFIT PANGKAT AKTIF
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="flex items-start gap-2.5 rounded border border-[#283129] bg-[#111512] p-3">
            <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C99A2E]" />
            <div>
              <div className="text-[11px] text-[#9CA69B]">Hunian Dinas</div>
              <div className="text-xs font-semibold text-[#F3F1EB]">{currentRank.benefit.housing}</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded border border-[#283129] bg-[#111512] p-3">
            <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#C99A2E]" />
            <div>
              <div className="text-[11px] text-[#9CA69B]">Kendaraan Operasional</div>
              <div className="text-xs font-semibold text-[#F3F1EB]">{currentRank.benefit.vehicle}</div>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded border border-[#283129] bg-[#111512] p-3">
            <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" />
            <div>
              <div className="text-[11px] text-[#9CA69B]">Jaminan Medis RSPAD</div>
              <div className="font-mono text-xs font-semibold tabular-nums text-[#4ADE80]">
                Ditanggung {currentRank.benefit.medicalCoveragePct}%
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded border border-[#283129] bg-[#111512] p-3">
            <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-[#C99A2E]" />
            <div>
              <div className="text-[11px] text-[#9CA69B]">Wewenang &amp; Pendidikan</div>
              <div className="text-xs font-semibold text-[#F3F1EB]">
                {currentRank.benefit.commandAuthority}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tugas Rutin Kesatuan (Dinas Aktif) */}
      {isTniActive && onPerformUnitDuty && (
        <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
                TUGAS RUTIN KESATUAN (DINAS AKTIF)
              </h3>
              <p className="text-xs text-[#9CA69B]">
                Kumpulkan Poin Jasa, reputasi satuan, dan tunjangan operasional sepanjang tahun dinas.
              </p>
            </div>
            <span className="rounded border border-[#364137] bg-[#111512] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#C99A2E]">
              Kelelahan: {Math.round(character.fatigue ?? 0)}%
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {UNIT_DUTIES_CATALOG.map((duty) => {
              const rankOk = character.rankOrder >= duty.minRankOrder;
              const fatigueOk = (character.fatigue ?? 0) < 95;
              const canRun = character.alive && rankOk && fatigueOk;
              const minRankName = getRankDisplayName(duty.minRankOrder, character.matra);

              return (
                <div
                  key={duty.id}
                  className="flex flex-col justify-between gap-3 rounded border border-[#283129] bg-[#111512] p-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-[#F3F1EB]">{duty.title}</div>
                      <span className="shrink-0 rounded bg-[#1E251F] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#B2BBB0]">
                        Kelelahan +12%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#9CA69B]">{duty.desc}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] tabular-nums text-[#C99A2E]">
                      <span>+{duty.meritGain} Jasa</span>
                      <span>+{duty.reputationGain} Rep</span>
                      <span className="text-[#4ADE80]">+{formatIdr(duty.cashBonusIdr)}</span>
                      {duty.samaptaBoost > 0 && (
                        <span className="text-[#93C5FD]">+{duty.samaptaBoost} Samapta</span>
                      )}
                    </div>
                    {!rankOk && (
                      <div className="mt-1.5 text-[11px] text-[#D6A645]">
                        Min. Pangkat: {minRankName}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!canRun}
                    onClick={() => onPerformUnitDuty(duty.id)}
                    className="w-full rounded bg-[#233224] px-3 py-1.5 text-xs font-semibold text-[#E5E3DC] transition-colors hover:bg-[#2F4431] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                  >
                    {!rankOk
                      ? `Terkunci (${minRankName})`
                      : !fatigueOk
                      ? 'Kelelahan Kritis (95%+)'
                      : 'Jalankan Tugas'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Mutasi Korps & Pendidikan Brevet */}
      {isTniActive && (
        <div className="space-y-4 rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
          {korpsOptions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262E27] pb-4">
              <div>
                <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
                  MUTASI KORPS / SATUAN TUGAS
                </h3>
                <p className="text-xs text-[#9CA69B]">
                  Ajukan perpindahan satuan di lingkungan {getMatraFullName(character.matra)}.
                </p>
              </div>
              <select
                aria-label="Mutasi Korps Satuan"
                value={character.korps ?? korpsOptions[0].id}
                onChange={(e) => onChangeKorps(e.target.value)}
                className="rounded border border-[#364137] bg-[#111512] px-3 py-1.5 text-xs font-semibold text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
              >
                {korpsOptions.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
              DIKLAT SPESIALISASI &amp; BREVET KEJURUAN
            </h3>
            <div className="mt-2.5 space-y-2">
              {COURSES_CATALOG.map((course) => {
                const earned = character.certifications.includes(course.id);
                const genLocked = Boolean(
                  course.minGeneration && character.generation < course.minGeneration
                );
                const rankOk = character.rankOrder >= course.minRankOrder;
                const cashOk = character.cashIdr >= course.costIdr;
                const minRankName = getRankDisplayName(course.minRankOrder, character.matra);

                return (
                  <div
                    key={course.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded border p-3 ${
                      genLocked
                        ? 'border-[#3B331E] bg-[#151510]'
                        : 'border-[#283129] bg-[#111512]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#F3F1EB]">{course.name}</span>
                        {course.minGeneration && course.minGeneration >= 2 && (
                          <span className="rounded bg-[#C99A2E]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#C99A2E]">
                            Gen {course.minGeneration}+
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#B2BBB0]">{course.desc}</div>
                      <div className="mt-1 font-mono text-[11px] tabular-nums text-[#C99A2E]">
                        Min. {minRankName} · Biaya {formatIdr(course.costIdr)} · +{course.meritGain} Jasa
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={earned || genLocked || !rankOk || !cashOk}
                      onClick={() => {
                        if (COURSE_EXAM_SCENARIOS[course.id]) {
                          setExamCourseId(course.id);
                          setExamAnswers({});
                          setExamSubmitted(false);
                        } else {
                          onTakeCourse(course.id);
                        }
                      }}
                      className={`rounded px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        earned
                          ? 'bg-[#1D3523] text-[#4ADE80]'
                          : 'bg-[#C99A2E] text-[#111512] hover:bg-[#DFB244]'
                      } disabled:cursor-not-allowed disabled:opacity-45`}
                    >
                      {earned
                        ? 'Lulus'
                        : genLocked
                        ? `Terbuka di Gen ke-${course.minGeneration}`
                        : COURSE_EXAM_SCENARIOS[course.id]
                        ? 'Ikuti Diklat & Ujian'
                        : 'Ikuti Kursus'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* High-Risk Special Assignments */}
      {isTniActive && (
        <SpecialAssignmentsSection
          character={character}
          onExecuteSpecialAssignment={onExecuteSpecialAssignment}
          onExecuteOperationChain={onExecuteOperationChain}
        />
      )}

      {/* Multi-Year Satgas Deployments */}
      {isTniActive && (
        <div className="space-y-3 rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
                PENUGASAN SATGAS OPERASI (MULTI-TAHUN)
              </h3>
              <p className="text-xs text-[#9CA69B]">
                Penugasan lintas tahun memberikan tunjangan operasi tahunan dan Satya Lencana khusus saat selesai.
              </p>
            </div>
          </div>

          {character.activeDeployment ? (
            <div className="rounded-md border border-[#C99A2E] bg-[#C99A2E]/10 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#C99A2E]">
                    SATGAS SEDANG BERJALAN
                  </div>
                  <div className="font-display text-base font-bold text-[#F3F1EB]">
                    {character.activeDeployment.name}
                  </div>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <div className="text-[#EAB308]">
                    Sisa {character.activeDeployment.yearsRemaining}/{character.activeDeployment.totalYears} Tahun
                  </div>
                  <div className="text-[#86EFAC]">
                    +{formatIdr(character.activeDeployment.annualBonusIdr)}/thn
                  </div>
                </div>
              </div>
              <p className="mt-2 text-xs text-[#D6D3CB]">
                Hadiah Tuntas: +{character.activeDeployment.meritReward} Jasa · {character.activeDeployment.medalReward}
              </p>
            </div>
          ) : satgasBriefingId ? (() => {
            const dep = DEPLOYMENT_CATALOG.find((d) => d.id === satgasBriefingId);
            if (!dep) return null;
            return (
              <div
                data-testid="satgas-briefing-minigame"
                className="space-y-3 rounded-md border-2 border-[#C99A2E]/70 bg-[#111512] p-4"
              >
                <div className="flex items-start justify-between gap-2 border-b border-[#2C352D] pb-2.5">
                  <div>
                    <div className="font-mono text-[11px] font-bold text-[#C99A2E]">
                      SIMULASI BRIEFING SATGAS · BABAK {satgasStage}/2
                    </div>
                    <h4 className="font-display text-base font-bold text-[#F3F1EB]">
                      {dep.name}
                    </h4>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSatgasBriefingId(null);
                      setSatgasStage(1);
                      setSatgasPlanNotes([]);
                    }}
                    className="rounded border border-[#3E4A3F] px-2.5 py-1 text-[11px] text-[#D6D3CB] hover:bg-[#222A23] cursor-pointer"
                  >
                    Batal
                  </button>
                </div>

                {satgasPlanNotes.length > 0 && (
                  <div className="rounded border border-[#2E5436] bg-[#152218] px-3 py-2 text-xs text-[#86EFAC]">
                    Keputusan Babak 1: {satgasPlanNotes[0]}
                  </div>
                )}

                {satgasStage === 1 ? (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#F3F1EB]">
                      Babak 1/2 · Penentuan Jalur Logistik &amp; Gelar Pasukan:
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSatgasPlanNotes(['Prioritas Konvoi Rantis & Pengamanan Rute Utama']);
                          setSatgasStage(2);
                        }}
                        className="rounded border border-[#343E35] bg-[#161B17] p-3 text-left text-xs hover:border-[#C99A2E] cursor-pointer"
                      >
                        <div className="font-bold text-[#F3F1EB]">A. Jalur Darat Terkonsolidasi</div>
                        <div className="mt-0.5 text-[11px] text-[#9CA69B]">
                          Stabilkan rantai pasok &amp; pengawalan ketat pos depan.
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSatgasPlanNotes(['Infiltrasi Cepat via Titik Udara & Pos Ringan']);
                          setSatgasStage(2);
                        }}
                        className="rounded border border-[#343E35] bg-[#161B17] p-3 text-left text-xs hover:border-[#C99A2E] cursor-pointer"
                      >
                        <div className="font-bold text-[#F3F1EB]">B. Mobilitas Cepat Lintas Medan</div>
                        <div className="mt-0.5 text-[11px] text-[#9CA69B]">
                          Kuasai titik pengamatan lebih awal dengan tim kecil lincah.
                        </div>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#F3F1EB]">
                      Babak 2/2 · Protokol Kontak Wilayah &amp; Teritorial:
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = dep.id;
                          setSatgasBriefingId(null);
                          setSatgasStage(1);
                          setSatgasPlanNotes([]);
                          onStartDeployment(targetId);
                        }}
                        className="rounded border border-[#343E35] bg-[#161B17] p-3 text-left text-xs hover:border-[#C99A2E] cursor-pointer"
                      >
                        <div className="font-bold text-[#C99A2E]">A. Pembinaan Teritorial &amp; Intelijen Warga</div>
                        <div className="mt-0.5 text-[11px] text-[#9CA69B]">
                          Berangkat sekarang dengan pendekatan simpatik tokoh adat.
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = dep.id;
                          setSatgasBriefingId(null);
                          setSatgasStage(1);
                          setSatgasPlanNotes([]);
                          onStartDeployment(targetId);
                        }}
                        className="rounded border border-[#343E35] bg-[#161B17] p-3 text-left text-xs hover:border-[#C99A2E] cursor-pointer"
                      >
                        <div className="font-bold text-[#C99A2E]">B. Pengamanan Perimeter Ketat 24 Jam</div>
                        <div className="mt-0.5 text-[11px] text-[#9CA69B]">
                          Berangkat sekarang dengan kesiagaan tempur penuh.
                        </div>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })() : (
            <div className="space-y-2">
              {DEPLOYMENT_CATALOG.map((dep) => {
                const rankOk = character.rankOrder >= dep.minRankOrder;
                const minRankName = getRankDisplayName(dep.minRankOrder, character.matra);
                return (
                  <div
                    key={dep.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded border border-[#283129] bg-[#111512] p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#F3F1EB]">
                        {dep.name} ({dep.durationYears} Tahun)
                      </div>
                      <div className="text-[11px] text-[#B2BBB0]">{dep.desc}</div>
                      <div className="mt-1 font-mono text-[11px] tabular-nums text-[#C99A2E]">
                        Min. {minRankName} · Bonus {formatIdr(dep.annualBonusIdr)}/thn · +{dep.meritReward} Jasa
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!rankOk}
                      onClick={() => {
                        setSatgasBriefingId(dep.id);
                        setSatgasStage(1);
                        setSatgasPlanNotes([]);
                      }}
                      className="rounded bg-[#C99A2E] px-3.5 py-1.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {rankOk ? 'Berangkat Tugas' : `Min. ${minRankName}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Medals */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
        <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
          TANDA KEHORMATAN &amp; SATYA LENCANA ({character.medals.length})
        </h3>
        {character.medals.length === 0 ? (
          <p className="mt-2 text-xs text-[#9CA69B]">
            Belum ada tanda jasa. Ikuti misi operasi di tab Aksi atau selesaikan penugasan Satgas.
          </p>
        ) : (
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {character.medals.map((m) => (
              <div
                key={m}
                className="flex items-center gap-2 rounded border border-[#364137] bg-[#111512] px-3 py-2 text-xs font-medium text-[#F3F1EB]"
              >
                <Award className="h-4 w-4 shrink-0 text-[#C99A2E]" />
                <span>{m}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Achievements Tracker */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
        <h3 className="font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
          PENCAPAIAN KARIER &amp; KEHIDUPAN ({character.achievements.length}/{ACHIEVEMENT_CATALOG.length})
        </h3>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ACHIEVEMENT_CATALOG.map((ach) => {
            const unlocked = character.achievements.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded border px-3 py-2.5 text-xs ${
                  unlocked
                    ? 'border-[#C99A2E] bg-[#C99A2E]/10 text-[#F3F1EB]'
                    : 'border-[#262E27] bg-[#111512] text-[#7A8479]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>{ach.title}</span>
                  <span className="font-mono text-[10px] text-[#C99A2E]">
                    {unlocked ? 'TERCAPAI' : 'TERKUNCI'}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] opacity-85">{ach.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full TNI Rank Ladder */}
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
        <h3 className="mb-3 font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
          STRUKTUR KEPANGKATAN {getMatraFullName(character.matra).toUpperCase()}
        </h3>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {TNI_RANKS.map((r) => {
            const isCurrent = r.order === character.rankOrder;
            const passed = r.order < character.rankOrder;
            return (
              <div
                key={r.id}
                className={`flex items-center justify-between rounded border px-3 py-2 text-xs ${
                  isCurrent
                    ? 'border-[#C99A2E] bg-[#C99A2E]/15 text-[#F3F1EB]'
                    : passed
                    ? 'border-[#273028] bg-[#131814] text-[#8E998D]'
                    : 'border-[#222923] bg-[#111512] text-[#697368]'
                }`}
              >
                <span className="font-medium">
                  {r.names[character.matra ?? 'AD']}
                </span>
                <span className="font-mono text-[11px] tabular-nums">
                  {isCurrent ? 'AKTIF' : passed ? 'TERCAPAI' : `Samapta ${r.reqSamapta}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Course Case-Study Exam Modal */}
      {examCourseId && COURSE_EXAM_SCENARIOS[examCourseId] && (() => {
        const courseSpec = COURSES_CATALOG.find((c) => c.id === examCourseId);
        const questions = COURSE_EXAM_SCENARIOS[examCourseId];
        const allAnswered = questions.every((q) => typeof examAnswers[q.id] === 'number');
        const correctCount = questions.reduce(
          (acc, q) => acc + (examAnswers[q.id] === q.correctIndex ? 1 : 0),
          0
        );
        const honorsEarned = correctCount === questions.length;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-exam-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          >
            <div className="dossier-scroll max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#3E4A3F] bg-[#141915] p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-[#262E27] pb-3">
                <div>
                  <div className="text-[11px] font-bold tracking-wider text-[#C99A2E] uppercase">
                    Ujian Studi Kasus Komando
                  </div>
                  <h3 id="course-exam-title" className="font-display text-lg font-bold text-[#F3F1EB]">
                    {courseSpec?.name ?? examCourseId}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA69B]">
                    Jawab seluruh studi kasus doktrin dengan tepat untuk predikat{' '}
                    <span className="font-semibold text-[#C99A2E]">
                      Lulusan Terbaik (+50% Jasa, +5 Reputasi, +4 Mental)
                    </span>
                    .
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {questions.map((q, qIdx) => {
                  const chosen = examAnswers[q.id];
                  return (
                    <div
                      key={q.id}
                      className="rounded-md border border-[#2C352D] bg-[#111512] p-3.5"
                    >
                      <div className="text-xs font-semibold text-[#F3F1EB]">
                        {qIdx + 1}. {q.prompt}
                      </div>
                      <div className="mt-2.5 space-y-1.5">
                        {q.options.map((opt, oIdx) => {
                          const selected = chosen === oIdx;
                          const isCorrectOpt = oIdx === q.correctIndex;
                          let styleCls =
                            'border-[#2C352D] bg-[#161B17] text-[#D6D3CB] hover:border-[#556356]';
                          if (examSubmitted) {
                            if (isCorrectOpt) {
                              styleCls = 'border-[#4ADE80] bg-[#182B1E] text-[#F3F1EB]';
                            } else if (selected && !isCorrectOpt) {
                              styleCls = 'border-[#E05252] bg-[#2B1717] text-[#FCA5A5]';
                            }
                          } else if (selected) {
                            styleCls = 'border-[#C99A2E] bg-[#C99A2E]/15 text-[#F3F1EB]';
                          }

                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={examSubmitted}
                              aria-pressed={selected}
                              onClick={() =>
                                setExamAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                              }
                              className={`flex w-full items-start gap-2 rounded border px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${styleCls}`}
                            >
                              <span className="font-mono font-bold text-[#C99A2E]">
                                {String.fromCharCode(65 + oIdx)}.
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                      {examSubmitted && (
                        <p className="mt-2 rounded bg-[#161B17] px-2.5 py-1.5 text-[11px] text-[#B2BBB0]">
                          <span className="font-semibold text-[#C99A2E]">Pembahasan: </span>
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {examSubmitted && (
                <div
                  className={`mt-4 rounded border p-3 text-xs ${
                    honorsEarned
                      ? 'border-[#C99A2E] bg-[#C99A2E]/15 text-[#F3F1EB]'
                      : 'border-[#3E4A3F] bg-[#111512] text-[#D6D3CB]'
                  }`}
                >
                  <div className="font-bold text-[#C99A2E]">
                    Hasil Evaluasi: {correctCount}/{questions.length} Benar —{' '}
                    {honorsEarned ? 'PREDIKAT LULUSAN TERBAIK' : 'LULUS REGULER'}
                  </div>
                  <p className="mt-0.5 text-[11px]">
                    {honorsEarned
                      ? `Selamat! Kamu berhak atas bonus +50% Poin Jasa (${Math.round(
                          (courseSpec?.meritGain ?? 0) * 1.5
                        )} Jasa), +5 Reputasi, dan +4 Mental.`
                      : `Kamu tetap lulus kursus reguler dengan +${courseSpec?.meritGain ?? 0} Poin Jasa.`}
                  </p>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5 border-t border-[#262E27] pt-3">
                {!examSubmitted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setExamCourseId(null);
                        setExamAnswers({});
                      }}
                      className="rounded border border-[#3E4A3F] bg-[#1C231D] px-3.5 py-2 text-xs font-semibold text-[#D6D3CB] hover:bg-[#252E26] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={!allAnswered}
                      onClick={() => setExamSubmitted(true)}
                      className="rounded bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                    >
                      Serahkan Jawaban Ujian
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = examCourseId;
                      setExamCourseId(null);
                      setExamAnswers({});
                      setExamSubmitted(false);
                      onTakeCourse(targetId, { honors: honorsEarned });
                    }}
                    className="rounded bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
                  >
                    Terima Ijazah &amp; Brevet
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
