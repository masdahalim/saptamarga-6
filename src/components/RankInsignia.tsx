import type { Matra } from '../game/types';
import { getRankDef } from '../game/ranks';

interface RankInsigniaProps {
  rankOrder: number;
  matra: Matra | null;
  size?: 'sm' | 'md' | 'lg';
}

export function GarudaCrestSvg({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M32 4L54 14V31C54 44.5 44.6 55.2 32 60C19.4 55.2 10 44.5 10 31V14L32 4Z"
        fill="#1B221C"
        stroke="#C99A2E"
        strokeWidth="2.5"
      />
      <path
        d="M32 9L49 16.5V30.5C49 41.2 41.8 49.8 32 54C22.2 49.8 15 41.2 15 30.5V16.5L32 9Z"
        fill="#121613"
        stroke="#64705F"
        strokeWidth="1"
      />
      {/* Stylized Wing Crest & Star */}
      <path
        d="M19 25L29 29L32 19L35 29L45 25L40 35L32 32L24 35L19 25Z"
        fill="#C99A2E"
      />
      <path
        d="M23 38H41L38 43H26L23 38Z"
        fill="#B91C1C"
      />
      <circle cx="32" cy="14.5" r="2.2" fill="#F2D06B" />
    </svg>
  );
}

export function RankInsignia({ rankOrder, matra, size = 'md' }: RankInsigniaProps) {
  const rank = getRankDef(rankOrder);
  const dims =
    size === 'sm' ? 'w-9 h-11' : size === 'lg' ? 'w-14 h-18' : 'w-11 h-14';

  const bgFill =
    matra === 'AL' ? '#132133' : matra === 'AU' ? '#1A2636' : '#1E2A1E';
  const strokeColor =
    rank.insigniaColor === 'red'
      ? '#DC2626'
      : rank.insigniaColor === 'gold'
      ? '#EAB308'
      : rank.insigniaColor === 'brass'
      ? '#F59E0B'
      : '#64748B';

  if (rank.order < 0) {
    return (
      <svg
        viewBox="0 0 44 56"
        className={`${dims} shrink-0`}
        aria-label="Tanda Pangkat Sipil"
      >
        <rect
          x="3"
          y="3"
          width="38"
          height="50"
          rx="4"
          fill="#222723"
          stroke="#475549"
          strokeWidth="2"
        />
        <circle cx="22" cy="28" r="7" stroke="#64748B" strokeWidth="2" fill="none" />
      </svg>
    );
  }

  const count = rank.insigniaCount;
  const items = Array.from({ length: count }, (_, i) => i);

  return (
    <svg
      viewBox="0 0 44 56"
      className={`${dims} shrink-0`}
      aria-label={`Tanda pangkat ${rank.names[matra ?? 'AD']}`}
    >
      {/* Shoulder board silhouette */}
      <path
        d="M6 12L22 4L38 12V51C38 52.1 37.1 53 36 53H8C6.9 53 6 52.1 6 51V12Z"
        fill={bgFill}
        stroke="#4B5548"
        strokeWidth="2"
      />
      {/* Top brass button */}
      <circle cx="22" cy="11" r="2.2" fill="#D4AF37" />

      {rank.insigniaShape === 'bar' &&
        items.map((idx) => {
          const y = 42 - idx * 7;
          return (
            <rect
              key={idx}
              x="11"
              y={y}
              width="22"
              height="4"
              rx="1"
              fill={strokeColor}
            />
          );
        })}

      {rank.insigniaShape === 'chevron' &&
        items.map((idx) => {
          const y = 43 - idx * 6.5;
          return (
            <path
              key={idx}
              d={`M11 ${y}L22 ${y - 6}L33 ${y}`}
              stroke={strokeColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          );
        })}

      {rank.insigniaShape === 'wavy' &&
        items.map((idx) => {
          const y = 40 - idx * 8;
          return (
            <path
              key={idx}
              d={`M10 ${y}Q16 ${y - 5} 22 ${y}T34 ${y}`}
              stroke={strokeColor}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
          );
        })}

      {rank.insigniaShape === 'melati' &&
        items.map((idx) => {
          const y = count === 1 ? 32 : count === 2 ? 38 - idx * 12 : 42 - idx * 10;
          return (
            <g key={idx} transform={`translate(22, ${y})`}>
              <polygon
                points="0,-5 1.8,-1.5 5.5,-1.5 2.5,1 3.6,4.8 0,2.5 -3.6,4.8 -2.5,1 -5.5,-1.5 -1.8,-1.5"
                fill={strokeColor}
              />
            </g>
          );
        })}

      {rank.insigniaShape === 'star' &&
        items.map((idx) => {
          const y =
            count === 1
              ? 33
              : count === 2
              ? 39 - idx * 12
              : count === 3
              ? 43 - idx * 10
              : 45 - idx * 8.5;
          return (
            <g key={idx} transform={`translate(22, ${y})`}>
              <polygon
                points="0,-4.8 1.4,-1.4 5,-1.4 2.1,0.8 3.2,4.4 0,2.2 -3.2,4.4 -2.1,0.8 -5,-1.4 -1.4,-1.4"
                fill="#FBBF24"
                stroke="#92400E"
                strokeWidth="0.6"
              />
            </g>
          );
        })}
    </svg>
  );
}
