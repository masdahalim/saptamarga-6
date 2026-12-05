import { AlertTriangle, CheckCircle2, Crosshair, ShieldCheck, X, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { calculateSpecialAssignmentRisk, formatIdr } from '../game/engine';
import { getRankDisplayName } from '../game/ranks';
import { computeOperationChoiceOdds, OPERATION_STAGE_SCENARIOS } from '../game/retention';
import {
  SPECIAL_ASSIGNMENTS_CATALOG,
  TACTICAL_STANCE_CATALOG,
} from '../game/selection';
import type {
  CharacterState,
  OperationStageChoice,
  SpecialAssignmentSpec,
  TacticalStance,
} from '../game/types';

export interface OperationStageResultRecord {
  stageNumber: number;
  passed: boolean;
  bonusMerit: number;
  note: string;
}

interface SpecialAssignmentsSectionProps {
  character: CharacterState;
  onExecuteSpecialAssignment: (assignmentId: string, stance: TacticalStance) => void;
  onExecuteOperationChain?: (
    assignmentId: string,
    stance: TacticalStance,
    stageResults: OperationStageResultRecord[]
  ) => void;
}

export function SpecialAssignmentsSection({
  character,
  onExecuteSpecialAssignment,
  onExecuteOperationChain,
}: SpecialAssignmentsSectionProps) {
  const [briefingSpec, setBriefingSpec] = useState<SpecialAssignmentSpec | null>(null);
  const [selectedStance, setSelectedStance] = useState<TacticalStance>('seimbang');
  const [stageIndex, setStageIndex] = useState<number>(-1); // -1 = briefing, 0..2 = stages, 3 = summary
  const [stageResults, setStageResults] = useState<OperationStageResultRecord[]>([]);
  const [lastStageFeedback, setLastStageFeedback] = useState<OperationStageResultRecord | null>(null);
  const [timingCursor, setTimingCursor] = useState<number>(50);
  const [timingDir, setTimingDir] = useState<1 | -1>(1);
  const [lastTimingNote, setLastTimingNote] = useState<string | null>(null);

  const fatigue = Math.round(character.fatigue ?? 0);

  // Subtle inline timing bar animation during active 3-stage tactical decisions
  const isTimingActive = Boolean(briefingSpec && stageIndex >= 0 && stageIndex < 3);

  const openBriefing = (spec: SpecialAssignmentSpec) => {
    setSelectedStance('seimbang');
    setStageIndex(-1);
    setStageResults([]);
    setLastStageFeedback(null);
    setLastTimingNote(null);
    setTimingCursor(50);
    setBriefingSpec(spec);
  };

  const closeBriefing = () => {
    setBriefingSpec(null);
    setStageIndex(-1);
    setStageResults([]);
    setLastStageFeedback(null);
    setLastTimingNote(null);
  };

  const confirmMission = () => {
    if (!briefingSpec) return;
    if (onExecuteOperationChain) {
      setStageIndex(0);
      setStageResults([]);
      setLastStageFeedback(null);
      setLastTimingNote(null);
    } else {
      onExecuteSpecialAssignment(briefingSpec.id, selectedStance);
      closeBriefing();
    }
  };

  // Drive oscillating timing bar when a stage is active
  if (typeof window !== 'undefined' && isTimingActive) {
    // Use requestAnimationFrame via a small inline hook below
  }

  const handleStageChoice = (choice: OperationStageChoice) => {
    if (!briefingSpec || stageIndex < 0 || stageIndex >= OPERATION_STAGE_SCENARIOS.length) return;
    const scenario = OPERATION_STAGE_SCENARIOS[stageIndex];
    const inTimingSweetSpot = timingCursor >= 35 && timingCursor <= 65;
    const baseOdds = computeOperationChoiceOdds(character, choice, selectedStance);
    const odds = Math.min(98, baseOdds + (inTimingSweetSpot ? 12 : 0));
    const passed = Math.random() * 100 < odds;
    setLastTimingNote(
      inTimingSweetSpot
        ? 'Eksekusi tepat di jendela taktis (+12% peluang sukses)!'
        : 'Eksekusi di luar jendela optimal (peluang standar).'
    );
    const resultRecord: OperationStageResultRecord = {
      stageNumber: scenario.stageNumber,
      passed,
      bonusMerit: choice.bonusMerit + (inTimingSweetSpot && passed ? 2 : 0),
      note: passed ? choice.successNote : choice.failNote,
    };

    const nextResults = [...stageResults, resultRecord];
    setStageResults(nextResults);
    setLastStageFeedback(resultRecord);

    if (stageIndex + 1 >= OPERATION_STAGE_SCENARIOS.length) {
      setStageIndex(3);
    } else {
      setStageIndex(stageIndex + 1);
    }
  };

  const handleFinalizeChain = () => {
    if (!briefingSpec || !onExecuteOperationChain) return;
    onExecuteOperationChain(briefingSpec.id, selectedStance, stageResults);
    closeBriefing();
  };

  const statBadgeLabel: Record<OperationStageChoice['primaryStat'], string> = {
    intellect: `Cerdas (${character.stats.intellect})`,
    samapta: `Samapta (${character.samaptaScore})`,
    mental: `Mental (${character.stats.mental})`,
  };

  return (
    <div className="space-y-3 rounded-lg border border-[#3E2A2A] bg-[#161B17] p-4">
      <TimingTicker
        active={isTimingActive}
        cursor={timingCursor}
        dir={timingDir}
        onStep={(nextPos, nextDir) => {
          setTimingCursor(nextPos);
          setTimingDir(nextDir);
        }}
      />

      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F87171]">
            <Crosshair className="h-3.5 w-3.5 shrink-0" />
            <span>PENUGASAN KHUSUS RISIKO TINGGI</span>
          </div>
          <h3 className="mt-0.5 font-display text-base font-bold tracking-wide text-[#F3F1EB]">
            OPERASI TAKTIS BERISIKO TINGGI
          </h3>
          <p className="text-xs text-[#B2BBB0]">
            Menghasilkan lonjakan Reputasi &amp; Poin Jasa signifikan lewat 3 babak mini-game keputusan &amp; timing taktis berbasis{' '}
            <span className="font-semibold text-[#F3F1EB]">Cerdas ({character.stats.intellect})</span>,{' '}
            <span className="font-semibold text-[#F3F1EB]">Samapta ({character.samaptaScore})</span> &amp;{' '}
            <span className="font-semibold text-[#F3F1EB]">Mental ({character.stats.mental})</span>.
          </p>
        </div>
        <div className="shrink-0 text-right font-mono text-xs tabular-nums">
          <div className={fatigue >= 80 ? 'text-[#F87171]' : 'text-[#C99A2E]'}>
            Kelelahan: {fatigue}%
          </div>
          {character.injuryRecoveryYears > 0 && (
            <div className="mt-0.5 text-[#EF4444]">Cedera (+10% Risiko)</div>
          )}
        </div>
      </div>

      {/* Inline Interactive Briefing & 3-Stage Chained Tactical Operation Mini-Game (replaces catalog while active) */}
      {briefingSpec ? (
        (() => {
          const liveRisk = calculateSpecialAssignmentRisk(
            character,
            briefingSpec,
            selectedStance
          );
          const stanceDef =
            TACTICAL_STANCE_CATALOG.find((s) => s.id === selectedStance) ??
            TACTICAL_STANCE_CATALOG[1];
          const projRep = Math.round(briefingSpec.reputationGain * stanceDef.rewardMult);
          const projMerit = Math.round(briefingSpec.meritGain * stanceDef.rewardMult);
          const projCash = Math.round(briefingSpec.cashBonusIdr * stanceDef.rewardMult);
          const projHealthCost = Math.max(
            2,
            briefingSpec.successHealthCost + stanceDef.healthCostOffset
          );

          const activeScenario =
            stageIndex >= 0 && stageIndex < OPERATION_STAGE_SCENARIOS.length
              ? OPERATION_STAGE_SCENARIOS[stageIndex]
              : null;
          const passedCount = stageResults.filter((r) => r.passed).length;

          return (
            <div
              data-testid="inline-operation-minigame"
              className="rounded-lg border-2 border-[#C99A2E]/70 bg-[#111512] p-4 text-[#F3F1EB]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[#2C352D] pb-3">
                <div>
                  <div className="font-mono text-xs font-bold text-[#C99A2E]">
                    {stageIndex === -1
                      ? `BRIEFING & STRATEGI OPERASI · ${briefingSpec.codename}`
                      : stageIndex < 3
                      ? `MINI-GAME TAKTIS BABAK ${stageIndex + 1}/3 · ${briefingSpec.codename}`
                      : `LAPORAN AKHIR OPERASI · ${briefingSpec.codename}`}
                  </div>
                  <h4 className="mt-0.5 font-display text-lg font-bold">
                    {briefingSpec.title}
                  </h4>
                </div>
                {stageIndex === -1 && (
                  <button
                    type="button"
                    onClick={closeBriefing}
                    aria-label="Tutup Briefing"
                    className="rounded border border-[#343E35] p-1 text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {stageIndex === -1 && (
                <>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded border border-[#283129] bg-[#161B17] p-3 font-mono text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#9CA69B]">Gap Fisik</div>
                      <div className={liveRisk.fitnessGap >= 0 ? 'font-bold text-[#4ADE80]' : 'font-bold text-[#F87171]'}>
                        {liveRisk.fitnessGap >= 0 ? `+${liveRisk.fitnessGap}` : liveRisk.fitnessGap}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#9CA69B]">Gap Mental</div>
                      <div className={liveRisk.mentalGap >= 0 ? 'font-bold text-[#4ADE80]' : 'font-bold text-[#F87171]'}>
                        {liveRisk.mentalGap >= 0 ? `+${liveRisk.mentalGap}` : liveRisk.mentalGap}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#9CA69B]">Status Kesehatan</div>
                      <div className={character.stats.health >= 65 && character.injuryRecoveryYears === 0 ? 'font-bold text-[#4ADE80]' : 'font-bold text-[#FBBF24]'}>
                        {character.injuryRecoveryYears > 0 ? 'Cedera (+10%)' : `${character.stats.health}/100`}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2">
                    <div className="text-xs font-semibold text-[#E5E3DC]">
                      Pilih Pendekatan Taktis Regu:
                    </div>
                    {TACTICAL_STANCE_CATALOG.map((st) => {
                      const chosen = selectedStance === st.id;
                      const stRisk = calculateSpecialAssignmentRisk(character, briefingSpec, st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          data-stance={st.id}
                          onClick={() => setSelectedStance(st.id)}
                          className={`w-full rounded border p-2.5 text-left transition-colors cursor-pointer ${
                            chosen
                              ? 'border-[#C99A2E] bg-[#C99A2E]/15'
                              : 'border-[#2C352D] bg-[#161B17] hover:border-[#4A574B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span className="text-[#F3F1EB]">{st.name}</span>
                            <span
                              className={`font-mono tabular-nums ${
                                stRisk.failureProbPct <= 25
                                  ? 'text-[#4ADE80]'
                                  : stRisk.failureProbPct <= 45
                                  ? 'text-[#FBBF24]'
                                  : 'text-[#F87171]'
                              }`}
                            >
                              Risiko Dasar {stRisk.failureProbPct}%
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#B2BBB0]">{st.summary}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded border border-[#343E35] bg-[#161B17] px-3 py-2 font-mono text-[11px] tabular-nums">
                    <div className="flex items-center gap-1.5 text-[#4ADE80]">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Proyeksi: +{projRep} Rep · +{projMerit} Jasa · {formatIdr(projCash)}
                      </span>
                    </div>
                    <div className="text-[#FCA5A5]">
                      3 Babak Berantai · Kes -{projHealthCost}
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2.5">
                    <button
                      type="button"
                      data-confirm-mission="true"
                      onClick={confirmMission}
                      className="flex-1 rounded-md bg-[#B91C1C] px-4 py-2.5 text-xs font-bold text-[#F3F1EB] hover:bg-[#DC2626] cursor-pointer"
                    >
                      {onExecuteOperationChain
                        ? 'Mulai Misi 3 Babak (Kelelahan +20%)'
                        : 'Eksekusi Operasi (Kelelahan +20%)'}
                    </button>
                    <button
                      type="button"
                      onClick={closeBriefing}
                      className="rounded-md border border-[#3E4A3F] bg-[#1D241E] px-4 py-2.5 text-xs font-semibold text-[#D6D3CB] hover:bg-[#273128] cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </>
              )}

              {/* Active Stage 1..3 Tactical Decision + Live Execution Timing Bar */}
              {activeScenario && (
                <div className="mt-3 space-y-3" data-operation-stage={activeScenario.stageNumber}>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3].map((num) => {
                      const rec = stageResults.find((r) => r.stageNumber === num);
                      return (
                        <div
                          key={num}
                          className={`flex-1 rounded border px-2 py-1 text-center font-mono text-[10px] font-bold ${
                            rec
                              ? rec.passed
                                ? 'border-[#2E5436] bg-[#17281B] text-[#4ADE80]'
                                : 'border-[#7C2D2D] bg-[#281515] text-[#FCA5A5]'
                              : num === activeScenario.stageNumber
                              ? 'border-[#C99A2E] bg-[#C99A2E]/20 text-[#C99A2E]'
                              : 'border-[#283129] bg-[#161B17] text-[#7A8479]'
                          }`}
                        >
                          Babak {num} {rec ? (rec.passed ? '✓' : '✕') : ''}
                        </div>
                      );
                    })}
                  </div>

                  {lastStageFeedback && (
                    <div
                      className={`flex items-start gap-2 rounded border px-3 py-2 text-xs ${
                        lastStageFeedback.passed
                          ? 'border-[#2E5436] bg-[#152218] text-[#86EFAC]'
                          : 'border-[#7C2D2D] bg-[#241313] text-[#FCA5A5]'
                      }`}
                    >
                      {lastStageFeedback.passed ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      )}
                      <div>
                        <div>
                          Babak {lastStageFeedback.stageNumber}: {lastStageFeedback.note}
                        </div>
                        {lastTimingNote && (
                          <div className="mt-0.5 font-mono text-[10px] opacity-85">{lastTimingNote}</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Inline Live Execution Timing Meter */}
                  <div className="rounded border border-[#2C352D] bg-[#161B17] p-2.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#E5E3DC]">
                        Jendela Eksekusi Taktis (Klik pilihan saat garis di zona hijau!)
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          timingCursor >= 35 && timingCursor <= 65
                            ? 'text-[#4ADE80]'
                            : 'text-[#9CA69B]'
                        }`}
                      >
                        {timingCursor >= 35 && timingCursor <= 65 ? 'ZONA OPTIMAL (+12%)' : 'SIAGA'}
                      </span>
                    </div>
                    <div className="relative h-4 w-full overflow-hidden rounded border border-[#343E35] bg-[#0E120F]">
                      <div
                        className="absolute inset-y-0 bg-[#15803D]/70 border-x border-[#4ADE80]"
                        style={{ left: '35%', width: '30%' }}
                      />
                      <div
                        className="absolute inset-y-0 w-1.5 -translate-x-1/2 bg-[#FACC15]"
                        style={{ left: `${timingCursor}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded border border-[#2C352D] bg-[#161B17] p-3">
                    <div className="text-xs font-bold text-[#C99A2E]">
                      {activeScenario.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#E5E3DC]">
                      {activeScenario.briefing}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {activeScenario.choices.map((ch) => {
                      const odds = computeOperationChoiceOdds(character, ch, selectedStance);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          data-op-choice={ch.id}
                          onClick={() => handleStageChoice(ch)}
                          className="w-full rounded-md border border-[#343E35] bg-[#161B17] p-3 text-left transition-colors hover:border-[#C99A2E] hover:bg-[#1B2219] cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-[#F3F1EB]">{ch.label}</span>
                            <span
                              className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                                odds >= 70
                                  ? 'text-[#4ADE80]'
                                  : odds >= 50
                                  ? 'text-[#FBBF24]'
                                  : 'text-[#F87171]'
                              }`}
                            >
                              {odds}% (+12% jika tepat)
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-[#9CA69B]">
                            <span>Atribut Uji: {statBadgeLabel[ch.primaryStat]}</span>
                            <span className="text-[#C99A2E]">Bonus +{ch.bonusMerit} Jasa</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Stage 3 Complete Summary */}
              {stageIndex === 3 && (
                <div className="mt-3 space-y-3" data-operation-summary="true">
                  <div
                    className={`rounded-md border p-3 ${
                      passedCount >= 2
                        ? 'border-[#2E5436] bg-[#152218]'
                        : 'border-[#7C2D2D] bg-[#241313]'
                    }`}
                  >
                    <div className="text-xs font-bold uppercase tracking-wide text-[#C99A2E]">
                      Hasil Skenario Berantai: {passedCount}/3 Babak Berhasil
                    </div>
                    <p className="mt-1 text-xs text-[#F3F1EB]">
                      {passedCount >= 2
                        ? 'Regu berhasil menguasai sasaran utama (minimal 2 babak terpenuhi). Sahkan laporan untuk mencatat prestasi & stempel!'
                        : 'Mayoritas babak taktis terkendala di lapangan (<2 babak sukses). Sahkan laporan untuk evakuasi regu.'}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    {stageResults.map((res) => (
                      <div
                        key={res.stageNumber}
                        className="flex items-start gap-2 rounded border border-[#2C352D] bg-[#161B17] p-2.5 text-xs"
                      >
                        {res.passed ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4ADE80]" />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F87171]" />
                        )}
                        <div>
                          <div className="font-bold text-[#F3F1EB]">
                            Babak {res.stageNumber} · {res.passed ? `Berhasil (+${res.bonusMerit} Jasa)` : 'Terkendala'}
                          </div>
                          <div className="text-[11px] text-[#B2BBB0]">{res.note}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    data-finalize-op="true"
                    onClick={handleFinalizeChain}
                    className="w-full rounded-md bg-[#C99A2E] px-4 py-2.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
                  >
                    Sahkan Laporan Operasi
                  </button>
                </div>
              )}
            </div>
          );
        })()
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {SPECIAL_ASSIGNMENTS_CATALOG.map((spec) => {
            const risk = calculateSpecialAssignmentRisk(character, spec, 'seimbang');
            const minRankName = getRankDisplayName(spec.minRankOrder, character.matra);
            const riskColor =
              risk.failureProbPct <= 25
                ? 'text-[#4ADE80]'
                : risk.failureProbPct <= 45
                ? 'text-[#FBBF24]'
                : 'text-[#F87171]';

            let disabledText = `Briefing ${spec.codename}`;
            if (!risk.eligible) {
              disabledText =
                character.rankOrder < spec.minRankOrder
                  ? `Min. ${minRankName}`
                  : character.stats.health < 45
                  ? 'Kesehatan < 45'
                  : 'Kelelahan Kritis (95%+)';
            }

            return (
              <div
                key={spec.id}
                data-special-assignment={spec.id}
                className="flex flex-col justify-between rounded-md border border-[#2C352D] bg-[#111512] p-3.5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                    <span className="font-bold text-[#C99A2E]">{spec.codename}</span>
                    <span className={`font-bold ${riskColor}`}>
                      Risiko Dasar: {risk.failureProbPct}%
                    </span>
                  </div>

                  <h4 className="font-display text-sm font-bold text-[#F3F1EB]">
                    {spec.title}
                  </h4>
                  <p className="text-[11px] leading-relaxed text-[#B2BBB0]">
                    {spec.desc}
                  </p>

                  <div className="space-y-0.5 border-t border-[#222A23] pt-2 text-[11px] font-mono tabular-nums">
                    <div className="text-[#4ADE80]">
                      Sukses: Reputasi +{spec.reputationGain} · Jasa +{spec.meritGain} · {formatIdr(spec.cashBonusIdr)}
                    </div>
                    {spec.medalReward && (
                      <div className="text-[#EAB308]">Penghargaan: {spec.medalReward}</div>
                    )}
                    <div className="flex items-center gap-1 text-[#FCA5A5]">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      <span>
                        Gagal: Kes -{spec.failureHealthLoss}, Mental -{spec.failureMentalLoss}, Risiko Gugur{' '}
                        {Math.round(spec.failureDeathChance * 100)}%
                      </span>
                    </div>
                    <div className="text-[#9CA69B]">
                      Rekomendasi: Fisik {spec.recommendedFitness}+ · Mental {spec.recommendedMental}+ · Min. {minRankName}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!risk.eligible}
                  onClick={() => openBriefing(spec)}
                  className="mt-3 w-full rounded bg-[#B91C1C] px-3 py-2 text-xs font-bold text-[#F3F1EB] transition-colors hover:bg-[#DC2626] disabled:cursor-not-allowed disabled:bg-[#232924] disabled:text-[#7A8479] cursor-pointer"
                >
                  {disabledText}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TimingTicker({
  active,
  cursor,
  dir,
  onStep,
}: {
  active: boolean;
  cursor: number;
  dir: 1 | -1;
  onStep: (nextPos: number, nextDir: 1 | -1) => void;
}) {
  const posRef = useRef(cursor);
  const dirRef = useRef<1 | -1>(dir);

  useEffect(() => {
    posRef.current = cursor;
    dirRef.current = dir;
  }, [cursor, dir]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      let next = posRef.current + dirRef.current * 4.5;
      let nextDir = dirRef.current;
      if (next >= 98) {
        next = 98;
        nextDir = -1;
      } else if (next <= 2) {
        next = 2;
        nextDir = 1;
      }
      posRef.current = next;
      dirRef.current = nextDir;
      onStep(next, nextDir);
    }, 35);
    return () => window.clearInterval(id);
  }, [active, onStep]);

  return null;
}
