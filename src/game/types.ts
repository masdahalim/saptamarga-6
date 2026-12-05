export type Matra = 'AD' | 'AL' | 'AU';

export type CareerTrack =
  | 'SIPIL'
  | 'TAMTAMA'
  | 'BINTARA'
  | 'PERWIRA'
  | 'PENSIUN';

export type RankTier =
  | 'SIPIL'
  | 'TAMTAMA'
  | 'BINTARA'
  | 'PERWIRA_PERTAMA'
  | 'PERWIRA_MENENGAH'
  | 'PERWIRA_TINGGI';

export type Gender = 'L' | 'P';

export interface Stats {
  health: number;     // 0 - 100
  fitness: number;    // 0 - 100
  discipline: number; // 0 - 100
  intellect: number;  // 0 - 100
  mental: number;     // 0 - 100
}

export type LifeStageId =
  | 'INFANT_0_5'
  | 'CHILD_6_12'
  | 'TEEN_13_17'
  | 'YOUNG_ADULT_18_25'
  | 'EARLY_CAREER_26_35'
  | 'MID_CAREER_36_45'
  | 'SENIOR_46_55'
  | 'PRE_RETIRE_56_65'
  | 'ELDER_66_PLUS';

export interface CharacterSubAttributes {
  // Physical (6)
  strength: number;
  stamina: number;
  agility: number;
  immunity: number;
  stressTolerance: number;
  injuryRecovery: number;
  // Cognitive (6)
  logic: number;
  memory: number;
  verbal: number;
  focus: number;
  learningSpeed: number;
  strategicThinking: number;
  // Psychological (6)
  emotionalStability: number;
  resilience: number;
  confidence: number;
  empathy: number;
  impulseControl: number;
  burnout: number; // 0 (fresh) .. 100 (critical burnout)
  // Professional (6)
  leadership: number;
  tacticalSkill: number;
  adminSkill: number;
  businessAcumen: number;
  financialLiteracy: number;
  negotiation: number;
  // Social (5)
  charisma: number;
  persuasion: number;
  networking: number;
  familyHarmony: number;
  publicCredibility: number;
}

export interface PersonalValues {
  integrity: number;     // 0..100
  ambition: number;      // 0..100
  compassion: number;    // 0..100
  riskAppetite: number;  // 0..100
  tradition: number;     // 0..100
}

export type FamilyBackground = 'PRASEJAHTERA' | 'PEKERJA' | 'PRAJURIT' | 'ELIT';

export type TalentId = 'ATLETIS' | 'TAKTIS' | 'DISIPLIN_BESI' | 'KHARISMA';

export type PhysicalTraitId = 'POSTUR_PRIMA' | 'MATA_ELANG' | 'PARU_BAJA';

export type DifficultyMode = 'STORY' | 'REALISTIC' | 'HARDCORE' | 'IRONMAN' | 'REGULER';

export type StarterPresetId =
  | 'PEKERJA'
  | 'PETANI'
  | 'PRAJURIT'
  | 'PENGUSAHA'
  | 'PRASEJAHTERA'
  | 'LULUSAN_TERBAIK'
  | 'ATLET_MUDA'
  | 'SARJANA_PENCARI_KERJA'
  | 'GAGAL_SELEKSI'
  | 'PEWARIS_BISNIS';

export type DomicileRegionId =
  | 'Magelang'
  | 'Jakarta'
  | 'Bandung'
  | 'Surabaya'
  | 'Yogyakarta'
  | 'Semarang'
  | 'Medan'
  | 'Makassar'
  | 'Balikpapan'
  | 'Jayapura'
  | 'Luar Negeri';

export type PointBuyTalentId =
  | 'ATLETIS_ALAMI'
  | 'OTAK_TAKTIS'
  | 'JIWA_KOMANDO'
  | 'DISIPLIN_BESI'
  | 'POSTUR_PRIMA';

export type PointBuyFlawId =
  | 'MINUS_MATA'
  | 'ASMA_RINGAN'
  | 'TULANG_PUNGGUNG';

export type AvatarSkinTone =
  | 'CERAH'
  | 'KUNING_LANGSAT'
  | 'SAWO_MATANG'
  | 'COKLAT_HANGAT'
  | 'GELAP';

export type AvatarHairStyle = 'CEPAK' | 'RAPI' | 'IKAT' | 'TAKTIS';

export type AvatarAccessory = 'POLOS' | 'BARET' | 'KACAMATA';

export interface AvatarConfig {
  skinTone: AvatarSkinTone;
  hairStyle: AvatarHairStyle;
  accessory: AvatarAccessory;
  glasses?: boolean;
}

export type CityQuotaTier = 'KETAT' | 'MENENGAH' | 'REGULER' | 'AFIRMASI';

export interface CityOriginSpec {
  name: string;
  regionLabel: string;
  quotaTier: CityQuotaTier;
  quotaLabel: string;
  quotaPantukhirDelta: number;
  matraAffinity: Matra | null;
  matraAffinityBonus: number;
  statBonuses: Partial<Stats>;
  desc: string;
}

export interface RankBenefit {
  housing: string;
  vehicle: string;
  medicalCoveragePct: number; // 0..100
  educationPerk: string;
  positionAllowanceIdr: number;
  commandAuthority: string;
}

export interface RankDef {
  id: string;
  order: number; // -1 for Sipil, 0..21 for Prada..Jenderal
  tier: RankTier;
  names: Record<Matra, string>;
  shortNames: Record<Matra, string>;
  appointments: Record<Matra, string>;
  monthlySalaryIdr: number;
  minYearsInRank: number;
  reqFitness: number;
  reqDiscipline: number;
  reqIntellect: number;
  reqSamapta: number; // 0-100 Samapta readiness score
  reqMerit: number;
  insigniaCount: number; // 1..4 bars/chevrons/melati/stars
  insigniaColor: 'slate' | 'red' | 'gold' | 'brass';
  insigniaShape: 'none' | 'chevron' | 'wavy' | 'bar' | 'melati' | 'star';
  benefit: RankBenefit;
}

export type BusinessStaffLevel = 'HEMAT' | 'STANDAR' | 'SEJAHTERA';

