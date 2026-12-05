import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Cloud,
  CloudFog,
  CloudRain,
  Compass,
  FileText,
  Globe,
  Home,
  Minus,
  Monitor,
  Moon,
  Navigation,
  Plus,
  RotateCcw,
  SkipForward,
  Store,
  Sun,
  X,
} from 'lucide-react';
import { CharacterDossierModal } from './components/CharacterDossierModal';
import { DynastyModal } from './components/DynastyModal';
import { EndOfLifeModal } from './components/EndOfLifeModal';
import { LifeLogPanel } from './components/LifeLogPanel';
import { NationalMapModal } from './components/NationalMapModal';
import { OfficialDispatchModal } from './components/OfficialDispatchModal';
import { OfflineSitrepModal } from './components/OfflineSitrepModal';
import { PauseModal } from './components/PauseModal';
import { RetentionRoadmapModal } from './components/RetentionRoadmapModal';
import type { OperationStageResultRecord } from './components/SpecialAssignmentsSection';
import {
  TacticalWorldCanvas,
  type TacticalWorldCanvasHandle,
} from './components/TacticalWorldCanvas';
import { TitleScreen, type StartNewOptions } from './components/TitleScreen';
import { TopHud } from './components/TopHud';
import { TrialModal } from './components/TrialModal';
import { ZoneActionSheet } from './components/ZoneActionSheet';
import {
  applyForCivilianJob,
  changeDomicileRegion,
  generateCivilianJobOffers,
  resignCivilianJob,
} from './game/careers';
import {
  applyToInstitution,
  networkInInstitution,
  pursueInstitutionPromotion,
  respondToPersonalMessage,
} from './game/institutions';
import {
  buyPropertyAsset,
  fileEligiblePolicyClaim,
  performDailyActivity,
  purchaseInsurancePolicy,
  renovatePropertyAsset,
  runCareerDailyWork,
  sellPropertyAsset,
  sellVehicle,
  serviceVehicle,
  toggleInsurancePolicy,
  togglePropertyRental,
  visitHealthFacility,
  type HealthFacilityId,
  type WorkTaskPriorityMode,
} from './game/lifeExpansion';
import {
  acquireAICompany,
  orderSupplierInventory,
  submitTenderBid,
  updateProductStrategy,
} from './game/market';
import {
  ensureLocationProfile,
  ensureNationalWorld,
  executeIntercityTravel,
  executeRelocation,
  generateRegionalJobOffers,
} from './game/nation';
import {
  ensureBusinessEntities,
  injectBusinessCapital,
  recordCashLedgerTransaction,
  setHouseholdStandardOfLiving,
  toggleBusinessManager,
  transferToSavingsOrEmergency,
  withdrawBusinessDividend,
} from './game/economy';
import {
  applyEventChoice,
  applyTrainingResult,
  buildAncestorRecord,
  buyAsset,
  changeKorps,
  clampStat,
  clearSkckRecord,
  createCharacterFromPreset,
  createInitialCharacter,
  doHobby,
  enlistTni,
  executeSpecialAssignment,
  formatIdr,
  getFullName,
  interactWithFamilyMember,
  joinClub,
  performLifeAction,
  performUnitDuty,
  promoteRank,
  recordFailedEnlistmentAttempt,
  regenerateAsHeir,
  rehabilitateMilitaryRecord,
  requestEarlyRetirement,
  selectSchoolTrack,
  sellAsset,
  sparWithRival,
  startDeployment,
  syncAchievements,
  takeDrivingLicenseTest,
  takeMilitaryCourse,
  type FamilyInteractionType,
  type LifeActionId,
} from './game/engine';
import {
  applyForSoldierLoan,
  investInInstrument,
  payMonthlyBankBill,
  repayLoanExtra,
  updateBusinessOperations,
  withdrawInvestment,
} from './game/finance';
import {
  ensureNpcsForCharacter,
  interactWithNpc,
  type NpcInteractionKind,
} from './game/npcs';
import { getRankDisplayName } from './game/ranks';
import {
  advanceSimulationClock,
  createInitialClock,
  fastForwardToNextAgenda,
  formatIndonesianClock,
  normalizeWeeklyRoutine,
  signDeskPaperwork,
  updateWeeklyRoutineAllocation,
} from './game/realtime';
import {
  claimRetentionMission,
  createInitialRetentionProgress,
  resolveOperationChainOutcome,
} from './game/retention';
import {
  computeOfflineSitrep,
  exportSaveAsJson,
  HOF_STORAGE_KEY,
  hydrateCharacterV35,
  importSaveFromJson,
  listSaveSlots,
  loadFromSlot,
  loadPrimarySaveFromStorage,
  RETENTION_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  saveToSlot,
  serializeSaveEnvelope,
} from './game/saveManager';
import { SPECIAL_ASSIGNMENTS_CATALOG } from './game/selection';
import {
  buildTerrorCell,
  changeFamilyIdentitySurname,
  confirmPrisonVerdict,
  executeCoupAttempt,
  formOrExpandSyndicate,
  handleDeathPenaltyAction,
  inheritUndergroundNetwork,
  launderMoneyThroughAsset,
  paySyndicateHenchmen,
  performPrisonActivity,
  recruitEliteLoyalist,
  resolveAmbushAction,
  resolveTrialDefense,
  runBuzzerOperation,
  runIllegalBackingOrCorruption,
  runSabotageOperation,
  runSyndicateOperation,
  type AmbushActionId,
  type PrisonActivityId,
} from './game/shadow';
import {
  divorceSpouse,
  evaluateAmbitionProgress,
  selectAmbition,
  setParentingStyle,
} from './game/society';
import {
  applySituationDispatchChoice,
  buildActionDispatch,
  type DispatchTriggerKind,
} from './game/telegram';
import type {
  ActiveStampState,
  AncestorRecord,
  BusinessOpsConfig,
  CharacterState,
  ClubId,
  DomicileRegionId,
  EnlistmentPathId,
  FloatingWorldPopup,
  GameScreenState,
  HallOfFameEntry,
  HobbyId,
  InTransitActivityId,
  IntercityTripOption,
  IntercityTripRecord,
  InvestmentInstrumentId,
  MapZoneId,
  Matra,
  MilitaryStampLabel,
  NotificationPreferences,
  OfflineSitrepSummary,
  ParentingStyle,
  PlayerAmbitionId,
  PropertyKindId,
  RetentionDayId,
  RetentionLegacyTraitId,
  RetentionProgress,
  SaveSlotMetadata,
  SchoolTrack,
  SelectionStageName,
  SimClockSpeed,
  SimWeather,
  SituationDispatch,
  StandardOfLivingId,
  StartPrologMode,
  TacticalStance,
  TrainingResult,
  TrialDefenseId,
  UnitDutyId,
  VisualQualityMode,
  WeeklyRoutineConfig,
} from './game/types';
import {
  collectDailyBusinessSetoran,
  computeTripDetails,
  computeZoneBubbles,
  getZoneSpec,
  isZoneOpenAtHour,
  renovateHomeQuarters,
  restAtQuarters,
  type TripPlan,
} from './game/worldMap';
import { tacticalAudio } from './utils/audio';

const HOF_KEY = HOF_STORAGE_KEY;
const RETENTION_KEY = RETENTION_STORAGE_KEY;

interface SavedData {
  character: CharacterState;
  ancestors: AncestorRecord[];
  migratedFromV32?: boolean;
}

function WeatherGlyph({ weather, hour = 8 }: { weather: SimWeather; hour?: number }) {
  if (weather === 'Cerah') {
    if (hour >= 18 || hour < 6) {
      return <Moon className="h-3.5 w-3.5 text-[#93C5FD]" />;
    }
    return <Sun className="h-3.5 w-3.5 text-[#FBBF24]" />;
  }
  if (weather === 'Hujan Lebat' || weather === 'Badai')
    return <CloudRain className="h-3.5 w-3.5 text-[#60A5FA]" />;
  if (weather === 'Kabut Pagi') return <CloudFog className="h-3.5 w-3.5 text-[#9CA69B]" />;
  return <Cloud className="h-3.5 w-3.5 text-[#9CA69B]" />;
}

function loadSaved(): SavedData | null {
  const res = loadPrimarySaveFromStorage();
  if (res.ok && res.payload) {
    return {
      character: res.payload.character,
      ancestors: res.payload.ancestors,
      migratedFromV32: res.migratedFromV32,
    };
  }
  return null;
}

