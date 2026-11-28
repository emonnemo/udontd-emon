import * as THREE from 'three';
import { WORLD, type WeatherKind } from '../game/config';

export type SkyTheme = 'morning' | 'sunset' | 'starlight';

interface SkyPalette {
  top: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiInt: number;
  sunColor: THREE.Color;
  sunInt: number;
  cloudColor: THREE.Color;
  starOpacity: number;
}

const SKY_PALETTES: Record<SkyTheme, SkyPalette> = {
  morning: {
    top: new THREE.Color(0x6ec3f7),
    mid: new THREE.Color(0xbce7ff),
    horizon: new THREE.Color(0xfff1d6),
    fog: new THREE.Color(0xdff1fa),
    hemiSky: new THREE.Color(0xd9f2ff),
    hemiGround: new THREE.Color(0x88cd6a),
    hemiInt: 1.2,
    sunColor: new THREE.Color(0xfff4dd),
    sunInt: 1.85,
    cloudColor: new THREE.Color(0xfffdf8),
    starOpacity: 0,
  },
  sunset: {
    top: new THREE.Color(0x5264a8),
    mid: new THREE.Color(0xee9586),
    horizon: new THREE.Color(0xffcf8b),
    fog: new THREE.Color(0xf6c9a5),
    hemiSky: new THREE.Color(0xffcda3),
    hemiGround: new THREE.Color(0x74804e),
    hemiInt: 0.98,
    sunColor: new THREE.Color(0xffb26b),
    sunInt: 1.9,
    cloudColor: new THREE.Color(0xffe1c4),
    starOpacity: 0.25,
  },
  starlight: {
    top: new THREE.Color(0x162246),
    mid: new THREE.Color(0x283e72),
    horizon: new THREE.Color(0x4a5e8f),
    fog: new THREE.Color(0x314570),
    hemiSky: new THREE.Color(0x8db4f5),
    hemiGround: new THREE.Color(0x335348),
    hemiInt: 0.84,
    sunColor: new THREE.Color(0xc5dcff),
    sunInt: 1.15,
    cloudColor: new THREE.Color(0x7e94bc),
    starOpacity: 0.92,
  },
};

export interface StageRig {
  towerGroup: THREE.Group;
  aimReticle: THREE.Mesh;
  setThemeByWave: (wave: number) => void;
  setWeather: (weather: WeatherKind) => void;
  setTowerHealthRatio: (ratio: number) => void;
  setTowerTier: (tier: 1 | 2 | 3) => void;
  triggerTowerHitShake: () => void;
  updateAimArc: (target: THREE.Vector3, speedMult: number, visible: boolean) => void;
  update: (delta: number, elapsed: number) => void;
}

function createSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: {
    topColor: { value: THREE.Color };
    midColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
  };
} {
  const uniforms = {
    topColor: { value: SKY_PALETTES.morning.top.clone() },
    midColor: { value: SKY_PALETTES.morning.mid.clone() },
    horizonColor: { value: SKY_PALETTES.morning.horizon.clone() },
  };
  const geo = new THREE.SphereGeometry(110, 28, 18);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
        col = mix(col, topColor, smoothstep(0.20, 0.78, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), uniforms };
}