export interface BusinessOpsConfig {
  hppPct: number; // 35..75
  staffSalaryLevel: BusinessStaffLevel;
  staffCount: number;
}

export interface BusinessEntityState {
  assetId: string;
  name: string;
  companyCashIdr: number;
  inventoryUnits: number;
  unitPriceIdr: number;
  unitCostIdr: number;
  demandScore: number; // 0.5 .. 1.6
  capacityUnits: number;
  qualityScore: number; // 0..100
  competitorPressure: number; // 0..100
  managerHired: boolean;
  debtIdr: number;
  cumulativeLossIdr: number;
  bankrupt: boolean;
  revenueLastMonthIdr: number;
  profitLastMonthIdr: number;
}

export interface AssetItem {
  id: string;
  catalogId: string;
  name: string;
  category: 'kendaraan' | 'properti' | 'usaha';
  valueIdr: number;
  annualIncomeIdr: number;
  annualCostIdr: number;
  acquiredAge: number;
  businessOps?: BusinessOpsConfig;
  baseRevenueIdr?: number;
}

export type LoanType = 'KPR_PRAJURIT' | 'KUR_PRAJURIT' | 'GADAI_SK';

export interface SoldierLoan {
  id: string;
  type: LoanType;
  name: string;
  principalIdr: number;
  remainingIdr: number;
  annualRate: number;
  yearsRemaining: number;
  totalYears: number;
  annualPaymentIdr: number;
}

export type InvestmentInstrumentId =
  | 'emas'
  | 'deposito'
  | 'sbn'
  | 'reksadana'
  | 'obligasi'
  | 'saham'
  | 'kripto';

export interface InvestmentHoldings {
  emasIdr: number;
  depositoIdr: number;
  sbnIdr: number;
  reksadanaIdr?: number;
  obligasiIdr?: number;
  sahamIdr?: number;
  kriptoIdr?: number;
}

export type MacroPhase = 'EXPANSION' | 'PROSPERITY' | 'SLOWDOWN' | 'RECESSION' | 'RECOVERY';

export interface MacroEconomyState {
  phase: MacroPhase;
  phaseQuartersElapsed: number;
  inflationPct: number;      // e.g. 2.5 .. 9.5
  gdpGrowthPct: number;      // e.g. -2.2 .. 6.4
  unemploymentPct: number;   // e.g. 3.8 .. 9.8
  interestRatePct: number;   // e.g. 4.25 .. 8.75
  consumerDemandIdx: number; // ~0.72 .. 1.28
  propertyPriceIdx: number;  // ~0.85 .. 1.55
  marketSentiment: number;   // -1 .. +1
  govBudgetIdx: number;      // ~0.85 .. 1.2
}

export type StandardOfLivingId =
  | 'SUBSISTENCE'
  | 'FRUGAL'
  | 'MODEST'
  | 'COMFORTABLE'
  | 'UPPER'
  | 'LUXURY';

export interface HouseholdFinanceState {
  standardOfLiving: StandardOfLivingId;
  savingsIdr: number;
  emergencyFundIdr: number;
  receivablesIdr: number;
  monthlyBreakdown: {
    housingIdr: number;
    foodIdr: number;
    transportIdr: number;
    healthIdr: number;
    educationIdr: number;
    familySupportIdr: number;
    lifestyleIdr: number;
    debtServiceIdr: number;
  };
}

export type FinancialTxCategory =
  | 'PAYROLL'
  | 'SALARY'
  | 'LIVING'
  | 'TAX'
  | 'HEALTH'
  | 'EDUCATION'
  | 'EVENT'
  | 'ASSET'
  | 'INVESTMENT'
  | 'LOAN'
  | 'BUSINESS'
  | 'CAREER'
  | 'FAMILY'
  | 'SHADOW'
  | 'INHERITANCE';

export interface FinancialTransaction {
  id: string;
  dateLabel: string;
  age: number;
  year: number;
  category: FinancialTxCategory;
  fromAccount: string;
  toAccount: string;
  amountIdr: number;
  beforeCashIdr: number;
  afterCashIdr: number;
  note: string;
}

export interface CumulativeLedgerSummary {
  initialCashBaseIdr: number;
  salaryInflowIdr: number;
  businessInflowIdr: number;
  businessCapitalOutflowIdr: number;
  investmentNetFlowIdr: number;
  assetNetFlowIdr: number;
  livingAndTaxOutflowIdr: number;
  loanNetFlowIdr: number;
  eventAndCareerInflowIdr: number;
  totalSignedDeltaIdr: number;
  totalTransactionsCount: number;
}

export type CivilianCareerCategory =
  | 'CORPORATE'
  | 'CIVIL_SERVICE'
  | 'PROFESSIONAL'
  | 'PUBLIC_SERVICE'
  | 'ENTREPRENEUR'
  | 'POLITICAL';

export interface CivilianJobOffer {
  id: string;
  category: CivilianCareerCategory;
  roleId: string;
  roleTitle: string;
  companyName: string;
  level: number;
  maxLevel: number;
  monthlySalaryIdr: number;
  minIntellect: number;
  minDiscipline: number;
  requiresS1?: boolean;
  probationMonths: number;
  openingsLeft: number;
  location: DomicileRegionId;
}

export interface CivilianCareerState {
  category: CivilianCareerCategory;
  roleId: string;
  roleTitle: string;
  companyName: string;
  level: number;
  maxLevel: number;
  monthlySalaryIdr: number;
  performanceScore: number; // 0..100
  monthsInRole: number;
  probationMonthsLeft: number;
  unemployedMonths: number;
  severanceReceivedIdr: number;
  layoffCount: number;
  employerSatisfaction: number; // 0..100
  jobOffers: CivilianJobOffer[];
  careerHistory: {
    year: number;
    roleTitle: string;
    employer: string;
    outcome: string;
  }[];
}

export interface MilitaryUnitTransfer {
  age: number;
  year: number;
  fromUnit: string;
  toUnit: string;
  domicile: DomicileRegionId;
  reason: string;
}

