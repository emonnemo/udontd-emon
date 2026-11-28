import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AccessoryId, KaoyaVariant, MunchyVariant } from '../game/config';

export interface UdonRig {
  root: THREE.Group;
  modelHolder: THREE.Group;
  tailPivot: THREE.Group | null;
  tailMesh: THREE.Object3D | null;
  setAccessory: (id: AccessoryId) => void;
  createTailProjectileMesh: (variant: TailVisualVariant) => THREE.Object3D;
}

export interface KaoyaRig {
  root: THREE.Group;
  modelHolder: THREE.Group;
  headPivot: THREE.Group | null;
  leftArmPivot: THREE.Group | null;
  rightArmPivot: THREE.Group | null;
  psychicOrb?: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  dispose: () => void;
}

export interface MunchyRig {
  root: THREE.Group;
  modelHolder: THREE.Group;
  headPivot: THREE.Group | null;
  leftArmPivot: THREE.Group | null;
  rightArmPivot: THREE.Group | null;
  bigMouth: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  dispose: () => void;
}

export type TailVisualVariant = 'normal' | 'sap' | 'spicy' | 'golden' | 'boomerang';

export interface PlushModelBank {
  spawnUdon: () => UdonRig;
  spawnKaoya: (variant?: KaoyaVariant) => KaoyaRig;
  spawnMunchy: (variant?: MunchyVariant) => MunchyRig;
  createTailProjectileMesh: (variant: TailVisualVariant) => THREE.Object3D;
}

function resolvePublicUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  return `${cleanBase}${relPath.replace(/^\/+/, '')}`;
}

function createUdonAccessoryMesh(id: AccessoryId): THREE.Group | null {
  if (id === 'none') return null;
  const g = new THREE.Group();

  if (id === 'strawHat') {
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xf1d18a, roughness: 0.88 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xf06b8f, roughness: 0.72 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.05, 22), strawMat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 18), strawMat);
    crown.position.y = 0.12;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.285, 0.06, 18), ribbonMat);
    ribbon.position.y = 0.06;
    g.add(brim, crown, ribbon);
    g.position.set(0, 0.72, 0.5);
    g.rotation.x = 0.14;
    g.scale.setScalar(0.95);
    return g;
  }

  if (id === 'wizardHat') {
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x3f3c8c, roughness: 0.78 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd54a,
      emissive: 0x7c5100,
      emissiveIntensity: 0.35,
      metalness: 0.45,
      roughness: 0.3,
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.045, 20), robeMat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 16), robeMat);
    cone.position.set(0, 0.31, -0.03);
    cone.rotation.x = -0.18;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.29, 0.07, 16), goldMat);
    band.position.y = 0.06;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldMat);
    star.position.set(0, 0.6, -0.1);
    g.add(brim, cone, band, star);
    g.position.set(0, 0.71, 0.49);
    g.rotation.x = 0.12;
    g.scale.setScalar(0.96);
    return g;
  }

  if (id === 'chefHat') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.75 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.27, 0.2, 18), whiteMat);
    band.position.y = 0.1;
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.274, 0.276, 0.04, 18), trimMat);
    stripe.position.y = 0.04;
    const puffOffsets = [
      [0, 0.3, 0, 0.22],
      [0.15, 0.27, 0.08, 0.16],
      [-0.15, 0.27, 0.08, 0.16],
      [0.14, 0.27, -0.1, 0.16],
      [-0.14, 0.27, -0.1, 0.16],
    ];
    g.add(band, stripe);
    for (const [x, y, z, r] of puffOffsets) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), whiteMat);
      p.position.set(x, y, z);
      g.add(p);
    }
    g.position.set(0, 0.72, 0.5);
    g.rotation.x = 0.1;
    g.scale.setScalar(0.95);
    return g;
  }

  if (id === 'shades') {
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x181924, roughness: 0.15, metalness: 0.55 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xffd152, roughness: 0.35, metalness: 0.45 });
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.16, 0.05), frameMat);
      rim.position.set(side * 0.18, 0, 0);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.125, 0.056), lensMat);
      lens.position.set(side * 0.18, 0, 0.005);
      g.add(rim, lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.045), frameMat);
    bridge.position.set(0, 0.025, 0);
    g.add(bridge);
    g.position.set(0, 0.58, 0.77);
    g.scale.setScalar(1.04);
    return g;
  }

  if (id === 'crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd54a,
      emissive: 0x825500,
      emissiveIntensity: 0.28,
      metalness: 0.65,
      roughness: 0.25,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xff4571,
      emissive: 0x991233,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.14, 16), goldMat);
    base.position.y = 0.07;
    g.add(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.18, 6), goldMat);
      spike.position.set(Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2);
      g.add(spike);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), gemMat);
    gem.position.set(0, 0.11, 0.23);
    g.add(gem);
    g.position.set(0, 0.72, 0.5);
    g.rotation.x = 0.1;
    g.scale.setScalar(1.05);
    return g;
  }

  return null;
}

