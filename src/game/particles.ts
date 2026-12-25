import * as THREE from 'three';

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  grow: number;
  gravity: number;
  color: THREE.Color;
}

const _dummy = new THREE.Object3D();

export class ParticlePool {
  public readonly mesh: THREE.InstancedMesh;
  private readonly particles: Particle[] = [];
  private cursor = 0;

  constructor(maxCount = 260) {
    const geo = new THREE.BoxGeometry(0.32, 0.32, 0.32);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 });
    this.mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < maxCount; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        pos: new THREE.Vector3(0, -500, 0),
        vel: new THREE.Vector3(),
        scale: 0,
        grow: 0,
        gravity: 0,
        color: new THREE.Color('#ffffff'),
      });
      _dummy.position.set(0, -500, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
      this.mesh.setColorAt(i, this.particles[i].color);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: string,
    maxLife = 0.45,
    scale = 1,
    grow = 0.8,
    gravity = -8,
  ): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    p.active = true;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.pos.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.scale = scale;
    p.grow = grow;
    p.gravity = gravity;
    p.color.set(colorHex);
    this.mesh.setColorAt(this.cursor === 0 ? this.particles.length - 1 : this.cursor - 1, p.color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public burst(x: number, y: number, z: number, colorHex: string, count = 12, speed = 8): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const up = 2 + Math.random() * speed * 0.7;
      const sp = speed * (0.4 + Math.random() * 0.7);
      this.spawn(
        x,
        y,
        z,
        Math.cos(a) * sp,
        up,
        Math.sin(a) * sp,
        colorHex,
        0.35 + Math.random() * 0.35,
        0.9 + Math.random() * 0.7,
        -0.5,
        -14,
      );
    }
  }

  public update(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -500, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.mesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      const s = Math.max(0.01, p.scale * (1 + p.grow * t) * (1 - t * 0.85));
      _dummy.position.copy(p.pos);
      _dummy.scale.setScalar(s);
      _dummy.rotation.set(t * 4, t * 3, 0);
      _dummy.updateMatrix();
      this.mesh.setMatrixAt(i, _dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
