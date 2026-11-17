import * as THREE from 'three';
import { Unit } from './Unit.js';
import { MINIONS } from '../config.js';

export class Minion extends Unit {
  constructor(opts = {}) {
    const isRanged = opts.type === 'ranged';
    const cfg = isRanged ? MINIONS.ranged : MINIONS.melee;
    const color = opts.faction === 'red' ? cfg.colorRed : cfg.colorBlue;
    super({
      x: opts.x, z: opts.z,
      radius: cfg.radius,
      height: cfg.height,
      speed: cfg.moveSpeed,
      maxHp: cfg.maxHp,
      color,
      creatureType: 'minion',
      faction: opts.faction
    });
    this.isMinion = true;
    this.minionType = opts.type || 'melee';
    this.lane = opts.lane;
    this.cfg = cfg;
    this.stats = { armor: cfg.armor };
    this.attackDamage = cfg.attackDamage;
    this.attackRange = cfg.attackRange;
    this.attackCooldownMax = 1 / cfg.attackSpeed;
    this.attackCooldown = 0;
    this.waypoints = opts.waypoints || [];
    this.wpIndex = 1;
    this.target = null;
    this.mesh.name = 'minion:' + this.faction + ':' + this.minionType;

    if (isRanged) {
      const staffGeo = new THREE.BoxGeometry(0.06, 0.9, 0.06);
      const staffMat = new THREE.MeshLambertMaterial({ color: 0xffe0a0 });
      const staff = new THREE.Mesh(staffGeo, staffMat);
      staff.position.set(this.radius + 0.15, 0.9, 0.05);
      staff.rotation.z = 0.15;
      this.mesh.add(staff);
    }
  }

  update(dt, opts = {}) {
    const { heightmap, enemies, allUnits, onHit } = opts;

    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    if (this.hp <= 0) {
      if (heightmap) {
        const gy = heightmap.getHeightAt(this.position.x, this.position.z);
        this.position.y = gy;
        this.mesh.position.set(this.position.x, gy, this.position.z);
      }
      return;
    }

    this.target = this._findTarget(enemies || []);

    if (this.target) {
      const dx = this.target.position.x - this.position.x;
      const dz = this.target.position.z - this.position.z;
      this.mesh.rotation.y = Math.atan2(dx, dz);

      if (this.attackCooldown <= 0) {
        if (onHit) onHit(this.target, this.attackDamage, this);
        this.attackCooldown = this.attackCooldownMax;
      }
    } else {
      this._moveAlongWaypoints(dt, heightmap, allUnits);
    }

    if (heightmap) {
      const gy = heightmap.getHeightAt(this.position.x, this.position.z);
      this.position.y = gy;
      this.mesh.position.set(this.position.x, gy, this.position.z);
      this.shadow.setPosition(this.position.x, gy, this.position.z);
    }
  }

  _moveAlongWaypoints(dt, heightmap, allUnits) {
    if (!heightmap) return;
    if (this.wpIndex >= this.waypoints.length) return;
    
    const wp = this.waypoints[this.wpIndex];
    const dx = wp[0] - this.position.x;
    const dz = wp[1] - this.position.z;
    const dist = Math.hypot(dx, dz);
    
    if (dist < 0.5) {
      this.wpIndex += 1;
      return;
    }
    
    const step = this.speed * dt;
    const nx = this.position.x + (dx / dist) * step;
    const nz = this.position.z + (dz / dist) * step;
    
    // Используем жесткую коллизию из базового класса
    if (this.canMoveTo(nx, nz, allUnits, heightmap)) {
      this.position.x = nx;
      this.position.z = nz;
      this.mesh.rotation.y = Math.atan2(dx, dz);
    }
  }

  _findTarget(enemies) {
    let best = null;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (e === this) continue;
      if (!e || e.hp <= 0) continue;
      if (e.faction === this.faction) continue;
      const dx = e.position.x - this.position.x;
      const dz = e.position.z - this.position.z;
      const d = Math.hypot(dx, dz);
      if (d > this.attackRange + (e.radius || 0.4)) continue;
      if (d < bestDist) {
        best = e;
        bestDist = d;
      }
    }
    return best;
  }
}
