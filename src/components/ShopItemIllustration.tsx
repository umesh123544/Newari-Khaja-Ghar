import type { DecorId, EquipmentId } from '../game/data';

interface DecorIllustrationProps {
  decorId: DecorId;
  className?: string;
}

interface EquipmentIllustrationProps {
  equipmentId: EquipmentId;
  className?: string;
}

export function DecorIllustration({
  decorId,
  className = 'w-11 h-11',
}: DecorIllustrationProps) {
  switch (decorId) {
    case 'chalkboard_menu':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Hanging cord & brass hook */}
          <circle cx="32" cy="7" r="2.2" fill="#d97706" stroke="#78350f" strokeWidth="1" />
          <path d="M18 16 L32 7 L46 16" fill="none" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
          {/* Carved Newari wood frame */}
          <rect x="11" y="15" width="42" height="40" rx="4" fill="#6d3a1a" stroke="#3f1e0a" strokeWidth="1.6" />
          <rect x="15" y="19" width="34" height="30" rx="2" fill="#1e2924" stroke="#451a03" strokeWidth="1.2" />
          {/* Chalk header & menu lines */}
          <rect x="21" y="22.5" width="22" height="2.4" rx="1.2" fill="#fde68a" />
          <circle cx="19" cy="30" r="1.4" fill="#f59e0b" />
          <rect x="23" y="29" width="14" height="2" rx="1" fill="#e7e5e4" />
          <rect x="40" y="29" width="6" height="2" rx="1" fill="#86efac" />
          <circle cx="19" cy="36" r="1.4" fill="#f59e0b" />
          <rect x="23" y="35" width="12" height="2" rx="1" fill="#e7e5e4" />
          <rect x="40" y="35" width="6" height="2" rx="1" fill="#86efac" />
          <circle cx="19" cy="42" r="1.4" fill="#f59e0b" />
          <rect x="23" y="41" width="15" height="2" rx="1" fill="#e7e5e4" />
          <rect x="40" y="41" width="6" height="2" rx="1" fill="#86efac" />
          {/* Chalk piece on bottom ledge */}
          <rect x="9" y="51" width="46" height="4.5" rx="1.8" fill="#7c421d" stroke="#3f1e0a" strokeWidth="1.2" />
          <rect x="37" y="48.5" width="8" height="2.6" rx="1" fill="#fafaf9" stroke="#d6d3d1" strokeWidth="0.6" />
        </svg>
      );

    case 'marigold_garland':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Draping twine */}
          <path d="M6 16 Q32 46 58 16" fill="none" stroke="#65a30d" strokeWidth="2.4" strokeLinecap="round" />
          {/* Green mango leaves */}
          <ellipse cx="15" cy="24" rx="5" ry="2.2" transform="rotate(-35 15 24)" fill="#15803d" />
          <ellipse cx="32" cy="34" rx="5.5" ry="2.4" fill="#16a34a" />
          <ellipse cx="49" cy="24" rx="5" ry="2.2" transform="rotate(35 49 24)" fill="#15803d" />
          {/* Left & Right hanging tassels */}
          <line x1="12" y1="22" x2="12" y2="42" stroke="#15803d" strokeWidth="1.6" />
          <line x1="52" y1="22" x2="52" y2="42" stroke="#15803d" strokeWidth="1.6" />
          {/* Marigold blooms */}
          {[
            { cx: 12, cy: 19, c1: '#f97316', c2: '#fbbf24', r: 5.8 },
            { cx: 20, cy: 27, c1: '#fb923c', c2: '#fde047', r: 6 },
            { cx: 32, cy: 31, c1: '#ea580c', c2: '#facc15', r: 7 },
            { cx: 44, cy: 27, c1: '#fb923c', c2: '#fde047', r: 6 },
            { cx: 52, cy: 19, c1: '#f97316', c2: '#fbbf24', r: 5.8 },
            { cx: 12, cy: 32, c1: '#ea580c', c2: '#fbbf24', r: 4.8 },
            { cx: 52, cy: 32, c1: '#ea580c', c2: '#fbbf24', r: 4.8 },
            { cx: 12, cy: 42, c1: '#f59e0b', c2: '#fef08a', r: 4.3 },
            { cx: 52, cy: 42, c1: '#f59e0b', c2: '#fef08a', r: 4.3 },
          ].map((b, i) => (
            <g key={i}>
              <circle cx={b.cx} cy={b.cy} r={b.r} fill={b.c1} stroke="#c2410c" strokeWidth="0.9" />
              <circle cx={b.cx} cy={b.cy} r={b.r * 0.62} fill={b.c2} />
              <circle cx={b.cx - 1.3} cy={b.cy - 1} r={b.r * 0.22} fill="#fff7ed" opacity="0.7" />
            </g>
          ))}
        </svg>
      );

    case 'sukul_falcha':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Carved wooden Falcha bench legs */}
          <rect x="11" y="38" width="6" height="16" rx="1.5" fill="#4a2810" stroke="#2c1608" strokeWidth="1.2" />
          <rect x="47" y="38" width="6" height="16" rx="1.5" fill="#4a2810" stroke="#2c1608" strokeWidth="1.2" />
          <rect x="15" y="43" width="34" height="4" rx="1" fill="#5c3317" />
          {/* Timber Falcha top */}
          <rect x="7" y="33" width="50" height="7" rx="2.5" fill="#7c421d" stroke="#3f1e0a" strokeWidth="1.4" />
          {/* Woven straw Sukul mat unrolled on top */}
          <path d="M12 24 L52 24 L55 34 L9 34 Z" fill="#eab308" stroke="#92400e" strokeWidth="1.2" />
          {/* Straw weave stripes & Newari crimson border */}
          <line x1="11" y1="27" x2="53" y2="27" stroke="#b91c1c" strokeWidth="2" />
          <line x1="10" y1="31" x2="54" y2="31" stroke="#ca8a04" strokeWidth="1.5" strokeDasharray="3 2" />
          {/* Rolled Sukul bolster cushion on side */}
          <ellipse cx="48" cy="24" rx="5.5" ry="4" fill="#b91c1c" stroke="#7f1d1d" strokeWidth="1.2" />
          <ellipse cx="48" cy="24" rx="2.5" ry="1.8" fill="#fbbf24" />
          {/* Carved backdrop rail */}
          <rect x="10" y="13" width="44" height="5" rx="2" fill="#5c3317" stroke="#3f1e0a" strokeWidth="1.2" />
          <rect x="14" y="18" width="4" height="6" fill="#4a2810" />
          <rect x="30" y="18" width="4" height="6" fill="#4a2810" />
          <rect x="46" y="18" width="4" height="6" fill="#4a2810" />
        </svg>
      );

    case 'sukunda_lamps':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Warm flame halo */}
          <circle cx="44" cy="23" r="10" fill="#fde047" opacity="0.32" />
          {/* Arched Sukunda backplate (Prabhamandal) */}
          <path d="M16 42 C15 24, 21 13, 28 11 C35 13, 39 24, 38 42 Z" fill="#d97706" stroke="#78350f" strokeWidth="1.5" />
          <path d="M19.5 40 C19 26, 23 17, 28 15 C33 17, 35 26, 34.5 40 Z" fill="#fbbf24" opacity="0.85" />
          {/* Ganesh emblem on stem */}
          <circle cx="28" cy="28" r="5" fill="#b45309" stroke="#78350f" strokeWidth="1" />
          <circle cx="28" cy="27.5" r="2.2" fill="#fde047" />
          {/* Pedestal base */}
          <path d="M22 44 L36 44 L40 53 L18 53 Z" fill="#ca8a04" stroke="#78350f" strokeWidth="1.4" />
          <rect x="15" y="52" width="28" height="4.5" rx="2" fill="#eab308" stroke="#78350f" strokeWidth="1.3" />
          {/* Brass oil cup & long spout */}
          <path d="M21 38 L46 38 L42 44 L23 44 Z" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
          <path d="M44 38 L52 34 L48 41 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          {/* Wick + glowing flame */}
          <line x1="47" y1="35" x2="45" y2="30" stroke="#451a03" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M45 14 C49 20, 50 28, 45 31 C40 28, 41 20, 45 14 Z" fill="#f97316" />
          <path d="M45 18 C47.5 22, 48 27, 45 29.5 C42 27, 42.5 22, 45 18 Z" fill="#fef08a" />
        </svg>
      );

    case 'ankhi_jhyal':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Dachi Appa red brick surround */}
          <rect x="7" y="9" width="50" height="46" rx="4" fill="#9a3412" stroke="#5c1d0c" strokeWidth="1.5" />
          {/* Outer carved dark Newari timber frame */}
          <rect x="12" y="13" width="40" height="38" rx="2" fill="#4a2511" stroke="#261105" strokeWidth="1.6" />
          {/* Stepped pagoda cornice top */}
          <path d="M9 14 L15 9 L49 9 L55 14 Z" fill="#3b1b0a" stroke="#d97706" strokeWidth="1" />
          {/* Inner lattice window cutout */}
          <rect x="19" y="19" width="26" height="26" fill="#180b04" stroke="#92400e" strokeWidth="1.4" />
          {/* Ankhi Jhyal intricate golden-brown diagonal lattice */}
          <g stroke="#b4692e" strokeWidth="1.8">
            <line x1="19" y1="27" x2="27" y2="19" />
            <line x1="19" y1="36" x2="36" y2="19" />
            <line x1="19" y1="45" x2="45" y2="19" />
            <line x1="28" y1="45" x2="45" y2="28" />
            <line x1="37" y1="45" x2="45" y2="37" />
            <line x1="37" y1="19" x2="45" y2="27" />
            <line x1="28" y1="19" x2="45" y2="36" />
            <line x1="19" y1="19" x2="45" y2="45" />
            <line x1="19" y1="28" x2="36" y2="45" />
            <line x1="19" y1="37" x2="27" y2="45" />
          </g>
          {/* Center lotus rosette */}
          <circle cx="32" cy="32" r="4.5" fill="#7c421d" stroke="#f59e0b" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="1.8" fill="#fde047" />
          {/* Decorative sill */}
          <rect x="10" y="48" width="44" height="4.5" rx="1.5" fill="#3b1b0a" stroke="#261105" strokeWidth="1.2" />
        </svg>
      );

    case 'dhaka_tihar':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Dhaka cloth scalloped canopy */}
          <path
            d="M6 11 H58 V27 Q51.5 34 45 27 Q38.5 34 32 27 Q25.5 34 19 27 Q12.5 34 6 27 Z"
            fill="#b91c1c"
            stroke="#7f1d1d"
            strokeWidth="1.4"
          />
          {/* Traditional Dhaka geometric diamond weave */}
          {[14, 26, 38, 50].map((dx) => (
            <g key={dx}>
              <polygon points={`${dx},14 ${dx + 4},19 ${dx},24 ${dx - 4},19`} fill="#fbbf24" />
              <polygon points={`${dx},16.5 ${dx + 2},19 ${dx},21.5 ${dx - 2},19`} fill="#f8fafc" />
            </g>
          ))}
          <line x1="7" y1="13" x2="57" y2="13" stroke="#fde047" strokeWidth="1.5" strokeDasharray="3 2" />
          {/* Tihar fairy light wire */}
          <path d="M7 33 Q32 45 57 33" fill="none" stroke="#3f2b1d" strokeWidth="1.8" />
          <path d="M10 44 Q32 56 54 44" fill="none" stroke="#3f2b1d" strokeWidth="1.6" />
          {/* Glowing Tihar bulbs */}
          {[
            { cx: 12, cy: 36, fill: '#fde047' },
            { cx: 22, cy: 39, fill: '#f97316' },
            { cx: 32, cy: 40, fill: '#ef4444' },
            { cx: 42, cy: 39, fill: '#fde047' },
            { cx: 52, cy: 36, fill: '#22c55e' },
            { cx: 16, cy: 48, fill: '#ef4444' },
            { cx: 27, cy: 51, fill: '#fde047' },
            { cx: 37, cy: 51, fill: '#f97316' },
            { cx: 48, cy: 48, fill: '#fde047' },
          ].map((b, idx) => (
            <g key={idx}>
              <circle cx={b.cx} cy={b.cy} r="5.2" fill={b.fill} opacity="0.28" />
              <circle cx={b.cx} cy={b.cy} r="3" fill={b.fill} stroke="#fffbeb" strokeWidth="0.7" />
            </g>
          ))}
        </svg>
      );
  }
}

