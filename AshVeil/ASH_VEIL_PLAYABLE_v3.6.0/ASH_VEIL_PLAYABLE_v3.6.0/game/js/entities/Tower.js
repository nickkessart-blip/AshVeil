import * as THREE from 'three';
import { Unit } from './Unit.js';
import {isAttackable,hasLineOfFire} from '../combat/Targeting.js';
import {STRUCTURES} from '../config.js';

export class Tower extends Unit {
  constructor(opts = {}) {
    super({
      x: opts.x, z: opts.z,
      radius: 0.95, height: 3.5,
      speed: 0,
      maxHp: opts.maxHp ?? STRUCTURES.towerHp,
      color: 0x222326,
      creatureType: 'structure',
      faction: opts.faction ?? 'neutral'
    });
    this.isTower = true;
    this.range = opts.range ?? STRUCTURES.towerRange;
    this.damage = opts.damage ?? STRUCTURES.towerDamage;
    this.attackCooldownMax = opts.attackCooldown ?? STRUCTURES.towerCooldown;
    this.attackCooldown = 0;
    this.target = null;
    this.mesh.name = 'tower:' + this.faction;

    const teamColor = this.faction === 'red' ? 0xff572e : 0x32c8ff;
    this._body.visible = false;

    // Heavy triangular / industrial silhouette with a hot rectangular reactor.
    const foot = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.78, 0.28, 6),
      new THREE.MeshLambertMaterial({ color: 0x3e4242 })
    );
    foot.position.y = 0.14;
    this.mesh.add(foot);

    const coreShell = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 2.45, 1.45),
      new THREE.MeshLambertMaterial({ color: 0x42484a })
    );
    coreShell.position.y = 1.55;
    coreShell.rotation.y = Math.PI / 4;
    this.mesh.add(coreShell);

    const reactor = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 1.12, 0.14),
      new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.96 })
    );
    reactor.position.set(0, 1.28, 1.02);
    this.mesh.add(reactor);
    this._eye = reactor;

    const top = new THREE.Group();
    top.position.y = 3.08;
    this.mesh.add(top);
    this._turret = top;

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 0.58, 1.2),
      new THREE.MeshLambertMaterial({ color: 0x353b3e })
    );
    cap.rotation.y = Math.PI / 4;
    top.add(cap);

    const barrel = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.24, 1.45),
      new THREE.MeshLambertMaterial({ color: 0x555b60 })
    );
    barrel.position.set(0, 0.06, 1.02);
    top.add(barrel);

    const muzzle = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.30, 0.16),
      new THREE.MeshBasicMaterial({ color: teamColor })
    );
    muzzle.position.set(0, 0.06, 1.78);
    top.add(muzzle);

    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 2.15, 0.32),
        new THREE.MeshLambertMaterial({ color: 0x303236 })
      );
      strut.position.set(sx * 0.72, 1.34, -0.12);
      strut.rotation.z = sx * -0.18;
      this.mesh.add(strut);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.34, 1.52, 48),
      new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.34, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.055;
    this.mesh.add(ring);
  }

  _priorityOf(e) {
    if(e.isHero&&e._attackedHeroFaction===this.faction&&(e._aggroRemaining||0)>0)return -1;
    if (e.isMinion) return 0;
    if (e.creatureType === 'humanoid') return 1;
    if (e.creatureType === 'structure') return 3;
    return 2;
  }

  _findTarget(enemies,heightmap) {
    let best = null;
    let bestPrio = Infinity;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (!e || e === this || e.hp <= 0 || e.isDead) continue;
      if (!isAttackable(this,e)||e.faction==='neutral'||!hasLineOfFire(heightmap,this,e)) continue;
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
      if (this._eye) this._eye.material.color.setHex(0x1a1a1a);
      return;
    }

    this.target = this._findTarget(enemies || [],heightmap);
    if (!this.target) return;
    const dx = this.target.position.x - this.position.x;
    const dz = this.target.position.z - this.position.z;
    const yaw = Math.atan2(dx, dz);
    if (this._turret) this._turret.rotation.y = yaw - this.mesh.rotation.y;

    if (this.attackCooldown <= 0) {
      if (onHit) onHit(this.target, this.damage, this);
      if (vfx) {
        vfx.beam(
          { x: this.position.x, y: groundY + 3.2, z: this.position.z },
          { x: this.target.position.x, y: this.target.position.y + (this.target.height || 1.8) * 0.55, z: this.target.position.z },
          this.faction === 'red' ? 0xff642f : 0x40d5ff
        );
        vfx.burst(
          { x: this.target.position.x, y: this.target.position.y + (this.target.height || 1.8) * 0.5, z: this.target.position.z },
          this.faction === 'red' ? 0xff642f : 0x40d5ff,
          5
        );
      }
      this.attackCooldown = this.attackCooldownMax;
    }
  }
}
