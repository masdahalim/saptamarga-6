import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Award,
  BookmarkCheck,
  Clock,
  Radio,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { formatIdr } from '../game/engine';
import { getMatraFullName } from '../game/ranks';
import { createInitialClock } from '../game/realtime';
import type {
  ActiveStampState,
  AncestorRecord,
  CharacterState,
  LogEntry,
  SimClockSpeed,
  SituationDispatch,
} from '../game/types';

interface LifeLogPanelProps {
  character: CharacterState;
  ancestors?: AncestorRecord[];
  activeDispatch?: SituationDispatch | null;
  activeStamp?: ActiveStampState | null;
  clockSpeed: SimClockSpeed;
  isAutoPaused?: boolean;
  onChangeClockSpeed?: (speed: SimClockSpeed) => void;
  onFastForwardAgenda?: () => void;
  onResolveEventChoice?: (choiceId: string) => void;
  onResolveDispatchChoice?: (choiceId: string) => void;
  onDismissDispatch?: () => void;
  onCloseDrawer?: () => void;
}

type LogFilter =
  | 'semua'
  | 'karier'
  | 'pendidikan'
  | 'keluarga'
  | 'finansial'
  | 'hukum'
  | 'arsip';

const CATEGORY_LABEL: Record<string, string> = {
  kehidupan: 'Kehidupan',
  pendidikan: 'Pendidikan',
  latihan: 'Latihan',
  karier: 'Karier TNI',
  operasi: 'Operasi',
  keluarga: 'Keluarga',
  aset: 'Aset & Keuangan',
  kriminal: 'Bawah Tanah',
  hukum: 'Hukum & Sidang',
  kesehatan: 'Kesehatan',
  penghargaan: 'Penghargaan',
};

const WARNING_TRAITS = new Set([
  'Catatan Kepolisian',
  'Cedera Kambuhan',
  'Catatan Keluarga Kelam',
  'PTDH',
  'DPO Negara',
  'Narapidana Seumur Hidup',
]);
const GOLD_TRAITS = new Set([
  'Veteran Seleksi',
  'Juara Lari',
  'Alumni SMA Taruna',
  'Tuntaskan Mimpi Ayah',
  'Lulusan S1',
  'Koneksi Mabes',
  'Darah Komando',
  'Pemimpin Junta',
  'Identitas Baru',
]);

const CHOICE_KEYS = ['A', 'B', 'C', 'D'];

