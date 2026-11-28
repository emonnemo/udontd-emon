export const WORLD = {
  TOWER_X: -10.4,
  TOWER_FRONT_X: -8.35,
  UDON_X: -9.85,
  UDON_Y: 4.18,
  UDON_Z: 0.0,
  SPAWN_X: 14.4,
  GROUND_Y: 0.0,
  LANE_Z_MIN: -1.45,
  LANE_Z_MAX: 1.45,
  GRAVITY: 22.0,
  BOSS_WAVE_INTERVAL: 5,
} as const;

export type KaoyaVariant = 'normal' | 'zoomie' | 'tank' | 'psychic' | 'golden';
export type MunchyVariant = 'classic' | 'gourmet' | 'hangry' | 'royal';
export type WeatherKind = 'clear' | 'sakura' | 'rain' | 'snow';

export type BestiaryId =
  | 'kaoya_normal'
  | 'kaoya_zoomie'
  | 'kaoya_tank'
  | 'kaoya_psychic'
  | 'kaoya_golden'
  | 'munchy_classic'
  | 'munchy_gourmet'
  | 'munchy_hangry'
  | 'munchy_royal';

export interface BestiaryDef {
  id: BestiaryId;
  name: string;
  icon: string;
  role: string;
  bio: string;
  tip: string;
}

export const BESTIARY_DEFS: BestiaryDef[] = [
  {
    id: 'kaoya_normal',
    name: 'Kaoya',
    icon: '🐤',
    role: 'Normal Walker',
    bio: 'A blank-staring Psyduck plushie who forgets where he was walking mid-march.',
    tip: 'Sometimes clutches his head and waddles backward in confusion!',
  },
  {
    id: 'kaoya_zoomie',
    name: 'Zoomie Kaoya',
    icon: '💨',
    role: 'Fast Runner (Wave 3+)',
    bio: 'Tied on a red headband and zoomed straight into the meadow at questionable speeds.',
    tip: 'Low HP, high speed — Sweet Sap Tip slows him down fast.',
  },
  {
    id: 'kaoya_tank',
    name: 'Tank Kaoya',
    icon: '🪖',
    role: 'Heavy Bruiser (Wave 4+)',
    bio: 'Found a shiny steel bucket helmet and now feels completely invincible.',
    tip: 'High HP & resists knockback, but drops a hefty pile of Berries!',
  },
  {
    id: 'kaoya_psychic',
    name: 'Psychic Kaoya',
    icon: '🔮',
    role: 'Ranged Caster (Wave 6+)',
    bio: 'His headache peaked! Stops mid-lane to hurl glowing psychic orbs at Udon’s tower.',
    tip: 'Click-aim directly at him while charging to interrupt his orb!',
  },
  {
    id: 'kaoya_golden',
    name: 'Golden Piñata Kaoya',
    icon: '🎉',
    role: 'Rare Event Runner',
    bio: 'A glittering party Kaoya stuffed to the seams with sparkling Plush Berries!',
    tip: 'Drops Berries on every single hit and explodes in a jackpot when bonked!',
  },
  {
    id: 'munchy_classic',
    name: 'Classic Munchy',
    icon: '💙',
    role: 'Boss (Wave 5)',
    bio: 'Always snacking! Opens wide whenever Slowpoke tails fly close to him.',
    tip: 'Feed him tails until his Belly bar hits 100% to trigger Food Coma bonus damage!',
  },
  {
    id: 'munchy_gourmet',
    name: 'Gourmet Munchy',
    icon: '👨‍🍳',
    role: 'Boss (Wave 10)',
    bio: 'Dons a tall chef toque and demands a full five-course Slowpoke tail tasting.',
    tip: 'Bigger appetite, slower waddle, and bursts into +60% bonus Berries!',
  },
  {
    id: 'munchy_hangry',
    name: 'Hangry Munchy',
    icon: '🔥',
    role: 'Boss (Wave 15)',
    bio: 'Missed second breakfast and is sprinting straight for the watchtower pantry!',
    tip: 'Faster while hungry, but takes 1.5× extra damage from Spicy Berry Tails!',
  },
  {
    id: 'munchy_royal',
    name: 'Royal King Munchy',
    icon: '👑',
    role: 'Boss (Wave 20+)',
    bio: 'Crowned sovereign of the Berry Buffet. Massive plush majesty!',
    tip: 'Bring Sweet Sap, Spicy Tails, and Tail Rain for an epic feast battle.',
  },
];

