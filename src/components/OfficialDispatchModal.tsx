import { useEffect } from 'react';
import {
  AlertTriangle,
  BookOpen,
  BookmarkCheck,
  Clock,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';
import type {
  ActiveStampState,
  CharacterState,
  SituationDispatch,
} from '../game/types';

interface OfficialDispatchModalProps {
  character: CharacterState;
  activeDispatch: SituationDispatch | null;
  activeStamp: ActiveStampState | null;
  onResolveEventChoice: (choiceId: string) => void;
  onResolveDispatchChoice: (choiceId: string) => void;
  onDismissDispatch?: () => void;
  onMinimizeToDrawer: () => void;
}

const CHOICE_KEYS = ['A', 'B', 'C', 'D'];

export function OfficialDispatchModal({
  character,
  activeDispatch,
  activeStamp,
  onResolveEventChoice,
  onResolveDispatchChoice,
  onDismissDispatch,
  onMinimizeToDrawer,
}: OfficialDispatchModalProps) {
  const pending = character.pendingEvent;

  useEffect(() => {
    if (!character.alive || (!pending && !activeDispatch)) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const key = e.key.toUpperCase();
      let idx = -1;
      if (key === '1' || key === 'A') idx = 0;
      else if (key === '2' || key === 'B') idx = 1;
      else if (key === '3' || key === 'C') idx = 2;
      else if (key === '4' || key === 'D') idx = 3;
      if (idx < 0) return;

      if (pending && pending.choices[idx]) {
        e.preventDefault();
        onResolveEventChoice(pending.choices[idx].id);
      } else if (!pending && activeDispatch && activeDispatch.choices[idx]) {
        e.preventDefault();
        onResolveDispatchChoice(activeDispatch.choices[idx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    character.alive,
    pending,
    activeDispatch,
    onResolveEventChoice,
    onResolveDispatchChoice,
  ]);

  if (!character.alive || (!pending && !activeDispatch)) return null;

  const deadlineDays = pending
    ? pending.deadlineDaysRemaining ?? 7
    : activeDispatch?.deadlineDaysRemaining ?? 7;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-dispatch-title"
      data-testid="official-dispatch-modal"
      data-event-modal="true"
      className="fixed inset-0 z-[56] flex items-center justify-center bg-[#090B09]/80 p-3 sm:p-5"
    >
      <div
        data-testid="telegram-dinas-card"
        className="animate-telegram-reveal relative w-full max-w-xl overflow-hidden rounded-lg border-2 border-[#D4AF37] bg-[#EAE5D9] text-[#1C1C1A] shadow-2xl"
      >
        {/* Archive Paper Top Letterhead */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#A89E84] bg-[#DFD8C6] px-5 py-3">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-wider text-[#6E4D0E] uppercase">
            {pending?.id === 'ev_jalan_pengabdian_lain' ? (
              <ShieldAlert className="h-4 w-4 text-[#991B1B]" />
            ) : pending && typeof pending.milestoneAge === 'number' ? (
              <BookmarkCheck className="h-4 w-4 text-[#6E4D0E]" />
            ) : (
              <Radio className="h-4 w-4 text-[#1B4332]" />
            )}
            <span>
              {pending
                ? `TELEGRAM DINAS MILITER · USIA ${character.age} THN`
                : `LAPORAN SITUASI ${activeDispatch?.urgency ?? ''} · ${activeDispatch?.code ?? ''}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              data-testid="telegram-deadline-badge"
              className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                deadlineDays <= 2
                  ? 'border-[#991B1B] bg-[#FEE2E2] text-[#991B1B]'
                  : 'border-[#8D6E26]/60 bg-[#FEF3C7] text-[#78350F]'
              }`}
            >
              <Clock className="h-3 w-3" />
              <span>Tenggat: {deadlineDays} Hari</span>
            </span>
            <span className="rounded border border-[#8D6E26]/50 bg-[#EAE2CC] px-2 py-0.5 font-mono text-[10px] font-bold text-[#5C4410]">
              AUTO-PAUSE
            </span>
            {!pending && onDismissDispatch && (
              <button
                type="button"
                onClick={onDismissDispatch}
                aria-label="Tutup Telegram"
                className="rounded border border-[#A89E84] p-1 text-[#4A5048] hover:bg-[#D1C8B2] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Transient Rubber Stamp */}
        {activeStamp && (
          <div
            key={activeStamp.id}
            data-testid="military-stamp"
            className="animate-stamp-slam pointer-events-none absolute right-5 top-14 z-10 rounded border-[3px] border-double border-[#92400E] bg-[#FEF3C7]/85 px-3 py-1 text-center font-display text-sm font-bold tracking-[0.14em] text-[#92400E] uppercase"
          >
            {activeStamp.label}
          </div>
        )}

        {/* Document Content */}
        <div className="space-y-3.5 p-5">
          {!pending && activeDispatch && (
            <div className="font-mono text-[11px] font-semibold text-[#4A5048]">
              DARI: {activeDispatch.sender}
            </div>
          )}

          <h2
            id="official-dispatch-title"
            className="font-display text-xl font-bold leading-snug tracking-wide text-[#1C1C1A]"
          >
            {pending ? pending.title : activeDispatch?.title}
          </h2>

          <p className="rounded border border-[#C6BFA9] bg-[#F5F1E6] p-3.5 font-mono text-xs leading-relaxed text-[#242823]">
            {pending ? pending.prompt : activeDispatch?.message}
          </p>

          <div className="space-y-2 pt-1">
            <div className="font-mono text-[10px] font-bold tracking-wider text-[#5A635A] uppercase">
              Opsi Keputusan Komando (Tekan A / B / C atau Klik):
            </div>

            {pending
              ? pending.choices.map((choice, idx) => {
                  const letter = CHOICE_KEYS[idx] ?? String(idx + 1);
                  const hasWarning =
                    Boolean(choice.tarnishSkck) ||
                    Boolean(choice.tarnishMilitaryRecord) ||
                    Boolean(choice.riskDeathChance);

                  return (
                    <button
                      key={choice.id}
                      type="button"
                      data-event-choice={choice.id}
                      onClick={() => onResolveEventChoice(choice.id)}
                      className={`flex w-full items-start gap-2.5 rounded border p-3 text-left transition-colors cursor-pointer ${
                        hasWarning
                          ? 'border-[#991B1B]/60 bg-[#FEF2F2] hover:border-[#991B1B] hover:bg-[#FEE2E2]'
                          : 'border-[#B6AC96] bg-[#DFD8C6] hover:border-[#1C1C1A] hover:bg-[#D4CCB7]'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold ${
                          hasWarning
                            ? 'bg-[#991B1B] text-white'
                            : 'bg-[#1C1C1A] text-[#EAE5D9]'
                        }`}
                      >
                        {letter}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1C1C1A]">
                            {choice.label}
                          </span>
                          {hasWarning && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#991B1B]">
                              <AlertTriangle className="h-3 w-3" />
                              <span>Risiko</span>
                            </span>
                          )}
                        </div>
                        {choice.hint && (
                          <div className="mt-0.5 font-mono text-[10px] font-semibold text-[#6E5110]">
                            {choice.hint}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              : activeDispatch?.choices.map((choice, idx) => {
                  const letter = CHOICE_KEYS[idx] ?? String(idx + 1);
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      data-dispatch-choice={choice.id}
                      onClick={() => onResolveDispatchChoice(choice.id)}
                      className="flex w-full items-start gap-2.5 rounded border border-[#B6AC96] bg-[#DFD8C6] p-3 text-left transition-colors hover:border-[#1C1C1A] hover:bg-[#D4CCB7] cursor-pointer"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#1C1C1A] font-mono text-[11px] font-bold text-[#EAE5D9]">
                        {letter}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[#1C1C1A]">{choice.label}</div>
                        <div className="font-mono text-[10px] font-semibold text-[#6E5110]">
                          {choice.hint}
                        </div>
                      </div>
                    </button>
                  );
                })}
          </div>

          <div className="flex items-center justify-between border-t border-dashed border-[#B2A78F] pt-3 text-[11px] text-[#4A5048]">
            <span>Kronometer dijeda otomatis selama dokumen dinas terbuka.</span>
            <button
              type="button"
              onClick={onMinimizeToDrawer}
              className="inline-flex items-center gap-1 rounded border border-[#9E947D] bg-[#DFD8C6] px-2.5 py-1 font-mono text-[10px] font-bold text-[#1C1C1A] hover:bg-[#D1C8B2] cursor-pointer"
            >
              <BookOpen className="h-3 w-3" />
              <span>Buka Jurnal Arsip</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
