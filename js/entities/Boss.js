import * as THREE from 'three';
import { Unit } from './Unit.js';
import { BOSS } from '../config.js';

export class Boss extends Unit {
  constructor(opts = {}) {
    super({
      x: opts.x, z: opts.z,
      radius: 1.2, height: 3.5, speed: 0,
      maxHp: BOSS.maxHp,
      color: 0x6a4a2a,
      creatureType: 'monster',
      faction: 'neutral'
    });
    this.isBoss = true;
    this.damage = BOSS.damage;
    this.range = BOSS.range;
    this.attackCooldownMax = 2.0;
    this.attackCooldown = 0;
    this.mesh.name = 'boss';
    
    const eyeColor = 0xffaa00;
    const eyeGeo = new THREE.SphereGeometry(0.4, 8, 8);
    const eyeMat = new THREE.MeshLambertMaterial({ color: eyeColor, emissive: eyeColor });
    this._eye = new THREE.Mesh(eyeGeo, eyeMat);
    this._eye.position.y = this.height - 0.5;
    this.mesh.add(this._eye);
  }

  update(dt, opts = {}) {
    const { heightmap, enemies, onHit, vfx } = opts;
    
    const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
    this.position.y = groundY;
    this.mesh.position.set(this.position.x, groundY, this.position.z);
    this.shadow.setPosition(this.position.x, groundY, this.position.z);

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.hp <= 0) return;

    let target = null;
    let bestDist = this.range;
    for (const e of enemies) {
      if (e === this || !e || e.hp <= 0) continue;
      const dx = e.position.x - this.position.x;
      const dz = e.position.z - this.position.z;
      const d = Math.hypot(dx, dz);
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }

    if (target) {
      this.mesh.rotation.y = Math.atan2(target.position.x - this.position.x, target.position.z - this.position.z);
      if (this.attackCooldown <= 0) {
        if (onHit) onHit(target, this.damage, this);
        if (vfx) vfx.burst({ x: target.position.x, y: target.position.y + 1, z: target.position.z }, 0xffaa00, 8);
        this.attackCooldown = this.attackCooldownMax;
      }
    }
  }
}
