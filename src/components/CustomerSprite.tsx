import type { CustomerArchetypeId } from '../game/data';

interface CustomerSpriteProps {
  archetypeId: CustomerArchetypeId;
  mood: 'happy' | 'waiting' | 'urgent';
  className?: string;
}

export function CustomerSprite({ archetypeId, mood, className = 'w-20 h-24' }: CustomerSpriteProps) {
  const skinMap: Record<CustomerArchetypeId, string> = {
    pasal_dai: '#D99B72',
    college_didi: '#E4AF8A',
    bhaktapur_baje: '#CFA07E',
    sarangi_artist: '#D3936B',
    office_kanchha: '#D89E79',
    mountain_trekker: '#F0C2A4',
    doctor_didi: '#E2AD89',
    festive_aama: '#CFA07E',
    local_sahuji: '#D4946B',
    food_critic: '#DCB08C',
  };

  const shirtMap: Record<CustomerArchetypeId, string> = {
    pasal_dai: '#334155',
    college_didi: '#BE185D',
    bhaktapur_baje: '#F5F5F4',
    sarangi_artist: '#D97706',
    office_kanchha: '#1D4ED8',
    mountain_trekker: '#0F766E',
    doctor_didi: '#F8FAFC',
    festive_aama: '#1C1917',
    local_sahuji: '#7C2D12',
    food_critic: '#365314',
  };

  const skin = skinMap[archetypeId];
  const shirt = shirtMap[archetypeId];

  return (
    <svg viewBox="0 0 80 96" className={className} aria-hidden="true">
      {/* Shoulders & Torso */}
      <path
        d="M16 94 C16 68, 24 60, 40 60 C56 60, 64 68, 64 94 Z"
        fill={shirt}
        stroke="#1C1512"
        strokeWidth="2.5"
      />

      {/* Cultural vest / scarf / collar details */}
      {archetypeId === 'pasal_dai' && (
        <path d="M29 61 L40 78 L51 61" fill="#F8FAFC" stroke="#1C1512" strokeWidth="1.5" />
      )}
      {archetypeId === 'college_didi' && (
        <path d="M24 62 Q40 76 56 62 L52 74 Q40 84 28 74 Z" fill="#F59E0B" stroke="#1C1512" strokeWidth="1.5" />
      )}
      {archetypeId === 'bhaktapur_baje' && (
        <path d="M25 60 L40 82 L55 60 L60 94 L20 94 Z" fill="#44403C" stroke="#1C1512" strokeWidth="1.6" />
      )}
      {archetypeId === 'sarangi_artist' && (
        <path d="M28 60 Q40 75 52 60 L48 76 Q40 80 32 76 Z" fill="#B91C1C" stroke="#1C1512" strokeWidth="1.4" />
      )}
      {archetypeId === 'doctor_didi' && (
        <g>
          <path d="M31 60 L40 77 L49 60" fill="#0F766E" stroke="#1C1512" strokeWidth="1.4" />
          <path d="M28 63 Q40 84 52 63" fill="none" stroke="#18181B" strokeWidth="2.2" />
          <circle cx="44" cy="78" r="3" fill="#CBD5E1" stroke="#18181B" strokeWidth="1.2" />
        </g>
      )}
      {archetypeId === 'festive_aama' && (
        <g>
          <path d="M27 61 Q40 77 53 61" fill="none" stroke="#15803D" strokeWidth="2.4" />
          <circle cx="40" cy="71" r="2.6" fill="#F59E0B" stroke="#1C1512" strokeWidth="1" />
        </g>
      )}
      {archetypeId === 'local_sahuji' && (
        <path d="M35 61 L40 75 L45 61" fill="#FDE047" stroke="#1C1512" strokeWidth="1.4" />
      )}
      {archetypeId === 'mountain_trekker' && (
        <rect x="26" y="71" width="28" height="10" rx="3" fill="#1E293B" stroke="#0F172A" strokeWidth="1.4" />
      )}
      {archetypeId === 'food_critic' && (
        <g>
          <rect x="31" y="72" width="18" height="12" rx="2.5" fill="#18181B" stroke="#0F172A" strokeWidth="1.3" />
          <circle cx="40" cy="78" r="3.5" fill="#94A3B8" stroke="#0F172A" strokeWidth="1.2" />
        </g>
      )}

      {/* Neck */}
      <rect x="34" y="50" width="12" height="13" rx="4" fill={skin} />

      {/* Head */}
      <circle cx="40" cy="36" r="18" fill={skin} stroke="#1C1512" strokeWidth="2.4" />

      {/* Hair */}
      {archetypeId === 'college_didi' ||
      archetypeId === 'mountain_trekker' ||
      archetypeId === 'doctor_didi' ||
      archetypeId === 'festive_aama' ? (
        <path
          d="M21 36 C20 18, 32 14, 40 14 C48 14, 60 18, 59 36 C56 26, 48 23, 40 23 C32 23, 24 26, 21 36 Z"
          fill={
            archetypeId === 'mountain_trekker'
              ? '#78350F'
              : archetypeId === 'festive_aama'
              ? '#D6D3D1'
              : '#18181B'
          }
        />
      ) : (
        <path
          d="M22 33 C22 19, 32 16, 40 16 C48 16, 58 19, 58 33 C53 25, 27 25, 22 33 Z"
          fill={archetypeId === 'bhaktapur_baje' ? '#D6D3D1' : '#18181B'}
        />
      )}

      {/* Traditional Dhaka Topi, Bhadgaunle Topi, or Cap */}
      {(archetypeId === 'pasal_dai' || archetypeId === 'sarangi_artist') && (
        <g>
          <path d="M23 25 L26 11 L54 13 L56 25 Z" fill="#B91C1C" stroke="#1C1512" strokeWidth="2" />
          <path d="M28 15 L36 22 L44 15 L51 22" fill="none" stroke="#FBBF24" strokeWidth="2.2" />
        </g>
      )}
      {archetypeId === 'bhaktapur_baje' && (
        <g>
          <path d="M22 25 L25 11 L55 12 L57 25 Z" fill="#1C1917" stroke="#09090B" strokeWidth="2" />
          <path d="M23 23 L56 23" stroke="#57534E" strokeWidth="2" />
        </g>
      )}
      {archetypeId === 'food_critic' && (
        <g>
          <path d="M22 24 C24 12, 56 12, 58 24 Z" fill="#B91C1C" stroke="#1C1512" strokeWidth="1.8" />
          <path d="M22 24 L62 25" stroke="#991B1B" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}

      {/* Glasses for Bikram & Dr. Anjali */}
      {(archetypeId === 'office_kanchha' || archetypeId === 'doctor_didi') && (
        <g stroke="#18181B" strokeWidth="1.8" fill="rgba(255,255,255,0.2)">
          <rect x="27" y="31" width="10" height="7" rx="2" />
          <rect x="43" y="31" width="10" height="7" rx="2" />
          <line x1="37" y1="34" x2="43" y2="34" />
        </g>
      )}

      {/* Tika for Didi, Doctor Didi & Aama */}
      {(archetypeId === 'college_didi' ||
        archetypeId === 'doctor_didi' ||
        archetypeId === 'festive_aama') && <circle cx="40" cy="27" r="1.9" fill="#DC2626" />}

      {/* Eyes */}
      <circle cx="33" cy="35" r="2.1" fill="#18181B" />
      <circle cx="47" cy="35" r="2.1" fill="#18181B" />

      {/* Brows based on mood */}
      {mood === 'urgent' && (
        <g stroke="#18181B" strokeWidth="2" strokeLinecap="round">
          <line x1="29" y1="28" x2="36" y2="31" />
          <line x1="51" y1="28" x2="44" y2="31" />
        </g>
      )}

      {/* Mustache for Baje, Sahuji & Sarangi Dai */}
      {(archetypeId === 'bhaktapur_baje' ||
        archetypeId === 'local_sahuji' ||
        archetypeId === 'sarangi_artist') && (
        <path
          d="M32 42 Q40 39 48 42"
          fill="none"
          stroke={archetypeId === 'bhaktapur_baje' ? '#E7E5E4' : '#18181B'}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}

      {/* Mouth based on mood */}
      {mood === 'happy' && (
        <path d="M33 43 Q40 50 47 43" fill="none" stroke="#18181B" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {mood === 'waiting' && (
        <path d="M35 44 Q40 46 45 44" fill="none" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
      )}
      {mood === 'urgent' && (
        <path d="M34 46 Q40 42 46 46" fill="none" stroke="#991B1B" strokeWidth="2.2" strokeLinecap="round" />
      )}
    </svg>
  );
}