export type TrophyId =
  | 'firstBonk'
  | 'duckHerder'
  | 'foodComa'
  | 'bossBonker'
  | 'gourmetCritic'
  | 'pinataParty'
  | 'sweetDreams'
  | 'royalArchitect';

export interface TrophyDef {
  id: TrophyId;
  name: string;
  icon: string;
  goal: string;
  bonusText: string;
  dmgBonus?: number;
  berryBonus?: number;
  hpBonus?: number;
  isUnlocked: (m: {
    totalKaoyasDefeated: number;
    totalMunchiesDefeated: number;
    totalMunchyNaps: number;
    prestigeCount: number;
    towerHpLevel: number;
    bestiaryKills: Partial<Record<BestiaryId, number>>;
  }) => boolean;
}

export const TROPHY_DEFS: TrophyDef[] = [
  {
    id: 'firstBonk',
    name: 'First Plush Bonk',
    icon: '🌸',
    goal: 'Defeat 10 Kaoyas',
    bonusText: '+5% Tail Damage',
    dmgBonus: 0.05,
    isUnlocked: (m) => m.totalKaoyasDefeated >= 10,
  },
  {
    id: 'duckHerder',
    name: 'Certified Duck Herder',
    icon: '🐤',
    goal: 'Defeat 100 Kaoyas',
    bonusText: '+10% Tail Damage',
    dmgBonus: 0.1,
    isUnlocked: (m) => m.totalKaoyasDefeated >= 100,
  },
  {
    id: 'foodComa',
    name: 'Belly Full of Tails',
    icon: '💤',
    goal: 'Stuff Munchy into a Food Coma once',
    bonusText: '+10% Plush Berries',
    berryBonus: 0.1,
    isUnlocked: (m) => m.totalMunchyNaps >= 1,
  },
  {
    id: 'bossBonker',
    name: 'Boss Bonker',
    icon: '💙',
    goal: 'Defeat your first Munchy Boss',
    bonusText: '+10% Tail Damage',
    dmgBonus: 0.1,
    isUnlocked: (m) => m.totalMunchiesDefeated >= 1,
  },
  {
    id: 'gourmetCritic',
    name: 'Gourmet Critic',
    icon: '👨‍🍳',
    goal: 'Defeat Gourmet, Hangry, or Royal Munchy',
    bonusText: '+15% Plush Berries',
    berryBonus: 0.15,
    isUnlocked: (m) =>
      (m.bestiaryKills.munchy_gourmet ?? 0) +
        (m.bestiaryKills.munchy_hangry ?? 0) +
        (m.bestiaryKills.munchy_royal ?? 0) >=
      1,
  },
  {
    id: 'pinataParty',
    name: 'Piñata Party!',
    icon: '🎉',
    goal: 'Defeat a Golden Piñata Kaoya',
    bonusText: '+15% Plush Berries',
    berryBonus: 0.15,
    isUnlocked: (m) => (m.bestiaryKills.kaoya_golden ?? 0) >= 1,
  },
  {
    id: 'sweetDreams',
    name: 'Sweet Dreams',
    icon: '⭐',
    goal: 'Perform Cozy Nap Prestige once',
    bonusText: '+15% Tail Damage',
    dmgBonus: 0.15,
    isUnlocked: (m) => m.prestigeCount >= 1,
  },
  {
    id: 'royalArchitect',
    name: 'Royal Architect',
    icon: '🏯',
    goal: 'Evolve Tower to Tier 3 Pagoda (Lv 7)',
    bonusText: '+20% Tower Max HP',
    hpBonus: 0.2,
    isUnlocked: (m) => m.towerHpLevel >= 7,
  },
];

