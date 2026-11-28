import type { PlayerStats } from './stats';

export type PerkId =
  | 'balloonTails'
  | 'tailFrenzy'
  | 'bonusTail'
  | 'confusionChaos'
  | 'extraJalapeno'
  | 'midasFluff'
  | 'superRubber'
  | 'stickyMeadow'
  | 'cozyRepair'
  | 'cloudburst';

export interface RunPerkDef {
  id: PerkId;
  name: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic';
  description: string;
}

export const RUN_PERK_DEFS: RunPerkDef[] = [
  {
    id: 'balloonTails',
    name: 'Balloon Tails',
    icon: '🎈',
    rarity: 'common',
    description: '+30% Tail Size and +25% Tail Damage for the rest of this run.',
  },
  {
    id: 'tailFrenzy',
    name: 'Tail Frenzy',
    icon: '⚡',
    rarity: 'common',
    description: '+30% Attack Speed & faster manual throws for this run.',
  },
  {
    id: 'bonusTail',
    name: 'Extra Regrowth',
    icon: '🌸',
    rarity: 'epic',
    description: '+1 Extra Tail per volley for the rest of this run!',
  },
  {
    id: 'confusionChaos',
    name: 'Confusion Chaos',
    icon: '❓',
    rarity: 'rare',
    description: 'Doubles Kaoya confusion chance so they keep waddling backward!',
  },
  {
    id: 'extraJalapeno',
    name: 'Extra Jalapeño',
    icon: '🌶️',
    rarity: 'rare',
    description: '+25% Spicy Tail chance (even if locked!) & +45% Spicy Munchy burst.',
  },
  {
    id: 'midasFluff',
    name: 'Midas Fluff',
    icon: '✨',
    rarity: 'rare',
    description: '+15% Golden Tail crit chance & +35% Berries earned this run.',
  },
  {
    id: 'superRubber',
    name: 'Super Rubber',
    icon: '🏀',
    rarity: 'rare',
    description: '+2 Extra Bounces on every tail for the rest of this run!',
  },
  {
    id: 'stickyMeadow',
    name: 'Sticky Meadow',
    icon: '🍯',
    rarity: 'common',
    description: 'Every tail coats enemies in Sweet Sap & fills Munchy’s belly +45% faster.',
  },
  {
    id: 'cozyRepair',
    name: 'Cozy Cushion Repair',
    icon: '🏰',
    rarity: 'common',
    description: 'Instantly heals 45% Tower HP and adds +25% Max Tower HP this run.',
  },
  {
    id: 'cloudburst',
    name: 'Tail Cloudburst',
    icon: '🌧️',
    rarity: 'epic',
    description: 'Triggers a free mega Tail Rain right now & cuts Tail Rain cooldown by 35%!',
  },
];

export const RUN_PERK_MAP: Record<PerkId, RunPerkDef> = Object.fromEntries(
  RUN_PERK_DEFS.map((p) => [p.id, p]),
) as Record<PerkId, RunPerkDef>;

export function rollThreePerks(): RunPerkDef[] {
  const pool = [...RUN_PERK_DEFS];
  const picks: RunPerkDef[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    picks.push(pool.splice(idx, 1)[0]);
  }
  return picks;
}

export function applyRunPerksToStats(base: PlayerStats, perkCounts: Partial<Record<PerkId, number>>): PlayerStats {
  const c = (id: PerkId) => perkCounts[id] ?? 0;

  const balloon = c('balloonTails');
  const frenzy = c('tailFrenzy');
  const bonus = c('bonusTail');
  const confusion = c('confusionChaos');
  const spicy = c('extraJalapeno');
  const midas = c('midasFluff');
  const rubber = c('superRubber');
  const sticky = c('stickyMeadow');
  const repair = c('cozyRepair');
  const cloud = c('cloudburst');

  const out: PlayerStats = { ...base };

  if (balloon > 0) {
    out.tailScale *= 1 + balloon * 0.3;
    out.hitRadius *= 1 + balloon * 0.24;
    out.damage = Math.round(out.damage * (1 + balloon * 0.25));
  }
  if (frenzy > 0) {
    out.autoFireRate *= 1 + frenzy * 0.3;
    out.manualCooldown = Math.max(0.08, out.manualCooldown / (1 + frenzy * 0.25));
  }
  if (bonus > 0) {
    out.multiTailCount += bonus;
  }
  if (confusion > 0) {
    out.confusionMult *= Math.pow(1.85, confusion);
  }
  if (spicy > 0) {
    out.spicyLevel = Math.max(1, out.spicyLevel + spicy);
    out.spicyChance = Math.min(0.9, out.spicyChance + spicy * 0.25);
    out.spicyBurnDps = Math.max(out.spicyBurnDps, out.damage * 0.35);
    out.spicyMunchyBurstMult = Math.max(2.6, out.spicyMunchyBurstMult) + spicy * 0.85;
  }
  if (midas > 0) {
    out.goldenLevel = Math.max(1, out.goldenLevel + midas);
    out.goldenChance = Math.min(0.8, out.goldenChance + midas * 0.15);
    out.goldenBerryBonus = Math.max(3, out.goldenBerryBonus + midas * 2);
    out.berryMultiplier *= 1 + midas * 0.35;
  }
  if (rubber > 0) {
    out.bounceMax += rubber * 2;
    out.bounceDamageRatio = Math.max(0.74, out.bounceDamageRatio);
  }
  if (sticky > 0) {
    out.sapLevel = Math.max(1, out.sapLevel + sticky);
    out.sapSlowFactor = Math.min(out.sapSlowFactor, Math.max(0.3, 0.72 - sticky * 0.08));
    out.sapSlowDuration = Math.max(2.8, out.sapSlowDuration + sticky * 0.6);
    out.sapFullnessMult *= 1 + sticky * 0.45;
  }
  if (repair > 0) {
    out.towerMaxHp = Math.round(out.towerMaxHp * (1 + repair * 0.25));
  }
  if (cloud > 0) {
    out.tailRainLevel = Math.max(1, out.tailRainLevel);
    out.tailRainCount = Math.max(14, out.tailRainCount + cloud * 4);
    out.tailRainDamageMult = Math.max(1.05, out.tailRainDamageMult);
    out.tailRainCooldown = Math.max(4.5, Math.min(13, out.tailRainCooldown) * Math.pow(0.65, cloud));
  }

  return out;
}
