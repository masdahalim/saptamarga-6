import { useState } from 'react';
import {
  AlertTriangle,
  Crown,
  EyeOff,
  Flame,
  Lock,
  Radio,
  RefreshCw,
  ShieldAlert,
  Swords,
  UserCheck,
  Users,
} from 'lucide-react';
import { formatIdr } from '../game/engine';
import {
  canAccessTerrorTier,
  checkCoupEligibility,
  computeCoupSuccessProbability,
  COUP_CASH_THRESHOLD_IDR,
  COUP_MIN_ELITE_LOYALISTS,
  COUP_STAGES,
  getHeatStatusInfo,
  getMinimumHeatFloor,
  getSyndicateAnnualUpkeep,
  isLaunderingEligibleAsset,
  LAWYER_FEE_BY_TIER,
  SURNAME_CHANGE_FEE_IDR,
  type PrisonActivityId,
} from '../game/shadow';
import type { CharacterState } from '../game/types';

interface ShadowPanelProps {
  character: CharacterState;
  onRunBuzzer: (target: 'opini_publik' | string) => void;
  onRunCorruption: () => void;
  onExpandSyndicate: () => void;
  onPaySyndicate: () => void;
  onRunSyndicateOp: () => void;
  onBuildTerrorCell: () => void;
  onRunSabotage: () => void;
  onRecruitLoyalist: () => void;
  onExecuteCoup: (chosenChoiceIds: string[]) => void;
  onLaunderMoney?: (assetId: string, amountIdr: number) => void;
  onPrisonActivity: (activity: PrisonActivityId) => void;
  onChangeSurname: (newSurname: string) => void;
  onInheritUnderground: () => void;
  onOpenAssets: () => void;
}

