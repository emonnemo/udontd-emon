import * as THREE from 'three';
import { WORLD } from './config';
import type { EnemyEntity, FloatingLabelCallback, TailProjectile } from './entities';
import type { EffectsSystem } from './effectsSystem';
import type { EnemySystem } from './enemySystem';
import type { PlayerStats } from './stats';
import type { PlushModelBank, TailVisualVariant, UdonRig } from '../scene/plushRig';
import type { GameAudio } from '../scene/audio';

export interface CombatSystem {
  group: THREE.Group;
  resetForRun: () => void;
  tryManualThrow: (targetPos: THREE.Vector3, stats: PlayerStats) => boolean;
  triggerTailRain: (stats: PlayerStats) => boolean;
  getTailRainCooldownRatio: (stats: PlayerStats) => number;
  getTailRainRemaining: () => number;
  hasTailNear: (x: number, z: number, range: number) => boolean;
  update: (delta: number, elapsed: number, stats: PlayerStats, autoCastTailRain: boolean, active: boolean) => void;
}

export function createCombatSystem(
  bank: PlushModelBank,
  udon: UdonRig,
  enemySystem: EnemySystem,
  effects: EffectsSystem,
  audio: GameAudio,
  onFloatingLabel: FloatingLabelCallback,
): CombatSystem {
  const group = new THREE.Group();
  const projectiles: TailProjectile[] = [];

  let nextProjId = 1;
  let autoFireTimer = 0.2;
  let manualCooldownTimer = 0;
  let udonThrowAnim = 0;
  let udonTailRegrow = 1;

  // Tail Rain state
  let tailRainCooldownTimer = 0;
  let tailRainQueue = 0;
  let tailRainDropTimer = 0;

  function computeBallisticVelocity(
    start: THREE.Vector3,
    target: THREE.Vector3,
    speedMult: number,
  ): THREE.Vector3 {
    const dx = Math.max(1.8, target.x - start.x);
    const dz = target.z - start.z;
    const baseFlightTime = THREE.MathUtils.clamp(dx / (14.2 * speedMult), 0.26, 1.05);
    const vx = dx / baseFlightTime;
    const vz = dz / baseFlightTime;
    const dy = target.y - start.y;
    const vy = (dy + 0.5 * WORLD.GRAVITY * baseFlightTime * baseFlightTime) / baseFlightTime;
    return new THREE.Vector3(vx, vy, vz);
  }

  function pickVariant(isSap: boolean, isSpicy: boolean, isGolden: boolean, hasBoomerang: boolean): TailVisualVariant {
    if (isGolden) return 'golden';
    if (isSpicy) return 'spicy';
    if (isSap) return 'sap';
    if (hasBoomerang) return 'boomerang';
    return 'normal';
  }

  function spawnVolley(target: THREE.Vector3, stats: PlayerStats, isManual: boolean): void {
    const count = stats.multiTailCount;
    const launchOrigin = new THREE.Vector3(WORLD.UDON_X + 0.45, WORLD.UDON_Y + 0.65, WORLD.UDON_Z);

    let anySpicy = false;
    let anyGolden = false;

    for (let i = 0; i < count; i++) {
      const spreadIdx = count === 1 ? 0 : i - (count - 1) / 2;
      const spreadTarget = target.clone();
      spreadTarget.x += spreadIdx * 1.15;
      spreadTarget.z = THREE.MathUtils.clamp(spreadTarget.z + spreadIdx * 0.42, WORLD.LANE_Z_MIN, WORLD.LANE_Z_MAX);

      const isGolden = stats.goldenLevel > 0 && Math.random() < stats.goldenChance;
      const isSpicy = !isGolden && stats.spicyLevel > 0 && Math.random() < stats.spicyChance;
      const isSap = stats.sapLevel > 0;
      if (isGolden) anyGolden = true;
      if (isSpicy) anySpicy = true;

      const variant = pickVariant(isSap, isSpicy, isGolden, stats.boomerangLevel > 0);
      const mesh = bank.createTailProjectileMesh(variant);
      const scale = stats.tailScale * (isGolden ? 1.18 : 1.0);
      mesh.scale.setScalar(scale);
      mesh.position.copy(launchOrigin);
      group.add(mesh);

      const vel = computeBallisticVelocity(launchOrigin, spreadTarget, stats.throwSpeedMult);
      // Slight extra arc difference for multi-tail visual charm
      vel.y += Math.abs(spreadIdx) * 0.55;

      const dmg = stats.damage * (isManual ? 0.9 : 1.0) * (isGolden ? stats.goldenDamageMult : 1.0);

      projectiles.push({
        id: nextProjId++,
        mesh,
        pos: launchOrigin.clone(),
        vel,
        spin: new THREE.Vector3(8.5, 4.2 * (Math.random() - 0.5), -11.5),
        damage: dmg,
        radius: stats.hitRadius * (isGolden ? 1.15 : 1.0),
        scale,
        variant,
        isSap,
        isSpicy,
        isGolden,
        isTailRain: false,
        bouncesLeft: stats.bounceMax,
        boomerangEligible: stats.boomerangLevel > 0,
        isReturning: false,
        hitEnemyIds: new Set(),
        trailTimer: 0,
        age: 0,
        maxAge: 3.6,
      });
    }

    // Animate Udon recoil & tail pop-regrow!
    udonThrowAnim = 1.0;
    udonTailRegrow = 0.08;
    effects.spawnBurst(launchOrigin, anyGolden ? 0xffd54a : anySpicy ? 0xff5a3a : 0xffb3c6, 4, 2.8);
    audio.playTailThrow({ spicy: anySpicy, golden: anyGolden });
  }

  function spawnTailRainDrop(stats: PlayerStats): void {
    const alive = enemySystem.enemies.filter((e) => !e.dead);
    let dropX = THREE.MathUtils.lerp(-6.5, 12.2, Math.random());
    let dropZ = THREE.MathUtils.lerp(WORLD.LANE_Z_MIN, WORLD.LANE_Z_MAX, Math.random());
    if (alive.length > 0 && Math.random() < 0.65) {
      const pick = alive[Math.floor(Math.random() * alive.length)];
      dropX = pick.x + (Math.random() - 0.5) * 2.2;
      dropZ = pick.z + (Math.random() - 0.5) * 0.8;
    }

    const isGolden = stats.goldenLevel > 0 && Math.random() < stats.goldenChance;
    const isSpicy = !isGolden && stats.spicyLevel > 0 && Math.random() < stats.spicyChance;
    const isSap = stats.sapLevel > 0;
    const variant = pickVariant(isSap, isSpicy, isGolden, false);

    const mesh = bank.createTailProjectileMesh(variant);
    const scale = stats.tailScale * 1.08;
    mesh.scale.setScalar(scale);
    const startPos = new THREE.Vector3(dropX - 1.5, 11.8 + Math.random() * 2.5, dropZ);
    mesh.position.copy(startPos);
    group.add(mesh);

    projectiles.push({
      id: nextProjId++,
      mesh,
      pos: startPos,
      vel: new THREE.Vector3(1.6, -10.5 - Math.random() * 3.5, 0),
      spin: new THREE.Vector3(10, 4, -14),
      damage: stats.damage * stats.tailRainDamageMult * (isGolden ? stats.goldenDamageMult : 1),
      radius: stats.hitRadius * 1.2,
      scale,
      variant,
      isSap,
      isSpicy,
      isGolden,
      isTailRain: true,
      bouncesLeft: Math.min(1, stats.bounceMax),
      boomerangEligible: false,
      isReturning: false,
      hitEnemyIds: new Set(),
      trailTimer: 0,
      age: 0,
      maxAge: 2.4,
    });
  }

  function findNextBounceTarget(fromPos: THREE.Vector3, exclude: Set<number>): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = 7.2;
    for (const e of enemySystem.enemies) {
      if (e.dead || exclude.has(e.id)) continue;
      const d = Math.hypot(e.x - fromPos.x, e.z - fromPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  function startBoomerangReturn(p: TailProjectile, stats: PlayerStats): void {
    p.isReturning = true;
    p.boomerangEligible = false;
    p.hitEnemyIds.clear();
    p.damage = Math.max(1, p.damage * stats.boomerangReturnRatio);
    p.vel.set(-14.5 * stats.throwSpeedMult, 2.2, (WORLD.UDON_Z - p.pos.z) * 1.2);
    p.spin.set(0, 18, 12);
    effects.spawnBurst(p.pos, 0xd8a8ff, 4, 2.6);
  }

  function removeProjectile(index: number): void {
    group.remove(projectiles[index].mesh);
    projectiles.splice(index, 1);
  }

  return {
    group,

    resetForRun() {
      for (const p of projectiles) {
        group.remove(p.mesh);
      }
      projectiles.length = 0;
      autoFireTimer = 0.35;
      manualCooldownTimer = 0;
      tailRainCooldownTimer = 0;
      tailRainQueue = 0;
      tailRainDropTimer = 0;
      udonThrowAnim = 0;
      udonTailRegrow = 1;
    },

    tryManualThrow(targetPos, stats) {
      if (manualCooldownTimer > 0) return false;
      manualCooldownTimer = stats.manualCooldown;
      const clamped = targetPos.clone();
      clamped.x = THREE.MathUtils.clamp(clamped.x, WORLD.TOWER_FRONT_X + 0.3, WORLD.SPAWN_X);
      clamped.y = 0.85;
      clamped.z = THREE.MathUtils.clamp(clamped.z, WORLD.LANE_Z_MIN, WORLD.LANE_Z_MAX);
      spawnVolley(clamped, stats, true);
      return true;
    },

    triggerTailRain(stats) {
      if (stats.tailRainLevel <= 0 || tailRainCooldownTimer > 0) return false;
      tailRainCooldownTimer = stats.tailRainCooldown;
      tailRainQueue = stats.tailRainCount;
      tailRainDropTimer = 0;
      audio.playTailRain();
      effects.addScreenShake(0.32);
      onFloatingLabel(
        new THREE.Vector3(WORLD.UDON_X + 1.4, WORLD.UDON_Y + 1.8, 0),
        'TAIL RAIN! 🌧️🌸',
        'crit',
      );
      return true;
    },

    getTailRainCooldownRatio(stats) {
      if (stats.tailRainLevel <= 0) return 1;
      return THREE.MathUtils.clamp(tailRainCooldownTimer / stats.tailRainCooldown, 0, 1);
    },

    getTailRainRemaining() {
      return Math.max(0, tailRainCooldownTimer);
    },

    hasTailNear(x, z, range) {
      const rangeSq = range * range;
      for (const p of projectiles) {
        if (p.isReturning) continue;
        const dx = p.pos.x - x;
        const dz = p.pos.z - z;
        // Count tails approaching from the left, raining from above, or right in front of Munchy
        if (dx * dx + dz * dz <= rangeSq && p.pos.y < 5.5) {
          return true;
        }
      }
      return false;
    },

    update(delta, elapsed, stats, autoCastTailRain, active) {
      if (manualCooldownTimer > 0) manualCooldownTimer = Math.max(0, manualCooldownTimer - delta);
      if (tailRainCooldownTimer > 0) tailRainCooldownTimer = Math.max(0, tailRainCooldownTimer - delta);

      // Animate Udon on the tower (cozy breathing, throw hop/squash, tail regrow!)
      if (udonThrowAnim > 0) {
        udonThrowAnim = Math.max(0, udonThrowAnim - delta * 4.8);
      }
      if (udonTailRegrow < 1) {
        const regrowSpeed = 2.6 + stats.autoFireRate * 0.9;
        udonTailRegrow = Math.min(1, udonTailRegrow + delta * regrowSpeed);
      }

      const breath = Math.sin(elapsed * 2.4);
      const kick = Math.sin(udonThrowAnim * Math.PI);
      udon.modelHolder.position.y = kick * 0.24;
      udon.modelHolder.scale.set(
        1 - kick * 0.08 + breath * 0.015,
        1 + kick * 0.14 - breath * 0.015,
        1 + kick * 0.06,
      );
      udon.modelHolder.rotation.x = -kick * 0.18;

      if (udon.tailPivot) {
        const popScale = Math.max(0.01, udonTailRegrow);
        udon.tailPivot.scale.setScalar(popScale);
        udon.tailPivot.rotation.x = Math.sin(elapsed * 3.4) * 0.12 - kick * 0.55;
      }

      if (!active) return;

      // Auto-cast Tail Rain if enabled and enemies are present
      if (
        autoCastTailRain &&
        stats.tailRainLevel > 0 &&
        tailRainCooldownTimer <= 0 &&
        enemySystem.enemies.some((e) => !e.dead && e.x < WORLD.SPAWN_X - 1)
      ) {
        this.triggerTailRain(stats);
      }

      // Process queued Tail Rain drops
      if (tailRainQueue > 0) {
        tailRainDropTimer -= delta;
        if (tailRainDropTimer <= 0) {
          tailRainQueue--;
          tailRainDropTimer = 0.075;
          spawnTailRainDrop(stats);
        }
      }

      // Auto-fire at frontmost enemy
      autoFireTimer -= delta;
      if (autoFireTimer <= 0) {
        const targetEnemy = enemySystem.getFrontmostEnemy();
        if (targetEnemy && targetEnemy.x < WORLD.SPAWN_X + 0.4) {
          // Slight lead prediction when Kaoya/Munchy is moving left
          const lead = targetEnemy.isFullNap || targetEnemy.confusedTimer > 0 ? 0 : targetEnemy.baseSpeed * 0.35;
          const aimPos = new THREE.Vector3(
            Math.max(WORLD.TOWER_FRONT_X, targetEnemy.x - lead),
            0.85 * targetEnemy.baseScale,
            targetEnemy.z,
          );
          spawnVolley(aimPos, stats, false);
          autoFireTimer = 1 / stats.autoFireRate;
        } else {
          autoFireTimer = 0.15;
        }
      }

      // Update projectiles
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.age += delta;
        if (p.age >= p.maxAge) {
          removeProjectile(i);
          continue;
        }

        if (p.isReturning) {
          // Boomerang glides smoothly back toward Udon's tower at chest height!
          const targetY = 1.05;
          p.vel.y = (targetY - p.pos.y) * 5.2;
          p.pos.addScaledVector(p.vel, delta);
          if (p.pos.x <= WORLD.UDON_X + 0.5) {
            effects.spawnBurst(p.pos, 0xf4a7c0, 3, 2.0);
            removeProjectile(i);
            continue;
          }
        } else {
          p.vel.y -= WORLD.GRAVITY * delta;
          p.pos.addScaledVector(p.vel, delta);
        }

        p.mesh.position.copy(p.pos);
        p.mesh.rotation.x += p.spin.x * delta;
        p.mesh.rotation.y += p.spin.y * delta;
        p.mesh.rotation.z += p.spin.z * delta;

        // Visual trail drops for unique tails
        p.trailTimer -= delta;
        if (p.trailTimer <= 0) {
          if (p.isGolden) {
            p.trailTimer = 0.055;
            effects.spawnBurst(p.pos, 0xffe066, 1, 1.1);
          } else if (p.isSpicy) {
            p.trailTimer = 0.055;
            effects.spawnBurst(p.pos, 0xff5a36, 1, 1.3);
          } else if (p.isSap) {
            p.trailTimer = 0.095;
            effects.spawnSapDrip(p.pos);
          } else {
            p.trailTimer = 0.2;
          }
        }

        // Check enemy collisions
        let consumed = false;
        for (const e of enemySystem.enemies) {
          if (e.dead || p.hitEnemyIds.has(e.id)) continue;
          const enemyCenterY = 0.78 * e.baseScale;
          const dx = p.pos.x - e.x;
          const dy = p.pos.y - enemyCenterY;
          const dz = p.pos.z - e.z;
          const hitDist = p.radius + e.hitRadius;

          if (dx * dx + dy * dy + dz * dz <= hitDist * hitDist) {
            p.hitEnemyIds.add(e.id);

            // Golden Tail bonus berry pop!
            if (p.isGolden && stats.goldenBerryBonus > 0) {
              effects.spawnBerryDrops(p.pos, stats.goldenBerryBonus);
            }

            if (e.kind === 'munchy') {
              enemySystem.handleMunchyTailHit(e, p.damage, {
                isSap: p.isSap,
                isSpicy: p.isSpicy,
                isGolden: p.isGolden,
                stats,
              });
              // If Munchy is hungry, he SWALLOWS the tail (unless boomerang returns after spicy spit!)
              if (!e.isFullNap && !p.isSpicy) {
                consumed = true;
                break;
              }
            } else {
              enemySystem.applyDirectDamage(e, p.damage, {
                crit: p.isGolden,
                spicy: p.isSpicy,
                sap: p.isSap,
                knockback: 2.2 + (stats.tailScale - 1) * 1.5,
                stats,
              });
              audio.playHit({ crit: p.isGolden, bounce: p.bouncesLeft < stats.bounceMax, returnHit: p.isReturning });
              effects.spawnBurst(
                p.pos,
                p.isGolden ? 0xffd54a : p.isSpicy ? 0xff5238 : p.isSap ? 0xffc64b : 0xffb3c6,
                p.isGolden ? 9 : 5,
                p.isGolden ? 4.8 : 3.4,
              );
            }

            // Returning boomerang slices right through all enemies along the return line!
            if (p.isReturning) {
              continue;
            }

            // Bouncy Plush Tail ricochet!
            if (p.bouncesLeft > 0) {
              const nextTarget = findNextBounceTarget(p.pos, p.hitEnemyIds);
              if (nextTarget) {
                p.bouncesLeft--;
                p.damage = Math.max(1, p.damage * stats.bounceDamageRatio);
                const bounceGoal = new THREE.Vector3(nextTarget.x, 0.8 * nextTarget.baseScale, nextTarget.z);
                const flight = THREE.MathUtils.clamp(
                  Math.hypot(bounceGoal.x - p.pos.x, bounceGoal.z - p.pos.z) / 11.5,
                  0.22,
                  0.52,
                );
                p.vel.set(
                  (bounceGoal.x - p.pos.x) / flight,
                  (bounceGoal.y - p.pos.y + 0.5 * WORLD.GRAVITY * flight * flight) / flight,
                  (bounceGoal.z - p.pos.z) / flight,
                );
                audio.playHit({ bounce: true });
                break;
              }
            }

            // Boomerang return!
            if (p.boomerangEligible) {
              startBoomerangReturn(p, stats);
              break;
            }

            consumed = true;
            break;
          }
        }

        if (consumed) {
          removeProjectile(i);
          continue;
        }

        // Ground impact
        if (!p.isReturning && p.pos.y <= 0.22) {
          if (p.boomerangEligible && p.pos.x > WORLD.TOWER_FRONT_X + 2.5) {
            p.pos.y = 0.65;
            startBoomerangReturn(p, stats);
          } else {
            effects.spawnBurst(new THREE.Vector3(p.pos.x, 0.15, p.pos.z), 0xe6cfa4, 3, 2.1);
            removeProjectile(i);
          }
        }
      }
    },
  };
}
