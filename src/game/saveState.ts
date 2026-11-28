import {
  ACCESSORY_DEFS,
  BESTIARY_DEFS,
  STAR_UPGRADE_DEFS,
  UPGRADE_DEFS,
  type AccessoryId,
  type BestiaryId,
  type StarUpgradeId,
  type UpgradeId,
} from './config';

export interface SaveData {
  berries: number;
  totalBerriesEarned: number;
  bestWave: number;
  runsPlayed: number;
  totalKaoyasDefeated: number;
  totalMunchiesDefeated: number;
  totalMunchyNaps: number;
  bestiaryKills: Partial<Record<BestiaryId, number>>;
  upgrades: Record<UpgradeId, number>;
  dreamStars: number;
  totalDreamStarsEarned: number;
  prestigeCount: number;
  cycleBestWave: number;
  cycleMunchiesDefeated: number;
  starUpgrades: Record<StarUpgradeId, number>;
  equippedAccessory: AccessoryId;
  gameSpeed: 1 | 2;
  autoCastTailRain: boolean;
  muted: boolean;
  musicEnabled: boolean;
}

const STORAGE_KEY = 'udon-tail-defense-save-v1';

export function createDefaultSave(): SaveData {
  const upgrades = {} as Record<UpgradeId, number>;
  for (const def of UPGRADE_DEFS) {
    upgrades[def.id] = 0;
  }
  const starUpgrades = {} as Record<StarUpgradeId, number>;
  for (const def of STAR_UPGRADE_DEFS) {
    starUpgrades[def.id] = 0;
  }
  return {
    berries: 0,
    totalBerriesEarned: 0,
    bestWave: 1,
    runsPlayed: 0,
    totalKaoyasDefeated: 0,
    totalMunchiesDefeated: 0,
    totalMunchyNaps: 0,
    bestiaryKills: {},
    upgrades,
    dreamStars: 0,
    totalDreamStarsEarned: 0,
    prestigeCount: 0,
    cycleBestWave: 1,
    cycleMunchiesDefeated: 0,
    starUpgrades,
    equippedAccessory: 'none',
    gameSpeed: 1,
    autoCastTailRain: false,
    muted: false,
    musicEnabled: true,
  };
}

export function loadSaveData(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const upgrades = { ...fallback.upgrades };
    if (parsed.upgrades && typeof parsed.upgrades === 'object') {
      for (const def of UPGRADE_DEFS) {
        const val = (parsed.upgrades as Record<string, unknown>)[def.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          upgrades[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(val)));
        }
      }
    }

    const starUpgrades = { ...fallback.starUpgrades };
    if (parsed.starUpgrades && typeof parsed.starUpgrades === 'object') {
      for (const def of STAR_UPGRADE_DEFS) {
        const val = (parsed.starUpgrades as Record<string, unknown>)[def.id];
        if (typeof val === 'number' && Number.isFinite(val)) {
          starUpgrades[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(val)));
        }
      }
    }

    const bestiaryKills: Partial<Record<BestiaryId, number>> = {};
    if (parsed.bestiaryKills && typeof parsed.bestiaryKills === 'object') {
      for (const b of BESTIARY_DEFS) {
        const v = (parsed.bestiaryKills as Record<string, unknown>)[b.id];
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          bestiaryKills[b.id] = Math.floor(v);
        }
      }
    }

    const validAccessories = new Set(ACCESSORY_DEFS.map((a) => a.id));
    const acc =
      typeof parsed.equippedAccessory === 'string' &&
      validAccessories.has(parsed.equippedAccessory as AccessoryId)
        ? (parsed.equippedAccessory as AccessoryId)
        : 'none';

    const bestWave =
      typeof parsed.bestWave === 'number' && Number.isFinite(parsed.bestWave)
        ? Math.max(1, Math.floor(parsed.bestWave))
        : 1;

    return {
      berries:
        typeof parsed.berries === 'number' && Number.isFinite(parsed.berries)
          ? Math.max(0, Math.floor(parsed.berries))
          : 0,
      totalBerriesEarned:
        typeof parsed.totalBerriesEarned === 'number' && Number.isFinite(parsed.totalBerriesEarned)
          ? Math.max(0, Math.floor(parsed.totalBerriesEarned))
          : 0,
      bestWave,
      runsPlayed:
        typeof parsed.runsPlayed === 'number' && Number.isFinite(parsed.runsPlayed)
          ? Math.max(0, Math.floor(parsed.runsPlayed))
          : 0,
      totalKaoyasDefeated:
        typeof parsed.totalKaoyasDefeated === 'number' && Number.isFinite(parsed.totalKaoyasDefeated)
          ? Math.max(0, Math.floor(parsed.totalKaoyasDefeated))
          : 0,
      totalMunchiesDefeated:
        typeof parsed.totalMunchiesDefeated === 'number' && Number.isFinite(parsed.totalMunchiesDefeated)
          ? Math.max(0, Math.floor(parsed.totalMunchiesDefeated))
          : 0,
      totalMunchyNaps:
        typeof parsed.totalMunchyNaps === 'number' && Number.isFinite(parsed.totalMunchyNaps)
          ? Math.max(0, Math.floor(parsed.totalMunchyNaps))
          : 0,
      bestiaryKills,
      upgrades,
      dreamStars:
        typeof parsed.dreamStars === 'number' && Number.isFinite(parsed.dreamStars)
          ? Math.max(0, Math.floor(parsed.dreamStars))
          : 0,
      totalDreamStarsEarned:
        typeof parsed.totalDreamStarsEarned === 'number' && Number.isFinite(parsed.totalDreamStarsEarned)
          ? Math.max(0, Math.floor(parsed.totalDreamStarsEarned))
          : 0,
      prestigeCount:
        typeof parsed.prestigeCount === 'number' && Number.isFinite(parsed.prestigeCount)
          ? Math.max(0, Math.floor(parsed.prestigeCount))
          : 0,
      cycleBestWave:
        typeof parsed.cycleBestWave === 'number' && Number.isFinite(parsed.cycleBestWave)
          ? Math.max(1, Math.floor(parsed.cycleBestWave))
          : bestWave,
      cycleMunchiesDefeated:
        typeof parsed.cycleMunchiesDefeated === 'number' && Number.isFinite(parsed.cycleMunchiesDefeated)
          ? Math.max(0, Math.floor(parsed.cycleMunchiesDefeated))
          : 0,
      starUpgrades,
      equippedAccessory: acc,
      gameSpeed: parsed.gameSpeed === 2 ? 2 : 1,
      autoCastTailRain: Boolean(parsed.autoCastTailRain),
      muted: Boolean(parsed.muted),
      musicEnabled: parsed.musicEnabled === undefined ? true : Boolean(parsed.musicEnabled),
    };
  } catch {
    return fallback;
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function clearSaveData(): SaveData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return createDefaultSave();
}