export type UpgradeId =
  | 'attackSpeed'
  | 'tailDamage'
  | 'tailSize'
  | 'throwSpeed'
  | 'multiTail'
  | 'towerHp'
  | 'sweetSap'
  | 'bouncyTail'
  | 'boomerangTail'
  | 'spicyTail'
  | 'goldenTail'
  | 'tailRain';

export type StarUpgradeId = 'starPower' | 'starBerries' | 'starWaveSkip' | 'starFoodComa';

export type AccessoryId = 'none' | 'strawHat' | 'wizardHat' | 'chefHat' | 'shades' | 'crown';

export type UpgradeCategory = 'core' | 'unique';

export interface UpgradeDef {
  id: UpgradeId;
  category: UpgradeCategory;
  name: string;
  icon: string;
  tagline: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  formatValue: (level: number) => string;
}

export interface StarUpgradeDef {
  id: StarUpgradeId;
  name: string;
  icon: string;
  tagline: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  formatValue: (level: number) => string;
}

export interface AccessoryDef {
  id: AccessoryId;
  name: string;
  icon: string;
  unlockHint: string;
  isUnlocked: (metrics: {
    bestWave: number;
    totalKaoyasDefeated: number;
    totalMunchiesDefeated: number;
    totalBerriesEarned: number;
    prestigeCount: number;
  }) => boolean;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    id: 'tailDamage',
    category: 'core',
    name: 'Plump Tail Power',
    icon: '💥',
    tagline: 'Harder plush bonks',
    description: 'Increases the base damage of every tail Udon throws.',
    baseCost: 8,
    costGrowth: 1.52,
    maxLevel: 25,
    formatValue: (lvl) => `${Math.round(10 + lvl * 5 + lvl * lvl * 0.6)} base dmg`,
  },
  {
    id: 'attackSpeed',
    category: 'core',
    name: 'Rapid Regrowth',
    icon: '⚡',
    tagline: 'Faster tail throws',
    description: 'Speeds up Udon’s auto-throw cadence and manual throw cooldown.',
    baseCost: 10,
    costGrowth: 1.58,
    maxLevel: 18,
    formatValue: (lvl) => `${(1.15 + lvl * 0.24).toFixed(2)}/s`,
  },
  {
    id: 'tailSize',
    category: 'core',
    name: 'Jumbo Tail Fluff',
    icon: '🎈',
    tagline: 'Bigger tails & splash hitbox',
    description: 'Grows thrown tails larger for wider hitboxes and stronger knockback.',
    baseCost: 12,
    costGrowth: 1.62,
    maxLevel: 12,
    formatValue: (lvl) => `${Math.round((1 + lvl * 0.14) * 100)}% size`,
  },
  {
    id: 'throwSpeed',
    category: 'core',
    name: 'Snappy Lob',
    icon: '💨',
    tagline: 'Faster flight & range',
    description: 'Throws tails faster with a snappier arc so hits land quicker.',
    baseCost: 10,
    costGrowth: 1.55,
    maxLevel: 12,
    formatValue: (lvl) => `${Math.round((1 + lvl * 0.12) * 100)}% vel`,
  },
  {
    id: 'multiTail',
    category: 'core',
    name: 'Multi-Tail Volley',
    icon: '🌸',
    tagline: 'More tails per throw',
    description: 'Udon regrows and hurls extra tails in a fanned volley each throw.',
    baseCost: 35,
    costGrowth: 2.45,
    maxLevel: 6,
    formatValue: (lvl) => `${1 + lvl} ${lvl === 0 ? 'tail' : 'tails'}`,
  },
  {
    id: 'towerHp',
    category: 'core',
    name: 'Cushion Fortifications',
    icon: '🏰',
    tagline: 'Evolves tower visuals & HP!',
    description:
      'Reinforces Udon’s tower with extra HP and visually evolves it at Lv 3 (Plush Castle) & Lv 7 (Royal Pagoda)!',
    baseCost: 12,
    costGrowth: 1.52,
    maxLevel: 20,
    formatValue: (lvl) => `${100 + lvl * 35} HP · Tier ${lvl >= 7 ? 3 : lvl >= 3 ? 2 : 1}`,
  },
  {
    id: 'sweetSap',
    category: 'unique',
    name: 'Sweet Sap Tip',
    icon: '🍯',
    tagline: 'Slows Kaoya & stuffs Munchy faster',
    description:
      'Slowpoke tail sap slows Kaoyas on hit and fills Munchy’s Belly Fullness bar much faster.',
    baseCost: 22,
    costGrowth: 1.85,
    maxLevel: 6,
    formatValue: (lvl) =>
      lvl === 0
        ? 'Locked'
        : `-${Math.round((0.22 + lvl * 0.07) * 100)}% spd · +${Math.round((0.4 + lvl * 0.3) * 100)}% belly`,
  },
  {
    id: 'bouncyTail',
    category: 'unique',
    name: 'Bouncy Plush Tail',
    icon: '🏀',
    tagline: 'Ricochets between enemies',
    description: 'Hit tails spring off enemies and bounce straight into nearby Kaoyas.',
    baseCost: 30,
    costGrowth: 2.05,
    maxLevel: 5,
    formatValue: (lvl) =>
      lvl === 0
        ? 'Locked'
        : `${lvl} ${lvl === 1 ? 'bounce' : 'bounces'} (${Math.round((0.68 + lvl * 0.05) * 100)}% dmg)`,
  },
  {
    id: 'boomerangTail',
    category: 'unique',
    name: 'Boomerang Tail',
    icon: '🪃',
    tagline: 'Returns & bonks twice',
    description:
      'Tails curve back toward the tower after hitting, slicing through enemies on the return arc.',
    baseCost: 42,
    costGrowth: 2.1,
    maxLevel: 5,
    formatValue: (lvl) =>
      lvl === 0 ? 'Locked' : `${Math.round((0.55 + lvl * 0.15) * 100)}% return dmg`,
  },
  {
    id: 'spicyTail',
    category: 'unique',
    name: 'Spicy Berry Tail',
    icon: '🌶️',
    tagline: 'Heartburn burst vs. Munchy!',
    description:
      'Chance to toss a fiery tail that singes Kaoyas and triggers huge spicy hiccup damage when Munchy eats it!',
    baseCost: 38,
    costGrowth: 1.95,
    maxLevel: 6,
    formatValue: (lvl) =>
      lvl === 0
        ? 'Locked'
        : `${Math.min(75, 18 + lvl * 9)}% chance · ${(2.4 + lvl * 0.65).toFixed(1)}× boss burst`,
  },
  {
    id: 'goldenTail',
    category: 'unique',
    name: 'Golden Tail',
    icon: '✨',
    tagline: '3× crit & Berry shower',
    description:
      'Chance to launch a dazzling golden tail dealing 3× crit damage and popping bonus Plush Berries.',
    baseCost: 34,
    costGrowth: 1.9,
    maxLevel: 6,
    formatValue: (lvl) =>
      lvl === 0 ? 'Locked' : `${Math.min(50, 8 + lvl * 6)}% crit · +${2 + lvl * 2} berries`,
  },
  {
    id: 'tailRain',
    category: 'unique',
    name: 'Tail Rain',
    icon: '🌧️',
    tagline: 'Lane-wide sky barrage (Space)',
    description:
      'Unlocks a cooldown skill that rains a huge volley of Slowpoke tails across the entire meadow.',
    baseCost: 55,
    costGrowth: 2.15,
    maxLevel: 5,
    formatValue: (lvl) =>
      lvl === 0 ? 'Locked' : `${10 + lvl * 5} tails · ${Math.max(7, 17 - lvl * 2)}s CD`,
  },
];

