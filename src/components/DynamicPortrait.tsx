import type {
  AvatarAccessory,
  AvatarConfig,
  AvatarHairStyle,
  AvatarSkinTone,
  CareerTrack,
  Gender,
  Matra,
  SchoolTrack,
} from '../game/types';

export const SKIN_TONE_OPTIONS: {
  id: AvatarSkinTone;
  label: string;
  fill: string;
  shade: string;
}[] = [
  { id: 'CERAH', label: 'Cerah', fill: '#F0C7A5', shade: '#D09B72' },
  { id: 'KUNING_LANGSAT', label: 'Kuning Langsat', fill: '#E4B589', shade: '#BE8758' },
  { id: 'SAWO_MATANG', label: 'Sawo Matang', fill: '#C99265', shade: '#9E683D' },
  { id: 'COKLAT_HANGAT', label: 'Coklat Hangat', fill: '#A87049', shade: '#7E4D2C' },
  { id: 'GELAP', label: 'Gelap Nusantara', fill: '#7D4E32', shade: '#56311B' },
];

export const HAIR_STYLE_OPTIONS: {
  id: AvatarHairStyle;
  labelMale: string;
  labelFemale: string;
}[] = [
  { id: 'CEPAK', labelMale: 'Cepak Militer', labelFemale: 'Pendek Kowad' },
  { id: 'RAPI', labelMale: 'Sisir Rapi', labelFemale: 'Bob Klasik' },
  { id: 'IKAT', labelMale: 'Belah Pinggir', labelFemale: 'Sanggul Rapi' },
  { id: 'TAKTIS', labelMale: 'Buzz Taktis', labelFemale: 'Hijab Taktis' },
];

export const ACCESSORY_OPTIONS: {
  id: AvatarAccessory;
  label: string;
}[] = [
  { id: 'POLOS', label: 'Polos' },
  { id: 'BARET', label: 'Baret Taktis' },
  { id: 'KACAMATA', label: 'Kacamata' },
];

interface DynamicPortraitProps {
  gender: Gender;
  avatarConfig?: AvatarConfig;
  size?: 'sm' | 'md' | 'lg' | 'hud';
  isSoldier?: boolean;
  age?: number;
  schoolTrack?: SchoolTrack;
  rankOrder?: number;
  matra?: Matra | null;
  track?: CareerTrack;
  korps?: string | null;
  fatigue?: number;
  health?: number;
  mental?: number;
  isPrisoner?: boolean;
  alive?: boolean;
  className?: string;
}

