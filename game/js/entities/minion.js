import * as THREE from 'three';
import { Unit } from './Unit.js';
import {isAttackable,hasLineOfFire} from '../combat/Targeting.js';
import { MINIONS, PROJECTILES } from '../config.js';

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

    // Surviving Shards of War screenshots show small light-grey combat drones
    // with bright cyan/red circular sensors rather than dark humanoid creeps.
    this._body.visible = false;
    const teamColor = this.faction === 'red' ? 0xff6437 : 0x38cfff;
    const shellMat = new THREE.MeshLambertMaterial({ color: 0xd6d8d8 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x32363a });

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(this.radius * 0.78, 12, 8),
      shellMat
    );
    shell.scale.set(1.28, 0.72, 1.02);
    shell.position.y = this.height * 0.53;
    shell.castShadow = true;
    this.mesh.add(shell);

    const sensor = new THREE.Mesh(
      new THREE.CylinderGeometry(this.radius * 0.31, this.radius * 0.31, 0.07, 16),
      new THREE.MeshBasicMaterial({ color: teamColor })
    );
    sensor.rotation.x = Math.PI / 2;
    sensor.position.set(0, this.height * 0.55, this.radius * 0.78);
    this.mesh.add(sensor);

    const sensorRing = new THREE.Mesh(
      new THREE.TorusGeometry(this.radius * 0.37, 0.035, 5, 20),
      new THREE.MeshBasicMaterial({ color: 0x202326 })
    );
    sensorRing.position.copy(sensor.position);
    sensorRing.rotation.x = Math.PI / 2;
    this.mesh.add(sensorRing);

    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.58), darkMat);
      arm.position.set(sx * this.radius * 0.82, this.height * 0.43, 0.04);
      arm.rotation.y = sx * 0.18;
      this.mesh.add(arm);
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), shellMat);
      pod.position.set(sx * this.radius * 0.98, this.height * 0.42, 0.29);
      this.mesh.add(pod);
    }

    if (isRanged) {
      const gun = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.92), darkMat);
      gun.position.set(0, this.height * 0.78, 0.36);
      this.mesh.add(gun);
      const muzzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.10, 0.10, 0.12, 10),
        new THREE.MeshBasicMaterial({ color: teamColor })
      );
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(0, this.height * 0.78, 0.87);
      this.mesh.add(muzzle);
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

    this.target = this._findTarget(enemies || [],heightmap);

    if (this.target) {
      const dx = this.target.position.x - this.position.x;
      const dz = this.target.position.z - this.position.z;
      this.mesh.rotation.y = Math.atan2(dx, dz);

      if (this.attackCooldown <= 0) {
        if(this.minionType==='ranged'&&opts.projectiles){
          const dx=this.target.position.x-this.position.x,dz=this.target.position.z-this.position.z;
          const fired=opts.projectiles.shoot({source:this,direction:{x:dx,z:dz},range:this.attackRange+(this.target.radius||.4),speed:PROJECTILES.speed,radius:PROJECTILES.radius,hit:target=>onHit?.(target,this.attackDamage,this),color:this.faction==='red'?0xff9e5b:0xb9e6ff});
          if(!fired)return;
        }else onHit?.(this.target,this.attackDamage,this);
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
    }else{
      const yaw=Math.atan2(dx,dz),sign=Math.sin(this.position.x*17+this.position.z*9)>=0?1:-1;
      for(const angle of [.8,-.8,1.25,-1.25,1.6,-1.6]){const a=yaw+angle*sign,x=this.position.x+Math.sin(a)*step,z=this.position.z+Math.cos(a)*step;if(this.canMoveTo(x,z,allUnits,heightmap)){this.position.x=x;this.position.z=z;this.mesh.rotation.y=a;break;}}
    }
  }

  _findTarget(enemies,heightmap) {
    let best = null;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (e === this) continue;
      if (!e || e.hp <= 0) continue;
      if (!isAttackable(this,e)||!hasLineOfFire(heightmap,this,e)) continue;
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
