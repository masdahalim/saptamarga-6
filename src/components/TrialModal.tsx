import { useState } from 'react';
import { Crosshair, Flame, Gavel, Scale, ShieldAlert, Siren, Skull } from 'lucide-react';
import { formatIdr } from '../game/engine';
import { LAWYER_FEE_BY_TIER } from '../game/shadow';
import type { AmbushActionId, CharacterState, TrialDefenseId } from '../game/types';

interface TrialModalProps {
  character: CharacterState;
  onResolveAmbush: (action: AmbushActionId) => void;
  onChooseDefense: (defense: TrialDefenseId) => void;
  onConfirmPrison: () => void;
  onDeathPenaltyAction: (action: 'request_clemency' | 'execute_verdict', lastWillText: string) => void;
}

export function TrialModal({
  character,
  onResolveAmbush,
  onChooseDefense,
  onConfirmPrison,
  onDeathPenaltyAction,
}: TrialModalProps) {
  const trial = character.pendingTrial;
  const [lastWill, setLastWill] = useState(
    'Anakku, jaga kehormatan marga dan jangan ulangi kesalahan kelam yang telah kutempuh.'
  );

  if (!trial || !character.alive) return null;

  const verdict = trial.verdict;
  const phase =
    trial.phase ??
    (verdict
      ? verdict.type === 'DEATH_PENALTY'
        ? verdict.clemencyRequested && verdict.clemencyGranted === false
          ? 'FIRING_SQUAD'
          : 'DEATH_ROW_CLEMENCY'
        : 'TRIAL'
      : 'TRIAL');

  const lawyerFee = LAWYER_FEE_BY_TIER[trial.crimeTier];
  const canAffordLawyer = character.cashIdr >= lawyerFee;
  const burnOddsPct = Math.round(
    Math.min(85, 25 + character.stats.intellect * 0.55)
  );
  const mahkamahLabel =
    trial.agency === 'POM TNI' ? 'Mahkamah Militer' : 'Pengadilan Tipikor / Negeri';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trial-modal-title"
      data-testid="trial-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#090B09]/92 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-xl space-y-4 rounded-lg border border-[#991B1B] bg-[#161313] p-5 text-[#F3F1EB] shadow-2xl sm:p-6">
        <div className="border-b border-[#3F2323] pb-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono font-bold text-[#F87171] uppercase">
            <span className="flex items-center gap-1.5">
              {phase === 'AMBUSH' ? (
                <Siren className="h-4 w-4" />
              ) : (
                <Gavel className="h-4 w-4" />
              )}
              <span>
                {phase === 'AMBUSH'
                  ? `Penyergapan (OTT) · ${trial.agency}`
                  : phase === 'FIRING_SQUAD'
                  ? `Eksekusi Regu Tembak · ${mahkamahLabel}`
                  : `${mahkamahLabel} · ${trial.agency}`}
              </span>
            </span>
            <span className="tabular-nums">Bukti Radar {trial.evidenceHeat}%</span>
          </div>
          <h2 id="trial-modal-title" className="mt-1 font-display text-2xl font-bold text-[#F3F1EB]">
            {phase === 'AMBUSH'
              ? `PENYERGAPAN DARURAT ${trial.agency.toUpperCase()}!`
              : phase === 'FIRING_SQUAD'
              ? 'EKSEKUSI REGU TEMBAK'
              : trial.chargeTitle}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#E5C7C7]">
            {phase === 'AMBUSH'
              ? `Tim taktis ${trial.agency} mengepung posisimu atas dugaan "${trial.chargeTitle}". Ambil keputusan dalam hitungan detik!`
              : trial.chargeSummary}
          </p>
        </div>

        {/* PHASE 0: LAYAR PENYERGAPAN (OTT) */}
        {phase === 'AMBUSH' && !verdict && (
          <div data-testid="ambush-screen" className="space-y-3">
            <div className="rounded border border-[#7C2D2D] bg-[#211313] p-3 text-xs text-[#FCA5A5]">
              Radar Intelijen mencapai 100% atau konspirasi terbongkar. Tentukan reaksi saat pintu markas didobrak petugas:
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                data-ambush-action="surrender"
                onClick={() => onResolveAmbush('surrender')}
                className="w-full rounded-md border border-[#C99A2E]/70 bg-[#1F1C14] p-3.5 text-left transition-colors hover:bg-[#2A261A] cursor-pointer"
              >
                <div className="text-sm font-bold text-[#F3F1EB]">Menyerah Kooperatif</div>
                <p className="mt-1 text-xs text-[#B2BBB0]">
                  Angkat tangan dan hadapi {mahkamahLabel} tanpa perlawanan bersenjata atau luka tembak.
                </p>
              </button>

              <button
                type="button"
                data-ambush-action="burn_evidence"
                onClick={() => onResolveAmbush('burn_evidence')}
                className="w-full rounded-md border border-[#49574A] bg-[#161D17] p-3.5 text-left transition-colors hover:border-[#C99A2E] cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-[#F3F1EB]">
                    <Flame className="h-4 w-4 text-[#F59E0B]" />
                    <span>Bakar Bukti (Uji Cerdas)</span>
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#C99A2E]">
                    Peluang {burnOddsPct}% (Cerdas {character.stats.intellect})
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#B2BBB0]">
                  Musnahkan server &amp; dokumen transaksi sebelum petugas masuk untuk menurunkan tingkat dakwaan di persidangan.
                </p>
              </button>

              <button
                type="button"
                data-ambush-action="resist_armed"
                onClick={() => onResolveAmbush('resist_armed')}
                className="w-full rounded-md border border-[#991B1B] bg-[#291414] p-3.5 text-left transition-colors hover:bg-[#3A1A1A] cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-[#FCA5A5]">
                    <Crosshair className="h-4 w-4" />
                    <span>Melawan Bersenjata</span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#F87171]">
                    Tewas di Tempat / Kabur Jadi Buronan
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#E5C7C7]">
                  Terobos kepungan dengan baku tembak! Berisiko tewas seketika, tertangkap luka berat, atau lolos sebagai Buronan DPO Negara.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* PHASE 1: MAHKAMAH MILITER / TIPIKOR */}
        {phase !== 'AMBUSH' && !verdict && (
          <div data-testid="mahkamah-trial-screen" className="space-y-3">
            {trial.ambushOutcomeNote && (
              <div className="rounded border border-[#49574A] bg-[#141A15] p-2.5 text-xs text-[#D6D3CB]">
                {trial.ambushOutcomeNote}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs font-semibold text-[#C99A2E]">
              <Scale className="h-4 w-4" />
              <span>Pilih Strategi Pembelaan di {mahkamahLabel}:</span>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                data-trial-defense="lawyer"
                disabled={!canAffordLawyer}
                onClick={() => onChooseDefense('lawyer')}
                className="w-full rounded-md border border-[#C99A2E]/70 bg-[#1F1C14] p-3.5 text-left transition-colors hover:bg-[#2A261A] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F3F1EB]">
                    Sewa Pengacara Elite
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#C99A2E]">
                    Biaya {formatIdr(lawyerFee)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#B2BBB0]">
                  Membantah pasal pemberatan menggunakan kas bersih agar vonis penjara dipangkas signifikan.
                </p>
              </button>

              <button
                type="button"
                data-trial-defense="whistleblower"
                onClick={() => onChooseDefense('whistleblower')}
                className="w-full rounded-md border border-[#92400E] bg-[#211912] p-3.5 text-left transition-colors hover:border-[#F59E0B] cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F3F1EB]">
                    Jadi Justice Collaborator
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#F59E0B]">
                    Potong Hukuman · Risiko Dibunuh di Sel!
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#B2BBB0]">
                  Bongkar seluruh sindikat &amp; rekan ke penyidik untuk pemotongan hukuman paling drastis, namun menempatkanmu sebagai target pembunuhan di dalam lapas!
                </p>
              </button>

              <button
                type="button"
                data-trial-defense="confess"
                onClick={() => onChooseDefense('confess')}
                className="w-full rounded-md border border-[#3E453E] bg-[#121613] p-3.5 text-left transition-colors hover:border-[#9CA69B] cursor-pointer"
              >
                <div className="text-sm font-bold text-[#F3F1EB]">
                  Akui Perbuatan di Hadapan Majelis
                </div>
                <p className="mt-1 text-xs text-[#B2BBB0]">
                  Menjalani vonis penuh sesuai tingkat pelanggaran tanpa biaya tambahan atau mengkhianati rekan.
                </p>
              </button>
            </div>
          </div>
        )}

        {/* PHASE 2C-1: 1 TAHUN PENGAJUAN GRASI TERAKHIR */}
        {verdict && verdict.type === 'DEATH_PENALTY' && phase !== 'FIRING_SQUAD' && (
          <div data-testid="death-row-clemency" className="space-y-4">
            <div className="rounded-md border border-[#B91C1C] bg-[#2D1212] p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#FCA5A5] uppercase">
                <Skull className="h-4 w-4" />
                <span>
                  Vonis Hukuman Mati · Masa Pengajuan Grasi ({verdict.clemencyYearsLeft ?? 1} Tahun Tersisa)
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#F3F1EB]">
                {verdict.summary}
              </p>
              <p className="mt-2 text-xs text-[#FCA5A5]">
                Majelis memberikan tenggat <strong>1 tahun terakhir</strong> untuk mengajukan permohonan Grasi kepada Presiden sebelum regu tembak dikerahkan.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                data-trial-action="request-clemency"
                onClick={() => onDeathPenaltyAction('request_clemency', lastWill)}
                className="flex-1 rounded-md bg-[#C99A2E] px-4 py-2.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
              >
                Ajukan Grasi Terakhir (1 Tahun)
              </button>
              <button
                type="button"
                data-trial-action="execute-verdict"
                onClick={() => onDeathPenaltyAction('execute_verdict', lastWill)}
                className="flex-1 rounded-md border border-[#991B1B] bg-[#291414] px-4 py-2.5 text-xs font-bold text-[#FCA5A5] hover:bg-[#3A1A1A] cursor-pointer"
              >
                Terima Vonis &amp; Tulis Wasiat
              </button>
            </div>
          </div>
        )}

        {/* PHASE 2C-2: LAYAR NARATIF EKSEKUSI REGU TEMBAK + SURAT WASIAT UNTUK ANAK */}
        {verdict && verdict.type === 'DEATH_PENALTY' && phase === 'FIRING_SQUAD' && (
          <div data-testid="firing-squad-screen" className="space-y-4">
            <div className="rounded-md border border-[#DC2626] bg-[#260E0E] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#FCA5A5] uppercase">
                <Skull className="h-4 w-4" />
                <span>Permohonan Grasi Ditolak · Regu Tembak Siaga</span>
              </div>
              <p className="text-xs leading-relaxed text-[#F3F1EB]">
                Pukul 04.30 dini hari di lapangan tembak isolasi, kabut tipis menyelimuti tiang eksekusi. Dua belas personel regu tembak telah mengambil posisi sepuluh langkah di hadapanmu. Sebelum penutup mata dipasang, komandan regu memberikan kesempatan terakhir menuliskan pesan untuk anakmu.
              </p>
              <p className="text-[11px] font-semibold text-[#F87171]">
                Aib ini akan dicatat di Buku Sejarah Dinasti dan generasi penerus mewarisi stigma "Catatan Keluarga Kelam".
              </p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#E5E3DC]">
                Surat Wasiat Terakhir untuk Anak &amp; Generasi Penerus:
                <textarea
                  rows={3}
                  data-testid="last-will-input"
                  value={lastWill}
                  onChange={(e) => setLastWill(e.target.value)}
                  className="mt-1.5 w-full rounded border border-[#5B2323] bg-[#0F0C0C] p-2.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                />
              </label>
            </div>

            <button
              type="button"
              data-trial-action="execute-verdict"
              onClick={() => onDeathPenaltyAction('execute_verdict', lastWill)}
              className="w-full rounded-md bg-[#991B1B] px-5 py-3 text-sm font-bold text-[#F3F1EB] hover:bg-[#B91C1C] cursor-pointer"
            >
              Kirim Surat Wasiat &amp; Hadapi Regu Tembak
            </button>
          </div>
        )}

        {/* PHASE 2A / 2B: FIXED PRISON TERM OR LIFE SENTENCE */}
        {verdict && verdict.type !== 'DEATH_PENALTY' && (
          <div data-testid="prison-verdict-box" className="space-y-4">
            <div className="rounded-md border border-[#92400E] bg-[#241911] p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#FCD34D] uppercase">
                <ShieldAlert className="h-4 w-4" />
                <span>
                  {verdict.type === 'LIFE_SENTENCE'
                    ? 'Vonis: Penjara Seumur Hidup (Sel Isolasi)'
                    : `Vonis: Penjara ${verdict.years} Tahun`}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#F3F1EB]">
                {verdict.summary}
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#FCA5A5]">
                {verdict.ptdhApplied && (
                  <li>Status TNI dicabut (PTDH — Pemberhentian Tidak Dengan Hormat).</li>
                )}
                {verdict.assetConfiscated && (
                  <li>Seluruh kas tunai, tabungan koperasi, dan properti/usaha DISITA NEGARA.</li>
                )}
                <li>Potret tahanan &amp; menu aktivitas sel otomatis aktif menggantikan Tab Aksi.</li>
              </ul>
            </div>

            <button
              type="button"
              data-trial-action="confirm-prison"
              onClick={onConfirmPrison}
              className="w-full rounded-md bg-[#C99A2E] px-5 py-3 text-sm font-bold text-[#111512] hover:bg-[#DFB244] cursor-pointer"
            >
              Masuk Lapas &amp; Jalani Hukuman
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
