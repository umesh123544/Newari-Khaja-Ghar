import type { RupeeDenomination } from '../components/NepaliNote';

export type DishId =
  | 'chiura_choila'
  | 'bara'
  | 'aalu_tama'
  | 'yomari'
  | 'chatamari'
  | 'juju_dhau'
  | 'thwon_aila'
  | 'samay_baji';

export type IngredientId =
  | 'chiura'
  | 'choila_meat'
  | 'mustard_achar'
  | 'lentil_batter'
  | 'egg'
  | 'aalu_tama_mix'
  | 'tama_masala'
  | 'yomari_dough'
  | 'rice_batter'
  | 'kataro_curd'
  | 'salicha_cup'
  | 'aila_pour';

export type DecorId =
  | 'chalkboard_menu'
  | 'marigold_garland'
  | 'sukul_falcha'
  | 'sukunda_lamps'
  | 'ankhi_jhyal'
  | 'dhaka_tihar';

export type EquipmentId =
  | 'extra_stove_3'
  | 'iron_tawa'
  | 'brass_karuwa'
  | 'extra_stove_4'
  | 'nanglo_platter'
  | 'copper_warmer';

export type CustomerArchetypeId =
  | 'pasal_dai'
  | 'college_didi'
  | 'bhaktapur_baje'
  | 'office_kanchha'
  | 'mountain_trekker'
  | 'local_sahuji';

export interface IngredientDefinition {
  id: IngredientId;
  name: string;
  nepaliName: string;
  color: string;
  bowlColor: string;
  hotkey: string;
  unlockWithDish?: DishId;
}

export interface DishDefinition {
  id: DishId;
  name: string;
  nepaliName: string;
  romanName: string;
  description: string;
  basePrice: number;
  cookTimeSec: number;
  unlockCost: number;
  requiredShopLevel: number;
  station: 'plate' | 'tawa' | 'karahi' | 'steamer';
  recipe: IngredientId[];
  needsHeat: boolean;
  isDrink?: boolean;
}

export interface DecorationDefinition {
  id: DecorId;
  name: string;
  nepaliName: string;
  description: string;
  effectText: string;
  cost: number;
  decorPoints: number;
  tipBonusPct: number;
  patienceBonusPct: number;
  priceBonusPct: number;
  extraCustomerSlots: number;
  trafficBonusPct: number;
}

export interface EquipmentDefinition {
  id: EquipmentId;
  name: string;
  nepaliName: string;
  description: string;
  effectText: string;
  cost: number;
  extraBurners?: number;
  speedBonusPct?: number;
  drinkBonusRs?: number;
  priceBonusPct?: number;
  extraTraySlots?: number;
}

export interface CustomerArchetype {
  id: CustomerArchetypeId;
  label: string;
  nepaliLabel: string;
  patienceSec: number;
  tipMultiplier: number;
  minShopLevel: number;
  favorites: DishId[];
}

export interface ShopLevelTier {
  level: number;
  title: string;
  nepaliTitle: string;
  minDecor: number;
  xpRequired: number;
  rewardRs: number;
  unlockSummary: string;
  nepaliUnlockSummary: string;
  maxOrderItems: number;
  trafficMultiplier: number;
  speedBonusPct: number;
  tipBonusPct: number;
}

