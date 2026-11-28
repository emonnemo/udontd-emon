import * as THREE from 'three';
import type { WeatherKind } from '../game/config';
import type { EnemyEntity, FloatingLabelStyle } from '../game/entities';
import type { WaveSnapshot } from '../game/enemySystem';
import { RUN_PERK_MAP, type PerkId, type RunPerkDef } from '../game/perks';
import type { PlayerStats } from '../game/stats';

export interface HudCallbacks {
  onRetreat: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleSpeed: () => void;
  onForceNextWave: () => void;
  onTriggerTailRain: () => void;
  onToggleAutoTailRain: () => void;
}

export interface HudStateInput {
  berries: number;
  runBerries: number;
  dreamStars: number;
  dps: number;
  towerHp: number;
  towerMaxHp: number;
  bestWave: number;
  wave: WaveSnapshot;
  stats: PlayerStats;
  activePerks: Partial<Record<PerkId, number>>;
  tailRainRemaining: number;
  tailRainRatio: number;
  autoCastTailRain: boolean;
  gameSpeed: 1 | 2;
  muted: boolean;
  musicEnabled: boolean;
  isPlaying: boolean;
}

interface FloatingLabelItem {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  age: number;
  maxAge: number;
  offsetY: number;
}

export interface HudController {
  spawnFloatingLabel: (worldPos: THREE.Vector3, text: string, style: FloatingLabelStyle) => void;
  showWaveBanner: (wave: number, isBoss: boolean, isTierStepUp?: boolean, bossTitle?: string) => void;
  showUnlockToast: (title: string, subtitle: string) => void;
  showPerkPicker: (perks: RunPerkDef[], onPick: (perk: RunPerkDef) => void) => void;
  hidePerkPicker: () => void;
  pulseBerries: () => void;
  clearFloatingLabels: () => void;
  update: (delta: number, camera: THREE.Camera, state: HudStateInput) => void;
}

const WEATHER_LABELS: Record<WeatherKind, string> = {
  clear: '',
  sakura: '🌸 Sakura Breeze (+25% 🍓)',
  rain: '🌧️ Cozy Rain (+15% Throw Vel)',
  snow: '❄️ Snow Flurry (-15% Enemy Spd)',
};