export function ShadowPanel({
  character,
  onRunBuzzer,
  onRunCorruption,
  onExpandSyndicate,
  onPaySyndicate,
  onRunSyndicateOp,
  onBuildTerrorCell,
  onRunSabotage,
  onRecruitLoyalist,
  onExecuteCoup,
  onLaunderMoney,
  onPrisonActivity,
  onChangeSurname,
  onInheritUnderground,
  onOpenAssets,
}: ShadowPanelProps) {
  const rivals = character.rivals ?? [];
  const [buzzerTarget, setBuzzerTarget] = useState<string>('opini_publik');
  const [newSurnameInput, setNewSurnameInput] = useState<string>('');
  const [coupModalOpen, setCoupModalOpen] = useState(false);
  const [coupStageIdx, setCoupStageIdx] = useState<0 | 1 | 2>(0);
  const [coupChoices, setCoupChoices] = useState<string[]>([]);
  const [selectedLaunderAssetId, setSelectedLaunderAssetId] = useState<string>('');
  const [launderAmountIdr, setLaunderAmountIdr] = useState<number>(60_000_000);

  const heatInfo = getHeatStatusInfo(character);
  const heatFloor = getMinimumHeatFloor(character);
  const dirtyCash = character.dirtyCashIdr ?? 0;
  const eligibleLaunderAssets = character.assets.filter(isLaunderingEligibleAsset);
  const activeLaunderAsset =
    eligibleLaunderAssets.find((a) => a.id === selectedLaunderAssetId) ??
    eligibleLaunderAssets[0] ??
    null;

  const prison = character.prisonState ?? null;
  const traits = character.traits ?? [];
  const hasDarkStigma = traits.includes('Catatan Keluarga Kelam');
  const hasInheritedNetwork = (character.inheritedUndergroundLevel ?? 0) > 0;
  const syndicateSize = character.syndicateSize ?? 0;
  const syndicateLoyalty = character.syndicateLoyalty ?? 70;
  const syndicateUpkeep = getSyndicateAnnualUpkeep(character);
  const terrorUnlocked = canAccessTerrorTier(character);
  const terrorCells = character.terrorCellsCount ?? 0;
  const loyalists = character.eliteLoyalists ?? 0;
  const coupElig = checkCoupEligibility(character);

  const heatBarColor =
    heatInfo.heat >= 80
      ? 'bg-[#EF4444]'
      : heatInfo.heat >= 50
      ? 'bg-[#F59E0B]'
      : 'bg-[#C99A2E]';

  const handleOpenCoupSequence = () => {
    setCoupChoices([]);
    setCoupStageIdx(0);
    setCoupModalOpen(true);
  };

  const handlePickCoupChoice = (choiceId: string) => {
    const nextChoices = [...coupChoices, choiceId];
    if (coupStageIdx < 2) {
      setCoupChoices(nextChoices);
      setCoupStageIdx((prev) => (prev + 1) as 0 | 1 | 2);
    } else {
      setCoupModalOpen(false);
      onExecuteCoup(nextChoices);
    }
  };

  return (
    <div className="space-y-5">
      {/* Radar Intelijen (0% - 100%) */}
      <section
        data-testid="radar-intelijen-card"
        className={`rounded-lg border p-4 ${
          heatInfo.ottImminent
            ? 'border-[#991B1B] bg-[#211313]'
            : heatInfo.bankMonitored
            ? 'border-[#B45309] bg-[#1F1A12]'
            : 'border-[#343E35] bg-[#161B17]'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#C99A2E] uppercase">
              <Radio className="h-4 w-4 shrink-0" />
              <span>Radar Intelijen (0% - 100%)</span>
            </div>
            <h2 className="mt-0.5 font-display text-xl font-bold text-[#F3F1EB]">
              TAB BAYANGAN · JALUR BAWAH TANAH
            </h2>
            <p className="mt-0.5 text-xs text-[#B2BBB0]">
              Status Radar: <span className="font-semibold text-[#F3F1EB]">{heatInfo.tierLabel}</span>
              {heatFloor >= 65 && (
                <span className="ml-2 font-mono text-[11px] text-[#FCA5A5]">
                  (Terkunci Min. 65% · Sel Aktif)
                </span>
              )}
            </p>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-[11px] text-[#9CA69B]">Level Heat</div>
            <div
              data-testid="radar-heat-value"
              className={`text-2xl font-bold ${
                heatInfo.heat >= 80
                  ? 'text-[#EF4444]'
                  : heatInfo.heat >= 50
                  ? 'text-[#F59E0B]'
                  : 'text-[#C99A2E]'
              }`}
            >
              {heatInfo.heat}%
            </div>
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#242B25]">
          <div
            className={`h-full transition-all duration-300 ${heatBarColor}`}
            style={{ width: `${heatInfo.heat}%` }}
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-[#9CA69B]">
          <span>0% Aman</span>
          <span>50% Rekening Diawasi &amp; Pangkat Beku</span>
          <span>100% OTT (POM / Densus 88 / KPK)</span>
        </div>

        {/* Dana Gelap vs Kas Bersih Summary */}
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded border border-[#2C352D] bg-[#111512] p-2.5">
            <div className="text-[11px] text-[#9CA69B]">Dana Gelap (Belum Dicuci)</div>
            <div
              data-testid="shadow-dirty-cash"
              className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#F59E0B]"
            >
              {formatIdr(dirtyCash)}
            </div>
          </div>
          <div className="rounded border border-[#2C352D] bg-[#111512] p-2.5">
            <div className="text-[11px] text-[#9CA69B]">Kas Bersih Legal</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#4ADE80]">
              {formatIdr(character.cashIdr)}
            </div>
          </div>
        </div>

        {heatInfo.bankMonitored && !prison && (
          <div
            data-testid="heat-freeze-warning"
            className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded border border-[#92400E] bg-[#251C10] p-3 text-xs text-[#FCD34D]"
          >
            <span>
              <strong>PERINGATAN 50%+:</strong> Akun bank diawasi PPATK &amp; promosi pangkat dibekukan. Cuci Dana Gelap lewat bisnis legal di bawah atau Tab Aset untuk menurunkan Heat.
            </span>
          </div>
        )}
      </section>

      {/* Pencucian Uang (Money Laundering) directly in Tab Bayangan */}
      {!prison && onLaunderMoney && (
        <section
          data-testid="shadow-money-laundering"
          className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#C99A2E] uppercase">
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Pencucian Uang (Money Laundering)</span>
              </div>
              <p className="mt-1 text-xs text-[#B2BBB0]">
                Ubah <strong>Dana Gelap</strong> menjadi <strong>Kas Bersih</strong> menggunakan bisnis legal yang dimiliki di Tab Aset sekaligus menurunkan Radar Intelijen (maks. 3x/thn).
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#9CA69B]">
              Batas Aman: {character.launderCountThisYear ?? 0}/3 thn ini
            </span>
          </div>

          {eligibleLaunderAssets.length === 0 ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded border border-[#3B331E] bg-[#151510] p-3">
              <p className="text-xs text-[#FCA5A5]">
                Belum memiliki bisnis legal di Tab Aset. Beli <strong>Usaha Kuliner &amp; Waralaba Mikro</strong> atau <strong>Kebun/Apartemen Produktif</strong> terlebih dahulu.
              </p>
              <button
                type="button"
                onClick={onOpenAssets}
                className="rounded bg-[#C99A2E] px-3 py-1.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] whitespace-nowrap cursor-pointer"
              >
                Beli Bisnis di Tab Aset
              </button>
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
              <label className="flex-1 text-[11px] text-[#9CA69B]">
                Bisnis Legal (Tab Aset):
                <select
                  value={activeLaunderAsset?.id ?? ''}
                  onChange={(e) => setSelectedLaunderAssetId(e.target.value)}
                  className="mt-1 w-full rounded border border-[#364137] bg-[#111512] px-2.5 py-2 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  {eligibleLaunderAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.category === 'usaha' ? 'Potongan 15%' : 'Potongan 22%'})
                    </option>
                  ))}
                </select>
              </label>

              <label className="w-full text-[11px] text-[#9CA69B] sm:w-44">
                Nominal Pencucian:
                <select
                  value={launderAmountIdr}
                  onChange={(e) => setLaunderAmountIdr(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-[#364137] bg-[#111512] px-2.5 py-2 font-mono text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                >
                  <option value={25_000_000}>Rp 25.000.000</option>
                  <option value={60_000_000}>Rp 60.000.000</option>
                  <option value={150_000_000}>Rp 150.000.000</option>
                </select>
              </label>

              <button
                type="button"
                data-shadow-action="launder-money"
                disabled={
                  !activeLaunderAsset ||
                  (heatInfo.heat <= 0 && dirtyCash <= 0) ||
                  (dirtyCash <= 0 && character.cashIdr < launderAmountIdr) ||
                  (character.launderCountThisYear ?? 0) >= 3
                }
                onClick={() => activeLaunderAsset && onLaunderMoney(activeLaunderAsset.id, launderAmountIdr)}
                className="rounded-md bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                Cuci Dana Gelap
              </button>
            </div>
          )}
        </section>
      )}

      {/* Pemimpin Junta Banner */}
      {character.isJuntaLeader && (
        <div
          data-testid="junta-leader-banner"
          className="rounded-lg border border-[#C99A2E] bg-[#221F12] p-4"
        >
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#C99A2E] uppercase">
            <Crown className="h-4 w-4 shrink-0" />
            <span>Kekuasaan Tertinggi Negara</span>
          </div>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F3F1EB]">
            PEMIMPIN JUNTA MILITER AKTIF
          </h3>
          <p className="mt-1 text-xs text-[#D6D3CB]">
            Kudeta 3 babak berhasil menumbangkan tatanan lama. Kamu memegang kendali penuh aparat negara dan menerima kas kekuasaan tahunan.
          </p>
        </div>
      )}

      {/* Prison Block View when Incarcerated */}
      {prison && (
        <section
          data-testid="prison-cell-panel"
          className="space-y-4 rounded-lg border border-[#991B1B] bg-[#1E1414] p-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-bold text-[#F87171] uppercase">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Status Narapidana · Blok Tahanan</span>
              </div>
              <h3 className="mt-0.5 font-display text-xl font-bold text-[#F3F1EB]">
                {prison.facilityName}
              </h3>
              <p className="mt-1 text-xs text-[#E5C7C7]">
                {prison.isLifeSentence
                  ? 'Vonis Penjara Seumur Hidup di Sel Isolasi. Seluruh aset telah disita negara.'
                  : `Menjalani sisa hukuman ${prison.yearsRemaining} tahun dari total ${prison.totalSentenceYears} tahun vonis.`}
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-[11px] text-[#FCA5A5]">Jaringan Napi</div>
              <div className="text-lg font-bold text-[#F3F1EB]">
                Level {prison.inmateNetworkLevel}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              data-prison-action="cell_workout"
              disabled={!character.alive}
              onClick={() => onPrisonActivity('cell_workout')}
              className="flex flex-col items-start gap-1 rounded border border-[#49574A] bg-[#161B17] p-3 text-left hover:border-[#C99A2E] disabled:opacity-40 cursor-pointer"
            >
              <span className="text-xs font-bold text-[#F3F1EB]">Olahraga Sel</span>
              <span className="text-[11px] text-[#B2BBB0]">
                Jaga kebugaran fisik di halaman blok sel (+5 Fisik, +3 Kesehatan, +2 Mental).
              </span>
            </button>

            <button
              type="button"
              data-prison-action="inmate_network"
              disabled={!character.alive}
              onClick={() => onPrisonActivity('inmate_network')}
              className="flex flex-col items-start gap-1 rounded border border-[#49574A] bg-[#161B17] p-3 text-left hover:border-[#C99A2E] disabled:opacity-40 cursor-pointer"
            >
              <span className="text-xs font-bold text-[#F3F1EB]">Bangun Koneksi Napi</span>
              <span className="text-[11px] text-[#B2BBB0]">
                Tambah koneksi kartel &amp; loyalis untuk saat bebas nanti (+3 Mental).
              </span>
            </button>

            <button
              type="button"
              data-prison-action="request_remission"
              disabled={!character.alive || prison.isLifeSentence || prison.remissionRequestedThisYear}
              onClick={() => onPrisonActivity('request_remission')}
              className="flex flex-col items-start gap-1 rounded border border-[#49574A] bg-[#161B17] p-3 text-left hover:border-[#C99A2E] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <span className="text-xs font-bold text-[#F3F1EB]">
                {prison.remissionRequestedThisYear ? 'Remisi Diajukan Thn Ini' : 'Ajukan Remisi'}
              </span>
              <span className="text-[11px] text-[#B2BBB0]">
                {prison.isLifeSentence
                  ? 'Tertutup untuk vonis Seumur Hidup.'
                  : 'Peluang potong 1–2 tahun masa hukuman (1x/thn).'}
              </span>
            </button>

            <button
              type="button"
              data-prison-action="attempt_escape"
              disabled={!character.alive}
              onClick={() => onPrisonActivity('attempt_escape')}
              className="flex flex-col items-start gap-1 rounded border border-[#991B1B] bg-[#291515] p-3 text-left hover:bg-[#381B1B] disabled:opacity-40 cursor-pointer"
            >
              <span className="text-xs font-bold text-[#FCA5A5]">Rencanakan Kabur!</span>
              <span className="text-[11px] text-[#E5C7C7]">
                Risiko tinggi tewas ditembak sipir! Jika berhasil menjadi DPO Negara.
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Dynasty Stigma Recovery & Underground Inheritance */}
      {!prison && (hasDarkStigma || hasInheritedNetwork) && (
        <section
          data-testid="dynasty-stigma-actions"
          className="space-y-3 rounded-lg border border-[#7C2D2D] bg-[#1E1414] p-4"
        >
          <div>
            <div className="text-xs font-bold tracking-wide text-[#F87171] uppercase">
              Warisan Kelam Generasi Sebelumnya
            </div>
            <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
              {hasDarkStigma ? 'STIGMA "CATATAN KELUARGA KELAM"' : 'KONEKSI BAWAH TANAH KELUARGA'}
            </h3>
            <p className="mt-1 text-xs text-[#E5C7C7]">
              {hasDarkStigma
                ? 'Namamu otomatis gugur di tahap Litpers jika mendaftar TNI. Pilih jalur bisnis sipil, Ganti Marga Identitas untuk memulihkan nama bersih, atau warisi jaringan bawah tanah orang tuamu.'
                : 'Orang tuamu mewariskan kontak jaringan gelap yang dapat diaktifkan mulai usia 17 tahun.'}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {hasDarkStigma && (
              <div className="space-y-2 rounded border border-[#49574A] bg-[#141915] p-3">
                <div className="text-xs font-bold text-[#F3F1EB]">
                  Ganti Marga Identitas ({formatIdr(SURNAME_CHANGE_FEE_IDR)})
                </div>
                <p className="text-[11px] text-[#B2BBB0]">
                  Ubah marga keluarga secara hukum (usia 17+) untuk menghapus stigma Litpers &amp; membuka kembali gerbang seleksi TNI.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSurnameInput}
                    onChange={(e) => setNewSurnameInput(e.target.value)}
                    placeholder="Marga baru (mis. Kartawijaya)"
                    aria-label="Nama Marga Baru"
                    className="min-w-0 flex-1 rounded border border-[#364137] bg-[#0F1310] px-2.5 py-1.5 text-xs text-[#F3F1EB] placeholder-[#6B756A] focus:border-[#C99A2E] focus:outline-none"
                  />
                  <button
                    type="button"
                    data-action="change-surname"
                    disabled={character.age < 17 || character.cashIdr < SURNAME_CHANGE_FEE_IDR}
                    onClick={() => {
                      onChangeSurname(newSurnameInput);
                      setNewSurnameInput('');
                    }}
                    className="rounded bg-[#C99A2E] px-3 py-1.5 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    Ganti Marga
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col justify-between gap-2 rounded border border-[#7C2D2D] bg-[#161212] p-3">
              <div>
                <div className="text-xs font-bold text-[#FCA5A5]">
                  Warisi Jaringan Bawah Tanah
                </div>
                <p className="mt-0.5 text-[11px] text-[#B2BBB0]">
                  Aktifkan sindikat warisan orang tua (Skala {Math.max(2, Math.min(4, character.inheritedUndergroundLevel ?? 1))}/5), loyalis elite, serta modal gelap awal.
                </p>
              </div>
              <button
                type="button"
                data-action="inherit-underground"
                disabled={character.age < 17 || Boolean(character.syndicateJoined)}
                onClick={onInheritUnderground}
                className="w-full rounded border border-[#991B1B] bg-[#2D1717] px-3 py-2 text-xs font-bold text-[#FCA5A5] hover:bg-[#3F1F1F] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                {character.syndicateJoined
                  ? 'Jaringan Warisan Sudah Aktif'
                  : character.age < 17
                  ? 'Terbuka Usia 17 Thn'
                  : 'Ambil Alih Jaringan Orang Tua'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 4 Tiers of Underground Operations (Hidden when Incarcerated) */}
      {!prison && (
        <div className="space-y-4">
          {/* TIER 1: BUZZER & KORUPSI */}
          <section className="space-y-3 rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-bold text-[#C99A2E] uppercase">
                  Tier 1 · Operasi Siber &amp; Korupsi
                </div>
                <h3 className="font-display text-base font-bold text-[#F3F1EB]">
                  OPERASI BUZZER SIBER &amp; KORUPSI / BEKING PROYEK
                </h3>
              </div>
              <span className="font-mono text-[11px] text-[#9CA69B]">
                Biaya Pengacara OTT: {formatIdr(LAWYER_FEE_BY_TIER[1])}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded border border-[#283129] bg-[#111512] p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#F3F1EB]">
                  <EyeOff className="h-3.5 w-3.5 text-[#C99A2E]" />
                  <span>Operasi Buzzer Siber</span>
                </div>
                <p className="text-[11px] text-[#B2BBB0]">
                  Jatuhkan reputasi rival atau jalankan kontrak politik (+Dana Gelap, +Heat 11–15%).
                </p>
                <label className="block text-[11px] text-[#9CA69B]">
                  Target Operasi:
                  <select
                    value={buzzerTarget}
                    onChange={(e) => setBuzzerTarget(e.target.value)}
                    className="mt-1 w-full rounded border border-[#364137] bg-[#161B17] px-2.5 py-1.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
                  >
                    <option value="opini_publik">Kontrak Politik &amp; Opini Publik (+8 Rep)</option>
                    {rivals.map((r) => (
                      <option key={r.id} value={r.id}>
                        Serang Rival: {r.name} (Samapta {r.samaptaScore})
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  data-crime="buzzer"
                  disabled={!character.alive || character.age < 17 || character.cashIdr < 3_000_000}
                  onClick={() => onRunBuzzer(buzzerTarget)}
                  className="w-full rounded bg-[#2A332B] px-3 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#384539] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Jalankan Buzzer (Modal Rp 3 Jt)
                </button>
              </div>

              <div className="flex flex-col justify-between gap-2 rounded border border-[#283129] bg-[#111512] p-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#F3F1EB]">
                    <Flame className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Korupsi &amp; Beking Proyek</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#B2BBB0]">
                    Terima setoran proyek fiktif &amp; beking tambang (+Rp 40–150 Jt Dana Gelap sesuai pangkat, +Heat 19–25%).
                  </p>
                </div>
                <button
                  type="button"
                  data-crime="corruption"
                  disabled={!character.alive || character.age < 18}
                  onClick={onRunCorruption}
                  className="w-full rounded border border-[#92400E] bg-[#2D1F10] px-3 py-2 text-xs font-bold text-[#FCD34D] hover:bg-[#3E2A14] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  {character.age < 18 ? 'Terbuka Usia 18 Thn' : 'Ambil Setoran Dana Gelap'}
                </button>
              </div>
            </div>
          </section>

          {/* TIER 2: KARTEL / SINDIKAT BERSENJATA */}
          <section className="space-y-3 rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-bold text-[#F59E0B] uppercase">
                  Tier 2 · Manajemen Loyalitas Anak Buah
                </div>
                <h3 className="font-display text-base font-bold text-[#F3F1EB]">
                  BENTUK KARTEL / SINDIKAT BERSENJATA
                </h3>
              </div>
              <div className="font-mono text-xs tabular-nums text-[#E5E3DC]">
                Skala: {syndicateSize}/5 · Loyalitas:{' '}
                <span className={syndicateLoyalty < 40 ? 'text-[#F87171]' : 'text-[#4ADE80]'}>
                  {syndicateSize > 0 ? `${syndicateLoyalty}%` : 'Belum Ada'}
                </span>
              </div>
            </div>

            {syndicateSize > 0 && syndicateLoyalty < 40 && (
              <div className="flex items-start gap-2 rounded border border-[#7C2D2D] bg-[#261414] p-2.5 text-xs text-[#FCA5A5]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  PERINGATAN LOYALITAS &lt; 40%! Anak buah berisiko tinggi berkhianat dan melapor ke aparat jika tidak segera dibayar.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                data-crime="expand-syndicate"
                disabled={!character.alive || character.age < 18 || syndicateSize >= 5}
                onClick={onExpandSyndicate}
                className="flex flex-col items-start gap-1 rounded border border-[#3A453B] bg-[#111512] p-3 text-left hover:border-[#C99A2E] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#F3F1EB]">
                  <Users className="h-3.5 w-3.5 text-[#C99A2E]" />
                  <span>{syndicateSize === 0 ? 'Bentuk Kartel / Sindikat' : `Perluas Kartel (${syndicateSize}/5)`}</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#C99A2E]">
                  Modal {formatIdr(20_000_000 + syndicateSize * 25_000_000)}
                </span>
              </button>

              <button
                type="button"
                data-crime="pay-syndicate"
                disabled={!character.alive || syndicateSize === 0 || character.cashIdr < syndicateUpkeep}
                onClick={onPaySyndicate}
                className="flex flex-col items-start gap-1 rounded border border-[#3A453B] bg-[#111512] p-3 text-left hover:border-[#4ADE80] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <span className="text-xs font-bold text-[#F3F1EB]">
                  Bayar Upah Anak Buah
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#4ADE80]">
                  {syndicateSize > 0
                    ? `${formatIdr(syndicateUpkeep)} (+25% Loyalitas)`
                    : 'Butuh Sindikat Aktif'}
                </span>
              </button>

              <button
                type="button"
                data-crime="syndicate-op"
                disabled={!character.alive || syndicateSize === 0}
                onClick={onRunSyndicateOp}
                className="flex flex-col items-start gap-1 rounded border border-[#92400E] bg-[#241A10] p-3 text-left hover:bg-[#322414] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <span className="text-xs font-bold text-[#FCD34D]">Operasi Penyelundupan</span>
                <span className="text-[11px] text-[#E5C7C7]">
                  Imbalan Dana Gelap (+Rp 75–400 Jt), Heat tinggi &amp; -6% Loyalitas.
                </span>
              </button>
            </div>
          </section>

          {/* TIER 3: SEL BAWAH TANAH / SEPARATIS */}
          <section
            className={`space-y-3 rounded-lg border p-4 ${
              terrorUnlocked
                ? 'border-[#7C2D2D] bg-[#1B1313]'
                : 'border-[#283129] bg-[#141815] opacity-85'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-bold text-[#EF4444] uppercase">
                  Tier 3 · Kontak Tembak Pasukan Khusus
                </div>
                <h3 className="font-display text-base font-bold text-[#F3F1EB]">
                  SEL BAWAH TANAH / SEPARATIS
                </h3>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#FCA5A5]">
                Sel Aktif: {terrorCells}
              </span>
            </div>

            {!terrorUnlocked ? (
              <p className="text-xs text-[#9CA69B]">
                Terkunci — Terbuka jika <strong>Mental &lt; 25</strong> (saat ini {character.stats.mental}) atau berstatus <strong>PTDH</strong>. Mengaktifkan sel akan mengunci Radar Intelijen minimal 65%!
              </p>
            ) : (
              <>
                <p className="text-xs text-[#E5C7C7]">
                  Sel aktif mengunci <strong>Radar Intelijen minimal 65%</strong>. Aksi sabotase memicu <strong>kontak tembak langsung dengan Pasukan Khusus / Densus 88</strong>!
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    data-crime="build-terror-cell"
                    disabled={!character.alive}
                    onClick={onBuildTerrorCell}
                    className="rounded border border-[#7C2D2D] bg-[#140E0E] px-3 py-2.5 text-left text-xs hover:bg-[#241515] cursor-pointer"
                  >
                    <div className="font-bold text-[#F3F1EB]">
                      Bangun Sel Rahasia ({formatIdr(35_000_000 + terrorCells * 30_000_000)})
                    </div>
                    <div className="text-[11px] text-[#FCA5A5]">
                      Kunci Radar Intelijen min. 65% (+20% Heat).
                    </div>
                  </button>
                  <button
                    type="button"
                    data-crime="sabotage"
                    disabled={!character.alive || terrorCells === 0}
                    onClick={onRunSabotage}
                    className="rounded border border-[#B91C1C] bg-[#2D1313] px-3 py-2.5 text-left text-xs hover:bg-[#421919] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                  >
                    <div className="font-bold text-[#FCA5A5]">Eksekusi Aksi Sabotase</div>
                    <div className="text-[11px] text-[#E5C7C7]">
                      Dana Gelap besar &amp; risiko kontak tembak Pasukan Khusus!
                    </div>
                  </button>
                </div>
              </>
            )}
          </section>

          {/* TIER 4: KONSPIRASI MAKAR & KUDETA */}
          <section className="space-y-3 rounded-lg border border-[#5B2323] bg-[#191314] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mono font-bold text-[#C99A2E] uppercase">
                  Tier 4 · Mini-Game Kudeta 3 Babak
                </div>
                <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
                  KONSPIRASI MAKAR &amp; KUDETA
                </h3>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#C99A2E]">
                Relasi Komandan (&gt;85%): {coupElig.commanderCount}/{COUP_MIN_ELITE_LOYALISTS}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div className="rounded border border-[#2C352D] bg-[#111512] p-2.5">
                <div className="text-[10px] text-[#9CA69B]">Pangkat / Gerakan</div>
                <div className={coupElig.hasLeaderRankOrNetwork ? 'font-bold text-[#4ADE80]' : 'font-bold text-[#F87171]'}>
                  {coupElig.hasLeaderRankOrNetwork ? 'Memenuhi (Kolonel/Kartel 3+)' : 'Wajib Kolonel/Brigjen+'}
                </div>
              </div>
              <div className="rounded border border-[#2C352D] bg-[#111512] p-2.5">
                <div className="text-[10px] text-[#9CA69B]">Kas Bersih (&gt; Rp 10 M)</div>
                <div className={`font-mono font-bold tabular-nums ${coupElig.hasWarChest ? 'text-[#4ADE80]' : 'text-[#F87171]'}`}>
                  {formatIdr(character.cashIdr)} / {formatIdr(COUP_CASH_THRESHOLD_IDR)}
                </div>
              </div>
              <div className="rounded border border-[#2C352D] bg-[#111512] p-2.5">
                <div className="text-[10px] text-[#9CA69B]">3 Relasi Komandan (&gt;85%)</div>
                <div className={`font-mono font-bold tabular-nums ${coupElig.hasLoyalists ? 'text-[#4ADE80]' : 'text-[#F87171]'}`}>
                  {coupElig.commanderCount} / {COUP_MIN_ELITE_LOYALISTS} Komandan
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                data-crime="recruit-loyalist"
                disabled={!character.alive || !coupElig.hasLeaderRankOrNetwork || character.cashIdr < 150_000_000}
                onClick={onRecruitLoyalist}
                className="inline-flex items-center gap-1.5 rounded border border-[#49574A] bg-[#1C231D] px-3.5 py-2 text-xs font-semibold text-[#F3F1EB] hover:bg-[#273128] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#C99A2E]" />
                <span>Galang Komandan Loyalis (Rp 150 Jt)</span>
              </button>

              <button
                type="button"
                data-crime="launch-coup"
                disabled={!coupElig.eligible}
                onClick={handleOpenCoupSequence}
                className="inline-flex items-center gap-1.5 rounded bg-[#991B1B] px-4 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Swords className="h-3.5 w-3.5" />
                <span>Jalankan Kudeta 3 Babak</span>
              </button>
            </div>
            <p className="text-[11px] text-[#FCA5A5]">
              <ShieldAlert className="mr-1 inline h-3.5 w-3.5" />
              Peluang sukses kecil (~14–38%). Jika berhasil menjadi <strong>Pemimpin Junta</strong>; jika gagal memicu <strong>Penyergapan OTT</strong> &amp; ancaman <strong>Regu Tembak</strong>!
            </p>
          </section>
        </div>
      )}

      {/* 3-Stage Interactive Coup Modal */}
      {coupModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="coup-stage-title"
          className="fixed inset-0 z-[65] flex items-center justify-center bg-[#090B09]/90 p-4"
        >
          <div className="w-full max-w-lg space-y-4 rounded-lg border border-[#991B1B] bg-[#191314] p-5 text-[#F3F1EB] shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-[#3E2424] pb-3">
              <div>
                <div className="font-mono text-[11px] font-bold text-[#F87171] uppercase">
                  Operasi Kudeta · Tahap {coupStageIdx + 1} / 3
                </div>
                <h3 id="coup-stage-title" className="font-display text-xl font-bold">
                  {COUP_STAGES[coupStageIdx].title}
                </h3>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums text-[#C99A2E]">
                Peluang: {Math.round(computeCoupSuccessProbability(character, coupChoices) * 100)}%
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[#E5C7C7]">
              {COUP_STAGES[coupStageIdx].briefing}
            </p>

            <div className="space-y-2.5">
              {COUP_STAGES[coupStageIdx].choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  data-coup-choice={ch.id}
                  onClick={() => handlePickCoupChoice(ch.id)}
                  className="w-full rounded-md border border-[#5B2323] bg-[#241616] p-3.5 text-left transition-colors hover:border-[#C99A2E] hover:bg-[#2F1B1B] cursor-pointer"
                >
                  <div className="text-xs font-bold text-[#F3F1EB]">{ch.label}</div>
                  <div className="mt-0.5 text-[11px] text-[#B2BBB0]">{ch.desc}</div>
                </button>
              ))}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setCoupModalOpen(false)}
                className="rounded border border-[#3E4A3F] bg-[#1D241E] px-3 py-1.5 text-xs text-[#D6D3CB] hover:bg-[#273128] cursor-pointer"
              >
                Batalkan Rencana
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