export const INGREDIENTS: IngredientDefinition[] = [
  {
    id: 'chiura',
    name: 'Chiura',
    nepaliName: 'चिउरा',
    color: '#F5E6C8',
    bowlColor: '#78350F',
    hotkey: '1',
  },
  {
    id: 'choila_meat',
    name: 'Buff Choila',
    nepaliName: 'छोइला',
    color: '#991B1B',
    bowlColor: '#9A3412',
    hotkey: '2',
  },
  {
    id: 'mustard_achar',
    name: 'Oil & Achar',
    nepaliName: 'तेल/अचार',
    color: '#EA580C',
    bowlColor: '#B45309',
    hotkey: '3',
  },
  {
    id: 'lentil_batter',
    name: 'Bara Batter',
    nepaliName: 'बारा (पिठो)',
    color: '#D97706',
    bowlColor: '#57534E',
    hotkey: '4',
  },
  {
    id: 'egg',
    name: 'Egg',
    nepaliName: 'अण्डा',
    color: '#FEF9C3',
    bowlColor: '#78716C',
    hotkey: '5',
  },
  {
    id: 'aalu_tama_mix',
    name: 'Aalu & Tama',
    nepaliName: 'आलु तामा',
    color: '#FDE047',
    bowlColor: '#9A3412',
    hotkey: '6',
  },
  {
    id: 'tama_masala',
    name: 'Tama Broth',
    nepaliName: 'तामा झोल',
    color: '#DC2626',
    bowlColor: '#7C2D12',
    hotkey: '7',
  },
  {
    id: 'yomari_dough',
    name: 'Chaku & Dough',
    nepaliName: 'चाकु पिठो',
    color: '#FFFBEB',
    bowlColor: '#4D7C0F',
    hotkey: '8',
    unlockWithDish: 'yomari',
  },
  {
    id: 'rice_batter',
    name: 'Rice Batter',
    nepaliName: 'चामल पिठो',
    color: '#FEFCE8',
    bowlColor: '#44403C',
    hotkey: '9',
    unlockWithDish: 'chatamari',
  },
  {
    id: 'kataro_curd',
    name: 'Juju Kataro',
    nepaliName: 'जुजु कतारो',
    color: '#FFFBEB',
    bowlColor: '#C2410C',
    hotkey: '0',
    unlockWithDish: 'juju_dhau',
  },
  {
    id: 'salicha_cup',
    name: 'Salicha Cup',
    nepaliName: 'सलिचा कप',
    color: '#9A3412',
    bowlColor: '#431407',
    hotkey: 'Q',
    unlockWithDish: 'thwon_aila',
  },
  {
    id: 'aila_pour',
    name: 'Brass Anti Pour',
    nepaliName: 'अन्ती ऐला',
    color: '#F5F5F4',
    bowlColor: '#D97706',
    hotkey: 'W',
    unlockWithDish: 'thwon_aila',
  },
];

export const DISHES: DishDefinition[] = [
  {
    id: 'chiura_choila',
    name: 'Chiura & Choila',
    nepaliName: 'चिउरा छोइला',
    romanName: 'Chiura Choila',
    description: 'Beaten rice, smoky buff choila & mustard achar on a sal-leaf tapari.',
    basePrice: 160,
    cookTimeSec: 1.5,
    unlockCost: 0,
    requiredShopLevel: 1,
    station: 'plate',
    recipe: ['chiura', 'choila_meat', 'mustard_achar'],
    needsHeat: false,
  },
  {
    id: 'bara',
    name: 'Egg Bara (Wo)',
    nepaliName: 'अण्डा बारा',
    romanName: 'Egg Bara',
    description: 'Fresh egg and sizzling black-lentil bara pancake on hot tawa.',
    basePrice: 110,
    cookTimeSec: 2.2,
    unlockCost: 0,
    requiredShopLevel: 1,
    station: 'tawa',
    recipe: ['egg', 'lentil_batter'],
    needsHeat: true,
  },
  {
    id: 'aalu_tama',
    name: 'Aalu Tama',
    nepaliName: 'आलु तामा',
    romanName: 'Aalu Tama',
    description: 'Tangy potato & bamboo shoot curry simmered in hot masala broth.',
    basePrice: 140,
    cookTimeSec: 2.3,
    unlockCost: 0,
    requiredShopLevel: 1,
    station: 'karahi',
    recipe: ['aalu_tama_mix', 'tama_masala'],
    needsHeat: true,
  },
  {
    id: 'yomari',
    name: 'Yomari',
    nepaliName: 'योमरी',
    romanName: 'Yomari',
    description: 'Steamed rice-flour dumpling stuffed with sweet chaku molasses.',
    basePrice: 150,
    cookTimeSec: 2.4,
    unlockCost: 300,
    requiredShopLevel: 2,
    station: 'steamer',
    recipe: ['yomari_dough'],
    needsHeat: true,
  },
  {
    id: 'chatamari',
    name: 'Chatamari',
    nepaliName: 'चतामरी',
    romanName: 'Chatamari',
    description: 'Crisp Newari rice-flour crepe topped with choila keema and egg.',
    basePrice: 185,
    cookTimeSec: 2.4,
    unlockCost: 480,
    requiredShopLevel: 2,
    station: 'tawa',
    recipe: ['rice_batter', 'choila_meat', 'egg'],
    needsHeat: true,
  },
  {
    id: 'juju_dhau',
    name: 'Juju Dhau',
    nepaliName: 'जुजु धौ',
    romanName: 'Juju Dhau',
    description: 'Bhaktapur King Curd garnished with spiced nuts in clay kataro.',
    basePrice: 125,
    cookTimeSec: 0.9,
    unlockCost: 650,
    requiredShopLevel: 3,
    station: 'plate',
    recipe: ['kataro_curd', 'mustard_achar'],
    needsHeat: false,
    isDrink: true,
  },
  {
    id: 'thwon_aila',
    name: 'Aila & Thwon',
    nepaliName: 'ऐला / थ्वँ',
    romanName: 'Aila',
    description: 'Traditional earthen salicha cup filled from a tall brass anti.',
    basePrice: 155,
    cookTimeSec: 1.0,
    unlockCost: 900,
    requiredShopLevel: 3,
    station: 'plate',
    recipe: ['salicha_cup', 'aila_pour'],
    needsHeat: false,
    isDrink: true,
  },
  {
    id: 'samay_baji',
    name: 'Samay Baji Set',
    nepaliName: 'समय बजी',
    romanName: 'Samay Baji',
    description: 'Grand Newari platter: chiura, choila, egg & mustard achar.',
    basePrice: 320,
    cookTimeSec: 2.5,
    unlockCost: 1300,
    requiredShopLevel: 4,
    station: 'plate',
    recipe: ['chiura', 'choila_meat', 'egg', 'mustard_achar'],
    needsHeat: false,
  },
];