export function EquipmentIllustration({
  equipmentId,
  className = 'w-11 h-11',
}: EquipmentIllustrationProps) {
  switch (equipmentId) {
    case 'extra_stove_3':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Terracotta Clay Makal stove body */}
          <path d="M15 24 L49 24 L44 53 L20 53 Z" fill="#b45309" stroke="#5c2606" strokeWidth="1.5" />
          {/* Rim */}
          <ellipse cx="32" cy="24" rx="18" ry="5.5" fill="#9a3412" stroke="#5c2606" strokeWidth="1.5" />
          <ellipse cx="32" cy="24" rx="13" ry="3.5" fill="#291206" />
          {/* Bottom ash vent & ember glow */}
          <path d="M26 53 L26 44 Q32 41 38 44 L38 53 Z" fill="#1c0d06" stroke="#5c2606" strokeWidth="1.2" />
          <ellipse cx="32" cy="51" rx="4.5" ry="1.8" fill="#f97316" />
          {/* Iron grate bars */}
          <line x1="18" y1="22.5" x2="46" y2="22.5" stroke="#44403c" strokeWidth="2.5" strokeLinecap="round" />
          {/* Bright cooking flames */}
          <path d="M23 23 C22 15, 27 11, 28 17 C30 9, 35 9, 36 17 C39 11, 42 16, 40 23 Z" fill="#f97316" />
          <path d="M27 23 C27 17, 32 14, 34 18 C36 15, 38 19, 37 23 Z" fill="#fde047" />
          {/* Number 3 medallion */}
          <circle cx="32" cy="35" r="5" fill="#fde68a" stroke="#78350f" strokeWidth="1.1" />
          <text x="32" y="37.8" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#78350f">
            3
          </text>
        </svg>
      );

    case 'iron_tawa':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Sizzle heat sparks underneath */}
          <path d="M20 45 Q23 39 26 45 Q29 38 32 45 Q35 39 38 45" fill="none" stroke="#f97316" strokeWidth="2.2" strokeLinecap="round" />
          {/* Wooden handle with brass rivet collar */}
          <path d="M40 31 L56 22" stroke="#78350f" strokeWidth="6" strokeLinecap="round" />
          <path d="M40 31 L56 22" stroke="#a16207" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="42" cy="30" r="2.1" fill="#cbd5e1" />
          {/* Thick cast-iron tawa base & bevel */}
          <ellipse cx="27" cy="37" rx="19" ry="10.5" fill="#1c1917" stroke="#0c0a09" strokeWidth="1.5" />
          <ellipse cx="27" cy="34.5" rx="19" ry="9.5" fill="#3f3f46" stroke="#18181b" strokeWidth="1.4" />
          <ellipse cx="27" cy="34.5" rx="15" ry="6.8" fill="#27272a" />
          {/* Glossy seasoned oil swirl */}
          <ellipse cx="26" cy="34" rx="8" ry="3.2" fill="#f59e0b" opacity="0.45" />
          {/* Heat steam wisps */}
          <path d="M21 22 Q19 16 23 12" fill="none" stroke="#fed7aa" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M30 20 Q28 14 32 10" fill="none" stroke="#fed7aa" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'brass_karuwa':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Brass Karuwa vessel on left */}
          <path d="M16 52 L28 52 L26 46 L18 46 Z" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
          <ellipse cx="22" cy="38" rx="10.5" ry="9.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
          <ellipse cx="19" cy="35" rx="3.2" ry="4.5" fill="#fef08a" opacity="0.65" />
          {/* Karuwa neck & domed lid */}
          <path d="M17 30 L18 21 L26 21 L27 30 Z" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
          <path d="M16 21 Q22 13 28 21 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="22" cy="14" r="2.2" fill="#fde047" stroke="#78350f" strokeWidth="1" />
          {/* Curved Karuwa spout */}
          <path d="M31 37 Q40 31 41 21" fill="none" stroke="#d97706" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M31 37 Q40 31 41 21" fill="none" stroke="#fde047" strokeWidth="1.3" strokeLinecap="round" />
          {/* Traditional Brass Anti pitcher + clay salicha cup on right */}
          <path d="M40 52 L53 52 L50 38 L52 33 L42 33 L44 38 Z" fill="#eab308" stroke="#78350f" strokeWidth="1.3" />
          <path d="M51 35 Q56 36 53 41" fill="none" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M32 53 L41 53 L39.5 47 L33.5 47 Z" fill="#9a3412" stroke="#5c2606" strokeWidth="1.1" />
        </svg>
      );

    case 'extra_stove_4':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Heritage Brick Stove hearth */}
          <rect x="11" y="25" width="42" height="29" rx="3" fill="#9a3412" stroke="#5c1d0c" strokeWidth="1.5" />
          {/* Brick mortar lines */}
          <line x1="11" y1="34" x2="53" y2="34" stroke="#e7d8c3" strokeWidth="1.2" opacity="0.7" />
          <line x1="11" y1="43" x2="53" y2="43" stroke="#e7d8c3" strokeWidth="1.2" opacity="0.7" />
          <line x1="25" y1="25" x2="25" y2="34" stroke="#e7d8c3" strokeWidth="1.2" opacity="0.7" />
          <line x1="39" y1="25" x2="39" y2="34" stroke="#e7d8c3" strokeWidth="1.2" opacity="0.7" />
          <line x1="32" y1="34" x2="32" y2="43" stroke="#e7d8c3" strokeWidth="1.2" opacity="0.7" />
          {/* Heavy top plate & grate */}
          <rect x="9" y="21" width="46" height="5" rx="1.5" fill="#292524" stroke="#0c0a09" strokeWidth="1.2" />
          {/* Blue-gold gas flames */}
          <path d="M21 21 C20 14, 25 11, 27 16 C30 9, 34 9, 37 16 C39 11, 44 14, 43 21 Z" fill="#38bdf8" />
          <path d="M25 21 C25 15, 31 12, 33 17 C35 14, 39 16, 39 21 Z" fill="#fde047" />
          {/* Brass regulator knob & "4" badge */}
          <circle cx="45" cy="48.5" r="3" fill="#fbbf24" stroke="#78350f" strokeWidth="1" />
          <circle cx="24" cy="43" r="6" fill="#fde68a" stroke="#78350f" strokeWidth="1.2" />
          <text x="24" y="46" textAnchor="middle" fontSize="9" fontWeight="800" fill="#78350f">
            4
          </text>
        </svg>
      );

    case 'nanglo_platter':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Round woven bamboo Nanglo tray */}
          <circle cx="32" cy="33" r="23" fill="#eab308" stroke="#78350f" strokeWidth="2.2" />
          <circle cx="32" cy="33" r="19" fill="#facc15" stroke="#a16207" strokeWidth="1.2" />
          {/* Woven bamboo lattice pattern */}
          <path d="M16 33 H48 M32 17 V49" stroke="#b45309" strokeWidth="1" opacity="0.45" />
          <path d="M20 22 L44 44 M44 22 L20 44" stroke="#b45309" strokeWidth="1" opacity="0.35" />
          {/* Sal leaf liner */}
          <ellipse cx="32" cy="35" rx="13" ry="10" fill="#4d7c0f" stroke="#365314" strokeWidth="1" />
          {/* Three gleaming hammered brass bota bowls */}
          <circle cx="26" cy="31" r="6.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="26" cy="31" r="4.2" fill="#991b1b" />
          <circle cx="39" cy="31" r="6.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="39" cy="31" r="4.2" fill="#fef08a" />
          <circle cx="32" cy="41" r="6.8" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="32" cy="41" r="4.5" fill="#fffbeb" />
        </svg>
      );

    case 'copper_warmer':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Gentle steam rising */}
          <path d="M24 16 Q22 11 26 7" fill="none" stroke="#fed7aa" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M33 14 Q31 9 35 6" fill="none" stroke="#fed7aa" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M41 16 Q39 11 43 7" fill="none" stroke="#fed7aa" strokeWidth="1.8" strokeLinecap="round" />
          {/* Side brass handles */}
          <path d="M13 33 C8 33, 8 41, 14 41" fill="none" stroke="#eab308" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M51 33 C56 33, 56 41, 50 41" fill="none" stroke="#eab308" strokeWidth="2.6" strokeLinecap="round" />
          {/* Hammered copper Bhutuwa handi pot */}
          <path d="M14 29 L50 29 C52 44, 46 53, 32 53 C18 53, 12 44, 14 29 Z" fill="#c2410c" stroke="#7c2d12" strokeWidth="1.5" />
          {/* Warm copper highlight */}
          <ellipse cx="24" cy="40" rx="4.5" ry="7" fill="#fb923c" opacity="0.55" />
          {/* Flared brass rim collar */}
          <rect x="12" y="25.5" width="40" height="4.5" rx="2" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
          {/* Domed copper lid + brass knob */}
          <path d="M15 26 Q32 14 49 26 Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.4" />
          <circle cx="32" cy="18" r="3" fill="#fde047" stroke="#78350f" strokeWidth="1.2" />
        </svg>
      );
  }
}
