# Udon's Tail Defense (`udontd-emon`)

A cozy 2.5D Three.js run-based incremental tower defense starring **Udon** (Slowpoke), **Kaoya** (Psyduck), and **Munchy** (Munchlax) using custom Blender-generated `.glb` plushie models.

## Gameplay
- **Defend Udon's Watchtower:** Udon perches atop the left watchtower and automatically launches regrowing Slowpoke tails at approaching waves. Click or hold anywhere on the lane to lob extra aimed tails along the dotted parabolic arc!
- **Confused Kaoya Variants:** Classic Kaoya (randomly clutches his head and waddles backward), **Zoomie Kaoya** (fast headband runner), **Tank Kaoya** (steel bucket helmet bruiser), **Psychic Kaoya** (charges ranged psychic orbs — bonk to interrupt!), and rare **Golden Piñata Kaoya** berry jackpots.
- **Munchy Boss Battles (Every 5 Waves):** Cycles through **Classic**, **Gourmet**, **Hangry**, and **Royal King Munchy**. Hungry Munchy opens wide whenever tails fly near him and eats them until his **Belly Fullness** hits 100%, triggering a **Food Coma Nap** where he stops advancing and takes massive bonus damage.
- **Run-Based Incremental Loop:**
  - **6 Core Upgrades** (including **Cushion Fortifications**, which visually evolves Udon's tower into a Plush Castle at Lv 3 and a Royal Slowpoke Pagoda at Lv 7).
  - **6 Unique Tail Upgrades:** Sweet Sap Tip, Bouncy Plush Tail, Boomerang Tail, Spicy Berry Tail, Golden Tail, and Tail Rain (`Space` + optional Auto-cast).
  - **In-Run Roguelite Perks:** Pick 1 of 3 stackable run power-ups on milestone & boss waves.
  - **Cozy Nap Prestige (`⭐ Dream Stars`):** Reset berries & run upgrades at Wave 5+ for permanent global multipliers and wave skips.
  - **Wardrobe, Bestiary, Trophies & Weather:** Unlock 5 hats/accessories for Udon, track enemies in the Plushie Bestiary, earn passive Trophy buffs, enjoy dynamic Sakura/Rain/Snow weather, and toggle the procedural Music-Box lullaby.

## Controls
| Action | Control |
| --- | --- |
| Aim & throw extra tails | Left-click / hold on lane |
| Trigger Tail Rain | `Space` (or HUD button) |
| Rush next wave early | `N` (or `⏭ Wave X+1` button) |
| Toggle `1× / 2×` game speed | `F` (or Speed button) |

## Quick Start
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
```
The self-contained static bundle is emitted to `dist/` (configured with `base: './'`).

## Deploy with Docker (Ubuntu Server)
```bash
git clone https://github.com/emonnemo/udontd-emon.git
cd udontd-emon
docker compose up -d --build
```
The game will be served via Nginx on port `8080` by default (`http://<your-server-ip>:8080`). To use a different port (e.g. `3000`):
```bash
PORT=3000 docker compose up -d --build
```
To update later:
```bash
git pull && docker compose up -d --build
```