export const DECORATIONS: DecorationDefinition[] = [
  {
    id: 'chalkboard_menu',
    name: 'Roadside Slate Menu',
    nepaliName: 'खाजा मेनु पाटी',
    description: 'Hand-lettered wooden menu board hanging right beside the street.',
    effectText: '+12 Decor · +8% Tips · +10% Traffic',
    cost: 240,
    decorPoints: 12,
    tipBonusPct: 8,
    patienceBonusPct: 0,
    priceBonusPct: 0,
    extraCustomerSlots: 0,
    trafficBonusPct: 10,
  },
  {
    id: 'marigold_garland',
    name: 'Sayapatri Garlands',
    nepaliName: 'सयपत्री माला',
    description: 'Fresh orange marigold strings draped along the shop archway.',
    effectText: '+18 Decor · +15% Customer Patience',
    cost: 420,
    decorPoints: 18,
    tipBonusPct: 5,
    patienceBonusPct: 15,
    priceBonusPct: 0,
    extraCustomerSlots: 0,
    trafficBonusPct: 8,
  },
  {
    id: 'sukul_falcha',
    name: 'Sukul & Falcha Bench',
    nepaliName: 'सुकुल र फल्चा',
    description: 'Woven straw mat & roadside timber bench for extra waiting customers.',
    effectText: '+25 Decor · +1 Customer Spot (4 Spots)',
    cost: 680,
    decorPoints: 25,
    tipBonusPct: 8,
    patienceBonusPct: 10,
    priceBonusPct: 0,
    extraCustomerSlots: 1,
    trafficBonusPct: 12,
  },
  {
    id: 'sukunda_lamps',
    name: 'Brass Sukunda Lamps',
    nepaliName: 'सुकुन्दा दियो',
    description: 'Warm flickering traditional oil lamps glowing on your wooden counter.',
    effectText: '+28 Decor · +15% Tips · +10% Dish Price',
    cost: 980,
    decorPoints: 28,
    tipBonusPct: 15,
    patienceBonusPct: 8,
    priceBonusPct: 10,
    extraCustomerSlots: 0,
    trafficBonusPct: 10,
  },
  {
    id: 'ankhi_jhyal',
    name: 'Carved Ankhi Jhyal',
    nepaliName: 'आँखी झ्याल',
    description: 'Intricate Newari lattice woodcraft & Dachi Appa brick facade.',
    effectText: '+35 Decor · +15% Dish Price · +15% Traffic',
    cost: 1450,
    decorPoints: 35,
    tipBonusPct: 10,
    patienceBonusPct: 10,
    priceBonusPct: 15,
    extraCustomerSlots: 0,
    trafficBonusPct: 15,
  },
  {
    id: 'dhaka_tihar',
    name: 'Dhaka & Tihar Lights',
    nepaliName: 'ढाका र झिलिमिली बत्ती',
    description: 'Festive Dhaka cloth canopy and warm evening lights above the counter.',
    effectText: '+42 Decor · +22% Tips · +15% Patience',
    cost: 2100,
    decorPoints: 42,
    tipBonusPct: 22,
    patienceBonusPct: 15,
    priceBonusPct: 10,
    extraCustomerSlots: 0,
    trafficBonusPct: 15,
  },
];