export interface MilitaryPersonnelRecord {
  nrp: string;
  currentUnit: string;
  branchSpecialty: string;
  transferHistory: MilitaryUnitTransfer[];
  performanceRatings: number[];
  supervisorEndorsement: number; // 0..100
  disciplinaryNotes: number;
  lastBoardScore: number;
  lastBoardQuotaRank: number;
  lastBoardTotalCandidates: number;
}

export type MapZoneId =
  | 'samapta'
  | 'kampus'
  | 'markas'
  | 'rumah'
  | 'bisnis'
  | 'bank'
  | 'bayangan';

export interface FloatingWorldPopup {
  id: string;
  zoneId: MapZoneId;
  text: string;
  tone: 'gold' | 'green' | 'red';
}

export interface MonthlyCashflowPoint {
  month: string;
  incomeIdr: number;
  expenseIdr: number;
}

export type MilitaryStampLabel =
  | 'LULUS'
  | 'TIDAK LULUS'
  | 'NAIK PANGKAT'
  | 'GUGUR'
  | 'TERTANGKAP'
  | 'DISAHKAN'
  | 'MISI TUNTAS'
  | 'TERKENDALA';

export interface ActiveStampState {
  id: string;
  label: MilitaryStampLabel;
  tone: 'green' | 'red' | 'gold';
  subtext?: string;
}

export interface SituationDispatchChoice {
  id: string;
  label: string;
  hint: string;
  statDelta?: StatDelta;
  reputationDelta?: number;
  meritDelta?: number;
  resultText: string;
}

export interface SituationDispatch {
  id: string;
  code: string;
  urgency: 'RAHASIA' | 'KILAT' | 'PENTING';
  priority?: NotificationPriority;
  sender: string;
  title: string;
  message: string;
  choices: SituationDispatchChoice[];
  blocking?: boolean;
  deadlineDaysRemaining?: number;
}

export type SimWeather =
  | 'Cerah'
  | 'Berawan'
  | 'Hujan Lebat'
  | 'Badai'
  | 'Kabut Pagi';

export type SimClockSpeed = 0 | 1 | 2 | 4;

export interface SimClockState {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  weather: SimWeather;
  dayOfYear: number; // 1..365
  totalDaysElapsed: number;
}

export interface WeeklyRoutineConfig {
  physicalPct: number; // 0..100 (Dinas & Latihan Fisik)
  studyStaffPct: number; // 0..100 (Belajar / Akademis)
  businessPct: number; // 0..100 (Kelola Bisnis & Aset)
  familyPct: number; // 0..100 (Waktu Keluarga)
  restPct: number; // 0..100 (Istirahat)
}

export type ParentingStyle = 'OTORITER' | 'DEMOKRATIS' | 'PERMISIF';

export interface FamilyMember {
  id: string;
  name: string;
  relation: 'Ayah' | 'Ibu' | 'Pasangan' | 'Anak';
  age: number;
  gender: Gender;
  alive: boolean;
  occupation: string;
  statusTag?: string;
  closeness: number; // 0 - 100
  inheritedFitnessBonus: number;
  inheritedIntellectBonus: number;
  inheritedDisciplineBonus: number;
  trait: string;
  educationStatus?: string;
  careerTitle?: string;
  maritalStatus?: 'BELUM_MENIKAH' | 'MENIKAH' | 'BERCERAI';
}

export type TransportModeId =
  | 'jalan_kaki'
  | 'sepeda'
  | 'sepeda_motor'
  | 'mobil_pribadi'
  | 'kendaraan_dinas';

export type VisualQualityMode = 'TINGGI' | 'HEMAT';

export type NpcRole =
  | 'Mentor'
  | 'Rekan'
  | 'Atasan'
  | 'Rival'
  | 'Rekanan Bisnis'
  | 'Kontak Bayangan';

export type NpcPersonality = 'Tegas' | 'Ambisius' | 'Loyal' | 'Pragmatis' | 'Licik';

export interface NpcRelationDimensions {
  familiarity: number; // 0..100
  trust: number;       // 0..100
  respect: number;     // 0..100
  affection: number;   // 0..100
  loyalty: number;     // 0..100
  rivalry: number;     // 0..100
  resentment: number;  // 0..100
  dependence: number;  // 0..100
}

export interface NpcContact {
  id: string;
  name: string;
  age: number;
  gender: Gender;
  role: NpcRole;
  profession: string;
  personality: NpcPersonality;
  ambition: string;
  reputation: number; // 0..100
  relationship: number; // -100..100
  trust: number; // 0..100
  loyalty: number; // 0..100
  alive: boolean;
  married: boolean;
  childrenCount?: number;
  salaryBandIdr?: number;
  domicile?: DomicileRegionId;
  retired?: boolean;
  relationDimensions?: NpcRelationDimensions;
  memoryTags?: string[];
  careerStage: string;
  homeZone: MapZoneId;
  interactionHistory: string[];
  lastInteractionDay: number;
}

export type NotificationPriority = 'P0' | 'P1' | 'P2' | 'P3';

export interface NotificationPreferences {
  autoPauseOnP0: boolean;
  autoPauseOnP1: boolean;
  showP2Toasts: boolean;
  digestWeeklySitrep: boolean;
  lastEventTriggersById: Record<string, number>; // eventId -> totalDaysElapsed
}

export interface DelayedConsequence {
  id: string;
  triggerTotalDays: number;
  category: 'CAREER' | 'ECONOMY' | 'FAMILY' | 'HEALTH' | 'LEGAL' | 'LEGACY';
  title: string;
  message: string;
  statDelta?: StatDelta;
  reputationDelta?: number;
  heatDelta?: number;
  cashDeltaIdr?: number;
  priority: NotificationPriority;
}

export interface AnalyticsSnapshot {
  age: number;
  year: number;
  netWorthIdr: number;
  cashIdr: number;
  investmentsIdr: number;
  assetsValueIdr: number;
  debtIdr: number;
  annualIncomeIdr: number;
  annualExpenseIdr: number;
  rankOrder: number;
  careerLabel: string;
  reputation: number;
  health: number;
  fitness: number;
  intellect: number;
  mental: number;
  burnout: number;
  familyHarmony: number;
  macroPhase: MacroPhase;
}

