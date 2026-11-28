import { TROPHY_DEFS } from './config';
import type { SaveData } from './saveState';

export interface PlayerStats {
  damage: number;
  autoFireRate: number;
  manualCooldown: number;
  tailScale: number;
  hitRadius: number;
  throwSpeedMult: number;
  multiTailCount: number;
  towerMaxHp: number;
  towerTier: 1 | 2 | 3;
  towerKnockback: number;
  confusionMult: number;

  // Unique upgrades
  sapLevel: number;
  sapSlowFactor: number;
  sapSlowDuration: number;
  sapFullnessMult: number;

  bounceMax: number;
  bounceDamageRatio: number;

  boomerangLevel: number;
  boomerangReturnRatio: number;

  spicyLevel: number;
  spicyChance: number;
  spicyBurnDps: number;
  spicyMunchyBurstMult: number;

  goldenLevel: number;
  goldenChance: number;
  goldenDamageMult: number;
  goldenBerryBonus: number;

  tailRainLevel: number;
  tailRainCount: number;
  tailRainCooldown: number;
  tailRainDamageMult: number;

  // Dream Star & Trophy bonuses
  berryMultiplier: number;
  startWave: number;
  munchyNapDuration: number;
  munchyNapDamageMult: number;
}

export function computePlayerStats(save: SaveData): PlayerStats {
  const u = save.upgrades;
  const s = save.starUpgrades;

  // Sum permanent Trophy bonuses!
  let trophyDmgBonus = 0;
  let trophyBerryBonus = 0;
  let trophyHpBonus = 0;
  const metrics = {
    totalKaoyasDefeated: save.totalKaoyasDefeated,
    totalMunchiesDefeated: save.totalMunchiesDefeated,
    totalMunchyNaps: save.totalMunchyNaps,
    prestigeCount: save.prestigeCount,
    towerHpLevel: save.upgrades.towerHp,
    bestiaryKills: save.bestiaryKills,
  };
  for (const t of TROPHY_DEFS) {
    if (t.isUnlocked(metrics)) {
      trophyDmgBonus += t.dmgBonus ?? 0;
      trophyBerryBonus += t.berryBonus ?? 0;
      trophyHpBonus += t.hpBonus ?? 0;
    }
  }

  const starDmgMult = (1 + s.starPower * 0.35) * (1 + trophyDmgBonus);
  const baseDamage = 10 + u.tailDamage * 5 + u.tailDamage * u.tailDamage * 0.6;
  const damage = Math.round(baseDamage * starDmgMult);

  const autoFireRate = 1.15 + u.attackSpeed * 0.24;
  const manualCooldown = Math.max(0.14, 0.44 - u.attackSpeed * 0.018);
  const tailScale = 1 + u.tailSize * 0.14;
  const hitRadius = 0.52 + u.tailSize * 0.1;
  const throwSpeedMult = 1 + u.throwSpeed * 0.12;
  const multiTailCount = 1 + u.multiTail;
  const towerMaxHp = Math.round((100 + u.towerHp * 35) * (1 + trophyHpBonus));
  const towerTier: 1 | 2 | 3 = u.towerHp >= 7 ? 3 : u.towerHp >= 3 ? 2 : 1;
  const towerKnockback = 0.7 + u.towerHp * 0.08;

  const sapLevel = u.sweetSap;
  const sapSlowFactor = sapLevel > 0 ? Math.max(0.32, 1 - (0.22 + sapLevel * 0.07)) : 1;
  const sapSlowDuration = sapLevel > 0 ? 2.4 + sapLevel * 0.45 : 0;
  const sapFullnessMult = sapLevel > 0 ? 1 + 0.4 + sapLevel * 0.3 : 1;

  const bounceMax = u.bouncyTail;
  const bounceDamageRatio = bounceMax > 0 ? Math.min(0.95, 0.68 + bounceMax * 0.05) : 0;

  const boomerangLevel = u.boomerangTail;
  const boomerangReturnRatio = boomerangLevel > 0 ? 0.55 + boomerangLevel * 0.15 : 0;

  const spicyLevel = u.spicyTail;
  const spicyChance = spicyLevel > 0 ? Math.min(0.75, 0.18 + spicyLevel * 0.09) : 0;
  const spicyBurnDps = spicyLevel > 0 ? damage * (0.28 + spicyLevel * 0.06) : 0;
  const spicyMunchyBurstMult = spicyLevel > 0 ? 2.4 + spicyLevel * 0.65 : 0;

  const goldenLevel = u.goldenTail;
  const goldenChance = goldenLevel > 0 ? Math.min(0.5, 0.08 + goldenLevel * 0.06) : 0;
  const goldenDamageMult = 3.0;
  const goldenBerryBonus = goldenLevel > 0 ? 2 + goldenLevel * 2 : 0;

  const tailRainLevel = u.tailRain;
  const tailRainCount = tailRainLevel > 0 ? 10 + tailRainLevel * 5 : 0;
  const tailRainCooldown = tailRainLevel > 0 ? Math.max(7, 17 - tailRainLevel * 2) : 999;
  const tailRainDamageMult = tailRainLevel > 0 ? 0.9 + tailRainLevel * 0.16 : 0;

  const berryMultiplier = (1 + s.starBerries * 0.4) * (1 + trophyBerryBonus);
  const startWave = 1 + s.starWaveSkip * 2;
  const munchyNapDuration = 5.5 + s.starFoodComa * 1.2;
  const munchyNapDamageMult = 1.75 + s.starFoodComa * 0.25;

  return {
    damage,
    autoFireRate,
    manualCooldown,
    tailScale,
    hitRadius,
    throwSpeedMult,
    multiTailCount,
    towerMaxHp,
    towerTier,
    towerKnockback,
    confusionMult: 1.0,
    sapLevel,
    sapSlowFactor,
    sapSlowDuration,
    sapFullnessMult,
    bounceMax,
    bounceDamageRatio,
    boomerangLevel,
    boomerangReturnRatio,
    spicyLevel,
    spicyChance,
    spicyBurnDps,
    spicyMunchyBurstMult,
    goldenLevel,
    goldenChance,
    goldenDamageMult,
    goldenBerryBonus,
    tailRainLevel,
    tailRainCount,
    tailRainCooldown,
    tailRainDamageMult,
    berryMultiplier,
    startWave,
    munchyNapDuration,
    munchyNapDamageMult,
  };
}