export const EQUIPMENT: EquipmentDefinition[] = [
  {
    id: 'extra_stove_3',
    name: '3rd Clay Makal Stove',
    nepaliName: 'तेस्रो माकल चुलो',
    description: 'Add a third cooking station so you can prepare more Khaja simultaneously.',
    effectText: 'Unlocks 3rd Cooking Station',
    cost: 360,
    extraBurners: 1,
  },
  {
    id: 'iron_tawa',
    name: 'Heavy Cast-Iron Tawa',
    nepaliName: 'फलामको तावा',
    description: 'Seasoned thick iron griddle heats evenly for faster sizzling.',
    effectText: '25% Faster Cooking Speed',
    cost: 620,
    speedBonusPct: 25,
  },
  {
    id: 'brass_karuwa',
    name: 'Brass Karuwa & Anti',
    nepaliName: 'करुवा र अन्ती',
    description: 'Traditional pouring vessel that boosts beverage value & speed.',
    effectText: '+Rs. 30 on Drinks & +10% Speed',
    cost: 880,
    drinkBonusRs: 30,
    speedBonusPct: 10,
  },
  {
    id: 'extra_stove_4',
    name: '4th Heritage Brick Burner',
    nepaliName: 'चौथो इँटा चुलो',
    description: 'Expand your counter to four simultaneous cooking stations.',
    effectText: 'Unlocks 4th Cooking Station',
    cost: 1280,
    extraBurners: 1,
  },
  {
    id: 'nanglo_platter',
    name: 'Nanglo & Brass Bota Set',
    nepaliName: 'नाङ्लो र बोटा सेट',
    description: 'Authentic bamboo tray & hammered brass bowls raise dish value.',
    effectText: '+25% Selling Price on All Dishes',
    cost: 1700,
    priceBonusPct: 25,
  },
  {
    id: 'copper_warmer',
    name: 'Copper Bhutuwa Warmer',
    nepaliName: 'तामाको भाँडो',
    description: 'Expands your serving pass from 4 to 6 plates & speeds prep.',
    effectText: '6 Ready Pass Slots · +15% Speed',
    cost: 2050,
    extraTraySlots: 2,
    speedBonusPct: 15,
  },
];

export const SHOP_LEVEL_TIERS: ShopLevelTier[] = [
  {
    level: 1,
    title: 'Roadside Khaja Stall',
    nepaliTitle: 'सुरुवाती खाजा पसल',
    minDecor: 0,
    xpRequired: 0,
    rewardRs: 0,
    unlockSummary: 'Chiura Choila, Egg Bara & Aalu Tama',
    nepaliUnlockSummary: 'चिउरा छोइला, बारा र आलु तामा सुरु',
    maxOrderItems: 2,
    trafficMultiplier: 1.0,
    speedBonusPct: 0,
    tipBonusPct: 0,
  },
  {
    level: 2,
    title: 'Cozy Newari Pasal',
    nepaliTitle: 'रमाइलो नेवारी पसल',
    minDecor: 25,
    xpRequired: 120,
    rewardRs: 150,
    unlockSummary: 'Yomari, Chatamari & Office Guests',
    nepaliUnlockSummary: 'योमरी, चतामरी र नयाँ ग्राहक खुल्यो',
    maxOrderItems: 2,
    trafficMultiplier: 1.18,
    speedBonusPct: 5,
    tipBonusPct: 5,
  },
  {
    level: 3,
    title: 'Popular Gali Khaja Ghar',
    nepaliTitle: 'लोकप्रिय गल्ली खाजा घर',
    minDecor: 55,
    xpRequired: 300,
    rewardRs: 250,
    unlockSummary: 'Juju Dhau, Aila & Local Sahuji',
    nepaliUnlockSummary: 'जुजु धौ, ऐला र साहुजी पाहुना खुल्यो',
    maxOrderItems: 2,
    trafficMultiplier: 1.35,
    speedBonusPct: 10,
    tipBonusPct: 10,
  },
  {
    level: 4,
    title: 'Heritage Bhaktapur Kitchen',
    nepaliTitle: 'सम्पदा नेवारी खाजा घर',
    minDecor: 90,
    xpRequired: 560,
    rewardRs: 400,
    unlockSummary: 'Samay Baji Platter & 3-Dish Orders',
    nepaliUnlockSummary: 'समय बजी सेट र ठूला अर्डर खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 1.52,
    speedBonusPct: 15,
    tipBonusPct: 15,
  },
  {
    level: 5,
    title: 'Ason Heritage Khaja House',
    nepaliTitle: 'प्रसिद्ध असन खाजा घर',
    minDecor: 120,
    xpRequired: 900,
    rewardRs: 600,
    unlockSummary: '+20% Cooking Speed & +20% Tips',
    nepaliUnlockSummary: 'छिटो पाक्ने सुविधा र धेरै टिप्स',
    maxOrderItems: 3,
    trafficMultiplier: 1.72,
    speedBonusPct: 20,
    tipBonusPct: 20,
  },
  {
    level: 6,
    title: 'Royal Newari Khaja Ghar',
    nepaliTitle: 'शाही नेवारी खाजा घर',
    minDecor: 155,
    xpRequired: 1350,
    rewardRs: 900,
    unlockSummary: 'Master Chef Status · Max Tips & Crowd',
    nepaliUnlockSummary: 'मास्टर सेफ दर्जा र अधिकतम ग्राहक',
    maxOrderItems: 3,
    trafficMultiplier: 1.9,
    speedBonusPct: 25,
    tipBonusPct: 28,
  },
];

