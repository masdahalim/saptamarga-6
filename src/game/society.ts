import { AMBITION_CATALOG_V34, PROVISIONAL_NPC_BALANCING, PROVISIONAL_SAVE_CONFIG } from './balancing';
import { computeNetWorth, recordCashLedgerTransaction } from './economy';
import { getRankDisplayName } from './ranks';
import type {
  AmbitionState,
  AnalyticsSnapshot,
  CharacterState,
  DelayedConsequence,
  FamilyMember,
  NpcContact,
  NpcRelationDimensions,
  ParentingStyle,
  PlayerAmbitionId,
} from './types';

function clamp(v: number, min = 0, max = 100): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function ensureRelationDimensions(npc: NpcContact): NpcRelationDimensions {
  if (npc.relationDimensions) return npc.relationDimensions;
  const rel = clamp(npc.relationship + 50, 0, 100);
  return {
    familiarity: clamp(35 + Math.round(npc.trust * 0.4)),
    trust: clamp(npc.trust),
    respect: clamp(45 + Math.round(rel * 0.3)),
    affection: clamp(npc.role === 'Rival' ? 20 : 40 + Math.round(npc.relationship * 0.3)),
    loyalty: clamp(npc.loyalty),
    rivalry: clamp(npc.role === 'Rival' ? 68 : 15),
    resentment: clamp(npc.relationship < 0 ? Math.abs(npc.relationship) : 5),
    dependence: clamp(npc.role === 'Mentor' || npc.role === 'Atasan' ? 42 : 18),
  };
}

/**
 * Applies gentle weekly social memory decay & updates multi-dimensional NPC scores
 * when NPCs haven't been interacted with recently.
 */
export function applyWeeklySocialDecay(
  npcs: NpcContact[],
  currentTotalDays: number
): NpcContact[] {
  return npcs.map((npc) => {
    if (!npc.alive) return npc;
    const dims = ensureRelationDimensions(npc);
    const daysIdle = Math.max(0, currentTotalDays - (npc.lastInteractionDay ?? 0));
    if (daysIdle < 21) {
      return { ...npc, relationDimensions: dims };
    }
    const decay = PROVISIONAL_NPC_BALANCING.WEEKLY_PASSIVE_DECAY;
    const nextDims: NpcRelationDimensions = {
      ...dims,
      familiarity: clamp(dims.familiarity - decay),
      affection: clamp(dims.affection - (daysIdle >= 45 ? decay : 0)),
      resentment: clamp(dims.resentment - decay), // old minor grudges fade slowly
    };
    return {
      ...npc,
      relationship: clamp(npc.relationship - (daysIdle >= 45 ? 1 : 0), -100, 100),
      relationDimensions: nextDims,
    };
  });
}

/**
 * Autonomous NPC life engine: NPCs have jobs, get promoted, marry, have children, retire, or pass away
 * independently on monthly/annual beats — making the world live even when the player does nothing.
 */
