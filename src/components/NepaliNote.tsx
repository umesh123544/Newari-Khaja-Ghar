export type RupeeDenomination = 5 | 10 | 20 | 50 | 100 | 500 | 1000;

interface NepaliNoteProps {
  value: RupeeDenomination;
  className?: string;
  compact?: boolean;
}

const NOTE_PALETTE: Record<
  RupeeDenomination,
  { bg: string; border: string; oval: string; nepaliNum: string }
> = {
  5: {
    bg: '#b9746b',
    border: '#7f3f38',
    oval: '#d6978f',
    nepaliNum: '५',
  },
  10: {
    bg: '#b5743c',
    border: '#784419',
    oval: '#d19864',
    nepaliNum: '१०',
  },
  20: {
    bg: '#d97c2b',
    border: '#93480b',
    oval: '#ec9f5b',
    nepaliNum: '२०',
  },
  50: {
    bg: '#5653b8',
    border: '#32307a',
    oval: '#7e7bd4',
    nepaliNum: '५०',
  },
  100: {
    bg: '#3f8f54',
    border: '#215930',
    oval: '#68b37b',
    nepaliNum: '१००',
  },
  500: {
    bg: '#9a8769',
    border: '#5f513b',
    oval: '#b7a68a',
    nepaliNum: '५००',
  },
  1000: {
    bg: '#6d6964',
    border: '#44403c',
    oval: '#8d8882',
    nepaliNum: '१०००',
  },
};

export function NepaliNote({
  value,
  className = 'w-28 h-14',
  compact = false,
}: NepaliNoteProps) {
  const style = NOTE_PALETTE[value];

  return (
    <div
      className={`relative rounded-md border-2 shadow-sm flex items-center justify-between px-2.5 py-1 select-none overflow-hidden text-white ${className}`}
      style={{
        backgroundColor: style.bg,
        borderColor: style.border,
      }}
    >
      {/* Left oval security watermark */}
      <div
        className="relative z-10 w-5 h-8 rounded-full opacity-75 shrink-0"
        style={{ backgroundColor: style.oval }}
        aria-hidden="true"
      />

      {/* Center large denomination */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center leading-none">
        {!compact && (
          <span className="self-end text-[8px] font-semibold tracking-tight text-white/90 -mt-0.5 mb-0.5">
            नेपाल राष्ट्र बैंक
          </span>
        )}
        <span
          className={`${
            compact ? 'text-sm' : 'text-lg'
          } font-extrabold font-mono-tabular tracking-tight drop-shadow-sm`}
        >
          {value}
        </span>
        <span className="self-end text-[9px] font-bold text-white/95 leading-none mt-0.5">
          रु {style.nepaliNum}
        </span>
      </div>
    </div>
  );
}
