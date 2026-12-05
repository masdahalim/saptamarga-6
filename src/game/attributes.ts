import {
  DIMINISHING_RETURNS_CONFIG,
  getDifficultyProfile,
  getLifeStageForAge,
} from './balancing';
import type {
  CharacterState,
  CharacterSubAttributes,
  DifficultyMode,
  FamilyBackground,
  LifeStageId,
  PersonalValues,
  Stats,
  TalentId,
} from './types';

function clamp(v: number, min = 0, max = 100): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function createDefaultSubAttributes(
  stats: Stats,
  age: number = 0,
  fatigue: number = 8
): CharacterSubAttributes {
  const f = clamp(stats.fitness);
  const h = clamp(stats.health);
  const d = clamp(stats.discipline);
  const i = clamp(stats.intellect);
  const m = clamp(stats.mental);
  const expBonus = Math.min(18, Math.floor(Math.max(0, age - 15) * 0.45));

  return {
    // Physical
    strength: clamp(f * 0.92 + 4),
    stamina: clamp(f * 0.88 + h * 0.12),
    agility: clamp(f * 0.9 + (age > 45 ? -8 : 5)),
    immunity: clamp(h * 0.95),
    stressTolerance: clamp(m * 0.82 + d * 0.18),
    injuryRecovery: clamp(h * 0.78 + (age < 30 ? 12 : 0)),
    // Cognitive
    logic: clamp(i * 0.95),
    memory: clamp(i * 0.88 + 5),
    verbal: clamp(i * 0.75 + m * 0.2),
    focus: clamp(d * 0.55 + i * 0.45),
    learningSpeed: clamp(i * 0.72 + (age < 25 ? 16 : 6)),
    strategicThinking: clamp(i * 0.65 + d * 0.25 + expBonus),
    // Psychological
    emotionalStability: clamp(m * 0.9 + 4),
    resilience: clamp(m * 0.65 + d * 0.35),
    confidence: clamp(m * 0.7 + f * 0.2),
    empathy: clamp(50 + m * 0.25),
    impulseControl: clamp(d * 0.75 + m * 0.25),
    burnout: clamp(fatigue * 0.45, 0, 100),
    // Professional
    leadership: clamp(d * 0.45 + m * 0.35 + expBonus),
    tacticalSkill: clamp(d * 0.4 + i * 0.35 + expBonus),
    adminSkill: clamp(d * 0.5 + i * 0.4),
    businessAcumen: clamp(32 + i * 0.35 + expBonus * 0.5),
    financialLiteracy: clamp(30 + i * 0.4),
    negotiation: clamp(35 + m * 0.3 + i * 0.25),
    // Social
    charisma: clamp(42 + m * 0.4),
    persuasion: clamp(40 + i * 0.25 + m * 0.25),
    networking: clamp(34 + expBonus),
    familyHarmony: clamp(72),
    publicCredibility: clamp(50),
  };
}

export function createDefaultPersonalValues(
  background: FamilyBackground,
  talent: TalentId
): PersonalValues {
  let integrity = 68;
  let ambition = 62;
  let compassion = 64;
  let riskAppetite = 48;
  let tradition = 60;

  if (background === 'PRAJURIT') {
    tradition += 18;
    integrity += 8;
    ambition += 6;
  } else if (background === 'PRASEJAHTERA') {
    compassion += 12;
    ambition += 10;
  } else if (background === 'ELIT') {
    riskAppetite += 14;
    ambition += 12;
  }

  if (talent === 'DISIPLIN_BESI') integrity += 10;
  if (talent === 'KHARISMA') compassion += 8;
  if (talent === 'TAKTIS') ambition += 8;

  return {
    integrity: clamp(integrity),
    ambition: clamp(ambition),
    compassion: clamp(compassion),
    riskAppetite: clamp(riskAppetite),
    tradition: clamp(tradition),
  };
}

export function getLifeStageId(age: number): LifeStageId {
  return getLifeStageForAge(age).id;
}

/**
 * Computes effective positive gain applying:
 * Effective Gain = Base × TrainingQuality × RecoveryFactor × AgeFactor × LearningModifier × DiminishingReturnFactor × DifficultyMod
 * Negative deltas pass through cleanly (or scaled gently by risk).
 */
export function computeEffectiveStatGain(
  currentValue: number,
  baseDelta: number,
  options: {
    age: number;
    fatigue?: number;
    burnout?: number;
    learningSpeed?: number;
    trainingQuality?: number;
    domain?: 'physical' | 'cognitive' | 'general';
    difficulty?: DifficultyMode;
  }
): number {
  if (!Number.isFinite(baseDelta) || baseDelta === 0) return 0;
  if (baseDelta < 0) return Math.round(baseDelta);

  const cur = clamp(currentValue);
  const stage = getLifeStageForAge(options.age);
  const diff = getDifficultyProfile(options.difficulty);

  const quality = Math.max(0.5, Math.min(1.5, options.trainingQuality ?? 1.0));
  const fatigue = clamp(options.fatigue ?? 10);
  const burnout = clamp(options.burnout ?? 0);
  const recoveryFactor = Math.max(
    0.4,
    stage.recoveryFactor * (1 - fatigue * 0.0035 - burnout * 0.003)
  );
  const ageFactor =
    options.domain === 'physical'
      ? stage.physicalLearningMod
      : options.domain === 'cognitive'
      ? stage.cognitiveLearningMod
      : (stage.physicalLearningMod + stage.cognitiveLearningMod) * 0.5;

  const learningSpeed = clamp(options.learningSpeed ?? 55);
  const learningModifier = 0.8 + (learningSpeed / 100) * 0.4;

  const normalized = cur / 100;
  const diminishing = Math.max(
    DIMINISHING_RETURNS_CONFIG.minFactor,
    1 - Math.pow(normalized, DIMINISHING_RETURNS_CONFIG.exponent) * DIMINISHING_RETURNS_CONFIG.penaltyWeight
  );

  const raw =
    baseDelta *
    quality *
    recoveryFactor *
    ageFactor *
    learningModifier *
    diminishing *
    diff.statGainMult;

  return Math.max(baseDelta >= 1 ? 1 : 0, Math.round(raw));
}

