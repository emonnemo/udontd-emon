import {
  ACCESSORY_DEFS,
  BESTIARY_DEFS,
  STAR_UPGRADE_DEFS,
  TROPHY_DEFS,
  UPGRADE_DEFS,
  computePrestigeReward,
  getStarUpgradeCost,
  getUpgradeCost,
  type AccessoryId,
  type StarUpgradeId,
  type UpgradeCategory,
  type UpgradeId,
} from '../game/config';
import type { SaveData } from '../game/saveState';

export interface RunSummary {
  waveReached: number;
  isNewBest: boolean;
  berriesEarned: number;
  kaoyasDefeated: number;
  munchiesDefeated: number;
  retreated: boolean;
}

export interface WorkshopCallbacks {
  onBuyUpgrade: (id: UpgradeId) => boolean;
  onBuyStarUpgrade: (id: StarUpgradeId) => boolean;
  onPrestige: () => boolean;
  onEquipAccessory: (id: AccessoryId) => void;
  onStartNextRun: () => void;
  onResetSave: () => void;
}

export interface WorkshopController {
  open: (summary: RunSummary, save: SaveData) => void;
  refresh: (save: SaveData) => void;
  close: () => void;
  isOpen: () => boolean;
}

type WorkshopTab = UpgradeCategory | 'stars' | 'wardrobe' | 'book';

