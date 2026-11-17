import * as THREE from 'three';
import { Unit } from './Unit.js';

export class Tower extends Unit {
  constructor(opts = {}) {
    super({
      x: opts.x, z: opts.z,
      radius: 0.7, height: 3.5,
      speed: 0,
      maxHp: opts.maxHp ?? 800,
      color: opts.faction === 'red' ? 0xa04040 : 0x4060a0,
      creatureType: 'structure',
      faction: opts.faction ?? 'neutral'
    });
    this.isTower = true;
    this.range = opts.range ?? 8;
    this.damage = opts.damage ?? 80;
    this.attackCooldownMax = opts.attackCooldown ?? 1.5;
    this.attackCooldown = 0;
    this.target = null;
    this.mesh.name = 'tower:' + this.faction;

    const eyeColor = this.faction === 'red' ? 0xff4040 : 0x4080ff;
    const eyeGeo = new THREE.SphereGeometry(0.35, 12, 8);
    const eyeMat = new THREE.MeshLambertMaterial({
      color: eyeColor, emissive: eyeColor, emissiveIntensity: 0.5
    });
    this._eye = new THREE.Mesh(eyeGeo, eyeMat);
    this._eye.position.y = this.height + 0.3;
    this.mesh.add(this._eye);

    const barrelGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.7, 6);
    barrelGeo.rotateX(Math.PI / 2);
    const barrelMat = new THREE.MeshLambertMaterial({ color: eyeColor });
    this._barrel = new THREE.Mesh(barrelGeo, barrelMat);
    this._barrel.position.z = 0.45;
    this._eye.add(this._barrel);
  }

  _priorityOf(e) {
    if (e.creatureType === 'humanoid') return 0;
    if (e.creatureType === 'structure') return 2;
    return 1;
  }

  _findTarget(enemies) {
    let best = null;
    let bestPrio = Infinity;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (!e || e === this || e.hp <= 0) continue;
      if (e.faction === this.faction) continue;
      const dx = e.position.x - this.position.x;
      const dz = e.position.z - this.position.z;
      const d = Math.hypot(dx, dz);
      if (d > this.range + (e.radius || 0.4)) continue;
      const prio = this._priorityOf(e);
      if (prio < bestPrio || (prio === bestPrio && d < bestDist)) {
        best = e;
        bestPrio = prio;
        bestDist = d;
      }
    }
    return best;
  }

  update(dt, opts = {}) {
    const { heightmap, enemies, onHit, vfx } = opts;

    const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
    this.position.y = groundY;
    this.mesh.position.set(this.position.x, groundY, this.position.z);
    this.shadow.setPosition(this.position.x, groundY, this.position.z);

    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    if (this.hp <= 0) {
      if (this._eye) this._eye.material.emissiveIntensity = 0;
      return;
    }

    this.target = this._findTarget(enemies || []);

    if (this.target) {
      const dx = this.target.position.x - this.position.x;
      const dz = this.target.position.z - this.position.z;
      const yaw = Math.atan2(dx, dz);
      this.mesh.rotation.y = yaw;

      if (this.attackCooldown <= 0) {
        if (onHit) onHit(this.target, this.damage, this);
        if (vfx) {
          vfx.burst(
            {
              x: this.target.position.x,
              y: this.target.position.y + (this.target.height || 1.8) * 0.5,
              z: this.target.position.z
            },
            this.faction === 'red' ? 0xff4040 : 0x4080ff,
            5
          );
        }
        this.attackCooldown = this.attackCooldownMax;
      }
    }
  }
}