export function advanceSocietyMonthly(
  npcs: NpcContact[],
  year: number,
  month: number,
  rng: () => number = Math.random
): { npcs: NpcContact[]; highlights: string[] } {
  const highlights: string[] = [];
  const nextNpcs = npcs.map((npc) => {
    if (!npc.alive) return npc;
    const dims = ensureRelationDimensions(npc);
    let married = npc.married;
    let childrenCount = npc.childrenCount ?? 0;
    let retired = Boolean(npc.retired);
    let salaryBandIdr = npc.salaryBandIdr ?? 6_500_000;
    let careerStage = npc.careerStage;
    const memoryTags = [...(npc.memoryTags ?? [])];
    const history = [...npc.interactionHistory];

    // Autonomous career promotion / retirement
    if (month === 1 || month === 7) {
      if (!retired && npc.age >= 58) {
        retired = true;
        careerStage = `Purnawirawan / Pensiunan (${npc.profession})`;
        history.unshift(`[${year}] Memasuki masa purnawirawan setelah pengabdian panjang.`);
        highlights.push(`${npc.name} resmi memasuki masa purnawirawan.`);
      } else if (!retired && rng() < 0.14) {
        salaryBandIdr = Math.round(salaryBandIdr * 1.12);
        if (!memoryTags.includes('Promosi Mandiri')) memoryTags.unshift('Promosi Mandiri');
        history.unshift(`[${year}] Meraih promosi internal pada bidang ${npc.profession}.`);
      }
    }

    // Autonomous marriage & family milestones
    if (!married && npc.age >= 24 && npc.age <= 42 && rng() < 0.04) {
      married = true;
      history.unshift(`[${year}] Menikah dan membangun rumah tangga.`);
      highlights.push(`${npc.name} melangsungkan pernikahan.`);
    } else if (married && childrenCount < 3 && npc.age <= 45 && rng() < 0.03) {
      childrenCount += 1;
      history.unshift(`[${year}] Dikaruniai anak ke-${childrenCount}.`);
    }

    return {
      ...npc,
      married,
      childrenCount,
      retired,
      salaryBandIdr,
      careerStage,
      relationDimensions: dims,
      memoryTags: memoryTags.slice(0, 6),
      interactionHistory: history.slice(0, 8),
    };
  });

  return { npcs: nextNpcs, highlights };
}

// ============================================================================
// FAMILY ENGINE 2.0 (PARENTING STYLE, DIVORCE, CUSTODY)
// ============================================================================

export function setParentingStyle(
  state: CharacterState,
  style: ParentingStyle
): { state: CharacterState; ok: boolean; message: string } {
  const labels: Record<ParentingStyle, string> = {
    OTORITER: 'Tegas / Disiplin Militer (+Disiplin anak, risiko kedekatan -2/thn)',
    DEMOKRATIS: 'Demokratis & Hangat (+Harmoni keluarga & kecerdasan anak)',
    PERMISIF: 'Santai / Permisif (+Mental anak, Disiplin -1/thn)',
  };
  return {
    ok: true,
    state: { ...state, parentingStyle: style },
    message: `Pola asuh keluarga diubah menjadi ${labels[style]}.`,
  };
}

export function divorceSpouse(
  state: CharacterState,
  custodyChoice: 'BERSAMA' | 'HAK_ASUH_PEMAIN' | 'HAK_ASUH_MANTAN' = 'BERSAMA',
  rng: () => number = Math.random
): { state: CharacterState; ok: boolean; message: string } {
  const spouseIdx = state.family.findIndex((m) => m.relation === 'Pasangan' && m.alive && m.trait.includes('Menikah'));
  if (spouseIdx < 0) {
    return { state, ok: false, message: 'Tidak memiliki pasangan menikah aktif.' };
  }
  const spouse = state.family[spouseIdx];
  const year = state.simClock?.year ?? state.birthYear + state.age;

  // Property division: 35% of liquid cash transferred in settlement
  const settlementIdr = Math.round(state.cashIdr * 0.35);
  const updatedFamily: FamilyMember[] = state.family.filter((_, idx) => idx !== spouseIdx).map((m) =>
    m.relation === 'Anak'
      ? { ...m, closeness: clamp(m.closeness - (custodyChoice === 'HAK_ASUH_MANTAN' ? 18 : 8)) }
      : m
  );

  let nextState = recordCashLedgerTransaction(
    {
      ...state,
      family: updatedFamily,
      custodyStatus: custodyChoice,
      divorceCount: (state.divorceCount ?? 0) + 1,
      stats: {
        ...state.stats,
        mental: clamp(state.stats.mental - 14),
      },
      reputation: clamp(state.reputation - 5),
      logs: [
        {
          id: `log_divorce_${year}_${state.age}_${Math.floor(rng() * 9999)}`,
          age: state.age,
          year,
          category: 'keluarga',
          text: `Perceraian resmi dari ${spouse.name}. Pembagian harta gono-gini sebesar Rp ${settlementIdr.toLocaleString('id-ID')} (${custodyChoice}).`,
          deltaSummary: `-Rp ${settlementIdr.toLocaleString('id-ID')} · Mental -14`,
          major: true,
        },
        ...state.logs,
      ],
    },
    {
      category: 'FAMILY',
      fromAccount: 'Kas Pribadi',
      toAccount: `Penyelesaian Harta (${spouse.name})`,
      deltaCashIdr: -settlementIdr,
      note: `Pembagian harta perceraian (${custodyChoice})`,
    }
  );

  return {
    ok: true,
    state: nextState,
    message: `Perceraian disahkan. Harta dibagi Rp ${settlementIdr.toLocaleString('id-ID')} (${custodyChoice}).`,
  };
}

