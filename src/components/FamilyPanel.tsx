import { useState } from 'react';
import { Award, HeartPulse, Mail, MapPin, Shield, ShieldCheck, Swords, Target } from 'lucide-react';
import { AMBITION_CATALOG_V34 } from '../game/balancing';
import { formatIdr, type FamilyInteractionType, type LifeActionId } from '../game/engine';
import {
  ensureHealthProfile,
  INSURANCE_PLANS,
  type HealthFacilityId,
} from '../game/lifeExpansion';
import { ensureLocationProfile } from '../game/nation';
import { getMatraFullName, getRankDisplayName } from '../game/ranks';
import type { CharacterState, ParentingStyle, PlayerAmbitionId } from '../game/types';

interface FamilyPanelProps {
  character: CharacterState;
  onAction: (id: LifeActionId) => void;
  onInteractMember: (memberId: string, interaction: FamilyInteractionType) => void;
  onSparRival?: (rivalId: string) => void;
  onSetParentingStyle?: (style: ParentingStyle) => void;
  onDivorceSpouse?: (custody: 'BERSAMA' | 'HAK_ASUH_PEMAIN' | 'HAK_ASUH_MANTAN') => void;
  onSelectAmbition?: (ambitionId: PlayerAmbitionId) => void;
  onPurchaseInsurance?: (planId: string) => void;
  onToggleInsurance?: (policyId: string) => void;
  onClaimInsurance?: (policyId: string) => void;
  onVisitHealthFacility?: (facility: HealthFacilityId) => void;
  onRespondMessage?: (msgId: string, choiceId: string) => void;
}

