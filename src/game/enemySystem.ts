import * as THREE from 'three';
import {
  WORLD,
  type BestiaryId,
  type KaoyaVariant,
  type MunchyVariant,
  type WeatherKind,
} from './config';
import type { EnemyEntity, FloatingLabelCallback } from './entities';
import type { EffectsSystem } from './effectsSystem';
import type { PlayerStats } from './stats';
import type { PlushModelBank } from '../scene/plushRig';
import type { GameAudio } from '../scene/audio';

export interface WaveSnapshot {
  wave: number;
  isBossWave: boolean;
  weather: WeatherKind;
  enemiesRemaining: number;
  totalInWave: number;
  activeBoss: EnemyEntity | null;
}

export interface EnemySystemCallbacks {
  onTowerDamage: (amount: number) => void;
  onDamageDealt: (amount: number) => void;
  onEnemyDefeated: (enemy: EnemyEntity) => void;
  onMunchyNap: () => void;
  onGoldenKaoyaSpawn: () => void;
  onWaveStart: (wave: number, isBossWave: boolean, isTierStepUp: boolean, weather: WeatherKind, bossTitle?: string) => void;
  onWaveCleared: (clearedWave: number, wasBoss: boolean, rushed: boolean) => boolean; // returns true if pausing for perk pick
  onFloatingLabel: FloatingLabelCallback;
}

interface PsychicOrbProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  damage: number;
  age: number;
}

export interface EnemySystem {
  group: THREE.Group;
  enemies: EnemyEntity[];
  startRun: (startWave: number, stats: PlayerStats) => void;
  advanceToNextWave: () => void;
  forceNextWave: (stats: PlayerStats) => void;
  clear: () => void;
  getWeather: () => WeatherKind;
  getWaveSnapshot: () => WaveSnapshot;
  getFrontmostEnemy: () => EnemyEntity | null;
  applyDirectDamage: (
    enemy: EnemyEntity,
    amount: number,
    opts?: {
      crit?: boolean;
      spicy?: boolean;
      sap?: boolean;
      knockback?: number;
      stats?: PlayerStats;
      labelOverride?: string;
    },
  ) => void;
  handleMunchyTailHit: (
    enemy: EnemyEntity,
    rawDamage: number,
    opts: { isSap: boolean; isSpicy: boolean; isGolden: boolean; stats: PlayerStats },
  ) => void;
  update: (
    delta: number,
    elapsed: number,
    stats: PlayerStats,
    hasTailNear?: (x: number, z: number, range: number) => boolean,
  ) => void;
}

function createMiniHpBar(): { group: THREE.Group; fill: THREE.Mesh } {
  const group = new THREE.Group();
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x261f2c, transparent: true, opacity: 0.78 }),
  );
  const fillGeo = new THREE.PlaneGeometry(1.04, 0.1);
  fillGeo.translate(0.52, 0, 0);
  const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: 0xff6b8b }));
  fill.position.set(-0.52, 0, 0.01);
  group.add(bg, fill);
  group.visible = false;
  return { group, fill };
}

function getMunchyMetaForBossTier(bossTier: number): {
  variant: MunchyVariant;
  bestiaryId: BestiaryId;
  title: string;
} {
  const idx = (bossTier - 1) % 4;
  if (idx === 0) return { variant: 'classic', bestiaryId: 'munchy_classic', title: '💙 Classic Munchy' };
  if (idx === 1) return { variant: 'gourmet', bestiaryId: 'munchy_gourmet', title: '👨‍🍳 Gourmet Munchy' };
  if (idx === 2) return { variant: 'hangry', bestiaryId: 'munchy_hangry', title: '🔥 Hangry Munchy' };
  return { variant: 'royal', bestiaryId: 'munchy_royal', title: '👑 Royal King Munchy' };
}