// ============================================================================
// CONSEQUENCE ENGINE (DELAYED SHORT/MEDIUM/LONG-TERM/LEGACY CONSEQUENCES)
// ============================================================================

export function enqueueDelayedConsequence(
  state: CharacterState,
  item: Omit<DelayedConsequence, 'id'> & { id?: string }
): CharacterState {
  const queue = state.consequenceQueue ?? [];
  const nextItem: DelayedConsequence = {
    ...item,
    id: item.id ?? `conseq_${item.triggerTotalDays}_${queue.length + 1}`,
  };
  return {
    ...state,
    consequenceQueue: [...queue, nextItem].slice(0, PROVISIONAL_SAVE_CONFIG.MAX_CONSEQUENCES_QUEUE),
  };
}

export function processDueConsequences(
  state: CharacterState,
  currentTotalDays: number,
  rng: () => number = Math.random
): { state: CharacterState; firedNotes: string[] } {
  const queue = state.consequenceQueue ?? [];
  if (queue.length === 0) return { state, firedNotes: [] };

  const due = queue.filter((c) => c.triggerTotalDays <= currentTotalDays);
  if (due.length === 0) return { state, firedNotes: [] };

  const remaining = queue.filter((c) => c.triggerTotalDays > currentTotalDays);
  let cur: CharacterState = { ...state, consequenceQueue: remaining };
  const firedNotes: string[] = [];
  const year = cur.simClock?.year ?? cur.birthYear + cur.age;

  for (const item of due) {
    const d = item.statDelta ?? {};
    cur = {
      ...cur,
      stats: {
        health: clamp(cur.stats.health + (d.health ?? 0)),
        fitness: clamp(cur.stats.fitness + (d.fitness ?? 0)),
        discipline: clamp(cur.stats.discipline + (d.discipline ?? 0)),
        intellect: clamp(cur.stats.intellect + (d.intellect ?? 0)),
        mental: clamp(cur.stats.mental + (d.mental ?? 0)),
      },
      reputation: clamp(cur.reputation + (item.reputationDelta ?? 0)),
      heat: clamp((cur.heat ?? 0) + (item.heatDelta ?? 0)),
      logs: [
        {
          id: `log_cq_${year}_${cur.age}_${Math.floor(rng() * 9999)}`,
          age: cur.age,
          year,
          category:
            item.category === 'ECONOMY'
              ? 'aset'
              : item.category === 'FAMILY'
              ? 'keluarga'
              : item.category === 'LEGAL'
              ? 'hukum'
              : item.category === 'HEALTH'
              ? 'kesehatan'
              : 'karier',
          text: `[Dampak Lanjutan: ${item.title}] ${item.message}`,
          priority: item.priority,
        },
        ...cur.logs,
      ],
    };

    if (item.cashDeltaIdr && item.cashDeltaIdr !== 0) {
      cur = recordCashLedgerTransaction(cur, {
        category: item.category === 'ECONOMY' ? 'ASSET' : 'CAREER',
        fromAccount: item.cashDeltaIdr > 0 ? 'Hasil Dampak Keputusan' : 'Kas Pribadi',
        toAccount: item.cashDeltaIdr > 0 ? 'Kas Pribadi' : 'Kewajiban Dampak Keputusan',
        deltaCashIdr: item.cashDeltaIdr,
        note: item.title,
      });
    }
    firedNotes.push(`${item.title}: ${item.message}`);
  }

  return { state: cur, firedNotes };
}