export const CUSTOMER_ARCHETYPES: CustomerArchetype[] = [
  {
    id: 'pasal_dai',
    label: 'Ramesh Dai',
    nepaliLabel: 'रमेश दाइ',
    patienceSec: 36,
    tipMultiplier: 1.0,
    minShopLevel: 1,
    favorites: ['chiura_choila', 'bara', 'aalu_tama'],
  },
  {
    id: 'college_didi',
    label: 'Srijana',
    nepaliLabel: 'सिर्जना बहिनी',
    patienceSec: 33,
    tipMultiplier: 1.1,
    minShopLevel: 1,
    favorites: ['bara', 'yomari', 'chatamari'],
  },
  {
    id: 'bhaktapur_baje',
    label: 'Kancha Baje',
    nepaliLabel: 'कान्छा बाजे',
    patienceSec: 40,
    tipMultiplier: 1.25,
    minShopLevel: 1,
    favorites: ['chiura_choila', 'juju_dhau', 'samay_baji'],
  },
  {
    id: 'office_kanchha',
    label: 'Bikram',
    nepaliLabel: 'बिक्रम जी',
    patienceSec: 30,
    tipMultiplier: 1.3,
    minShopLevel: 2,
    favorites: ['chatamari', 'aalu_tama', 'thwon_aila'],
  },
  {
    id: 'mountain_trekker',
    label: 'Maya',
    nepaliLabel: 'माया (पाहुना)',
    patienceSec: 36,
    tipMultiplier: 1.55,
    minShopLevel: 2,
    favorites: ['yomari', 'juju_dhau', 'samay_baji'],
  },
  {
    id: 'local_sahuji',
    label: 'Sahuji',
    nepaliLabel: 'साहुजी',
    patienceSec: 35,
    tipMultiplier: 1.65,
    minShopLevel: 3,
    favorites: ['samay_baji', 'thwon_aila', 'chiura_choila'],
  },
];

export const GALLA_DENOMINATIONS: RupeeDenomination[] = [1000, 500, 100, 50, 20, 10, 5];

export const INITIAL_GALLA_COUNTS: Record<RupeeDenomination, number> = {
  1000: 0,
  500: 1,
  100: 4,
  50: 5,
  20: 8,
  10: 10,
  5: 10,
};

export function generateCustomerPayment(billAmount: number): {
  notes: RupeeDenomination[];
  totalPaid: number;
} {
  // 40% chance of exact or near-exact multi-note cash, 60% chance of paying with a larger Nepali note (Rs. 200/500/1000)
  const useBigNote = Math.random() < 0.62;
  if (useBigNote) {
    if (billAmount <= 100 && Math.random() < 0.45) {
      return { notes: [100], totalPaid: 100 };
    }
    if (billAmount <= 500) {
      return { notes: [500], totalPaid: 500 };
    }
    return { notes: [1000], totalPaid: 1000 };
  }

  // Build exact note breakdown for Rs. billAmount (multiples of 5)
  const notes: RupeeDenomination[] = [];
  let rem = billAmount;
  const denoms: RupeeDenomination[] = [1000, 500, 100, 50, 20, 10, 5];
  for (const d of denoms) {
    while (rem >= d) {
      notes.push(d);
      rem -= d;
    }
  }
  return { notes, totalPaid: billAmount };
}