export type PlayerAmbitionId =
  | 'PERWIRA_TINGGI'
  | 'KELUARGA_HARMONIS'
  | 'BEBAS_UTANG'
  | 'PENGUSAHA_MANDIRI'
  | 'KEMERDEKAAN_FINANSIAL'
  | 'DINASTI_ABADI'
  | 'SIPIL_TERHORMAT';

export interface AmbitionState {
  activeId: PlayerAmbitionId;
  title: string;
  progressPct: number;
  completed: boolean;
  completedAtAge?: number;
  milestonesDone: string[];
}

export interface SaveSlotMetadata {
  slotId: number;
  label: string;
  fullName: string;
  age: number;
  generation: number;
  rankTitle: string;
  cashIdr: number;
  savedAtIso: string;
  schemaVersion: number;
}

export interface OfflineSitrepSummary {
  daysSimulated: number;
  cashDeltaIdr: number;
  fatigueDelta: number;
  highlights: string[];
  pausedByCriticalEvent: boolean;
  criticalReason?: string;
}

export interface LogEntry {
  id: string;
  age: number;
  year: number;
  category:
    | 'kehidupan'
    | 'pendidikan'
    | 'latihan'
    | 'karier'
    | 'operasi'
    | 'keluarga'
    | 'aset'
    | 'kriminal'
    | 'hukum'
    | 'kesehatan'
    | 'penghargaan';
  text: string;
  deltaSummary?: string;
  major?: boolean;
  tag?: string;
  priority?: NotificationPriority;
}

export interface StatDelta {
  health?: number;
  fitness?: number;
  discipline?: number;
  intellect?: number;
  mental?: number;
  cashIdr?: number;
  samaptaScore?: number;
  meritPoints?: number;
}

export type EnlistmentPathId = 'TAMTAMA' | 'BINTARA' | 'PERWIRA' | 'PA_PK';

export type AlternativeCareerId = 'BASARNAS' | 'DAMKAR' | 'KOMCAD' | 'LOGISTIK';

export type SelectionStageName =
  | 'Rikmin'
  | 'Rikkes'
  | 'Litpers'
  | 'Psikotes'
  | 'Samapta / Pantukhir';

export interface SelectionStageFailure {
  path: EnlistmentPathId;
  pathLabel: string;
  stage: SelectionStageName;
  reasons: string[];
  ageAtFailure: number;
}

export interface LifeEventChoice {
  id: string;
  label: string;
  hint?: string;
  outcomeText: string;
  delta: StatDelta;
  addMedal?: string;
  riskDeathChance?: number; // 0..1
  deathReason?: string;
  gainChildChance?: number;
  tarnishSkck?: boolean;
  tarnishMilitaryRecord?: boolean;
  schoolGradeDelta?: number;
  reputationDelta?: number;
  addTraits?: string[];
  removeTraits?: string[];
  setSchoolTrack?: SchoolTrack;
  setAlternativeCareer?: AlternativeCareerId;
  familyClosenessDelta?: number;
}

export interface LifeEvent {
  id: string;
  title: string;
  category: LogEntry['category'];
  minAge: number;
  maxAge: number;
  milestoneAge?: number;
  weight?: number;
  requiresTni?: boolean;
  requiresCivilian?: boolean;
  prefersDeployment?: boolean;
  minRankOrder?: number;
  prompt: string;
  choices: LifeEventChoice[];
  deadlineDaysRemaining?: number;
  priority?: NotificationPriority;
}

export interface AncestorRecord {
  generation: number;
  fullName: string;
  matra: Matra | null;
  peakRankName: string;
  peakRankOrder: number;
  peakAppointment?: string;
  ageAtDeath: number;
  yearsServed: number;
  medals: string[];
  finalCashIdr: number;
  causeOfDeath: string;
  disgraced?: boolean;
  scandalSummary?: string;
  verdictLabel?: string;
  difficulty?: DifficultyMode;
  dynastyScore?: number;
  civilianPeakTitle?: string;
  ambitionCompleted?: boolean;
}

export type ClubId = 'PRAMUKA' | 'PASKIBRA' | 'SILAT' | 'PMR' | 'SAINS';

export type HobbyId = 'CATUR' | 'MANCING' | 'PERBAKIN' | 'FOTOGRAFI';

export type SchoolTrack = 'NEGERI' | 'SMA_IPA' | 'TARUNA_NUSANTARA' | 'SMK';

export interface ActiveDeployment {
  id: string;
  name: string;
  yearsRemaining: number;
  totalYears: number;
  medalReward: string;
  meritReward: number;
  annualBonusIdr: number;
}

export interface SpecialAssignmentSpec {
  id: string;
  codename: string;
  title: string;
  minRankOrder: number;
  recommendedFitness: number;
  recommendedMental: number;
  baseFailureRate: number; // baseline failure probability at recommended stats
  actionCost: number;
  reputationGain: number;
  meritGain: number;
  cashBonusIdr: number;
  medalReward?: string;
  successHealthCost: number;
  successMentalCost: number;
  failureHealthLoss: number;
  failureMentalLoss: number;
  failureDeathChance: number;
  desc: string;
}

export interface CharacterState {
  id: string;
  generation: number;
  firstName: string;
  familyName: string;
  gender: Gender;
  birthYear: number;
  birthPlace: string;
  age: number;
  alive: boolean;
  causeOfDeath: string | null;

  // Complex Start Identity & Talents
  background: FamilyBackground;
  talent: TalentId;
  physicalTrait: PhysicalTraitId;
  dreamMatra: Matra | 'BEBAS';

  stats: Stats;
  reputation: number; // 0 - 100
  cashIdr: number;
  investmentsIdr: number;
  assets: AssetItem[];

  educationLevel: 'Belum Sekolah' | 'TK' | 'SD' | 'SMP' | 'SMA' | 'Diploma / S1' | 'Akmil / Dikmil' | 'S2 Pertahanan';
  schoolTrack: SchoolTrack;
  schoolGradeAvg: number; // 0 - 100
  skckClean: boolean;
  violationsCount: number;
  hasDrivingLicense: boolean;
  activeClub: ClubId | null;
  hasS1Degree: boolean;

