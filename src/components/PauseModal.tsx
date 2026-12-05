import { useRef, useState } from 'react';
import {
  Bell,
  Code2,
  Download,
  Home,
  Lock,
  Monitor,
  Play,
  RotateCcw,
  Save,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DIFFICULTY_PROFILES, getDifficultyProfile } from '../game/balancing';
import {
  exportBenchmarkCsv,
  runDevBalancingScenarios,
  runMonteCarloSimulation,
  type DevScenarioResult,
  type MonteCarloSummaryRow,
} from '../game/devBenchmark';
import { formatIdr, getFullName } from '../game/engine';
import { getRankDisplayName } from '../game/ranks';
import type {
  CharacterState,
  DifficultyMode,
  NotificationPreferences,
  SaveSlotMetadata,
  VisualQualityMode,
} from '../game/types';
import type { CanvasTelemetrySnapshot } from './TacticalWorldCanvas';

export interface SimDiagnosticsSnapshot {
  simTickMs: number;
  saveSizeKb: number;
  activeTimers: number;
  tabVisible: boolean;
}

interface PauseModalProps {
  character: CharacterState;
  muted: boolean;
  ambienceEnabled: boolean;
  visualQuality: VisualQualityMode;
  saveSlots: (SaveSlotMetadata | null)[];
  canvasTelemetry?: CanvasTelemetrySnapshot | null;
  simDiagnostics?: SimDiagnosticsSnapshot | null;
  onResume: () => void;
  onToggleMute: () => void;
  onToggleAmbience: () => void;
  onChangeVisualQuality: (mode: VisualQualityMode) => void;
  onUpdateNotificationPrefs?: (patch: Partial<NotificationPreferences>) => void;
  onSaveToSlot: (slotId: number) => void;
  onLoadFromSlot: (slotId: number) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => { ok: boolean; error?: string };
  onRestartFresh: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  character,
  muted,
  ambienceEnabled,
  visualQuality,
  saveSlots,
  canvasTelemetry,
  simDiagnostics,
  onResume,
  onToggleMute,
  onToggleAmbience,
  onChangeVisualQuality,
  onUpdateNotificationPrefs,
  onSaveToSlot,
  onLoadFromSlot,
  onExportJson,
  onImportJson,
  onRestartFresh,
  onReturnTitle,
}: PauseModalProps) {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [devModeOpen, setDevModeOpen] = useState(false);
  const [benchDifficulty, setBenchDifficulty] = useState<DifficultyMode>('REALISTIC');
  const [benchmarkResults, setBenchmarkResults] = useState<DevScenarioResult[] | null>(null);
  const [monteCarloResults, setMonteCarloResults] = useState<MonteCarloSummaryRow[] | null>(null);
  const [importStatus, setImportStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const diffSpec = getDifficultyProfile(character.difficulty);
  const isIronman = Boolean(character.ironmanLocked || diffSpec.id === 'IRONMAN');
  const prefs: NotificationPreferences = character.notificationPrefs ?? {
    autoPauseOnP0: true,
    autoPauseOnP1: true,
    showP2Toasts: true,
    digestWeeklySitrep: false,
    lastEventTriggersById: {},
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportJson(content);
      if (res.ok) {
        setImportStatus({ ok: true, text: 'Simpanan berhasil dimuat.' });
      } else {
        setImportStatus({
          ok: false,
          text: res.error ?? 'Format JSON tidak valid.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      data-testid="pause-modal"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#090B09]/85 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-[#3A453B] bg-[#181A17] text-[#EAE5D9] shadow-2xl">
        <div className="shrink-0 border-b border-[#2C352D] bg-[#111311] px-6 py-4">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-bold tracking-wider text-[#D4AF37] uppercase">
            <span>Simulasi Dijeda</span>
            <span>Mode {diffSpec.label}</span>
          </div>
          <h2 id="pause-title" className="mt-0.5 font-display text-2xl font-bold text-[#F3F1EB]">
            POSKO KENDALI &amp; ARSIP SIMPANAN
          </h2>
          <p className="mt-1 text-xs text-[#B2BBB0]">
            {getFullName(character)} · Usia {character.age} Thn ·{' '}
            {getRankDisplayName(character.rankOrder, character.matra)}
          </p>
        </div>

        <div className="dossier-scroll flex-1 space-y-4 overflow-y-auto p-5">
          <button
            type="button"
            data-resume="true"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-[#D4AF37] px-4 py-2.5 text-sm font-bold text-[#111311] transition-colors hover:bg-[#E5C150] cursor-pointer"
          >
            <Play className="h-4 w-4" />
            <span>Lanjutkan Simulasi</span>
          </button>

          {/* Audio & Visual Quality Controls */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-between rounded-md border border-[#343E35] bg-[#1E211D] px-3.5 py-2 text-xs font-semibold hover:border-[#D4AF37] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                {muted ? (
                  <VolumeX className="h-4 w-4 text-[#9CA69B]" />
                ) : (
                  <Volume2 className="h-4 w-4 text-[#D4AF37]" />
                )}
                <span>Efek Suara</span>
              </span>
              <span className="font-mono text-[#D4AF37]">{muted ? 'MATI [Shift+M]' : 'AKTIF'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleAmbience}
              className="flex items-center justify-between rounded-md border border-[#343E35] bg-[#1E211D] px-3.5 py-2 text-xs font-semibold hover:border-[#D4AF37] cursor-pointer"
            >
              <span>Ambien Garnisun</span>
              <span className="font-mono text-[#D4AF37]">
                {ambienceEnabled && !muted ? 'AKTIF' : 'MATI'}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between rounded-md border border-[#343E35] bg-[#1E211D] px-3.5 py-2 text-xs">
            <span className="inline-flex items-center gap-2 font-semibold">
              <Monitor className="h-4 w-4 text-[#D4AF37]" />
              <span>Kualitas Visual Peta &amp; Grain</span>
            </span>
            <div className="flex gap-1">
              {(['TINGGI', 'HEMAT'] as VisualQualityMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  data-visual-quality={mode}
                  onClick={() => onChangeVisualQuality(mode)}
                  className={`rounded border px-2.5 py-1 font-mono text-[10px] font-bold cursor-pointer ${
                    visualQuality === mode
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111311]'
                      : 'border-[#343E35] bg-[#111311] text-[#9CA69B]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Notification & Auto-Pause Preferences (v34) */}
          {onUpdateNotificationPrefs && (
            <div
              data-testid="notification-prefs-panel"
              className="space-y-2 rounded-md border border-[#2C352D] bg-[#111311] p-3.5"
            >
              <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#D4AF37] uppercase">
                <Bell className="h-3.5 w-3.5" />
                <span>Preferensi Notifikasi &amp; Auto-Pause</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNotificationPrefs({ autoPauseOnP1: !prefs.autoPauseOnP1 })
                  }
                  className="flex items-center justify-between rounded border border-[#2C352D] bg-[#181A17] px-2.5 py-1.5 cursor-pointer"
                >
                  <span>Auto-Pause Telegram (P1)</span>
                  <span className="font-mono font-bold text-[#D4AF37]">
                    {prefs.autoPauseOnP1 ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNotificationPrefs({ showP2Toasts: !prefs.showP2Toasts })
                  }
                  className="flex items-center justify-between rounded border border-[#2C352D] bg-[#181A17] px-2.5 py-1.5 cursor-pointer"
                >
                  <span>Toast Kejadian Rutin (P2)</span>
                  <span className="font-mono font-bold text-[#D4AF37]">
                    {prefs.showP2Toasts ? 'ON' : 'OFF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateNotificationPrefs({
                      digestWeeklySitrep: !prefs.digestWeeklySitrep,
                    })
                  }
                  className="flex items-center justify-between rounded border border-[#2C352D] bg-[#181A17] px-2.5 py-1.5 cursor-pointer sm:col-span-2"
                >
                  <span>Ringkas Notifikasi Rutinitas Mingguan</span>
                  <span className="font-mono font-bold text-[#D4AF37]">
                    {prefs.digestWeeklySitrep ? 'RINGKAS' : 'PENUH'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* 3 Manual Save Slots */}
          <div className="space-y-2 rounded-md border border-[#2C352D] bg-[#111311] p-3.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-[#D4AF37] uppercase">
                Slot Simpanan Manual (3 Slot)
              </span>
              <span className="font-mono text-[10px] text-[#9CA69B]">
                {isIronman ? 'Ironman: Hanya Slot 1' : 'Auto-save aktif'}
              </span>
            </div>

            {isIronman && (
              <div className="flex items-center gap-1.5 rounded border border-[#92400E] bg-[#241A10] px-2.5 py-1.5 text-[11px] text-[#FCD34D]">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Mode Ironman mengunci Slot 2 &amp; Slot 3 untuk integritas simulasi.</span>
              </div>
            )}

            <div className="space-y-2">
              {[1, 2, 3].map((slotId, idx) => {
                const meta = saveSlots[idx];
                const slotLocked = isIronman && slotId !== 1;
                return (
                  <div
                    key={slotId}
                    data-save-slot={slotId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2C352D] bg-[#181A17] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[#F3F1EB]">
                        Slot {slotId}: {meta ? meta.fullName : 'Kosong'}
                      </div>
                      <div className="font-mono text-[10px] text-[#9CA69B]">
                        {meta
                          ? `Gen ${meta.generation} · Usia ${meta.age} · ${meta.rankTitle} · ${formatIdr(meta.cashIdr)}`
                          : 'Belum ada data tersimpan pada slot ini'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-slot-save={slotId}
                        disabled={slotLocked}
                        onClick={() => {
                          onSaveToSlot(slotId);
                          setImportStatus({
                            ok: true,
                            text: `Progres disimpan ke Slot ${slotId}.`,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/60 bg-[#202318] px-2.5 py-1 font-mono text-[10px] font-bold text-[#D4AF37] hover:bg-[#2C3020] disabled:opacity-40 cursor-pointer"
                      >
                        <Save className="h-3 w-3" />
                        <span>{slotLocked ? 'Terkunci' : 'Simpan'}</span>
                      </button>
                      <button
                        type="button"
                        data-slot-load={slotId}
                        disabled={!meta}
                        onClick={() => onLoadFromSlot(slotId)}
                        className="rounded border border-[#343E35] bg-[#1E211D] px-2.5 py-1 font-mono text-[10px] font-bold text-[#EAE5D9] hover:border-[#D4AF37] disabled:opacity-40 cursor-pointer"
                      >
                        Muat
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Export / Import JSON */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                data-testid="export-save-json"
                onClick={onExportJson}
                className="inline-flex items-center justify-center gap-1.5 rounded border border-[#343E35] bg-[#1E211D] px-3 py-2 font-mono text-[11px] font-bold text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Ekspor JSON</span>
              </button>
              <button
                type="button"
                data-testid="import-save-json-btn"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded border border-[#343E35] bg-[#1E211D] px-3 py-2 font-mono text-[11px] font-bold text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Impor JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {importStatus && (
              <div
                data-testid="save-status-banner"
                className={`rounded border px-3 py-1.5 text-[11px] font-semibold ${
                  importStatus.ok
                    ? 'border-[#166534] bg-[#14261A] text-[#86EFAC]'
                    : 'border-[#991B1B] bg-[#241313] text-[#FCA5A5]'
                }`}
              >
                {importStatus.text}
              </div>
            )}
          </div>

          {/* Gated Dev Mode Diagnostics (Strictly inside Pause Modal only) */}
          <div className="rounded-md border border-[#2C352D] bg-[#111311]">
            <button
              type="button"
              data-testid="toggle-dev-mode"
              onClick={() => setDevModeOpen((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-2 font-mono text-[11px] font-bold text-[#9CA69B] hover:text-[#D4AF37] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span>Mode Pengembang (Diagnostik Engine v35)</span>
              </span>
              <span>{devModeOpen ? 'Tutup ▲' : 'Buka ▼'}</span>
            </button>

            {devModeOpen && (
              <div
                data-testid="dev-mode-panel"
                className="space-y-2.5 border-t border-[#252D26] px-3.5 py-3 font-mono text-[10px] text-[#B2BBB0]"
              >
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    FPS (Cur/Min/Max): {canvasTelemetry?.fps ?? 0}/{canvasTelemetry?.minFps ?? 0}/{canvasTelemetry?.maxFps ?? 0}
                  </div>
                  <div>
                    Frame Time (Last/Avg): {canvasTelemetry?.lastFrameMs ?? 0}/{canvasTelemetry?.avgFrameMs ?? 0} ms
                  </div>
                  <div>Sim Tick Duration: {simDiagnostics?.simTickMs ?? 0} ms</div>
                  <div>Save Size: {simDiagnostics?.saveSizeKb ?? 0} KB</div>
                  <div>Kendaraan Peta: {canvasTelemetry?.activeVehicles ?? 0}</div>
                  <div>NPC Sekitar: {canvasTelemetry?.activeNpcs ?? 0} ({character.npcs?.length ?? 0} kontak)</div>
                  <div>Event Queue: {(character.consequenceQueue?.length ?? 0) + (character.pendingEvent ? 1 : 0)} item</div>
                  <div>Active Timers: {simDiagnostics?.activeTimers ?? 0} ({simDiagnostics?.tabVisible === false ? 'Tab Hidden' : 'Tab Active'})</div>
                  <div>Era: {character.nationalWorld?.eraLabel ?? 'Ekspansi Digital'}</div>
                  <div>Lokasi: {character.locationProfile?.currentLocation ?? character.domicile ?? 'Magelang'}</div>
                  <div>Ledger / Log: {character.financialLedger?.length ?? 0} / {character.logs.length}</div>
                  <div>Status Skema: v{character.saveSchemaVersion ?? 35}</div>
                </div>
                <div className="rounded border border-[#252D26] bg-[#0B0D0B] p-2 text-[9px] text-[#8FA08D]">
                  PROVISIONAL BALANCING — Income: {DIFFICULTY_PROFILES[diffSpec.id].salaryMult}x · Cost:{' '}
                  {DIFFICULTY_PROFILES[diffSpec.id].livingCostMult}x · Risk:{' '}
                  {DIFFICULTY_PROFILES[diffSpec.id].riskMult}x · Stat Gain:{' '}
                  {DIFFICULTY_PROFILES[diffSpec.id].statGainMult}x
                </div>

                <div className="space-y-2 border-t border-[#252D26] pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-bold text-[#D4AF37]">
                      Benchmark 3.0 &amp; Monte Carlo Calibration
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      <select
                        data-testid="benchmark-difficulty-select"
                        value={benchDifficulty}
                        onChange={(e) => setBenchDifficulty(e.target.value as DifficultyMode)}
                        className="rounded border border-[#343E35] bg-[#181A17] px-1.5 py-1 text-[10px] font-bold text-[#EAE5D9]"
                      >
                        <option value="STORY">Cerita</option>
                        <option value="REALISTIC">Realistis</option>
                        <option value="HARDCORE">Hardcore</option>
                      </select>
                      <button
                        type="button"
                        data-testid="run-dev-benchmark"
                        onClick={() => setBenchmarkResults(runDevBalancingScenarios(10, benchDifficulty))}
                        className="rounded border border-[#D4AF37]/60 bg-[#202318] px-2 py-1 text-[10px] font-bold text-[#D4AF37] hover:bg-[#2C3020] cursor-pointer"
                      >
                        Jalankan 10 Skenario × 10 Thn
                      </button>
                      <button
                        type="button"
                        data-testid="run-mc-10"
                        onClick={() => setMonteCarloResults(runMonteCarloSimulation(10, 10, benchDifficulty))}
                        className="rounded border border-[#343E35] bg-[#181A17] px-2 py-1 text-[10px] font-bold text-[#4ADE80] hover:border-[#4ADE80] cursor-pointer"
                      >
                        MC 10 Seed
                      </button>
                      <button
                        type="button"
                        data-testid="run-mc-100"
                        onClick={() => setMonteCarloResults(runMonteCarloSimulation(100, 10, benchDifficulty))}
                        className="rounded border border-[#343E35] bg-[#181A17] px-2 py-1 text-[10px] font-bold text-[#60A5FA] hover:border-[#60A5FA] cursor-pointer"
                      >
                        MC 100 Seed
                      </button>
                      {benchmarkResults && (
                        <button
                          type="button"
                          data-testid="export-benchmark-csv"
                          onClick={() => {
                            const csv = exportBenchmarkCsv(benchmarkResults);
                            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'saptamarga-v35-benchmark.csv';
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                          }}
                          className="rounded border border-[#343E35] bg-[#181A17] px-2 py-1 text-[10px] font-bold text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
                        >
                          CSV
                        </button>
                      )}
                    </div>
                  </div>

                  {benchmarkResults && (
                    <div
                      data-testid="dev-benchmark-results"
                      className="overflow-x-auto rounded border border-[#252D26] bg-[#0B0D0B]"
                    >
                      <table className="w-full text-left text-[9px]">
                        <thead className="border-b border-[#252D26] text-[#9CA69B]">
                          <tr>
                            <th className="px-2 py-1">Profil</th>
                            <th className="px-2 py-1">Karier Akhir</th>
                            <th className="px-2 py-1 text-right">Net Worth</th>
                            <th className="px-2 py-1 text-right">Prom/Lv</th>
                            <th className="px-2 py-1 text-right">Drift</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1D231E]">
                          {benchmarkResults.map((row) => (
                            <tr key={row.id}>
                              <td className="px-2 py-1 font-bold text-[#EAE5D9]">{row.label}</td>
                              <td className="px-2 py-1 text-[#B2BBB0] truncate max-w-[140px]">
                                {row.alive ? row.careerLabel : `Wafat (${row.finalAge}th)`}
                              </td>
                              <td className="px-2 py-1 text-right text-[#4ADE80]">
                                {formatIdr(row.finalNetWorthIdr)}
                              </td>
                              <td className="px-2 py-1 text-right text-[#D4AF37]">
                                {row.promotionOrLevelCount} ({row.bankruptcies}p)
                              </td>
                              <td className="px-2 py-1 text-right text-[#9CA69B]">
                                {row.wealthReconciliation.unexplainedDriftIdr}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {monteCarloResults && (
                    <div
                      data-testid="dev-montecarlo-results"
                      className="overflow-x-auto rounded border border-[#252D26] bg-[#0B0D0B]"
                    >
                      <table className="w-full text-left text-[9px]">
                        <thead className="border-b border-[#252D26] text-[#9CA69B]">
                          <tr>
                            <th className="px-2 py-1">Skenario ({monteCarloResults[0]?.runs}x)</th>
                            <th className="px-2 py-1 text-right">Median NW</th>
                            <th className="px-2 py-1 text-right">P10–P90</th>
                            <th className="px-2 py-1 text-right">Pailit %</th>
                            <th className="px-2 py-1 text-right">Hidup %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1D231E]">
                          {monteCarloResults.map((mc) => (
                            <tr key={mc.id}>
                              <td className="px-2 py-1 font-bold text-[#EAE5D9]">{mc.label}</td>
                              <td className="px-2 py-1 text-right text-[#4ADE80]">
                                {formatIdr(mc.netWorthMedianIdr)}
                              </td>
                              <td className="px-2 py-1 text-right text-[#9CA69B]">
                                {formatIdr(mc.netWorthP10Idr)}–{formatIdr(mc.netWorthP90Idr)}
                              </td>
                              <td className="px-2 py-1 text-right text-[#FBBF24]">
                                {mc.bankruptcyRatePct}%
                              </td>
                              <td className="px-2 py-1 text-right text-[#D4AF37]">
                                {mc.survivalRatePct}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {!confirmRestart ? (
            <button
              type="button"
              onClick={() => setConfirmRestart(true)}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#343E35] bg-[#111311] px-4 py-2 text-xs font-semibold text-[#EAE5D9] transition-colors hover:bg-[#1E251F] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 text-[#9CA69B]" />
              <span>Mulai Ulang Hidup Baru</span>
            </button>
          ) : (
            <div className="rounded-md border border-[#7C2D2D] bg-[#241313] p-3 text-xs">
              <p className="text-[#FCA5A5]">
                Yakin keluar ke Layar Awal untuk merancang karakter baru?
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={onRestartFresh}
                  className="flex-1 rounded bg-[#B91C1C] px-3 py-1.5 font-bold text-[#F3F1EB] hover:bg-[#DC2626] cursor-pointer"
                >
                  Ya, Ke Layar Awal
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmRestart(false)}
                  className="rounded border border-[#49574A] bg-[#1C231D] px-3 py-1.5 font-semibold text-[#D6D3CB] hover:bg-[#252E26] cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onReturnTitle}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[#343E35] bg-[#111311] px-4 py-2 text-xs font-semibold text-[#D6D3CB] transition-colors hover:bg-[#1E251F] cursor-pointer"
          >
            <Home className="h-4 w-4 text-[#9CA69B]" />
            <span>Kembali ke Layar Utama</span>
          </button>
        </div>

        <div className="shrink-0 border-t border-[#2C352D] bg-[#111311] px-4 py-2.5 text-center font-mono text-[10px] text-[#9CA69B]">
          Pintasan: Esc / P Jeda · Spasi Play/Jeda · M Atlas · Shift+M Suara · J Markas · F Rumah · A Samapta · C Dossier · Skema v35
        </div>
      </div>
    </div>
  );
}
