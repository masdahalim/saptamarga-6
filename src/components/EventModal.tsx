import { useEffect } from 'react';
import { AlertTriangle, Award, BookmarkCheck, ShieldAlert } from 'lucide-react';
import type { LifeEvent } from '../game/types';

interface EventModalProps {
  event: LifeEvent | null;
  age: number;
  alive: boolean;
  onResolve: (choiceId: string) => void;
}

const CATEGORY_LABEL: Record<string, string> = {
  kehidupan: 'Kehidupan',
  pendidikan: 'Pendidikan',
  latihan: 'Latihan & Jasmani',
  karier: 'Karier & Pengabdian',
  operasi: 'Operasi Lapangan',
  keluarga: 'Keluarga',
  aset: 'Aset & Keuangan',
};

const CHOICE_KEYS = ['A', 'B', 'C', 'D'];

export function EventModal({ event, age, alive, onResolve }: EventModalProps) {
  useEffect(() => {
    if (!event || !alive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      const key = e.key.toUpperCase();
      let idx = -1;
      if (key === '1' || key === 'A') idx = 0;
      else if (key === '2' || key === 'B') idx = 1;
      else if (key === '3' || key === 'C') idx = 2;
      else if (key === '4' || key === 'D') idx = 3;

      if (idx >= 0 && event.choices[idx]) {
        e.preventDefault();
        onResolve(event.choices[idx].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event, alive, onResolve]);

  if (!event || !alive) return null;

  const isCapEvent = event.id === 'ev_jalan_pengabdian_lain';
  const isMilestone = typeof event.milestoneAge === 'number';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
      data-event-modal="true"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#090B09]/85 p-4"
    >
      <div className="dossier-scroll max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border-2 border-[#C99A2E]/60 bg-[#161B17] text-[#F3F1EB] shadow-2xl">
        {/* Top Dossier Header */}
        <div className="border-b border-[#2C352D] bg-[#111512] px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#C99A2E] uppercase">
              {isCapEvent ? (
                <ShieldAlert className="h-4 w-4 text-[#F59E0B]" />
              ) : isMilestone ? (
                <BookmarkCheck className="h-4 w-4 text-[#C99A2E]" />
              ) : (
                <Award className="h-4 w-4 text-[#C99A2E]" />
              )}
              <span>
                {isCapEvent
                  ? 'Batas Usia Seleksi TNI · Titik Balik Hidup'
                  : isMilestone
                  ? `Milestone Usia ${event.milestoneAge} Tahun · ${CATEGORY_LABEL[event.category] ?? event.category}`
                  : `Peristiwa Usia ${age} Tahun · ${CATEGORY_LABEL[event.category] ?? event.category}`}
              </span>
            </div>
            <span className="border border-[#3A453B] bg-[#1C231D] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#E5E3DC]">
              Usia {age} Thn
            </span>
          </div>

          <h2
            id="event-modal-title"
            className="mt-2 font-display text-2xl font-bold leading-tight text-[#F3F1EB]"
          >
            {event.title}
          </h2>
        </div>

        {/* Narrative Body */}
        <div className="px-6 py-5">
          <p className="rounded-md border border-[#CFC9BA] bg-[#EAE6DC] p-4 text-sm leading-relaxed font-medium text-[#1A1E1B]">
            {event.prompt}
          </p>

          <div className="mt-4 space-y-2.5">
            <div className="text-[11px] font-semibold tracking-wider text-[#9CA69B] uppercase">
              Pilih Keputusan (Tekan A / B / C atau Klik Opsi):
            </div>

            {event.choices.map((choice, idx) => {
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
                  onClick={() => onResolve(choice.id)}
                  className={`group flex w-full items-start gap-3.5 rounded-md border p-3.5 text-left transition-colors cursor-pointer ${
                    hasWarning
                      ? 'border-[#5B2323] bg-[#1F1414] hover:border-[#EF4444] hover:bg-[#2A1818]'
                      : 'border-[#343E35] bg-[#1B221C] hover:border-[#C99A2E] hover:bg-[#232D24]'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border font-mono text-xs font-bold ${
                      hasWarning
                        ? 'border-[#7C2D2D] bg-[#2D1717] text-[#FCA5A5]'
                        : 'border-[#C99A2E]/60 bg-[#111512] text-[#C99A2E] group-hover:bg-[#C99A2E] group-hover:text-[#111512]'
                    }`}
                  >
                    {letter}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#F3F1EB]">
                        {choice.label}
                      </span>
                      {hasWarning && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#FCA5A5]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>Risiko Catatan</span>
                        </span>
                      )}
                    </div>

                    {choice.hint && (
                      <p className="font-mono text-[11px] leading-snug text-[#C99A2E]">
                        Dampak: {choice.hint}
                      </p>
                    )}

                    {(choice.addTraits?.length ||
                      choice.removeTraits?.length ||
                      choice.setSchoolTrack ||
                      choice.setAlternativeCareer) && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5 font-mono text-[10px]">
                        {choice.addTraits?.map((tr) => (
                          <span
                            key={tr}
                            className={`border px-1.5 py-0.5 ${
                              tr === 'Catatan Kepolisian' || tr === 'Cedera Kambuhan'
                                ? 'border-[#7C2D2D] bg-[#2B1515] text-[#FCA5A5]'
                                : 'border-[#3E5C42] bg-[#152418] text-[#86EFAC]'
                            }`}
                          >
                            +Trait: {tr}
                          </span>
                        ))}
                        {choice.removeTraits?.map((tr) => (
                          <span
                            key={tr}
                            className="border border-[#3E5C42] bg-[#152418] px-1.5 py-0.5 text-[#86EFAC]"
                          >
                            Sembuh: {tr}
                          </span>
                        ))}
                        {choice.setSchoolTrack && (
                          <span className="border border-[#C99A2E]/50 bg-[#251F11] px-1.5 py-0.5 text-[#FCD34D]">
                            Jalur SMA: {choice.setSchoolTrack === 'TARUNA_NUSANTARA' ? 'SMA Taruna (Akses Akademi)' : choice.setSchoolTrack === 'SMA_IPA' ? 'SMA IPA (Akademi jika Rapor >= 82)' : 'SMK/IPS (Tamtama/Bintara/S1)'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
