import type { DishId } from '../game/data';

interface DishIllustrationProps {
  dishId: DishId;
  className?: string;
}

export function DishIllustration({ dishId, className = 'w-14 h-14' }: DishIllustrationProps) {
  switch (dishId) {
    case 'chiura_choila':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Sal-leaf Tapari plate */}
          <ellipse cx="32" cy="36" rx="26" ry="18" fill="#4D7C0F" stroke="#2D4A08" strokeWidth="2" />
          <ellipse cx="32" cy="35" rx="22" ry="14" fill="#65A30D" />
          {/* Beaten rice (Chiura) mound */}
          <ellipse cx="23" cy="35" rx="11" ry="8" fill="#F5E6C8" stroke="#D4BA8A" strokeWidth="1.2" />
          <circle cx="20" cy="33" r="1.3" fill="#E2CCA4" />
          <circle cx="25" cy="36" r="1.3" fill="#E2CCA4" />
          <circle cx="22" cy="38" r="1.2" fill="#E2CCA4" />
          {/* Spiced Buff Choila chunks */}
          <path d="M31 28 C37 25, 46 29, 44 36 C42 42, 32 42, 30 35 Z" fill="#991B1B" stroke="#450A0A" strokeWidth="1.2" />
          <circle cx="36" cy="33" r="3" fill="#B91C1C" />
          <circle cx="41" cy="36" r="2.6" fill="#7F1D1D" />
          <circle cx="34" cy="38" r="2.5" fill="#DC2626" />
          {/* Green coriander & ginger strips */}
          <path d="M34 30 L39 27 M37 35 L43 33" stroke="#84CC16" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="28" cy="28" r="2" fill="#EF4444" />
        </svg>
      );

    case 'bara':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Brass plate */}
          <ellipse cx="32" cy="37" rx="25" ry="17" fill="#D97706" stroke="#78350F" strokeWidth="2" />
          <ellipse cx="32" cy="36" rx="20" ry="13" fill="#FBBF24" />
          {/* Golden Wo/Bara lentil patty */}
          <ellipse cx="32" cy="35" rx="15" ry="10" fill="#B45309" stroke="#78350F" strokeWidth="1.5" />
          <ellipse cx="32" cy="34" rx="12.5" ry="8" fill="#D97706" />
          {/* Center fried egg */}
          <ellipse cx="32" cy="34" rx="6.5" ry="4.5" fill="#FEFCE8" />
          <circle cx="32" cy="33.5" r="2.8" fill="#F59E0B" />
          {/* Crispy edges */}
          <circle cx="22" cy="35" r="1.2" fill="#92400E" />
          <circle cx="42" cy="34" r="1.2" fill="#92400E" />
        </svg>
      );

    case 'aalu_tama':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Clay bowl */}
          <path d="M12 31 C12 48, 22 52, 32 52 C42 52, 52 48, 52 31 Z" fill="#9A3412" stroke="#431407" strokeWidth="2" />
          <ellipse cx="32" cy="31" rx="20" ry="8" fill="#7C2D12" stroke="#431407" strokeWidth="1.8" />
          {/* Tangy golden-red broth */}
          <ellipse cx="32" cy="31" rx="17" ry="6.2" fill="#EA580C" />
          {/* Potatoes & bamboo shoots */}
          <circle cx="25" cy="31" r="3.4" fill="#FDE047" stroke="#CA8A04" strokeWidth="1" />
          <circle cx="37" cy="32" r="3.2" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1" />
          <rect x="29" y="27" width="6" height="2.6" rx="1" fill="#FDBA74" />
          {/* Black-eyed peas */}
          <circle cx="31" cy="33" r="1.4" fill="#451A03" />
          <circle cx="41" cy="29" r="1.4" fill="#451A03" />
          <circle cx="22" cy="29" r="1.3" fill="#451A03" />
        </svg>
      );

    case 'yomari':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Traditional Tapari leaf plate */}
          <ellipse cx="32" cy="40" rx="24" ry="14" fill="#4D7C0F" stroke="#2D4A08" strokeWidth="2" />
          <ellipse cx="32" cy="39" rx="20" ry="11" fill="#65A30D" />
          {/* Left Yomari fig-shaped rice dumpling */}
          <path d="M23 21 C27 27, 30 33, 29 38 C28 42, 18 42, 17 38 C16 33, 19 27, 23 21 Z" fill="#FFFBEB" stroke="#D6D3D1" strokeWidth="1.6" />
          {/* Right Yomari */}
          <path d="M40 23 C44 29, 47 34, 46 39 C45 43, 35 43, 34 39 C33 34, 36 29, 40 23 Z" fill="#FEF3C7" stroke="#D6D3D1" strokeWidth="1.6" />
          {/* Chaku molasses peek */}
          <circle cx="23" cy="35" r="2" fill="#78350F" opacity="0.65" />
          <circle cx="40" cy="36" r="2" fill="#78350F" opacity="0.65" />
        </svg>
      );

    case 'chatamari':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Plate */}
          <ellipse cx="32" cy="36" rx="26" ry="17" fill="#E7E5E4" stroke="#78716C" strokeWidth="2" />
          {/* Thin crisp rice crepe */}
          <ellipse cx="32" cy="35" rx="22" ry="14" fill="#FEF9C3" stroke="#CA8A04" strokeWidth="1.4" />
          {/* Spiced keema center */}
          <ellipse cx="32" cy="35" rx="13" ry="8" fill="#9A3412" />
          {/* Egg topping */}
          <ellipse cx="32" cy="34" rx="7" ry="4.5" fill="#FFFFFF" />
          <circle cx="32" cy="34" r="3" fill="#F59E0B" />
          {/* Green onion & chili */}
          <circle cx="22" cy="34" r="1.4" fill="#16A34A" />
          <circle cx="42" cy="36" r="1.4" fill="#16A34A" />
          <circle cx="28" cy="40" r="1.3" fill="#DC2626" />
        </svg>
      );

    case 'juju_dhau':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Terracotta Bhaktapur clay kataro cup */}
          <path d="M18 28 L46 28 L41 50 C40 53, 24 53, 23 50 Z" fill="#C2410C" stroke="#7C2D12" strokeWidth="2" />
          {/* Decorative rim */}
          <ellipse cx="32" cy="28" rx="15" ry="6" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.8" />
          {/* Creamy King Curd */}
          <ellipse cx="32" cy="28" rx="12.5" ry="4.5" fill="#FFFBEB" />
          {/* Pistachio & saffron garnish */}
          <circle cx="30" cy="28" r="1.3" fill="#16A34A" />
          <circle cx="35" cy="27.5" r="1.3" fill="#16A34A" />
          <path d="M31 29.5 L34 29" stroke="#DC2626" strokeWidth="1.2" strokeLinecap="round" />
          {/* Wooden spoon */}
          <path d="M39 18 L34 27" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'thwon_aila':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Brass Anti / Karuwa pitcher silhouette behind */}
          <path d="M36 22 C36 18, 43 18, 43 22 L46 38 C46 43, 33 43, 33 38 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="1.8" />
          <path d="M38 15 L41 15 L42 20 L37 20 Z" fill="#D97706" stroke="#78350F" strokeWidth="1.5" />
          <path d="M44 26 L51 22" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
          {/* Clay Salicha drinking bowl */}
          <path d="M13 36 L33 36 L29 49 C28 51, 18 51, 17 49 Z" fill="#9A3412" stroke="#431407" strokeWidth="1.8" />
          <ellipse cx="23" cy="36" rx="10" ry="3.8" fill="#F5F5F4" stroke="#431407" strokeWidth="1.4" />
        </svg>
      );

    case 'samay_baji':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          {/* Grand Brass Thali */}
          <circle cx="32" cy="34" r="24" fill="#D97706" stroke="#78350F" strokeWidth="2.2" />
          <circle cx="32" cy="34" r="20.5" fill="#FDE68A" />
          {/* Center Chiura */}
          <circle cx="32" cy="34" r="7.5" fill="#FFFBEB" stroke="#D6C4A0" strokeWidth="1" />
          {/* Choila top */}
          <circle cx="32" cy="21" r="4.5" fill="#991B1B" />
          {/* Bara right */}
          <circle cx="44" cy="31" r="4.5" fill="#B45309" />
          {/* Egg bottom right */}
          <ellipse cx="40" cy="44" rx="4.2" ry="3.2" fill="#FFFFFF" />
          <circle cx="40" cy="44" r="1.8" fill="#F59E0B" />
          {/* Bhatmas & Spinach */}
          <circle cx="22" cy="43" r="4.2" fill="#15803D" />
          <circle cx="20" cy="30" r="4.2" fill="#78350F" />
          {/* Achar */}
          <circle cx="25" cy="22" r="2.8" fill="#EA580C" />
        </svg>
      );
  }
}
