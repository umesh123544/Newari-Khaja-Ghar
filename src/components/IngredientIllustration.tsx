import type { IngredientId } from '../game/data';

interface IngredientIllustrationProps {
  ingredientId: IngredientId;
  className?: string;
}

export function IngredientIllustration({
  ingredientId,
  className = 'w-7 h-7',
}: IngredientIllustrationProps) {
  switch (ingredientId) {
    case 'chiura':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M8 22 C8 35, 16 40, 24 40 C32 40, 40 35, 40 22 Z" fill="#78350F" stroke="#451A03" strokeWidth="2" />
          <ellipse cx="24" cy="22" rx="16" ry="6.5" fill="#92400E" stroke="#451A03" strokeWidth="1.6" />
          <ellipse cx="24" cy="21" rx="13" ry="5" fill="#F5E6C8" />
          <circle cx="19" cy="20" r="1.4" fill="#D6C098" />
          <circle cx="26" cy="21" r="1.4" fill="#D6C098" />
          <circle cx="22" cy="19" r="1.2" fill="#FFFBEB" />
          <circle cx="29" cy="19.5" r="1.3" fill="#D6C098" />
        </svg>
      );

    case 'choila_meat':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M8 22 C8 35, 16 40, 24 40 C32 40, 40 35, 40 22 Z" fill="#9A3412" stroke="#431407" strokeWidth="2" />
          <ellipse cx="24" cy="22" rx="16" ry="6.5" fill="#7C2D12" stroke="#431407" strokeWidth="1.6" />
          <circle cx="19" cy="21" r="3.6" fill="#991B1B" />
          <circle cx="26" cy="20" r="3.8" fill="#B91C1C" />
          <circle cx="29" cy="22" r="3" fill="#7F1D1D" />
          <circle cx="22" cy="22" r="2.8" fill="#DC2626" />
          <path d="M18 18 L22 16 M26 18 L30 16" stroke="#84CC16" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'mustard_achar':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Mustard oil glass bottle */}
          <rect x="19" y="6" width="10" height="5" rx="2" fill="#92400E" />
          <path d="M20 11 L28 11 L30 18 L34 24 L34 39 C34 41, 14 41, 14 39 L14 24 L18 18 Z" fill="#FDE68A" stroke="#B45309" strokeWidth="1.8" />
          <rect x="16" y="25" width="16" height="13" rx="2" fill="#EA580C" />
          <circle cx="24" cy="31" r="3.2" fill="#FEF08A" />
        </svg>
      );

    case 'lentil_batter':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          {/* Steel jug with golden lentil batter & ladle */}
          <path d="M14 14 L32 14 L34 38 C34 40, 12 40, 12 38 Z" fill="#D4D4D8" stroke="#52525B" strokeWidth="2" />
          <path d="M32 18 C39 18, 39 30, 33 32" fill="none" stroke="#52525B" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="23" cy="14" rx="9" ry="3.5" fill="#D97706" stroke="#52525B" strokeWidth="1.5" />
          <path d="M19 6 L24 14" stroke="#71717A" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'egg':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <rect x="7" y="26" width="34" height="12" rx="3" fill="#A8A29E" stroke="#57534E" strokeWidth="1.8" />
          <ellipse cx="16" cy="24" rx="5.5" ry="7.5" fill="#F3D7B6" stroke="#A16207" strokeWidth="1.3" />
          <ellipse cx="24" cy="23" rx="5.5" ry="7.5" fill="#FFFBEB" stroke="#A8A29E" strokeWidth="1.3" />
          <ellipse cx="32" cy="24" rx="5.5" ry="7.5" fill="#F3D7B6" stroke="#A16207" strokeWidth="1.3" />
        </svg>
      );

    case 'aalu_tama_mix':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M8 22 C8 35, 16 40, 24 40 C32 40, 40 35, 40 22 Z" fill="#9A3412" stroke="#431407" strokeWidth="2" />
          <ellipse cx="24" cy="22" rx="16" ry="6" fill="#7C2D12" />
          <circle cx="19" cy="20" r="4" fill="#FDE047" stroke="#CA8A04" strokeWidth="1" />
          <circle cx="28" cy="20" r="3.6" fill="#FEF08A" stroke="#CA8A04" strokeWidth="1" />
          <rect x="21" y="16" width="7" height="3" rx="1" fill="#FDBA74" />
        </svg>
      );

    case 'tama_masala':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M8 22 C8 35, 16 40, 24 40 C32 40, 40 35, 40 22 Z" fill="#7C2D12" stroke="#431407" strokeWidth="2" />
          <ellipse cx="24" cy="22" rx="16" ry="6" fill="#DC2626" />
          <ellipse cx="24" cy="22" rx="11" ry="3.8" fill="#EA580C" />
          <path d="M27 11 L24 22" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'yomari_dough':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M8 23 C8 36, 16 40, 24 40 C32 40, 40 36, 40 23 Z" fill="#4D7C0F" stroke="#2D4A08" strokeWidth="2" />
          <path d="M19 12 C22 17, 24 22, 23 26 C22 28, 16 28, 15 26 C14 22, 16 17, 19 12 Z" fill="#FFFBEB" stroke="#D6D3D1" strokeWidth="1.4" />
          <path d="M29 13 C32 18, 34 22, 33 26 C32 28, 26 28, 25 26 C24 22, 26 18, 29 13 Z" fill="#FEF3C7" stroke="#D6D3D1" strokeWidth="1.4" />
          <circle cx="19" cy="23" r="1.8" fill="#78350F" />
          <circle cx="29" cy="23" r="1.8" fill="#78350F" />
        </svg>
      );

    case 'rice_batter':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M14 14 L32 14 L34 38 C34 40, 12 40, 12 38 Z" fill="#E4E4E7" stroke="#52525B" strokeWidth="2" />
          <path d="M32 18 C39 18, 39 30, 33 32" fill="none" stroke="#52525B" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="23" cy="14" rx="9" ry="3.5" fill="#FEFCE8" stroke="#A16207" strokeWidth="1.4" />
          <path d="M19 6 L24 14" stroke="#71717A" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'kataro_curd':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M12 20 L36 20 L32 39 C31 41, 17 41, 16 39 Z" fill="#C2410C" stroke="#7C2D12" strokeWidth="2" />
          <ellipse cx="24" cy="20" rx="12" ry="4.5" fill="#FFFBEB" stroke="#7C2D12" strokeWidth="1.5" />
          <circle cx="22" cy="20" r="1.3" fill="#16A34A" />
          <circle cx="27" cy="19.5" r="1.3" fill="#DC2626" />
        </svg>
      );

    case 'salicha_cup':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M13 24 L35 24 L31 37 C30 39, 18 39, 17 37 Z" fill="#9A3412" stroke="#431407" strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="11" ry="4" fill="#B45309" stroke="#431407" strokeWidth="1.6" />
          <path d="M15 17 L33 17 L30 24 L18 24 Z" fill="#C2410C" stroke="#431407" strokeWidth="1.5" />
        </svg>
      );

    case 'aila_pour':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M20 14 C20 10, 28 10, 28 14 L32 34 C32 39, 16 39, 16 34 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
          <path d="M22 7 L26 7 L27 13 L21 13 Z" fill="#D97706" stroke="#78350F" strokeWidth="1.5" />
          <path d="M30 20 L39 15" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
          <path d="M18 19 C11 20, 11 28, 17 29" fill="none" stroke="#92400E" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
  }
}
