import {
  BookOpen,
  Car,
  Globe2,
  Home,
  Pause,
  Radio,
  Star,
  Target,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatIdr, getFullName } from '../game/engine';
import { getRankDisplayName, getRankShortName } from '../game/ranks';
import { resolvePlayerTransportMode } from '../game/worldMap';
import type { CharacterState } from '../game/types';
import { DynamicPortrait } from './DynamicPortrait';
import { RankInsignia } from './RankInsignia';

interface TopHudProps {
  character: CharacterState;
  muted: boolean;
  ambienceEnabled?: boolean;
  ancestorCount: number;
  retentionClaimedCount?: number;
  onToggleMute: () => void;
  onToggleAmbience?: () => void;
  onOpenCharacterDossier: () => void;
  onOpenNationalMap?: () => void;
  onOpenDynasty: () => void;
  onOpenRetentionRoadmap?: () => void;
  onOpenPause: () => void;
  onReturnTitle: () => void;
}

function StatMeter({ label, value }: { label: string; value: number }) {
  const barColor =
    value >= 70
      ? 'bg-[#22C55E]'
      : value >= 40
      ? 'bg-[#EAB308]'
      : 'bg-[#EF4444]';

  return (
    <div className="min-w-0 flex-1">
      <div className="mb-0.5 flex items-center justify-between gap-0.5 text-[10px]">
        <span className="whitespace-nowrap text-[#9CA69B]">{label}</span>
        <span className="shrink-0 font-mono font-semibold tabular-nums text-[#F3F1EB]">
          {value}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#252D26]">
        <div
          className={`h-full transition-all duration-200 ${barColor}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

function FatigueMeter({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const barColor =
    clamped >= 75
      ? 'bg-[#EF4444]'
      : clamped >= 45
      ? 'bg-[#F59E0B]'
      : 'bg-[#38BDF8]';

  return (
    <div className="min-w-0 flex-1" data-testid="hud-fatigue-meter">
      <div className="mb-0.5 flex items-center justify-between gap-0.5 text-[10px]">
        <span className="whitespace-nowrap text-[#9CA69B]">Lelah</span>
        <span
          className={`shrink-0 font-mono font-semibold tabular-nums ${
            clamped >= 75 ? 'text-[#F87171]' : clamped >= 45 ? 'text-[#FBBF24]' : 'text-[#7DD3FC]'
          }`}
        >
          {clamped}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#252D26]">
        <div
          className={`h-full transition-all duration-200 ${barColor}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function TopHud({
  character,
  muted,
  ambienceEnabled = false,
  ancestorCount,
  retentionClaimedCount = 0,
  onToggleMute,
  onToggleAmbience,
  onOpenCharacterDossier,
  onOpenNationalMap,
  onOpenDynasty,
  onOpenRetentionRoadmap,
  onOpenPause,
  onReturnTitle,
}: TopHudProps) {
  const currentLocation = character.locationProfile?.currentLocation ?? character.domicile ?? 'Magelang';
  const unreadMessagesCount = (character.personalMessages ?? []).filter((m) => !m.read).length;
  const rankTitle = getRankDisplayName(character.rankOrder, character.matra);
  const rankShort = getRankShortName(character.rankOrder, character.matra);
  const transport = resolvePlayerTransportMode(character);
  const matraShort = character.matra
    ? character.track === 'PENSIUN'
      ? `TNI ${character.matra} (Purn.)`
      : `TNI ${character.matra}`
    : '';

  const isPrisoner = Boolean(character.prisonState);
  const isSoldier = character.rankOrder >= 0 && character.track !== 'SIPIL';
  const dirtyCash = character.dirtyCashIdr ?? 0;
  const heat = Math.max(0, Math.min(100, Math.round(character.heat ?? 0)));
  const fatigue = Math.max(0, Math.min(100, Math.round(character.fatigue ?? 0)));

  const matraFrameColor = isPrisoner
    ? 'border-[#B91C1C]'
    : character.matra === 'AL'
    ? 'border-[#38BDF8]/75'
    : character.matra === 'AU'
    ? 'border-[#60A5FA]/75'
    : character.rankOrder >= 18
    ? 'border-[#D4AF37]'
    : isSoldier
    ? 'border-[#5D7A52]'
    : 'border-[#4A564B]';

  const uniformTag = isPrisoner
    ? 'TAHANAN'
    : character.track === 'PENSIUN'
    ? 'PURN.'
    : character.rankOrder >= 0
    ? rankShort
    : character.age <= 5
    ? 'BALITA'
    : character.age <= 18
    ? character.schoolTrack === 'TARUNA_NUSANTARA'
      ? 'TARUNA'
      : 'PELAJAR'
    : 'SIPIL';

  const heatTone =
    heat >= 80
      ? 'text-[#F87171]'
      : heat >= 50
      ? 'text-[#FBBF24]'
      : heat > 0
      ? 'text-[#D4AF37]'
      : 'text-[#8B968A]';

  return (
    <header className="relative z-30 border-b border-[#2C352D] bg-[#111311] px-2.5 py-1 sm:px-4 sm:py-1.5">
      <div className="mx-auto flex max-w-[1860px] flex-wrap items-center justify-between gap-1.5 sm:gap-2 lg:flex-nowrap">
        {/* Clickable Portrait + Identity + Reputation + Active Transport */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            data-testid="open-character-dossier"
            onClick={onOpenCharacterDossier}
            aria-label="Buka Dossier Karakter"
            title="Klik untuk membuka Dossier Lengkap Karakter"
            className={`group relative h-10 w-10 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-md border-2 bg-[#181A17] shadow-inner transition-transform hover:scale-[1.03] hover:border-[#D4AF37] cursor-pointer ${matraFrameColor}`}
          >
            <div
              data-testid={
                isPrisoner
                  ? 'prisoner-portrait'
                  : isSoldier
                  ? 'soldier-portrait-frame'
                  : 'civilian-portrait-frame'
              }
              className="h-full w-full"
            >
              <DynamicPortrait
                gender={character.gender}
                avatarConfig={character.avatarConfig}
                age={character.age}
                schoolTrack={character.schoolTrack}
                isSoldier={isSoldier}
                rankOrder={character.rankOrder}
                matra={character.matra}
                track={character.track}
                korps={character.korps}
                fatigue={fatigue}
                health={character.stats.health}
                mental={character.stats.mental}
                isPrisoner={isPrisoner}
                alive={character.alive}
                size="hud"
                className="h-full w-full border-0"
              />
            </div>
            <span className="absolute inset-x-0 bottom-0 bg-[#0B0E0C]/90 py-[1px] text-center font-mono text-[8px] font-bold tracking-wider text-[#D4AF37]">
              {uniformTag}
            </span>
          </button>

          <RankInsignia rankOrder={character.rankOrder} matra={character.matra} size="sm" />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-sm font-bold tracking-wide text-[#F3F1EB] truncate sm:text-base">
                {getFullName(character)}
              </h1>
              <button
                type="button"
                onClick={onOpenCharacterDossier}
                className="hidden items-center gap-1 rounded border border-[#2C352D] bg-[#181A17] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#D4AF37] hover:border-[#D4AF37] xl:inline-flex cursor-pointer"
              >
                <UserCheck className="h-2.5 w-2.5" />
                <span>Dossier</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#B2BBB0]">
              <span className="font-mono tabular-nums text-[#D4AF37]">Gen {character.generation}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{character.age} Thn</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#EAE5D9]">{rankTitle}</span>
              {character.matra && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9CA69B]">
                    {matraShort}
                    {character.korps ? ` (${character.korps})` : ''}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span
                data-testid="hud-reputation"
                className="inline-flex items-center gap-0.5 font-mono text-[10px] font-semibold text-[#D4AF37]"
              >
                <Star className="h-2.5 w-2.5" />
                Rep {character.reputation}
              </span>
              <span aria-hidden="true" className="hidden 2xl:inline">
                ·
              </span>
              <span
                data-testid="hud-transport-badge"
                className="hidden items-center gap-0.5 font-mono text-[10px] text-[#9CA69B] 2xl:inline-flex"
              >
                <Car className="h-2.5 w-2.5 text-[#D4AF37]" />
                {transport.label}
              </span>
            </div>
          </div>
        </div>

        {/* 5 Core Vital Bars + Fatigue Meter */}
        <div className="grid w-full grid-cols-3 gap-x-2 gap-y-1 sm:grid-cols-6 lg:w-[340px] xl:w-[420px] shrink-0">
          <StatMeter label="Sehat" value={character.stats.health} />
          <StatMeter label="Fisik" value={character.stats.fitness} />
          <StatMeter label="Disiplin" value={character.stats.discipline} />
          <StatMeter label="Cerdas" value={character.stats.intellect} />
          <StatMeter label="Mental" value={character.stats.mental} />
          <FatigueMeter value={fatigue} />
        </div>

        {/* Separated Kas Bersih / Dana Gelap / Radar Intelijen + Action Icons */}
        <div className="flex max-w-full flex-wrap items-center gap-1 sm:gap-1.5 sm:flex-nowrap shrink-0">
          <div
            data-testid="hud-finance-intel"
            className="flex items-center gap-1.5 sm:gap-2 rounded border border-[#2C352D] bg-[#181A17] px-1.5 sm:px-2 py-0.5 sm:py-1"
          >
            <div>
              <div className="text-[9px] text-[#8E988D]">Kas Bersih</div>
              <div className="font-mono text-[11px] font-bold tabular-nums text-[#D4AF37] whitespace-nowrap">
                {formatIdr(character.cashIdr)}
              </div>
            </div>
            <div className="border-l border-[#2C352D] pl-2">
              <div className="text-[9px] text-[#8E988D]">Dana Gelap</div>
              <div
                className={`font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                  dirtyCash > 0 ? 'text-[#F87171]' : 'text-[#7B857A]'
                }`}
              >
                {formatIdr(dirtyCash)}
              </div>
            </div>
            <div className="border-l border-[#2C352D] pl-2">
              <div className="inline-flex items-center gap-0.5 text-[9px] text-[#8E988D]">
                <Radio className="h-2.5 w-2.5 text-[#D4AF37]" />
                <span>Intel</span>
              </div>
              <div data-testid="hud-heat-status" className={`font-mono text-[11px] font-bold tabular-nums ${heatTone}`}>
                {heat}%
              </div>
            </div>
          </div>

          {onOpenNationalMap && (
            <button
              type="button"
              data-testid="open-national-map"
              onClick={onOpenNationalMap}
              aria-label={`Buka Atlas Nasional 11 Wilayah (${currentLocation}) [M]`}
              title={`Atlas Nasional (${currentLocation}) [M]`}
              className="relative inline-flex h-8 items-center gap-1 rounded border border-[#D4AF37]/60 bg-[#1E211D] px-2 text-[11px] font-semibold text-[#D4AF37] hover:border-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe2 className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono">{currentLocation}</span>
              {unreadMessagesCount > 0 && (
                <span className="rounded-full bg-[#B91C1C] px-1 font-mono text-[9px] font-bold text-[#F3F1EB]">
                  {unreadMessagesCount}
                </span>
              )}
            </button>
          )}

          {onOpenRetentionRoadmap && (
            <button
              type="button"
              onClick={onOpenRetentionRoadmap}
              aria-label={`Target Operasi 7 Hari (${retentionClaimedCount}/7)`}
              title="Roadmap Misi 7 Hari"
              className="inline-flex h-8 items-center gap-1 rounded border border-[#D4AF37]/60 bg-[#1E211D] px-2 text-[11px] font-semibold text-[#D4AF37] hover:border-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Target className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono tabular-nums">7H</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDynasty}
            aria-label={`Lihat Silsilah Dinasti (${ancestorCount})`}
            title="Silsilah & Hall of Fame"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#343E35] bg-[#181A17] text-[#D4AF37] hover:border-[#D4AF37] shrink-0 cursor-pointer"
          >
            <BookOpen className="h-4 w-4" />
          </button>

          {onToggleAmbience && (
            <button
              type="button"
              data-testid="toggle-ambience-btn"
              onClick={onToggleAmbience}
              aria-label={ambienceEnabled ? 'Matikan Ambien Suara' : 'Aktifkan Ambien Suara'}
              title={ambienceEnabled ? 'Ambien Suara: Aktif' : 'Ambien Suara: Mati'}
              className={`hidden h-8 items-center gap-1 rounded border px-2 font-mono text-[10px] font-semibold sm:inline-flex shrink-0 cursor-pointer ${
                ambienceEnabled
                  ? 'border-[#D4AF37] bg-[#1E211D] text-[#D4AF37]'
                  : 'border-[#343E35] bg-[#181A17] text-[#9CA69B] hover:border-[#D4AF37]'
              }`}
            >
              <span>Ambien</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Aktifkan Suara [Shift+M]' : 'Matikan Suara [Shift+M]'}
            title={muted ? 'Aktifkan Suara [Shift+M]' : 'Matikan Suara [Shift+M]'}
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#343E35] bg-[#181A17] text-[#EAE5D9] hover:border-[#D4AF37] shrink-0 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            data-pause-btn="true"
            onClick={onOpenPause}
            aria-label="Jeda & Simpan Simulasi [P]"
            title="Jeda, Slot Simpan & Pengaturan (Esc / P)"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#343E35] bg-[#181A17] text-[#D4AF37] hover:border-[#D4AF37] shrink-0 cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onReturnTitle}
            aria-label="Kembali ke Layar Utama"
            title="Kembali ke Layar Utama"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#343E35] bg-[#181A17] text-[#EAE5D9] hover:border-[#D4AF37] shrink-0 cursor-pointer"
          >
            <Home className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