function buildWatchtower(): {
  group: THREE.Group;
  flagMesh: THREE.Mesh;
  wallMat: THREE.MeshStandardMaterial;
  lanternLight: THREE.PointLight;
  tier2Group: THREE.Group;
  tier3Group: THREE.Group;
  pagodaCrystal: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(WORLD.TOWER_X, WORLD.GROUND_Y, 0);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe9dfd0, roughness: 0.92 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc9a882, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c6e46, roughness: 0.86 });
  const roofAccentMat = new THREE.MeshStandardMaterial({ color: 0xe59fad, roughness: 0.82 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd15c,
    metalness: 0.55,
    roughness: 0.3,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x6f4b2f, roughness: 0.9 });

  // ---- TIER 1 BASE WATCHTOWER ----
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 4.2), trimMat);
  plinth.position.set(0, 0.225, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.82, 3.65, 12), stoneMat);
  body.position.set(0, 2.25, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  for (const y of [1.2, 2.75]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.76, 0.2, 12), woodMat);
    band.position.set(0, y, 0);
    band.castShadow = true;
    group.add(band);
  }

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.92), doorMat);
  door.position.set(1.68, 1.0, 0);
  door.castShadow = true;
  group.add(door);

  const doorArch = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.24, 14), doorMat);
  doorArch.rotation.z = Math.PI / 2;
  doorArch.position.set(1.68, 1.66, 0);
  group.add(doorArch);

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.9, 0.36, 16), woodMat);
  deck.position.set(0.15, 4.0, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.16, 16), roofAccentMat);
  cushion.position.set(0.35, 4.18, 0);
  cushion.receiveShadow = true;
  group.add(cushion);

  const merlonCount = 10;
  for (let i = 0; i < merlonCount; i++) {
    const angle = (i / merlonCount) * Math.PI * 2;
    if (Math.cos(angle) > 0.65 && Math.abs(Math.sin(angle)) < 0.65) continue;
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.42), stoneMat);
    merlon.position.set(0.15 + Math.cos(angle) * 1.92, 4.44, Math.sin(angle) * 1.92);
    merlon.rotation.y = -angle;
    merlon.castShadow = true;
    group.add(merlon);
  }

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 3.1, 8), woodMat);
  pole.position.set(-1.35, 5.55, -0.95);
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), goldMat);
  finial.position.set(-1.35, 7.12, -0.95);
  group.add(finial);

  const flagGeo = new THREE.PlaneGeometry(1.35, 0.72, 6, 2);
  flagGeo.translate(0.675, 0, 0);
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xf48fb1,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(-1.35, 6.62, -0.95);
  group.add(flagMesh);

  const lanternBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xffb74d,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  );
  lanternBody.position.set(1.9, 3.45, 0.8);
  group.add(lanternBody);

  const lanternLight = new THREE.PointLight(0xffcb78, 0.6, 10);
  lanternLight.position.set(2.1, 3.45, 0.9);
  group.add(lanternLight);

  // ---- TIER 2 EVOLUTION: REINFORCED PLUSH CASTLE (towerHp Lv 3+) ----
  const tier2Group = new THREE.Group();
  tier2Group.visible = false;
  group.add(tier2Group);

  // Gold filigree castle rings & sturdy stone buttresses
  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.09, 8, 24), goldMat);
  goldRing.rotation.x = Math.PI / 2;
  goldRing.position.set(0.15, 3.88, 0);
  tier2Group.add(goldRing);

  for (const side of [-1, 1]) {
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.5, 0.55), stoneMat);
    buttress.position.set(0.95, 1.35, side * 1.65);
    buttress.rotation.z = 0.14;
    buttress.castShadow = true;
    tier2Group.add(buttress);

    // Side plush banner hanging down
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 1.65, 0.58),
      new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.78 }),
    );
    banner.position.set(1.62, 2.6, side * 1.15);
    tier2Group.add(banner);
  }

  // Front Slowpoke crest shield above door
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.14, 16), goldMat);
  shield.rotation.z = Math.PI / 2;
  shield.position.set(1.75, 2.85, 0);
  const shieldGem = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xf06b95, roughness: 0.35 }),
  );
  shieldGem.scale.set(0.45, 1, 1);
  shieldGem.position.set(1.83, 2.85, 0);
  tier2Group.add(shield, shieldGem);

  // ---- TIER 3 EVOLUTION: ROYAL SLOWPOKE PAGODA (towerHp Lv 7+) ----
  const tier3Group = new THREE.Group();
  tier3Group.visible = false;
  group.add(tier3Group);

  const sakuraRoofMat = new THREE.MeshStandardMaterial({ color: 0xf28fb2, roughness: 0.68 });
  const pillarSpots = [
    [-1.15, -1.25],
    [-1.15, 1.25],
    [1.1, -1.35],
    [1.1, 1.35],
  ];
  for (const [px, pz] of pillarSpots) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.4, 10), woodMat);
    pillar.position.set(px, 5.32, pz);
    pillar.castShadow = true;
    tier3Group.add(pillar);
  }

  // Sweeping pagoda canopy roof well above Udon's head!
  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.05, 8), sakuraRoofMat);
  roofLower.position.set(0.05, 6.85, 0);
  roofLower.castShadow = true;
  const roofTrim = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.085, 8, 8), goldMat);
  roofTrim.rotation.x = Math.PI / 2;
  roofTrim.position.set(0.05, 6.38, 0);

  const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.85, 8), sakuraRoofMat);
  roofUpper.position.set(0.05, 7.62, 0);
  roofUpper.castShadow = true;

  const pagodaCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffe478,
      emissive: 0xffb32c,
      emissiveIntensity: 0.7,
      metalness: 0.35,
      roughness: 0.2,
    }),
  );
  pagodaCrystal.position.set(0.05, 8.38, 0);
  tier3Group.add(roofLower, roofTrim, roofUpper, pagodaCrystal);

  return {
    group,
    flagMesh,
    wallMat: stoneMat,
    lanternLight,
    tier2Group,
    tier3Group,
    pagodaCrystal,
  };
}

