import { useState } from 'react';
import {
  Briefcase,
  Building2,
  Compass,
  Globe2,
  Home,
  MapPin,
  Newspaper,
  Plane,
  Train,
  Users,
  X,
} from 'lucide-react';
import { formatIdr } from '../game/engine';
import {
  ALL_REGION_IDS,
  buildRegionState,
  ensureLocationProfile,
  ensureNationalWorld,
  getIntercityTripOptions,
  previewRelocationImpact,
  REGION_TEMPLATES,
} from '../game/nation';
import type {
  CharacterState,
  DomicileRegionId,
  InTransitActivityId,
  IntercityTripOption,
  IntercityTripRecord,
  WorldNewsCategoryId,
} from '../game/types';

interface NationalMapModalProps {
  character: CharacterState;
  onClose: () => void;
  onIntercityTravel: (
    option: IntercityTripOption,
    activity: InTransitActivityId,
    purpose: IntercityTripRecord['purpose']
  ) => void;
  onRelocateRegion: (targetRegion: DomicileRegionId, moveFamilyTogether: boolean) => void;
}

type AtlasTabId = 'peta' | 'perjalanan' | 'relokasi' | 'berita';

const IN_TRANSIT_ACTIVITIES: { id: InTransitActivityId; label: string; effect: string }[] = [
  { id: 'ISTIRAHAT', label: 'Istirahat di Perjalanan', effect: 'Kurangi kelelahan -8, Mental +1' },
  { id: 'MEMBACA', label: 'Membaca Literatur & Riset', effect: 'Kecerdasan +1' },
  { id: 'HUBUNGI_KELUARGA', label: 'Telepon / Kabari Keluarga', effect: 'Kedekatan keluarga +3, Mental +2' },
  { id: 'TINJAU_DOKUMEN', label: 'Tinjau Dokumen & Berkas', effect: 'Disiplin +1, bereskan berkas tertunda' },
  { id: 'RENCANAKAN_AGENDA', label: 'Susun Agenda Strategis', effect: 'Mental +2, kesiapan kerja' },
];

const TRIP_PURPOSES: { id: IntercityTripRecord['purpose']; label: string }[] = [
  { id: 'KUNJUNGAN', label: 'Kunjungan & Penjajakan' },
  { id: 'KERJA', label: 'Urusan Kerja / Tender' },
  { id: 'MUTASI', label: 'Survei Penugasan / Mutasi' },
  { id: 'RELOKASI', label: 'Persiapan Relokasi' },
];

