import { CheckCircle2, Lock, Sparkles, Target, X } from 'lucide-react';
import { useState } from 'react';
import {
  isRetentionDayUnlocked,
  RETENTION_MISSION_ROADMAP,
} from '../game/retention';
import type {
  CharacterState,
  RetentionDayId,
  RetentionLegacyTraitId,
  RetentionProgress,
} from '../game/types';

interface RetentionRoadmapModalProps {
  character: CharacterState;
  progress: RetentionProgress;
  onClaimDay: (day: RetentionDayId, chosenLegacyTrait: RetentionLegacyTraitId) => void;
  onClose: () => void;
}

export function RetentionRoadmapModal({
  character,
  progress,
  onClaimDay,
  onClose,
}: RetentionRoadmapModalProps) {
  const [chosenLegacyTrait, setChosenLegacyTrait] =
    useState<RetentionLegacyTraitId>('Koneksi Mabes');

  const claimedCount = progress.claimedDays.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roadmap-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#090B09]/85 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-lg border border-[#3A453B] bg-[#161B17] text-[#F3F1EB] shadow-2xl">
        <div className="border-b border-[#2C352D] px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#C99A2E] uppercase">
                <Target className="h-3.5 w-3.5 shrink-0" />
                <span>TARGET OPERASI 7 HARI · {claimedCount}/7 TUNTAS</span>
              </div>
              <h2 id="roadmap-title" className="mt-0.5 font-display text-2xl font-bold">
                ROADMAP MISI PRAJURIT
              </h2>
              <p className="text-xs text-[#9CA69B]">
                Tuntaskan misi harian berjenjang hingga Hari ke-7 untuk membuka Legacy Trait langka permanen lintas generasi.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Roadmap Misi"
              className="rounded border border-[#343E35] p-1.5 text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Unlocked Legacy Traits Strip */}
          {progress.unlockedLegacyTraits.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded border border-[#C99A2E]/40 bg-[#C99A2E]/10 px-3 py-2 text-xs">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#C99A2E]" />
              <span className="font-semibold text-[#F3F1EB]">Legacy Trait Aktif:</span>
              {progress.unlockedLegacyTraits.map((t) => (
                <span
                  key={t}
                  className="rounded bg-[#C99A2E] px-2 py-0.5 font-mono text-[11px] font-bold text-[#111512]"
                >
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="dossier-scroll flex-1 space-y-2.5 overflow-y-auto p-5">
          {RETENTION_MISSION_ROADMAP.map((spec) => {
            const isClaimed = progress.claimedDays.includes(spec.day);
            const isUnlocked = isRetentionDayUnlocked(spec.day, progress);
            const isComplete = spec.checkComplete(character, progress);
            const canClaim = !isClaimed && isUnlocked && isComplete;

            return (
              <div
                key={spec.day}
                data-retention-day={spec.day}
                className={`rounded-lg border p-3.5 ${
                  isClaimed
                    ? 'border-[#2E5436] bg-[#131E15]'
                    : canClaim
                    ? 'border-[#C99A2E] bg-[#1F2115]'
                    : 'border-[#2C352D] bg-[#111512]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold text-[#F3F1EB]">
                        {spec.title}
                      </span>
                      {isClaimed ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#1D3523] px-2 py-0.5 font-mono text-[10px] font-bold text-[#4ADE80]">
                          <CheckCircle2 className="h-3 w-3" />
                          Diklaim
                        </span>
                      ) : !isUnlocked ? (
                        <span className="inline-flex items-center gap-1 rounded bg-[#232924] px-2 py-0.5 font-mono text-[10px] text-[#9CA69B]">
                          <Lock className="h-3 w-3" />
                          Terkunci
                        </span>
                      ) : isComplete ? (
                        <span className="rounded bg-[#C99A2E]/25 px-2 py-0.5 font-mono text-[10px] font-bold text-[#C99A2E]">
                          Siap Diklaim
                        </span>
                      ) : (
                        <span className="rounded bg-[#232924] px-2 py-0.5 font-mono text-[10px] text-[#B2BBB0]">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#B2BBB0]">{spec.objective}</p>
                    <p className="font-mono text-[11px] tabular-nums text-[#C99A2E]">
                      Hadiah: {spec.rewardLabel}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!canClaim}
                    onClick={() => onClaimDay(spec.day, chosenLegacyTrait)}
                    className={`rounded px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      isClaimed
                        ? 'bg-[#1D3523] text-[#4ADE80]'
                        : 'bg-[#C99A2E] text-[#111512] hover:bg-[#DFB244]'
                    } disabled:cursor-not-allowed disabled:opacity-45`}
                  >
                    {isClaimed ? 'Tuntas' : canClaim ? 'Klaim Hadiah' : !isUnlocked ? `Hari ${spec.day - 1} Dulu` : 'Belum Tuntas'}
                  </button>
                </div>

                {/* Day 7 Rare Legacy Trait Selector */}
                {spec.day === 7 && !isClaimed && (
                  <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#2A332B] pt-3 sm:grid-cols-2">
                    {(
                      [
                        {
                          id: 'Koneksi Mabes' as RetentionLegacyTraitId,
                          desc: '+10 Pantukhir, +8% Wanjakti, +20% Jasa Misi (Permanen).',
                        },
                        {
                          id: 'Darah Komando' as RetentionLegacyTraitId,
                          desc: '+10% Peluang Operasi Taktis, +6 Fisik & +6 Mental Awal (Permanen).',
                        },
                      ]
                    ).map((opt) => {
                      const active = chosenLegacyTrait === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setChosenLegacyTrait(opt.id)}
                          className={`rounded border p-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#C99A2E] bg-[#C99A2E]/15'
                              : 'border-[#2C352D] bg-[#161B17] hover:border-[#4A574B]'
                          }`}
                        >
                          <div className="text-xs font-bold text-[#F3F1EB]">{opt.id}</div>
                          <div className="mt-0.5 text-[11px] text-[#B2BBB0]">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