  matra: Matra | null;
  korps: string | null;
  appointment: string;
  track: CareerTrack;
  rankOrder: number; // -1 for Sipil, 0..21 for TNI ranks
  peakRankOrder: number;
  yearsInCurrentRank: number;
  totalYearsServed: number;
  samaptaScore: number; // 0 - 100 composite physical readiness
  samaptaBreakdown: Record<TrainingType, number>; // per-drill scores
  meritPoints: number;  // Prestasi / Jasa Dinas
  missionsCompleted: number;
  medals: string[];
  certifications: string[];
  achievements: string[];
  traits: string[];
  failedEnlistmentCount: number;
  lastSelectionFailure: SelectionStageFailure | null;
  alternativeCareer: AlternativeCareerId | null;
  tniDreamMissed: boolean;
  activeDeployment: ActiveDeployment | null;
  yearlyTrainingCount: number;
  yearlyActionsUsed: number;
  yearlyFamilyChatIds: string[];
  serviceInfractions: number;
  enlistmentAttemptedThisYear: boolean;
  promotionAttemptedThisYear: boolean;
  injuryRecoveryYears: number;

  family: FamilyMember[];
  rivals?: BatchRival[];
  yearlyRivalSparIds?: string[];
  startMode?: StartPrologMode;
  logs: LogEntry[];
  pendingEvent: LifeEvent | null;
  recentEventIds?: string[];
  inheritedFromName: string | null;

  // Shadow & Rogue Path + Law Enforcement / Justice
  heat?: number; // 0 - 100 Radar Intelijen
  dirtyCashIdr?: number; // Dana Gelap sebelum dicuci ke Kas Bersih
  ptdh?: boolean; // Pemberhentian Tidak Dengan Hormat
  isJuntaLeader?: boolean;
  syndicateJoined?: boolean;
  syndicateSize?: number;
  syndicateLoyalty?: number; // 0 - 100
  syndicateUpkeepPaidThisYear?: boolean;
  syndicateUnpaidYears?: number;
  terrorCellJoined?: boolean;
  terrorCellsCount?: number;
  eliteLoyalists?: number;
  launderedTotalIdr?: number;
  launderCountThisYear?: number;
  criminalRecordTier?: number; // 0..4 highest tier committed
  pendingTrial?: PendingTrialState | null;
  prisonState?: PrisonState | null;
  lastWillText?: string;
  inheritedUndergroundLevel?: number;
  coupAttemptedThisYear?: boolean;

  // Character & Dynasty Builder metadata
  difficulty?: DifficultyMode;
  starterPresetId?: StarterPresetId;
  avatarConfig?: AvatarConfig;
  selectedPointTraits?: PointBuyTalentId[];
  selectedPointFlaws?: PointBuyFlawId[];

  // Realistic Finance: Loans (KPR/KUR), Investments (Emas/Deposito/SBN) & Business Ops
  loans?: SoldierLoan[];
  investmentHoldings?: InvestmentHoldings;
  loanArrearsCount?: number;

  // True Real-Time Continuous Simulation State
  fatigue?: number; // 0 - 100 Kelelahan
  simClock?: SimClockState;
  weeklyRoutine?: WeeklyRoutineConfig;
  pendingPaperwork?: number; // 0 - 8 Berkas menunggu tanda tangan di Meja Kerja

  // Interactive Garrison World Map Building State
  pendingBillIdr?: number;
  lastBillMonthKey?: string;
  lastRestDay?: number;
  lastSetoranDay?: number;
  homeRenovationLevel?: number; // 0..3
  stockMarketIndex?: number; // ~0.8..1.35
  cryptoMarketIndex?: number; // ~0.7..1.55

  // SAPTAMARGA v33 Living World, NPCs & Save Architecture
  saveSchemaVersion?: number;
  npcs?: NpcContact[];
  lastSavedTimestamp?: number;
  visualQuality?: VisualQualityMode;

  // SAPTAMARGA v34 Deep Society, Simulation Engine 2.0 & Double-Entry Accounting
  subAttributes?: CharacterSubAttributes;
  personalValues?: PersonalValues;
  domicile?: DomicileRegionId;
  militaryRecord?: MilitaryPersonnelRecord | null;
  civilianCareer?: CivilianCareerState | null;
  macroEconomy?: MacroEconomyState;
  householdFinance?: HouseholdFinanceState;
  financialLedger?: FinancialTransaction[];
  businessEntities?: Record<string, BusinessEntityState>;
  consequenceQueue?: DelayedConsequence[];
  analyticsHistory?: AnalyticsSnapshot[];
  ambition?: AmbitionState | null;
  notificationPrefs?: NotificationPreferences;
  parentingStyle?: ParentingStyle;
  custodyStatus?: 'BERSAMA' | 'HAK_ASUH_PEMAIN' | 'HAK_ASUH_MANTAN' | null;
  divorceCount?: number;
  lastPayrollMonthKey?: string;
  lastQuarterKey?: string;
  lastAnnualAgeRolled?: number;
  ironmanLocked?: boolean;
  archivedLogCount?: number;

  // SAPTAMARGA v35 — The Expanding Nation
  nationalWorld?: NationalWorldState;
  locationProfile?: LocationProfile;
  travelHistory?: IntercityTripRecord[];
  institutions?: InstitutionState[];
  aiCompanies?: AICompany[];
  productCatalog?: ProductListing[];
  tenders?: ProjectTender[];
  contracts?: ContractRecord[];
  insurancePolicies?: InsurancePolicy[];
  healthProfile?: HealthProfile;
  properties?: PropertyAsset[];
  vehicles?: VehicleAsset[];
  personalNeeds?: PersonalNeedsState;
  dailyActivitiesDoneToday?: string[];
  dailyWorkDoneToday?: boolean;
  personalMessages?: PersonalMessage[];
  worldNews?: WorldNewsItem[];
  monthToDateLivingPaidIdr?: number;
  lastLivingPaidMonthKey?: string;
  cumulativeLedger?: CumulativeLedgerSummary;
  lifetimeInterestExpenseIdr?: number;
}

