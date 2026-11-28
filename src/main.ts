import * as THREE from 'three';
import './style.css';
import {
  ACCESSORY_DEFS,
  STAR_UPGRADE_MAP,
  TROPHY_DEFS,
  UPGRADE_DEFS,
  UPGRADE_MAP,
  WORLD,
  computePrestigeReward,
  getStarUpgradeCost,
  getUpgradeCost,
  type AccessoryId,
  type StarUpgradeId,
  type TrophyId,
  type UpgradeId,
} from './game/config';
import {
  clearSaveData,
  loadSaveData,
  persistSaveData,
  type SaveData,
} from './game/saveState';
import { computePlayerStats, type PlayerStats } from './game/stats';
import {
  applyRunPerksToStats,
  rollThreePerks,
  type PerkId,
} from './game/perks';
import { createEffectsSystem } from './game/effectsSystem';
import { createEnemySystem } from './game/enemySystem';
import { createCombatSystem } from './game/combatSystem';
import { loadPlushModelBank } from './scene/plushRig';
import { createStage } from './scene/stage';
import { createGameAudio } from './scene/audio';
import { createHud } from './ui/hud';
import { createWorkshop } from './ui/workshop';

async function bootstrap(): Promise<void> {
  const canvas = document.querySelector('#game-canvas') as HTMLCanvasElement;
  const floatingLayer = document.querySelector('#floating-layer') as HTMLElement;
  const hudRoot = document.querySelector('#hud-root') as HTMLElement;
  const modalRoot = document.querySelector('#modal-root') as HTMLElement;
  const loadingScreen = document.querySelector('#loading-screen') as HTMLElement;
  const loadingStatus = document.querySelector('#loading-status') as HTMLElement;
  const loadingBarFill = document.querySelector('#loading-bar-fill') as HTMLElement;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 220);
  const baseCamLook = new THREE.Vector3(1.1, 2.55, 0);
  const baseCamPos = new THREE.Vector3(1.2, 5.15, 22.8);

  function updateCameraFraming(): void {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.aspect = aspect;
    const horizontalNeed = aspect < 1.55 ? (1.55 / Math.max(0.75, aspect)) * 22.8 : 22.8;
    baseCamPos.set(1.2, 5.15 + (horizontalNeed - 22.8) * 0.12, horizontalNeed);
    camera.position.copy(baseCamPos);
    camera.lookAt(baseCamLook);
    camera.updateProjectionMatrix();
  }
  updateCameraFraming();

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateCameraFraming();
  });

  const stage = createStage(scene);

  const bank = await loadPlushModelBank((loaded, total, label) => {
    loadingStatus.textContent = label;
    loadingBarFill.style.width = `${Math.round((loaded / total) * 100)}%`;
  });

  const udon = bank.spawnUdon();
  udon.root.position.set(WORLD.UDON_X, WORLD.UDON_Y, WORLD.UDON_Z);
  udon.root.rotation.y = Math.PI / 2;
  udon.root.scale.setScalar(1.18);
  scene.add(udon.root);

  let save: SaveData = loadSaveData();
  let runPerks: Partial<Record<PerkId, number>> = {};
  const perkOfferedWaves = new Set<number>();
  let stats: PlayerStats = computePlayerStats(save);
  const audio = createGameAudio(save.muted, save.musicEnabled);

  udon.setAccessory(save.equippedAccessory);
  stage.setTowerTier(stats.towerTier);

  function getTrophyMetrics() {
    return {
      totalKaoyasDefeated: save.totalKaoyasDefeated,
      totalMunchiesDefeated: save.totalMunchiesDefeated,
      totalMunchyNaps: save.totalMunchyNaps,
      prestigeCount: save.prestigeCount,
      towerHpLevel: save.upgrades.towerHp,
      bestiaryKills: save.bestiaryKills,
    };
  }

  const unlockedAccessories = new Set<AccessoryId>(
    ACCESSORY_DEFS.filter((a) => a.isUnlocked(save)).map((a) => a.id),
  );
  const unlockedTrophies = new Set<TrophyId>(
    TROPHY_DEFS.filter((t) => t.isUnlocked(getTrophyMetrics())).map((t) => t.id),
  );

  function recomputeActiveStats(): void {
    const base = computePlayerStats(save);
    stats = applyRunPerksToStats(base, runPerks);
    if (enemySystem && enemySystem.getWeather() === 'rain') {
      stats.throwSpeedMult *= 1.15;
    }
  }

  const effects = createEffectsSystem();
  scene.add(effects.group);

  let mode: 'playing' | 'perk_pick' | 'workshop' = 'playing';
  let towerHp = stats.towerMaxHp;
  let runBerries = 0;
  let runKaoyas = 0;
  let runMunchies = 0;
  let runHighestWave = stats.startWave;
  let berryCombo = 0;
  let berryComboTimer = 0;

  const damageLog: { time: number; amount: number }[] = [];
  let simElapsed = 0;

  function checkMilestoneUnlocks(): void {
    for (const acc of ACCESSORY_DEFS) {
      if (unlockedAccessories.has(acc.id)) continue;
      if (acc.isUnlocked(save)) {
        unlockedAccessories.add(acc.id);
        hud.showUnlockToast(`${acc.icon} Hat Unlocked: ${acc.name}!`, 'Equip it anytime in Workshop → Hats');
        audio.playUpgradeBuy();
      }
    }
    const m = getTrophyMetrics();
    let anyNewTrophy = false;
    for (const t of TROPHY_DEFS) {
      if (unlockedTrophies.has(t.id)) continue;
      if (t.isUnlocked(m)) {
        unlockedTrophies.add(t.id);
        anyNewTrophy = true;
        hud.showUnlockToast(`🏆 Trophy: ${t.name}!`, `Permanent Bonus: ${t.bonusText}`);
        audio.playUpgradeBuy();
      }
    }
    if (anyNewTrophy) {
      recomputeActiveStats();
    }
  }

  const hud = createHud(hudRoot, floatingLayer, {
    onRetreat: () => {
      if (mode === 'playing' || mode === 'perk_pick') endRun(true);
    },
    onToggleMute: () => {
      save.muted = audio.toggleMute();
      persistSaveData(save);
    },
    onToggleMusic: () => {
      save.musicEnabled = audio.toggleMusic();
      persistSaveData(save);
    },
    onToggleSpeed: () => {
      save.gameSpeed = save.gameSpeed === 1 ? 2 : 1;
      persistSaveData(save);
    },
    onForceNextWave: () => {
      if (mode === 'playing') {
        enemySystem.forceNextWave(stats);
        audio.playTailThrow({ golden: true });
      }
    },
    onTriggerTailRain: () => {
      if (mode === 'playing') combatSystem.triggerTailRain(stats);
    },
    onToggleAutoTailRain: () => {
      save.autoCastTailRain = !save.autoCastTailRain;
      persistSaveData(save);
    },
  });

  const enemySystem = createEnemySystem(bank, effects, audio, {
    onTowerDamage: (amount) => {
      if (mode !== 'playing') return;
      towerHp = Math.max(0, towerHp - amount);
      stage.setTowerHealthRatio(towerHp / stats.towerMaxHp);
      stage.triggerTowerHitShake();
      effects.addScreenShake(0.32);
      audio.playTowerHit();
      hud.spawnFloatingLabel(
        new THREE.Vector3(WORLD.TOWER_X + 1.4, 2.9, 0.5),
        `-${amount} 🏰`,
        'spicy',
      );
      if (towerHp <= 0) {
        endRun(false);
      }
    },
    onDamageDealt: (amount) => {
      damageLog.push({ time: simElapsed, amount });
    },
    onEnemyDefeated: (enemy) => {
      save.bestiaryKills[enemy.bestiaryId] = (save.bestiaryKills[enemy.bestiaryId] ?? 0) + 1;
      if (enemy.kind === 'munchy') {
        runMunchies += 1;
        save.totalMunchiesDefeated += 1;
        save.cycleMunchiesDefeated += 1;
      } else {
        runKaoyas += 1;
        save.totalKaoyasDefeated += 1;
      }
      checkMilestoneUnlocks();
      persistSaveData(save);
    },
    onMunchyNap: () => {
      save.totalMunchyNaps += 1;
      checkMilestoneUnlocks();
      persistSaveData(save);
    },
    onGoldenKaoyaSpawn: () => {
      hud.showUnlockToast('🎉 Golden Piñata Kaoya!', 'Bonk him for a massive Berry shower!');
      audio.playTailRain();
    },
    onWaveStart: (wave, isBossWave, isTierStepUp, weather, bossTitle) => {
      runHighestWave = Math.max(runHighestWave, wave);
      save.bestWave = Math.max(save.bestWave, wave);
      save.cycleBestWave = Math.max(save.cycleBestWave, wave);
      stage.setThemeByWave(wave);
      stage.setWeather(weather);
      recomputeActiveStats();
      hud.showWaveBanner(wave, isBossWave, isTierStepUp, bossTitle);
      checkMilestoneUnlocks();
    },
    onWaveCleared: (clearedWave, wasBoss, rushed) => {
      // Offer a Pick 1 of 3 Run Perk after every boss OR Waves 2, 5, 8, 10, 11, 14, 15... (works when rushing waves too!)
      const isPerkWave = wasBoss || clearedWave === 2 || (clearedWave > 2 && clearedWave % 3 === 2);
      if (!isPerkWave || perkOfferedWaves.has(clearedWave)) return false;
      perkOfferedWaves.add(clearedWave);

      mode = 'perk_pick';
      pointerDown = false;
      stage.aimReticle.visible = false;
      stage.updateAimArc(aimPoint, stats.throwSpeedMult, false);

      const choices = rollThreePerks();
      hud.showPerkPicker(choices, (picked) => {
        runPerks[picked.id] = (runPerks[picked.id] ?? 0) + 1;
        const prevMax = stats.towerMaxHp;
        recomputeActiveStats();
        audio.playPerkPick();

        if (picked.id === 'cozyRepair') {
          const bonusHp = Math.max(0, stats.towerMaxHp - prevMax);
          towerHp = Math.min(stats.towerMaxHp, towerHp + bonusHp + Math.round(stats.towerMaxHp * 0.45));
          stage.setTowerHealthRatio(towerHp / stats.towerMaxHp);
        }

        mode = 'playing';
        if (!rushed) {
          enemySystem.advanceToNextWave();
        }

        if (picked.id === 'cloudburst') {
          combatSystem.triggerTailRain(stats);
        }
      });
      return true;
    },
    onFloatingLabel: (pos, text, style) => {
      hud.spawnFloatingLabel(pos, text, style);
    },
  });
  scene.add(enemySystem.group);

  const combatSystem = createCombatSystem(
    bank,
    udon,
    enemySystem,
    effects,
    audio,
    (pos, text, style) => hud.spawnFloatingLabel(pos, text, style),
  );
  scene.add(combatSystem.group);

  const workshop = createWorkshop(modalRoot, {
    onBuyUpgrade: (id: UpgradeId) => {
      const def = UPGRADE_MAP[id];
      const cur = save.upgrades[id];
      if (cur >= def.maxLevel) return false;
      const cost = getUpgradeCost(id, cur);
      if (save.berries < cost) return false;
      const prevTier = stats.towerTier;
      save.berries -= cost;
      save.upgrades[id] = cur + 1;
      recomputeActiveStats();
      stage.setTowerTier(stats.towerTier);
      if (stats.towerTier > prevTier) {
        const tierName = stats.towerTier === 3 ? 'Royal Slowpoke Pagoda!' : 'Reinforced Plush Castle!';
        hud.showUnlockToast(`🏰 Tower Evolved: ${tierName}`, 'Your fortifications look amazing!');
      }
      checkMilestoneUnlocks();
      persistSaveData(save);
      audio.playUpgradeBuy();
      return true;
    },
    onBuyStarUpgrade: (id: StarUpgradeId) => {
      const def = STAR_UPGRADE_MAP[id];
      const cur = save.starUpgrades[id];
      if (cur >= def.maxLevel) return false;
      const cost = getStarUpgradeCost(id, cur);
      if (save.dreamStars < cost) return false;
      save.dreamStars -= cost;
      save.starUpgrades[id] = cur + 1;
      recomputeActiveStats();
      persistSaveData(save);
      audio.playUpgradeBuy();
      return true;
    },
    onPrestige: () => {
      const reward = computePrestigeReward(save.cycleBestWave, save.cycleMunchiesDefeated);
      if (reward <= 0) return false;
      save.dreamStars += reward;
      save.totalDreamStarsEarned += reward;
      save.prestigeCount += 1;
      save.berries = 0;
      save.cycleBestWave = 1;
      save.cycleMunchiesDefeated = 0;
      for (const def of UPGRADE_DEFS) {
        save.upgrades[def.id] = 0;
      }
      recomputeActiveStats();
      stage.setTowerTier(stats.towerTier);
      persistSaveData(save);
      audio.playTailRain();
      checkMilestoneUnlocks();
      return true;
    },
    onEquipAccessory: (id: AccessoryId) => {
      save.equippedAccessory = id;
      udon.setAccessory(id);
      persistSaveData(save);
      audio.playBerryPickup(3);
    },
    onStartNextRun: () => {
      workshop.close();
      startNewRun();
    },
    onResetSave: () => {
      save = clearSaveData();
      runPerks = {};
      recomputeActiveStats();
      unlockedAccessories.clear();
      unlockedAccessories.add('none');
      unlockedTrophies.clear();
      udon.setAccessory('none');
      stage.setTowerTier(1);
      audio.setMuted(save.muted);
      audio.setMusicEnabled(save.musicEnabled);
      workshop.refresh(save);
    },
  });

  function startNewRun(): void {
    mode = 'playing';
    runPerks = {};
    perkOfferedWaves.clear();
    recomputeActiveStats();
    towerHp = stats.towerMaxHp;
    runBerries = 0;
    runKaoyas = 0;
    runMunchies = 0;
    runHighestWave = stats.startWave;
    berryCombo = 0;
    damageLog.length = 0;

    hud.hidePerkPicker();
    stage.setTowerHealthRatio(1);
    stage.setTowerTier(stats.towerTier);
    stage.setThemeByWave(stats.startWave);
    stage.setWeather('clear');
    effects.clear();
    hud.clearFloatingLabels();
    combatSystem.resetForRun();
    enemySystem.startRun(stats.startWave, stats);
  }

  function endRun(retreated: boolean): void {
    if (mode === 'workshop') return;
    mode = 'workshop';
    pointerDown = false;
    hud.hidePerkPicker();
    stage.aimReticle.visible = false;
    stage.updateAimArc(aimPoint, stats.throwSpeedMult, false);

    const sweptBerries = effects.flushPendingBerries();
    if (sweptBerries > 0) {
      save.berries += sweptBerries;
      save.totalBerriesEarned += sweptBerries;
      runBerries += sweptBerries;
    }

    const prevBest = save.bestWave;
    const isNewBest = runHighestWave > prevBest;
    save.bestWave = Math.max(save.bestWave, runHighestWave);
    save.cycleBestWave = Math.max(save.cycleBestWave, runHighestWave);
    save.runsPlayed += 1;
    checkMilestoneUnlocks();
    persistSaveData(save);

    enemySystem.clear();
    combatSystem.resetForRun();
    if (!retreated) {
      audio.playRunEnd();
    }

    workshop.open(
      {
        waveReached: runHighestWave,
        isNewBest,
        berriesEarned: runBerries,
        kaoyasDefeated: runKaoyas,
        munchiesDefeated: runMunchies,
        retreated,
      },
      save,
    );
  }

  // ---- POINTER AIMING, ARC PREVIEW & HOTKEYS ----
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimPoint = new THREE.Vector3(2, 0, 0);
  let pointerDown = false;
  let hasAimPoint = false;

  function updateAimFromClient(clientX: number, clientY: number): void {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hit = raycaster.ray.intersectPlane(groundPlane, aimPoint);
    if (hit) {
      aimPoint.x = THREE.MathUtils.clamp(aimPoint.x, WORLD.TOWER_FRONT_X + 0.3, WORLD.SPAWN_X);
      aimPoint.z = THREE.MathUtils.clamp(aimPoint.z, WORLD.LANE_Z_MIN, WORLD.LANE_Z_MAX);
      stage.aimReticle.position.set(aimPoint.x, 0.06, aimPoint.z);
      hasAimPoint = true;
      const showAim = mode === 'playing';
      stage.aimReticle.visible = showAim;
      stage.updateAimArc(aimPoint, stats.throwSpeedMult, showAim);
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'playing') return;
    updateAimFromClient(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing') return;
    if (e.button !== 0) return;
    pointerDown = true;
    updateAimFromClient(e.clientX, e.clientY);
    if (hasAimPoint) {
      combatSystem.tryManualThrow(aimPoint, stats);
    }
  });

  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  canvas.addEventListener('pointerleave', () => {
    stage.aimReticle.visible = false;
    stage.updateAimArc(aimPoint, stats.throwSpeedMult, false);
  });

  window.addEventListener('keydown', (e) => {
    if (mode !== 'playing') return;
    if (e.code === 'Space') {
      e.preventDefault();
      combatSystem.triggerTailRain(stats);
    } else if (e.code === 'KeyF') {
      save.gameSpeed = save.gameSpeed === 1 ? 2 : 1;
      persistSaveData(save);
    } else if (e.code === 'KeyN') {
      enemySystem.forceNextWave(stats);
      audio.playTailThrow({ golden: true });
    }
  });

  startNewRun();
  loadingScreen.classList.add('fade-out');
  window.setTimeout(() => loadingScreen.remove(), 450);

  let lastTime = performance.now();
  let realElapsed = 0;

  function tick(now: number): void {
    requestAnimationFrame(tick);
    const rawDelta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    realElapsed += rawDelta;

    audio.updateMusic(rawDelta, mode === 'playing');

    const speedMult = mode === 'playing' ? save.gameSpeed : 1;
    const simDelta = mode === 'perk_pick' ? rawDelta * 0.15 : rawDelta * speedMult;
    simElapsed += simDelta;

    if (berryComboTimer > 0) {
      berryComboTimer -= rawDelta;
      if (berryComboTimer <= 0) berryCombo = 0;
    }

    if (mode === 'playing' && pointerDown && hasAimPoint) {
      combatSystem.tryManualThrow(aimPoint, stats);
    }

    stage.update(simDelta, simElapsed);
    if (mode === 'playing') {
      enemySystem.update(simDelta, simElapsed, stats, (x, z, range) =>
        combatSystem.hasTailNear(x, z, range),
      );
    }
    combatSystem.update(simDelta, simElapsed, stats, save.autoCastTailRain, mode === 'playing');
    effects.update(simDelta, (amount) => {
      save.berries += amount;
      save.totalBerriesEarned += amount;
      runBerries += amount;
      berryCombo++;
      berryComboTimer = 0.85;
      audio.playBerryPickup(berryCombo);
      hud.pulseBerries();
      checkMilestoneUnlocks();
      persistSaveData(save);
      if (workshop.isOpen()) workshop.refresh(save);
    });

    const dpsWindow = 3.0;
    while (damageLog.length > 0 && simElapsed - damageLog[0].time > dpsWindow) {
      damageLog.shift();
    }
    let windowDmg = 0;
    for (const d of damageLog) windowDmg += d.amount;
    const currentDps = windowDmg / dpsWindow;

    const shake = effects.getShakeOffset(realElapsed);
    camera.position.set(baseCamPos.x + shake.x, baseCamPos.y + shake.y, baseCamPos.z);
    camera.lookAt(baseCamLook);

    hud.update(rawDelta, camera, {
      berries: save.berries,
      runBerries,
      dreamStars: save.dreamStars,
      dps: currentDps,
      towerHp,
      towerMaxHp: stats.towerMaxHp,
      bestWave: Math.max(save.bestWave, runHighestWave),
      wave: enemySystem.getWaveSnapshot(),
      stats,
      activePerks: runPerks,
      tailRainRemaining: combatSystem.getTailRainRemaining(),
      tailRainRatio: combatSystem.getTailRainCooldownRatio(stats),
      autoCastTailRain: save.autoCastTailRain,
      gameSpeed: save.gameSpeed,
      muted: audio.isMuted(),
      musicEnabled: save.musicEnabled,
      isPlaying: mode === 'playing',
    });

    renderer.render(scene, camera);
  }

  requestAnimationFrame(tick);
}

bootstrap().catch((err) => {
  console.error('Failed to initialize Udon Tail Defense:', err);
  const status = document.querySelector('#loading-status');
  if (status) {
    status.textContent = 'Oops! Could not load plushie models. Check console for details.';
  }
});
