export type RupeeDenomination = 5 | 10 | 20 | 50 | 100 | 500 | 1000;

export type DishId =
  | 'chiura_choila'
  | 'bara'
  | 'aalu_tama'
  | 'yomari'
  | 'chatamari'
  | 'juju_dhau'
  | 'thwon_aila'
  | 'samay_baji'
  | 'bhutan'
  | 'kwati'
  | 'kachela'
  | 'sel_roti'
  | 'chyang_baji'
  | 'sanya_khuna'
  | 'khaja_platter'
  | 'bhoj_thali';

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
  | 'sarangi_artist'
  | 'office_kanchha'
  | 'mountain_trekker'
  | 'doctor_didi'
  | 'festive_aama'
  | 'local_sahuji'
  | 'food_critic';

export type TipBehaviorType =
  | 'balanced'
  | 'budget_exact'
  | 'favorite_lover'
  | 'speed_rush'
  | 'steady_blessing'
  | 'generous_big_note'
  | 'vip_combo';

export type PaymentStyle = 'small_notes' | 'mixed' | 'big_notes';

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
  tipBehavior: TipBehaviorType;
  paymentStyle: PaymentStyle;
  minOrderItems?: number;
  behaviorBadgeNepali: string;
  behaviorHintNepali: string;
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
    unlockCost: 850,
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
    unlockCost: 1350,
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
    unlockCost: 1850,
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
    unlockCost: 2450,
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
    unlockCost: 3400,
    requiredShopLevel: 4,
    station: 'plate',
    recipe: ['chiura', 'choila_meat', 'egg', 'mustard_achar'],
    needsHeat: false,
  },
  {
    id: 'bhutan',
    name: 'Spicy Bhutan Fry',
    nepaliName: 'भुटान फ्राई',
    romanName: 'Bhutan Fry',
    description: 'Pan-seared spiced Newari meat sautéed in smoky masala & mustard oil.',
    basePrice: 240,
    cookTimeSec: 2.3,
    unlockCost: 4500,
    requiredShopLevel: 10,
    station: 'karahi',
    recipe: ['choila_meat', 'tama_masala', 'mustard_achar'],
    needsHeat: true,
  },
  {
    id: 'kwati',
    name: 'Kwati Bean Broth',
    nepaliName: 'क्वाँटी झोल',
    romanName: 'Kwati Soup',
    description: 'Warm festive nine-bean & lentil broth simmered with tangy masala & achar.',
    basePrice: 220,
    cookTimeSec: 2.5,
    unlockCost: 5400,
    requiredShopLevel: 12,
    station: 'karahi',
    recipe: ['lentil_batter', 'tama_masala', 'mustard_achar'],
    needsHeat: true,
  },
  {
    id: 'kachela',
    name: 'Kachela & Chiura',
    nepaliName: 'कचेला चिउरा',
    romanName: 'Kachela',
    description: 'Traditional spiced marinated meat served cold beside crunchy chiura & tama sauce.',
    basePrice: 255,
    cookTimeSec: 1.5,
    unlockCost: 6400,
    requiredShopLevel: 14,
    station: 'plate',
    recipe: ['chiura', 'choila_meat', 'tama_masala'],
    needsHeat: false,
  },
  {
    id: 'sel_roti',
    name: 'Sel Roti & Achar',
    nepaliName: 'सेल रोटी अचार',
    romanName: 'Sel Roti',
    description: 'Crispy golden rice-flour ring fried on the pan and paired with spicy achar.',
    basePrice: 270,
    cookTimeSec: 2.2,
    unlockCost: 7500,
    requiredShopLevel: 16,
    station: 'tawa',
    recipe: ['rice_batter', 'mustard_achar'],
    needsHeat: true,
  },
  {
    id: 'chyang_baji',
    name: 'Dahi Chiura & Egg',
    nepaliName: 'दही चिउरा सेट',
    romanName: 'Dahi Chiura',
    description: 'Cool Bhaktapur Juju Dhau tossed with beaten chiura and boiled egg slices.',
    basePrice: 265,
    cookTimeSec: 1.4,
    unlockCost: 8400,
    requiredShopLevel: 17,
    station: 'plate',
    recipe: ['chiura', 'kataro_curd', 'egg'],
    needsHeat: false,
  },
  {
    id: 'sanya_khuna',
    name: 'Sanya Khuna',
    nepaliName: 'सन्या खुना',
    romanName: 'Sanya Khuna',
    description: 'Tangy Newari spiced potato-bamboo & smoky meat roast finished with mustard achar.',
    basePrice: 290,
    cookTimeSec: 2.4,
    unlockCost: 9500,
    requiredShopLevel: 18,
    station: 'karahi',
    recipe: ['aalu_tama_mix', 'choila_meat', 'mustard_achar'],
    needsHeat: true,
  },
  {
    id: 'khaja_platter',
    name: 'Ason Khaja Platter',
    nepaliName: 'असन खाजा थाली',
    romanName: 'Ason Thali',
    description: 'Street-market platter combining chiura, crispy lentil bara mix & creamy curd.',
    basePrice: 340,
    cookTimeSec: 1.8,
    unlockCost: 11000,
    requiredShopLevel: 19,
    station: 'plate',
    recipe: ['chiura', 'lentil_batter', 'kataro_curd'],
    needsHeat: false,
  },
  {
    id: 'bhoj_thali',
    name: 'Royal Bhoj Sukul',
    nepaliName: 'शाही नेवारी भोज',
    romanName: 'Royal Bhoj',
    description: 'Grand Level-20 Sukul feast: chiura, choila, aalu tama & sweet Juju Dhau.',
    basePrice: 420,
    cookTimeSec: 2.5,
    unlockCost: 13500,
    requiredShopLevel: 20,
    station: 'plate',
    recipe: ['chiura', 'choila_meat', 'aalu_tama_mix', 'kataro_curd'],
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
    cost: 850,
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
    cost: 1450,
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
    cost: 2400,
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
    cost: 3500,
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
    cost: 5200,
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
    cost: 7800,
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
    cost: 1500,
    extraBurners: 1,
  },
  {
    id: 'iron_tawa',
    name: 'Heavy Cast-Iron Tawa',
    nepaliName: 'फलामको तावा',
    description: 'Seasoned thick iron griddle heats evenly for faster sizzling.',
    effectText: '25% Faster Cooking Speed',
    cost: 2400,
    speedBonusPct: 25,
  },
  {
    id: 'brass_karuwa',
    name: 'Brass Karuwa & Anti',
    nepaliName: 'करुवा र अन्ती',
    description: 'Traditional pouring vessel that boosts beverage value & speed.',
    effectText: '+Rs. 30 on Drinks & +10% Speed',
    cost: 3400,
    drinkBonusRs: 30,
    speedBonusPct: 10,
  },
  {
    id: 'extra_stove_4',
    name: '4th Heritage Brick Burner',
    nepaliName: 'चौथो इँटा चुलो',
    description: 'Expand your counter to four simultaneous cooking stations.',
    effectText: 'Unlocks 4th Cooking Station',
    cost: 4800,
    extraBurners: 1,
  },
  {
    id: 'nanglo_platter',
    name: 'Nanglo & Brass Bota Set',
    nepaliName: 'नाङ्लो र बोटा सेट',
    description: 'Authentic bamboo tray & hammered brass bowls raise dish value.',
    effectText: '+25% Selling Price on All Dishes',
    cost: 6500,
    priceBonusPct: 25,
  },
  {
    id: 'copper_warmer',
    name: 'Copper Bhutuwa Warmer',
    nepaliName: 'तामाको भाँडो',
    description: 'Expands your serving pass from 4 to 6 plates & speeds prep.',
    effectText: '6 Ready Pass Slots · +15% Speed',
    cost: 8500,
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
    unlockSummary: '1 customer at a time · Chiura Choila, Bara & Aalu Tama',
    nepaliUnlockSummary: '१-१ ग्राहक आउने · सुरुवाती खाजा पसल',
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
    xpRequired: 110,
    rewardRs: 150,
    unlockSummary: '2 customers per wave · Yomari & Chatamari unlockable',
    nepaliUnlockSummary: '२-२ ग्राहक आउने · योमरी र चतामरी खुल्यो',
    maxOrderItems: 2,
    trafficMultiplier: 1.12,
    speedBonusPct: 4,
    tipBonusPct: 4,
  },
  {
    level: 3,
    title: 'Popular Gali Khaja Ghar',
    nepaliTitle: 'लोकप्रिय गल्ली खाजा घर',
    minDecor: 55,
    xpRequired: 260,
    rewardRs: 240,
    unlockSummary: '3 customers per wave · Juju Dhau & Aila unlockable',
    nepaliUnlockSummary: '३-३ ग्राहक आउने · जुजु धौ र ऐला खुल्यो',
    maxOrderItems: 2,
    trafficMultiplier: 1.24,
    speedBonusPct: 8,
    tipBonusPct: 8,
  },
  {
    level: 4,
    title: 'Heritage Bhaktapur Kitchen',
    nepaliTitle: 'सम्पदा नेवारी खाजा घर',
    minDecor: 90,
    xpRequired: 460,
    rewardRs: 350,
    unlockSummary: '4 customers per wave · Samay Baji & 3-Dish Orders',
    nepaliUnlockSummary: '४-४ ग्राहक आउने · समय बजी सेट खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 1.35,
    speedBonusPct: 12,
    tipBonusPct: 12,
  },
  {
    level: 5,
    title: 'Ason Heritage Khaja House',
    nepaliTitle: 'प्रसिद्ध असन खाजा घर',
    minDecor: 120,
    xpRequired: 720,
    rewardRs: 450,
    unlockSummary: '5 customers per wave · +15% Cooking Speed',
    nepaliUnlockSummary: '५-५ ग्राहकको लहर · छिटो पाक्ने सुविधा',
    maxOrderItems: 3,
    trafficMultiplier: 1.45,
    speedBonusPct: 15,
    tipBonusPct: 15,
  },
  {
    level: 6,
    title: 'Patan Courtyard Khaja',
    nepaliTitle: 'पाटन चोक खाजा घर',
    minDecor: 155,
    xpRequired: 1040,
    rewardRs: 550,
    unlockSummary: '6 customers per wave · +18% Speed & Tips',
    nepaliUnlockSummary: '६-६ ग्राहकको लहर · धेरै टिप्स र गति',
    maxOrderItems: 3,
    trafficMultiplier: 1.55,
    speedBonusPct: 18,
    tipBonusPct: 18,
  },
  {
    level: 7,
    title: 'Kathmandu Galli Kitchen',
    nepaliTitle: 'काठमाडौँ गल्ली भान्छा',
    minDecor: 9999,
    xpRequired: 1420,
    rewardRs: 650,
    unlockSummary: '7 customers per wave · +21% Speed & Tips',
    nepaliUnlockSummary: '७-७ ग्राहकको लहर · +२१% गति र टिप्स',
    maxOrderItems: 3,
    trafficMultiplier: 1.65,
    speedBonusPct: 21,
    tipBonusPct: 21,
  },
  {
    level: 8,
    title: 'Dachi Appa Bistro',
    nepaliTitle: 'दाची इँटा खाजा घर',
    minDecor: 9999,
    xpRequired: 1860,
    rewardRs: 750,
    unlockSummary: '8 customers per wave · +24% Speed & Tips',
    nepaliUnlockSummary: '८-८ ग्राहकको लहर · +२४% गति र टिप्स',
    maxOrderItems: 3,
    trafficMultiplier: 1.75,
    speedBonusPct: 24,
    tipBonusPct: 24,
  },
  {
    level: 9,
    title: 'Durbar Square Feast Hall',
    nepaliTitle: 'दरबार स्क्वायर भोजनालय',
    minDecor: 9999,
    xpRequired: 2360,
    rewardRs: 850,
    unlockSummary: '9 customers per wave · +27% Speed & Tips',
    nepaliUnlockSummary: '९-९ ग्राहकको लहर · +२७% गति र टिप्स',
    maxOrderItems: 3,
    trafficMultiplier: 1.85,
    speedBonusPct: 27,
    tipBonusPct: 27,
  },
  {
    level: 10,
    title: 'Grand Newari Bhoj Hall',
    nepaliTitle: 'महान नेवारी भोज हल',
    minDecor: 9999,
    xpRequired: 2920,
    rewardRs: 1000,
    unlockSummary: '10 customers per wave · Spicy Bhutan Fry unlocks!',
    nepaliUnlockSummary: '१०-१० ग्राहक लहर · भुटान फ्राई खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 1.95,
    speedBonusPct: 30,
    tipBonusPct: 30,
  },
  {
    level: 11,
    title: 'Pashupati Heritage Dining',
    nepaliTitle: 'सम्पदा नेवारी भान्छा',
    minDecor: 9999,
    xpRequired: 3540,
    rewardRs: 1100,
    unlockSummary: '10 customers per wave · +33% Speed & Tips',
    nepaliUnlockSummary: '१० ग्राहक लहर · +३३% गति र टिप्स',
    maxOrderItems: 3,
    trafficMultiplier: 2.0,
    speedBonusPct: 33,
    tipBonusPct: 33,
  },
  {
    level: 12,
    title: 'Kirtipur Festive Kitchen',
    nepaliTitle: 'कीर्तिपुर उत्सव भान्छा',
    minDecor: 9999,
    xpRequired: 4220,
    rewardRs: 1250,
    unlockSummary: 'Kwati Nine-Bean Broth unlocks!',
    nepaliUnlockSummary: 'नयाँ परिकार: क्वाँटी झोल खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 2.05,
    speedBonusPct: 36,
    tipBonusPct: 36,
  },
  {
    level: 13,
    title: 'Nyatapola Royal Khaja',
    nepaliTitle: 'न्यातापोल शाही खाजा',
    minDecor: 9999,
    xpRequired: 4960,
    rewardRs: 1350,
    unlockSummary: '10 customers per wave · +39% Speed & Tips',
    nepaliUnlockSummary: '१० ग्राहक लहर · +३९% गति र टिप्स',
    maxOrderItems: 3,
    trafficMultiplier: 2.1,
    speedBonusPct: 39,
    tipBonusPct: 39,
  },
  {
    level: 14,
    title: 'Indra Chowk Master Pasal',
    nepaliTitle: 'इन्द्रचोक मास्टर पसल',
    minDecor: 9999,
    xpRequired: 5760,
    rewardRs: 1500,
    unlockSummary: 'Kachela & Chiura unlocks!',
    nepaliUnlockSummary: 'नयाँ परिकार: कचेला चिउरा खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 2.15,
    speedBonusPct: 42,
    tipBonusPct: 42,
  },
  {
    level: 15,
    title: 'Malla Court Culinary House',
    nepaliTitle: 'मल्लकालीन पाकशाला',
    minDecor: 9999,
    xpRequired: 6620,
    rewardRs: 1650,
    unlockSummary: '+45% Cooking Speed & +45% Tips',
    nepaliUnlockSummary: '+४५% छिटो पकाइ र +४५% टिप्स',
    maxOrderItems: 3,
    trafficMultiplier: 2.2,
    speedBonusPct: 45,
    tipBonusPct: 45,
  },
  {
    level: 16,
    title: 'Tihar Festival Pavilion',
    nepaliTitle: 'तिहार झिलिमिली पसल',
    minDecor: 9999,
    xpRequired: 7540,
    rewardRs: 1800,
    unlockSummary: 'Crispy Sel Roti & Achar unlocks!',
    nepaliUnlockSummary: 'नयाँ परिकार: सेल रोटी अचार खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 2.25,
    speedBonusPct: 48,
    tipBonusPct: 48,
  },
  {
    level: 17,
    title: 'Bhaktapur Curd House',
    nepaliTitle: 'भक्तपुर दही खाजा घर',
    minDecor: 9999,
    xpRequired: 8520,
    rewardRs: 1950,
    unlockSummary: 'Dahi Chiura & Egg Set unlocks!',
    nepaliUnlockSummary: 'नयाँ परिकार: दही चिउरा सेट खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 2.3,
    speedBonusPct: 51,
    tipBonusPct: 51,
  },
  {
    level: 18,
    title: 'Thimi Heritage Sukul',
    nepaliTitle: 'थिमि सुकुल भोज घर',
    minDecor: 9999,
    xpRequired: 9560,
    rewardRs: 2150,
    unlockSummary: 'Sanya Khuna Roast unlocks!',
    nepaliUnlockSummary: 'नयाँ परिकार: सन्या खुना खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 2.35,
    speedBonusPct: 54,
    tipBonusPct: 54,
  },
  {
    level: 19,
    title: 'Ason Grand Banquet',
    nepaliTitle: 'असन महोत्सव भान्छा',
    minDecor: 9999,
    xpRequired: 10660,
    rewardRs: 2350,
    unlockSummary: 'Ason Khaja Platter unlocks!',
    nepaliUnlockSummary: 'नयाँ परिकार: असन खाजा थाली खुल्यो',
    maxOrderItems: 3,
    trafficMultiplier: 2.4,
    speedBonusPct: 57,
    tipBonusPct: 57,
  },
  {
    level: 20,
    title: 'Royal Newari Bhoj Samrat',
    nepaliTitle: 'शाही नेवारी भोज सम्राट',
    minDecor: 9999,
    xpRequired: 11850,
    rewardRs: 3000,
    unlockSummary: 'Royal Bhoj Sukul Feast · Supreme Level 20 Master!',
    nepaliUnlockSummary: 'शाही नेवारी भोज खुल्यो · सर्वोच्च लेभल २०!',
    maxOrderItems: 3,
    trafficMultiplier: 2.5,
    speedBonusPct: 60,
    tipBonusPct: 60,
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
    favorites: ['chiura_choila', 'bara', 'aalu_tama', 'bhutan', 'sanya_khuna'],
    tipBehavior: 'balanced',
    paymentStyle: 'mixed',
    behaviorBadgeNepali: 'सन्तुलित टिप',
    behaviorHintNepali: 'छरछिमेकी · समयमै सेवा गरे राम्रो टिप',
  },
  {
    id: 'college_didi',
    label: 'Srijana',
    nepaliLabel: 'सिर्जना बहिनी',
    patienceSec: 34,
    tipMultiplier: 0.88,
    minShopLevel: 1,
    favorites: ['bara', 'yomari', 'chatamari', 'sel_roti', 'chyang_baji'],
    tipBehavior: 'budget_exact',
    paymentStyle: 'small_notes',
    behaviorBadgeNepali: 'खुद्रा पैसा',
    behaviorHintNepali: 'प्रायः मिल्ने खुद्रा तिर्छिन् · फेभरेटमा +टिप',
  },
  {
    id: 'bhaktapur_baje',
    label: 'Kancha Baje',
    nepaliLabel: 'कान्छा बाजे',
    patienceSec: 40,
    tipMultiplier: 1.25,
    minShopLevel: 1,
    favorites: ['chiura_choila', 'juju_dhau', 'samay_baji', 'kwati', 'bhoj_thali'],
    tipBehavior: 'favorite_lover',
    paymentStyle: 'mixed',
    behaviorBadgeNepali: 'फेभरेट प्रेमी',
    behaviorHintNepali: 'मनपर्ने परम्परागत खाजामा +४५% बोनस टिप',
  },
  {
    id: 'sarangi_artist',
    label: 'Kiran (Sarangi)',
    nepaliLabel: 'किरण (सारङ्गी)',
    patienceSec: 42,
    tipMultiplier: 1.05,
    minShopLevel: 1,
    favorites: ['bara', 'aalu_tama', 'thwon_aila', 'kwati', 'kachela'],
    tipBehavior: 'favorite_lover',
    paymentStyle: 'small_notes',
    behaviorBadgeNepali: 'साना नोट · +फेभरेट',
    behaviorHintNepali: 'गल्लामा खुद्रा नोट थप्छन् · फेभरेटमा +६०% टिप',
  },
  {
    id: 'office_kanchha',
    label: 'Bikram',
    nepaliLabel: 'बिक्रम जी',
    patienceSec: 29,
    tipMultiplier: 1.3,
    minShopLevel: 2,
    favorites: ['chatamari', 'aalu_tama', 'thwon_aila', 'bhutan', 'khaja_platter'],
    tipBehavior: 'speed_rush',
    paymentStyle: 'mixed',
    behaviorBadgeNepali: '⚡ छिटो सेवा टिप',
    behaviorHintNepali: 'छिटो पस्के भारी टिप · ढिलो भए टिप शून्य',
  },
  {
    id: 'mountain_trekker',
    label: 'Maya',
    nepaliLabel: 'माया (पाहुना)',
    patienceSec: 36,
    tipMultiplier: 1.55,
    minShopLevel: 2,
    favorites: ['yomari', 'juju_dhau', 'samay_baji', 'sel_roti', 'bhoj_thali'],
    tipBehavior: 'generous_big_note',
    paymentStyle: 'big_notes',
    behaviorBadgeNepali: '🏔️ ठूलो नोट · उदार',
    behaviorHintNepali: 'रु ५००/१००० नोट र उदार बोनस टिप',
  },
  {
    id: 'doctor_didi',
    label: 'Dr. Anjali',
    nepaliLabel: 'डा. अञ्जली',
    patienceSec: 28,
    tipMultiplier: 1.35,
    minShopLevel: 2,
    favorites: ['aalu_tama', 'yomari', 'juju_dhau', 'kwati', 'chyang_baji'],
    tipBehavior: 'speed_rush',
    paymentStyle: 'mixed',
    behaviorBadgeNepali: '⚡ तुरुन्त टिप',
    behaviorHintNepali: 'हस्पिटल ब्रेक: छिटो पस्के २.१x बोनस टिप',
  },
  {
    id: 'festive_aama',
    label: 'Laxmi Aama',
    nepaliLabel: 'लक्ष्मी आमा',
    patienceSec: 45,
    tipMultiplier: 1.2,
    minShopLevel: 2,
    favorites: ['yomari', 'juju_dhau', 'samay_baji', 'sel_roti', 'bhoj_thali'],
    tipBehavior: 'steady_blessing',
    paymentStyle: 'small_notes',
    behaviorBadgeNepali: '🙏 आशिर्वाद टिप',
    behaviorHintNepali: 'पक्का न्यूनतम टिप · २+ अर्डरमा +३५% बोनस',
  },
  {
    id: 'local_sahuji',
    label: 'Sahuji',
    nepaliLabel: 'साहुजी',
    patienceSec: 35,
    tipMultiplier: 1.65,
    minShopLevel: 3,
    favorites: ['samay_baji', 'thwon_aila', 'chiura_choila', 'kachela', 'khaja_platter', 'bhoj_thali'],
    tipBehavior: 'vip_combo',
    paymentStyle: 'big_notes',
    minOrderItems: 2,
    behaviorBadgeNepali: '👑 साहुजी कम्बो',
    behaviorHintNepali: 'ठूलो अर्डर र फेभरेटमा उच्च टिप',
  },
  {
    id: 'food_critic',
    label: 'Rohan (Vlogger)',
    nepaliLabel: 'रोहन (फुड भ्लगर)',
    patienceSec: 34,
    tipMultiplier: 1.5,
    minShopLevel: 3,
    favorites: ['chatamari', 'samay_baji', 'thwon_aila', 'yomari', 'bhutan', 'sanya_khuna', 'bhoj_thali'],
    tipBehavior: 'vip_combo',
    paymentStyle: 'big_notes',
    minOrderItems: 2,
    behaviorBadgeNepali: '⭐ VIP रिभ्यु +XP',
    behaviorHintNepali: '२–३ डिश अर्डर · कम्बोमा +XP र भारी टिप',
  },
];