export function createHud(
  hudRoot: HTMLElement,
  floatingLayer: HTMLElement,
  callbacks: HudCallbacks,
): HudController {
  hudRoot.innerHTML = `
    <div class="hud-top">
      <div class="hud-left">
        <div class="pill tower-pill">
          <div class="pill-row">
            <span class="pill-label">🏰 Tower</span>
            <span id="hud-hp-text" class="pill-value">100 / 100</span>
          </div>
          <div class="bar-track hp-track">
            <div id="hud-hp-fill" class="bar-fill hp-fill"></div>
          </div>
        </div>
        <div id="hud-berry-pill" class="pill berry-pill">
          <span class="berry-icon">🍓</span>
          <div>
            <div id="hud-berries" class="berry-count">0</div>
            <div id="hud-run-berries" class="berry-sub">+0 this run</div>
          </div>
        </div>
        <div class="pill dps-pill">
          <div class="dps-val"><span id="hud-dps">0</span> <span class="dps-unit">DPS</span></div>
          <div id="hud-stars-sub" class="dps-sub hidden">⭐ 0 Stars</div>
        </div>
      </div>

      <div class="hud-center">
        <div class="wave-row">
          <div class="pill wave-pill">
            <div class="wave-main">
              <span id="hud-wave-title">Wave 1</span>
              <span id="hud-wave-rem" class="wave-rem">6 left</span>
            </div>
            <div id="hud-best-wave" class="wave-best">Best: Wave 1</div>
            <div id="hud-weather-badge" class="weather-badge hidden"></div>
          </div>
          <button
            id="btn-next-wave"
            class="next-wave-btn"
            title="Spawn all remaining enemies from this wave at once & start the next wave immediately [N]"
          >
            ⏭ Next Wave
          </button>
        </div>

        <div id="hud-boss-card" class="boss-card hidden">
          <div class="boss-header">
            <span id="hud-boss-name" class="boss-name">💙 MUNCHY BOSS</span>
            <span id="hud-boss-status" class="boss-status hungry">😋 Eating Tails!</span>
          </div>
          <div class="bar-track boss-hp-track">
            <div id="hud-boss-hp-fill" class="bar-fill boss-hp-fill"></div>
          </div>
          <div class="boss-belly-row">
            <span id="hud-boss-belly-label">Belly Fullness</span>
            <span id="hud-boss-belly-val">0 / 6</span>
          </div>
          <div class="bar-track boss-belly-track">
            <div id="hud-boss-belly-fill" class="bar-fill boss-belly-fill"></div>
          </div>
        </div>
      </div>

      <div class="hud-right">
        <button id="btn-speed" class="speed-btn" title="Toggle Game Speed [F]">▶ 1× Speed</button>
        <button id="btn-music" class="icon-btn" title="Toggle Music Box BGM">🎵</button>
        <button id="btn-mute" class="icon-btn" title="Toggle All Sound">🔊</button>
        <button id="btn-retreat" class="retreat-btn" title="End run and open Upgrade Workshop">
          🛠️ Workshop
        </button>
      </div>
    </div>

    <div id="wave-banner" class="wave-banner hidden">
      <div id="wave-banner-tag" class="wave-banner-tag">WAVE</div>
      <div id="wave-banner-text" class="wave-banner-text">Wave 1</div>
    </div>

    <div id="unlock-toast" class="unlock-toast hidden">
      <div id="unlock-toast-title" class="unlock-toast-title">Unlocked!</div>
      <div id="unlock-toast-sub" class="unlock-toast-sub">Check Workshop</div>
    </div>

    <div id="perk-overlay" class="perk-overlay hidden"></div>

    <div class="hud-bottom">
      <div id="active-perks-bar" class="active-perks-bar hidden"></div>
      <div id="tail-rain-wrap" class="tail-rain-wrap hidden">
        <button id="btn-tail-rain" class="skill-btn">
          <div id="tail-rain-cd-mask" class="skill-cd-mask"></div>
          <span class="skill-icon">🌧️</span>
          <span class="skill-info">
            <span class="skill-name">Tail Rain</span>
            <span id="tail-rain-status" class="skill-sub">Ready [Space]</span>
          </span>
        </button>
        <button id="btn-tail-rain-auto" class="auto-pill" title="Auto-cast Tail Rain when ready">
          Auto: OFF
        </button>
      </div>
      <div class="controls-hint">
        Click/hold lane to toss extra tails · [N] Next Wave · [F] 1×/2× Speed · [Space] Tail Rain
      </div>
    </div>
  `;

  const hpText = hudRoot.querySelector('#hud-hp-text') as HTMLElement;
  const hpFill = hudRoot.querySelector('#hud-hp-fill') as HTMLElement;
  const berryPill = hudRoot.querySelector('#hud-berry-pill') as HTMLElement;
  const berriesEl = hudRoot.querySelector('#hud-berries') as HTMLElement;
  const runBerriesEl = hudRoot.querySelector('#hud-run-berries') as HTMLElement;
  const dpsEl = hudRoot.querySelector('#hud-dps') as HTMLElement;
  const starsSub = hudRoot.querySelector('#hud-stars-sub') as HTMLElement;
  const waveTitle = hudRoot.querySelector('#hud-wave-title') as HTMLElement;
  const waveRem = hudRoot.querySelector('#hud-wave-rem') as HTMLElement;
  const bestWaveEl = hudRoot.querySelector('#hud-best-wave') as HTMLElement;
  const weatherBadge = hudRoot.querySelector('#hud-weather-badge') as HTMLElement;

  const bossCard = hudRoot.querySelector('#hud-boss-card') as HTMLElement;
  const bossNameEl = hudRoot.querySelector('#hud-boss-name') as HTMLElement;
  const bossStatus = hudRoot.querySelector('#hud-boss-status') as HTMLElement;
  const bossHpFill = hudRoot.querySelector('#hud-boss-hp-fill') as HTMLElement;
  const bossBellyLabel = hudRoot.querySelector('#hud-boss-belly-label') as HTMLElement;
  const bossBellyVal = hudRoot.querySelector('#hud-boss-belly-val') as HTMLElement;
  const bossBellyFill = hudRoot.querySelector('#hud-boss-belly-fill') as HTMLElement;

  const btnSpeed = hudRoot.querySelector('#btn-speed') as HTMLButtonElement;
  const btnMusic = hudRoot.querySelector('#btn-music') as HTMLButtonElement;
  const btnMute = hudRoot.querySelector('#btn-mute') as HTMLButtonElement;
  const btnRetreat = hudRoot.querySelector('#btn-retreat') as HTMLButtonElement;
  const btnNextWave = hudRoot.querySelector('#btn-next-wave') as HTMLButtonElement;

  const waveBanner = hudRoot.querySelector('#wave-banner') as HTMLElement;
  const waveBannerTag = hudRoot.querySelector('#wave-banner-tag') as HTMLElement;
  const waveBannerText = hudRoot.querySelector('#wave-banner-text') as HTMLElement;

  const unlockToast = hudRoot.querySelector('#unlock-toast') as HTMLElement;
  const unlockToastTitle = hudRoot.querySelector('#unlock-toast-title') as HTMLElement;
  const unlockToastSub = hudRoot.querySelector('#unlock-toast-sub') as HTMLElement;

  const perkOverlay = hudRoot.querySelector('#perk-overlay') as HTMLElement;
  const activePerksBar = hudRoot.querySelector('#active-perks-bar') as HTMLElement;

  const tailRainWrap = hudRoot.querySelector('#tail-rain-wrap') as HTMLElement;
  const btnTailRain = hudRoot.querySelector('#btn-tail-rain') as HTMLButtonElement;
  const tailRainCdMask = hudRoot.querySelector('#tail-rain-cd-mask') as HTMLElement;
  const tailRainStatus = hudRoot.querySelector('#tail-rain-status') as HTMLElement;
  const btnTailRainAuto = hudRoot.querySelector('#btn-tail-rain-auto') as HTMLButtonElement;

  btnSpeed.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onToggleSpeed();
  });
  btnMusic.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onToggleMusic();
  });
  btnMute.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onToggleMute();
  });
  btnRetreat.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onRetreat();
  });
  btnNextWave.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onForceNextWave();
  });
  btnTailRain.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onTriggerTailRain();
  });
  btnTailRainAuto.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onToggleAutoTailRain();
  });

  const labels: FloatingLabelItem[] = [];
  const projVec = new THREE.Vector3();
  let bannerTimer = 0;
  let toastTimer = 0;
  let berryPulseTimer = 0;
  let lastPerksKey = '';

  function updateBossUI(boss: EnemyEntity | null, napMult: number): void {
    if (!boss) {
      bossCard.classList.add('hidden');
      return;
    }
    bossCard.classList.remove('hidden');
    bossNameEl.textContent = boss.displayName.toUpperCase();
    const hpPct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
    bossHpFill.style.width = `${hpPct}%`;

    if (boss.isFullNap) {
      bossStatus.textContent = `💤 FOOD COMA! ${napMult.toFixed(2)}× DMG (${boss.napTimer.toFixed(1)}s)`;
      bossStatus.className = 'boss-status napping';
      bossBellyLabel.textContent = 'Nap Remaining';
      bossBellyVal.textContent = `${boss.napTimer.toFixed(1)}s`;
      const napPct = Math.max(0, Math.min(100, (boss.napTimer / Math.max(0.1, boss.napDuration)) * 100));
      bossBellyFill.style.width = `${napPct}%`;
      bossBellyFill.classList.add('napping');
    } else {
      bossStatus.textContent = '😋 Hungry — Eats Nearby Tails!';
      bossStatus.className = 'boss-status hungry';
      bossBellyLabel.textContent = 'Belly Fullness';
      bossBellyVal.textContent = `${boss.fullness.toFixed(1)} / ${boss.maxFullness}`;
      const bellyPct = Math.max(0, Math.min(100, (boss.fullness / Math.max(1, boss.maxFullness)) * 100));
      bossBellyFill.style.width = `${bellyPct}%`;
      bossBellyFill.classList.remove('napping');
    }
  }

  return {
    spawnFloatingLabel(worldPos, text, style) {
      if (labels.length > 36) {
        const oldest = labels.shift();
        oldest?.el.remove();
      }
      const el = document.createElement('div');
      el.className = `float-label float-${style}`;
      el.textContent = text;
      floatingLayer.appendChild(el);
      labels.push({
        el,
        worldPos: worldPos.clone(),
        age: 0,
        maxAge: style === 'full' || style === 'crit' ? 1.15 : 0.82,
        offsetY: 0,
      });
    },

    showWaveBanner(wave, isBoss, isTierStepUp = false, bossTitle) {
      waveBannerTag.textContent = isBoss
        ? '⚠️ BOSS WAVE'
        : isTierStepUp
          ? '⚡ ENEMIES FASTER & TOUGHER!'
          : 'WAVE INCOMING';
      waveBannerText.textContent = isBoss
        ? `Wave ${wave} — ${bossTitle ?? 'Munchy'} Approaches!`
        : `Wave ${wave}`;
      waveBanner.classList.toggle('boss', isBoss);
      waveBanner.classList.remove('hidden');
      bannerTimer = isBoss ? 2.6 : isTierStepUp ? 2.2 : 1.7;
    },

    showUnlockToast(title, subtitle) {
      unlockToastTitle.textContent = title;
      unlockToastSub.textContent = subtitle;
      unlockToast.classList.remove('hidden');
      toastTimer = 3.2;
    },

    showPerkPicker(perks, onPick) {
      const cardsHtml = perks
        .map(
          (p, idx) => `
          <button class="perk-card rarity-${p.rarity}" data-perk-idx="${idx}">
            <div class="perk-rarity">${p.rarity.toUpperCase()}</div>
            <div class="perk-icon">${p.icon}</div>
            <div class="perk-name">${p.name}</div>
            <p class="perk-desc">${p.description}</p>
            <div class="perk-pick-cta">Pick Perk</div>
          </button>
        `,
        )
        .join('');

      perkOverlay.innerHTML = `
        <div class="perk-modal">
          <div class="perk-kicker">✨ WAVE CLEAR BONUS</div>
          <h3>Choose a Run Power-Up!</h3>
          <div class="perk-cards-row">${cardsHtml}</div>
        </div>
      `;
      perkOverlay.classList.remove('hidden');

      perkOverlay.querySelectorAll<HTMLButtonElement>('[data-perk-idx]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.dataset.perkIdx);
          const picked = perks[idx];
          perkOverlay.classList.add('hidden');
          perkOverlay.innerHTML = '';
          if (picked) onPick(picked);
        });
      });
    },

    hidePerkPicker() {
      perkOverlay.classList.add('hidden');
      perkOverlay.innerHTML = '';
    },

    pulseBerries() {
      berryPulseTimer = 0.22;
      berryPill.classList.add('pulse');
    },

    clearFloatingLabels() {
      for (const item of labels) item.el.remove();
      labels.length = 0;
    },

    update(delta, camera, state) {
      if (bannerTimer > 0) {
        bannerTimer -= delta;
        if (bannerTimer <= 0) waveBanner.classList.add('hidden');
      }
      if (toastTimer > 0) {
        toastTimer -= delta;
        if (toastTimer <= 0) unlockToast.classList.add('hidden');
      }
      if (berryPulseTimer > 0) {
        berryPulseTimer -= delta;
        if (berryPulseTimer <= 0) berryPill.classList.remove('pulse');
      }

      const hpRatio = Math.max(0, Math.min(1, state.towerHp / Math.max(1, state.towerMaxHp)));
      hpText.textContent = `${Math.ceil(state.towerHp)} / ${state.towerMaxHp}`;
      hpFill.style.width = `${hpRatio * 100}%`;
      hpFill.classList.toggle('low', hpRatio < 0.3);

      berriesEl.textContent = state.berries.toLocaleString();
      runBerriesEl.textContent = `+${state.runBerries.toLocaleString()} this run`;

      dpsEl.textContent = Math.round(state.dps).toLocaleString();
      if (state.dreamStars > 0) {
        starsSub.classList.remove('hidden');
        starsSub.textContent = `⭐ ${state.dreamStars} Stars`;
      } else {
        starsSub.classList.add('hidden');
      }

      waveTitle.textContent = `Wave ${state.wave.wave}`;
      waveRem.textContent = `${state.wave.enemiesRemaining} left`;
      bestWaveEl.textContent = `Best: Wave ${state.bestWave}`;

      const wLabel = WEATHER_LABELS[state.wave.weather];
      if (wLabel) {
        weatherBadge.textContent = wLabel;
        weatherBadge.className = `weather-badge weather-${state.wave.weather}`;
      } else {
        weatherBadge.className = 'weather-badge hidden';
      }

      btnSpeed.textContent = state.gameSpeed === 2 ? '⏩ 2× Speed' : '▶ 1× Speed';
      btnSpeed.classList.toggle('fast', state.gameSpeed === 2);
      btnMusic.textContent = state.musicEnabled && !state.muted ? '🎵' : '🎶';
      btnMusic.classList.toggle('muted-music', !state.musicEnabled || state.muted);
      btnMute.textContent = state.muted ? '🔇' : '🔊';
      btnRetreat.disabled = !state.isPlaying;
      btnNextWave.disabled = !state.isPlaying;
      btnNextWave.textContent = `⏭ Wave ${state.wave.wave + 1}`;

      updateBossUI(state.wave.activeBoss, state.stats.munchyNapDamageMult);

      // Active run perk chips
      const perkEntries = Object.entries(state.activePerks).filter(([, v]) => (v ?? 0) > 0) as [
        PerkId,
        number,
      ][];
      const key = perkEntries.map(([k, v]) => `${k}:${v}`).join(',');
      if (key !== lastPerksKey) {
        lastPerksKey = key;
        if (perkEntries.length === 0) {
          activePerksBar.classList.add('hidden');
          activePerksBar.innerHTML = '';
        } else {
          activePerksBar.classList.remove('hidden');
          activePerksBar.innerHTML = perkEntries
            .map(([id, cnt]) => {
              const def = RUN_PERK_MAP[id];
              return `<span class="perk-chip" title="${def.name}: ${def.description}">${def.icon} ${def.name}${cnt > 1 ? ` ×${cnt}` : ''}</span>`;
            })
            .join('');
        }
      }

      if (state.stats.tailRainLevel > 0) {
        tailRainWrap.classList.remove('hidden');
        const ready = state.tailRainRemaining <= 0.05;
        btnTailRain.disabled = !ready || !state.isPlaying;
        btnTailRain.classList.toggle('ready', ready && state.isPlaying);
        tailRainCdMask.style.height = `${state.tailRainRatio * 100}%`;
        tailRainStatus.textContent = ready ? 'Ready [Space]' : `${state.tailRainRemaining.toFixed(1)}s`;
        btnTailRainAuto.textContent = `Auto: ${state.autoCastTailRain ? 'ON' : 'OFF'}`;
        btnTailRainAuto.classList.toggle('active', state.autoCastTailRain);
      } else {
        tailRainWrap.classList.add('hidden');
      }

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      for (let i = labels.length - 1; i >= 0; i--) {
        const item = labels[i];
        item.age += delta;
        if (item.age >= item.maxAge) {
          item.el.remove();
          labels.splice(i, 1);
          continue;
        }
        item.offsetY += delta * 46;
        projVec.copy(item.worldPos).project(camera);
        const sx = (projVec.x * 0.5 + 0.5) * vw;
        const sy = (-projVec.y * 0.5 + 0.5) * vh - item.offsetY;
        const t = item.age / item.maxAge;
        const opacity = t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
        item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(1 + Math.sin(Math.min(1, t * 4) * Math.PI) * 0.14).toFixed(2)})`;
        item.el.style.opacity = opacity.toFixed(2);
      }
    },
  };
}