export function computeDecorScore(ownedDecor: DecorId[]): number {
  return ownedDecor.reduce((sum, id) => {
    const def = DECORATIONS.find((d) => d.id === id);
    return sum + (def ? def.decorPoints : 0);
  }, 0);
}

export function getShopLevelTier(decorScore: number, xp = 0): ShopLevelTier {
  const effectiveXp = xp + decorScore * 2;
  let current = SHOP_LEVEL_TIERS[0];
  for (const tier of SHOP_LEVEL_TIERS) {
    if (effectiveXp >= tier.xpRequired || decorScore >= tier.minDecor) {
      current = tier;
    }
  }
  return current;
}

export function getShopLevelProgress(xp: number, decorScore: number) {
  const effectiveXp = xp + decorScore * 2;
  const tier = getShopLevelTier(decorScore, xp);
  const nextTier =
    SHOP_LEVEL_TIERS.find((t) => t.level === tier.level + 1) ?? null;

  if (!nextTier) {
    return {
      tier,
      nextTier: null,
      effectiveXp,
      currentFloorXp: tier.xpRequired,
      nextTargetXp: tier.xpRequired,
      progressPct: 100,
    };
  }

  const span = Math.max(1, nextTier.xpRequired - tier.xpRequired);
  const gained = Math.max(0, effectiveXp - tier.xpRequired);
  const progressPct = Math.min(100, Math.round((gained / span) * 100));

  return {
    tier,
    nextTier,
    effectiveXp,
    currentFloorXp: tier.xpRequired,
    nextTargetXp: nextTier.xpRequired,
    progressPct,
  };
}

export function getShopBonuses(
  ownedDecor: DecorId[],
  ownedEquipment: EquipmentId[],
  xp = 0
) {
  let tipBonusPct = 0;
  let patienceBonusPct = 0;
  let priceBonusPct = 0;
  let extraCustomerSlots = 0;
  let trafficBonusPct = 0;

  for (const id of ownedDecor) {
    const d = DECORATIONS.find((item) => item.id === id);
    if (!d) continue;
    tipBonusPct += d.tipBonusPct;
    patienceBonusPct += d.patienceBonusPct;
    priceBonusPct += d.priceBonusPct;
    extraCustomerSlots += d.extraCustomerSlots;
    trafficBonusPct += d.trafficBonusPct;
  }

  let extraBurners = 0;
  let speedBonusPct = 0;
  let drinkBonusRs = 0;
  let extraTraySlots = 0;

  for (const id of ownedEquipment) {
    const e = EQUIPMENT.find((item) => item.id === id);
    if (!e) continue;
    extraBurners += e.extraBurners ?? 0;
    speedBonusPct += e.speedBonusPct ?? 0;
    drinkBonusRs += e.drinkBonusRs ?? 0;
    priceBonusPct += e.priceBonusPct ?? 0;
    extraTraySlots += e.extraTraySlots ?? 0;
  }

  const decorScore = computeDecorScore(ownedDecor);
  const levelProgress = getShopLevelProgress(xp, decorScore);
  const tier = levelProgress.tier;

  tipBonusPct += tier.tipBonusPct;
  speedBonusPct += tier.speedBonusPct;

  return {
    decorScore,
    tier,
    levelProgress,
    maxCustomers: 3 + extraCustomerSlots,
    burnerCount: 2 + extraBurners,
    trayCapacity: 4 + extraTraySlots,
    tipMultiplier: 1 + tipBonusPct / 100,
    patienceMultiplier: 1 + patienceBonusPct / 100,
    priceMultiplier: 1 + priceBonusPct / 100,
    speedMultiplier: 1 + speedBonusPct / 100,
    drinkBonusRs,
    trafficMultiplier: tier.trafficMultiplier * (1 + trafficBonusPct / 100),
    tipBonusPct,
    patienceBonusPct,
    priceBonusPct,
    speedBonusPct,
  };
}

export function getDishEffectivePrice(
  dish: DishDefinition,
  priceMultiplier: number,
  drinkBonusRs: number
): number {
  const base = dish.basePrice * priceMultiplier + (dish.isDrink ? drinkBonusRs : 0);
  return Math.round(base / 5) * 5;
}

export function getDayTargetSales(day: number, shopLevel: number): number {
  return Math.round(((460 + (day - 1) * 200) * (1 + (shopLevel - 1) * 0.16)) / 10) * 10;
}
