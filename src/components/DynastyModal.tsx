import { Award, CheckCircle2, Download, Lock, Trophy, X } from 'lucide-react';
import { useState } from 'react';
import { formatIdr } from '../game/engine';
import { getMatraFullName, getRankDisplayName } from '../game/ranks';
import { buildDossierCardSummary, MEDAL_GALLERY_CATALOG } from '../game/retention';
import type { AncestorRecord, CharacterState, DossierCardSummary, HallOfFameEntry } from '../game/types';
import { RankInsignia } from './RankInsignia';

interface DynastyModalProps {
  ancestors: AncestorRecord[];
  hallOfFame: HallOfFameEntry[];
  activeCharacter?: CharacterState | null;
  initialTab?: 'silsilah' | 'hof' | 'medali';
  onClose: () => void;
}

function downloadDossierCardPng(summary: DossierCardSummary) {
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 460;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Military Dossier Dark Card Background
  ctx.fillStyle = '#111512';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer brass border
  ctx.strokeStyle = '#C99A2E';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  // Inner subtle grid line
  ctx.strokeStyle = '#2C352D';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

  // Top Header Strip
  ctx.fillStyle = '#19211A';
  ctx.fillRect(30, 30, canvas.width - 60, 88);

  ctx.fillStyle = '#C99A2E';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('TENTARA NASIONAL INDONESIA · ARSIP DINASTI SAPTAMARGA', 52, 62);

  ctx.fillStyle = '#F3F1EB';
  ctx.font = 'bold 28px serif';
  ctx.fillText(summary.fullName.toUpperCase(), 52, 100);

  ctx.fillStyle = '#C99A2E';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`GENERASI KE-${summary.generation}`, canvas.width - 52, 70);
  ctx.fillStyle = '#B2BBB0';
  ctx.font = '14px sans-serif';
  ctx.fillText(summary.matraName, canvas.width - 52, 98);
  ctx.textAlign = 'left';

  // Grid cells for key military metrics
  const drawStatBox = (x: number, y: number, w: number, h: number, label: string, val: string, valColor = '#F3F1EB') => {
    ctx.fillStyle = '#161C17';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2E3A2F';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = '#9CA69B';
    ctx.font = '12px sans-serif';
    ctx.fillText(label, x + 16, y + 26);

    ctx.fillStyle = valColor;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(val, x + 16, y + 58);
  };

  drawStatBox(52, 140, 336, 80, 'PANGKAT TERTINGGI', summary.peakRankName, '#C99A2E');
  drawStatBox(412, 140, 336, 80, 'JABATAN KOMANDO', summary.appointment.slice(0, 26));
  drawStatBox(52, 238, 216, 80, 'OPERASI TUNTAS', `${summary.missionsCompleted} Misi`, '#4ADE80');
  drawStatBox(292, 238, 216, 80, 'SATYA LENCANA', `${summary.medalsCount} Medali`, '#EAB308');
  drawStatBox(532, 238, 216, 80, 'MASA PENGABDIAN', `${summary.yearsServed} Tahun`);

  // Dynasty Wealth & Legacy Traits Footer Box
  ctx.fillStyle = '#161C17';
  ctx.fillRect(52, 336, 696, 82);
  ctx.strokeStyle = '#384639';
  ctx.strokeRect(52, 336, 696, 82);

  ctx.fillStyle = '#9CA69B';
  ctx.font = '12px sans-serif';
  ctx.fillText('TOTAL KEKAYAAN DINASTI', 68, 362);
  ctx.fillStyle = '#4ADE80';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(formatIdr(summary.dynastyWealthIdr), 68, 396);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9CA69B';
  ctx.font = '12px sans-serif';
  ctx.fillText('LEGACY TRAIT LANGKA', canvas.width - 68, 362);
  ctx.fillStyle = '#C99A2E';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(
    summary.legacyTraits.length > 0 ? summary.legacyTraits.join(' · ') : 'Belum Terbuka',
    canvas.width - 68,
    395
  );
  ctx.textAlign = 'left';

  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `kartu-arsip-${summary.fullName.toLowerCase().replace(/\s+/g, '-')}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function DynastyModal({
  ancestors,
  hallOfFame,
  activeCharacter,
  initialTab = 'silsilah',
  onClose,
}: DynastyModalProps) {
  const [tab, setTab] = useState<'silsilah' | 'hof' | 'medali'>(initialTab);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const totalMedals = ancestors.reduce((sum, a) => sum + a.medals.length, 0);
  const totalEstate = ancestors.reduce((sum, a) => sum + a.finalCashIdr, 0);
  const topAncestor = ancestors.reduce<AncestorRecord | null>(
    (best, cur) => (!best || cur.peakRankOrder > best.peakRankOrder ? cur : best),
    null
  );

  const sortedHof = [...hallOfFame].sort(
    (a, b) =>
      b.peakRankOrder - a.peakRankOrder ||
      b.medalsCount - a.medalsCount ||
      b.estateIdr - a.estateIdr
  );

  const collectedMedals = new Set<string>([
    ...(activeCharacter?.medals ?? []),
    ...ancestors.flatMap((a) => a.medals),
  ]);

  const dossierSummary: DossierCardSummary | null = activeCharacter
    ? buildDossierCardSummary(activeCharacter, ancestors)
    : topAncestor
    ? {
        fullName: topAncestor.fullName,
        generation: topAncestor.generation,
        matraName: getMatraFullName(topAncestor.matra),
        peakRankName: topAncestor.peakRankName,
        appointment: topAncestor.peakAppointment ?? 'Purnawirawan TNI',
        missionsCompleted: 0,
        medalsCount: collectedMedals.size,
        dynastyWealthIdr: totalEstate,
        legacyTraits: [],
        yearsServed: topAncestor.yearsServed,
      }
    : null;

  const handleDownloadCard = () => {
    if (!dossierSummary) return;
    downloadDossierCardPng(dossierSummary);
    setExportNotice('Kartu Arsip Prajurit (PNG) berhasil diunduh!');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dynasty-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#090B09]/85 p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg border border-[#3A453B] bg-[#161B17] text-[#F3F1EB] shadow-2xl">
        <div className="border-b border-[#2C352D] px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 id="dynasty-title" className="font-display text-2xl font-bold">
                ARSIP DINASTI, MEDALI &amp; HALL OF FAME
              </h2>
              <p className="text-xs text-[#9CA69B]">
                Silsilah keluarga, lemari Satya Lencana, kartu dossier prajurit, dan rekor terbaik
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Arsip"
              className="rounded border border-[#343E35] p-1.5 text-[#C8CFC6] hover:bg-[#222A23] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Tab Arsip Dinasti"
            className="mt-3 flex items-center gap-1 overflow-x-auto rounded-md border border-[#283129] bg-[#111512] p-1 sm:grid sm:grid-cols-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'silsilah'}
              onClick={() => setTab('silsilah')}
              className={`min-w-fit flex-1 rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === 'silsilah'
                  ? 'bg-[#C99A2E] text-[#111512]'
                  : 'text-[#9CA69B] hover:text-[#F3F1EB]'
              }`}
            >
              Silsilah ({ancestors.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'medali'}
              onClick={() => setTab('medali')}
              className={`min-w-fit flex-1 rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === 'medali'
                  ? 'bg-[#C99A2E] text-[#111512]'
                  : 'text-[#9CA69B] hover:text-[#F3F1EB]'
              }`}
            >
              Lemari Medali ({collectedMedals.size}/{MEDAL_GALLERY_CATALOG.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'hof'}
              onClick={() => setTab('hof')}
              className={`min-w-fit flex-1 rounded px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === 'hof'
                  ? 'bg-[#C99A2E] text-[#111512]'
                  : 'text-[#9CA69B] hover:text-[#F3F1EB]'
              }`}
            >
              Hall of Fame ({hallOfFame.length})
            </button>
          </div>
        </div>

        <div className="dossier-scroll flex-1 space-y-3 overflow-y-auto p-5">
          {tab === 'silsilah' ? (
            <>
              {ancestors.length > 0 && (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded border border-[#283129] bg-[#111512] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Generasi Tuntas</div>
                    <div className="font-mono text-sm font-bold tabular-nums text-[#F3F1EB]">
                      {ancestors.length} Gen
                    </div>
                  </div>
                  <div className="rounded border border-[#283129] bg-[#111512] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Pangkat Puncak</div>
                    <div className="truncate text-xs font-bold text-[#C99A2E]">
                      {topAncestor ? getRankDisplayName(topAncestor.peakRankOrder, topAncestor.matra) : 'Sipil'}
                    </div>
                  </div>
                  <div className="rounded border border-[#283129] bg-[#111512] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Total Satya Lencana</div>
                    <div className="font-mono text-sm font-bold tabular-nums text-[#F3F1EB]">
                      {totalMedals}
                    </div>
                  </div>
                  <div className="rounded border border-[#283129] bg-[#111512] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Akumulasi Harta</div>
                    <div className="font-mono text-xs font-bold tabular-nums text-[#4ADE80]">
                      {formatIdr(totalEstate)}
                    </div>
                  </div>
                </div>
              )}

              {ancestors.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#9CA69B]">
                  Belum ada catatan generasi terdahulu. Kamu sedang menulis sejarah
                  Generasi Pertama!
                </p>
              ) : (
                ancestors.map((anc, ancIdx) => (
                  <div
                    key={`${anc.generation}_${anc.fullName}_${ancIdx}`}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4 ${
                      anc.disgraced
                        ? 'border-[#7C2D2D] bg-[#1F1313]'
                        : 'border-[#2C352D] bg-[#111512]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <RankInsignia
                        rankOrder={anc.peakRankOrder}
                        matra={anc.matra}
                        size="sm"
                      />
                      <div>
                        <div className="text-xs text-[#C99A2E]">
                          Generasi ke-{anc.generation} · {getMatraFullName(anc.matra)}
                          {anc.disgraced && anc.verdictLabel ? (
                            <span className="text-[#F87171]"> · Aib Dinasti: {anc.verdictLabel}</span>
                          ) : null}
                        </div>
                        <h3 className="font-display text-lg font-bold">
                          {anc.fullName}
                        </h3>
                        <p className="text-xs text-[#B2BBB0]">
                          Pangkat Tertinggi: {anc.peakRankName} · {anc.yearsServed}{' '}
                          thn dinas · Wafat usia {anc.ageAtDeath} thn
                        </p>
                        {anc.disgraced && anc.scandalSummary && (
                          <p className="mt-1 text-xs text-[#FCA5A5]">
                            {anc.scandalSummary}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <div className="text-[#4ADE80]">
                        Warisan {formatIdr(anc.finalCashIdr)}
                      </div>
                      <div className="text-[#9CA69B]">
                        {anc.medals.length} Satya Lencana
                      </div>
                    </div>
                  </div>
                ))
              )}
            </>
          ) : tab === 'medali' ? (
            <div className="space-y-4">
              {/* Kartu Arsip Prajurit (Dossier Card Export) */}
              {dossierSummary && (
                <div
                  data-testid="dossier-card-preview"
                  className="rounded-lg border border-[#C99A2E]/60 bg-[#111512] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-[10px] font-bold tracking-wider text-[#C99A2E] uppercase">
                        Kartu Arsip Prajurit · Gen {dossierSummary.generation}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
                        {dossierSummary.fullName}
                      </h3>
                      <p className="text-xs text-[#B2BBB0]">
                        {dossierSummary.peakRankName} · {dossierSummary.matraName}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-export-dossier="true"
                      onClick={handleDownloadCard}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#C99A2E] px-3.5 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh Kartu Arsip (PNG)</span>
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs tabular-nums sm:grid-cols-4">
                    <div className="rounded border border-[#283129] bg-[#161B17] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Operasi</div>
                      <div className="font-bold text-[#4ADE80]">{dossierSummary.missionsCompleted} Misi</div>
                    </div>
                    <div className="rounded border border-[#283129] bg-[#161B17] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Medali</div>
                      <div className="font-bold text-[#EAB308]">{dossierSummary.medalsCount} Lencana</div>
                    </div>
                    <div className="rounded border border-[#283129] bg-[#161B17] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Dinas</div>
                      <div className="font-bold text-[#F3F1EB]">{dossierSummary.yearsServed} Thn</div>
                    </div>
                    <div className="rounded border border-[#283129] bg-[#161B17] p-2">
                      <div className="text-[10px] text-[#9CA69B]">Harta Dinasti</div>
                      <div className="truncate font-bold text-[#4ADE80]">
                        {formatIdr(dossierSummary.dynastyWealthIdr)}
                      </div>
                    </div>
                  </div>

                  {exportNotice && (
                    <p className="mt-2 text-xs font-medium text-[#4ADE80]">{exportNotice}</p>
                  )}
                </div>
              )}

              {/* Satya Lencana Gallery */}
              <div>
                <h3 className="mb-2.5 font-display text-sm font-semibold tracking-wide text-[#E5E3DC]">
                  LEMARI KOLEKSI SATYA LENCANA ({collectedMedals.size}/{MEDAL_GALLERY_CATALOG.length})
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {MEDAL_GALLERY_CATALOG.map((medal) => {
                    const earned = collectedMedals.has(medal.name);
                    return (
                      <div
                        key={medal.id}
                        data-medal-id={medal.id}
                        className={`rounded-md border p-3 ${
                          earned
                            ? 'border-[#C99A2E] bg-[#1D1C12]'
                            : 'border-[#283129] bg-[#111512] opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Award
                              className={`h-4 w-4 shrink-0 ${
                                earned ? 'text-[#EAB308]' : 'text-[#5C665B]'
                              }`}
                            />
                            <span className="text-xs font-bold text-[#F3F1EB]">{medal.name}</span>
                          </div>
                          {earned ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-[#697368]" />
                          )}
                        </div>
                        <div className="mt-1 font-mono text-[10px] text-[#C99A2E]">{medal.category}</div>
                        <p className="mt-0.5 text-[11px] text-[#B2BBB0]">{medal.howToEarn}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : sortedHof.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#9CA69B]">
              Belum ada prajurit tercatat di Hall of Fame lintas permainan. Tuntaskan masa bakti atau capai pangkat Bintang 4 untuk mengabadikan namamu.
            </div>
          ) : (
            sortedHof.map((entry, idx) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#2C352D] bg-[#111512] p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-[#3A453B] bg-[#171C18] font-mono text-xs font-bold text-[#C99A2E]">
                    #{idx + 1}
                  </div>
                  <RankInsignia
                    rankOrder={entry.peakRankOrder}
                    matra={entry.matra}
                    size="sm"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-[#C99A2E]">
                      {idx === 0 && <Trophy className="h-3.5 w-3.5 shrink-0" />}
                      <span>
                        Gen {entry.generation} · {getMatraFullName(entry.matra)} · Tahun {entry.recordedYear}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#F3F1EB]">
                      {entry.fullName}
                    </h3>
                    <p className="text-xs text-[#B2BBB0]">
                      {entry.peakRankName} · {entry.yearsServed} thn dinas · Usia {entry.ageAtDeath} thn
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono text-xs tabular-nums">
                  <div className="flex items-center justify-end gap-1 text-[#EAB308]">
                    <Award className="h-3.5 w-3.5" />
                    <span>{entry.medalsCount} Lencana</span>
                  </div>
                  <div className="text-[#4ADE80]">{formatIdr(entry.estateIdr)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
