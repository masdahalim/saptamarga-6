import { AlertTriangle, CheckCircle2, Clock, X } from 'lucide-react';
import { formatIdr } from '../game/engine';
import type { OfflineSitrepSummary } from '../game/types';

interface OfflineSitrepModalProps {
  sitrep: OfflineSitrepSummary;
  onAcknowledge: () => void;
}

export function OfflineSitrepModal({ sitrep, onAcknowledge }: OfflineSitrepModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-sitrep-title"
      data-testid="offline-sitrep-modal"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#090B09]/85 p-4"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-lg border-2 border-[#D4AF37] bg-[#EAE5D9] text-[#1C1C1A] shadow-2xl">
        <div className="flex items-center justify-between border-b border-dashed border-[#A89E84] bg-[#DFD8C6] px-5 py-3">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold tracking-wider text-[#6E4D0E] uppercase">
            <Clock className="h-4 w-4" />
            <span>LAPORAN SITUASI OFFLINE (SITREP)</span>
          </div>
          <button
            type="button"
            onClick={onAcknowledge}
            aria-label="Tutup Laporan SITREP"
            className="rounded border border-[#A89E84] p-1 text-[#4A5048] hover:bg-[#D1C8B2] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-3.5 p-5">
          <h2 id="offline-sitrep-title" className="font-display text-xl font-bold text-[#1C1C1A]">
            PERKEMBANGAN GARNISUN ({sitrep.daysSimulated} HARI TERLEWAT)
          </h2>

          <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
            <div className="rounded border border-[#C6BFA9] bg-[#F5F1E6] p-3">
              <div className="text-[10px] text-[#5A635A]">Arus Kas Bersih</div>
              <div
                className={`mt-0.5 text-sm font-bold ${
                  sitrep.cashDeltaIdr >= 0 ? 'text-[#166534]' : 'text-[#991B1B]'
                }`}
              >
                {sitrep.cashDeltaIdr >= 0 ? '+' : ''}
                {formatIdr(sitrep.cashDeltaIdr)}
              </div>
            </div>
            <div className="rounded border border-[#C6BFA9] bg-[#F5F1E6] p-3">
              <div className="text-[10px] text-[#5A635A]">Perubahan Kelelahan</div>
              <div className="mt-0.5 text-sm font-bold text-[#1C1C1A]">
                {sitrep.fatigueDelta >= 0 ? '+' : ''}
                {sitrep.fatigueDelta}%
              </div>
            </div>
          </div>

          {sitrep.pausedByCriticalEvent && sitrep.criticalReason && (
            <div className="flex items-start gap-2 rounded border border-[#991B1B] bg-[#FEE2E2] p-3 text-xs text-[#991B1B]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-bold uppercase">Simulasi Offline Dihentikan Otomatis</div>
                <p className="mt-0.5">{sitrep.criticalReason}</p>
              </div>
            </div>
          )}

          {sitrep.highlights.length > 0 && (
            <div className="space-y-1.5 rounded border border-[#C6BFA9] bg-[#F5F1E6] p-3">
              <div className="font-mono text-[10px] font-bold tracking-wider text-[#5A635A] uppercase">
                Ringkasan Kejadian Penting:
              </div>
              <ul className="space-y-1 text-xs text-[#1C1C1A]">
                {sitrep.highlights.map((h, i) => (
                  <li key={`${i}_${h.slice(0, 12)}`} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1B4332]" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            data-testid="acknowledge-offline-sitrep"
            onClick={onAcknowledge}
            className="w-full rounded bg-[#1C1C1A] py-2.5 text-xs font-bold tracking-wide text-[#D4AF37] hover:bg-[#2B2E29] cursor-pointer"
          >
            TERIMA LAPORAN &amp; MASUK KE GARNISUN
          </button>
        </div>
      </div>
    </div>
  );
}