export function LifeLogPanel({
  character,
  ancestors = [],
  activeDispatch = null,
  activeStamp = null,
  onResolveEventChoice,
  onResolveDispatchChoice,
  onDismissDispatch,
  onCloseDrawer,
}: LifeLogPanelProps) {
  const [filter, setFilter] = useState<LogFilter>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const pending = character.pendingEvent;
  const pendingTrial = character.pendingTrial;
  const traits = character.traits ?? [];
  const clock = character.simClock ?? createInitialClock(character.birthYear, character.age);

  const resolvedStamp: ActiveStampState | null = !character.alive
    ? { id: 'dead_stamp', label: 'GUGUR', tone: 'red', subtext: `Usia ${character.age} Thn` }
    : character.prisonState || pendingTrial
    ? {
        id: 'arrest_stamp',
        label: 'TERTANGKAP',
        tone: 'red',
        subtext: pendingTrial?.agency ?? 'Hukum',
      }
    : activeStamp;

  useEffect(() => {
    if ((pending || activeDispatch) && scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [pending?.id, activeDispatch?.id, pending, activeDispatch]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLogs: LogEntry[] = useMemo(() => {
    if (filter === 'arsip') return [];
    return character.logs.filter((entry) => {
      let categoryMatch = true;
      if (filter === 'karier') {
        categoryMatch =
          entry.category === 'karier' ||
          entry.category === 'operasi' ||
          entry.category === 'latihan' ||
          entry.category === 'penghargaan';
      } else if (filter === 'pendidikan') {
        categoryMatch = entry.category === 'pendidikan';
      } else if (filter === 'keluarga') {
        categoryMatch = entry.category === 'keluarga' || entry.category === 'kesehatan';
      } else if (filter === 'finansial') {
        categoryMatch = entry.category === 'aset';
      } else if (filter === 'hukum') {
        categoryMatch = entry.category === 'kriminal' || entry.category === 'hukum';
      }

      if (!categoryMatch) return false;
      if (!normalizedQuery) return true;
      return (
        entry.text.toLowerCase().includes(normalizedQuery) ||
        (entry.deltaSummary ?? '').toLowerCase().includes(normalizedQuery) ||
        String(entry.year).includes(normalizedQuery) ||
        (CATEGORY_LABEL[entry.category] ?? entry.category)
          .toLowerCase()
          .includes(normalizedQuery)
      );
    });
  }, [character.logs, filter, normalizedQuery]);

  // Group filtered logs by (year, age) so interleaved engine/clock entries never duplicate year headers
  const groupedByYear = useMemo(() => {
    const groups: { year: number; age: number; entries: LogEntry[] }[] = [];
    const byKey = new Map<string, { year: number; age: number; entries: LogEntry[] }>();
    for (const entry of filteredLogs) {
      const groupKey = `${entry.year}_${entry.age}`;
      const existing = byKey.get(groupKey);
      if (existing) {
        existing.entries.push(entry);
      } else {
        const nextGroup = { year: entry.year, age: entry.age, entries: [entry] };
        byKey.set(groupKey, nextGroup);
        groups.push(nextGroup);
      }
    }
    return groups;
  }, [filteredLogs]);

  const stampColors =
    resolvedStamp?.tone === 'green'
      ? 'border-[#166534] text-[#166534] bg-[#DCFCE7]/75'
      : resolvedStamp?.tone === 'red'
      ? 'border-[#991B1B] text-[#991B1B] bg-[#FEE2E2]/80'
      : 'border-[#92400E] text-[#92400E] bg-[#FEF3C7]/80';

  const pendingDeadline = pending?.deadlineDaysRemaining ?? 7;
  const dispatchDeadline = activeDispatch?.deadlineDaysRemaining ?? 7;

  return (
    <section className="relative flex h-full flex-col overflow-hidden rounded-lg border border-[#343E35] bg-[#EAE5D9] text-[#1C1C1A]">
      {/* Dossier Sheet Header */}
      <div className="relative border-b border-[#C6BFA9] bg-[#DFD8C6] px-4 py-3 sm:px-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold tracking-wide text-[#1C1C1A]">
              JURNAL KEHIDUPAN &amp; ARSIP PERSONEL
            </h2>
            <p className="text-xs text-[#4A5048]">
              {character.birthPlace} · {character.educationLevel} · Samapta {character.samaptaScore}/100
              {character.serviceInfractions > 0
                ? ` · Pelanggaran: ${character.serviceInfractions}`
                : ''}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <div className="shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-[#3E4A3E]">
              <div>Tahun {clock.year}</div>
              <div className="text-[10px] font-normal text-[#5A635A]">DOSSIER RESMI</div>
            </div>
            {onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Tutup Jurnal Kehidupan"
                title="Tutup Jurnal Kehidupan"
                className="inline-flex h-7 w-7 items-center justify-center rounded border border-[#B0A68E] bg-[#EAE5D9] text-[#1C1C1A] hover:bg-[#D1C8B2] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Animated Military Rubber Stamp Overlay */}
        {resolvedStamp && (
          <div
            key={resolvedStamp.id}
            data-testid="military-stamp"
            aria-live="polite"
            className={`animate-stamp-slam pointer-events-none absolute right-12 top-2.5 z-20 rounded border-[3px] border-double px-2.5 py-1 text-center font-display shadow-sm ${stampColors}`}
          >
            <div className="text-xs font-bold tracking-[0.14em] uppercase leading-none sm:text-sm">
              {resolvedStamp.label}
            </div>
            {resolvedStamp.subtext && (
              <div className="mt-0.5 font-mono text-[9px] font-bold tracking-wider uppercase">
                {resolvedStamp.subtext}
              </div>
            )}
          </div>
        )}

        {/* Permanent Traits / Flags Strip */}
        {traits.length > 0 && (
          <div
            data-testid="character-traits-strip"
            className="mt-2 flex flex-wrap items-center gap-1"
          >
            <span className="font-mono text-[10px] font-bold tracking-wide text-[#4F564F] uppercase">
              Trait:
            </span>
            {traits.map((tr) => {
              const isWarn = WARNING_TRAITS.has(tr);
              const isGold = GOLD_TRAITS.has(tr);
              return (
                <span
                  key={tr}
                  className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    isWarn
                      ? 'border-[#B91C1C]/60 bg-[#FEE2E2] text-[#991B1B]'
                      : isGold
                      ? 'border-[#9A741B]/70 bg-[#FEF3C7] text-[#78350F]'
                      : 'border-[#B0A895] bg-[#EAE4D3] text-[#2F3530]'
                  }`}
                >
                  {tr}
                </span>
              );
            })}
          </div>
        )}

        {/* Search Input + Filter Tabs */}
        <div className="mt-2.5 space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A635A]" />
            <input
              type="search"
              data-testid="journal-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari peristiwa, pangkat, operasi, atau tahun..."
              className="w-full rounded border border-[#B7AB90] bg-[#F5F1E6] py-1.5 pl-8 pr-3 text-xs text-[#1C1C1A] placeholder:text-[#6D756C] focus:border-[#1B2A1E] focus:outline-none"
            />
          </div>

          <div
            role="tablist"
            aria-label="Filter Kategori Jurnal"
            className="flex flex-wrap items-center gap-1 rounded border border-[#C6BFA9] bg-[#D2CAB6] p-1"
          >
            {(
              [
                { id: 'semua', label: 'Semua' },
                { id: 'karier', label: 'Karier & Pangkat' },
                { id: 'pendidikan', label: 'Pendidikan' },
                { id: 'keluarga', label: 'Keluarga' },
                { id: 'finansial', label: 'Finansial' },
                { id: 'hukum', label: 'Hukum' },
                { id: 'arsip', label: `Arsip Gen (${ancestors.length})` },
              ] as { id: LogFilter; label: string }[]
            ).map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-journal-filter={t.id}
                  onClick={() => setFilter(t.id)}
                  className={`rounded px-2 py-1 text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1C1C1A] text-[#D4AF37]'
                      : 'text-[#3F463F] hover:bg-[#C3B9A1]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Scrollable Chronicle Entries + Year Grouping + Inline Dispatch Fallback */}
      <div
        ref={scrollAreaRef}
        data-testid="life-log"
        className="dossier-scroll flex-1 space-y-3 overflow-y-auto p-4 pb-6 sm:p-5"
      >
        {/* Inline Pending Event Card */}
        {pending && character.alive && onResolveEventChoice && (
          <div
            key={pending.id}
            data-testid="telegram-dinas-card"
            className="animate-telegram-reveal rounded-md border-2 border-[#8D6E26] bg-[#F5F0E3] p-3.5 shadow-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#B7AB90] pb-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider text-[#78350F] uppercase">
                {pending.id === 'ev_jalan_pengabdian_lain' ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#B45309]" />
                ) : (
                  <BookmarkCheck className="h-3.5 w-3.5 text-[#78350F]" />
                )}
                <span>TELEGRAM DINAS · USIA {character.age}</span>
              </div>
              <span className="inline-flex items-center gap-1 rounded border border-[#9A741B]/60 bg-[#FEF3C7] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#78350F]">
                <Clock className="h-2.5 w-2.5" />
                Tenggat: {pendingDeadline} Hari
              </span>
            </div>
            <h3 className="mt-2 font-display text-sm font-bold text-[#1C1C1A]">{pending.title}</h3>
            <p className="mt-1 font-mono text-xs leading-relaxed text-[#2C312D]">
              {pending.prompt}
            </p>
            <div className="mt-2.5 space-y-1.5">
              {pending.choices.map((choice, idx) => {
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
                    className={`flex w-full items-start gap-2 rounded border p-2 text-left text-xs transition-colors cursor-pointer ${
                      hasWarning
                        ? 'border-[#991B1B]/60 bg-[#FEF2F2] hover:bg-[#FEE2E2]'
                        : 'border-[#B6AC96] bg-[#EAE4D4] hover:bg-[#DFD7C2]'
                    }`}
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#1C1C1A] font-mono text-[10px] font-bold text-[#EAE5D9]">
                      {letter}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 font-bold text-[#1C1C1A]">
                        <span>{choice.label}</span>
                        {hasWarning && <AlertTriangle className="h-3 w-3 shrink-0 text-[#991B1B]" />}
                      </div>
                      {choice.hint && (
                        <div className="font-mono text-[10px] text-[#6E5110]">{choice.hint}</div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Active Situation Dispatch */}
        {!pending && activeDispatch && character.alive && onResolveDispatchChoice && (
          <div
            key={activeDispatch.id}
            data-testid="telegram-dinas-card"
            className="animate-telegram-reveal rounded-md border-2 border-[#3E4F3D] bg-[#F4EFE2] p-3.5 shadow-sm"
          >
            <div className="flex items-center justify-between border-b border-dashed border-[#B7AB90] pb-1.5 font-mono text-[10px] font-bold text-[#1B4332]">
              <span className="inline-flex items-center gap-1">
                <Radio className="h-3.5 w-3.5" />
                TELEGRAM {activeDispatch.urgency} · {activeDispatch.code}
              </span>
              <div className="flex items-center gap-1.5">
                <span>Tenggat: {dispatchDeadline} Hari</span>
                {onDismissDispatch && (
                  <button
                    type="button"
                    onClick={onDismissDispatch}
                    className="rounded border border-[#B7AB90] p-0.5 hover:bg-[#DFD7C2] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
            <h3 className="mt-2 font-display text-sm font-bold text-[#1C1C1A]">
              {activeDispatch.title}
            </h3>
            <p className="mt-1 font-mono text-xs text-[#2C312D]">{activeDispatch.message}</p>
            <div className="mt-2 space-y-1.5">
              {activeDispatch.choices.map((choice, idx) => (
                <button
                  key={choice.id}
                  type="button"
                  data-dispatch-choice={choice.id}
                  onClick={() => onResolveDispatchChoice(choice.id)}
                  className="flex w-full items-start gap-2 rounded border border-[#B6AC96] bg-[#EAE4D4] p-2 text-left text-xs hover:bg-[#DFD7C2] cursor-pointer"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#1C1C1A] font-mono text-[10px] font-bold text-[#EAE5D9]">
                    {CHOICE_KEYS[idx] ?? idx + 1}
                  </span>
                  <div>
                    <div className="font-bold text-[#1C1C1A]">{choice.label}</div>
                    <div className="font-mono text-[10px] text-[#6E5110]">{choice.hint}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Generational Archive View */}
        {filter === 'arsip' ? (
          ancestors.length === 0 ? (
            <div className="rounded border border-[#C6BFA9] bg-[#DFD8C6] p-4 text-xs text-[#4A5048]">
              Belum ada arsip generasi sebelumnya. Arsip akan tercatat otomatis setelah karakter mewariskan dinasti kepada ahli waris.
            </div>
          ) : (
            <div className="space-y-3" data-testid="ancestor-archive-list">
              {ancestors.map((anc, ancIdx) => (
                <article
                  key={`${anc.generation}_${anc.fullName}_${ancIdx}`}
                  className="rounded border border-[#B7AB90] bg-[#F5F1E6] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#6E4D0E] uppercase">
                      <Archive className="h-3.5 w-3.5" />
                      Generasi ke-{anc.generation}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#3F463F]">
                      Usia Wafat {anc.ageAtDeath} Thn
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#1C1C1A]">
                    {anc.fullName}
                  </h3>
                  <div className="font-mono text-[11px] text-[#4A5048]">
                    Pangkat Puncak: {anc.peakRankName} · {getMatraFullName(anc.matra)} · Masa Dinas {anc.yearsServed} Thn
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                    <span className="font-mono font-semibold text-[#1B4332]">
                      Warisan: {formatIdr(anc.finalCashIdr)}
                    </span>
                    <span className="font-mono text-[10px] text-[#6E5110]">
                      {anc.medals.length} Tanda Jasa · {anc.causeOfDeath}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )
        ) : groupedByYear.length === 0 ? (
          <p className="text-xs text-[#5A635A]">
            Tidak ditemukan catatan yang cocok dengan filter atau kata kunci pencarian.
          </p>
        ) : (
          groupedByYear.map((group, groupIdx) => (
            <div
              key={`${group.year}_${group.age}_${groupIdx}`}
              data-journal-year={group.year}
              className="space-y-2"
            >
              {/* Year Grouping Sticky Header */}
              <div className="flex items-center justify-between border-b border-[#B7AB90] bg-[#DFD8C6] px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider text-[#3F463F] uppercase">
                <span>TAHUN {group.year}</span>
                <span>USIA {group.age} TAHUN</span>
              </div>

              <div className="space-y-2.5">
                {group.entries.map((entry, entryIdx) => {
                  const isMajor =
                    Boolean(entry.major) ||
                    entry.category === 'karier' ||
                    entry.category === 'operasi' ||
                    entry.category === 'penghargaan';

                  return (
                    <article
                      key={`${entry.id}_${entryIdx}`}
                      data-log-age={entry.age}
                      className={`rounded border px-3 py-2.5 ${
                        isMajor
                          ? 'border-[#8D6E26] bg-[#F5EFE0] shadow-xs'
                          : 'border-[#D1C9B6] bg-[#EFEADF]'
                      }`}
                    >
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-[#3E4A3E]">
                          {isMajor && <Award className="h-3 w-3 text-[#92400E]" />}
                          <span>{CATEGORY_LABEL[entry.category] ?? entry.category}</span>
                        </span>
                        {entry.deltaSummary && (
                          <span className="font-mono text-[10px] font-bold text-[#7C5B10]">
                            {entry.deltaSummary}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-xs leading-relaxed sm:text-[13px] ${
                          isMajor ? 'font-semibold text-[#1C1C1A]' : 'text-[#282D28]'
                        }`}
                      >
                        {entry.text}
                      </p>
                    </article>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