function attachKaoyaVariantProp(
  variant: KaoyaVariant,
  headPivot: THREE.Group | null,
  parent: THREE.Object3D,
): THREE.Mesh | undefined {
  const host = headPivot ?? parent;
  const yOff = headPivot ? 0.0 : 0.66;

  if (variant === 'zoomie') {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xff4d3d, roughness: 0.72 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 8, 22), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, yOff + 0.48, -0.02);
    host.add(band);

    for (const side of [-1, 1]) {
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.025), bandMat);
      ribbon.position.set(side * 0.08, yOff + 0.44, -0.39);
      ribbon.rotation.set(0.55, 0, side * 0.25);
      host.add(ribbon);
    }
    return undefined;
  }

  if (variant === 'tank') {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x708499,
      metalness: 0.45,
      roughness: 0.42,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xb8c7d9,
      metalness: 0.55,
      roughness: 0.32,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.39, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      steelMat,
    );
    dome.position.set(0, yOff + 0.4, -0.01);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.04, 8, 20), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, yOff + 0.41, -0.01);
    host.add(dome, rim);
    return undefined;
  }

  if (variant === 'psychic') {
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xd08cff,
      transparent: true,
      opacity: 0.85,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 24), haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, yOff + 0.85, 0);
    host.add(halo);

    // Charging orb floating above Psychic Kaoya's head!
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 10),
      new THREE.MeshStandardMaterial({
        color: 0xe29cff,
        emissive: 0x9b30ff,
        emissiveIntensity: 1.2,
        roughness: 0.2,
      }),
    );
    orb.position.set(0, yOff + 1.05, 0.16);
    orb.scale.setScalar(0.01);
    host.add(orb);
    return orb;
  }

  if (variant === 'golden') {
    const coneMat = new THREE.MeshStandardMaterial({
      color: 0xff6fa5,
      emissive: 0x701638,
      emissiveIntensity: 0.28,
      roughness: 0.45,
    });
    const pomMat = new THREE.MeshStandardMaterial({
      color: 0xffe46b,
      emissive: 0x8f5b00,
      emissiveIntensity: 0.45,
      metalness: 0.5,
      roughness: 0.25,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 14), coneMat);
    cone.position.set(0, yOff + 0.72, 0);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pomMat);
    pom.position.set(0, yOff + 0.99, 0);
    host.add(cone, pom);
    return undefined;
  }

  return undefined;
}

function attachMunchyVariantProp(
  variant: MunchyVariant,
  headPivot: THREE.Group | null,
  parent: THREE.Object3D,
): void {
  if (variant === 'classic') return;
  const host = headPivot ?? parent;
  const yOff = headPivot ? 0.0 : 0.72;

  if (variant === 'gourmet') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.72 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.22, 16), whiteMat);
    band.position.set(0, yOff + 0.52, 0);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.258, 0.045, 16), trimMat);
    stripe.position.set(0, yOff + 0.45, 0);
    host.add(band, stripe);
    for (const [x, y, z, r] of [
      [0, 0.74, 0, 0.22],
      [0.14, 0.7, 0.06, 0.16],
      [-0.14, 0.7, 0.06, 0.16],
      [0, 0.7, -0.11, 0.16],
    ]) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), whiteMat);
      puff.position.set(x, yOff + y, z);
      host.add(puff);
    }
  } else if (variant === 'hangry') {
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xff3b2f,
      emissive: 0x701008,
      emissiveIntensity: 0.3,
      roughness: 0.65,
    });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 8, 22), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, yOff + 0.36, -0.01);
    host.add(band);
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.32, 0.03), bandMat);
      tail.position.set(side * 0.09, yOff + 0.32, -0.39);
      tail.rotation.set(0.5, 0, side * 0.3);
      host.add(tail);
    }
  } else if (variant === 'royal') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd54a,
      emissive: 0x8a5800,
      emissiveIntensity: 0.38,
      metalness: 0.65,
      roughness: 0.24,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xff3b6e,
      emissive: 0x991233,
      emissiveIntensity: 0.5,
      roughness: 0.2,
    });
    const crown = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.15, 16), goldMat);
    crown.add(base);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.19, 6), goldMat);
      spike.position.set(Math.cos(a) * 0.2, 0.14, Math.sin(a) * 0.2);
      crown.add(spike);
    }
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), gemMat);
    gem.position.set(0, 0.04, 0.23);
    crown.add(gem);
    crown.position.set(0, yOff + 0.52, 0.02);
    host.add(crown);
  }
}

