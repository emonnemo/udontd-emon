import * as THREE from 'three';

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  gravity: number;
}

interface ExpandingRing {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

interface FloatingIcon {
  sprite: THREE.Sprite;
  velY: number;
  age: number;
  maxAge: number;
  baseScale: number;
  driftPhase: number;
}

interface BerryDrop {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  phase: 'bounce' | 'collect';
  collectT: number;
  collectStart: THREE.Vector3;
  amount: number;
}

export interface EffectsSystem {
  group: THREE.Group;
  spawnBurst: (pos: THREE.Vector3, color: number, count?: number, speed?: number) => void;
  spawnSapDrip: (pos: THREE.Vector3) => void;
  spawnConfusionRing: (pos: THREE.Vector3) => void;
  spawnQuestionMark: (pos: THREE.Vector3) => void;
  spawnZzz: (pos: THREE.Vector3) => void;
  spawnBerryDrops: (pos: THREE.Vector3, totalBerries: number) => void;
  flushPendingBerries: () => number;
  addScreenShake: (intensity: number) => void;
  getShakeOffset: (elapsed: number) => THREE.Vector2;
  clear: () => void;
  update: (delta: number, onBerryCollected: (amount: number) => void) => void;
}

function makeEmojiTexture(symbol: string, color: string, stroke = '#2b2233'): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '900 62px "Nunito", "Quicksand", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = stroke;
  ctx.strokeText(symbol, size / 2, size / 2 + 2);
  ctx.fillStyle = color;
  ctx.fillText(symbol, size / 2, size / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEffectsSystem(): EffectsSystem {
  const group = new THREE.Group();

  const sphereGeo = new THREE.SphereGeometry(0.11, 7, 6);
  const ringGeo = new THREE.TorusGeometry(0.35, 0.036, 8, 24);
  const berryGeo = new THREE.SphereGeometry(0.19, 10, 8);
  const leafGeo = new THREE.SphereGeometry(0.08, 6, 5);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x56c75a, roughness: 0.7 });
  const berryColors = [0xff6b9d, 0x56b4ff, 0xffcc4d, 0xc37bff];
  const berryMats = berryColors.map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, emissive: c, emissiveIntensity: 0.16 }),
  );

  const qTex = makeEmojiTexture('?', '#d9a7ff', '#3a1f5c');
  const zzzTex = makeEmojiTexture('Z', '#b8e0ff', '#1f365c');

  const particles: BurstParticle[] = [];
  const rings: ExpandingRing[] = [];
  const icons: FloatingIcon[] = [];
  const berries: BerryDrop[] = [];
  let shakeAmount = 0;

  function makeBerryMesh(colorIdx: number): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(berryGeo, berryMats[colorIdx % berryMats.length]);
    body.castShadow = true;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.set(0.06, 0.18, 0);
    leaf.scale.set(1.5, 0.45, 0.8);
    g.add(body, leaf);
    return g;
  }

  return {
    group,

    spawnBurst(pos, color, count = 6, speed = 4.2) {
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
        const mesh = new THREE.Mesh(sphereGeo, mat);
        mesh.position.copy(pos);
        const startScale = 0.65 + Math.random() * 0.85;
        mesh.scale.setScalar(startScale);
        group.add(mesh);

        const angle = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.15) * speed;
        particles.push({
          mesh,
          vel: new THREE.Vector3(Math.cos(angle) * speed * (0.4 + Math.random() * 0.7), Math.abs(elev) + 1.5, Math.sin(angle) * speed * 0.5),
          age: 0,
          maxAge: 0.36 + Math.random() * 0.25,
          startScale,
          gravity: 11.5,
        });
      }
    },

    spawnSapDrip(pos) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffc64b, transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.copy(pos);
      mesh.scale.setScalar(0.55);
      group.add(mesh);
      particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.7, -0.4, (Math.random() - 0.5) * 0.4),
        age: 0,
        maxAge: 0.34,
        startScale: 0.55,
        gravity: 9.0,
      });
    },

    spawnConfusionRing(pos) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc59dff,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.position.copy(pos);
      mesh.rotation.x = Math.PI / 2;
      group.add(mesh);
      rings.push({ mesh, age: 0, maxAge: 0.9 });
    },

    spawnQuestionMark(pos) {
      const mat = new THREE.SpriteMaterial({ map: qTex, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos);
      sprite.scale.setScalar(0.65);
      group.add(sprite);
      icons.push({
        sprite,
        velY: 1.25,
        age: 0,
        maxAge: 0.95,
        baseScale: 0.65,
        driftPhase: Math.random() * Math.PI * 2,
      });
    },

    spawnZzz(pos) {
      const mat = new THREE.SpriteMaterial({ map: zzzTex, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos);
      sprite.scale.setScalar(0.75);
      group.add(sprite);
      icons.push({
        sprite,
        velY: 1.15,
        age: 0,
        maxAge: 1.35,
        baseScale: 0.78,
        driftPhase: Math.random() * Math.PI * 2,
      });
    },

    spawnBerryDrops(pos, totalBerries) {
      if (totalBerries <= 0) return;
      const visualCount = Math.min(7, Math.max(1, Math.ceil(Math.sqrt(totalBerries))));
      const baseChunk = Math.floor(totalBerries / visualCount);
      let remainder = totalBerries - baseChunk * visualCount;

      for (let i = 0; i < visualCount; i++) {
        const chunk = baseChunk + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder--;
        const mesh = makeBerryMesh(i + Math.floor(Math.random() * 4));
        mesh.position.copy(pos).add(new THREE.Vector3(0, 0.6, 0));
        group.add(mesh);

        berries.push({
          mesh,
          pos: mesh.position.clone(),
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 3.8,
            4.2 + Math.random() * 2.5,
            (Math.random() - 0.5) * 1.4,
          ),
          age: 0,
          phase: 'bounce',
          collectT: 0,
          collectStart: new THREE.Vector3(),
          amount: chunk,
        });
      }
    },

    flushPendingBerries() {
      let total = 0;
      for (const b of berries) {
        total += b.amount;
        group.remove(b.mesh);
      }
      berries.length = 0;
      return total;
    },

    addScreenShake(intensity) {
      shakeAmount = Math.min(1.0, Math.max(shakeAmount, intensity));
    },

    getShakeOffset(elapsed) {
      if (shakeAmount <= 0.001) return new THREE.Vector2(0, 0);
      const amp = shakeAmount * 0.22;
      return new THREE.Vector2(Math.sin(elapsed * 62) * amp, Math.cos(elapsed * 53) * amp * 0.75);
    },

    clear() {
      for (const p of particles) {
        group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
      }
      particles.length = 0;

      for (const r of rings) {
        group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
      }
      rings.length = 0;

      for (const ic of icons) {
        group.remove(ic.sprite);
        ic.sprite.material.dispose();
      }
      icons.length = 0;

      for (const b of berries) {
        group.remove(b.mesh);
      }
      berries.length = 0;
      shakeAmount = 0;
    },

    update(delta, onBerryCollected) {
      shakeAmount = Math.max(0, shakeAmount - delta * 3.4);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += delta;
        if (p.age >= p.maxAge) {
          group.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          particles.splice(i, 1);
          continue;
        }
        p.vel.y -= p.gravity * delta;
        p.mesh.position.addScaledVector(p.vel, delta);
        if (p.mesh.position.y < 0.06) {
          p.mesh.position.y = 0.06;
          p.vel.y = Math.abs(p.vel.y) * 0.35;
          p.vel.x *= 0.65;
        }
        const t = p.age / p.maxAge;
        p.mesh.scale.setScalar(Math.max(0.01, p.startScale * (1 - t)));
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.age += delta;
        if (r.age >= r.maxAge) {
          group.remove(r.mesh);
          (r.mesh.material as THREE.Material).dispose();
          rings.splice(i, 1);
          continue;
        }
        const t = r.age / r.maxAge;
        r.mesh.scale.setScalar(0.55 + t * 2.2);
        r.mesh.position.y += delta * 0.7;
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }

      for (let i = icons.length - 1; i >= 0; i--) {
        const ic = icons[i];
        ic.age += delta;
        if (ic.age >= ic.maxAge) {
          group.remove(ic.sprite);
          ic.sprite.material.dispose();
          icons.splice(i, 1);
          continue;
        }
        const t = ic.age / ic.maxAge;
        ic.sprite.position.y += ic.velY * delta;
        ic.sprite.position.x += Math.sin(ic.age * 4 + ic.driftPhase) * 0.45 * delta;
        const s = ic.baseScale * (0.75 + Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * 0.45);
        ic.sprite.scale.setScalar(s);
        ic.sprite.material.opacity = t > 0.65 ? (1 - t) / 0.35 : 1;
      }

      // Berry drop bounce -> magnet collect arc toward top-left HUD area
      const collectTarget = new THREE.Vector3(-10.5, 8.2, 2.5);
      for (let i = berries.length - 1; i >= 0; i--) {
        const b = berries[i];
        b.age += delta;
        b.mesh.rotation.y += delta * 5.0;

        if (b.phase === 'bounce') {
          b.vel.y -= 16.0 * delta;
          b.pos.addScaledVector(b.vel, delta);
          if (b.pos.y < 0.2) {
            b.pos.y = 0.2;
            b.vel.y = Math.abs(b.vel.y) * 0.42;
            b.vel.x *= 0.65;
            b.vel.z *= 0.65;
          }
          b.mesh.position.copy(b.pos);
          if (b.age > 0.52) {
            b.phase = 'collect';
            b.collectT = 0;
            b.collectStart.copy(b.pos);
          }
        } else {
          b.collectT += delta * 2.3;
          const t = Math.min(1, b.collectT);
          const ease = t * t * (3 - 2 * t);
          b.mesh.position.lerpVectors(b.collectStart, collectTarget, ease);
          b.mesh.position.y += Math.sin(t * Math.PI) * 1.4;
          b.mesh.scale.setScalar(1 - t * 0.45);
          if (t >= 1) {
            group.remove(b.mesh);
            berries.splice(i, 1);
            onBerryCollected(b.amount);
          }
        }
      }
    },
  };
}