export function getCustomerArchetype(id: CustomerArchetypeId): CustomerArchetype {
  return CUSTOMER_ARCHETYPES.find((a) => a.id === id) ?? CUSTOMER_ARCHETYPES[0];
}

export interface TipCalculationResult {
  tip: number;
  xpBonus: number;
  favoriteMatchCount: number;
  reasonNepali: string | null;
}

export function calculateCustomerTip(
  archetypeId: CustomerArchetypeId,
  billAmount: number,
  orders: { dishId: DishId }[],
  patienceRatio: number,
  shopTipMultiplier: number
): TipCalculationResult {
  const archetype = getCustomerArchetype(archetypeId);
  const favoriteMatchCount = orders.filter((o) =>
    archetype.favorites.includes(o.dishId)
  ).length;

  let rate = 0;
  let xpBonus = 0;
  let reasonNepali: string | null = null;

  switch (archetype.tipBehavior) {
    case 'speed_rush':
      if (patienceRatio >= 0.65) {
        rate = archetypeId === 'doctor_didi' ? 0.34 : 0.3;
        xpBonus = 20;
        reasonNepali = '⚡ छिटो सेवा बोनस!';
      } else if (patienceRatio >= 0.45) {
        rate = 0.12;
        xpBonus = 10;
        reasonNepali = '⏱️ समयमै सेवा';
      }
      break;

    case 'favorite_lover': {
      rate = patienceRatio > 0.5 ? 0.18 : patienceRatio > 0.25 ? 0.1 : 0.04;
      if (favoriteMatchCount > 0) {
        const favBoost = archetypeId === 'sarangi_artist' ? 0.6 : 0.45;
        rate *= 1 + favBoost * Math.min(2, favoriteMatchCount);
        xpBonus = 15 + favoriteMatchCount * 5;
        reasonNepali = '❤️ मनपर्ने खाजा बोनस!';
      } else if (rate > 0.05) {
        xpBonus = 10;
      }
      break;
    }

    case 'steady_blessing':
      rate = patienceRatio > 0.5 ? 0.2 : patienceRatio > 0.12 ? 0.12 : 0.06;
      if (orders.length >= 2) {
        rate *= 1.35;
        reasonNepali = '🙏 आशिर्वाद र कम्बो टिप!';
      } else if (favoriteMatchCount > 0) {
        rate *= 1.2;
        reasonNepali = '🙏 मनपर्ने प्रसाद टिप!';
      } else {
        reasonNepali = '🙏 आशिर्वाद टिप';
      }
      xpBonus = 15;
      break;

    case 'budget_exact':
      rate = patienceRatio > 0.55 ? 0.12 : patienceRatio > 0.3 ? 0.06 : 0;
      if (favoriteMatchCount > 0 && rate > 0) {
        rate *= 1.45;
        reasonNepali = '✨ मनपर्ने खाजा टिप!';
      }
      xpBonus = rate > 0 ? 12 : 0;
      break;

    case 'generous_big_note':
      rate = patienceRatio > 0.5 ? 0.24 : patienceRatio > 0.25 ? 0.14 : 0.06;
      if (favoriteMatchCount > 0) {
        rate *= 1.25;
        reasonNepali = '🏔️ पाहुनाको उदार टिप!';
      } else if (patienceRatio > 0.5) {
        reasonNepali = '🏔️ उदार टिप!';
      }
      xpBonus = rate > 0 ? 15 : 0;
      break;

    case 'vip_combo': {
      rate = patienceRatio > 0.55 ? 0.24 : patienceRatio > 0.3 ? 0.13 : 0.05;
      const allFav = orders.length > 0 && favoriteMatchCount === orders.length;
      if (orders.length >= 2 || allFav) {
        rate *= 1.45;
        xpBonus = archetypeId === 'food_critic' ? 30 : 20;
        reasonNepali =
          archetypeId === 'food_critic' ? '⭐ फुड भ्लग रिभ्यु +XP!' : '👑 साहुजी कम्बो बोनस!';
      } else {
        xpBonus = rate > 0 ? 15 : 0;
      }
      break;
    }

    case 'balanced':
    default:
      rate = patienceRatio > 0.5 ? 0.2 : patienceRatio > 0.25 ? 0.1 : 0;
      if (favoriteMatchCount > 0 && rate > 0) {
        rate *= 1.15;
        reasonNepali = '👍 मनपर्ने छरछिमेकी टिप';
      }
      xpBonus = rate > 0 ? 15 : 0;
      break;
  }

  const tipRaw = billAmount * rate * archetype.tipMultiplier * shopTipMultiplier;
  let tip = Math.round(tipRaw / 5) * 5;
  if (archetype.tipBehavior === 'steady_blessing' && patienceRatio > 0.1 && tip < 15) {
    tip = 15;
  }

  return {
    tip,
    xpBonus,
    favoriteMatchCount,
    reasonNepali: tip > 0 ? reasonNepali : null,
  };
}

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