function createBigOpenMouth(): THREE.Group {
  const g = new THREE.Group();

  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe6d9bf, roughness: 0.9 });
  const rim = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 12), rimMat);
  rim.scale.set(1.14, 1.06, 0.35);
  rim.position.set(0, 0, -0.02);
  g.add(rim);

  const cavityMat = new THREE.MeshStandardMaterial({ color: 0x591424, roughness: 0.75 });
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.198, 18, 12), cavityMat);
  cavity.scale.set(1.06, 0.96, 0.36);
  cavity.position.set(0, 0, 0.012);
  g.add(cavity);

  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf47b93, roughness: 0.6 });
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 10), tongueMat);
  tongue.scale.set(1.15, 0.65, 0.42);
  tongue.position.set(0, -0.075, 0.048);
  g.add(tongue);

  const fangMat = new THREE.MeshStandardMaterial({ color: 0xfffcf5, roughness: 0.55 });
  const fangGeo = new THREE.ConeGeometry(0.036, 0.078, 4);
  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(fangGeo, fangMat);
    fang.position.set(side * 0.11, -0.105, 0.058);
    fang.rotation.z = -side * 0.18;
    g.add(fang);
  }

  return g;
}

function createPivot(
  parent: THREE.Object3D,
  name: string,
  pos: THREE.Vector3,
  parts: THREE.Object3D[],
): THREE.Group | null {
  if (parts.length === 0) return null;
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.copy(pos);
  parent.add(pivot);
  pivot.updateMatrixWorld(true);
  for (const p of parts) {
    pivot.attach(p);
  }
  return pivot;
}

function cloneMaterialsForTinting(
  root: THREE.Object3D,
  tintHex?: number,
  tintStrength = 0,
): {
  materials: THREE.MeshStandardMaterial[];
  baseColors: THREE.Color[];
  dispose: () => void;
} {
  const materials: THREE.MeshStandardMaterial[] = [];
  const baseColors: THREE.Color[] = [];
  const seen = new Map<THREE.Material, THREE.Material>();
  const tintColor = tintHex !== undefined ? new THREE.Color(tintHex) : null;

  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;

    const mapMat = (m: THREE.Material): THREE.Material => {
      const existing = seen.get(m);
      if (existing) return existing;
      const cloned = m.clone();
      seen.set(m, cloned);
      if (cloned instanceof THREE.MeshStandardMaterial) {
        if (tintColor && tintStrength > 0) {
          cloned.color.lerp(tintColor, tintStrength);
        }
        materials.push(cloned);
        baseColors.push(cloned.color.clone());
      }
      return cloned;
    };

    if (Array.isArray(child.material)) {
      child.material = child.material.map(mapMat);
    } else if (child.material) {
      child.material = mapMat(child.material);
    }
  });

  return {
    materials,
    baseColors,
    dispose() {
      for (const mat of seen.values()) {
        mat.dispose();
      }
    },
  };
}

function buildFallbackTail(): THREE.Object3D {
  const group = new THREE.Group();
  const pink = new THREE.MeshStandardMaterial({ color: 0xe59fad, roughness: 0.85 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf2ede0, roughness: 0.85 });
  const base = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.42, 6, 12), pink);
  base.rotation.z = Math.PI / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), cream);
  tip.position.x = 0.34;
  tip.rotation.z = -Math.PI / 2;
  group.add(base, tip);
  return group;
}