export type TrainingType = 'pushup' | 'lari' | 'renang' | 'halang_rintang' | 'menembak' | 'senjata';

export interface TrainingResult {
  type: TrainingType;
  score: number; // 0 - 100
  grade: 'A' | 'B' | 'C' | 'D';
  detailText: string;
}

export interface PsikotesQuestion {
  id: string;
  difficulty: 'dasar' | 'menengah' | 'sulit';
  prompt: string;
  options: string[];
  correctIndex: number;
}

export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type TacticalStance = 'hati_hati' | 'seimbang' | 'agresif';

export interface HallOfFameEntry {
  id: string;
  fullName: string;
  generation: number;
  matra: Matra | null;
  peakRankName: string;
  peakRankOrder: number;
  yearsServed: number;
  ageAtDeath: number;
  medalsCount: number;
  estateIdr: number;
  recordedYear: number;
  difficulty?: DifficultyMode;
  dynastyScore?: number;
}

export type StartPrologMode = 'FULL_0' | 'FAST_TRACK_18';

export interface BatchRival {
  id: string;
  name: string;
  originCity: string;
  matra: Matra;
  korps: string;
  batchStage: 'SMA' | 'DIKMA';
  rankOrder: number; // -1 when still in SMA, 0..21 once enlisted
  samaptaScore: number;
  medalsCount: number;
  personality: 'Ambisius' | 'Sportif' | 'Perfeksionis';
  closeness: number; // 0..100
  sabotagedCount?: number;
}

export type RetentionDayId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type RetentionLegacyTraitId = 'Koneksi Mabes' | 'Darah Komando';

export interface RetentionProgress {
  claimedDays: RetentionDayId[];
  unlockedLegacyTraits: RetentionLegacyTraitId[];
  hasCompletedTacticalOp: boolean;
  hasPromotedRank: boolean;
  firstPlayDate: string;
  lastPlayDate: string;
}

export interface OperationStageChoice {
  id: string;
  label: string;
  primaryStat: 'intellect' | 'samapta' | 'mental';
  difficultyMod: number; // -10 (easier) .. +12 (harder)
  bonusMerit: number;
  successNote: string;
  failNote: string;
}

export interface OperationStageScenario {
  stageNumber: 1 | 2 | 3;
  title: string;
  briefing: string;
  choices: OperationStageChoice[];
}

export interface MedalCatalogEntry {
  id: string;
  name: string;
  category: 'Satgas' | 'Operasi Khusus' | 'Pengabdian' | 'Kehormatan Tinggi';
  howToEarn: string;
}

export interface DossierCardSummary {
  fullName: string;
  generation: number;
  matraName: string;
  peakRankName: string;
  appointment: string;
  missionsCompleted: number;
  medalsCount: number;
  dynastyWealthIdr: number;
  legacyTraits: string[];
  yearsServed: number;
  difficulty?: DifficultyMode;
  dynastyScore?: number;
}

export type UnitDutyId =
  | 'piket_kesatriaan'
  | 'tmmd_bakti'
  | 'latgab_matra'
  | 'pengamanan_vvip';

export interface UnitDutySpec {
  id: UnitDutyId;
  title: string;
  minRankOrder: number;
  actionCost: number;
  meritGain: number;
  reputationGain: number;
  cashBonusIdr: number;
  disciplineGain: number;
  fitnessGain: number;
  mentalGain: number;
  samaptaBoost: number;
  desc: string;
}

export interface CourseExamQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export type CrimeTier = 1 | 2 | 3 | 4;

export type EnforcementAgency = 'POM TNI' | 'Densus 88' | 'KPK';

export type AmbushActionId = 'surrender' | 'burn_evidence' | 'resist_armed';

export type TrialPhase = 'AMBUSH' | 'TRIAL' | 'DEATH_ROW_CLEMENCY' | 'FIRING_SQUAD';

export type TrialDefenseId = 'lawyer' | 'whistleblower' | 'confess';

export type VerdictType = 'PRISON_TERM' | 'LIFE_SENTENCE' | 'DEATH_PENALTY';

export interface TrialVerdict {
  type: VerdictType;
  years: number;
  assetConfiscated: boolean;
  ptdhApplied: boolean;
  summary: string;
  clemencyRequested?: boolean;
  clemencyGranted?: boolean;
  clemencyYearsLeft?: number;
  lastWill?: string;
}

export interface PendingTrialState {
  agency: EnforcementAgency;
  chargeTitle: string;
  chargeSummary: string;
  crimeTier: CrimeTier;
  evidenceHeat: number;
  phase?: TrialPhase;
  ambushOutcomeNote?: string;
  evidenceBurned?: boolean;
  defenseChosen?: TrialDefenseId;
  verdict?: TrialVerdict;
}

export interface PrisonState {
  facilityName: string;
  yearsRemaining: number;
  totalSentenceYears: number;
  isLifeSentence: boolean;
  inmateNetworkLevel: number;
  escapeAttempts: number;
  remissionRequestedThisYear: boolean;
  isJusticeCollaboratorTarget?: boolean;
}

// ============================================================================
// SAPTAMARGA v35 — THE EXPANDING NATION TYPES
// ============================================================================

export type EraId =
  | 'TRADITIONAL_TRANSITION'
  | 'DIGITAL_EXPANSION'
  | 'ADVANCED_TECHNOLOGY'
  | 'FUTURE_SOCIETY';

export type JobSectorId =
  | 'PEMERINTAHAN'
  | 'PENDIDIKAN'
  | 'KESEHATAN'
  | 'KEUANGAN'
  | 'PERDAGANGAN'
  | 'MANUFAKTUR'
  | 'TEKNOLOGI'
  | 'LOGISTIK'
  | 'KONSTRUKSI'
  | 'PARIWISATA'
  | 'PERTANIAN'
  | 'PELAYANAN_PUBLIK';

export type IndustrySectorId =
  | 'RETAIL'
  | 'FNB'
  | 'MANUFACTURING'
  | 'LOGISTICS'
  | 'PROFESSIONAL_SERVICES'
  | 'EDUCATION'
  | 'TECH'
  | 'CONSTRUCTION'
  | 'PROPERTY'
  | 'AGRICULTURE';