// ============================================================================
// AMBITION & REAL HISTORICAL ANALYTICS DOSSIER ENGINE
// ============================================================================

export function evaluateAmbitionProgress(
  state: CharacterState,
  ambitionIdOverride?: PlayerAmbitionId
): AmbitionState {
  const id = ambitionIdOverride ?? state.ambition?.activeId ?? 'PERWIRA_TINGGI';
  const spec = AMBITION_CATALOG_V34[id] ?? AMBITION_CATALOG_V34.PERWIRA_TINGGI;
  const nw = computeNetWorth(state);
  const done: string[] = [];

  if (id === 'PERWIRA_TINGGI') {
    if (state.rankOrder >= 0 || state.peakRankOrder >= 0) done.push(spec.milestones[0]);
    if (state.peakRankOrder >= 12) done.push(spec.milestones[1]);
    if (state.peakRankOrder >= 15 || state.certifications.includes('Sesko TNI')) done.push(spec.milestones[2]);
    if (state.peakRankOrder >= 18) done.push(spec.milestones[3]);
  } else if (id === 'KELUARGA_HARMONIS') {
    const partner = state.family.find((m) => m.relation === 'Pasangan' && m.alive);
    const married = Boolean(partner && partner.trait.includes('Menikah'));
    const hasChild = state.family.some((m) => m.relation === 'Anak' && m.alive);
    const harmony = state.subAttributes?.familyHarmony ?? 70;
    if (partner) done.push(spec.milestones[0]);
    if (married) done.push(spec.milestones[1]);
    if (hasChild) done.push(spec.milestones[2]);
    if (harmony >= 85 && state.cashIdr >= 100_000_000) done.push(spec.milestones[3]);
  } else if (id === 'BEBAS_UTANG') {
    const liquid = state.cashIdr + nw.savingsAndEmergencyIdr + state.investmentsIdr;
    if ((state.loanArrearsCount ?? 0) === 0 && nw.debtIdr === 0) done.push(spec.milestones[0]);
    if (liquid >= 50_000_000) done.push(spec.milestones[1]);
    if (state.assets.some((a) => a.category === 'properti' || a.category === 'usaha')) done.push(spec.milestones[2]);
    if (nw.netWorthIdr >= 300_000_000 && nw.debtIdr === 0) done.push(spec.milestones[3]);
  } else if (id === 'PENGUSAHA_MANDIRI') {
    const businesses = state.assets.filter((a) => a.category === 'usaha');
    const anyBankrupt = Object.values(state.businessEntities ?? {}).some((b) => b.bankrupt);
    if (businesses.length >= 1) done.push(spec.milestones[0]);
    if (businesses.length >= 1 && !anyBankrupt) done.push(spec.milestones[1]);
    if (state.assets.filter((a) => a.category === 'usaha' || a.category === 'properti').length >= 2) done.push(spec.milestones[2]);
    if (nw.netWorthIdr >= 1_000_000_000) done.push(spec.milestones[3]);
  } else if (id === 'KEMERDEKAAN_FINANSIAL') {
    const passiveMonthly = Math.round(
      state.assets.reduce((acc, a) => acc + Math.max(0, a.annualIncomeIdr - a.annualCostIdr), 0) / 12 +
        (state.investmentsIdr * 0.06) / 12
    );
    const monthlyLiving = Object.values(state.householdFinance?.monthlyBreakdown ?? {}).reduce((a, b) => a + b, 0);
    if (state.investmentsIdr > 0) done.push(spec.milestones[0]);
    if (state.investmentsIdr >= 150_000_000) done.push(spec.milestones[1]);
    if (state.assets.some((a) => a.annualIncomeIdr > 0)) done.push(spec.milestones[2]);
    if (passiveMonthly > Math.max(1_500_000, monthlyLiving) && nw.netWorthIdr >= 750_000_000) done.push(spec.milestones[3]);
  } else if (id === 'DINASTI_ABADI') {
    if (state.medals.length + state.certifications.length >= 2) done.push(spec.milestones[0]);
    if (state.family.some((m) => m.relation === 'Anak' && m.alive)) done.push(spec.milestones[1]);
    if (state.reputation >= 75) done.push(spec.milestones[2]);
    if (nw.netWorthIdr >= 500_000_000) done.push(spec.milestones[3]);
  } else if (id === 'SIPIL_TERHORMAT') {
    const lvl = state.civilianCareer?.level ?? 0;
    if (state.civilianCareer?.roleId) done.push(spec.milestones[0]);
    if (state.civilianCareer?.roleId && state.civilianCareer.probationMonthsLeft === 0) done.push(spec.milestones[1]);
    if (lvl >= 3) done.push(spec.milestones[2]);
    if (lvl >= 4 && state.reputation >= 75) done.push(spec.milestones[3]);
  }

  const progressPct = Math.round((done.length / spec.milestones.length) * 100);
  const completed = done.length >= spec.milestones.length;
  return {
    activeId: id,
    title: spec.title,
    progressPct,
    completed,
    completedAtAge: completed ? state.ambition?.completedAtAge ?? state.age : undefined,
    milestonesDone: done,
  };
}