function loadHallOfFame(): HallOfFameEntry[] {
  try {
    const raw = localStorage.getItem(HOF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HallOfFameEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toHallOfFameEntry(char: CharacterState): HallOfFameEntry {
  const assetTotal = (char.assets ?? []).reduce((acc, a) => acc + a.valueIdr, 0);
  return {
    id: char.id,
    fullName: getFullName(char),
    generation: char.generation,
    matra: char.matra,
    peakRankName: getRankDisplayName(char.peakRankOrder, char.matra),
    peakRankOrder: char.peakRankOrder,
    yearsServed: char.totalYearsServed,
    ageAtDeath: char.age,
    medalsCount: char.medals.length,
    estateIdr: char.cashIdr + char.investmentsIdr + assetTotal,
    recordedYear: char.birthYear + char.age,
  };
}

function loadRetentionProgress(): RetentionProgress {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = localStorage.getItem(RETENTION_KEY);
    if (!raw) return createInitialRetentionProgress(today);
    const parsed = JSON.parse(raw) as Partial<RetentionProgress>;
    return {
      claimedDays: Array.isArray(parsed.claimedDays) ? parsed.claimedDays : [],
      unlockedLegacyTraits: Array.isArray(parsed.unlockedLegacyTraits)
        ? parsed.unlockedLegacyTraits
        : [],
      hasCompletedTacticalOp: Boolean(parsed.hasCompletedTacticalOp),
      hasPromotedRank: Boolean(parsed.hasPromotedRank),
      firstPlayDate: parsed.firstPlayDate ?? today,
      lastPlayDate: today,
    };
  } catch {
    return createInitialRetentionProgress(today);
  }
}

export default function App() {
  const [savedSnapshot, setSavedSnapshot] = useState<SavedData | null>(() => loadSaved());
  const [saveSlots, setSaveSlots] = useState<(SaveSlotMetadata | null)[]>(() => listSaveSlots());
  const [hallOfFame, setHallOfFame] = useState<HallOfFameEntry[]>(() => loadHallOfFame());
  const [retention, setRetention] = useState<RetentionProgress>(() => loadRetentionProgress());
  const [screen, setScreen] = useState<GameScreenState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [character, setCharacter] = useState<CharacterState>(() => {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    if (params?.get('autostart') === '1') {
      const modeParam: StartPrologMode =
        params.get('startMode') === 'FAST_TRACK_18' ? 'FAST_TRACK_18' : 'FULL_0';
      const initial = createInitialCharacter({
        firstName: 'Satria',
        familyName: 'Wijaya',
        gender: 'L',
        birthPlace: 'Magelang',
        startMode: modeParam,
      });
      return {
        ...initial,
        npcs: ensureNpcsForCharacter(initial),
      };
    }
    const base = createInitialCharacter();
    return {
      ...base,
      npcs: ensureNpcsForCharacter(base),
    };
  });

  const [ancestors, setAncestors] = useState<AncestorRecord[]>([]);
  const [activeZone, setActiveZone] = useState<MapZoneId | null>(null);
  const [avatarTargetZone, setAvatarTargetZone] = useState<MapZoneId>('markas');
  const [travelTrip, setTravelTrip] = useState<TripPlan | null>(null);
  const [dossierOpen, setDossierOpen] = useState<boolean>(false);
  const [characterDossierOpen, setCharacterDossierOpen] = useState<boolean>(false);
  const [floatingPopups, setFloatingPopups] = useState<FloatingWorldPopup[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [ambienceEnabled, setAmbienceEnabled] = useState(false);
  const [visualQuality, setVisualQuality] = useState<VisualQualityMode>('TINGGI');
  const [showDynasty, setShowDynasty] = useState(false);
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [nationalMapOpen, setNationalMapOpen] = useState(false);
  const [dynastyInitialTab, setDynastyInitialTab] = useState<'silsilah' | 'hof' | 'medali'>(
    'silsilah'
  );
  const [activeDispatch, setActiveDispatch] = useState<SituationDispatch | null>(null);
  const [dispatchMinimized, setDispatchMinimized] = useState<boolean>(false);
  const [offlineSitrep, setOfflineSitrep] = useState<OfflineSitrepSummary | null>(null);
  const [activeStamp, setActiveStamp] = useState<ActiveStampState | null>(null);
  const [clockSpeed, setClockSpeed] = useState<SimClockSpeed>(1);

  const worldCanvasRef = useRef<TacticalWorldCanvasHandle | null>(null);
  const travelTripRef = useRef<TripPlan | null>(null);
  travelTripRef.current = travelTrip;
  const preAutoPauseSpeedRef = useRef<SimClockSpeed>(1);
  const wasAutoPausedRef = useRef(false);
  const actionPulseCountRef = useRef(0);
  const characterRef = useRef(character);
  characterRef.current = character;
  const dispatchRef = useRef(activeDispatch);
  dispatchRef.current = activeDispatch;
  const simTickMsRef = useRef(0);
  const [tabVisible, setTabVisible] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.visibilityState !== 'hidden' : true
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => {
      setTabVisible(document.visibilityState !== 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const autoPauseDispatchAllowed = character.notificationPrefs?.autoPauseOnP1 ?? true;
  const isAutoPaused = Boolean(
    character.pendingEvent ||
      (activeDispatch && autoPauseDispatchAllowed) ||
      character.pendingTrial ||
      !character.alive
  );

  const zoneBubbles = useMemo(
    () => computeZoneBubbles(character, activeDispatch),
    [character, activeDispatch]
  );

  const spawnWorldPopups = useCallback(
    (items: Omit<FloatingWorldPopup, 'id'>[]) => {
      if (items.length === 0) return;
      const now = Date.now();
      const created: FloatingWorldPopup[] = items.map((item, idx) => ({
        ...item,
        id: `pop_${now}_${idx}_${Math.floor(Math.random() * 10000)}`,
      }));
      setFloatingPopups((prev) => [...prev.slice(-12), ...created]);
    },
    []
  );

  const triggerStamp = useCallback(
    (label: MilitaryStampLabel, tone: 'green' | 'red' | 'gold', subtext?: string) => {
      tacticalAudio.playStamp();
      setActiveStamp({
        id: `stamp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        label,
        tone,
        subtext,
      });
    },
    []
  );

  useEffect(() => {
    if (!activeStamp) return;
    if (activeStamp.label === 'GUGUR' || activeStamp.label === 'TERTANGKAP') return;
    const t = setTimeout(() => setActiveStamp(null), 3200);
    return () => clearTimeout(t);
  }, [activeStamp]);

  const maybeDispatch = useCallback(
    (kind: DispatchTriggerKind, nextState: CharacterState, contextLabel?: string) => {
      if (
        !nextState.alive ||
        nextState.prisonState ||
        nextState.pendingEvent ||
        nextState.pendingTrial
      ) {
        return;
      }
      const disp = buildActionDispatch(kind, nextState, contextLabel, Math.random);
      if (disp) {
        setActiveDispatch(disp);
        setDispatchMinimized(false);
        tacticalAudio.playTypewriter();
        tacticalAudio.playDocumentRustle();
      }
    },
    []
  );

  // Continuous Real-Time loop lives below; cleanup handled by effect hooks.

  const showToast = useCallback((msg: string) => {
    setNotice(msg);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const completeArrivalAtZone = useCallback(
    (zoneId: MapZoneId) => {
      const pendingTrip = travelTripRef.current;
      travelTripRef.current = null;
      setTravelTrip(null);

      if (pendingTrip && pendingTrip.toZoneId === zoneId && pendingTrip.distanceTiles > 0) {
        const curChar = characterRef.current;
        const curDisp = dispatchRef.current;
        const step = advanceSimulationClock(
          curChar,
          curDisp,
          pendingTrip.travelMinutes,
          Math.random
        );
        const fuelSpent =
          step.state.cashIdr >= pendingTrip.fuelCostIdr ? pendingTrip.fuelCostIdr : 0;
        const nextState: CharacterState = {
          ...step.state,
          cashIdr: Math.max(0, step.state.cashIdr - fuelSpent),
          fatigue: clampStat((step.state.fatigue ?? 0) + pendingTrip.fatigueCost, 0, 100),
        };
        characterRef.current = nextState;
        dispatchRef.current = step.activeDispatch;
        setCharacter(nextState);
        if (step.activeDispatch !== curDisp) {
          setActiveDispatch(step.activeDispatch);
          setDispatchMinimized(false);
        }
        if (fuelSpent > 0) {
          showToast(
            `Tiba di ${getZoneSpec(zoneId).shortLabel} (${pendingTrip.transport.label} · ${pendingTrip.travelMinutes} mnt · BBM ${formatIdr(fuelSpent)}).`
          );
        }
      }

      tacticalAudio.playTravelArrive();
      setActiveZone(zoneId);
    },
    [showToast]
  );

  // Fallback timer so travel always resolves smoothly even if browser throttles rAF
  useEffect(() => {
    if (!travelTrip) return;
    const t = setTimeout(() => {
      completeArrivalAtZone(travelTrip.toZoneId);
    }, travelTrip.durationMs + 220);
    return () => clearTimeout(t);
  }, [travelTrip, completeArrivalAtZone]);

  const handleSelectZone = useCallback(
    (zoneId: MapZoneId) => {
      tacticalAudio.playClick();
      if (activeZone === zoneId && !travelTripRef.current) {
        worldCanvasRef.current?.focusZone(zoneId, 1.15);
        return;
      }

      const curPos = worldCanvasRef.current?.getAvatarPosition() ?? {
        x: getZoneSpec(avatarTargetZone).doorX,
        y: getZoneSpec(avatarTargetZone).doorY,
      };
      const plan = computeTripDetails(curPos, zoneId, characterRef.current);

      setAvatarTargetZone(zoneId);
      worldCanvasRef.current?.focusZone(zoneId, 1.15);

      if (plan.route.length === 0 || plan.distanceTiles < 0.85) {
        setTravelTrip(null);
        setActiveZone(zoneId);
      } else {
        setActiveZone(null);
        setTravelTrip(plan);
      }
    },
    [activeZone, avatarTargetZone]
  );

  const handleFocusDockZone = useCallback(
    (zoneId: MapZoneId) => {
      handleSelectZone(zoneId);
    },
    [handleSelectZone]
  );

  // When a Telegram Dinas / Situation Report arrives, surface OfficialDispatchModal automatically
  useEffect(() => {
    if ((character.pendingEvent || activeDispatch) && screen === 'playing') {
      setDispatchMinimized(false);
    }
  }, [character.pendingEvent, activeDispatch, screen]);

  // Sync game state to body[data-state]
  useEffect(() => {
    const bodyState: GameScreenState =
      (screen === 'playing' || screen === 'paused') && !character.alive
        ? 'gameover'
        : screen;
    document.body.dataset.state = bodyState;
  }, [screen, character.alive]);

  // Persist retention progress
  useEffect(() => {
    try {
      localStorage.setItem(RETENTION_KEY, JSON.stringify(retention));
    } catch {
      // ignore storage errors
    }
  }, [retention]);

  // Persist active run (debounced) using versioned SaveManager v33 envelope
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused') return;
    const t = setTimeout(() => {
      const env = serializeSaveEnvelope(character, ancestors);
      try {
        localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(env));
        setSavedSnapshot({ character: env.character, ancestors: env.ancestors });
      } catch {
        // ignore storage quota errors
      }
    }, 650);
    return () => clearTimeout(t);
  }, [character, ancestors, screen]);

  // Keep gentle ambient audio synced with weather & toggle
  useEffect(() => {
    if (screen === 'playing' && ambienceEnabled && !muted) {
      tacticalAudio.setAmbience(true, character.simClock?.weather ?? 'Cerah');
    } else {
      tacticalAudio.stopAmbience();
    }
  }, [screen, ambienceEnabled, muted, character.simClock?.weather]);

  const upsertHallOfFame = useCallback((char: CharacterState) => {
    const entry = toHallOfFameEntry(char);
    setHallOfFame((prev) => {
      const filtered = prev.filter((item) => item.id !== entry.id);
      const next = [entry, ...filtered].slice(0, 20);
      try {
        localStorage.setItem(HOF_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if ((screen === 'playing' || screen === 'paused') && (!character.alive || character.rankOrder === 21)) {
      upsertHallOfFame(character);
    }
  }, [character, screen, upsertHallOfFame]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      tacticalAudio.muted = next;
      if (next) tacticalAudio.stopAmbience();
      return next;
    });
  }, []);

  const handleToggleAmbience = useCallback(() => {
    tacticalAudio.playClick();
    setAmbienceEnabled((prev) => !prev);
  }, []);

  const handleChangeVisualQuality = useCallback(
    (mode: VisualQualityMode) => {
      tacticalAudio.playClick();
      setVisualQuality(mode);
      setCharacter((prev) => ({ ...prev, visualQuality: mode }));
      showToast(`Kualitas visual disetel ke mode ${mode}.`);
    },
    [showToast]
  );

  // Global keyboard shortcuts (Escape / P Pause, Space Play/Pause, M National Map, Shift+M Mute, J Markas, C Dossier, F Rumah, A Samapta)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || targetEl?.isContentEditable) return;

      if (e.code === 'KeyM' && e.shiftKey) {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (e.code === 'KeyM' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (screen === 'playing' && character.alive && !characterDossierOpen && !showDynasty && !showRoadmap) {
          e.preventDefault();
          tacticalAudio.playClick();
          setNationalMapOpen((prev) => !prev);
        }
        return;
      }

      if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (
          screen === 'playing' &&
          character.alive &&
          !nationalMapOpen &&
          !characterDossierOpen &&
          !showDynasty &&
          !showRoadmap &&
          !character.pendingEvent &&
          !character.pendingTrial
        ) {
          e.preventDefault();
          tacticalAudio.playClick();
          setClockSpeed((prev) => (prev === 0 ? preAutoPauseSpeedRef.current || 1 : 0));
        }
        return;
      }

      if (screen === 'playing' && character.alive && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'KeyJ') {
          e.preventDefault();
          setNationalMapOpen(false);
          handleSelectZone('markas');
          return;
        }
        if (e.code === 'KeyF') {
          e.preventDefault();
          setNationalMapOpen(false);
          handleSelectZone('rumah');
          return;
        }
        if (e.code === 'KeyA') {
          e.preventDefault();
          setNationalMapOpen(false);
          handleSelectZone('samapta');
          return;
        }
        if (e.code === 'KeyC') {
          e.preventDefault();
          tacticalAudio.playDocumentRustle();
          setCharacterDossierOpen((prev) => !prev);
          return;
        }
      }

      if (e.key === 'Escape') {
        if (nationalMapOpen) {
          e.preventDefault();
          setNationalMapOpen(false);
          return;
        }
        if (characterDossierOpen) {
          e.preventDefault();
          setCharacterDossierOpen(false);
          return;
        }
        if (showRoadmap) {
          e.preventDefault();
          setShowRoadmap(false);
          return;
        }
        if (showDynasty) {
          e.preventDefault();
          setShowDynasty(false);
          return;
        }
        if (activeZone) {
          e.preventDefault();
          setActiveZone(null);
          return;
        }
      }

      if (e.key === 'Escape' || e.code === 'KeyP') {
        if (
          (screen === 'playing' || screen === 'paused') &&
          character.alive &&
          !nationalMapOpen &&
          !characterDossierOpen &&
          !showDynasty &&
          !showRoadmap &&
          !character.pendingEvent &&
          !character.pendingTrial
        ) {
          e.preventDefault();
          setScreen((prev) => (prev === 'playing' ? 'paused' : 'playing'));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    activeZone,
    character.alive,
    character.pendingEvent,
    character.pendingTrial,
    nationalMapOpen,
    characterDossierOpen,
    showDynasty,
    showRoadmap,
    handleToggleMute,
    handleSelectZone,
  ]);

  const handleStartNew = useCallback(
    (opts: StartNewOptions) => {
      tacticalAudio.playFanfare();
      const base = opts.starterPresetId
        ? createCharacterFromPreset(opts.starterPresetId, {
            ...opts,
            initialTraits: retention.unlockedLegacyTraits,
          })
        : createInitialCharacter({
            ...opts,
            initialTraits: retention.unlockedLegacyTraits,
          });
      const ironmanLocked = Boolean(opts.ironman || opts.difficulty === 'IRONMAN');
      const normalizedDifficulty = opts.difficulty === 'IRONMAN' ? 'HARDCORE' : opts.difficulty;
      const fresh = hydrateCharacterV35({
        ...base,
        difficulty: normalizedDifficulty,
        ironmanLocked,
        npcs: ensureNpcsForCharacter(base),
      });
      setCharacter(fresh);
      setAncestors([]);
      setActiveDispatch(null);
      setDispatchMinimized(false);
      setOfflineSitrep(null);
      setActiveStamp(null);
      setActiveZone(null);
      setNationalMapOpen(false);
      setTravelTrip(null);
      setAvatarTargetZone('markas');
      setDossierOpen(false);
      setCharacterDossierOpen(false);
      setNotice(null);
      preAutoPauseSpeedRef.current = 1;
      wasAutoPausedRef.current = false;
      setClockSpeed(1);
      setScreen('playing');
    },
    [retention.unlockedLegacyTraits]
  );

  const activateLoadedCampaign = useCallback(
    (loadedChar: CharacterState, loadedAncestors: AncestorRecord[], noticeMsg?: string) => {
      const hydrated = hydrateCharacterV35(loadedChar);
      const offline = computeOfflineSitrep(hydrated, Date.now(), Math.random);
      setCharacter(offline.state);
      setAncestors(loadedAncestors);
      setVisualQuality(offline.state.visualQuality ?? 'TINGGI');
      setOfflineSitrep(offline.sitrep);
      setActiveDispatch(null);
      setDispatchMinimized(false);
      setActiveStamp(null);
      setActiveZone(null);
      setNationalMapOpen(false);
      setTravelTrip(null);
      setAvatarTargetZone('markas');
      setDossierOpen(false);
      setCharacterDossierOpen(false);
      preAutoPauseSpeedRef.current = 1;
      wasAutoPausedRef.current = false;
      setClockSpeed(1);
      setScreen('playing');
      if (noticeMsg) showToast(noticeMsg);
    },
    [showToast]
  );

  const handleContinueSaved = () => {
    if (!savedSnapshot) return;
    tacticalAudio.playClick();
    activateLoadedCampaign(
      savedSnapshot.character,
      savedSnapshot.ancestors ?? [],
      savedSnapshot.migratedFromV32
        ? 'Simpanan lama berhasil dimigrasi aman ke skema v35.'
        : undefined
    );
  };

  const handleSaveToSlot = useCallback(
    (slotId: number) => {
      const ok = saveToSlot(slotId, character, ancestors);
      if (ok) {
        tacticalAudio.playStamp();
        setSaveSlots(listSaveSlots());
        showToast(`Simpanan tercatat pada Slot ${slotId}.`);
      } else {
        tacticalAudio.playMiss();
        showToast('Slot simpanan terkunci pada Mode Ironman.');
      }
    },
    [character, ancestors, showToast]
  );

  const handleLoadFromSlot = useCallback(
    (slotId: number) => {
      const res = loadFromSlot(slotId);
      if (res.ok && res.payload) {
        tacticalAudio.playClick();
        activateLoadedCampaign(
          res.payload.character,
          res.payload.ancestors,
          `Slot ${slotId} berhasil dimuat.`
        );
      } else {
        tacticalAudio.playMiss();
        showToast(res.error ?? 'Gagal memuat slot simpanan.');
      }
    },
    [activateLoadedCampaign, showToast]
  );

  const handleExportJson = useCallback(() => {
    const jsonText = exportSaveAsJson(character, ancestors);
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saptamarga-v35-${getFullName(character).toLowerCase().replace(/\s+/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    tacticalAudio.playDocumentRustle();
    showToast('Berkas simpan JSON v35 berhasil diekspor.');
  }, [character, ancestors, showToast]);

  const handleImportJson = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      const res = importSaveFromJson(jsonText);
      if (!res.ok || !res.payload) {
        tacticalAudio.playMiss();
        return { ok: false, error: res.error ?? 'Format JSON tidak valid.' };
      }
      tacticalAudio.playFanfare();
      activateLoadedCampaign(
        res.payload.character,
        res.payload.ancestors,
        res.migratedFromV32
          ? 'Impor simpanan lama berhasil dimigrasi aman ke SAPTAMARGA v35.'
          : 'Impor simpanan v35 berhasil dimuat.'
      );
      return { ok: true };
    },
    [activateLoadedCampaign]
  );

  const handleClearSaved = () => {
    try {
      localStorage.removeItem(SAVE_STORAGE_KEY);
    } catch {
      // ignore
    }
    setSavedSnapshot(null);
    tacticalAudio.playClick();
  };

  // Smart Auto-Pause whenever Telegram Dinas, Trial, or Death activates
  useEffect(() => {
    if (isAutoPaused) {
      if (!wasAutoPausedRef.current) {
        wasAutoPausedRef.current = true;
        if (clockSpeed > 0) {
          preAutoPauseSpeedRef.current = clockSpeed;
          setClockSpeed(0);
        }
      }
    } else if (wasAutoPausedRef.current) {
      wasAutoPausedRef.current = false;
      if (screen === 'playing' && preAutoPauseSpeedRef.current > 0) {
        setClockSpeed(preAutoPauseSpeedRef.current);
      }
    }
  }, [isAutoPaused, clockSpeed, screen]);

  // Continuous Real-Time Simulation Loop (paused automatically when tab hidden)
  useEffect(() => {
    if (
      screen !== 'playing' ||
      clockSpeed === 0 ||
      isAutoPaused ||
      showDynasty ||
      showRoadmap ||
      !tabVisible
    ) {
      return;
    }

    const minutesPerTick = clockSpeed * 12;
    const timer = setInterval(() => {
      const tickStart = performance.now();
      const curChar = characterRef.current;
      const curDisp = dispatchRef.current;
      const res = advanceSimulationClock(curChar, curDisp, minutesPerTick, Math.random);
      characterRef.current = res.state;
      dispatchRef.current = res.activeDispatch;
      setCharacter(res.state);
      if (res.activeDispatch !== curDisp) {
        setActiveDispatch(res.activeDispatch);
      }

      if (!res.state.alive && curChar.alive) {
        triggerStamp('GUGUR', 'red', `Usia ${res.state.age} Thn`);
      } else if (res.state.pendingEvent && !curChar.pendingEvent) {
        tacticalAudio.playTypewriter();
        setDossierOpen(true);
      }

      if (res.monthlyPayrollTriggered) {
        spawnWorldPopups([{ zoneId: 'bank', text: '+Gaji Bulanan', tone: 'gold' }]);
      }

      if (res.notifications.length > 0) {
        showToast(res.notifications[res.notifications.length - 1]);
      }
      simTickMsRef.current = Number((performance.now() - tickStart).toFixed(2));
    }, 150);

    return () => clearInterval(timer);
  }, [
    screen,
    clockSpeed,
    isAutoPaused,
    showDynasty,
    showRoadmap,
    tabVisible,
    showToast,
    triggerStamp,
    spawnWorldPopups,
  ]);

  const handleChangeClockSpeed = useCallback((speed: SimClockSpeed) => {
    tacticalAudio.playClick();
    preAutoPauseSpeedRef.current = speed;
    setClockSpeed(speed);
  }, []);

  const handleFastForwardAgenda = useCallback(() => {
    tacticalAudio.playClick();
    const curChar = characterRef.current;
    const curDisp = dispatchRef.current;
    const res = fastForwardToNextAgenda(curChar, curDisp, Math.random);
    characterRef.current = res.state;
    dispatchRef.current = res.activeDispatch;
    setCharacter(res.state);
    setActiveDispatch(res.activeDispatch);
    showToast(res.agendaSummary);
    if (!res.state.alive && curChar.alive) {
      triggerStamp('GUGUR', 'red', `Usia ${res.state.age} Thn`);
    } else if (res.state.pendingEvent && !curChar.pendingEvent) {
      tacticalAudio.playTypewriter();
      setDossierOpen(true);
    }
    if (res.monthlyPayrollTriggered) {
      spawnWorldPopups([{ zoneId: 'bank', text: '+Gaji Bulanan', tone: 'gold' }]);
    }
  }, [showToast, triggerStamp, spawnWorldPopups]);

  const handleChangeWeeklyRoutine = useCallback(
    (key: keyof WeeklyRoutineConfig, value: number) => {
      setCharacter((prev) => ({
        ...prev,
        weeklyRoutine: updateWeeklyRoutineAllocation(
          normalizeWeeklyRoutine(prev.weeklyRoutine),
          key,
          value
        ),
      }));
    },
    []
  );

  const handleApplyRoutinePreset = useCallback(
    (routine: WeeklyRoutineConfig) => {
      tacticalAudio.playClick();
      setCharacter((prev) => ({
        ...prev,
        weeklyRoutine: routine,
      }));
      showToast('Pola Jadwal Rutinitas Mingguan diperbarui.');
    },
    [showToast]
  );

  const handleSignPaperwork = useCallback(() => {
    const res = signDeskPaperwork(characterRef.current, Math.random);
    characterRef.current = res.state;
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playStamp();
      triggerStamp('DISAHKAN', 'gold', 'Berkas Satuan');
      spawnWorldPopups([
        { zoneId: 'markas', text: '+1 Disiplin', tone: 'green' },
        { zoneId: 'markas', text: '+2 Jasa', tone: 'gold' },
      ]);
    } else {
      tacticalAudio.playMiss();
    }
  }, [showToast, triggerStamp, spawnWorldPopups]);

  const handleRestAtHome = useCallback(() => {
    const res = restAtQuarters(characterRef.current, Math.random);
    characterRef.current = res.state;
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups(res.popups);
    } else {
      tacticalAudio.playMiss();
    }
  }, [showToast, spawnWorldPopups]);

  const handleRenovateHome = useCallback(() => {
    const res = renovateHomeQuarters(characterRef.current, Math.random);
    characterRef.current = res.state;
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      spawnWorldPopups(res.popups);
    } else {
      tacticalAudio.playMiss();
    }
  }, [showToast, spawnWorldPopups]);

  const handleCollectDailySetoran = useCallback(() => {
    const res = collectDailyBusinessSetoran(characterRef.current, Math.random);
    characterRef.current = res.state;
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups(res.popups);
    } else {
      tacticalAudio.playMiss();
    }
  }, [showToast, spawnWorldPopups]);

  const handlePayMonthlyBill = useCallback(() => {
    const res = payMonthlyBankBill(characterRef.current, Math.random);
    characterRef.current = res.state;
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playStamp();
      spawnWorldPopups([{ zoneId: 'bank', text: 'Tagihan Lunas', tone: 'green' }]);
    } else {
      tacticalAudio.playMiss();
    }
  }, [showToast, spawnWorldPopups]);

  const handleResolveEvent = useCallback(
    (choiceId: string) => {
      setCharacter((prev) => {
        const next = applyEventChoice(prev, choiceId);
        if (!next.alive) {
          triggerStamp('GUGUR', 'red', `Usia ${next.age} Thn`);
        } else {
          triggerStamp('DISAHKAN', 'gold', 'Telegram Dinas');
        }
        return next;
      });
    },
    [triggerStamp]
  );

  const handleResolveDispatchChoice = useCallback(
    (choiceId: string) => {
      if (!activeDispatch) return;
      const res = applySituationDispatchChoice(character, activeDispatch, choiceId, Math.random);
      setCharacter(res.state);
      setActiveDispatch(null);
      if (res.ok) {
        triggerStamp('DISAHKAN', 'gold', 'Tindak Lanjut');
        showToast(res.message);
      }
    },
    [activeDispatch, character, showToast, triggerStamp]
  );

  const handleEnlist = (matra: Matra, path: EnlistmentPathId, korpsId: string) => {
    const res = enlistTni(character, matra, path, Math.random, korpsId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.accepted) {
      tacticalAudio.playFanfare();
      triggerStamp('LULUS', 'green', `TNI ${matra}`);
      spawnWorldPopups([{ zoneId: 'markas', text: `LULUS TNI ${matra}!`, tone: 'gold' }]);
      maybeDispatch('enlist_pass', res.state);
    } else {
      tacticalAudio.playMiss();
      triggerStamp('TIDAK LULUS', 'red', 'Seleksi TNI');
    }
  };

  const handlePromote = () => {
    const res = promoteRank(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.promoted) {
      tacticalAudio.playFanfare();
      setRetention((prev) => ({ ...prev, hasPromotedRank: true }));
      const rankLabel = getRankDisplayName(res.state.rankOrder, res.state.matra);
      triggerStamp('NAIK PANGKAT', 'gold', rankLabel);
      spawnWorldPopups([{ zoneId: 'markas', text: `Naik: ${rankLabel}`, tone: 'gold' }]);
      maybeDispatch('promote', res.state);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleTakeCourse = (courseId: string, options?: { honors?: boolean }) => {
    const res = takeMilitaryCourse(character, courseId, Math.random, options);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      triggerStamp('LULUS', 'green', 'Pendidikan Brevet');
      spawnWorldPopups([{ zoneId: 'kampus', text: '+Brevet / Jasa', tone: 'gold' }]);
      maybeDispatch('course', res.state, courseId);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handlePerformUnitDuty = (dutyId: UnitDutyId) => {
    const res = performUnitDuty(character, dutyId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'markas', text: '+Jasa & Tunjangan', tone: 'gold' }]);
      maybeDispatch('unit_duty', res.state);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleChangeKorps = (korpsId: string) => {
    const res = changeKorps(character, korpsId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
  };

  const handleBuyAsset = (catalogId: string) => {
    const res = buyAsset(character, catalogId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([
        { zoneId: activeZone ?? 'bisnis', text: 'Aset Dibeli', tone: 'gold' },
      ]);
    } else tacticalAudio.playMiss();
  };

  const handleSellAsset = (assetId: string) => {
    const res = sellAsset(character, assetId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([
        { zoneId: activeZone ?? 'bisnis', text: '+Kas Penjualan', tone: 'green' },
      ]);
    } else tacticalAudio.playMiss();
  };

  const handleInvestInstrument = (instrument: InvestmentInstrumentId, amountIdr: number) => {
    const res = investInInstrument(character, instrument, amountIdr, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'bank', text: `Invest ${instrument.toUpperCase()}`, tone: 'gold' }]);
    } else tacticalAudio.playMiss();
  };

  const handleWithdrawInvestment = (instrument: InvestmentInstrumentId, amountIdr: number) => {
    const res = withdrawInvestment(character, instrument, amountIdr, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'bank', text: '+Kas Cair', tone: 'green' }]);
    } else tacticalAudio.playMiss();
  };

  const handleApplyLoan = (offerId: string) => {
    const res = applyForSoldierLoan(character, offerId, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      triggerStamp('DISAHKAN', 'gold', 'Akad Kredit');
      spawnWorldPopups([{ zoneId: 'bank', text: '+Dana Kredit', tone: 'gold' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleRepayLoan = (loanId: string, amountIdr?: number) => {
    const res = repayLoanExtra(character, loanId, amountIdr, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'bank', text: 'Cicilan Dibayar', tone: 'green' }]);
    } else tacticalAudio.playMiss();
  };

  const handleUpdateBusinessOps = (assetId: string, ops: Partial<BusinessOpsConfig>) => {
    const res = updateBusinessOperations(character, assetId, ops, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
    else tacticalAudio.playMiss();
  };

  const handleClearSkck = () => {
    const res = clearSkckRecord(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleRehabilitateDiscipline = () => {
    const res = rehabilitateMilitaryRecord(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleRecordEnlistmentFail = (
    path: EnlistmentPathId,
    stage: SelectionStageName,
    reasons: string[]
  ) => {
    const nextState = recordFailedEnlistmentAttempt(
      character,
      path,
      reasons[0] ?? 'Gagal Seleksi TNI',
      Math.random,
      { stage, reasons, advanceOneYear: true }
    );
    setCharacter(nextState);
    tacticalAudio.playMiss();
    triggerStamp('TIDAK LULUS', 'red', `Tahap ${stage}`);
    showToast(`Gugur pada tahap ${stage} (${reasons[0] ?? 'Syarat belum cukup'}).`);
  };

  const handleInteractMember = (memberId: string, interaction: FamilyInteractionType) => {
    const res = interactWithFamilyMember(character, memberId, interaction);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'rumah', text: '+Kedekatan', tone: 'green' }]);
    } else tacticalAudio.playMiss();
  };

  const handleCompleteTraining = useCallback(
    (result: TrainingResult) => {
      setCharacter((prev) => {
        const next = applyTrainingResult(prev, result);
        showToast(
          `Latihan selesai: Nilai ${result.grade} (${result.score}/100) · Samapta: ${next.samaptaScore}/100`
        );
        return next;
      });
      spawnWorldPopups([
        { zoneId: 'samapta', text: `Samapta Nilai ${result.grade}`, tone: 'green' },
      ]);
      if (result.grade === 'A' || result.grade === 'B') {
        triggerStamp('LULUS', 'green', `Nilai ${result.grade}`);
      }
    },
    [showToast, triggerStamp, spawnWorldPopups]
  );

  const handleAction = (id: LifeActionId) => {
    const res = performLifeAction(character, id);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      const targetPopupZone: MapZoneId =
        id === 'workout'
          ? 'samapta'
          : id === 'study' || id === 'kuliah_s1' || id === 'waiting_bimbel'
          ? 'kampus'
          : id === 'part_time_work'
          ? 'bisnis'
          : id === 'medical' || id === 'waiting_physio' || id === 'find_partner' || id === 'marry' || id === 'have_child'
          ? 'rumah'
          : 'markas';
      const labelText =
        id === 'workout'
          ? '+Fisik'
          : id === 'study'
          ? '+Cerdas'
          : id === 'medical'
          ? '+Kesehatan'
          : id === 'part_time_work'
          ? '+Upah Sipil'
          : 'Selesai';
      spawnWorldPopups([{ zoneId: targetPopupZone, text: labelText, tone: 'green' }]);
      actionPulseCountRef.current += 1;
      if (actionPulseCountRef.current % 2 === 1) {
        maybeDispatch('life_action', res.state);
      }
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleJoinClub = (clubId: ClubId) => {
    const res = joinClub(character, clubId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleSelectSchoolTrack = (schoolTrack: SchoolTrack) => {
    const res = selectSchoolTrack(character, schoolTrack);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleDoHobby = (hobbyId: HobbyId) => {
    const res = doHobby(character, hobbyId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleTakeDrivingLicense = () => {
    const res = takeDrivingLicenseTest(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      triggerStamp('LULUS', 'green', 'SIM TNI/Umum');
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleStartDeployment = (deploymentId: string) => {
    const res = startDeployment(character, deploymentId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      triggerStamp('DISAHKAN', 'gold', 'Satgas Operasi');
      maybeDispatch('deployment', res.state, res.state.activeDeployment?.name);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleExecuteSpecialAssignment = (
    assignmentId: string,
    stance: TacticalStance = 'seimbang'
  ) => {
    const res = executeSpecialAssignment(character, assignmentId, Math.random, stance);
    setCharacter(res.state);
    showToast(res.message);
    if (!res.state.alive) {
      tacticalAudio.playMiss();
      triggerStamp('GUGUR', 'red', 'Operasi Lapangan');
    } else if (res.ok && res.success) {
      tacticalAudio.playFanfare();
      triggerStamp('MISI TUNTAS', 'green', assignmentId.toUpperCase());
      setRetention((prev) => ({ ...prev, hasCompletedTacticalOp: true }));
    } else {
      tacticalAudio.playMiss();
      triggerStamp('TERKENDALA', 'red', 'Operasi Lapangan');
    }
  };

  const handleExecuteOperationChain = (
    assignmentId: string,
    stance: TacticalStance,
    stageResults: OperationStageResultRecord[]
  ) => {
    const spec = SPECIAL_ASSIGNMENTS_CATALOG.find((s) => s.id === assignmentId);
    if (!spec) return;
    const outcome = resolveOperationChainOutcome(character, spec, stance, stageResults);
    const nextChar = syncAchievements(outcome.state);
    setCharacter(nextChar);
    showToast(outcome.message);
    if (!nextChar.alive) {
      tacticalAudio.playMiss();
      triggerStamp('GUGUR', 'red', spec.codename);
    } else if (outcome.success) {
      tacticalAudio.playFanfare();
      triggerStamp('MISI TUNTAS', 'green', spec.codename);
      setRetention((prev) => ({ ...prev, hasCompletedTacticalOp: true }));
    } else {
      tacticalAudio.playMiss();
      triggerStamp('TERKENDALA', 'red', spec.codename);
    }
  };

  const handleSparRival = (rivalId: string) => {
    const res = sparWithRival(character, rivalId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  // v34 Deep Society, Household Economy, Business 2.0 & Civilian Career Handlers
  const handleChangeStandardOfLiving = (sol: StandardOfLivingId) => {
    const res = setHouseholdStandardOfLiving(character, sol);
    setCharacter(res.state);
    showToast(res.message);
    tacticalAudio.playClick();
  };

  const handleTransferReserve = (
    target: 'savings' | 'emergency',
    amountIdr: number,
    direction: 'deposit' | 'withdraw'
  ) => {
    const res = transferToSavingsOrEmergency(character, target, amountIdr, direction);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleWithdrawDividend = (assetId: string, amountIdr: number) => {
    const res = withdrawBusinessDividend(character, assetId, amountIdr);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'bisnis', text: '+Dividen Usaha', tone: 'gold' }]);
    } else tacticalAudio.playMiss();
  };

  const handleInjectCapital = (assetId: string, amountIdr: number) => {
    const res = injectBusinessCapital(character, assetId, amountIdr);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleToggleBusinessManager = (assetId: string) => {
    const res = toggleBusinessManager(character, assetId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
    else tacticalAudio.playMiss();
  };

  const handleResolveBusinessCrisis = (assetId: string, success: boolean, bonusCashIdr: number) => {
    const entities = ensureBusinessEntities(character);
    const ent = entities[assetId];
    if (!ent) return;
    const nextEntities = {
      ...entities,
      [assetId]: {
        ...ent,
        companyCashIdr: ent.companyCashIdr + bonusCashIdr,
        qualityScore: clampStat(ent.qualityScore + (success ? 6 : 2)),
        demandScore: Math.min(1.6, Number((ent.demandScore + (success ? 0.08 : 0.02)).toFixed(2))),
      },
    };
    const nextChar = recordCashLedgerTransaction(
      {
        ...character,
        stats: {
          ...character.stats,
          intellect: clampStat(character.stats.intellect + (success ? 1 : 0)),
        },
        businessEntities: nextEntities,
      },
      {
        category: 'BUSINESS',
        fromAccount: `Negosiasi Vendor (${ent.name})`,
        toAccount: 'Kas Pribadi',
        deltaCashIdr: success ? Math.round(bonusCashIdr * 0.35) : 0,
        note: success
          ? `Kontrak vendor unggul untuk ${ent.name}`
          : `Kesepakatan vendor standar untuk ${ent.name}`,
      }
    );
    setCharacter(nextChar);
    if (success) {
      tacticalAudio.playFanfare();
      triggerStamp('DISAHKAN', 'gold', 'Kontrak Vendor');
      showToast(`Negosiasi sukses! Kas perusahaan ${ent.name} +${formatIdr(bonusCashIdr)}.`);
    } else {
      tacticalAudio.playClick();
      showToast(`Negosiasi selesai dengan kesepakatan standar.`);
    }
  };

  const handleApplyCivilianJob = (offerId: string, interviewBonus: number) => {
    let sourceChar = character;
    const baseOffers = sourceChar.civilianCareer?.jobOffers?.length
      ? sourceChar.civilianCareer.jobOffers
      : generateCivilianJobOffers(sourceChar);
    if (!baseOffers.some((o) => o.id === offerId || o.roleId === offerId)) {
      const loc = ensureLocationProfile(sourceChar);
      const regOffers = generateRegionalJobOffers(sourceChar, loc.currentLocation, Math.random);
      const sectorHint = offerId.startsWith('regoff_') ? offerId.split('_')[2] : undefined;
      const matchedReg =
        regOffers.find((r) => r.id === offerId) ??
        (sectorHint ? regOffers.find((r) => r.industry === sectorHint) : undefined);
      const injectedOffer = matchedReg ? { ...matchedReg, id: offerId } : undefined;
      if (injectedOffer) {
        sourceChar = {
          ...sourceChar,
          civilianCareer: sourceChar.civilianCareer
            ? {
                ...sourceChar.civilianCareer,
                jobOffers: [...baseOffers, injectedOffer],
              }
            : {
                category: injectedOffer.category,
                roleId: '',
                roleTitle: 'Pencari Kerja Sipil',
                companyName: '',
                level: 0,
                maxLevel: 5,
                monthlySalaryIdr: 0,
                performanceScore: 70,
                monthsInRole: 0,
                probationMonthsLeft: 0,
                unemployedMonths: 0,
                severanceReceivedIdr: 0,
                layoffCount: 0,
                employerSatisfaction: 70,
                jobOffers: [...baseOffers, injectedOffer],
                careerHistory: [],
              },
        };
      }
    }
    const res = applyForCivilianJob(sourceChar, offerId, interviewBonus, Math.random);
    const synced = {
      ...res.state,
      ambition: evaluateAmbitionProgress(res.state),
    };
    setCharacter(synced);
    showToast(res.message);
    if (res.accepted) {
      tacticalAudio.playFanfare();
      triggerStamp('LULUS', 'green', 'Diterima Bekerja');
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleResignCivilianJob = () => {
    const res = resignCivilianJob(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
  };

  const handleChangeDomicile = (regionId: DomicileRegionId) => {
    const res = changeDomicileRegion(character, regionId, Math.random);
    const nextLoc = ensureLocationProfile(res.state);
    const nextWorld = ensureNationalWorld(res.state);
    const nextState: CharacterState = res.ok
      ? {
          ...res.state,
          locationProfile: {
            ...nextLoc,
            currentLocation: regionId,
            primaryResidence: regionId,
            workplaceRegion: regionId,
            familyResidence: regionId,
          },
          nationalWorld: {
            ...nextWorld,
            activeRegionId: regionId,
          },
        }
      : res.state;
    setCharacter(nextState);
    showToast(res.message);
    if (res.ok) tacticalAudio.playStamp();
    else tacticalAudio.playMiss();
  };

  // v35 National Travel, Relocation, Career Daily Work, Competitive Market, Real Estate, Health, Insurance & Inbox Handlers
  const handleIntercityTravel = (
    option: IntercityTripOption,
    activity: InTransitActivityId,
    purpose: IntercityTripRecord['purpose']
  ) => {
    const res = executeIntercityTravel(character, option, activity, purpose, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playTravelArrive();
    else tacticalAudio.playMiss();
  };

  const handleRelocateRegion = (targetRegion: DomicileRegionId, moveFamilyTogether: boolean) => {
    const res = executeRelocation(character, targetRegion, moveFamilyTogether, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playStamp();
      triggerStamp('DISAHKAN', 'gold', `Domisili ${targetRegion}`);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleRunCareerDailyWork = (mode: WorkTaskPriorityMode) => {
    const res = runCareerDailyWork(character, mode, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'markas', text: '+Kinerja', tone: 'green' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleOrderSupplier = (productId: string, units: number, supplierId: string) => {
    const res = orderSupplierInventory(character, productId, units, supplierId, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleUpdateProductStrategy = (productId: string, unitPriceIdr: number, capacity: number) => {
    const res = updateProductStrategy(character, productId, unitPriceIdr, capacity);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
    else tacticalAudio.playMiss();
  };

  const handleAcquireAICompany = (aiCompanyId: string) => {
    const res = acquireAICompany(character, aiCompanyId, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      triggerStamp('DISAHKAN', 'gold', 'Akuisisi Perusahaan');
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleSubmitTenderBid = (tenderId: string, bidPriceIdr: number) => {
    const res = submitTenderBid(character, tenderId, bidPriceIdr, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.won) {
      tacticalAudio.playFanfare();
      triggerStamp('DISAHKAN', 'gold', 'Menang Tender');
    } else if (res.ok) {
      tacticalAudio.playClick();
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleBuyProperty = (kind: PropertyKindId) => {
    const res = buyPropertyAsset(character, kind);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      spawnWorldPopups([{ zoneId: 'bank', text: '+Properti', tone: 'gold' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleSellProperty = (propertyId: string) => {
    const res = sellPropertyAsset(character, propertyId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleRenovateProperty = (propertyId: string) => {
    const res = renovatePropertyAsset(character, propertyId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleTogglePropertyRental = (propertyId: string) => {
    const res = togglePropertyRental(character, propertyId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
  };

  const handleServiceVehicle = (vehicleId: string) => {
    const res = serviceVehicle(character, vehicleId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleSellVehicle = (vehicleId: string) => {
    const res = sellVehicle(character, vehicleId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handlePurchaseInsurance = (planId: string) => {
    const res = purchaseInsurancePolicy(character, planId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playStamp();
    else tacticalAudio.playMiss();
  };

  const handleToggleInsurance = (policyId: string) => {
    const res = toggleInsurancePolicy(character, policyId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
  };

  const handleClaimInsurance = (policyId: string) => {
    const res = fileEligiblePolicyClaim(character, policyId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      spawnWorldPopups([{ zoneId: 'rumah', text: `+Klaim`, tone: 'gold' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleApplyInstitution = (institutionId: string) => {
    const res = applyToInstitution(character, institutionId, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playStamp();
      spawnWorldPopups([{ zoneId: 'markas', text: '+Gabung Org', tone: 'gold' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleNetworkInstitution = (institutionId: string) => {
    const res = networkInInstitution(character, institutionId, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'markas', text: '+Relasi', tone: 'green' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handlePromoteInstitution = (institutionId: string) => {
    const res = pursueInstitutionPromotion(character, institutionId, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      spawnWorldPopups([{ zoneId: 'markas', text: 'Promosi Org!', tone: 'gold' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleVisitHealthFacility = (facility: HealthFacilityId) => {
    const res = visitHealthFacility(character, facility, Math.random);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'rumah', text: '+Kesehatan', tone: 'green' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handlePerformDailyActivity = (activityId: string) => {
    const res = performDailyActivity(character, activityId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'rumah', text: 'Agenda Selesai', tone: 'green' }]);
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleRespondMessage = (msgId: string, choiceId: string) => {
    const res = respondToPersonalMessage(character, msgId, choiceId);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
    else tacticalAudio.playMiss();
  };

  const handleResolveCommandMiniGame = (
    kind: 'staff_triage' | 'leadership_eval',
    scoreBonus: number
  ) => {
    const excellent = scoreBonus >= 5;
    const meritAdd = excellent ? 6 : 3;
    const repAdd = excellent ? 4 : 2;
    const nextChar: CharacterState = {
      ...character,
      meritPoints: character.meritPoints + meritAdd,
      reputation: clampStat(character.reputation + repAdd),
      stats: {
        ...character.stats,
        discipline: clampStat(character.stats.discipline + (excellent ? 2 : 1)),
      },
      militaryRecord: character.militaryRecord
        ? {
            ...character.militaryRecord,
            supervisorEndorsement: clampStat(
              character.militaryRecord.supervisorEndorsement + (excellent ? 4 : 1)
            ),
          }
        : character.militaryRecord,
    };
    setCharacter(nextChar);
    if (excellent) {
      tacticalAudio.playFanfare();
      triggerStamp('LULUS', 'gold', kind === 'staff_triage' ? 'Staf Prima' : 'Komando Solid');
    } else {
      tacticalAudio.playHit();
    }
    showToast(
      `${kind === 'staff_triage' ? 'Prioritas Dokumen Staf' : 'Evaluasi Kepemimpinan'} tuntas (+${meritAdd} Jasa, +${repAdd} Rep).`
    );
  };

  const handleSetParentingStyle = (style: ParentingStyle) => {
    const res = setParentingStyle(character, style);
    setCharacter(res.state);
    showToast(res.message);
    tacticalAudio.playClick();
  };

  const handleDivorceSpouse = (custody: 'BERSAMA' | 'HAK_ASUH_PEMAIN' | 'HAK_ASUH_MANTAN') => {
    const res = divorceSpouse(character, custody, Math.random);
    const synced = { ...res.state, ambition: evaluateAmbitionProgress(res.state) };
    setCharacter(synced);
    showToast(res.message);
    if (res.ok) tacticalAudio.playStamp();
    else tacticalAudio.playMiss();
  };

  const handleSelectAmbition = (ambitionId: PlayerAmbitionId) => {
    const res = selectAmbition(character, ambitionId);
    setCharacter(res.state);
    showToast(res.message);
    tacticalAudio.playClick();
  };

  const handleUpdateNotificationPrefs = (patch: Partial<NotificationPreferences>) => {
    setCharacter((prev) => ({
      ...prev,
      notificationPrefs: {
        autoPauseOnP0: prev.notificationPrefs?.autoPauseOnP0 ?? true,
        autoPauseOnP1: prev.notificationPrefs?.autoPauseOnP1 ?? true,
        showP2Toasts: prev.notificationPrefs?.showP2Toasts ?? true,
        digestWeeklySitrep: prev.notificationPrefs?.digestWeeklySitrep ?? false,
        lastEventTriggersById: prev.notificationPrefs?.lastEventTriggersById ?? {},
        ...patch,
      },
    }));
    tacticalAudio.playClick();
  };

  const handleClaimRetentionDay = (
    day: RetentionDayId,
    chosenLegacyTrait: RetentionLegacyTraitId
  ) => {
    const res = claimRetentionMission(character, retention, day, chosenLegacyTrait);
    if (res.ok) {
      setCharacter(res.state);
      setRetention(res.progress);
      tacticalAudio.playFanfare();
    } else {
      tacticalAudio.playMiss();
    }
    showToast(res.message);
  };

  const handleRequestEarlyRetirement = () => {
    const res = requestEarlyRetirement(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playFanfare();
      triggerStamp('DISAHKAN', 'gold', 'Purnawirawan');
    } else {
      tacticalAudio.playMiss();
    }
  };

  const handleContinueAsHeir = (heirId?: string) => {
    tacticalAudio.playFanfare();
    upsertHallOfFame(character);
    const record = buildAncestorRecord(character);
    const nextGen = regenerateAsHeir(
      character,
      heirId,
      Math.random,
      retention.unlockedLegacyTraits
    );
    setAncestors((prev) => [record, ...prev]);
    setCharacter(nextGen);
    setActiveDispatch(null);
    setActiveStamp(null);
    setActiveZone(null);
    setAvatarTargetZone('markas');
    setDossierOpen(false);
    preAutoPauseSpeedRef.current = 1;
    wasAutoPausedRef.current = false;
    setClockSpeed(1);
    setScreen('playing');
    showToast(`Chapter Generasi ke-${nextGen.generation} dimulai sebagai ${getFullName(nextGen)}!`);
  };

  // Shadow & Justice Handlers
  const handleRunBuzzer = (target: 'opini_publik' | string) => {
    const res = runBuzzerOperation(character, target);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ottTriggered) {
      tacticalAudio.playMiss();
      triggerStamp('TERTANGKAP', 'red', 'OTT Intelijen');
    } else if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'bayangan', text: '+Dana Gelap', tone: 'red' }]);
    } else tacticalAudio.playMiss();
  };

  const handleRunCorruption = () => {
    const res = runIllegalBackingOrCorruption(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ottTriggered) {
      tacticalAudio.playMiss();
      triggerStamp('TERTANGKAP', 'red', 'OTT KPK/POM');
    } else if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'bayangan', text: '+Dana Gelap', tone: 'red' }]);
    } else tacticalAudio.playMiss();
  };

  const handleExpandSyndicate = () => {
    const res = formOrExpandSyndicate(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ottTriggered) triggerStamp('TERTANGKAP', 'red', 'OTT Gabungan');
    else if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handlePaySyndicate = () => {
    const res = paySyndicateHenchmen(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleRunSyndicateOp = () => {
    const res = runSyndicateOperation(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ottTriggered) triggerStamp('TERTANGKAP', 'red', 'OTT Kartel');
    else if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleBuildTerrorCell = () => {
    const res = buildTerrorCell(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ottTriggered) triggerStamp('TERTANGKAP', 'red', 'Densus 88');
    else if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleRunSabotage = () => {
    const res = runSabotageOperation(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.manhuntTriggered || res.ottTriggered) {
      triggerStamp('TERTANGKAP', 'red', 'Operasi Tangkap');
    } else if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleRecruitLoyalist = () => {
    const res = recruitEliteLoyalist(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ottTriggered) triggerStamp('TERTANGKAP', 'red', 'OTT POM TNI');
    else if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleExecuteCoup = (chosenChoiceIds: string[]) => {
    const res = executeCoupAttempt(character, chosenChoiceIds);
    setCharacter(syncAchievements(res.state));
    showToast(res.message);
    if (res.success) {
      tacticalAudio.playFanfare();
      triggerStamp('DISAHKAN', 'gold', 'Dewan Revolusi');
    } else {
      tacticalAudio.playMiss();
      if (!res.state.alive) triggerStamp('GUGUR', 'red', 'Gagal Kudeta');
      else triggerStamp('TERTANGKAP', 'red', 'Penumpasan');
    }
  };

  const handleLaunderMoney = (assetId: string, amountIdr: number) => {
    const res = launderMoneyThroughAsset(character, assetId, amountIdr);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) {
      tacticalAudio.playHit();
      spawnWorldPopups([{ zoneId: 'bank', text: '+Kas Bersih', tone: 'green' }]);
    } else tacticalAudio.playMiss();
  };

  const handleResolveAmbush = (action: AmbushActionId) => {
    const res = resolveAmbushAction(character, action);
    setCharacter(res.state);
    showToast(res.message);
    if (res.escaped || res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleTrialDefense = (defense: TrialDefenseId) => {
    const res = resolveTrialDefense(character, defense);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playClick();
    else tacticalAudio.playMiss();
  };

  const handleConfirmPrison = () => {
    const res = confirmPrisonVerdict(character);
    setCharacter(res.state);
    showToast(res.message);
    setActiveZone('bayangan');
    tacticalAudio.playMiss();
  };

  const handleTrialDeathPenaltyAction = (
    action: 'request_clemency' | 'execute_verdict',
    lastWillText: string
  ) => {
    const res = handleDeathPenaltyAction(character, action, lastWillText);
    setCharacter(res.state);
    showToast(res.message);
    if (res.clemencyGranted) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handlePrisonActivity = (activity: PrisonActivityId) => {
    const res = performPrisonActivity(character, activity);
    setCharacter(res.state);
    showToast(res.message);
    if (res.escaped) tacticalAudio.playFanfare();
    else if (res.died) tacticalAudio.playMiss();
    else if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleChangeSurname = (newSurname: string) => {
    const res = changeFamilyIdentitySurname(character, newSurname);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playFanfare();
    else tacticalAudio.playMiss();
  };

  const handleInheritUnderground = () => {
    const res = inheritUndergroundNetwork(character);
    setCharacter(res.state);
    showToast(res.message);
    if (res.ok) tacticalAudio.playHit();
    else tacticalAudio.playMiss();
  };

  const handleNpcInteract = useCallback(
    (npcId: string, action: NpcInteractionKind) => {
      const res = interactWithNpc(characterRef.current, npcId, action, Math.random);
      characterRef.current = res.state;
      setCharacter(res.state);
      showToast(res.message);
      if (res.ok) {
        tacticalAudio.playHit();
        spawnWorldPopups(res.popups);
      } else {
        tacticalAudio.playMiss();
      }
    },
    [showToast, spawnWorldPopups]
  );

  const handleWaitUntilZoneOpen = useCallback(
    (zoneId: MapZoneId) => {
      const cur = characterRef.current;
      const clock = cur.simClock ?? createInitialClock(cur.birthYear, cur.age);
      const status = isZoneOpenAtHour(zoneId, clock.hour);
      if (status.open) return;

      const deltaHours =
        status.openHour > clock.hour
          ? status.openHour - clock.hour
          : 24 - clock.hour + status.openHour;
      const prevDisp = dispatchRef.current;
      const res = advanceSimulationClock(cur, prevDisp, deltaHours * 60, Math.random);
      characterRef.current = res.state;
      dispatchRef.current = res.activeDispatch;
      setCharacter(res.state);
      if (res.activeDispatch !== prevDisp) {
        setActiveDispatch(res.activeDispatch);
        setDispatchMinimized(false);
      }
      tacticalAudio.playClick();
      showToast(
        `Menunggu ${deltaHours} jam hingga ${getZoneSpec(zoneId).shortLabel} dibuka pukul ${String(status.openHour).padStart(2, '0')}:00.`
      );
    },
    [showToast]
  );

  if (screen === 'title') {
    const savedSummary = savedSnapshot
      ? `${getFullName(savedSnapshot.character)} · Usia ${savedSnapshot.character.age}`
      : null;

    return (
      <>
        <TitleScreen
          hasSavedRun={Boolean(savedSnapshot)}
          savedSummary={savedSummary}
          saveSlots={saveSlots}
          hofCount={hallOfFame.length}
          modalOpen={showDynasty}
          onStartNew={handleStartNew}
          onContinueSaved={handleContinueSaved}
          onLoadFromSlot={handleLoadFromSlot}
          onImportJson={handleImportJson}
          onClearSaved={handleClearSaved}
          onOpenHallOfFame={() => {
            setDynastyInitialTab('hof');
            setShowDynasty(true);
          }}
        />
        {showDynasty && (
          <DynastyModal
            ancestors={savedSnapshot?.ancestors ?? ancestors}
            hallOfFame={hallOfFame}
            activeCharacter={savedSnapshot?.character ?? null}
            initialTab={dynastyInitialTab}
            onClose={() => setShowDynasty(false)}
          />
        )}
      </>
    );
  }

  const hasUnreadTelegram = Boolean(character.pendingEvent || activeDispatch);
  const clock = character.simClock ?? createInitialClock(character.birthYear, character.age);
  const formattedClock = formatIndonesianClock(clock);
  const effectivePaused = clockSpeed === 0 || isAutoPaused || !character.alive;

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-[#111311] text-[#EAE5D9]">
      <TopHud
        character={character}
        muted={muted}
        ambienceEnabled={ambienceEnabled}
        ancestorCount={ancestors.length}
        retentionClaimedCount={retention.claimedDays.length}
        onToggleMute={handleToggleMute}
        onToggleAmbience={handleToggleAmbience}
        onOpenCharacterDossier={() => {
          tacticalAudio.playDocumentRustle();
          setCharacterDossierOpen(true);
        }}
        onOpenDynasty={() => {
          setDynastyInitialTab('silsilah');
          setShowDynasty(true);
        }}
        onOpenRetentionRoadmap={() => setShowRoadmap(true)}
        onOpenNationalMap={() => {
          tacticalAudio.playClick();
          setNationalMapOpen(true);
        }}
        onOpenPause={() => setScreen('paused')}
        onReturnTitle={() => setScreen('title')}
      />

      {/* Fullscreen Interactive 2.5D Garrison Tactical World Map Stage */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        <TacticalWorldCanvas
          ref={worldCanvasRef}
          character={character}
          activeZone={activeZone}
          avatarTargetZone={avatarTargetZone}
          travelTrip={travelTrip}
          visualQuality={visualQuality}
          paused={effectivePaused}
          bubbles={zoneBubbles}
          floatingPopups={floatingPopups}
          onSelectZone={handleSelectZone}
          onArriveAtZone={completeArrivalAtZone}
        />

        {/* Notice Toast (dynamically placed in clear corner away from open drawers) */}
        {notice && (
          <div
            role="status"
            data-testid="corner-toast"
            className={`pointer-events-none absolute z-40 rounded border border-[#D4AF37] bg-[#181A17] px-3.5 py-2 text-xs font-semibold text-[#EAE5D9] shadow-xl ${
              activeZone && !dossierOpen
                ? 'left-3 top-14 max-w-sm text-left'
                : activeZone && dossierOpen
                  ? 'top-3 left-1/2 max-w-xs -translate-x-1/2 text-center'
                  : 'right-3 top-3 max-w-sm text-left'
            }`}
          >
            {notice}
          </div>
        )}

        {/* Active Travel Indicator Bar */}
        {travelTrip && (
          <div
            data-testid="travel-progress-banner"
            className="pointer-events-auto absolute bottom-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-md border border-[#D4AF37] bg-[#181A17] px-3.5 py-2 text-xs shadow-2xl"
          >
            <Navigation className="h-3.5 w-3.5 text-[#D4AF37]" />
            <div>
              <div className="font-bold text-[#F3F1EB]">
                Menuju {getZoneSpec(travelTrip.toZoneId).shortLabel}
              </div>
              <div className="font-mono text-[10px] text-[#9CA69B]">
                {travelTrip.transport.label} · Estimasi {travelTrip.travelMinutes} menit
                {travelTrip.fuelCostIdr > 0 ? ` · BBM ${formatIdr(travelTrip.fuelCostIdr)}` : ''}
              </div>
            </div>
            <button
              type="button"
              data-rush-travel="true"
              onClick={() => {
                worldCanvasRef.current?.rushTravel();
                completeArrivalAtZone(travelTrip.toZoneId);
              }}
              className="rounded bg-[#D4AF37] px-2.5 py-1 font-mono text-[10px] font-bold text-[#111311] hover:bg-[#E5C150] cursor-pointer"
            >
              Percepat
            </button>
            <button
              type="button"
              onClick={() => setTravelTrip(null)}
              aria-label="Batalkan Perjalanan"
              className="rounded border border-[#343E35] p-1 text-[#9CA69B] hover:text-[#F3F1EB] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Collapsible Left Dossier Drawer Handle (when collapsed) */}
        {!dossierOpen && (
          <button
            type="button"
            data-testid="toggle-dossier-drawer"
            onClick={() => {
              tacticalAudio.playDocumentRustle();
              setDossierOpen(true);
            }}
            className={`pointer-events-auto absolute left-3 top-3 z-20 inline-flex items-center gap-2 rounded border px-3 py-2 text-xs font-bold shadow-lg transition-colors cursor-pointer ${
              hasUnreadTelegram
                ? 'border-[#D4AF37] bg-[#EAE5D9] text-[#1C1C1A]'
                : 'border-[#D4AF37]/60 bg-[#181A17] text-[#EAE5D9] hover:border-[#D4AF37]'
            }`}
          >
            <FileText className="h-4 w-4 text-[#D4AF37]" />
            <span>{hasUnreadTelegram ? 'TELEGRAM MASUK!' : 'Buka Jurnal Hidup'}</span>
          </button>
        )}

        {/* Collapsible Left Archive Journal Drawer */}
        {dossierOpen && (
          <div
            data-testid="left-dossier-drawer"
            className="pointer-events-auto absolute bottom-16 left-3 top-3 z-30 flex w-[calc(100vw-24px)] max-w-[440px] flex-col shadow-2xl"
          >
            <LifeLogPanel
              character={character}
              ancestors={ancestors}
              activeDispatch={activeDispatch}
              activeStamp={activeStamp}
              clockSpeed={clockSpeed}
              isAutoPaused={isAutoPaused}
              onChangeClockSpeed={handleChangeClockSpeed}
              onFastForwardAgenda={handleFastForwardAgenda}
              onResolveEventChoice={handleResolveEvent}
              onResolveDispatchChoice={handleResolveDispatchChoice}
              onDismissDispatch={() => setActiveDispatch(null)}
              onCloseDrawer={() => {
                tacticalAudio.playClick();
                setDossierOpen(false);
              }}
            />
          </div>
        )}

        {/* Right Contextual Building Inspector Sheet */}
        {activeZone && (
          <div className="pointer-events-none absolute bottom-16 right-3 top-3 z-30 flex w-[calc(100vw-24px)] max-w-[540px] justify-end">
            <ZoneActionSheet
              zoneId={activeZone}
              character={character}
              onClose={() => {
                tacticalAudio.playClick();
                setActiveZone(null);
              }}
              onSwitchZone={handleSelectZone}
              onAction={handleAction}
              onSelectSchoolTrack={handleSelectSchoolTrack}
              onJoinClub={handleJoinClub}
              onDoHobby={handleDoHobby}
              onTakeDrivingLicense={handleTakeDrivingLicense}
              onClearSkck={handleClearSkck}
              onRehabilitateDiscipline={handleRehabilitateDiscipline}
              onCompleteTraining={handleCompleteTraining}
              onEnlist={handleEnlist}
              onRecordEnlistmentFail={handleRecordEnlistmentFail}
              onPromote={handlePromote}
              onTakeCourse={handleTakeCourse}
              onPerformUnitDuty={handlePerformUnitDuty}
              onChangeKorps={handleChangeKorps}
              onStartDeployment={handleStartDeployment}
              onExecuteSpecialAssignment={handleExecuteSpecialAssignment}
              onExecuteOperationChain={handleExecuteOperationChain}
              onRequestEarlyRetirement={handleRequestEarlyRetirement}
              onInteractMember={handleInteractMember}
              onSparRival={handleSparRival}
              onBuyAsset={handleBuyAsset}
              onSellAsset={handleSellAsset}
              onLaunderMoney={handleLaunderMoney}
              onInvestInstrument={handleInvestInstrument}
              onWithdrawInvestment={handleWithdrawInvestment}
              onApplyLoan={handleApplyLoan}
              onRepayLoan={handleRepayLoan}
              onUpdateBusinessOps={handleUpdateBusinessOps}
              onChangeWeeklyRoutine={handleChangeWeeklyRoutine}
              onApplyRoutinePreset={handleApplyRoutinePreset}
              onSignPaperwork={handleSignPaperwork}
              onRestAtHome={handleRestAtHome}
              onRenovateHome={handleRenovateHome}
              onCollectDailySetoran={handleCollectDailySetoran}
              onPayMonthlyBill={handlePayMonthlyBill}
              onRunBuzzer={handleRunBuzzer}
              onRunCorruption={handleRunCorruption}
              onExpandSyndicate={handleExpandSyndicate}
              onPaySyndicate={handlePaySyndicate}
              onRunSyndicateOp={handleRunSyndicateOp}
              onBuildTerrorCell={handleBuildTerrorCell}
              onRunSabotage={handleRunSabotage}
              onRecruitLoyalist={handleRecruitLoyalist}
              onExecuteCoup={handleExecuteCoup}
              onPrisonActivity={handlePrisonActivity}
              onChangeSurname={handleChangeSurname}
              onInheritUnderground={handleInheritUnderground}
              onNpcInteract={handleNpcInteract}
              onWaitUntilZoneOpen={handleWaitUntilZoneOpen}
              onChangeStandardOfLiving={handleChangeStandardOfLiving}
              onTransferReserve={handleTransferReserve}
              onWithdrawDividend={handleWithdrawDividend}
              onInjectCapital={handleInjectCapital}
              onToggleBusinessManager={handleToggleBusinessManager}
              onResolveBusinessCrisis={handleResolveBusinessCrisis}
              onApplyCivilianJob={handleApplyCivilianJob}
              onResignCivilianJob={handleResignCivilianJob}
              onChangeDomicile={handleChangeDomicile}
              onResolveCommandMiniGame={handleResolveCommandMiniGame}
              onSetParentingStyle={handleSetParentingStyle}
              onDivorceSpouse={handleDivorceSpouse}
              onSelectAmbition={handleSelectAmbition}
              onRunCareerDailyWork={handleRunCareerDailyWork}
              onOrderSupplier={handleOrderSupplier}
              onUpdateProductStrategy={handleUpdateProductStrategy}
              onAcquireAICompany={handleAcquireAICompany}
              onSubmitTenderBid={handleSubmitTenderBid}
              onBuyProperty={handleBuyProperty}
              onSellProperty={handleSellProperty}
              onRenovateProperty={handleRenovateProperty}
              onTogglePropertyRental={handleTogglePropertyRental}
              onServiceVehicle={handleServiceVehicle}
              onSellVehicle={handleSellVehicle}
              onPurchaseInsurance={handlePurchaseInsurance}
              onToggleInsurance={handleToggleInsurance}
              onClaimInsurance={handleClaimInsurance}
              onApplyInstitution={handleApplyInstitution}
              onNetworkInstitution={handleNetworkInstitution}
              onPromoteInstitution={handlePromoteInstitution}
              onVisitHealthFacility={handleVisitHealthFacility}
              onRespondMessage={handleRespondMessage}
              onPerformDailyActivity={handlePerformDailyActivity}
            />
          </div>
        )}

        {/* Bottom Command Bar: Kronometer Komando + Camera Focus + Journal/Dynasty/Quality/Zoom */}
        <div
          data-testid="bottom-camera-dock"
          className="pointer-events-auto absolute bottom-2.5 left-1/2 z-20 flex max-w-[calc(100vw-20px)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-md border border-[#D4AF37]/50 bg-[#111311] px-2.5 py-1.5 shadow-2xl"
        >
          {/* Integrated Kronometer Komando */}
          <div
            data-testid="realtime-chronometer"
            className="flex items-center gap-2 border-r border-[#2C352D] pr-2.5 shrink-0"
          >
            <WeatherGlyph weather={clock.weather} hour={clock.hour} />
            <div className="leading-tight">
              <div
                data-testid="chronometer-readout"
                className="font-mono text-[11px] font-bold tabular-nums text-[#F3F1EB] whitespace-nowrap"
              >
                {formattedClock}
              </div>
              <div className="font-mono text-[9px] text-[#9CA69B] whitespace-nowrap">
                {clock.weather} ·{' '}
                {isAutoPaused ? (
                  <span data-testid="chronometer-autopause-badge" className="font-bold text-[#FBBF24]">
                    AUTO-PAUSE
                  </span>
                ) : clockSpeed === 0 ? (
                  <span>JEDA</span>
                ) : (
                  <span className="text-[#4ADE80]">AKTIF {clockSpeed}x</span>
                )}
              </div>
            </div>

            <div
              role="group"
              aria-label="Kecepatan Kronometer Komando"
              className="flex items-center gap-1"
            >
              {(
                [
                  { speed: 0 as SimClockSpeed, label: 'Jeda', short: '||' },
                  { speed: 1 as SimClockSpeed, label: 'Normal 1x', short: '1x' },
                  { speed: 2 as SimClockSpeed, label: 'Cepat 2x', short: '2x' },
                  { speed: 4 as SimClockSpeed, label: 'Kilat 4x', short: '4x' },
                ]
              ).map((opt) => {
                const isSelected = effectivePaused ? opt.speed === 0 : clockSpeed === opt.speed;
                return (
                  <button
                    key={opt.speed}
                    type="button"
                    data-clock-speed={opt.speed}
                    disabled={!character.alive || (opt.speed > 0 && isAutoPaused)}
                    onClick={() => handleChangeClockSpeed(opt.speed)}
                    title={opt.label}
                    className={`inline-flex h-7 items-center justify-center rounded border px-2 font-mono text-[10px] font-bold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${
                      isSelected
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111311]'
                        : 'border-[#2E382F] bg-[#181A17] text-[#EAE5D9] hover:border-[#D4AF37]/60'
                    }`}
                  >
                    {opt.short}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-fast-forward-agenda="true"
              disabled={!character.alive || hasUnreadTelegram || Boolean(character.pendingTrial)}
              onClick={handleFastForwardAgenda}
              title="Percepat ke Agenda Berikutnya"
              className="inline-flex h-7 items-center gap-1 rounded border border-[#D4AF37]/60 bg-[#1E211D] px-2 font-mono text-[10px] font-bold text-[#D4AF37] hover:border-[#D4AF37] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <SkipForward className="h-3 w-3" />
              <span className="hidden xl:inline">Agenda</span>
            </button>
          </div>

          {/* Quick Camera Focus */}
          <button
            type="button"
            data-dock-focus="markas"
            onClick={() => handleFocusDockZone('markas')}
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#2C352D] bg-[#181A17] px-2.5 text-[11px] font-semibold text-[#EAE5D9] hover:border-[#D4AF37] whitespace-nowrap cursor-pointer"
          >
            <Building2 className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Markas</span>
          </button>

          <button
            type="button"
            data-dock-focus="rumah"
            onClick={() => handleFocusDockZone('rumah')}
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#2C352D] bg-[#181A17] px-2.5 text-[11px] font-semibold text-[#EAE5D9] hover:border-[#D4AF37] whitespace-nowrap cursor-pointer"
          >
            <Home className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Rumah</span>
          </button>

          <button
            type="button"
            data-dock-focus="bisnis"
            onClick={() => handleFocusDockZone('bisnis')}
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#2C352D] bg-[#181A17] px-2.5 text-[11px] font-semibold text-[#EAE5D9] hover:border-[#D4AF37] whitespace-nowrap cursor-pointer"
          >
            <Store className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Bisnis</span>
          </button>

          <button
            type="button"
            data-testid="dock-toggle-dossier"
            onClick={() => {
              tacticalAudio.playDocumentRustle();
              setDossierOpen((prev) => !prev);
            }}
            className={`inline-flex h-7 items-center gap-1.5 rounded border px-2.5 text-[11px] font-bold whitespace-nowrap cursor-pointer ${
              dossierOpen
                ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111311]'
                : 'border-[#2C352D] bg-[#181A17] text-[#EAE5D9] hover:border-[#D4AF37]'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>{dossierOpen ? 'Tutup Jurnal' : 'Jurnal Hidup'}</span>
          </button>

          <button
            type="button"
            data-testid="dock-open-national-map"
            onClick={() => {
              tacticalAudio.playClick();
              setNationalMapOpen(true);
            }}
            title="Peta Nusantara & Perjalanan Antarkota [M]"
            className="inline-flex h-7 items-center gap-1.5 rounded border border-[#D4AF37]/50 bg-[#181A17] px-2.5 text-[11px] font-semibold text-[#EAE5D9] hover:border-[#D4AF37] whitespace-nowrap cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Peta RI</span>
          </button>

          <button
            type="button"
            data-testid="dock-open-dynasty"
            onClick={() => {
              tacticalAudio.playClick();
              setDynastyInitialTab('silsilah');
              setShowDynasty(true);
            }}
            className="hidden h-7 items-center gap-1.5 rounded border border-[#2C352D] bg-[#181A17] px-2.5 text-[11px] font-semibold text-[#EAE5D9] hover:border-[#D4AF37] whitespace-nowrap xl:inline-flex cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>Dinasti</span>
          </button>

          <button
            type="button"
            data-testid="dock-visual-quality"
            onClick={() =>
              handleChangeVisualQuality(visualQuality === 'TINGGI' ? 'HEMAT' : 'TINGGI')
            }
            title="Ubah Kualitas Visual Peta"
            className="inline-flex h-7 items-center gap-1 rounded border border-[#2C352D] bg-[#181A17] px-2 font-mono text-[10px] font-semibold text-[#9CA69B] hover:border-[#D4AF37] hover:text-[#EAE5D9] whitespace-nowrap cursor-pointer"
          >
            <Monitor className="h-3 w-3 text-[#D4AF37]" />
            <span>{visualQuality}</span>
          </button>

          <div className="flex items-center gap-1 border-l border-[#2C352D] pl-2">
            <button
              type="button"
              aria-label="Perkecil Peta"
              onClick={() => worldCanvasRef.current?.zoomBy(-0.15)}
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#2C352D] bg-[#181A17] text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset Kamera Peta"
              title="Tampilkan Seluruh Garnisun"
              onClick={() => {
                tacticalAudio.playClick();
                worldCanvasRef.current?.focusOverview();
              }}
              className="inline-flex h-7 items-center gap-1 rounded border border-[#2C352D] bg-[#181A17] px-2 font-mono text-[10px] font-semibold text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer"
            >
              <Compass className="h-3 w-3" />
              <RotateCcw className="h-3 w-3" />
            </button>
            <button
              type="button"
              aria-label="Perbesar Peta"
              onClick={() => worldCanvasRef.current?.zoomBy(0.15)}
              className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#2C352D] bg-[#181A17] text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </main>

      {/* Official Military Telegram / Situation Dispatch Modal */}
      {!dispatchMinimized && (character.pendingEvent || activeDispatch) && character.alive && (
        <OfficialDispatchModal
          character={character}
          activeDispatch={activeDispatch}
          activeStamp={activeStamp}
          onResolveEventChoice={handleResolveEvent}
          onResolveDispatchChoice={handleResolveDispatchChoice}
          onDismissDispatch={() => setActiveDispatch(null)}
          onMinimizeToDrawer={() => {
            setDispatchMinimized(true);
            setDossierOpen(true);
          }}
        />
      )}

      {/* Character Full Dossier Modal (Opened via Clickable Portrait) */}
      {characterDossierOpen && (
        <CharacterDossierModal
          character={character}
          ancestors={ancestors}
          onClose={() => setCharacterDossierOpen(false)}
        />
      )}

      {/* National Atlas, Intercity Travel, Relocation & World News Archive Modal */}
      {nationalMapOpen && (
        <NationalMapModal
          character={character}
          onClose={() => setNationalMapOpen(false)}
          onIntercityTravel={handleIntercityTravel}
          onRelocateRegion={handleRelocateRegion}
        />
      )}

      {/* Offline Progression SITREP Modal */}
      {offlineSitrep && (
        <OfflineSitrepModal
          sitrep={offlineSitrep}
          onAcknowledge={() => {
            tacticalAudio.playDocumentRustle();
            setOfflineSitrep(null);
          }}
        />
      )}

      {/* Law Enforcement Trial, Sentencing & Execution Modal */}
      <TrialModal
        character={character}
        onResolveAmbush={handleResolveAmbush}
        onChooseDefense={handleTrialDefense}
        onConfirmPrison={handleConfirmPrison}
        onDeathPenaltyAction={handleTrialDeathPenaltyAction}
      />

      {/* Pause & Save Manager Modal */}
      {screen === 'paused' && character.alive && (
        <PauseModal
          character={character}
          muted={muted}
          ambienceEnabled={ambienceEnabled}
          visualQuality={visualQuality}
          saveSlots={saveSlots}
          canvasTelemetry={worldCanvasRef.current?.getTelemetry() ?? null}
          simDiagnostics={{
            simTickMs: simTickMsRef.current,
            saveSizeKb: Number(
              (JSON.stringify(serializeSaveEnvelope(character, ancestors)).length / 1024).toFixed(1)
            ),
            activeTimers:
              (travelTrip ? 1 : 0) + (notice ? 1 : 0) + (activeStamp ? 1 : 0),
            tabVisible,
          }}
          onResume={() => setScreen('playing')}
          onToggleMute={handleToggleMute}
          onToggleAmbience={handleToggleAmbience}
          onChangeVisualQuality={handleChangeVisualQuality}
          onUpdateNotificationPrefs={handleUpdateNotificationPrefs}
          onSaveToSlot={handleSaveToSlot}
          onLoadFromSlot={handleLoadFromSlot}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onRestartFresh={() => setScreen('title')}
          onReturnTitle={() => setScreen('title')}
        />
      )}

      {/* Dynasty & Hall of Fame & Medal Gallery Modal */}
      {showDynasty && (
        <DynastyModal
          ancestors={ancestors}
          hallOfFame={hallOfFame}
          activeCharacter={character}
          initialTab={dynastyInitialTab}
          onClose={() => setShowDynasty(false)}
        />
      )}

      {/* 7-Day Target Operasi Roadmap Modal */}
      {showRoadmap && (
        <RetentionRoadmapModal
          character={character}
          progress={retention}
          onClaimDay={handleClaimRetentionDay}
          onClose={() => setShowRoadmap(false)}
        />
      )}

      {/* End of Life / Regenerate Heir Modal */}
      {!character.alive && (
        <EndOfLifeModal
          character={character}
          onContinueAsHeir={handleContinueAsHeir}
          onStartFresh={() => setScreen('title')}
        />
      )}
    </div>
  );
}