function buildScenery(scene: THREE.Scene): {
  cloudEntries: { group: THREE.Group; speed: number; baseY: number; phase: number }[];
  cloudMat: THREE.MeshStandardMaterial;
} {
  const meadowMat = new THREE.MeshStandardMaterial({ color: 0x8bd46e, roughness: 0.95 });
  const meadow = new THREE.Mesh(new THREE.PlaneGeometry(110, 48), meadowMat);
  meadow.rotation.x = -Math.PI / 2;
  meadow.position.set(2, -0.02, -4);
  meadow.receiveShadow = true;
  scene.add(meadow);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0xe6cfa4, roughness: 0.96 });
  const path = new THREE.Mesh(new THREE.BoxGeometry(34, 0.08, 3.85), pathMat);
  path.position.set(3.5, -0.03, 0);
  path.receiveShadow = true;
  scene.add(path);

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x73be59, roughness: 0.94 });
  for (const z of [-2.05, 2.05]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 0.38), curbMat);
    curb.position.set(3.5, 0.02, z);
    curb.receiveShadow = true;
    scene.add(curb);
  }

  const hillColors = [0x78c464, 0x6ab45b, 0x90d37a];
  const hillSpecs = [
    { x: -16, z: -13, rx: 11, ry: 4.2, rz: 6.5, c: 0 },
    { x: -1, z: -15, rx: 13, ry: 5.0, rz: 7.5, c: 1 },
    { x: 14, z: -13.5, rx: 12, ry: 4.5, rz: 7.0, c: 2 },
    { x: 26, z: -16, rx: 14, ry: 5.4, rz: 8.0, c: 1 },
  ];
  for (const h of hillSpecs) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshStandardMaterial({ color: hillColors[h.c], roughness: 0.96 }),
    );
    mesh.scale.set(h.rx, h.ry, h.rz);
    mesh.position.set(h.x, -0.8, h.z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xf4ead7, roughness: 0.88 });
  const railTop = new THREE.Mesh(new THREE.BoxGeometry(28, 0.12, 0.08), fenceMat);
  railTop.position.set(3.2, 0.92, -3.2);
  const railBot = new THREE.Mesh(new THREE.BoxGeometry(28, 0.12, 0.08), fenceMat);
  railBot.position.set(3.2, 0.44, -3.2);
  scene.add(railTop, railBot);

  for (let x = -8.5; x <= 16.5; x += 1.45) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.25, 0.14), fenceMat);
    post.position.set(x, 0.62, -3.2);
    post.castShadow = true;
    scene.add(post);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8d6242, roughness: 0.92 });
  const leafPalette = [0x58a84d, 0x68bc58, 0x4b9944];
  const treeSpots = [
    { x: -14.2, z: -5.4, s: 1.25 },
    { x: -6.0, z: -5.8, s: 1.05 },
    { x: 1.2, z: -6.4, s: 1.2 },
    { x: 8.4, z: -5.5, s: 1.12 },
    { x: 15.2, z: -6.2, s: 1.3 },
    { x: 19.5, z: -4.4, s: 1.0 },
  ];
  treeSpots.forEach((t, idx) => {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.0, 8), trunkMat);
    trunk.position.y = 1.0;
    trunk.castShadow = true;
    g.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({
      color: leafPalette[idx % leafPalette.length],
      roughness: 0.9,
    });
    const canopy1 = new THREE.Mesh(new THREE.SphereGeometry(1.18, 14, 10), leafMat);
    canopy1.position.set(0, 2.55, 0);
    canopy1.castShadow = true;
    const canopy2 = new THREE.Mesh(new THREE.SphereGeometry(0.86, 12, 10), leafMat);
    canopy2.position.set(0.68, 2.25, 0.2);
    const canopy3 = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 10), leafMat);
    canopy3.position.set(-0.62, 2.32, -0.15);
    g.add(canopy1, canopy2, canopy3);

    g.position.set(t.x, 0, t.z);
    g.scale.setScalar(t.s);
    scene.add(g);
  });

  const flowerColors = [0xff8cb4, 0xffe066, 0xffffff, 0x89d4ff];
  for (let i = 0; i < 28; i++) {
    const fx = -8 + (i * 1.13) % 24;
    const fz = i % 2 === 0 ? -2.65 - (i % 3) * 0.25 : 2.6 + (i % 3) * 0.3;
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 6),
      new THREE.MeshStandardMaterial({
        color: flowerColors[i % flowerColors.length],
        roughness: 0.85,
      }),
    );
    flower.position.set(fx, 0.1, fz);
    flower.scale.set(1.2, 0.65, 1.2);
    scene.add(flower);
  }

  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.95 });
  const cloudEntries: { group: THREE.Group; speed: number; baseY: number; phase: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const cg = new THREE.Group();
    const puffs = [
      { x: 0, y: 0.15, z: 0, r: 1.25 },
      { x: -1.0, y: -0.05, z: 0.1, r: 0.92 },
      { x: 1.05, y: -0.08, z: -0.08, r: 0.96 },
      { x: 0.35, y: 0.45, z: 0.15, r: 0.78 },
    ];
    for (const p of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(p.r, 10, 8), cloudMat);
      m.position.set(p.x, p.y, p.z);
      m.scale.set(1.18, 0.76, 0.85);
      cg.add(m);
    }
    const baseY = 9.2 + (i % 3) * 1.9;
    cg.position.set(-22 + i * 7.8, baseY, -16 - (i % 3) * 4);
    cg.scale.setScalar(0.85 + (i % 3) * 0.22);
    scene.add(cg);
    cloudEntries.push({ group: cg, speed: 0.45 + (i % 3) * 0.18, baseY, phase: i * 1.3 });
  }

  return { cloudEntries, cloudMat };
}