export function applySubAttributeDeltas(
  current: CharacterSubAttributes | undefined,
  stats: Stats,
  age: number,
  deltas: Partial<CharacterSubAttributes>
): CharacterSubAttributes {
  const base = current ?? createDefaultSubAttributes(stats, age);
  const next: CharacterSubAttributes = { ...base };
  (Object.keys(deltas) as (keyof CharacterSubAttributes)[]).forEach((key) => {
    const d = deltas[key];
    if (typeof d === 'number' && Number.isFinite(d)) {
      next[key] = clamp(next[key] + d);
    }
  });
  return next;
}

export function updateSubAttributesFromCoreDelta(
  current: CharacterSubAttributes | undefined,
  stats: Stats,
  age: number,
  coreDelta: Partial<Stats>,
  fatigue: number
): CharacterSubAttributes {
  const base = current ?? createDefaultSubAttributes(stats, age, fatigue);
  const patch: Partial<CharacterSubAttributes> = {};
  if (coreDelta.fitness) {
    patch.strength = Math.round(coreDelta.fitness * 0.7);
    patch.stamina = Math.round(coreDelta.fitness * 0.8);
    patch.agility = Math.round(coreDelta.fitness * 0.6);
  }
  if (coreDelta.health) {
    patch.immunity = Math.round(coreDelta.health * 0.8);
    patch.injuryRecovery = Math.round(coreDelta.health * 0.6);
  }
  if (coreDelta.intellect) {
    patch.logic = Math.round(coreDelta.intellect * 0.8);
    patch.memory = Math.round(coreDelta.intellect * 0.6);
    patch.strategicThinking = Math.round(coreDelta.intellect * 0.6);
  }
  if (coreDelta.discipline) {
    patch.focus = Math.round(coreDelta.discipline * 0.7);
    patch.impulseControl = Math.round(coreDelta.discipline * 0.7);
    patch.adminSkill = Math.round(coreDelta.discipline * 0.5);
  }
  if (coreDelta.mental) {
    patch.emotionalStability = Math.round(coreDelta.mental * 0.7);
    patch.resilience = Math.round(coreDelta.mental * 0.65);
    patch.confidence = Math.round(coreDelta.mental * 0.5);
  }

  // Burnout drifts mildly toward fatigue level
  const targetBurnout = clamp(base.burnout + (fatigue >= 75 ? 4 : fatigue <= 30 ? -3 : 0));
  const updated = applySubAttributeDeltas(base, stats, age, patch);
  return {
    ...updated,
    burnout: targetBurnout,
  };
}

export function applyInactivityAndAgeDecay(
  state: CharacterState
): {
  stats: Stats;
  subAttributes: CharacterSubAttributes;
  burnoutAlert: boolean;
} {
  const stage = getLifeStageForAge(state.age);
  const sub = state.subAttributes ?? createDefaultSubAttributes(state.stats, state.age, state.fatigue ?? 8);
  const burnout = clamp(sub.burnout);

  // If weekly physical routine is near 0 in adult life, fitness & stamina decay faster
  const physPct = state.weeklyRoutine?.physicalPct ?? 25;
  const inactivityPenalty = state.age >= 18 && physPct < 10 ? 2 : 0;
  const ageDecay = Math.round(stage.annualPhysicalDecay);

  let healthMod = 0;
  let mentalMod = 0;
  let burnoutAlert = false;

  if (burnout >= 82) {
    healthMod -= 3;
    mentalMod -= 4;
    burnoutAlert = true;
  } else if (burnout >= 65) {
    mentalMod -= 2;
  }

  const nextStats: Stats = {
    health: clamp(state.stats.health + healthMod - (state.age >= 50 ? 1 : 0)),
    fitness: clamp(state.stats.fitness - Math.max(0, Math.round(ageDecay * 0.6) + inactivityPenalty)),
    discipline: clamp(state.stats.discipline),
    intellect: clamp(state.stats.intellect - (state.age >= 68 ? 1 : 0)),
    mental: clamp(state.stats.mental + mentalMod),
  };

  const nextSub: CharacterSubAttributes = {
    ...sub,
    stamina: clamp(sub.stamina - Math.round(ageDecay * 0.8) - inactivityPenalty),
    agility: clamp(sub.agility - Math.round(ageDecay * 0.9)),
    memory: clamp(sub.memory - (state.age >= 62 ? 2 : 0)),
    burnout: clamp(sub.burnout - ((state.weeklyRoutine?.restPct ?? 20) >= 25 ? 6 : 0)),
  };

  return {
    stats: nextStats,
    subAttributes: nextSub,
    burnoutAlert,
  };
}