export const STAR_UPGRADE_DEFS: StarUpgradeDef[] = [
  {
    id: 'starPower',
    name: 'Sweet Dreams Power',
    icon: '🌟',
    tagline: 'Permanent global tail damage',
    description: 'Multiplies all tail damage across every run forever.',
    baseCost: 2,
    costGrowth: 1.75,
    maxLevel: 15,
    formatValue: (lvl) => `+${lvl * 35}% dmg`,
  },
  {
    id: 'starBerries',
    name: 'Berry Harvest Fortune',
    icon: '🍓',
    tagline: 'Permanent Berry multiplier',
    description: 'Increases Plush Berries dropped by every Kaoya and Munchy.',
    baseCost: 2,
    costGrowth: 1.8,
    maxLevel: 12,
    formatValue: (lvl) => `${Math.round((1 + lvl * 0.4) * 100)}% berries`,
  },
  {
    id: 'starWaveSkip',
    name: 'Sleepwalk Wave Skip',
    icon: '⏩',
    tagline: 'Start runs on higher waves',
    description: 'Begin each run further ahead for faster berry farming and boss rushes.',
    baseCost: 4,
    costGrowth: 2.0,
    maxLevel: 6,
    formatValue: (lvl) => `Start Wave ${1 + lvl * 2}`,
  },
  {
    id: 'starFoodComa',
    name: 'Deep Food Coma',
    icon: '💤',
    tagline: 'Longer & juicier Munchy naps',
    description: 'Extends Munchy’s Food Coma nap duration and boosts bonus nap damage.',
    baseCost: 3,
    costGrowth: 1.85,
    maxLevel: 8,
    formatValue: (lvl) => `${(5.5 + lvl * 1.2).toFixed(1)}s · ${(1.75 + lvl * 0.25).toFixed(2)}× dmg`,
  },
];