export async function loadPlushModelBank(
  onProgress?: (loaded: number, total: number, label: string) => void,
): Promise<PlushModelBank> {
  const loader = new GLTFLoader();
  const entries = [
    { key: 'udon', url: resolvePublicUrl('models/udon.glb'), label: 'Loading Udon...' },
    { key: 'kaoya', url: resolvePublicUrl('models/kaoya.glb'), label: 'Loading Kaoya...' },
    { key: 'munchy', url: resolvePublicUrl('models/munchy.glb'), label: 'Loading Munchy...' },
  ] as const;

  const templates: Record<string, THREE.Group> = {};
  let loaded = 0;

  await Promise.all(
    entries.map(
      (entry) =>
        new Promise<void>((resolve, reject) => {
          loader.load(
            entry.url,
            (gltf) => {
              gltf.scene.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                  child.castShadow = true;
                  child.receiveShadow = true;
                }
              });
              templates[entry.key] = gltf.scene;
              loaded += 1;
              onProgress?.(loaded, entries.length, entry.label);
              resolve();
            },
            undefined,
            (err) => reject(err),
          );
        }),
    ),
  );

  const tailPrototype = (() => {
    const temp = templates.udon.clone(true);
    temp.updateMatrixWorld(true);
    let tailObj: THREE.Object3D | undefined;
    temp.traverse((c) => {
      if (c.name === 'UdonTail') tailObj = c;
    });
    if (!tailObj) return buildFallbackTail();

    const wrapper = new THREE.Group();
    const clonedTail = tailObj.clone(true);
    const box = new THREE.Box3().setFromObject(clonedTail);
    const center = box.getCenter(new THREE.Vector3());
    clonedTail.position.sub(center);
    wrapper.add(clonedTail);
    return wrapper;
  })();

  const goldenMat = new THREE.MeshStandardMaterial({
    color: 0xffd54a,
    emissive: 0x8a5400,
    emissiveIntensity: 0.45,
    metalness: 0.65,
    roughness: 0.25,
  });
  const spicyMat = new THREE.MeshStandardMaterial({
    color: 0xff4b3a,
    emissive: 0xaa1d0b,
    emissiveIntensity: 0.55,
    roughness: 0.65,
  });
  const sapTipMat = new THREE.MeshStandardMaterial({
    color: 0xffc857,
    emissive: 0x6b4300,
    emissiveIntensity: 0.28,
    roughness: 0.28,
  });
  const boomerangAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf48fb1,
    emissive: 0x4527a0,
    emissiveIntensity: 0.22,
    roughness: 0.72,
  });

  function createTailProjectileMesh(variant: TailVisualVariant): THREE.Object3D {
    const clone = tailPrototype.clone(true);
    if (variant !== 'normal') {
      clone.traverse((c) => {
        if (!(c instanceof THREE.Mesh)) return;
        if (variant === 'golden') {
          c.material = goldenMat;
        } else if (variant === 'spicy') {
          c.material = spicyMat;
        } else if (variant === 'sap') {
          if (Array.isArray(c.material) && c.material.length >= 2) {
            c.material = [c.material[0], sapTipMat];
          }
        } else if (variant === 'boomerang') {
          if (Array.isArray(c.material) && c.material.length >= 2) {
            c.material = [boomerangAccentMat, c.material[1]];
          } else {
            c.material = boomerangAccentMat;
          }
        }
      });
    }
    return clone;
  }

  return {
    createTailProjectileMesh,

    spawnUdon(): UdonRig {
      const root = new THREE.Group();
      const modelHolder = new THREE.Group();
      root.add(modelHolder);

      const gltfScene = templates.udon.clone(true);
      modelHolder.add(gltfScene);
      gltfScene.updateMatrixWorld(true);

      let tailObj: THREE.Object3D | null = null;
      gltfScene.traverse((child) => {
        if (child.name === 'UdonTail') tailObj = child;
      });

      let tailPivot: THREE.Group | null = null;
      if (tailObj) {
        tailPivot = new THREE.Group();
        tailPivot.name = 'UdonTailPivot';
        tailPivot.position.set(0, 0.28, -0.46);
        gltfScene.add(tailPivot);
        tailPivot.updateMatrixWorld(true);
        tailPivot.attach(tailObj);
      }

      let currentAccessoryMesh: THREE.Group | null = null;

      return {
        root,
        modelHolder,
        tailPivot,
        tailMesh: tailObj,
        setAccessory(id: AccessoryId) {
          if (currentAccessoryMesh) {
            modelHolder.remove(currentAccessoryMesh);
            currentAccessoryMesh = null;
          }
          const mesh = createUdonAccessoryMesh(id);
          if (mesh) {
            mesh.traverse((c) => {
              if (c instanceof THREE.Mesh) c.castShadow = true;
            });
            modelHolder.add(mesh);
            currentAccessoryMesh = mesh;
          }
        },
        createTailProjectileMesh,
      };
    },

    spawnKaoya(variant: KaoyaVariant = 'normal'): KaoyaRig {
      const root = new THREE.Group();
      const modelHolder = new THREE.Group();
      root.add(modelHolder);

      const gltfScene = templates.kaoya.clone(true);
      modelHolder.add(gltfScene);
      gltfScene.updateMatrixWorld(true);

      const headParts: THREE.Object3D[] = [];
      const leftArmParts: THREE.Object3D[] = [];
      const rightArmParts: THREE.Object3D[] = [];

      gltfScene.traverse((child) => {
        if (child === gltfScene) return;
        const n = child.name;
        if (/^Kaoya(Head|Beak|Nostril|Hair|Eye|Pupil)/.test(n)) {
          headParts.push(child);
        } else if (/^Kaoya(Arm|Finger)_Left/.test(n)) {
          leftArmParts.push(child);
        } else if (/^Kaoya(Arm|Finger)_Right/.test(n)) {
          rightArmParts.push(child);
        }
      });

      const headPivot = createPivot(gltfScene, 'KaoyaHeadPivot', new THREE.Vector3(0, 0.66, 0.01), headParts);
      const leftArmPivot = createPivot(
        gltfScene,
        'KaoyaLeftArmPivot',
        new THREE.Vector3(0.28, 0.57, 0.02),
        leftArmParts,
      );
      const rightArmPivot = createPivot(
        gltfScene,
        'KaoyaRightArmPivot',
        new THREE.Vector3(-0.28, 0.57, 0.02),
        rightArmParts,
      );

      const variantTint =
        variant === 'zoomie'
          ? { hex: 0xff8a3d, str: 0.26 }
          : variant === 'psychic'
            ? { hex: 0xc28cff, str: 0.3 }
            : variant === 'tank'
              ? { hex: 0xc8c0a8, str: 0.14 }
              : variant === 'golden'
                ? { hex: 0xffd84a, str: 0.58 }
                : { hex: undefined, str: 0 };

      const { materials, baseColors, dispose } = cloneMaterialsForTinting(
        gltfScene,
        variantTint.hex,
        variantTint.str,
      );

      // Attach variant headgear/aura AFTER cloning plush materials so props stay crisp!
      const psychicOrb = attachKaoyaVariantProp(variant, headPivot, gltfScene);

      return {
        root,
        modelHolder,
        headPivot,
        leftArmPivot,
        rightArmPivot,
        psychicOrb,
        materials,
        baseColors,
        dispose,
      };
    },

    spawnMunchy(variant: MunchyVariant = 'classic'): MunchyRig {
      const root = new THREE.Group();
      const modelHolder = new THREE.Group();
      root.add(modelHolder);

      const gltfScene = templates.munchy.clone(true);
      modelHolder.add(gltfScene);
      gltfScene.updateMatrixWorld(true);

      const headParts: THREE.Object3D[] = [];
      const leftArmParts: THREE.Object3D[] = [];
      const rightArmParts: THREE.Object3D[] = [];

      gltfScene.traverse((child) => {
        if (child === gltfScene) return;
        const n = child.name;
        if (/^Munchy(Head|Ear|Eye|Pupil|Fang)/.test(n)) {
          headParts.push(child);
        } else if (/^Munchy(Arm|Finger)_Left/.test(n)) {
          leftArmParts.push(child);
        } else if (/^Munchy(Arm|Finger)_Right/.test(n)) {
          rightArmParts.push(child);
        }
      });

      const headPivot = createPivot(gltfScene, 'MunchyHeadPivot', new THREE.Vector3(0, 0.72, 0.0), headParts);
      const leftArmPivot = createPivot(
        gltfScene,
        'MunchyLeftArmPivot',
        new THREE.Vector3(0.24, 0.56, 0.01),
        leftArmParts,
      );
      const rightArmPivot = createPivot(
        gltfScene,
        'MunchyRightArmPivot',
        new THREE.Vector3(-0.24, 0.56, 0.01),
        rightArmParts,
      );

      const bigMouth = createBigOpenMouth();
      bigMouth.scale.setScalar(0.001);
      if (headPivot) {
        bigMouth.position.set(0, 0.04, 0.31);
        headPivot.add(bigMouth);
      } else {
        bigMouth.position.set(0, 0.76, 0.31);
        gltfScene.add(bigMouth);
      }

      const mTint =
        variant === 'hangry'
          ? { hex: 0xff6b57, str: 0.22 }
          : variant === 'royal'
            ? { hex: 0xffe082, str: 0.14 }
            : { hex: undefined, str: 0 };

      const { materials, baseColors, dispose } = cloneMaterialsForTinting(
        gltfScene,
        mTint.hex,
        mTint.str,
      );

      attachMunchyVariantProp(variant, headPivot, gltfScene);

      return {
        root,
        modelHolder,
        headPivot,
        leftArmPivot,
        rightArmPivot,
        bigMouth,
        materials,
        baseColors,
        dispose,
      };
    },
  };
}