export function FamilyPanel({
  character,
  onAction,
  onInteractMember,
  onSparRival,
  onSetParentingStyle,
  onDivorceSpouse,
  onSelectAmbition,
  onPurchaseInsurance,
  onToggleInsurance,
  onClaimInsurance,
  onVisitHealthFacility,
  onRespondMessage,
}: FamilyPanelProps) {
  const [confirmDivorce, setConfirmDivorce] = useState(false);
  const [custodyChoice, setCustodyChoice] = useState<
    'BERSAMA' | 'HAK_ASUH_PEMAIN' | 'HAK_ASUH_MANTAN'
  >('BERSAMA');
  const partner = character.family.find(
    (f) => f.relation === 'Pasangan' && f.alive
  );
  const isMarried = Boolean(partner && partner.trait.includes('Menikah'));
  const children = character.family.filter((f) => f.relation === 'Anak');
  const isToddler = character.age <= 5;
  const fatigue = Math.round(character.fatigue ?? 0);
  const chattedIds = character.yearlyFamilyChatIds ?? [];
  const rivals = character.rivals ?? [];
  const sparredRivals = character.yearlyRivalSparIds ?? [];
  const locProfile = ensureLocationProfile(character);
  const healthProfile = ensureHealthProfile(character);
  const policies = character.insurancePolicies ?? [];
  const messages = character.personalMessages ?? [];
  const ldmDualCareer =
    locProfile.primaryResidence !== locProfile.workplaceRegion ||
    locProfile.familyResidence !== locProfile.currentLocation;

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-[#F3F1EB]">
              KELUARGA, RIVAL &amp; PENERUS KETURUNAN
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#B2BBB0]">
              {isToddler
                ? `Fase Balita (0–5 Tahun): Jalin kedekatan dengan orang tua lewat cerita kepahlawanan, permainan anak, dan belajar berhitung (Bebas Lelah · 1x/tahun per orang).`
                : `Jalin kedekatan keluarga, pantau rival seangkatanmu, dan bina keturunanmu. Rekreasi bersama menurunkan Kelelahan dan memulihkan Mental.`}
            </p>
          </div>
          <div className="shrink-0 text-right font-mono text-xs tabular-nums text-[#C99A2E]">
            Kelelahan: {fatigue}%
          </div>
        </div>

        {/* Adult Relationship Actions (Age 6+ shows milestone / 19+ unlocks actions) */}
        {!isToddler && (
          <div className="mt-4 flex flex-wrap gap-2.5">
            {!partner && (
              <button
                type="button"
                disabled={character.age < 19}
                onClick={() => onAction('find_partner')}
                className="rounded-md bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {character.age < 19
                  ? 'Cari Pasangan (Min. Usia 19)'
                  : 'Cari Pasangan Hidup'}
              </button>
            )}

            {partner && !isMarried && (
              <button
                type="button"
                disabled={character.cashIdr < 5_000_000}
                onClick={() => onAction('marry')}
                className="rounded-md bg-[#C99A2E] px-4 py-2 text-xs font-bold text-[#111512] hover:bg-[#DFB244] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Menikah (Biaya Rp 5.000.000)
              </button>
            )}

            {partner && (
              <button
                type="button"
                disabled={children.length >= 4}
                onClick={() => onAction('have_child')}
                className="rounded-md border border-[#49574A] bg-[#202821] px-4 py-2 text-xs font-bold text-[#F3F1EB] hover:bg-[#2B362D] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {children.length >= 4
                  ? 'Maksimal 4 Keturunan'
                  : 'Memiliki Keturunan'}
              </button>
            )}

            {isMarried && onDivorceSpouse && !confirmDivorce && (
              <button
                type="button"
                data-testid="divorce-open-btn"
                onClick={() => setConfirmDivorce(true)}
                className="rounded-md border border-[#5B2323] bg-[#241313] px-3.5 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#321919] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ajukan Cerai
              </button>
            )}
          </div>
        )}

        {isMarried && onDivorceSpouse && confirmDivorce && (
          <div
            data-testid="divorce-confirm-box"
            className="mt-3 space-y-2 rounded-md border border-[#7C2D2D] bg-[#241313] p-3 text-xs"
          >
            <div className="font-bold text-[#FCA5A5]">
              Konfirmasi Perceraian &amp; Hak Asuh (Penyelesaian harta 35% kas)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'BERSAMA', label: 'Asuh Bersama' },
                  { id: 'HAK_ASUH_PEMAIN', label: 'Hak Asuh Pemain' },
                  { id: 'HAK_ASUH_MANTAN', label: 'Hak Asuh Mantan' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCustodyChoice(opt.id)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    custodyChoice === opt.id
                      ? 'border-[#D4AF37] bg-[#D4AF37] text-[#111311]'
                      : 'border-[#5B2323] bg-[#1A1010] text-[#EAE5D9]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                data-testid="divorce-confirm-btn"
                onClick={() => {
                  setConfirmDivorce(false);
                  onDivorceSpouse(custodyChoice);
                }}
                className="rounded bg-[#B91C1C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#DC2626] cursor-pointer"
              >
                Sahkan Perceraian
              </button>
              <button
                type="button"
                onClick={() => setConfirmDivorce(false)}
                className="rounded border border-[#49574A] bg-[#1C231D] px-3 py-1.5 text-xs text-[#EAE5D9] cursor-pointer"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {character.custodyStatus && (
          <div className="mt-2 font-mono text-[10px] text-[#9CA69B]">
            Catatan Status Hak Asuh: <span className="text-[#FBBF24]">{character.custodyStatus}</span>
          </div>
        )}

        <div
          data-testid="family-location-profile"
          className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#262E27] pt-2.5 font-mono text-[10px]"
        >
          <MapPin className="h-3.5 w-3.5 text-[#C99A2E]" />
          <span className="rounded border border-[#2C352D] bg-[#111512] px-2 py-0.5 text-[#EAE5D9]">
            Posisi: {locProfile.currentLocation}
          </span>
          <span className="rounded border border-[#2C352D] bg-[#111512] px-2 py-0.5 text-[#EAE5D9]">
            Rumah: {locProfile.primaryResidence}
          </span>
          <span className="rounded border border-[#2C352D] bg-[#111512] px-2 py-0.5 text-[#EAE5D9]">
            Kerja: {locProfile.workplaceRegion}
          </span>
          <span className="rounded border border-[#2C352D] bg-[#111512] px-2 py-0.5 text-[#EAE5D9]">
            Keluarga: {locProfile.familyResidence}
          </span>
          {ldmDualCareer && (
            <span className="rounded border border-[#7C5B10] bg-[#241D11] px-2 py-0.5 font-bold text-[#FCD34D]">
              PJJ / Dual-Career
            </span>
          )}
        </div>
      </div>

      {/* Ambisi Hidup & Gaya Asuh Anak (v34) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {onSelectAmbition && (
          <div
            data-testid="ambition-panel"
            className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C99A2E]">
                <Target className="h-3.5 w-3.5" />
                <span>Ambisi Hidup Aktif</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-[#4ADE80]">
                {character.ambition?.progressPct ?? 0}%
              </span>
            </div>
            <select
              aria-label="Ubah Ambisi Hidup"
              value={character.ambition?.activeId ?? 'PERWIRA_TINGGI'}
              onChange={(e) => onSelectAmbition(e.target.value as PlayerAmbitionId)}
              className="w-full rounded border border-[#364137] bg-[#111512] px-2.5 py-1.5 text-xs text-[#F3F1EB] focus:border-[#C99A2E] focus:outline-none"
            >
              {Object.values(AMBITION_CATALOG_V34).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#242C25]">
              <div
                className="h-full bg-[#C99A2E] transition-all"
                style={{ width: `${character.ambition?.progressPct ?? 0}%` }}
              />
            </div>
            <div className="text-[10px] text-[#9CA69B]">
              {AMBITION_CATALOG_V34[character.ambition?.activeId ?? 'PERWIRA_TINGGI']?.desc}
            </div>
          </div>
        )}

        {onSetParentingStyle && (
          <div
            data-testid="parenting-style-panel"
            className="rounded-lg border border-[#2C352D] bg-[#161B17] p-3.5 space-y-2"
          >
            <div className="text-xs font-bold text-[#C99A2E]">
              Gaya Asuh Anak ({children.length} Anak)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'OTORITER', label: 'Tegas Militer' },
                  { id: 'DEMOKRATIS', label: 'Demokratis' },
                  { id: 'PERMISIF', label: 'Permisif' },
                ] as { id: ParentingStyle; label: string }[]
              ).map((p) => {
                const active = (character.parentingStyle ?? 'DEMOKRATIS') === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-parenting-style={p.id}
                    onClick={() => onSetParentingStyle(p.id)}
                    className={`rounded border px-2 py-1.5 text-[10px] font-bold cursor-pointer ${
                      active
                        ? 'border-[#C99A2E] bg-[#C99A2E] text-[#111512]'
                        : 'border-[#313B32] bg-[#111512] text-[#B2BBB0] hover:border-[#C99A2E]'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[#9CA69B]">
              {character.parentingStyle === 'OTORITER'
                ? 'Menempa disiplin anak lebih cepat, risiko kedekatan sedikit renggang.'
                : character.parentingStyle === 'PERMISIF'
                ? 'Anak lebih ceria & santai, namun disiplin tumbuh lebih lambat.'
                : 'Seimbang: menumbuhkan harmoni keluarga dan kecerdasan anak.'}
            </p>
          </div>
        )}
      </div>

      {/* Rival Seangkatan Section */}
      <div
        data-testid="rivals-section"
        className="space-y-3 rounded-lg border border-[#343E35] bg-[#161B17] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C99A2E]">
              <Swords className="h-3.5 w-3.5 shrink-0" />
              <span>RIVAL SEANGKATAN ({rivals.length}/3)</span>
            </div>
            <p className="mt-0.5 text-xs text-[#B2BBB0]">
              Bandingkan perkembangan pangkat, skor Samapta, dan medali rekan seangkatanmu.
            </p>
          </div>
          <div className="font-mono text-[11px] tabular-nums text-[#9CA69B]">
            Kamu: {getRankDisplayName(character.rankOrder, character.matra)} · Samapta{' '}
            {character.samaptaScore} · {character.medals.length} Medali
          </div>
        </div>

        {rivals.length === 0 ? (
          <div className="rounded border border-[#283129] bg-[#111512] px-3 py-3 text-xs text-[#9CA69B]">
            3 Rival Seangkatan akan muncul otomatis saat memasuki usia SMA (15 tahun), Prolog
            Fast-Track 18 tahun, atau saat lulus Dikma TNI.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {rivals.map((r) => {
              const rivalRankName =
                r.rankOrder >= 0 ? getRankDisplayName(r.rankOrder, r.matra) : 'Taruna / SMA';
              const playerLeads =
                character.rankOrder > r.rankOrder ||
                (character.rankOrder === r.rankOrder &&
                  character.samaptaScore >= r.samaptaScore);
              const alreadySparred = sparredRivals.includes(r.id);

              return (
                <div
                  key={r.id}
                  data-rival-id={r.id}
                  className="flex flex-col justify-between rounded-md border border-[#2C352D] bg-[#111512] p-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="font-mono font-semibold text-[#C99A2E]">
                        {r.batchStage === 'DIKMA' ? getMatraFullName(r.matra) : 'Angkatan SMA'}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono font-bold ${
                          playerLeads
                            ? 'bg-[#1D3523] text-[#4ADE80]'
                            : 'bg-[#35201D] text-[#FCA5A5]'
                        }`}
                      >
                        {playerLeads ? 'Kamu Unggul' : 'Rival Unggul'}
                      </span>
                    </div>

                    <div className="font-display text-sm font-bold text-[#F3F1EB]">
                      {r.name}
                    </div>
                    <div className="text-[11px] text-[#9CA69B]">
                      {r.originCity} · {r.personality} · {r.korps}
                    </div>

                    <div className="space-y-1 border-t border-[#222A23] pt-2 font-mono text-[11px] tabular-nums">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[#9CA69B]">
                          <Shield className="h-3 w-3 text-[#C99A2E]" />
                          Pangkat
                        </span>
                        <span className="font-semibold text-[#F3F1EB]">{rivalRankName}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#9CA69B]">Samapta</span>
                        <span
                          className={
                            character.samaptaScore >= r.samaptaScore
                              ? 'text-[#4ADE80]'
                              : 'text-[#FBBF24]'
                          }
                        >
                          {r.samaptaScore}/100
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[#9CA69B]">
                          <Award className="h-3 w-3 text-[#C99A2E]" />
                          Medali
                        </span>
                        <span className="text-[#E5E3DC]">{r.medalsCount} Lencana</span>
                      </div>
                    </div>
                  </div>

                  {onSparRival && (
                    <button
                      type="button"
                      disabled={alreadySparred || fatigue >= 95}
                      onClick={() => onSparRival(r.id)}
                      className="mt-3 w-full rounded border border-[#3E4A3F] bg-[#1E261F] px-2.5 py-1.5 text-[11px] font-bold text-[#F3F1EB] hover:bg-[#2A352C] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                    >
                      {alreadySparred ? 'Sudah Sparring (1x/Thn)' : 'Ajak Sparring (+12% Lelah)'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Family Members List with Closeness & Phase-Appropriate Interactions */}
      <div className="space-y-3">
        {character.family.map((member) => {
          const alreadyChattedThisYear = chattedIds.includes(member.id);

          return (
            <div
              key={member.id}
              data-family-member={member.relation}
              className="space-y-3 rounded-lg border border-[#2C352D] bg-[#171C18] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#9CA69B]">
                    <span className="font-semibold text-[#C99A2E]">
                      {member.relation}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {member.alive ? `Usia ${member.age} Thn` : 'Almarhum / Almarhumah'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{member.trait}</span>
                  </div>
                  <h3 className="mt-0.5 font-display text-lg font-semibold text-[#F3F1EB]">
                    {member.name}
                  </h3>
                  <p className="text-xs text-[#B2BBB0]">{member.occupation}</p>
                  {member.statusTag && (
                    <p className="mt-1 text-[11px] font-semibold text-[#FBBF24]">
                      Status Biodata: {member.statusTag}
                    </p>
                  )}
                </div>

                {member.relation === 'Anak' && (
                  <div className="text-right font-mono text-[11px] tabular-nums text-[#9CA69B]">
                    <div>Bakat Warisan</div>
                    <div className="text-[#4ADE80]">
                      +{member.inheritedFitnessBonus} Fisik · +{member.inheritedDisciplineBonus} Disiplin
                    </div>
                  </div>
                )}
              </div>

              {member.alive && (
                <div className="space-y-2.5 border-t border-[#262F27] pt-3">
                  <div className="flex items-center gap-3">
                    <span className="w-20 text-[11px] text-[#9CA69B]">Kedekatan</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#242C25]">
                      <div
                        className="h-full bg-[#22C55E] transition-all duration-200"
                        style={{ width: `${member.closeness}%` }}
                      />
                    </div>
                    <span className="w-9 text-right font-mono text-[11px] font-semibold tabular-nums text-[#F3F1EB]">
                      {member.closeness}%
                    </span>
                  </div>

                  {isToddler ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={alreadyChattedThisYear}
                        onClick={() => onInteractMember(member.id, 'hero_story')}
                        aria-label={`Minta Cerita Kepahlawanan kepada ${member.name}`}
                        className="rounded border border-[#364137] bg-[#1F2620] px-2.5 py-1.5 text-[11px] font-semibold text-[#E5E3DC] hover:bg-[#2A342B] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        {alreadyChattedThisYear
                          ? 'Sudah Interaksi (1x/Thn)'
                          : 'Minta Cerita Kepahlawanan'}
                      </button>
                      <button
                        type="button"
                        disabled={alreadyChattedThisYear}
                        onClick={() => onInteractMember(member.id, 'play_soldier')}
                        aria-label={`Main Perang-perangan bersama ${member.name}`}
                        className="rounded border border-[#364137] bg-[#1F2620] px-2.5 py-1.5 text-[11px] font-semibold text-[#E5E3DC] hover:bg-[#2A342B] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        Main Perang-perangan
                      </button>
                      <button
                        type="button"
                        disabled={alreadyChattedThisYear}
                        onClick={() => onInteractMember(member.id, 'count_study')}
                        aria-label={`Belajar Berhitung bersama ${member.name}`}
                        className="rounded border border-[#364137] bg-[#1F2620] px-2.5 py-1.5 text-[11px] font-semibold text-[#E5E3DC] hover:bg-[#2A342B] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        Belajar Berhitung
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={alreadyChattedThisYear}
                        onClick={() => onInteractMember(member.id, 'chat')}
                        aria-label={`Ngobrol dengan ${member.name}`}
                        className="rounded border border-[#364137] bg-[#1F2620] px-2.5 py-1.5 text-[11px] font-semibold text-[#E5E3DC] hover:bg-[#2A342B] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        {alreadyChattedThisYear
                          ? 'Sudah Ngobrol (1x/Thn)'
                          : 'Ngobrol (-4% Lelah · 1x/Thn)'}
                      </button>
                      <button
                        type="button"
                        disabled={character.cashIdr < 1_000_000}
                        onClick={() => onInteractMember(member.id, 'gift')}
                        aria-label={`Beri Hadiah untuk ${member.name}`}
                        className="rounded border border-[#364137] bg-[#1F2620] px-2.5 py-1.5 text-[11px] font-semibold text-[#E5E3DC] hover:bg-[#2A342B] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        Beri Hadiah (Rp 1 Jt)
                      </button>
                      <button
                        type="button"
                        disabled={character.cashIdr < 500_000}
                        onClick={() => onInteractMember(member.id, 'quality_time')}
                        aria-label={`Akhir Pekan Bersama ${member.name}`}
                        className="rounded border border-[#364137] bg-[#1F2620] px-2.5 py-1.5 text-[11px] font-semibold text-[#E5E3DC] hover:bg-[#2A342B] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                      >
                        Rekreasi (Rp 500 Rb · -12% Lelah)
                      </button>
                      {member.relation === 'Anak' && (
                        <button
                          type="button"
                          disabled={fatigue >= 95}
                          onClick={() => onInteractMember(member.id, 'mentor')}
                          aria-label={`Bina Fisik & Disiplin ${member.name}`}
                          className="rounded border border-[#C99A2E]/60 bg-[#C99A2E]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#F3F1EB] hover:bg-[#C99A2E]/25 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                        >
                          Bina Fisik &amp; Disiplin Anak (+8% Lelah)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Kotak Masuk Komunikasi Pribadi (Personal Inbox) */}
      {onRespondMessage && (
        <div
          data-testid="personal-inbox-section"
          className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#C99A2E] uppercase">
              <Mail className="h-3.5 w-3.5" />
              <span>Kotak Masuk Komunikasi Pribadi ({messages.length})</span>
            </div>
            <span className="font-mono text-[10px] text-[#9CA69B]">
              Belum dibalas: {messages.filter((m) => !m.responded).length}
            </span>
          </div>
          {messages.length === 0 ? (
            <p className="text-xs text-[#9CA69B]">
              Belum ada pesan pribadi, telepon keluarga, atau undangan dinas yang masuk.
            </p>
          ) : (
            <div className="space-y-2.5">
              {messages.slice(0, 5).map((msg) => (
                <div
                  key={msg.id}
                  data-personal-msg={msg.id}
                  className="rounded border border-[#283129] bg-[#111512] p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
                    <span className="font-bold text-[#C99A2E]">
                      {msg.category} · {msg.senderName} ({msg.senderRole})
                    </span>
                    <span className={msg.responded ? 'text-[#4ADE80]' : 'text-[#FBBF24]'}>
                      {msg.responded ? 'Ditanggapi' : msg.regionId}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#F3F1EB]">{msg.title}</div>
                  <p className="text-[11px] text-[#B2BBB0]">{msg.body}</p>
                  {!msg.responded && msg.choices && msg.choices.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => onRespondMessage(msg.id, ch.id)}
                          className="rounded border border-[#C99A2E]/60 bg-[#202318] px-2.5 py-1 text-[10px] font-bold text-[#F3F1EB] hover:bg-[#2E3322] cursor-pointer"
                        >
                          {ch.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Fasilitas Kesehatan Regional (5 Layanan) */}
      {onVisitHealthFacility && (
        <div
          data-testid="health-facilities-section"
          className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#4ADE80] uppercase">
              <HeartPulse className="h-3.5 w-3.5" />
              <span>Fasilitas Kesehatan Regional ({locProfile.currentLocation})</span>
            </div>
            <span className="font-mono text-[10px] text-[#EAE5D9]">
              Status: {healthProfile.injuryStatus} · Risiko Kronis {healthProfile.chronicRiskPct}%
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                { id: 'PUSKESMAS', label: 'Puskesmas', cost: 'Rp 65 Rb', gain: '+5 Kes' },
                { id: 'KLINIK', label: 'Klinik Umum', cost: 'Rp 180 Rb', gain: '+7 Kes' },
                { id: 'KONSELING', label: 'Konseling Jiwa', cost: 'Rp 320 Rb', gain: '+12 Mental' },
                { id: 'CHECKUP', label: 'Medical Check-Up', cost: 'Rp 480 Rb', gain: '-2% Risiko' },
                { id: 'RUMAH_SAKIT', label: 'RS Rujukan', cost: 'Rp 650 Rb', gain: '+15 Kes / Pulih' },
              ] as { id: HealthFacilityId; label: string; cost: string; gain: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                data-health-facility={f.id}
                disabled={!character.alive || Boolean(character.prisonState)}
                onClick={() => onVisitHealthFacility(f.id)}
                className="rounded border border-[#283129] bg-[#111512] p-2.5 text-left hover:border-[#4ADE80] disabled:opacity-45 cursor-pointer"
              >
                <div className="text-xs font-bold text-[#F3F1EB]">{f.label}</div>
                <div className="font-mono text-[10px] text-[#4ADE80]">
                  {f.cost} · {f.gain}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Perlindungan Asuransi (5 Polis) */}
      {(onPurchaseInsurance || onToggleInsurance) && (
        <div
          data-testid="insurance-policies-section"
          className="rounded-lg border border-[#2C352D] bg-[#161B17] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#C99A2E] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Polis Asuransi &amp; Proteksi Risiko ({policies.filter((p) => p.active).length} Aktif)</span>
            </div>
          </div>
          <div className="space-y-2">
            {INSURANCE_PLANS.map((plan) => {
              const owned = policies.find((p) => p.category === plan.category);
              const currentDay = character.simClock?.totalDaysElapsed ?? 0;
              const waitRemaining = owned
                ? Math.max(0, owned.startDay + owned.waitingPeriodDays - currentDay)
                : 0;
              return (
                <div
                  key={plan.id}
                  data-insurance-plan={plan.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#283129] bg-[#111512] p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#F3F1EB]">{plan.planName}</div>
                    <div className="text-[11px] text-[#9CA69B]">
                      Premi {formatIdr(plan.monthlyPremiumIdr)}/bln · Plafon {formatIdr(plan.coverageLimitIdr)} · Tunggu {plan.waitingPeriodDays} hr
                    </div>
                    {owned && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[10px] text-[#C99A2E]">
                        <span>
                          {waitRemaining > 0 ? `Masa Tunggu: ${waitRemaining} hr lagi` : 'Status: Siap Klaim'}
                        </span>
                        <span>·</span>
                        <span>Diklaim: {formatIdr(owned.claimedTotalIdr)}</span>
                      </div>
                    )}
                  </div>
                  {owned ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onClaimInsurance && owned.active && plan.category !== 'JIWA' && (
                        <button
                          type="button"
                          data-claim-insurance={plan.id}
                          disabled={!character.alive || Boolean(character.prisonState)}
                          onClick={() => onClaimInsurance(owned.id)}
                          className="rounded border border-[#C99A2E]/70 bg-[#222417] px-2.5 py-1 text-[10px] font-bold text-[#FDE047] hover:bg-[#2F321E] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                        >
                          Ajukan Klaim
                        </button>
                      )}
                      {onToggleInsurance && (
                        <button
                          type="button"
                          onClick={() => onToggleInsurance(owned.id)}
                          className={`rounded border px-2.5 py-1 text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                            owned.active
                              ? 'border-[#2A4B33] bg-[#142318] text-[#4ADE80]'
                              : 'border-[#5B2323] bg-[#241313] text-[#FCA5A5]'
                          }`}
                        >
                          {owned.active ? 'Aktif (Nonaktifkan)' : 'Nonaktif (Aktifkan)'}
                        </button>
                      )}
                    </div>
                  ) : (
                    onPurchaseInsurance && (
                      <button
                        type="button"
                        disabled={character.cashIdr < plan.monthlyPremiumIdr || Boolean(character.prisonState)}
                        onClick={() => onPurchaseInsurance(plan.id)}
                        className="rounded bg-[#C99A2E] px-2.5 py-1 text-[10px] font-bold text-[#111512] hover:bg-[#DFB244] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        Aktifkan Polis
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