export type RegionalCityTemplateId = 'GARRISON' | 'METRO_FINANCE' | 'PORT_INDUSTRY' | 'HIGHLAND_TECH' | 'HERITAGE_CAMPUS' | 'ENERGY_COAST' | 'FRONTIER';

export interface RegionState {
  regionId: DomicileRegionId;
  regionName: string;
  islandGroup: string;
  mapCoords: { x: number; y: number }; // 0..100 SVG coordinates on National Atlas
  visualTemplate: RegionalCityTemplateId;
  population: number;
  economicIndex: number;       // 50..150
  employmentIndex: number;     // 40..130
  costOfLivingIndex: number;   // 75..165
  housingPriceIndex: number;   // 70..190
  infrastructureIndex: number; // 40..100
  educationIndex: number;      // 45..100
  healthcareIndex: number;     // 45..100
  businessDemandIndex: number; // 60..150
  availableInstitutions: string[];
  availableEmployers: string[];
  regionalEvents: string[];
  weatherProfile: string;
  transportConnections: DomicileRegionId[];
  activeEconomicCycle: MacroPhase;
  visitedCount: number;
  lastUpdatedDay: number;
}

export interface NationalWorldState {
  era: EraId;
  eraLabel: string;
  nationalGdpIndex: number;
  activeRegionId: DomicileRegionId;
  regions: Record<DomicileRegionId, RegionState>;
  lastMacroNewsDay: number;
}

export interface LocationProfile {
  currentLocation: DomicileRegionId;
  primaryResidence: DomicileRegionId;
  familyResidence: DomicileRegionId;
  workplaceRegion: DomicileRegionId;
  officialDutyStation?: DomicileRegionId | null;
  temporaryAssignmentUntilDay?: number | null;
}

export type IntercityModeId =
  | 'KENDARAAN_PRIBADI'
  | 'BUS_ANTARKOTA'
  | 'KERETA_API'
  | 'KAPAL_PENUMPANG'
  | 'PESAWAT'
  | 'DINAS_MILITER';

export type InTransitActivityId = 'ISTIRAHAT' | 'MEMBACA' | 'HUBUNGI_KELUARGA' | 'TINJAU_DOKUMEN' | 'RENCANAKAN_AGENDA';

export interface IntercityTripOption {
  mode: IntercityModeId;
  label: string;
  origin: DomicileRegionId;
  destination: DomicileRegionId;
  departureHour: number;
  durationHours: number;
  fareIdr: number;
  baggageCapacityKg: number;
  comfortScore: number;   // 1..100
  fatigueDelta: number;
  delayRiskPct: number;
  available: boolean;
  unavailableReason?: string;
}

export interface IntercityTripRecord {
  id: string;
  dateLabel: string;
  origin: DomicileRegionId;
  destination: DomicileRegionId;
  mode: IntercityModeId;
  fareIdr: number;
  durationHours: number;
  delayedHours: number;
  activity: InTransitActivityId;
  purpose: 'KUNJUNGAN' | 'KERJA' | 'RELOKASI' | 'MUTASI';
}

export interface RegionalJobOffer extends CivilianJobOffer {
  employerId: string;
  industry: JobSectorId;
  educationRequirement: string;
  competencies: string[];
  experienceYearsReq: number;
  salaryMinIdr: number;
  salaryMaxIdr: number;
  contractType: 'PKWTT' | 'PKWT' | 'PNS_IKATAN' | 'KONSORSIUM';
  deadlineDays: number;
  applicantCount: number;
  competitionScore: number;
  progressionPotential: number;
}

export type InstitutionCategoryId =
  | 'MILITER'
  | 'PEMERINTAHAN'
  | 'SWASTA'
  | 'BUMN'
  | 'UNIVERSITAS'
  | 'SEKOLAH'
  | 'RUMAH_SAKIT'
  | 'SOSIAL'
  | 'PROFESI';

export interface InstitutionCulture {
  meritocracy: number;
  bureaucracy: number;
  innovation: number;
  discipline: number;
  transparency: number;
  employeeWelfare: number;
  internalCompetition: number;
  leadershipQuality: number;
}

export interface InstitutionOrgNode {
  nodeId: string;
  title: string;
  holderName: string;
  isPlayer: boolean;
  npcId?: string;
  parentNodeId: string | null;
  level: number; // 1 Top Leader .. 4 Staff/Subordinate
  authority: number;
  workload: number;
  salaryModifier: number;
  performanceTarget: number;
  ambition: number;
  competence: number;
}

export interface InstitutionState {
  id: string;
  name: string;
  category: InstitutionCategoryId;
  regionId: DomicileRegionId;
  sector: JobSectorId;
  reputation: number;
  health: number; // 0..100 organizational health
  budgetIdr: number;
  employeeCount: number;
  leadershipName: string;
  vacancies: number;
  performance: number;
  strategicObjective: string;
  culture: InstitutionCulture;
  hierarchy: InstitutionOrgNode[];
  recentEvents: string[];
}

export type AICompanyStrategy =
  | 'LOW_COST'
  | 'PREMIUM'
  | 'INNOVATION'
  | 'REGIONAL_SPECIALIST'
  | 'EXPANSION'
  | 'CONSERVATIVE';

export interface AICompany {
  id: string;
  name: string;
  sector: IndustrySectorId;
  regionId: DomicileRegionId;
  size: 'MIKRO' | 'MENENGAH' | 'BESAR' | 'KORPORASI';
  capitalIdr: number;
  cashIdr: number;
  debtIdr: number;
  monthlyRevenueIdr: number;
  monthlyExpenseIdr: number;
  productionCapacity: number;
  productQuality: number; // 1..100
  priceIndex: number;     // 0.7..1.45 relative to market base
  marketingStrength: number;
  reputation: number;
  managementEfficiency: number;
  marketSharePct: number;
  strategy: AICompanyStrategy;
  bankrupt: boolean;
  monthsActive: number;
}