export function createEnemySystem(
  bank: PlushModelBank,
  effects: EffectsSystem,
  audio: GameAudio,
  callbacks: EnemySystemCallbacks,
): EnemySystem {
  const group = new THREE.Group();
  const enemies: EnemyEntity[] = [];
  const psychicOrbs: PsychicOrbProjectile[] = [];

  const orbGeo = new THREE.SphereGeometry(0.28, 12, 10);
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xe19dff,
    emissive: 0x9b30ff,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  let nextId = 1;
  let currentWave = 1;
  let currentWeather: WeatherKind = 'clear';
  let toSpawnKaoyas = 0;
  let pendingBoss = false;
  let pendingGoldenKaoya = false;
  let totalInWave = 0;
  let spawnTimer = 0;
  let wavePauseTimer = 0;
  let waitingForPerkChoice = false;
  let running = false;

  function rollWeather(wave: number): WeatherKind {
    if (wave <= 1) return 'clear';
    const r = Math.random();
    if (r < 0.42) return 'clear';
    if (r < 0.64) return 'sakura';
    if (r < 0.83) return 'rain';
    return 'snow';
  }

  function beginWave(wave: number): void {
    currentWave = wave;
    waitingForPerkChoice = false;
    const isBoss = wave % WORLD.BOSS_WAVE_INTERVAL === 0;
    const isTierStepUp = wave > 1 && (wave - 1) % 3 === 0;
    currentWeather = rollWeather(wave);
    pendingBoss = isBoss;
    pendingGoldenKaoya = !isBoss && wave >= 3 && Math.random() < 0.36;
    toSpawnKaoyas = isBoss ? 3 + Math.floor(wave / 5) * 2 : 5 + Math.floor(wave * 1.85);
    totalInWave = toSpawnKaoyas + (isBoss ? 1 : 0) + (pendingGoldenKaoya ? 1 : 0);
    spawnTimer = isBoss ? 0.55 : 0.45;

    const bossTitle = isBoss
      ? getMunchyMetaForBossTier(Math.max(1, Math.floor(wave / WORLD.BOSS_WAVE_INTERVAL))).title
      : undefined;

    callbacks.onWaveStart(wave, isBoss, isTierStepUp, currentWeather, bossTitle);
    if (isBoss) {
      audio.playBossIncoming();
    }
  }

  function rollKaoyaVariant(): KaoyaVariant {
    const r = Math.random();
    if (currentWave >= 6 && r < 0.18) return 'psychic';
    if (currentWave >= 4 && r < 0.38) return 'tank';
    if (currentWave >= 3 && r < 0.6) return 'zoomie';
    return 'normal';
  }

  function spawnKaoya(stats: PlayerStats, forcedVariant?: KaoyaVariant, extraSpawnX = 0): void {
    const variant = forcedVariant ?? rollKaoyaVariant();
    const rig = bank.spawnKaoya(variant);

    const scaleBase =
      variant === 'tank'
        ? 1.28
        : variant === 'zoomie'
          ? 0.78
          : variant === 'golden'
            ? 1.06
            : variant === 'psychic'
              ? 1.0
              : 0.94 + Math.random() * 0.14;

    const z = THREE.MathUtils.lerp(WORLD.LANE_Z_MIN, WORLD.LANE_Z_MAX, Math.random());
    rig.root.position.set(WORLD.SPAWN_X + extraSpawnX + Math.random() * 0.8, WORLD.GROUND_Y, z);
    rig.root.rotation.y = -Math.PI / 2;
    rig.root.scale.setScalar(scaleBase);

    const hpBar = createMiniHpBar();
    hpBar.group.position.set(0, 1.86, 0);
    hpBar.group.rotation.y = Math.PI / 2;
    rig.root.add(hpBar.group);
    group.add(rig.root);

    const difficultyTier = Math.floor((currentWave - 1) / 3);
    const waveHp = 22 * Math.pow(1.18, currentWave - 1) * Math.pow(1.32, difficultyTier);
    const hpMult =
      variant === 'tank'
        ? 3.1
        : variant === 'golden'
          ? 2.2
          : variant === 'zoomie'
            ? 0.62
            : variant === 'psychic'
              ? 1.15
              : 1.0;
    const hp = Math.round(waveHp * hpMult);

    const baseSpd = Math.min(
      5.2,
      1.52 + (currentWave - 1) * 0.05 + difficultyTier * 0.34 + Math.random() * 0.2,
    );
    const speed =
      variant === 'zoomie'
        ? Math.min(6.4, baseSpd * 1.65)
        : variant === 'golden'
          ? Math.min(5.6, baseSpd * 1.52)
          : variant === 'tank'
            ? baseSpd * 0.68
            : variant === 'psychic'
              ? baseSpd * 0.94
              : baseSpd;

    const weatherBerryMult = currentWeather === 'sakura' ? 1.25 : 1.0;
    const rewardMult =
      variant === 'golden'
        ? 7.0
        : variant === 'tank'
          ? 2.4
          : variant === 'psychic'
            ? 2.0
            : variant === 'zoomie'
              ? 1.35
              : 1.0;
    const reward = Math.max(
      2,
      Math.round((2 + currentWave * 1.15) * rewardMult * stats.berryMultiplier * weatherBerryMult),
    );

    const dmgBase = 8 + currentWave * 2.1;
    const towerDamage = Math.round(
      variant === 'golden'
        ? 4
        : variant === 'tank'
          ? dmgBase * 1.55
          : variant === 'psychic'
            ? dmgBase * 1.15
            : dmgBase,
    );

    const bestiaryId: BestiaryId = `kaoya_${variant}`;
    if (variant === 'golden') {
      callbacks.onGoldenKaoyaSpawn();
      callbacks.onFloatingLabel(
        new THREE.Vector3(WORLD.SPAWN_X - 1.2, 2.2, z),
        '🎉 GOLDEN PIÑATA KAOYA!',
        'crit',
      );
    }

    enemies.push({
      id: nextId++,
      kind: 'kaoya',
      variant,
      munchyVariant: 'classic',
      bestiaryId,
      displayName: variant === 'golden' ? 'Golden Piñata Kaoya' : 'Kaoya',
      root: rig.root,
      kaoyaRig: rig,
      hpBarGroup: hpBar.group,
      hpFillMesh: hpBar.fill,
      x: rig.root.position.x,
      z,
      hp,
      maxHp: hp,
      baseSpeed: speed,
      baseScale: scaleBase,
      hitRadius: 0.72 * scaleBase,
      knockbackResist: variant === 'tank' ? 0.35 : variant === 'golden' ? 0.55 : 1.0,
      berryReward: reward,
      towerDamage,
      hopPhase: Math.random() * Math.PI * 2,
      hitFlashTimer: 0,
      knockbackVx: 0,
      attackCooldown: 0.35,
      sapSlowTimer: 0,
      sapSlowFactor: 1,
      burnTimer: 0,
      burnDps: 0,
      burnTickAccum: 0,
      confusedChance:
        variant === 'zoomie'
          ? 0.34
          : variant === 'golden'
            ? 0.28
            : variant === 'tank'
              ? 0.12
              : variant === 'psychic'
                ? 0.16
                : 0.22,
      confusedTimer: 0,
      confusedDir: 1,
      confusedRollTimer: 1.4 + Math.random() * 2.2,
      confusedRingTimer: 0,
      psychicStopX: 1.2 + Math.random() * 4.0,
      psychicCastProgress: 0,
      psychicCastDuration: 2.7,
      fullness: 0,
      maxFullness: 1,
      isFullNap: false,
      napTimer: 0,
      napDuration: 0,
      chompAnimTimer: 0,
      spicyHiccupTimer: 0,
      zzzTimer: 0,
      napCycles: 0,
      dead: false,
      deathTimer: 0,
    });
  }

  function spawnMunchy(stats: PlayerStats): void {
    const bossTier = Math.max(1, Math.floor(currentWave / WORLD.BOSS_WAVE_INTERVAL));
    const meta = getMunchyMetaForBossTier(bossTier);
    const rig = bank.spawnMunchy(meta.variant);

    const scale = 1.62 + Math.min(0.38, (bossTier - 1) * 0.08) + (meta.variant === 'royal' ? 0.12 : 0);
    rig.root.position.set(WORLD.SPAWN_X + 0.8, WORLD.GROUND_Y, 0);
    rig.root.rotation.y = -Math.PI / 2;
    rig.root.scale.setScalar(scale);
    group.add(rig.root);

    const difficultyTier = Math.floor((currentWave - 1) / 3);
    const variantHpMult = meta.variant === 'royal' ? 1.25 : meta.variant === 'gourmet' ? 1.1 : 1.0;
    const hp = Math.round(260 * Math.pow(2.2, bossTier - 1) * Math.pow(1.12, difficultyTier) * variantHpMult);

    const variantFullnessBonus = meta.variant === 'gourmet' ? 3 : meta.variant === 'royal' ? 2 : 0;
    const maxFullness = 6 + (bossTier - 1) * 3 + variantFullnessBonus;

    const weatherBerryMult = currentWeather === 'sakura' ? 1.25 : 1.0;
    const variantBerryMult =
      meta.variant === 'royal' ? 2.0 : meta.variant === 'gourmet' ? 1.6 : 1.0;
    const reward = Math.round(
      35 * Math.pow(1.85, bossTier - 1) * stats.berryMultiplier * weatherBerryMult * variantBerryMult,
    );

    const baseBossSpeed = Math.min(2.6, 0.94 + (bossTier - 1) * 0.16 + difficultyTier * 0.1);
    const speed =
      meta.variant === 'hangry'
        ? baseBossSpeed * 1.35
        : meta.variant === 'gourmet'
          ? baseBossSpeed * 0.85
          : baseBossSpeed;

    const towerDamage = Math.round((24 + bossTier * 12) * (meta.variant === 'hangry' ? 1.25 : 1.0));

    enemies.push({
      id: nextId++,
      kind: 'munchy',
      variant: 'normal',
      munchyVariant: meta.variant,
      bestiaryId: meta.bestiaryId,
      displayName: meta.title,
      root: rig.root,
      munchyRig: rig,
      x: rig.root.position.x,
      z: 0,
      hp,
      maxHp: hp,
      baseSpeed: speed,
      baseScale: scale,
      hitRadius: 1.18 * scale,
      knockbackResist: 0.25,
      berryReward: reward,
      towerDamage,
      hopPhase: 0,
      hitFlashTimer: 0,
      knockbackVx: 0,
      attackCooldown: 0.4,
      sapSlowTimer: 0,
      sapSlowFactor: 1,
      burnTimer: 0,
      burnDps: 0,
      burnTickAccum: 0,
      confusedChance: 0,
      confusedTimer: 0,
      confusedDir: 0,
      confusedRollTimer: 999,
      confusedRingTimer: 0,
      psychicStopX: -99,
      psychicCastProgress: 0,
      psychicCastDuration: 99,
      fullness: 0,
      maxFullness,
      isFullNap: false,
      napTimer: 0,
      napDuration: stats.munchyNapDuration,
      chompAnimTimer: 0,
      spicyHiccupTimer: 0,
      zzzTimer: 0,
      napCycles: 0,
      dead: false,
      deathTimer: 0,
    });
  }

  function launchPsychicOrb(enemy: EnemyEntity): void {
    const start = new THREE.Vector3(enemy.x - 0.3, 1.65 * enemy.baseScale, enemy.z);
    const target = new THREE.Vector3(WORLD.TOWER_FRONT_X, 2.5, 0);
    const flight = Math.max(0.65, (start.x - target.x) / 8.8);
    const vel = new THREE.Vector3(
      (target.x - start.x) / flight,
      (target.y - start.y) / flight,
      (target.z - start.z) / flight,
    );
    const mesh = new THREE.Mesh(orbGeo, orbMat);
    mesh.position.copy(start);
    group.add(mesh);
    psychicOrbs.push({ mesh, pos: start, vel, damage: enemy.towerDamage, age: 0 });
    effects.spawnConfusionRing(start);
    audio.playConfused();
  }

  function killEnemy(enemy: EnemyEntity): void {
    if (enemy.dead) return;
    enemy.dead = true;
    enemy.deathTimer = 0.42;
    if (enemy.hpBarGroup) enemy.hpBarGroup.visible = false;

    const pos = new THREE.Vector3(enemy.x, 0.9 * enemy.baseScale, enemy.z);
    const burstColor =
      enemy.kind === 'munchy'
        ? 0x638da5
        : enemy.variant === 'golden'
          ? 0xffe04a
          : enemy.variant === 'psychic'
            ? 0xd08cff
            : enemy.variant === 'zoomie'
              ? 0xff8a3d
              : enemy.variant === 'tank'
                ? 0x8ea4bd
                : 0xf4d35e;
    effects.spawnBurst(
      pos,
      burstColor,
      enemy.kind === 'munchy' || enemy.variant === 'golden' ? 18 : 8,
      enemy.kind === 'munchy' || enemy.variant === 'golden' ? 6.2 : 4.2,
    );
    effects.spawnBerryDrops(pos, enemy.berryReward);
    if (enemy.kind === 'munchy') {
      effects.addScreenShake(0.75);
      callbacks.onFloatingLabel(
        pos.clone().add(new THREE.Vector3(0, 1.1, 0)),
        `${enemy.displayName.toUpperCase()} DEFEATED! +${enemy.berryReward} 🍓`,
        'crit',
      );
    } else if (enemy.variant === 'golden') {
      effects.addScreenShake(0.45);
      callbacks.onFloatingLabel(
        pos.clone().add(new THREE.Vector3(0, 0.85, 0)),
        `PIÑATA JACKPOT! +${enemy.berryReward} 🍓`,
        'crit',
      );
    }
    callbacks.onEnemyDefeated(enemy);
  }

  function applyDirectDamage(
    enemy: EnemyEntity,
    amount: number,
    opts?: {
      crit?: boolean;
      spicy?: boolean;
      sap?: boolean;
      knockback?: number;
      stats?: PlayerStats;
      labelOverride?: string;
    },
  ): void {
    if (enemy.dead) return;
    const finalDmg = Math.max(1, Math.round(amount));
    enemy.hp = Math.max(0, enemy.hp - finalDmg);
    enemy.hitFlashTimer = 0.14;
    callbacks.onDamageDealt(finalDmg);

    // Golden Piñata Kaoya pops bonus Berries on every bonk!
    if (enemy.variant === 'golden') {
      const popPos = new THREE.Vector3(enemy.x, 1.1 * enemy.baseScale, enemy.z);
      effects.spawnBerryDrops(popPos, Math.max(2, Math.round(3 * (opts?.stats?.berryMultiplier ?? 1))));
      effects.spawnBurst(popPos, 0xffe066, 5, 3.8);
    }

    if (enemy.variant === 'psychic' && enemy.psychicCastProgress > 0.35) {
      enemy.psychicCastProgress = Math.max(0, enemy.psychicCastProgress - 0.5);
    }

    if (opts?.knockback) {
      enemy.knockbackVx = Math.max(enemy.knockbackVx, opts.knockback * enemy.knockbackResist);
    }

    if (opts?.sap && opts.stats && opts.stats.sapLevel > 0) {
      enemy.sapSlowTimer = opts.stats.sapSlowDuration;
      enemy.sapSlowFactor = opts.stats.sapSlowFactor;
    }

    if (opts?.spicy && opts.stats && opts.stats.spicyLevel > 0) {
      enemy.burnTimer = 3.0;
      enemy.burnDps = opts.stats.spicyBurnDps;
    }

    if (enemy.hpBarGroup && enemy.hpFillMesh) {
      enemy.hpBarGroup.visible = enemy.hp < enemy.maxHp && enemy.hp > 0;
      enemy.hpFillMesh.scale.x = Math.max(0.001, enemy.hp / enemy.maxHp);
    }

    const headPos = new THREE.Vector3(enemy.x, 1.35 * enemy.baseScale, enemy.z);
    const labelText = opts?.labelOverride ?? (opts?.crit ? `${finalDmg}! ✨` : `${finalDmg}`);
    const style = opts?.crit ? 'crit' : opts?.spicy ? 'spicy' : opts?.sap ? 'sap' : 'normal';
    callbacks.onFloatingLabel(headPos, labelText, style);

    if (enemy.hp <= 0) {
      killEnemy(enemy);
    }
  }

  function handleMunchyTailHit(
    enemy: EnemyEntity,
    rawDamage: number,
    opts: { isSap: boolean; isSpicy: boolean; isGolden: boolean; stats: PlayerStats },
  ): void {
    if (enemy.dead) return;
    const headPos = new THREE.Vector3(enemy.x, 1.55 * enemy.baseScale, enemy.z);

    if (enemy.isFullNap) {
      const bonusDmg = rawDamage * opts.stats.munchyNapDamageMult;
      applyDirectDamage(enemy, bonusDmg, {
        crit: opts.isGolden,
        spicy: opts.isSpicy,
        sap: opts.isSap,
        knockback: 1.4,
        stats: opts.stats,
        labelOverride: `${Math.round(bonusDmg)} 💤!`,
      });
      audio.playHit({ crit: opts.isGolden });
      effects.spawnBurst(headPos, opts.isGolden ? 0xffd54a : 0xff9ec4, 7, 4.5);
      return;
    }

    enemy.chompAnimTimer = 0.34;
    const fullnessGain =
      (opts.isSap ? opts.stats.sapFullnessMult : 1.0) * (opts.isGolden ? 1.5 : 1.0);
    enemy.fullness = Math.min(enemy.maxFullness, enemy.fullness + fullnessGain);

    if (opts.isSpicy && opts.stats.spicyLevel > 0) {
      const hangryBonus = enemy.munchyVariant === 'hangry' ? 1.5 : 1.0;
      const spicyBurst = Math.round(rawDamage * opts.stats.spicyMunchyBurstMult * hangryBonus);
      enemy.spicyHiccupTimer = 0.45;
      applyDirectDamage(enemy, spicyBurst, {
        spicy: true,
        knockback: 4.5,
        stats: opts.stats,
        labelOverride: `SPICY! -${spicyBurst} 🌶️`,
      });
      audio.playMunchySpicy();
      effects.spawnBurst(headPos, 0xff5238, 12, 5.5);
      effects.addScreenShake(0.42);
    } else {
      const chip = Math.max(1, Math.round(rawDamage * 0.14));
      enemy.hp = Math.max(0, enemy.hp - chip);
      enemy.hitFlashTimer = 0.08;
      callbacks.onDamageDealt(chip);
      audio.playMunchyChomp();
      effects.spawnBurst(headPos, opts.isSap ? 0xffc64b : 0xf4a7c0, 5, 3.2);
      callbacks.onFloatingLabel(
        headPos,
        opts.isSap ? `YUM! +Belly 🍯 (-${chip})` : `CHOMP! (-${chip})`,
        'chomp',
      );
      if (enemy.hp <= 0) {
        killEnemy(enemy);
        return;
      }
    }

    if (enemy.fullness >= enemy.maxFullness && !enemy.dead) {
      enemy.isFullNap = true;
      enemy.napCycles += 1;
      enemy.napDuration = opts.stats.munchyNapDuration;
      enemy.napTimer = enemy.napDuration;
      enemy.zzzTimer = 0.25;
      audio.playMunchyFull();
      effects.addScreenShake(0.35);
      effects.spawnBurst(headPos, 0xb8e0ff, 12, 4.6);
      callbacks.onMunchyNap();
      callbacks.onFloatingLabel(
        headPos.clone().add(new THREE.Vector3(0, 0.65, 0)),
        `SO FULL! 💤 (${opts.stats.munchyNapDamageMult.toFixed(2)}× DMG)`,
        'full',
      );
    }
  }

  function applyTint(
    materials: THREE.MeshStandardMaterial[],
    baseColors: THREE.Color[],
    flash: number,
    isSapSlowed: boolean,
    isBurning: boolean,
  ): void {
    const flashCol = new THREE.Color(0xffffff);
    const sapCol = new THREE.Color(0xffc95e);
    const burnCol = new THREE.Color(0xff5238);

    for (let i = 0; i < materials.length; i++) {
      const mat = materials[i];
      const base = baseColors[i];
      mat.color.copy(base);
      if (isSapSlowed) mat.color.lerp(sapCol, 0.28);
      if (isBurning) mat.color.lerp(burnCol, 0.34);
      if (flash > 0) mat.color.lerp(flashCol, Math.min(1, flash * 6));
    }
  }

  function disposeEnemy(enemy: EnemyEntity): void {
    group.remove(enemy.root);
    enemy.kaoyaRig?.dispose();
    enemy.munchyRig?.dispose();
  }

  return {
    group,
    enemies,

    startRun(startWave: number, _stats: PlayerStats) {
      this.clear();
      running = true;
      wavePauseTimer = 0;
      waitingForPerkChoice = false;
      beginWave(Math.max(1, startWave));
    },

    advanceToNextWave() {
      if (!running) return;
      waitingForPerkChoice = false;
      beginWave(currentWave + 1);
    },

    forceNextWave(stats: PlayerStats) {
      if (!running || waitingForPerkChoice) return;
      const finishedWave = currentWave;
      const wasBoss = finishedWave % WORLD.BOSS_WAVE_INTERVAL === 0;
      // Flush every remaining unspawned enemy from the current wave at once!
      let flushIdx = 0;
      if (pendingBoss) {
        pendingBoss = false;
        spawnMunchy(stats);
        flushIdx++;
      }
      if (pendingGoldenKaoya) {
        pendingGoldenKaoya = false;
        spawnKaoya(stats, 'golden', flushIdx * 0.32);
        flushIdx++;
      }
      while (toSpawnKaoyas > 0) {
        toSpawnKaoyas--;
        spawnKaoya(stats, undefined, flushIdx * 0.32);
        flushIdx++;
      }
      wavePauseTimer = 0;
      beginWave(finishedWave + 1);
      callbacks.onWaveCleared(finishedWave, wasBoss, true);
    },

    clear() {
      running = false;
      waitingForPerkChoice = false;
      for (const e of enemies) {
        disposeEnemy(e);
      }
      enemies.length = 0;
      for (const orb of psychicOrbs) {
        group.remove(orb.mesh);
      }
      psychicOrbs.length = 0;
      toSpawnKaoyas = 0;
      pendingBoss = false;
      pendingGoldenKaoya = false;
      totalInWave = 0;
    },

    getWeather: () => currentWeather,

    getWaveSnapshot(): WaveSnapshot {
      const alive = enemies.filter((e) => !e.dead);
      const activeBoss = alive.find((e) => e.kind === 'munchy') ?? null;
      return {
        wave: currentWave,
        isBossWave: currentWave % WORLD.BOSS_WAVE_INTERVAL === 0,
        weather: currentWeather,
        enemiesRemaining:
          alive.length + toSpawnKaoyas + (pendingBoss ? 1 : 0) + (pendingGoldenKaoya ? 1 : 0),
        totalInWave: Math.max(1, totalInWave),
        activeBoss,
      };
    },

    getFrontmostEnemy(): EnemyEntity | null {
      let best: EnemyEntity | null = null;
      for (const e of enemies) {
        if (e.dead) continue;
        if (!best || e.x < best.x) {
          best = e;
        }
      }
      return best;
    },

    applyDirectDamage,
    handleMunchyTailHit,

    update(delta, elapsed, stats, hasTailNear) {
      if (!running || waitingForPerkChoice) return;

      for (let i = psychicOrbs.length - 1; i >= 0; i--) {
        const orb = psychicOrbs[i];
        orb.age += delta;
        orb.pos.addScaledVector(orb.vel, delta);
        orb.mesh.position.copy(orb.pos);
        orb.mesh.position.y += Math.sin(orb.age * 16) * 0.04;
        orb.mesh.scale.setScalar(0.95 + Math.sin(orb.age * 20) * 0.14);

        if (orb.pos.x <= WORLD.TOWER_FRONT_X + 0.1 || orb.age > 3.5) {
          effects.spawnBurst(orb.pos, 0xc87dff, 8, 4.4);
          callbacks.onTowerDamage(orb.damage);
          group.remove(orb.mesh);
          psychicOrbs.splice(i, 1);
        }
      }

      // Wave scheduling
      if (wavePauseTimer > 0) {
        wavePauseTimer -= delta;
        if (wavePauseTimer <= 0) {
          const wasBoss = currentWave % WORLD.BOSS_WAVE_INTERVAL === 0;
          const pausedForPerk = callbacks.onWaveCleared(currentWave, wasBoss, false);
          if (pausedForPerk) {
            waitingForPerkChoice = true;
          } else {
            beginWave(currentWave + 1);
          }
        }
      } else if (pendingBoss || pendingGoldenKaoya || toSpawnKaoyas > 0) {
        spawnTimer -= delta;
        if (spawnTimer <= 0) {
          if (pendingBoss) {
            pendingBoss = false;
            spawnMunchy(stats);
            spawnTimer = 1.8;
          } else if (pendingGoldenKaoya && toSpawnKaoyas <= Math.floor(totalInWave * 0.5)) {
            pendingGoldenKaoya = false;
            spawnKaoya(stats, 'golden');
            spawnTimer = 0.85;
          } else if (toSpawnKaoyas > 0) {
            toSpawnKaoyas--;
            spawnKaoya(stats);
            const pace = Math.max(0.45, 1.62 - currentWave * 0.062);
            spawnTimer = pace * (0.78 + Math.random() * 0.44);
          }
        }
      } else {
        const anyAlive = enemies.some((e) => !e.dead);
        if (!anyAlive) {
          wavePauseTimer = 1.2;
        }
      }

      const rigLerp = 1 - Math.exp(-delta * 12);
      const weatherSpeedMult = currentWeather === 'snow' ? 0.85 : 1.0;

      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];

        if (e.dead) {
          e.deathTimer -= delta;
          const t = Math.max(0, e.deathTimer / 0.42);
          e.root.scale.setScalar(Math.max(0.01, e.baseScale * t));
          e.root.position.y += delta * 2.2;
          e.root.rotation.y += delta * 10;
          if (e.deathTimer <= 0) {
            disposeEnemy(e);
            enemies.splice(i, 1);
          }
          continue;
        }

        if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - delta);
        if (e.sapSlowTimer > 0) {
          e.sapSlowTimer = Math.max(0, e.sapSlowTimer - delta);
          if (e.sapSlowTimer <= 0) e.sapSlowFactor = 1;
        }
        if (e.burnTimer > 0) {
          e.burnTimer = Math.max(0, e.burnTimer - delta);
          e.burnTickAccum += delta;
          if (e.burnTickAccum >= 0.65) {
            e.burnTickAccum -= 0.65;
            applyDirectDamage(e, Math.max(1, e.burnDps * 0.65), {
              spicy: false,
              stats,
              labelOverride: `${Math.max(1, Math.round(e.burnDps * 0.65))} 🔥`,
            });
            if (e.dead) continue;
          }
        }

        if (Math.abs(e.knockbackVx) > 0.01) {
          e.x = Math.min(WORLD.SPAWN_X + 1.2, e.x + e.knockbackVx * delta);
          e.knockbackVx *= Math.exp(-delta * 9.5);
        }

        const effectiveSpeed =
          e.baseSpeed * weatherSpeedMult * (e.sapSlowTimer > 0 ? e.sapSlowFactor : 1);

        if (e.kind === 'kaoya' && e.kaoyaRig) {
          const rig = e.kaoyaRig;
          const isPsychicCasting =
            e.variant === 'psychic' && e.confusedTimer <= 0 && e.x <= e.psychicStopX;

          if (e.confusedTimer > 0) {
            e.confusedTimer -= delta;
            e.confusedRingTimer -= delta;
            if (e.confusedRingTimer <= 0) {
              e.confusedRingTimer = 0.55;
              const headPos = new THREE.Vector3(e.x, 1.52 * e.baseScale, e.z);
              effects.spawnConfusionRing(headPos);
              effects.spawnQuestionMark(headPos.clone().add(new THREE.Vector3(0, 0.35, 0)));
            }
          } else if (e.x > WORLD.TOWER_FRONT_X + 1.6 && !isPsychicCasting) {
            e.confusedRollTimer -= delta;
            if (e.confusedRollTimer <= 0) {
              e.confusedRollTimer = (e.variant === 'zoomie' ? 1.8 : 2.5) + Math.random() * 2.2;
              const finalConfuseChance = Math.min(0.75, e.confusedChance * stats.confusionMult);
              if (Math.random() < finalConfuseChance) {
                e.confusedTimer = (1.45 + Math.random() * 1.0) * (stats.confusionMult > 1 ? 1.25 : 1);
                e.confusedDir = Math.random() < 0.72 ? 1 : 0;
                e.confusedRingTimer = 0.02;
                audio.playConfused();
                callbacks.onFloatingLabel(
                  new THREE.Vector3(e.x, 1.75 * e.baseScale, e.z),
                  e.confusedDir > 0 ? 'Confused! ❓' : 'Huh?! ❓',
                  'confused',
                );
              }
            }
          }

          let hopY = 0;
          let stretchY = 1;
          let squashXZ = 1;
          let waddleZ = 0;

          if (e.confusedTimer > 0) {
            if (e.confusedDir > 0) {
              e.x = Math.min(WORLD.SPAWN_X + 0.5, e.x + effectiveSpeed * 0.62 * delta);
              e.hopPhase += delta * 8.5;
              const h = Math.abs(Math.sin(e.hopPhase));
              hopY = h * 0.22;
              waddleZ = Math.sin(e.hopPhase) * 0.14;
              rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, Math.PI / 2, rigLerp);
            } else {
              waddleZ = Math.sin(elapsed * 10 + e.id) * 0.16;
              rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, 0, rigLerp);
            }
            if (rig.leftArmPivot) {
              rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, 1.38, rigLerp);
            }
            if (rig.rightArmPivot) {
              rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.z, -1.38, rigLerp);
            }
            if (rig.headPivot) {
              rig.headPivot.rotation.z = Math.sin(elapsed * 8 + e.id) * 0.28;
            }
            if (rig.psychicOrb) rig.psychicOrb.scale.setScalar(0.01);
          } else if (isPsychicCasting) {
            rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, -Math.PI / 2, rigLerp);
            e.psychicCastProgress += (delta * (e.sapSlowTimer > 0 ? 0.65 : 1.0)) / e.psychicCastDuration;

            if (rig.leftArmPivot) {
              rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, 1.42, rigLerp);
            }
            if (rig.rightArmPivot) {
              rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.z, -1.42, rigLerp);
            }
            if (rig.headPivot) {
              rig.headPivot.rotation.z = Math.sin(elapsed * 14 + e.id) * 0.14;
            }
            hopY = Math.abs(Math.sin(elapsed * 5 + e.id)) * 0.14;
            if (rig.psychicOrb) {
              const s = 0.2 + e.psychicCastProgress * 1.15;
              rig.psychicOrb.scale.setScalar(s);
            }

            if (e.psychicCastProgress >= 1) {
              e.psychicCastProgress = 0;
              launchPsychicOrb(e);
              if (rig.psychicOrb) rig.psychicOrb.scale.setScalar(0.01);
            }
          } else {
            rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, -Math.PI / 2, rigLerp);
            if (rig.leftArmPivot) {
              rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, 0, rigLerp);
            }
            if (rig.rightArmPivot) {
              rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.z, 0, rigLerp);
            }
            if (rig.headPivot) {
              rig.headPivot.rotation.z = THREE.MathUtils.lerp(rig.headPivot.rotation.z, 0, rigLerp);
            }
            if (rig.psychicOrb) rig.psychicOrb.scale.setScalar(0.01);

            if (e.x > WORLD.TOWER_FRONT_X) {
              e.x = Math.max(WORLD.TOWER_FRONT_X, e.x - effectiveSpeed * delta);
              e.hopPhase += delta * (7.2 + effectiveSpeed * 1.45);
              const h = Math.abs(Math.sin(e.hopPhase));
              hopY = h * (e.variant === 'zoomie' || e.variant === 'golden' ? 0.34 : e.variant === 'tank' ? 0.18 : 0.26);
              stretchY = 1 + (h - 0.3) * 0.14;
              squashXZ = 1 - (h - 0.3) * 0.08;
              waddleZ = Math.sin(e.hopPhase) * 0.1;
            } else {
              e.attackCooldown -= delta;
              const bonk = Math.max(0, Math.sin(elapsed * 9 + e.id));
              hopY = bonk * 0.18;
              if (e.attackCooldown <= 0) {
                e.attackCooldown = e.variant === 'tank' ? 1.55 : 1.25;
                e.knockbackVx = stats.towerKnockback * e.knockbackResist;
                callbacks.onTowerDamage(e.towerDamage);
              }
            }
          }

          e.root.position.set(e.x, WORLD.GROUND_Y + hopY, e.z);
          rig.modelHolder.scale.set(squashXZ, stretchY, squashXZ);
          rig.modelHolder.rotation.z = waddleZ;
          if (e.hpBarGroup) {
            e.hpBarGroup.rotation.y = -rig.root.rotation.y;
          }
          applyTint(rig.materials, rig.baseColors, e.hitFlashTimer, e.sapSlowTimer > 0, e.burnTimer > 0);
        } else if (e.kind === 'munchy' && e.munchyRig) {
          const rig = e.munchyRig;
          const bellyPlump = 1 + (e.fullness / Math.max(1, e.maxFullness)) * 0.16;

          if (e.chompAnimTimer > 0) e.chompAnimTimer = Math.max(0, e.chompAnimTimer - delta);
          if (e.spicyHiccupTimer > 0) e.spicyHiccupTimer = Math.max(0, e.spicyHiccupTimer - delta);

          let hopY = 0;
          let stretchY = 1;
          let squashXZ = bellyPlump;
          let waddleZ = 0;

          if (e.isFullNap) {
            e.napTimer -= delta;
            e.zzzTimer -= delta;
            if (e.zzzTimer <= 0) {
              e.zzzTimer = 1.05;
              effects.spawnZzz(new THREE.Vector3(e.x, 2.35 * e.baseScale * 0.72, e.z));
            }
            const breath = Math.sin(elapsed * 2.2);
            stretchY = 0.88 + breath * 0.04;
            squashXZ = bellyPlump * (1.08 - breath * 0.03);
            rig.modelHolder.rotation.x = THREE.MathUtils.lerp(rig.modelHolder.rotation.x, -0.22, rigLerp);
            rig.bigMouth.scale.lerp(new THREE.Vector3(0.001, 0.001, 0.001), rigLerp);
            if (rig.headPivot) {
              rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, 0.18, rigLerp);
            }
            if (rig.leftArmPivot) {
              rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, 0.15, rigLerp);
            }
            if (rig.rightArmPivot) {
              rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.z, -0.15, rigLerp);
            }

            if (e.napTimer <= 0) {
              e.isFullNap = false;
              e.fullness = 0;
              e.maxFullness = Math.round(e.maxFullness * 1.18 + 1);
              callbacks.onFloatingLabel(
                new THREE.Vector3(e.x, 2.1 * e.baseScale, e.z),
                'HUNGRY AGAIN! 😋',
                'chomp',
              );
            }
          } else {
            rig.modelHolder.rotation.x = THREE.MathUtils.lerp(rig.modelHolder.rotation.x, 0, rigLerp);

            const tailNearby = Boolean(hasTailNear?.(e.x, e.z, 4.4));
            const mouthLerp = 1 - Math.exp(-delta * 18);
            const shouldOpen = tailNearby && e.chompAnimTimer <= 0.14;
            if (shouldOpen) {
              const mouthPulse = 0.98 + Math.sin(elapsed * 12) * 0.08;
              rig.bigMouth.scale.lerp(
                new THREE.Vector3(1.12 * mouthPulse, 1.32 * mouthPulse, 1.05 * mouthPulse),
                mouthLerp,
              );
            } else {
              rig.bigMouth.scale.lerp(new THREE.Vector3(0.001, 0.001, 0.001), mouthLerp);
            }

            if (rig.headPivot) {
              const targetTilt =
                e.spicyHiccupTimer > 0
                  ? -0.45
                  : e.chompAnimTimer > 0
                    ? 0.22
                    : tailNearby
                      ? -0.28
                      : 0.02;
              rig.headPivot.rotation.x = THREE.MathUtils.lerp(rig.headPivot.rotation.x, targetTilt, rigLerp);
            }
            if (rig.leftArmPivot) {
              const targetArm = tailNearby ? 0.72 + Math.sin(elapsed * 7) * 0.14 : Math.sin(elapsed * 5) * 0.18;
              rig.leftArmPivot.rotation.z = THREE.MathUtils.lerp(rig.leftArmPivot.rotation.z, targetArm, rigLerp);
            }
            if (rig.rightArmPivot) {
              const targetArm = tailNearby ? -0.72 - Math.sin(elapsed * 7) * 0.14 : -Math.sin(elapsed * 5) * 0.18;
              rig.rightArmPivot.rotation.z = THREE.MathUtils.lerp(rig.rightArmPivot.rotation.z, targetArm, rigLerp);
            }

            const stopX = WORLD.TOWER_FRONT_X + 0.55;
            if (e.x > stopX) {
              e.x = Math.max(stopX, e.x - effectiveSpeed * delta);
              e.hopPhase += delta * 5.2;
              const h = Math.abs(Math.sin(e.hopPhase));
              hopY = h * 0.24;
              stretchY = 1 + (h - 0.3) * 0.11;
              squashXZ = bellyPlump * (1 - (h - 0.3) * 0.06);
              waddleZ = Math.sin(e.hopPhase) * 0.09;
            } else {
              e.attackCooldown -= delta;
              if (e.attackCooldown <= 0) {
                e.attackCooldown = 1.45;
                e.knockbackVx = stats.towerKnockback * 0.45;
                callbacks.onTowerDamage(e.towerDamage);
              }
            }
          }

          if (e.spicyHiccupTimer > 0) {
            hopY += Math.abs(Math.sin(e.spicyHiccupTimer * 26)) * 0.42;
            waddleZ = Math.sin(e.spicyHiccupTimer * 36) * 0.24;
          }

          e.root.position.set(e.x, WORLD.GROUND_Y + hopY, e.z);
          rig.modelHolder.scale.set(squashXZ, stretchY, squashXZ);
          rig.modelHolder.rotation.z = waddleZ;
          applyTint(
            rig.materials,
            rig.baseColors,
            e.hitFlashTimer,
            e.sapSlowTimer > 0,
            e.burnTimer > 0 || e.spicyHiccupTimer > 0,
          );
        }
      }
    },
  };
}