export const ACCESSORY_DEFS: AccessoryDef[] = [
  {
    id: 'none',
    name: 'Classic Udon',
    icon: '🌸',
    unlockHint: 'Always unlocked',
    isUnlocked: () => true,
  },
  {
    id: 'strawHat',
    name: 'Sunny Straw Hat',
    icon: '👒',
    unlockHint: 'Reach Wave 3',
    isUnlocked: (m) => m.bestWave >= 3,
  },
  {
    id: 'wizardHat',
    name: 'Starry Wizard Hat',
    icon: '🧙',
    unlockHint: 'Bonk 30 Kaoyas',
    isUnlocked: (m) => m.totalKaoyasDefeated >= 30,
  },
  {
    id: 'chefHat',
    name: 'Berry Chef Toque',
    icon: '👨‍🍳',
    unlockHint: 'Defeat Munchy once',
    isUnlocked: (m) => m.totalMunchiesDefeated >= 1,
  },
  {
    id: 'shades',
    name: 'Cool Star Shades',
    icon: '🕶️',
    unlockHint: 'Earn 400 total Berries',
    isUnlocked: (m) => m.totalBerriesEarned >= 400,
  },
  {
    id: 'crown',
    name: 'Slowking Crown',
    icon: '👑',
    unlockHint: 'Cozy Nap Prestige once (or Wave 10)',
    isUnlocked: (m) => m.prestigeCount >= 1 || m.bestWave >= 10,
  },
];

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = Object.fromEntries(
  UPGRADE_DEFS.map((u) => [u.id, u]),
) as Record<UpgradeId, UpgradeDef>;

export const STAR_UPGRADE_MAP: Record<StarUpgradeId, StarUpgradeDef> = Object.fromEntries(
  STAR_UPGRADE_DEFS.map((u) => [u.id, u]),
) as Record<StarUpgradeId, StarUpgradeDef>;

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = UPGRADE_MAP[id];
  return Math.round(def.baseCost * Math.pow(def.costGrowth, currentLevel));
}

export function getStarUpgradeCost(id: StarUpgradeId, currentLevel: number): number {
  const def = STAR_UPGRADE_MAP[id];
  return Math.round(def.baseCost * Math.pow(def.costGrowth, currentLevel));
}

export function computePrestigeReward(cycleBestWave: number, cycleMunchies: number): number {
  if (cycleBestWave < 5) return 0;
  return Math.max(2, Math.floor(Math.pow(cycleBestWave - 3, 1.38) + cycleMunchies * 2));
}