function buildExactNotes(amount: number): RupeeDenomination[] {
  const notes: RupeeDenomination[] = [];
  let rem = amount;
  const denoms: RupeeDenomination[] = [1000, 500, 100, 50, 20, 10, 5];
  for (const d of denoms) {
    while (rem >= d) {
      notes.push(d);
      rem -= d;
    }
  }
  return notes;
}

export function generateCustomerPayment(
  billAmount: number,
  paymentStyle: PaymentStyle = 'mixed'
): {
  notes: RupeeDenomination[];
  totalPaid: number;
} {
  if (paymentStyle === 'small_notes') {
    // 78% exact or slight Rs. 20/50 rounded-up change using small notes
    if (Math.random() < 0.78) {
      if (Math.random() < 0.65) {
        return { notes: buildExactNotes(billAmount), totalPaid: billAmount };
      }
      const step = billAmount <= 100 ? 50 : 100;
      const rounded = Math.ceil(billAmount / step) * step;
      return { notes: buildExactNotes(rounded), totalPaid: rounded };
    }
    if (billAmount <= 500 && Math.random() < 0.5) {
      return { notes: [500], totalPaid: 500 };
    }
    const base = Math.ceil(billAmount / 100) * 100;
    return { notes: buildExactNotes(base), totalPaid: base };
  }

  if (paymentStyle === 'big_notes') {
    // 86% big single note (Rs 500 or Rs 1000) testing change-making skill
    if (Math.random() < 0.86) {
      if (billAmount <= 500 && Math.random() < 0.68) {
        return { notes: [500], totalPaid: 500 };
      }
      return { notes: [1000], totalPaid: 1000 };
    }
    return { notes: buildExactNotes(billAmount), totalPaid: billAmount };
  }

  // 'mixed': 58% chance of larger single Nepali note, 42% exact notes
  if (Math.random() < 0.58) {
    if (billAmount <= 100 && Math.random() < 0.45) {
      return { notes: [100], totalPaid: 100 };
    }
    if (billAmount <= 500) {
      return { notes: [500], totalPaid: 500 };
    }
    return { notes: [1000], totalPaid: 1000 };
  }

  return { notes: buildExactNotes(billAmount), totalPaid: billAmount };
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

  const baseCustomerSlots = Math.min(4, Math.max(1, tier.level));
  const maxCustomers =
    tier.level <= 1
      ? 1
      : tier.level === 2
        ? 2
        : Math.min(4, baseCustomerSlots + extraCustomerSlots);

  return {
    decorScore,
    tier,
    levelProgress,
    maxCustomers,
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

export const COMBO_WINDOW_SEC = 15;

export interface ComboBoost {
  active: boolean;
  comboCount: number;
  xpMultiplier: number;
  repBonus: number;
  trafficBonusMultiplier: number;
  tipBonusMultiplier: number;
}

export function getComboBoost(comboCount: number, isActive: boolean): ComboBoost {
  if (!isActive || comboCount < 2) {
    return {
      active: false,
      comboCount,
      xpMultiplier: 1,
      repBonus: 0,
      trafficBonusMultiplier: 1,
      tipBonusMultiplier: 1,
    };
  }
  const xpMultiplier = Math.min(3, 1 + (comboCount - 1) * 0.5);
  const repBonus = comboCount >= 4 ? 2 : 1;
  return {
    active: true,
    comboCount,
    xpMultiplier,
    repBonus,
    trafficBonusMultiplier: 1 + repBonus * 0.12,
    tipBonusMultiplier: 1 + repBonus * 0.1,
  };
}

export function getDayTargetSales(day: number, shopLevel: number): number {
  return Math.round(((460 + (day - 1) * 200) * (1 + (shopLevel - 1) * 0.16)) / 10) * 10;
}

export type DailyMissionKind =
  | 'serve_no_walkouts'
  | 'fast_service'
  | 'combo_streak'
  | 'favorite_dishes'
  | 'specific_dish'
  | 'tips_earned';

export interface DailyMissionDefinition {
  id: string;
  kind: DailyMissionKind;
  title: string;
  nepaliTitle: string;
  description: string;
  targetDishId?: DishId;
  target: number;
  rewardRs: number;
  rewardXp: number;
}

export function getDailyMissionForDay(
  day: number,
  shopLevel: number,
  unlockedDishes: DishId[]
): DailyMissionDefinition {
  const kinds: DailyMissionKind[] = [
    'serve_no_walkouts',
    'fast_service',
    'combo_streak',
    'favorite_dishes',
    'specific_dish',
    'tips_earned',
  ];

  const kind = kinds[(Math.max(1, day) - 1) % kinds.length];
  const rewardRs =
    Math.round((120 + (day - 1) * 45 + (shopLevel - 1) * 40) / 10) * 10;
  const rewardXp = 60 + (day - 1) * 15 + (shopLevel - 1) * 20;

  switch (kind) {
    case 'serve_no_walkouts': {
      const target = Math.min(10, 4 + Math.floor((day + shopLevel) / 2));
      return {
        id: `day_${day}_no_walkout`,
        kind,
        title: `Zero Walkouts (${target})`,
        nepaliTitle: 'कोही नरिसाऊन्',
        description: `Serve ${target} customers without letting anyone leave angry`,
        target,
        rewardRs,
        rewardXp,
      };
    }
    case 'fast_service': {
      const target = Math.min(9, 4 + Math.floor((day + shopLevel) / 2));
      return {
        id: `day_${day}_fast`,
        kind,
        title: `Quick Service (${target})`,
        nepaliTitle: 'छिटो सेवा',
        description: `Serve ${target} customers with over 50% patience left`,
        target,
        rewardRs: rewardRs + 20,
        rewardXp: rewardXp + 15,
      };
    }
    case 'combo_streak': {
      const target = Math.min(6, 3 + Math.floor((day - 1) / 3));
      return {
        id: `day_${day}_combo`,
        kind,
        title: `${target}× Serving Streak`,
        nepaliTitle: `${target}× कम्बो`,
        description: `Reach a ${target}× back-to-back serving combo today`,
        target,
        rewardRs: rewardRs + 30,
        rewardXp: rewardXp + 25,
      };
    }
    case 'favorite_dishes': {
      const target = Math.min(8, 3 + Math.floor((day + shopLevel) / 2));
      return {
        id: `day_${day}_favorites`,
        kind,
        title: `Customer Favorites (${target})`,
        nepaliTitle: 'मनपर्ने खाजा',
        description: `Serve ${target} favorite dishes (★ मनपर्ने) today`,
        target,
        rewardRs,
        rewardXp: rewardXp + 20,
      };
    }
    case 'specific_dish': {
      const pool = unlockedDishes.length > 0 ? unlockedDishes : (['chiura_choila'] as DishId[]);
      const chosenId = pool[(day * 3 + 1) % pool.length];
      const dish = DISHES.find((d) => d.id === chosenId) ?? DISHES[0];
      const target = Math.min(6, 3 + Math.floor(day / 3));
      return {
        id: `day_${day}_dish_${dish.id}`,
        kind,
        title: `${dish.romanName} Rush (${target})`,
        nepaliTitle: `${dish.nepaliName} विशेष`,
        description: `Serve ${target} plates of ${dish.romanName} today`,
        targetDishId: dish.id,
        target,
        rewardRs,
        rewardXp,
      };
    }
    case 'tips_earned':
    default: {
      const target = Math.round((80 + (day - 1) * 35 + (shopLevel - 1) * 30) / 10) * 10;
      return {
        id: `day_${day}_tips`,
        kind: 'tips_earned',
        title: `Earn Rs. ${target} Tips`,
        nepaliTitle: 'बक्सिस लक्ष्य',
        description: `Collect Rs. ${target} in customer tips today`,
        target,
        rewardRs: rewardRs + 20,
        rewardXp,
      };
    }
  }
}

export type WeatherType = 'sunny' | 'cloudy' | 'rainy';

export interface WeatherDefinition {
  id: WeatherType;
  label: string;
  nepaliLabel: string;
  effectSummary: string;
  nepaliEffectSummary: string;
  trafficMultiplier: number;
  patienceMultiplier: number;
  favoredDishes: DishId[];
  dishBoostWeight: number;
}

export const WEATHER_CYCLE: WeatherType[] = ['sunny', 'cloudy', 'rainy'];

export const WEATHER_DEFINITIONS: Record<WeatherType, WeatherDefinition> = {
  sunny: {
    id: 'sunny',
    label: 'Sunny',
    nepaliLabel: 'घमाइलो',
    effectSummary: '+15% Visitors · Snacks & Juju Dhau',
    nepaliEffectSummary: 'घाम लागेको · +१५% ग्राहक · जुजु धौ र छोइला माग',
    trafficMultiplier: 1.15,
    patienceMultiplier: 1.0,
    favoredDishes: ['juju_dhau', 'chiura_choila', 'chatamari', 'samay_baji', 'chyang_baji', 'kachela', 'khaja_platter', 'bhoj_thali'],
    dishBoostWeight: 2.1,
  },
  cloudy: {
    id: 'cloudy',
    label: 'Cloudy',
    nepaliLabel: 'बादल',
    effectSummary: '+10% Patience · Hot Bara & Yomari',
    nepaliEffectSummary: 'शीतल बादल · +१०% धैर्य · तातो बारा र योमरी माग',
    trafficMultiplier: 1.0,
    patienceMultiplier: 1.1,
    favoredDishes: ['bara', 'yomari', 'chatamari', 'chiura_choila', 'sel_roti', 'bhutan', 'sanya_khuna'],
    dishBoostWeight: 2.1,
  },
  rainy: {
    id: 'rainy',
    label: 'Rainy',
    nepaliLabel: 'झरी',
    effectSummary: '-15% Visitors · More Aalu Tama Soup & Hot Khaja',
    nepaliEffectSummary: 'पानी परेको · -१५% ग्राहक · आलु तामा झोल र तातो खाजा माग',
    trafficMultiplier: 0.85,
    patienceMultiplier: 1.12,
    favoredDishes: ['aalu_tama', 'yomari', 'bara', 'thwon_aila', 'kwati', 'bhutan', 'sanya_khuna'],
    dishBoostWeight: 2.8,
  },
};

export function getStartingWeatherForDay(day: number): WeatherType {
  return WEATHER_CYCLE[(Math.max(1, day) - 1) % WEATHER_CYCLE.length];
}

export function getNextWeather(current: WeatherType): WeatherType {
  const idx = WEATHER_CYCLE.indexOf(current);
  return WEATHER_CYCLE[(idx + 1) % WEATHER_CYCLE.length];
}

export function getWeatherDefinition(weather: WeatherType): WeatherDefinition {
  return WEATHER_DEFINITIONS[weather] ?? WEATHER_DEFINITIONS.sunny;
}

export function pickWeightedCustomerDish(
  unlockedDishes: DishId[],
  archetypeFavorites: DishId[],
  weather: WeatherType
): DishId {
  const weatherDef = getWeatherDefinition(weather);
  const pool = unlockedDishes.length > 0 ? unlockedDishes : (['chiura_choila'] as DishId[]);

  const weighted = pool.map((dishId) => {
    let weight = 1.0;
    if (archetypeFavorites.includes(dishId)) {
      weight *= 2.4;
    }
    if (weatherDef.favoredDishes.includes(dishId)) {
      weight *= weatherDef.dishBoostWeight;
    }
    // Extra soup boost for Aalu Tama on rainy days
    if (weather === 'rainy' && dishId === 'aalu_tama') {
      weight *= 1.65;
    }
    return { dishId, weight };
  });

  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * totalWeight;
  for (const item of weighted) {
    r -= item.weight;
    if (r <= 0) return item.dishId;
  }
  return pool[0];
}