export interface ProductListing {
  id: string;
  assetId: string;
  name: string;
  industry: IndustrySectorId;
  unitPriceIdr: number;
  hppIdr: number;
  stockUnits: number;
  productionCapacity: number;
  demandUnits: number;
  soldLastMonthUnits: number;
  productReputation: number;
  defectRatePct: number;
  lastSupplierId: string;
}

export interface SupplierSpec {
  id: string;
  name: string;
  unitCostMult: number;
  reliabilityPct: number;
  deliveryDays: number;
  qualityBonus: number;
  paymentTerms: 'TUNAI' | 'TEMPO_30H';
}

export type TenderStatusId = 'OPEN' | 'SUBMITTED' | 'WON' | 'LOST' | 'COMPLETED' | 'PENALTY';

export interface ProjectTender {
  id: string;
  procuringInstitution: string;
  projectName: string;
  sector: IndustrySectorId;
  regionId: DomicileRegionId;
  contractValueIdr: number;
  estimatedCostIdr: number;
  minReputation: number;
  minCapacityUnits: number;
  submissionDeadlineDays: number;
  completionDurationDays: number;
  daysElapsedInExecution: number;
  milestonesPaid: number;
  totalMilestones: number;
  bidPriceIdr?: number;
  status: TenderStatusId;
  evaluationNote?: string;
}

export type ContractTypeId =
  | 'KERJA'
  | 'SEWA_PROPERTI'
  | 'BISNIS'
  | 'PINJAMAN'
  | 'PEMASOK'
  | 'TENDER_PROYEK'
  | 'ASURANSI';

export interface ContractRecord {
  id: string;
  type: ContractTypeId;
  title: string;
  counterparty: string;
  regionId: DomicileRegionId;
  startDay: number;
  expirationDay: number;
  monthlyObligationIdr: number; // negative = outgoing, positive = incoming
  status: 'AKTIF' | 'JATUH_TEMPO' | 'SELESAI' | 'WANPRESTASI';
  penaltyClauseIdr: number;
  notes: string;
}

export type InsuranceCategoryId = 'KESEHATAN_INDIVIDU' | 'KESEHATAN_KELUARGA' | 'ASET_PROPERTI' | 'KENDARAAN' | 'JIWA';

export interface InsurancePolicy {
  id: string;
  category: InsuranceCategoryId;
  planName: string;
  monthlyPremiumIdr: number;
  coverageLimitIdr: number;
  deductibleIdr: number;
  waitingPeriodDays: number;
  startDay: number;
  renewalDay: number;
  active: boolean;
  beneficiaryName: string;
  claimedTotalIdr: number;
  lastClaimDay?: number;
  claimedIncidentIds: string[];
}

export interface HealthProfile {
  physicalCondition: number;   // 0..100
  mentalWellbeing: number;     // 0..100
  recoveryRate: number;        // 0.5..1.5
  chronicRiskPct: number;      // 0..60
  injuryStatus: 'SEHAT' | 'CEDERA_RINGAN' | 'CEDERA_BERAT' | 'RAWAT_INAP';
  injuryDaysRemaining: number;
  medicalHistory: {
    id: string;
    year: number;
    facility: string;
    event: string;
    costIdr: number;
    insuranceCoveredIdr: number;
  }[];
}

export type PropertyKindId =
  | 'RUMAH_SEDERHANA'
  | 'RUMAH_KELUARGA'
  | 'APARTEMEN'
  | 'TANAH'
  | 'RUKO'
  | 'GUDANG'
  | 'KANTOR'
  | 'KOMERSIAL';

export interface PropertyAsset {
  id: string;
  kind: PropertyKindId;
  name: string;
  regionId: DomicileRegionId;
  purchasePriceIdr: number;
  currentValuationIdr: number;
  conditionPct: number; // 0..100
  monthlyMaintenanceIdr: number;
  monthlyRentPotentialIdr: number;
  rentedOut: boolean;
  occupancyPct: number;
  usedForBusinessId?: string;
}

export interface VehicleAsset {
  id: string;
  name: string;
  modeId: 'sepeda_motor' | 'mobil_pribadi';
  purchasePriceIdr: number;
  currentValuationIdr: number;
  conditionPct: number;
  fuelEfficiencyKmPerL: number;
  mileageKm: number;
  lastServiceMileageKm: number;
  insured: boolean;
}

export interface PersonalNeedsState {
  sleep: number;   // 0..100
  energy: number;  // 0..100
  social: number;  // 0..100
  family: number;  // 0..100
  mental: number;  // 0..100
  purpose: number; // 0..100
}

export type PersonalMessageCategoryId = 'TELEPON' | 'PRIBADI' | 'KELUARGA' | 'PEKERJAAN' | 'UNDANGAN' | 'BISNIS' | 'PENDIDIKAN';

export interface PersonalMessage {
  id: string;
  category: PersonalMessageCategoryId;
  senderName: string;
  senderRole: string;
  regionId: DomicileRegionId;
  title: string;
  body: string;
  receivedDay: number;
  read: boolean;
  responded: boolean;
  choices?: {
    id: string;
    label: string;
    cashDeltaIdr?: number;
    reputationDelta?: number;
    closenessDelta?: number;
    outcomeText: string;
  }[];
}

export type WorldNewsCategoryId =
  | 'EKONOMI'
  | 'PENDIDIKAN'
  | 'INFRASTRUKTUR'
  | 'KESEHATAN'
  | 'KETENAGAKERJAAN'
  | 'BISNIS'
  | 'PEMERINTAHAN'
  | 'SOSIAL'
  | 'BENCANA'
  | 'TEKNOLOGI';

export interface WorldNewsItem {
  id: string;
  day: number;
  dateLabel: string;
  regionId: DomicileRegionId | 'NASIONAL';
  category: WorldNewsCategoryId;
  headline: string;
  summary: string;
  impactSummary: string;
}

export interface HouseholdExpenseReconciliation {
  adultBaselineMonthlyIdr: number;
  estimatedMonthlyExpenseIdr: number;
  actualMonthToDateExpenseIdr: number;
  dailyExpenseIdr: number;
  remainingMonthlyObligationIdr: number;
  subsidyNote: string;
}