export function DynamicPortrait({
  gender,
  avatarConfig,
  size = 'md',
  isSoldier = false,
  age = 18,
  schoolTrack = 'NEGERI',
  rankOrder = -1,
  matra = null,
  track = 'SIPIL',
  korps = null,
  fatigue = 10,
  health = 85,
  mental = 80,
  isPrisoner = false,
  alive = true,
  className = '',
}: DynamicPortraitProps) {
  const skinSpec =
    SKIN_TONE_OPTIONS.find((s) => s.id === avatarConfig?.skinTone) ??
    SKIN_TONE_OPTIONS[2];
  const hairStyle: AvatarHairStyle = avatarConfig?.hairStyle ?? 'CEPAK';
  const accessory: AvatarAccessory = avatarConfig?.accessory ?? 'POLOS';
  const showGlasses =
    !isPrisoner && (Boolean(avatarConfig?.glasses) || accessory === 'KACAMATA' || age >= 58);

  const activeTni = isSoldier || (rankOrder >= 0 && track !== 'SIPIL');
  const isRetired = track === 'PENSIUN';
  const showBeret =
    !isPrisoner &&
    !isRetired &&
    (activeTni || accessory === 'BARET' || (age >= 15 && age <= 18 && schoolTrack === 'TARUNA_NUSANTARA'));

  const sizeClass =
    size === 'sm'
      ? 'h-10 w-10 sm:h-11 sm:w-11'
      : size === 'hud'
      ? 'h-16 w-16 sm:h-[72px] sm:w-[72px]'
      : size === 'lg'
      ? 'h-32 w-32 sm:h-36 sm:w-36'
      : 'h-16 w-16';

  const isHijab = gender === 'P' && hairStyle === 'TAKTIS';
  const isBalita = age <= 5;
  const isSdSmp = age >= 6 && age <= 14;
  const isSma = age >= 15 && age <= 18 && !activeTni;

  // Hair & aging tone shifts cleanly with age
  const hairColor =
    age >= 64
      ? '#C6C8C4'
      : age >= 50
      ? '#545350'
      : age >= 40
      ? '#2C2B29'
      : '#1B1A18';

  const isTiredOrStrained = fatigue >= 65 || health < 50 || mental < 35;
  const showMatureLines = age >= 38;
  const showElderLines = age >= 55;

  // Uniform palette by matra, career stage, and prison
  const uniformMain = isPrisoner
    ? '#C2410C'
    : isRetired
    ? '#2C332D'
    : activeTni
    ? matra === 'AL'
      ? '#1E334E'
      : matra === 'AU'
      ? '#28405C'
      : '#2E432C'
    : isBalita
    ? '#3E4D3B'
    : isSdSmp
    ? '#334155'
    : isSma && schoolTrack === 'TARUNA_NUSANTARA'
    ? '#524524'
    : isSma
    ? '#374151'
    : '#242C26';

  const uniformTrim = isPrisoner
    ? '#7C2D12'
    : activeTni && rankOrder >= 18
    ? '#D4AF37'
    : isSma && schoolTrack === 'TARUNA_NUSANTARA'
    ? '#EAB308'
    : '#C99A2E';

  const beretColor =
    korps === 'Kopassus' || korps === 'Marinir' || korps === 'Kopasgat'
      ? korps === 'Kopassus'
        ? '#6E1418'
        : korps === 'Marinir'
        ? '#5B1A33'
        : '#9A3412'
      : matra === 'AL'
      ? '#142640'
      : matra === 'AU'
      ? '#1D426E'
      : '#1D4728';

  const isOfficer = rankOrder >= 12;
  const isHighOfficer = rankOrder >= 15;
  const isGeneral = rankOrder >= 18;
  const starCount = rankOrder >= 21 ? 4 : rankOrder === 20 ? 3 : rankOrder === 19 ? 2 : rankOrder === 18 ? 1 : 0;

  return (
    <div
      data-testid="dynamic-portrait"
      className={`relative shrink-0 overflow-hidden rounded-md border border-[#3A453B] bg-[#131814] ${
        !alive ? 'grayscale contrast-125' : ''
      } ${sizeClass} ${className}`}
    >
      <svg
        viewBox="0 0 120 120"
        className="h-full w-full"
        role="img"
        aria-label={`Potret ${gender === 'L' ? 'Laki-laki' : 'Perempuan'}`}
      >
        <defs>
          <radialGradient id="portraitBgGlow" cx="50%" cy="40%" r="65%">
            <stop offset="0%" stopColor={isPrisoner ? '#2D1917' : '#243026'} />
            <stop offset="100%" stopColor="#0F1310" />
          </radialGradient>
          <linearGradient id="brassAccent" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F0D066" />
            <stop offset="100%" stopColor="#A67A1E" />
          </linearGradient>
        </defs>

        {/* Tactical archival backdrop */}
        <rect width="120" height="120" fill="url(#portraitBgGlow)" />
        <path d="M0 95 L120 76 L120 120 L0 120 Z" fill="#182019" opacity="0.7" />
        {/* Corner reticle marks */}
        <path
          d="M7 15 V7 H15 M105 7 H113 V15 M7 105 V113 H15 M105 113 H113 V105"
          stroke={isPrisoner ? '#EF4444' : '#D4AF37'}
          strokeOpacity="0.45"
          strokeWidth="1.4"
          fill="none"
        />

        {/* Female rear hair */}
        {!isPrisoner && gender === 'P' && hairStyle === 'IKAT' && (
          <circle cx="60" cy="40" r="14" fill={hairColor} />
        )}
        {!isPrisoner && gender === 'P' && hairStyle === 'RAPI' && (
          <path d="M34 50 C32 76 37 87 42 89 L78 89 C83 87 88 76 86 50 Z" fill={hairColor} />
        )}
        {isHijab && (
          <path d="M30 56 C30 25 42 18 60 18 C78 18 90 25 90 56 L94 99 L26 99 Z" fill="#2A342B" />
        )}

        {/* Shoulders & Uniform Torso */}
        <path
          d={
            activeTni
              ? 'M14 120 C17 90 35 84 60 84 C85 84 103 90 106 120 Z'
              : 'M18 120 C21 93 36 87 60 87 C84 87 99 93 102 120 Z'
          }
          fill={uniformMain}
        />

        {/* Uniform lapels, shirt & tie */}
        <path
          d="M46 86 L60 108 L74 86"
          fill={
            isPrisoner
              ? '#9A3412'
              : isSdSmp || isSma || (activeTni && matra === 'AL')
              ? '#EAE6DC'
              : activeTni
              ? '#1C281B'
              : '#19201B'
          }
          opacity={isSdSmp || isSma ? 0.92 : 1}
        />
        {(activeTni || isRetired || (isSma && schoolTrack === 'TARUNA_NUSANTARA')) && !isPrisoner && (
          <>
            <path d="M58 95 L62 95 L63 116 L57 116 Z" fill="#151716" />
            <path d="M44 86 L55 103 M76 86 L65 103" stroke={uniformTrim} strokeWidth="1.4" fill="none" />
          </>
        )}

        {/* Shoulder Epaulettes & Rank Insignia */}
        {activeTni && !isPrisoner && (
          <g>
            <rect x="21" y="90" width="16" height="6.5" rx="1.5" transform="rotate(-14 29 93)" fill="#141B15" stroke={uniformTrim} strokeWidth="0.9" />
            <rect x="83" y="90" width="16" height="6.5" rx="1.5" transform="rotate(14 91 93)" fill="#141B15" stroke={uniformTrim} strokeWidth="0.9" />
            {isGeneral ? (
              <>
                {Array.from({ length: Math.min(3, starCount) }).map((_, idx) => (
                  <circle key={`l${idx}`} cx={24 + idx * 4.5} cy={93.5 - idx * 0.9} r="1.4" fill="url(#brassAccent)" />
                ))}
                {Array.from({ length: Math.min(3, starCount) }).map((_, idx) => (
                  <circle key={`r${idx}`} cx={86 + idx * 4.5} cy={91.5 + idx * 0.9} r="1.4" fill="url(#brassAccent)" />
                ))}
              </>
            ) : isOfficer ? (
              <>
                <rect x="26" y="91" width="5" height="3.2" rx="0.6" transform="rotate(-14 29 93)" fill="url(#brassAccent)" />
                <rect x="88" y="91" width="5" height="3.2" rx="0.6" transform="rotate(14 91 93)" fill="url(#brassAccent)" />
                {isHighOfficer && (
                  <>
                    <circle cx="33" cy="92" r="1.3" fill="url(#brassAccent)" />
                    <circle cx="86" cy="92" r="1.3" fill="url(#brassAccent)" />
                  </>
                )}
              </>
            ) : (
              <>
                <path d="M24 94 L28 91 L32 94" stroke="#DC2626" strokeWidth="1.4" fill="none" />
                <path d="M88 94 L92 91 L96 94" stroke="#DC2626" strokeWidth="1.4" fill="none" />
              </>
            )}
            {/* Breast pocket ribbon bar */}
            <rect x="69" y="106" width="14" height="3.5" rx="0.5" fill="#991B1B" />
            <rect x="74" y="106" width="4.5" height="3.5" fill="#D4AF37" />
            <rect x="79" y="106" width="4" height="3.5" fill="#1D4ED8" />
          </g>
        )}

        {isHijab && !isPrisoner && (
          <path d="M32 82 C42 98 78 98 88 82 L94 120 L26 120 Z" fill="#2F3B30" />
        )}

        {/* Neck + neck shadow */}
        <rect x="51" y="72" width="18" height="20" rx="5" fill={skinSpec.shade} />
        <path d="M51 77 Q60 83 69 77" fill="#000000" opacity="0.16" />

        {/* Ears */}
        {!isHijab && (
          <>
            <ellipse cx="37" cy="57" rx="4" ry="7" fill={skinSpec.shade} />
            <ellipse cx="83" cy="57" rx="4" ry="7" fill={skinSpec.shade} />
          </>
        )}

        {/* Head & Jaw */}
        <path
          d={
            gender === 'L'
              ? 'M38 45 C38 30 47 24 60 24 C73 24 82 30 82 45 L81 62 C80 74 71 81 60 81 C49 81 40 74 39 62 Z'
              : 'M39 46 C39 31 48 25 60 25 C72 25 81 31 81 46 L79 62 C78 73 70 80 60 80 C50 80 42 73 41 62 Z'
          }
          fill={skinSpec.fill}
        />

        {/* Cheekbone & jaw contouring */}
        <path
          d="M42 62 C44 74 52 79 60 79 C68 79 76 74 78 62"
          stroke={skinSpec.shade}
          strokeWidth="1.6"
          fill="none"
          opacity="0.45"
        />

        {/* Forehead & smile aging lines */}
        {showMatureLines && (
          <g stroke={skinSpec.shade} strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.65">
            <path d="M49 38 Q60 36.5 71 38" />
            <path d="M47 64 Q45 68 48 72" />
            <path d="M73 64 Q75 68 72 72" />
          </g>
        )}
        {showElderLines && (
          <g stroke={skinSpec.shade} strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.75">
            <path d="M48 34 Q60 32.5 72 34" />
            <path d="M41 54 L44 55 M76 55 L79 54" />
          </g>
        )}

        {/* Eyes, Eyebrows & Fatigue Under-eye Shadows */}
        {isTiredOrStrained && (
          <g fill={skinSpec.shade} opacity="0.55">
            <ellipse cx="50" cy="56.5" rx="4.5" ry="1.6" />
            <ellipse cx="70" cy="56.5" rx="4.5" ry="1.6" />
          </g>
        )}
        <path
          d={isTiredOrStrained ? 'M45 48.5 Q50 47 55 48' : 'M45 47.5 Q50 44.5 55 47'}
          stroke={age >= 64 ? '#8E8E8A' : '#1E1D1B'}
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={isTiredOrStrained ? 'M65 48 Q70 47 75 48.5' : 'M65 47 Q70 44.5 75 47.5'}
          stroke={age >= 64 ? '#8E8E8A' : '#1E1D1B'}
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
        <ellipse cx="50" cy="53" rx="3.2" ry={isTiredOrStrained ? 1.9 : 2.5} fill="#EAE8E1" />
        <ellipse cx="70" cy="53" rx="3.2" ry={isTiredOrStrained ? 1.9 : 2.5} fill="#EAE8E1" />
        <circle cx="50" cy="53" r="1.9" fill="#181918" />
        <circle cx="70" cy="53" r="1.9" fill="#181918" />
        <circle cx="50.7" cy="52.3" r="0.65" fill="#FFFFFF" />
        <circle cx="70.7" cy="52.3" r="0.65" fill="#FFFFFF" />

        {/* Nose & Mouth expression */}
        <path d="M60 52.5 L58.5 62 L61.5 63" stroke={skinSpec.shade} strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <path
          d={
            isPrisoner || isTiredOrStrained
              ? 'M53 70.5 Q60 68.5 67 70.5'
              : gender === 'L'
              ? 'M53 69 Q60 71.2 67 69'
              : 'M54 69 Q60 71.8 66 69'
          }
          stroke="#724236"
          strokeWidth="1.8"
          strokeLinecap="round"
          fill="none"
        />

        {/* Hair Front Silhouettes */}
        {!isHijab && gender === 'L' && hairStyle === 'CEPAK' && (
          <path d="M38 46 C38 28 47 22 60 22 C73 22 82 28 82 46 C80 37 74 33 60 33 C46 33 40 37 38 46 Z" fill={hairColor} />
        )}
        {!isHijab && gender === 'L' && hairStyle === 'RAPI' && (
          <path d="M37 47 C36 27 48 19 62 20 C75 21 84 29 82 46 C77 35 66 32 52 35 C44 37 40 41 37 47 Z" fill={hairColor} />
        )}
        {!isHijab && gender === 'L' && hairStyle === 'IKAT' && (
          <path d="M37 48 C36 27 46 19 60 20 C76 20 84 29 82 47 C75 38 69 33 60 36 C51 33 44 38 37 48 Z" fill={hairColor} />
        )}
        {!isHijab && gender === 'L' && hairStyle === 'TAKTIS' && (
          <path d="M38 42 C39 27 48 22 60 22 C72 22 81 27 82 42 C77 36 70 35 60 35 C50 35 43 36 38 42 Z" fill={hairColor} />
        )}

        {!isHijab && gender === 'P' && hairStyle === 'CEPAK' && (
          <path d="M38 48 C38 28 47 22 60 22 C73 22 82 28 82 48 C80 39 73 34 60 34 C47 34 40 39 38 48 Z" fill={hairColor} />
        )}
        {!isHijab && gender === 'P' && hairStyle === 'RAPI' && (
          <path d="M37 52 C36 28 46 21 60 21 C74 21 84 28 83 52 C79 38 71 33 60 34 C49 33 41 38 37 52 Z" fill={hairColor} />
        )}
        {!isHijab && gender === 'P' && hairStyle === 'IKAT' && (
          <path d="M38 48 C38 27 47 22 60 22 C73 22 82 27 82 48 C77 37 68 33 60 36 C52 33 43 37 38 48 Z" fill={hairColor} />
        )}

        {/* Silver temple streaks at 48+ */}
        {!isHijab && age >= 48 && age < 64 && (
          <>
            <path d="M38 42 L41 48" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M82 42 L79 48" stroke="#CBD5E1" strokeWidth="1.5" strokeLinecap="round" />
          </>
        )}

        {isHijab && (
          <path d="M39 46 C39 32 48 26 60 26 C72 26 81 32 81 46" stroke="#3C4D3D" strokeWidth="3" fill="none" />
        )}

        {/* Tactical / Service Beret */}
        {showBeret && (
          <g data-testid="portrait-baret">
            <path
              d="M32 37 C29 21 48 13 70 15 C86 17 92 26 85 35 C72 30 47 30 32 37 Z"
              fill={beretColor}
              stroke="#0F1410"
              strokeWidth="1.2"
            />
            <path d="M34 36 C47 30 71 30 84 35" stroke="#0B0E0C" strokeWidth="2.6" fill="none" />
            {/* Brass Emblem */}
            <rect x="65" y="21" width="7" height="7.5" rx="1.2" fill="url(#brassAccent)" stroke="#523A0C" strokeWidth="0.6" />
            <circle cx="68.5" cy="24.7" r="1.4" fill="#7C2D12" />
          </g>
        )}

        {/* Glasses */}
        {showGlasses && (
          <g data-testid="portrait-glasses">
            <rect
              x="42"
              y="47"
              width="15"
              height="10.5"
              rx="2.5"
              fill="#93C5FD"
              fillOpacity="0.16"
              stroke="#D8D2C5"
              strokeWidth="1.7"
            />
            <rect
              x="63"
              y="47"
              width="15"
              height="10.5"
              rx="2.5"
              fill="#93C5FD"
              fillOpacity="0.16"
              stroke="#D8D2C5"
              strokeWidth="1.7"
            />
            <line x1="57" y1="51.5" x2="63" y2="51.5" stroke="#D8D2C5" strokeWidth="1.7" />
            <line x1="38" y1="51" x2="42" y2="51.5" stroke="#D8D2C5" strokeWidth="1.4" />
            <line x1="78" y1="51.5" x2="82" y2="51" stroke="#D8D2C5" strokeWidth="1.4" />
          </g>
        )}

        {/* Prison Steel Bars */}
        {isPrisoner && (
          <g opacity="0.82">
            <rect x="14" y="0" width="4" height="120" fill="#52525B" />
            <rect x="38" y="0" width="4" height="120" fill="#52525B" />
            <rect x="62" y="0" width="4" height="120" fill="#52525B" />
            <rect x="86" y="0" width="4" height="120" fill="#52525B" />
            <rect x="106" y="0" width="4" height="120" fill="#52525B" />
          </g>
        )}
      </svg>
    </div>
  );
}