export function NationalMapModal({
  character,
  onClose,
  onIntercityTravel,
  onRelocateRegion,
}: NationalMapModalProps) {
  const world = ensureNationalWorld(character);
  const loc = ensureLocationProfile(character);

  const [activeTab, setActiveTab] = useState<AtlasTabId>('peta');
  const [selectedRegion, setSelectedRegion] = useState<DomicileRegionId>(loc.currentLocation);
  const [activity, setActivity] = useState<InTransitActivityId>('ISTIRAHAT');
  const [purpose, setPurpose] = useState<IntercityTripRecord['purpose']>('KUNJUNGAN');
  const [moveFamilyTogether, setMoveFamilyTogether] = useState(true);
  const [newsFilter, setNewsFilter] = useState<WorldNewsCategoryId | 'SEMUA'>('SEMUA');

  const regState = world.regions[selectedRegion] ?? buildRegionState(selectedRegion);
  const tpl = REGION_TEMPLATES[selectedRegion];
  const tripOptions = getIntercityTripOptions(character, selectedRegion);
  const relocPreview = previewRelocationImpact(character, selectedRegion);
  const newsItems = (character.worldNews ?? []).filter(
    (n) => newsFilter === 'SEMUA' || n.category === newsFilter
  );

  // Deduplicate connection lines
  const routeEdges: { a: DomicileRegionId; b: DomicileRegionId }[] = [];
  const seenEdges = new Set<string>();
  for (const rId of ALL_REGION_IDS) {
    for (const target of REGION_TEMPLATES[rId].transportConnections) {
      if (rId === target) continue;
      const key = [rId, target].sort().join('::');
      if (!seenEdges.has(key)) {
        seenEdges.add(key);
        routeEdges.push({ a: rId, b: target });
      }
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="national-map-title"
      data-testid="national-map-modal"
      className="fixed inset-0 z-[58] flex items-center justify-center bg-[#090B09]/85 p-3 sm:p-5"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#D4AF37]/50 bg-[#181A17] text-[#EAE5D9] shadow-2xl">
        {/* Sticky Header */}
        <div className="shrink-0 border-b border-[#2C352D] bg-[#111311] px-5 pt-3.5 pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#D4AF37] uppercase">
                <Globe2 className="h-3.5 w-3.5" />
                <span>ATLAS NASIONAL INDONESIA · {world.eraLabel}</span>
                <span className="rounded border border-[#2C352D] bg-[#181A17] px-1.5 py-0.5 text-[#4ADE80]">
                  PDB Nasional {world.nationalGdpIndex}
                </span>
              </div>
              <h2
                id="national-map-title"
                className="mt-0.5 font-display text-xl font-bold tracking-wide text-[#F3F1EB]"
              >
                PETA WILAYAH, MOBILITAS &amp; EKONOMI NUSANTARA
              </h2>
            </div>

            <button
              type="button"
              data-testid="close-national-map"
              onClick={onClose}
              aria-label="Tutup Atlas Nasional"
              className="inline-flex h-8 w-8 items-center justify-center rounded border border-[#343E35] bg-[#1E211D] text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 4 Separated Location Indicators */}
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 font-mono text-[10px] sm:grid-cols-4">
            <div className="flex items-center gap-1.5 rounded border border-[#D4AF37]/40 bg-[#181A17] px-2.5 py-1">
              <MapPin className="h-3 w-3 shrink-0 text-[#D4AF37]" />
              <div className="min-w-0 truncate">
                <span className="text-[#9CA69B]">Posisi Saat Ini: </span>
                <strong className="text-[#F3F1EB]" data-testid="loc-current">
                  {loc.currentLocation}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded border border-[#2C352D] bg-[#181A17] px-2.5 py-1">
              <Home className="h-3 w-3 shrink-0 text-[#4ADE80]" />
              <div className="min-w-0 truncate">
                <span className="text-[#9CA69B]">Rumah Utama: </span>
                <strong className="text-[#EAE5D9]" data-testid="loc-residence">
                  {loc.primaryResidence}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded border border-[#2C352D] bg-[#181A17] px-2.5 py-1">
              <Briefcase className="h-3 w-3 shrink-0 text-[#60A5FA]" />
              <div className="min-w-0 truncate">
                <span className="text-[#9CA69B]">Wilayah Kerja: </span>
                <strong className="text-[#EAE5D9]" data-testid="loc-workplace">
                  {loc.workplaceRegion}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-1.5 rounded border border-[#2C352D] bg-[#181A17] px-2.5 py-1">
              <Users className="h-3 w-3 shrink-0 text-[#FBBF24]" />
              <div className="min-w-0 truncate">
                <span className="text-[#9CA69B]">Keluarga: </span>
                <strong className="text-[#EAE5D9]" data-testid="loc-family">
                  {loc.familyResidence}
                </strong>
              </div>
            </div>
          </div>

          {/* Modal Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Menu Atlas Nasional"
            className="mt-3 grid grid-cols-2 gap-1.5 rounded border border-[#2C352D] bg-[#161916] p-1 sm:grid-cols-4"
          >
            {(
              [
                { id: 'peta', label: 'Peta & Wilayah (11)', icon: Compass },
                { id: 'perjalanan', label: 'Perjalanan Antarkota', icon: Train },
                { id: 'relokasi', label: 'Relokasi Domisili', icon: Home },
                { id: 'berita', label: `Berita & Era (${(character.worldNews ?? []).length})`, icon: Newspaper },
              ] as { id: AtlasTabId; label: string; icon: typeof Compass }[]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-atlas-tab={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#D4AF37] text-[#111311]'
                      : 'text-[#9CA69B] hover:bg-[#1E211D] hover:text-[#EAE5D9]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="dossier-scroll flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {activeTab === 'peta' && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
              {/* Interactive Indonesian Archipelago SVG Map */}
              <div className="space-y-2">
                <div className="relative overflow-hidden rounded-md border border-[#343E35] bg-[#0B120E] p-2">
                  <svg
                    viewBox="0 0 100 82"
                    className="h-auto w-full select-none"
                    role="img"
                    aria-label="Peta Nusantara 11 Wilayah Indonesia"
                  >
                    {/* Sea Grid Lines */}
                    <defs>
                      <pattern id="atlasGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                        <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#18241C" strokeWidth="0.25" />
                      </pattern>
                    </defs>
                    <rect width="100" height="82" fill="url(#atlasGrid)" />

                    {/* Archipelago Stylized Landmasses */}
                    {/* Sumatra */}
                    <path
                      d="M 8 22 L 15 24 L 22 39 L 25 53 L 22 57 L 14 45 L 9 30 Z"
                      fill="#1B281E"
                      stroke="#344B39"
                      strokeWidth="0.4"
                    />
                    {/* Java */}
                    <path
                      d="M 24 61 L 34 61 L 44 64 L 51 67 L 50 73 L 36 74 L 25 68 Z"
                      fill="#213124"
                      stroke="#47634C"
                      strokeWidth="0.45"
                    />
                    {/* Kalimantan */}
                    <path
                      d="M 43 34 L 55 31 L 60 40 L 57 52 L 45 52 L 41 44 Z"
                      fill="#1B281E"
                      stroke="#344B39"
                      strokeWidth="0.4"
                    />
                    {/* Sulawesi */}
                    <path
                      d="M 59 42 L 69 40 L 66 50 L 65 61 L 58 59 L 60 49 Z"
                      fill="#1B281E"
                      stroke="#344B39"
                      strokeWidth="0.4"
                    />
                    {/* Bali - Nusa Tenggara */}
                    <path
                      d="M 53 70 L 67 71 L 68 74 L 53 74 Z"
                      fill="#1B281E"
                      stroke="#344B39"
                      strokeWidth="0.35"
                    />
                    {/* Papua */}
                    <path
                      d="M 78 44 L 87 46 L 94 50 L 95 62 L 85 59 L 78 51 Z"
                      fill="#1B281E"
                      stroke="#344B39"
                      strokeWidth="0.4"
                    />
                    {/* Overseas Hub Indicator */}
                    <circle
                      cx={REGION_TEMPLATES['Luar Negeri'].mapCoords.x}
                      cy={REGION_TEMPLATES['Luar Negeri'].mapCoords.y}
                      r={5.2}
                      fill="#141F26"
                      stroke="#38BDF8"
                      strokeDasharray="1 1"
                      strokeWidth="0.35"
                    />

                    {/* Transport Connection Corridors */}
                    {routeEdges.map(({ a, b }) => {
                      const ca = REGION_TEMPLATES[a].mapCoords;
                      const cb = REGION_TEMPLATES[b].mapCoords;
                      const involvesSelected = a === selectedRegion || b === selectedRegion;
                      return (
                        <line
                          key={`${a}-${b}`}
                          x1={ca.x}
                          y1={ca.y}
                          x2={cb.x}
                          y2={cb.y}
                          stroke={involvesSelected ? '#D4AF37' : '#2C3F31'}
                          strokeWidth={involvesSelected ? '0.55' : '0.25'}
                          strokeDasharray={a === 'Luar Negeri' || b === 'Luar Negeri' ? '1.2 1' : undefined}
                          opacity={involvesSelected ? 0.85 : 0.45}
                        />
                      );
                    })}

                    {/* 11 Interactive Region Pins */}
                    {ALL_REGION_IDS.map((rId) => {
                      const c = REGION_TEMPLATES[rId].mapCoords;
                      const isHere = loc.currentLocation === rId;
                      const isSelected = selectedRegion === rId;
                      const isHome = loc.primaryResidence === rId;
                      const fill = isHere ? '#D4AF37' : isSelected ? '#4ADE80' : '#EAE5D9';
                      const labelOffset: { dx: number; dy: number } =
                        rId === 'Jakarta'
                          ? { dx: -1.5, dy: -2.8 }
                          : rId === 'Bandung'
                          ? { dx: -4.2, dy: 3.6 }
                          : rId === 'Semarang'
                          ? { dx: 2.2, dy: -3.2 }
                          : rId === 'Magelang'
                          ? { dx: -2.2, dy: -2.6 }
                          : rId === 'Yogyakarta'
                          ? { dx: 1.6, dy: 4.5 }
                          : rId === 'Surabaya'
                          ? { dx: 3.2, dy: 3.6 }
                          : { dx: 0, dy: 3.5 };

                      return (
                        <g
                          key={rId}
                          data-region-pin={rId}
                          onClick={() => setSelectedRegion(rId)}
                          className="cursor-pointer"
                        >
                          {isSelected && (
                            <circle
                              cx={c.x}
                              cy={c.y}
                              r={3.2}
                              fill="none"
                              stroke="#D4AF37"
                              strokeWidth="0.45"
                            />
                          )}
                          {isHome && (
                            <circle
                              cx={c.x}
                              cy={c.y}
                              r={2.2}
                              fill="none"
                              stroke="#4ADE80"
                              strokeWidth="0.35"
                            />
                          )}
                          <circle
                            cx={c.x}
                            cy={c.y}
                            r={isHere || isSelected ? 1.5 : 1.15}
                            fill={fill}
                            stroke="#0B120E"
                            strokeWidth="0.35"
                          />
                          <text
                            x={c.x + labelOffset.dx}
                            y={c.y + labelOffset.dy}
                            textAnchor="middle"
                            fontSize="2.35"
                            fontWeight={isSelected || isHere ? 'bold' : 'normal'}
                            fill={isHere ? '#D4AF37' : isSelected ? '#4ADE80' : '#D5D8D2'}
                            paintOrder="stroke"
                            stroke="#0B120E"
                            strokeWidth="0.7"
                            strokeLinejoin="round"
                          >
                            {rId}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] text-[#9CA69B]">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#D4AF37]" /> Posisi Anda
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full border border-[#4ADE80]" /> Domisili Utama
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2 w-2 rounded-full bg-[#EAE5D9]" /> Kota Lainnya
                      </span>
                    </div>
                    <span>Klik pin kota untuk inspeksi &amp; rute</span>
                  </div>
                </div>

                {/* Quick 11-Region Chips for Keyboard/Screen-Reader & Small Screens */}
                <div className="flex flex-wrap gap-1.5">
                  {ALL_REGION_IDS.map((rId) => {
                    const active = selectedRegion === rId;
                    const isHere = loc.currentLocation === rId;
                    return (
                      <button
                        key={rId}
                        type="button"
                        data-region-select={rId}
                        onClick={() => setSelectedRegion(rId)}
                        className={`rounded border px-2 py-1 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111311]'
                            : isHere
                            ? 'border-[#D4AF37]/60 bg-[#202318] text-[#D4AF37]'
                            : 'border-[#2C352D] bg-[#141714] text-[#B2BBB0] hover:border-[#D4AF37]/60'
                        }`}
                      >
                        {rId}
                        {isHere ? ' ★' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Region Telemetry Card */}
              <div
                data-testid="selected-region-card"
                className="space-y-3 rounded-md border border-[#2C352D] bg-[#1E211D] p-4"
              >
                <div className="flex items-start justify-between gap-2 border-b border-[#2C352D] pb-2.5">
                  <div>
                    <div className="font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                      {tpl.islandGroup} · Template Visual {tpl.visualTemplate}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#F3F1EB]">{tpl.regionName}</h3>
                    <div className="text-[11px] text-[#9CA69B]">
                      {tpl.weatherProfile} · Populasi {regState.population.toLocaleString('id-ID')} jiwa
                    </div>
                  </div>
                  <div className="text-right font-mono text-[10px]">
                    <div className="rounded border border-[#343E35] bg-[#141714] px-2 py-0.5 font-bold text-[#4ADE80]">
                      {regState.activeEconomicCycle}
                    </div>
                    <div className="mt-1 text-[#9CA69B]">Dikunjungi: {regState.visitedCount}x</div>
                  </div>
                </div>

                {/* Regional Indices */}
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  {[
                    { label: 'Indeks Ekonomi', val: regState.economicIndex },
                    { label: 'Serapan Kerja', val: regState.employmentIndex },
                    { label: 'Biaya Hidup', val: regState.costOfLivingIndex },
                    { label: 'Indeks Properti', val: regState.housingPriceIndex },
                    { label: 'Infrastruktur', val: regState.infrastructureIndex },
                    { label: 'Pendidikan', val: regState.educationIndex },
                    { label: 'Kesehatan', val: regState.healthcareIndex },
                    { label: 'Permintaan Pasar', val: regState.businessDemandIndex },
                  ].map((idx) => (
                    <div
                      key={idx.label}
                      className="flex items-center justify-between rounded border border-[#2C352D] bg-[#141714] px-2.5 py-1.5"
                    >
                      <span className="text-[#9CA69B]">{idx.label}</span>
                      <span
                        className={`font-bold tabular-nums ${
                          idx.val >= 105 ? 'text-[#4ADE80]' : idx.val <= 75 ? 'text-[#FBBF24]' : 'text-[#EAE5D9]'
                        }`}
                      >
                        {idx.val}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Institutions & Major Employers */}
                <div className="space-y-1.5 text-xs">
                  <div>
                    <div className="mb-1 flex items-center gap-1 font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                      <Building2 className="h-3 w-3" />
                      <span>Institusi &amp; Perusahaan Utama</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {regState.availableInstitutions.map((inst) => (
                        <span
                          key={inst}
                          className="rounded border border-[#343E35] bg-[#141714] px-2 py-0.5 text-[10px] text-[#EAE5D9]"
                        >
                          {inst}
                        </span>
                      ))}
                      {regState.availableEmployers.map((emp) => (
                        <span
                          key={emp}
                          className="rounded border border-[#2A3F4B] bg-[#131C21] px-2 py-0.5 text-[10px] text-[#7DD3FC]"
                        >
                          {emp}
                        </span>
                      ))}
                    </div>
                  </div>

                  {regState.regionalEvents.length > 0 && (
                    <div>
                      <div className="mb-1 font-mono text-[10px] font-bold text-[#FBBF24] uppercase">
                        Dinamika Wilayah Terkini
                      </div>
                      <ul className="space-y-0.5 text-[11px] text-[#C8CFC6]">
                        {regState.regionalEvents.map((ev, i) => (
                          <li key={i}>• {ev}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Actions for Selected Region */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="goto-travel-tab"
                    onClick={() => setActiveTab('perjalanan')}
                    className="inline-flex items-center justify-center gap-1.5 rounded bg-[#D4AF37] px-3 py-2 text-xs font-bold text-[#111311] hover:bg-[#E5C150] cursor-pointer"
                  >
                    <Plane className="h-3.5 w-3.5" />
                    <span>Kunjungi {selectedRegion}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="goto-relocate-tab"
                    onClick={() => setActiveTab('relokasi')}
                    className="inline-flex items-center justify-center gap-1.5 rounded border border-[#49574A] bg-[#141714] px-3 py-2 text-xs font-semibold text-[#EAE5D9] hover:border-[#D4AF37] cursor-pointer"
                  >
                    <Home className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>Cek Relokasi</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'perjalanan' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 rounded-md border border-[#2C352D] bg-[#1E211D] p-4 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                    Kota Tujuan (Dari {loc.currentLocation})
                  </span>
                  <select
                    data-testid="travel-destination-select"
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value as DomicileRegionId)}
                    className="w-full rounded border border-[#364137] bg-[#111311] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#D4AF37] focus:outline-none"
                  >
                    {ALL_REGION_IDS.map((id) => (
                      <option key={id} value={id}>
                        {id} — {REGION_TEMPLATES[id].islandGroup}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                    Tujuan Perjalanan
                  </span>
                  <select
                    data-testid="travel-purpose-select"
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value as IntercityTripRecord['purpose'])}
                    className="w-full rounded border border-[#364137] bg-[#111311] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#D4AF37] focus:outline-none"
                  >
                    {TRIP_PURPOSES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                    Aktivitas Selama Transit
                  </span>
                  <select
                    data-testid="travel-activity-select"
                    value={activity}
                    onChange={(e) => setActivity(e.target.value as InTransitActivityId)}
                    className="w-full rounded border border-[#364137] bg-[#111311] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#D4AF37] focus:outline-none"
                  >
                    {IN_TRANSIT_ACTIVITIES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} ({a.effect})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {tripOptions.map((opt) => {
                  const canAfford = character.cashIdr >= opt.fareIdr;
                  const canGo = opt.available && canAfford;
                  return (
                    <div
                      key={opt.mode}
                      data-travel-card={opt.mode}
                      className={`flex flex-col justify-between rounded-md border p-3.5 ${
                        opt.available
                          ? 'border-[#343E35] bg-[#1E211D]'
                          : 'border-[#252D26] bg-[#141714] opacity-65'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-bold text-xs text-[#F3F1EB]">{opt.label}</h4>
                          <span className="font-mono text-xs font-bold text-[#D4AF37] shrink-0">
                            {opt.fareIdr === 0 ? 'GRATIS' : formatIdr(opt.fareIdr)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1 font-mono text-[10px] text-[#9CA69B]">
                          <div>Durasi: {opt.durationHours} jam</div>
                          <div>Berangkat: {String(opt.departureHour).padStart(2, '0')}:00</div>
                          <div>Nyaman: {opt.comfortScore}/100</div>
                          <div>Bagasi: {opt.baggageCapacityKg} kg</div>
                          <div>Lelah: +{opt.fatigueDelta}%</div>
                          <div>Risiko Tunda: {opt.delayRiskPct}%</div>
                        </div>
                        {!opt.available && opt.unavailableReason && (
                          <div className="rounded border border-[#453221] bg-[#211912] px-2 py-1 text-[10px] text-[#FBBF24]">
                            {opt.unavailableReason}
                          </div>
                        )}
                        {opt.available && !canAfford && (
                          <div className="rounded border border-[#7C2D2D] bg-[#241313] px-2 py-1 text-[10px] text-[#FCA5A5]">
                            Kas bersih kurang ({formatIdr(opt.fareIdr)})
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        data-travel-mode={opt.mode}
                        disabled={!canGo}
                        onClick={() => onIntercityTravel(opt, activity, purpose)}
                        className="mt-3 w-full rounded bg-[#D4AF37] px-3 py-1.5 text-xs font-bold text-[#111311] hover:bg-[#E5C150] disabled:opacity-40 cursor-pointer"
                      >
                        Berangkat ke {selectedRegion}
                      </button>
                    </div>
                  );
                })}
              </div>

              {(character.travelHistory ?? []).length > 0 && (
                <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-3.5 space-y-2">
                  <div className="font-mono text-[11px] font-bold text-[#D4AF37] uppercase">
                    Riwayat Perjalanan Antarkota ({character.travelHistory!.length})
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {character.travelHistory!.slice(0, 6).map((tr) => (
                      <div
                        key={tr.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#2C352D] bg-[#141714] px-3 py-1.5 font-mono text-[11px]"
                      >
                        <span>
                          <strong className="text-[#EAE5D9]">
                            {tr.origin} → {tr.destination}
                          </strong>{' '}
                          <span className="text-[#9CA69B]">({tr.mode} · {tr.purpose})</span>
                        </span>
                        <span className="text-[#D4AF37]">
                          {tr.dateLabel} · {tr.durationHours}j{tr.delayedHours > 0 ? ` (+${tr.delayedHours}j tunda)` : ''} ·{' '}
                          {tr.fareIdr > 0 ? formatIdr(tr.fareIdr) : 'Dinas'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'relokasi' && (
            <div className="space-y-4">
              <div className="rounded-md border border-[#2C352D] bg-[#1E211D] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] font-bold text-[#D4AF37] uppercase">
                      Simulasi Dampak Relokasi Domisili Permanen
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#F3F1EB]">
                      {relocPreview.origin} → {relocPreview.destination}
                    </h3>
                  </div>
                  <select
                    data-testid="relocation-target-select"
                    value={selectedRegion}
                    onChange={(e) => setSelectedRegion(e.target.value as DomicileRegionId)}
                    className="rounded border border-[#364137] bg-[#111311] px-3 py-1.5 text-xs text-[#F3F1EB] focus:border-[#D4AF37] focus:outline-none"
                  >
                    {ALL_REGION_IDS.map((id) => (
                      <option key={id} value={id}>
                        {id} ({REGION_TEMPLATES[id].islandGroup})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5 font-mono text-xs sm:grid-cols-4">
                  <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Biaya Pindahan</div>
                    <div className="font-bold text-[#D4AF37]">{formatIdr(relocPreview.movingCostIdr)}</div>
                  </div>
                  <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Delta Biaya Hidup</div>
                    <div
                      className={`font-bold ${
                        relocPreview.costOfLivingDeltaPct > 0 ? 'text-[#F87171]' : 'text-[#4ADE80]'
                      }`}
                    >
                      {relocPreview.costOfLivingDeltaPct >= 0 ? '+' : ''}
                      {relocPreview.costOfLivingDeltaPct}%
                    </div>
                  </div>
                  <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Delta Skala Gaji</div>
                    <div
                      className={`font-bold ${
                        relocPreview.salaryMultDeltaPct >= 0 ? 'text-[#4ADE80]' : 'text-[#FBBF24]'
                      }`}
                    >
                      {relocPreview.salaryMultDeltaPct >= 0 ? '+' : ''}
                      {relocPreview.salaryMultDeltaPct}%
                    </div>
                  </div>
                  <div className="rounded border border-[#2C352D] bg-[#141714] p-2.5">
                    <div className="text-[10px] text-[#9CA69B]">Delta Harga Properti</div>
                    <div className="font-bold text-[#EAE5D9]">
                      {relocPreview.housingIndexDeltaPct >= 0 ? '+' : ''}
                      {relocPreview.housingIndexDeltaPct}%
                    </div>
                  </div>
                </div>

                {relocPreview.spouseWarning && (
                  <div className="rounded border border-[#92400E] bg-[#241A10] px-3 py-2 text-xs text-[#FCD34D]">
                    {relocPreview.spouseWarning}
                  </div>
                )}
                {relocPreview.childrenSchoolWarning && (
                  <div className="rounded border border-[#2A4B5C] bg-[#131F26] px-3 py-2 text-xs text-[#7DD3FC]">
                    {relocPreview.childrenSchoolWarning}
                  </div>
                )}

                <label className="flex items-center gap-2 rounded border border-[#2C352D] bg-[#141714] px-3 py-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={moveFamilyTogether}
                    onChange={(e) => setMoveFamilyTogether(e.target.checked)}
                    className="h-4 w-4 accent-[#D4AF37]"
                  />
                  <span>
                    Ajak seluruh keluarga pindah bersama ke {selectedRegion} (jika tidak dicentang, keluarga tetap tinggal di {loc.familyResidence} — LDM)
                  </span>
                </label>

                {!relocPreview.feasible && relocPreview.reason && (
                  <div className="rounded border border-[#7C2D2D] bg-[#241313] px-3 py-2 text-xs text-[#FCA5A5]">
                    {relocPreview.reason}
                  </div>
                )}

                <button
                  type="button"
                  data-testid="execute-relocation-btn"
                  disabled={!relocPreview.feasible}
                  onClick={() => onRelocateRegion(selectedRegion, moveFamilyTogether)}
                  className="w-full rounded bg-[#D4AF37] px-4 py-2.5 text-xs font-bold text-[#111311] hover:bg-[#E5C150] disabled:opacity-40 cursor-pointer"
                >
                  Eksekusi Relokasi Domisili ke {selectedRegion} (-{formatIdr(relocPreview.movingCostIdr)})
                </button>
              </div>
            </div>
          )}

          {activeTab === 'berita' && (
            <div className="space-y-4">
              {/* Era Progression Strip */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { id: 'TRADITIONAL_TRANSITION', label: 'Pra-2016: Transisi Tradisional' },
                  { id: 'DIGITAL_EXPANSION', label: '2016–2027: Ekspansi Digital' },
                  { id: 'ADVANCED_TECHNOLOGY', label: '2028–2040: Teknologi Maju' },
                  { id: 'FUTURE_SOCIETY', label: '2041+: Masyarakat Masa Depan' },
                ].map((era) => {
                  const active = world.era === era.id;
                  return (
                    <div
                      key={era.id}
                      className={`rounded border px-3 py-2 font-mono text-[10px] ${
                        active
                          ? 'border-[#D4AF37] bg-[#222014] font-bold text-[#D4AF37]'
                          : 'border-[#2C352D] bg-[#141714] text-[#9CA69B]'
                      }`}
                    >
                      {era.label}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  ['SEMUA', 'EKONOMI', 'KETENAGAKERJAAN', 'BISNIS', 'INFRASTRUKTUR', 'TEKNOLOGI', 'SOSIAL'] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setNewsFilter(cat)}
                    className={`rounded border px-2.5 py-1 font-mono text-[10px] font-bold cursor-pointer ${
                      newsFilter === cat
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111311]'
                        : 'border-[#2C352D] bg-[#141714] text-[#9CA69B]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {newsItems.length === 0 ? (
                <div className="rounded border border-[#2C352D] bg-[#141714] p-4 text-xs text-[#9CA69B]">
                  Belum ada arsip berita nasional untuk kategori ini. Jalankan simulasi bulanan untuk memantau dinamika Nusantara.
                </div>
              ) : (
                <div className="space-y-2">
                  {newsItems.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-md border border-[#2C352D] bg-[#1E211D] p-3 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="font-bold text-[#D4AF37]">
                          [{n.category}] · {n.regionId}
                        </span>
                        <span className="text-[#9CA69B]">{n.dateLabel}</span>
                      </div>
                      <h4 className="text-xs font-bold text-[#F3F1EB]">{n.headline}</h4>
                      <p className="text-[11px] text-[#C8CFC6]">{n.summary}</p>
                      <div className="font-mono text-[10px] text-[#4ADE80]">Dampak: {n.impactSummary}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
