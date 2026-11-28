import * as THREE from 'three';
import type { BestiaryId, KaoyaVariant, MunchyVariant } from './config';
import type { KaoyaRig, MunchyRig, TailVisualVariant } from '../scene/plushRig';

export type EnemyKind = 'kaoya' | 'munchy';

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  variant: KaoyaVariant;
  munchyVariant: MunchyVariant;
  bestiaryId: BestiaryId;
  displayName: string;
  root: THREE.Group;
  kaoyaRig?: KaoyaRig;
  munchyRig?: MunchyRig;
  hpBarGroup?: THREE.Group;
  hpFillMesh?: THREE.Mesh;

  x: number;
  z: number;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  baseScale: number;
  hitRadius: number;
  knockbackResist: number;
  berryReward: number;
  towerDamage: number;
  hopPhase: number;

  // Hit / status states
  hitFlashTimer: number;
  knockbackVx: number;
  attackCooldown: number;
  sapSlowTimer: number;
  sapSlowFactor: number;
  burnTimer: number;
  burnDps: number;
  burnTickAccum: number;

  // Kaoya Confusion & Psychic AI
  confusedChance: number;
  confusedTimer: number;
  confusedDir: number;
  confusedRollTimer: number;
  confusedRingTimer: number;
  psychicStopX: number;
  psychicCastProgress: number;
  psychicCastDuration: number;

  // Munchy Boss AI
  fullness: number;
  maxFullness: number;
  isFullNap: boolean;
  napTimer: number;
  napDuration: number;
  chompAnimTimer: number;
  spicyHiccupTimer: number;
  zzzTimer: number;
  napCycles: number;

  dead: boolean;
  deathTimer: number;
}

export interface TailProjectile {
  id: number;
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  damage: number;
  radius: number;
  scale: number;
  variant: TailVisualVariant;
  isSap: boolean;
  isSpicy: boolean;
  isGolden: boolean;
  isTailRain: boolean;
  bouncesLeft: number;
  boomerangEligible: boolean;
  isReturning: boolean;
  hitEnemyIds: Set<number>;
  trailTimer: number;
  age: number;
  maxAge: number;
}

export type FloatingLabelStyle =
  | 'normal'
  | 'crit'
  | 'spicy'
  | 'chomp'
  | 'full'
  | 'confused'
  | 'berry'
  | 'sap';

export interface FloatingLabelCallback {
  (worldPos: THREE.Vector3, text: string, style: FloatingLabelStyle): void;
}