export function createStage(scene: THREE.Scene): StageRig {
  const fog = new THREE.FogExp2(SKY_PALETTES.morning.fog.getHex(), 0.0085);
  scene.fog = fog;

  const sky = createSkyDome();
  scene.add(sky.mesh);

  const starCount = 140;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 90;
    starPositions[i * 3 + 1] = 8 + Math.random() * 28;
    starPositions[i * 3 + 2] = -32 - Math.random() * 25;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xfff8dc,
    size: 0.55,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  scene.add(new THREE.Points(starGeo, starMat));

  const hemi = new THREE.HemisphereLight(
    SKY_PALETTES.morning.hemiSky.getHex(),
    SKY_PALETTES.morning.hemiGround.getHex(),
    SKY_PALETTES.morning.hemiInt,
  );
  hemi.position.set(0, 26, 0);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(
    SKY_PALETTES.morning.sunColor.getHex(),
    SKY_PALETTES.morning.sunInt,
  );
  sun.position.set(10, 22, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 65;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 15;
  sun.shadow.camera.bottom = -12;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xffe1c8, 0.42);
  fill.position.set(-14, 10, 12);
  scene.add(fill);

  const tower = buildWatchtower();
  scene.add(tower.group);

  const scenery = buildScenery(scene);

  // Aim reticle on the lane
  const reticleGeo = new THREE.RingGeometry(0.42, 0.58, 24);
  const reticleMat = new THREE.MeshBasicMaterial({
    color: 0xffb3c6,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const aimReticle = new THREE.Mesh(reticleGeo, reticleMat);
  aimReticle.rotation.x = -Math.PI / 2;
  aimReticle.position.set(2, 0.05, 0);
  aimReticle.visible = false;
  scene.add(aimReticle);

  // Dotted parabolic aim arc preview (12 soft pink dots from Udon -> target)
  const arcGroup = new THREE.Group();
  arcGroup.visible = false;
  scene.add(arcGroup);
  const arcDots: THREE.Mesh[] = [];
  const arcDotGeo = new THREE.SphereGeometry(0.1, 8, 6);
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffc6d9,
      transparent: true,
      opacity: 0.72 - (i / 12) * 0.25,
      depthWrite: false,
    });
    const dot = new THREE.Mesh(arcDotGeo, mat);
    arcGroup.add(dot);
    arcDots.push(dot);
  }

  let currentTheme: SkyTheme = 'morning';
  let currentWeather: WeatherKind = 'clear';
  let towerShake = 0;
  let towerHpRatio = 1;
  const baseTowerStone = new THREE.Color(0xe9dfd0);
  const damagedTowerStone = new THREE.Color(0xc9a39d);

  // ---- 3D WEATHER PARTICLES (Sakura Petals / Cozy Rain / Snow Flurry) ----
  const weatherCount = 120;
  const weatherPositions = new Float32Array(weatherCount * 3);
  const weatherSeeds = new Float32Array(weatherCount);
  for (let i = 0; i < weatherCount; i++) {
    weatherPositions[i * 3] = -14 + Math.random() * 32;
    weatherPositions[i * 3 + 1] = Math.random() * 14;
    weatherPositions[i * 3 + 2] = -4.5 + Math.random() * 10;
    weatherSeeds[i] = Math.random() * Math.PI * 2;
  }
  const weatherGeo = new THREE.BufferGeometry();
  weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
  const weatherMat = new THREE.PointsMaterial({
    color: 0xffb7d5,
    size: 0.34,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const weatherPoints = new THREE.Points(weatherGeo, weatherMat);
  weatherPoints.visible = false;
  scene.add(weatherPoints);

  return {
    towerGroup: tower.group,
    aimReticle,

    setThemeByWave(wave: number) {
      const cycle = Math.floor((wave - 1) / 5) % 3;
      currentTheme = cycle === 0 ? 'morning' : cycle === 1 ? 'sunset' : 'starlight';
    },

    setWeather(weather: WeatherKind) {
      currentWeather = weather;
      if (weather === 'clear') {
        weatherPoints.visible = false;
      } else {
        weatherPoints.visible = true;
        if (weather === 'sakura') {
          weatherMat.color.setHex(0xffa6c9);
          weatherMat.size = 0.36;
          weatherMat.opacity = 0.9;
        } else if (weather === 'rain') {
          weatherMat.color.setHex(0xb8e2ff);
          weatherMat.size = 0.24;
          weatherMat.opacity = 0.72;
        } else {
          weatherMat.color.setHex(0xffffff);
          weatherMat.size = 0.32;
          weatherMat.opacity = 0.92;
        }
      }
    },

    setTowerHealthRatio(ratio: number) {
      towerHpRatio = THREE.MathUtils.clamp(ratio, 0, 1);
    },

    setTowerTier(tier: 1 | 2 | 3) {
      tower.tier2Group.visible = tier >= 2;
      tower.tier3Group.visible = tier >= 3;
    },

    triggerTowerHitShake() {
      towerShake = 1.0;
    },

    updateAimArc(target: THREE.Vector3, speedMult: number, visible: boolean) {
      arcGroup.visible = visible;
      if (!visible) return;
      const startX = WORLD.UDON_X + 0.45;
      const startY = WORLD.UDON_Y + 0.65;
      const startZ = WORLD.UDON_Z;
      const endX = THREE.MathUtils.clamp(target.x, WORLD.TOWER_FRONT_X + 0.3, WORLD.SPAWN_X);
      const endY = 0.85;
      const endZ = THREE.MathUtils.clamp(target.z, WORLD.LANE_Z_MIN, WORLD.LANE_Z_MAX);

      const dx = Math.max(1.8, endX - startX);
      const dz = endZ - startZ;
      const flight = THREE.MathUtils.clamp(dx / (14.2 * speedMult), 0.26, 1.05);
      const vx = dx / flight;
      const vz = dz / flight;
      const vy = (endY - startY + 0.5 * WORLD.GRAVITY * flight * flight) / flight;

      for (let i = 0; i < arcDots.length; i++) {
        const frac = (i + 1) / (arcDots.length + 1);
        const t = frac * flight;
        const px = startX + vx * t;
        const py = startY + vy * t - 0.5 * WORLD.GRAVITY * t * t;
        const pz = startZ + vz * t;
        arcDots[i].position.set(px, Math.max(0.12, py), pz);
        arcDots[i].scale.setScalar(1.05 - frac * 0.35);
      }
    },

    update(delta: number, elapsed: number) {
      const target = SKY_PALETTES[currentTheme];
      const lerpT = 1 - Math.exp(-delta * 1.8);

      sky.uniforms.topColor.value.lerp(target.top, lerpT);
      sky.uniforms.midColor.value.lerp(target.mid, lerpT);
      sky.uniforms.horizonColor.value.lerp(target.horizon, lerpT);
      fog.color.lerp(target.fog, lerpT);
      hemi.color.lerp(target.hemiSky, lerpT);
      hemi.groundColor.lerp(target.hemiGround, lerpT);
      hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, target.hemiInt, lerpT);
      sun.color.lerp(target.sunColor, lerpT);
      sun.intensity = THREE.MathUtils.lerp(sun.intensity, target.sunInt, lerpT);
      scenery.cloudMat.color.lerp(target.cloudColor, lerpT);
      starMat.opacity = THREE.MathUtils.lerp(
        starMat.opacity,
        target.starOpacity * (0.85 + 0.15 * Math.sin(elapsed * 2.1)),
        lerpT,
      );

      const lanternTarget = currentTheme === 'morning' ? 0.35 : currentTheme === 'sunset' ? 1.4 : 2.4;
      tower.lanternLight.intensity = THREE.MathUtils.lerp(
        tower.lanternLight.intensity,
        lanternTarget + Math.sin(elapsed * 5.2) * 0.12,
        lerpT,
      );

      tower.flagMesh.rotation.y = Math.sin(elapsed * 4.2) * 0.18;
      if (tower.tier3Group.visible) {
        tower.pagodaCrystal.rotation.y = elapsed * 1.8;
        tower.pagodaCrystal.position.y = 8.38 + Math.sin(elapsed * 3.0) * 0.1;
      }

      if (towerShake > 0) {
        towerShake = Math.max(0, towerShake - delta * 4.8);
        tower.group.position.x = WORLD.TOWER_X + Math.sin(elapsed * 55) * 0.14 * towerShake;
        tower.group.rotation.z = Math.sin(elapsed * 48) * 0.035 * towerShake;
      } else {
        tower.group.position.x = WORLD.TOWER_X;
        tower.group.rotation.z = THREE.MathUtils.lerp(
          tower.group.rotation.z,
          towerHpRatio < 0.3 ? -0.025 : 0,
          lerpT,
        );
      }
      tower.wallMat.color.copy(baseTowerStone).lerp(damagedTowerStone, (1 - towerHpRatio) * 0.55);

      for (const c of scenery.cloudEntries) {
        c.group.position.x -= c.speed * delta;
        c.group.position.y = c.baseY + Math.sin(elapsed * 0.6 + c.phase) * 0.22;
        if (c.group.position.x < -30) {
          c.group.position.x = 30;
        }
      }

      if (aimReticle.visible) {
        const s = 0.94 + Math.sin(elapsed * 8) * 0.08;
        aimReticle.scale.setScalar(s);
      }

      if (weatherPoints.visible) {
        const attr = weatherGeo.getAttribute('position') as THREE.BufferAttribute;
        const fallSpeed = currentWeather === 'rain' ? 14.0 : currentWeather === 'sakura' ? 2.1 : 1.5;
        const driftX = currentWeather === 'rain' ? -3.6 : currentWeather === 'sakura' ? -2.2 : -0.7;
        for (let i = 0; i < weatherCount; i++) {
          let x = attr.getX(i) + driftX * delta;
          let y = attr.getY(i) - fallSpeed * delta;
          const z = attr.getZ(i);
          if (currentWeather !== 'rain') {
            x += Math.sin(elapsed * 1.8 + weatherSeeds[i]) * 0.65 * delta;
          }
          if (y < 0.05) {
            y = 13.5 + Math.random() * 1.5;
            x = -12 + Math.random() * 30;
          }
          if (x < -16) x = 18;
          attr.setXYZ(i, x, y, z);
        }
        attr.needsUpdate = true;
      }
    },
  };
}