export function selectAmbition(
  state: CharacterState,
  ambitionId: PlayerAmbitionId
): { state: CharacterState; ok: boolean; message: string } {
  const evaluated = evaluateAmbitionProgress(state, ambitionId);
  return {
    ok: true,
    state: { ...state, ambition: evaluated },
    message: `Ambisi hidup diperbarui: ${evaluated.title} (${evaluated.progressPct}%).`,
  };
}

export function captureAnnualAnalyticsSnapshot(state: CharacterState): AnalyticsSnapshot {
  const nw = computeNetWorth(state);
  const year = state.simClock?.year ?? state.birthYear + state.age;
  const careerLabel =
    state.track !== 'SIPIL' && state.track !== 'PENSIUN'
      ? getRankDisplayName(state.rankOrder, state.matra)
      : state.civilianCareer?.roleId
      ? state.civilianCareer.roleTitle
      : state.track === 'PENSIUN'
      ? `Purnawirawan ${getRankDisplayName(state.rankOrder, state.matra)}`
      : state.age <= 18
      ? state.educationLevel
      : 'Sipil';

  const recentCashflows = (state.financialLedger ?? []).filter((tx) => tx.year === year);
  const annualIncomeIdr = recentCashflows
    .filter((tx) => tx.afterCashIdr > tx.beforeCashIdr)
    .reduce((sum, tx) => sum + tx.amountIdr, 0);
  const annualExpenseIdr = recentCashflows
    .filter((tx) => tx.afterCashIdr < tx.beforeCashIdr)
    .reduce((sum, tx) => sum + tx.amountIdr, 0);

  return {
    age: state.age,
    year,
    netWorthIdr: nw.netWorthIdr,
    cashIdr: nw.cashIdr,
    investmentsIdr: nw.investmentsIdr,
    assetsValueIdr: nw.assetsValueIdr,
    debtIdr: nw.debtIdr,
    annualIncomeIdr,
    annualExpenseIdr,
    rankOrder: state.rankOrder,
    careerLabel,
    reputation: state.reputation,
    health: state.stats.health,
    fitness: state.stats.fitness,
    intellect: state.stats.intellect,
    mental: state.stats.mental,
    burnout: state.subAttributes?.burnout ?? 0,
    familyHarmony: state.subAttributes?.familyHarmony ?? 70,
    macroPhase: state.macroEconomy?.phase ?? 'EXPANSION',
  };
}
