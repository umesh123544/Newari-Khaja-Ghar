export type RupeeDenomination = 5 | 10 | 20 | 50 | 100 | 500 | 1000;

interface NepaliNoteProps {
  value: RupeeDenomination;
  className?: string;
  compact?: boolean;
}

const NOTE_PALETTE: Record<
  RupeeDenomination,
  { bg: string; border: string; accent: string; nepaliNum: string; motif: string }
> = {
  5: {
    bg: '#F3E5D8',
    border: '#9A3412',
    accent: '#C2410C',
    nepaliNum: '५',
    motif: 'Yak',
  },
  10: {
    bg: '#EFE1D1',
    border: '#78350F',
    accent: '#B45309',
    nepaliNum: '१०',
    motif: 'Blackbuck',
  },
  20: {
    bg: '#FDE6D2',
    border: '#C2410C',
    accent: '#EA580C',
    nepaliNum: '२०',
    motif: 'Swamp Deer',
  },
  50: {
    bg: '#E2E8F0',
    border: '#1E40AF',
    accent: '#2563EB',
    nepaliNum: '५०',
    motif: 'Himalayan Thar',
  },
  100: {
    bg: '#DCFCE7',
    border: '#166534',
    accent: '#15803D',
    nepaliNum: '१००',
    motif: 'One-Horned Rhino',
  },
  500: {
    bg: '#FEF3C7',
    border: '#92400E',
    accent: '#B45309',
    nepaliNum: '५००',
    motif: 'Bengal Tiger',
  },
  1000: {
    bg: '#FCE7F3',
    border: '#9D174D',
    accent: '#BE185D',
    nepaliNum: '१०००',
    motif: 'Asian Elephant',
  },
};

export function NepaliNote({ value, className = 'w-24 h-12', compact = false }: NepaliNoteProps) {
  const style = NOTE_PALETTE[value];

  return (
    <div
      className={`relative rounded border-2 shadow-sm flex items-center justify-between px-2 py-1 select-none overflow-hidden ${className}`}
      style={{
        backgroundColor: style.bg,
        borderColor: style.border,
        color: '#1c1512',
      }}
    >
      {/* Subtle watermark mountain silhouette */}
      <svg
        viewBox="0 0 100 40"
        className="absolute inset-0 w-full h-full opacity-15 pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon points="10,40 35,10 60,40" fill={style.accent} />
        <polygon points="40,40 68,6 95,40" fill={style.accent} />
      </svg>

      <div className="relative z-10 flex flex-col leading-none">
        {!compact && (
          <span className="text-[7px] font-bold tracking-tight opacity-80">
            नेपाल राष्ट्र बैंक
          </span>
        )}
        <span className="text-xs font-extrabold font-mono-tabular" style={{ color: style.border }}>
          रु. {style.nepaliNum}
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-end leading-none">
        <span className="text-xs font-extrabold font-mono-tabular">
          Rs.{value}
        </span>
        {!compact && (
          <span className="text-[7px] opacity-70">{style.motif}</span>
        )}
      </div>
    </div>
  );
}