export function createWorkshop(
  modalRoot: HTMLElement,
  callbacks: WorkshopCallbacks,
): WorkshopController {
  let openFlag = false;
  let activeTab: WorkshopTab = 'core';
  let latestSummary: RunSummary | null = null;
  let confirmReset = false;
  let confirmPrestige = false;

  function countAffordable(save: SaveData, cat: UpgradeCategory): number {
    let count = 0;
    for (const def of UPGRADE_DEFS) {
      if (def.category !== cat) continue;
      const lvl = save.upgrades[def.id];
      if (lvl < def.maxLevel && save.berries >= getUpgradeCost(def.id, lvl)) {
        count++;
      }
    }
    return count;
  }

  function countAffordableStars(save: SaveData): number {
    let count = 0;
    for (const def of STAR_UPGRADE_DEFS) {
      const lvl = save.starUpgrades[def.id];
      if (lvl < def.maxLevel && save.dreamStars >= getStarUpgradeCost(def.id, lvl)) {
        count++;
      }
    }
    return count;
  }

  function renderUpgradeCards(save: SaveData, cat: UpgradeCategory): string {
    return UPGRADE_DEFS.filter((d) => d.category === cat)
      .map((def) => {
        const lvl = save.upgrades[def.id];
        const isMax = lvl >= def.maxLevel;
        const cost = isMax ? 0 : getUpgradeCost(def.id, lvl);
        const canAfford = !isMax && save.berries >= cost;
        const currentStr = def.formatValue(lvl);
        const nextStr = isMax ? 'MAXED' : def.formatValue(lvl + 1);

        return `
          <div class="upgrade-card ${canAfford ? 'affordable' : ''} ${isMax ? 'maxed' : ''}">
            <div class="upgrade-top">
              <div class="upgrade-icon">${def.icon}</div>
              <div class="upgrade-meta">
                <div class="upgrade-title-row">
                  <span class="upgrade-name">${def.name}</span>
                  <span class="upgrade-lvl">Lv ${lvl}/${def.maxLevel}</span>
                </div>
                <div class="upgrade-tagline">${def.tagline}</div>
              </div>
            </div>
            <p class="upgrade-desc">${def.description}</p>
            <div class="upgrade-footer">
              <div class="upgrade-stat">
                <span class="stat-now">${currentStr}</span>
                ${isMax ? '' : `<span class="stat-arrow">→</span><span class="stat-next">${nextStr}</span>`}
              </div>
              <button
                class="buy-btn ${canAfford ? 'ready' : ''}"
                data-upgrade-id="${def.id}"
                ${canAfford ? '' : 'disabled'}
              >
                ${isMax ? '✨ MAX' : `🍓 ${cost.toLocaleString()}`}
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderStarsTab(save: SaveData): string {
    const reward = computePrestigeReward(save.cycleBestWave, save.cycleMunchiesDefeated);
    const canPrestige = reward > 0;

    const starCards = STAR_UPGRADE_DEFS.map((def) => {
      const lvl = save.starUpgrades[def.id];
      const isMax = lvl >= def.maxLevel;
      const cost = isMax ? 0 : getStarUpgradeCost(def.id, lvl);
      const canAfford = !isMax && save.dreamStars >= cost;
      const currentStr = def.formatValue(lvl);
      const nextStr = isMax ? 'MAXED' : def.formatValue(lvl + 1);

      return `
        <div class="upgrade-card star-card ${canAfford ? 'affordable' : ''} ${isMax ? 'maxed' : ''}">
          <div class="upgrade-top">
            <div class="upgrade-icon star-icon">${def.icon}</div>
            <div class="upgrade-meta">
              <div class="upgrade-title-row">
                <span class="upgrade-name">${def.name}</span>
                <span class="upgrade-lvl star-lvl">Lv ${lvl}/${def.maxLevel}</span>
              </div>
              <div class="upgrade-tagline">${def.tagline}</div>
            </div>
          </div>
          <p class="upgrade-desc">${def.description}</p>
          <div class="upgrade-footer">
            <div class="upgrade-stat">
              <span class="stat-now">${currentStr}</span>
              ${isMax ? '' : `<span class="stat-arrow">→</span><span class="stat-next">${nextStr}</span>`}
            </div>
            <button
              class="buy-btn star-buy ${canAfford ? 'ready' : ''}"
              data-star-upgrade-id="${def.id}"
              ${canAfford ? '' : 'disabled'}
            >
              ${isMax ? '✨ MAX' : `⭐ ${cost.toLocaleString()}`}
            </button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="prestige-banner">
        <div class="prestige-info">
          <div class="prestige-title">💤 Cozy Nap Prestige (Cycle Best: Wave ${save.cycleBestWave})</div>
          <p class="prestige-desc">
            ${
              canPrestige
                ? `Reset Berries & Core/Unique levels to claim <strong>+${reward} Dream Stars ⭐</strong>! Keeps Best Wave, Bestiary, Trophies, Wardrobe & Dream Star perks.`
                : 'Reach <strong>Wave 5</strong> in this prestige cycle to unlock Cozy Nap Prestige and earn permanent Dream Stars ⭐!'
            }
          </p>
        </div>
        <button id="btn-prestige" class="prestige-btn ${canPrestige ? 'ready' : ''}" ${canPrestige ? '' : 'disabled'}>
          ${
            !canPrestige
              ? 'Reach Wave 5'
              : confirmPrestige
                ? `⭐ Confirm Nap (+${reward})`
                : `💤 Nap for +${reward} ⭐`
          }
        </button>
      </div>
      <div class="upgrade-grid">
        ${starCards}
      </div>
    `;
  }

  function renderWardrobeTab(save: SaveData): string {
    const cards = ACCESSORY_DEFS.map((acc) => {
      const unlocked = acc.isUnlocked(save);
      const equipped = save.equippedAccessory === acc.id;
      return `
        <div class="wardrobe-card ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}">
          <div class="wardrobe-icon">${acc.icon}</div>
          <div class="wardrobe-name">${acc.name}</div>
          <div class="wardrobe-hint">${unlocked ? 'Unlocked ✨' : `🔒 ${acc.unlockHint}`}</div>
          <button
            class="equip-btn ${equipped ? 'active' : ''}"
            data-accessory-id="${acc.id}"
            ${unlocked ? '' : 'disabled'}
          >
            ${equipped ? '✓ Equipped' : unlocked ? 'Wear Hat' : 'Locked'}
          </button>
        </div>
      `;
    }).join('');

    return `<div class="wardrobe-grid">${cards}</div>`;
  }

  function renderBookTab(save: SaveData): string {
    const metrics = {
      totalKaoyasDefeated: save.totalKaoyasDefeated,
      totalMunchiesDefeated: save.totalMunchiesDefeated,
      totalMunchyNaps: save.totalMunchyNaps,
      prestigeCount: save.prestigeCount,
      towerHpLevel: save.upgrades.towerHp,
      bestiaryKills: save.bestiaryKills,
    };

    const unlockedTrophies = TROPHY_DEFS.filter((t) => t.isUnlocked(metrics)).length;
    const trophyCards = TROPHY_DEFS.map((t) => {
      const done = t.isUnlocked(metrics);
      return `
        <div class="trophy-card ${done ? 'unlocked' : 'locked'}">
          <div class="trophy-icon">${done ? t.icon : '🔒'}</div>
          <div class="trophy-body">
            <div class="trophy-name">${t.name}</div>
            <div class="trophy-goal">${t.goal}</div>
            <div class="trophy-bonus">${done ? `✓ Active: ${t.bonusText}` : `Reward: ${t.bonusText}`}</div>
          </div>
        </div>
      `;
    }).join('');

    const bestiaryCards = BESTIARY_DEFS.map((b) => {
      const kills = save.bestiaryKills[b.id] ?? 0;
      const seen = kills > 0;
      return `
        <div class="bestiary-card ${seen ? 'seen' : 'unseen'}">
          <div class="bestiary-top">
            <span class="bestiary-icon">${seen ? b.icon : '❓'}</span>
            <div>
              <div class="bestiary-name">${seen ? b.name : '???'}</div>
              <div class="bestiary-role">${b.role}</div>
            </div>
            <span class="bestiary-kills">${kills} bonked</span>
          </div>
          <p class="bestiary-bio">${seen ? b.bio : 'Encounter and defeat this plushie in battle to unlock its entry!'}</p>
          ${seen ? `<div class="bestiary-tip">💡 ${b.tip}</div>` : ''}
        </div>
      `;
    }).join('');

    return `
      <div class="book-scroll">
        <div class="book-section-title">🏆 Trophy Achievements (${unlockedTrophies}/${TROPHY_DEFS.length}) — Permanent Passive Bonuses</div>
        <div class="trophy-grid">${trophyCards}</div>
        <div class="book-section-title">📖 Plushie Bestiary</div>
        <div class="bestiary-grid">${bestiaryCards}</div>
      </div>
    `;
  }

  function render(save: SaveData): void {
    if (!openFlag) {
      modalRoot.innerHTML = '';
      return;
    }

    const s = latestSummary;
    const coreAvail = countAffordable(save, 'core');
    const uniqueAvail = countAffordable(save, 'unique');
    const starAvail = countAffordableStars(save);
    const prestigeReady = computePrestigeReward(save.cycleBestWave, save.cycleMunchiesDefeated) > 0;

    let bodyHtml = '';
    if (activeTab === 'core' || activeTab === 'unique') {
      bodyHtml = `<div class="upgrade-grid">${renderUpgradeCards(save, activeTab)}</div>`;
    } else if (activeTab === 'stars') {
      bodyHtml = renderStarsTab(save);
    } else if (activeTab === 'wardrobe') {
      bodyHtml = renderWardrobeTab(save);
    } else {
      bodyHtml = renderBookTab(save);
    }

    modalRoot.innerHTML = `
      <div class="workshop-backdrop">
        <div class="workshop-panel">
          <div class="workshop-header">
            <div>
              <div class="workshop-kicker">
                ${s?.retreated ? '⛺ Retreated Safely to Base' : '🏰 Tower Took a Nap!'}
                ${s?.isNewBest ? '<span class="new-best-badge">🏆 NEW BEST!</span>' : ''}
              </div>
              <h2>Udon's Tail Workshop</h2>
            </div>
            <div class="wallet-group">
              <div class="workshop-wallet">
                <span class="wallet-icon">🍓</span>
                <div>
                  <div class="wallet-val">${save.berries.toLocaleString()}</div>
                  <div class="wallet-label">Berries</div>
                </div>
              </div>
              <div class="workshop-wallet star-wallet">
                <span class="wallet-icon">⭐</span>
                <div>
                  <div class="wallet-val">${save.dreamStars.toLocaleString()}</div>
                  <div class="wallet-label">Dream Stars</div>
                </div>
              </div>
            </div>
          </div>

          ${
            s
              ? `
            <div class="run-recap">
              <div class="recap-item">
                <span class="recap-label">Wave Reached</span>
                <span class="recap-val">Wave ${s.waveReached}</span>
              </div>
              <div class="recap-item">
                <span class="recap-label">Berries Earned</span>
                <span class="recap-val highlight">+${s.berriesEarned.toLocaleString()} 🍓</span>
              </div>
              <div class="recap-item">
                <span class="recap-label">Kaoyas Bonked</span>
                <span class="recap-val">${s.kaoyasDefeated}</span>
              </div>
              <div class="recap-item">
                <span class="recap-label">Munchies Defeated</span>
                <span class="recap-val">${s.munchiesDefeated}</span>
              </div>
            </div>
          `
              : ''
          }

          <div class="workshop-tabs">
            <button class="tab-btn ${activeTab === 'core' ? 'active' : ''}" data-tab="core">
              ⚔️ Core ${coreAvail > 0 ? `<span class="tab-badge">${coreAvail}</span>` : ''}
            </button>
            <button class="tab-btn ${activeTab === 'unique' ? 'active' : ''}" data-tab="unique">
              ✨ Unique ${uniqueAvail > 0 ? `<span class="tab-badge">${uniqueAvail}</span>` : ''}
            </button>
            <button class="tab-btn ${activeTab === 'stars' ? 'active' : ''}" data-tab="stars">
              ⭐ Stars ${starAvail > 0 || prestigeReady ? `<span class="tab-badge star-badge">${starAvail > 0 ? starAvail : '!'}</span>` : ''}
            </button>
            <button class="tab-btn ${activeTab === 'wardrobe' ? 'active' : ''}" data-tab="wardrobe">
              👒 Hats
            </button>
            <button class="tab-btn ${activeTab === 'book' ? 'active' : ''}" data-tab="book">
              📖 Book
            </button>
          </div>

          ${bodyHtml}

          <div class="workshop-actions">
            <button id="btn-reset-save" class="reset-btn">
              ${confirmReset ? '⚠️ Click Again to Confirm Reset' : 'Reset Progress'}
            </button>
            <button id="btn-next-run" class="start-run-btn">
              🌸 Defend Again (Run #${save.runsPlayed + 1})
            </button>
          </div>
        </div>
      </div>
    `;

    modalRoot.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.tab as WorkshopTab;
        confirmReset = false;
        confirmPrestige = false;
        render(save);
      });
    });

    modalRoot.querySelectorAll<HTMLButtonElement>('[data-upgrade-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.upgradeId as UpgradeId;
        confirmReset = false;
        if (callbacks.onBuyUpgrade(id)) render(save);
      });
    });

    modalRoot.querySelectorAll<HTMLButtonElement>('[data-star-upgrade-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.starUpgradeId as StarUpgradeId;
        confirmReset = false;
        if (callbacks.onBuyStarUpgrade(id)) render(save);
      });
    });

    const prestigeBtn = modalRoot.querySelector('#btn-prestige') as HTMLButtonElement | null;
    prestigeBtn?.addEventListener('click', () => {
      if (!confirmPrestige) {
        confirmPrestige = true;
        render(save);
      } else {
        confirmPrestige = false;
        if (callbacks.onPrestige()) render(save);
      }
    });

    modalRoot.querySelectorAll<HTMLButtonElement>('[data-accessory-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.accessoryId as AccessoryId;
        callbacks.onEquipAccessory(id);
        render(save);
      });
    });

    const nextBtn = modalRoot.querySelector('#btn-next-run') as HTMLButtonElement | null;
    nextBtn?.addEventListener('click', () => {
      confirmReset = false;
      confirmPrestige = false;
      callbacks.onStartNextRun();
    });

    const resetBtn = modalRoot.querySelector('#btn-reset-save') as HTMLButtonElement | null;
    resetBtn?.addEventListener('click', () => {
      if (!confirmReset) {
        confirmReset = true;
        render(save);
      } else {
        confirmReset = false;
        callbacks.onResetSave();
      }
    });
  }

  return {
    open(summary, save) {
      openFlag = true;
      latestSummary = summary;
      confirmReset = false;
      confirmPrestige = false;
      render(save);
    },
    refresh(save) {
      if (openFlag) render(save);
    },
    close() {
      openFlag = false;
      confirmReset = false;
      confirmPrestige = false;
      modalRoot.innerHTML = '';
    },
    isOpen: () => openFlag,
  };
}
