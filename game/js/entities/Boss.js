import * as THREE from 'three';
import { Unit } from './Unit.js';
import { BOSS } from '../config.js';
import {hasLineOfFire} from '../combat/Targeting.js';

// Neutral siege construct. The gameplay slot is still named "boss" in balance
// data for backwards compatibility, but the presentation is now industrial / sci-fi.
export class Boss extends Unit {
  constructor(opts = {}) {
    super({
      x: opts.x, z: opts.z,
      radius: 1.2, height: 3.5, speed: 0,
      maxHp: BOSS.maxHp,
      color: 0x242a31,
      creatureType: 'machine',
      faction: 'neutral'
    });
    this.isBoss = true;
    this._body.visible=false;
    this.damage = BOSS.damage;
    this.range = BOSS.range;
    this.attackCooldownMax = BOSS.attackCooldown;
    this.pending=null;this.idleTime=0;this.engaged=false;
    this.attackCooldown = 0;
    this.mesh.name = 'neutral-siege-core';
    this._pulse = 0;

    if (this._body?.material) {
      this._body.material.color.setHex(0x202832);
      this._body.material.emissive?.setHex(0x092334);
    }

    const metal = new THREE.MeshStandardMaterial({ color: 0x303944, roughness: 0.48, metalness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0c1117, roughness: 0.7, metalness: 0.45 });
    const energy = new THREE.MeshStandardMaterial({
      color: 0xffa63a, emissive: 0xff7a16, emissiveIntensity: 1.8,
      roughness: 0.2, metalness: 0.3
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.72, 1.15), metal);
    chassis.position.y = 1.72;
    this.mesh.add(chassis);

    const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 9), energy);
    core.position.set(0, 1.78, 0.62);
    this.mesh.add(core);
    this._core = core;

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.9, 0.4, 8), dark);
    crown.position.y = 2.35;
    this.mesh.add(crown);

    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.0, 0.42), metal);
      arm.position.set(side * 1.03, 1.48, 0.02);
      arm.rotation.z = side * 0.12;
      this.mesh.add(arm);

      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.12, 8), dark);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(side * 1.03, 1.65, 0.62);
      this.mesh.add(cannon);

      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 8), energy);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(side * 1.03, 1.65, 1.18);
      this.mesh.add(muzzle);
    }

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.055, 8, 24), energy.clone());
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.62;
    this.mesh.add(ring);
    this._ring = ring;
  }

  update(dt, opts = {}) {
    const {heightmap,enemies=[],onHit,vfx}=opts;
    const gy=heightmap.getHeightAt(this.position.x,this.position.z);
    this.position.y=gy;this.mesh.position.set(this.position.x,gy,this.position.z);this.shadow.setPosition(this.position.x,gy,this.position.z);
    if(this.hp<=0){this.pending=null;return;}
    this._pulse+=dt;if(this._ring)this._ring.rotation.z+=dt*.65;
    if(this._core)this._core.scale.setScalar(1+Math.sin(this._pulse*4)*.06);
    this.attackCooldown=Math.max(0,this.attackCooldown-dt);
    const candidates=enemies.filter(e=>e!==this&&e.hp>0&&!e.isDead&&['blue','red'].includes(e.faction)&&this.position.distanceTo(e.position)<=BOSS.aggroRange&&hasLineOfFire(heightmap,this,e));
    const attacker=this.lastAttacker;
    if(candidates.some(e=>e===attacker||e.position.distanceTo(this.position)<=this.range))this.engaged=true;
    if(this.pending){
      this.pending.remaining-=dt;
      if(this.pending.remaining<=0){const impact=this.pending;this.pending=null;
        for(const e of candidates)if(Math.hypot(e.position.x-impact.x,e.position.z-impact.z)<=impact.radius+(e.radius||.4))onHit?.(e,this.damage,this);
        vfx?.burst({x:impact.x,y:gy+.1,z:impact.z},0xff8a24,12);
      }
    }
    if(!candidates.length){this.idleTime+=dt;if(this.idleTime>=BOSS.resetDelay){this.hp=Math.min(this.maxHp,this.hp+this.maxHp*BOSS.resetRegen*dt);this.engaged=false;this.pending=null;}return;}
    this.idleTime=0;if(!this.engaged||this.pending||this.attackCooldown>0)return;
    const target=candidates.includes(attacker)?attacker:candidates.sort((a,b)=>a.position.distanceTo(this.position)-b.position.distanceTo(this.position))[0];
    this.mesh.rotation.y=Math.atan2(target.position.x-this.position.x,target.position.z-this.position.z);
    this.pending={x:target.position.x,z:target.position.z,radius:BOSS.blastRadius,remaining:BOSS.telegraphDuration};
    vfx?.zone({x:this.pending.x,y:heightmap.getHeightAt(this.pending.x,this.pending.z),z:this.pending.z},BOSS.blastRadius,BOSS.telegraphDuration,0xff6844);
    this.attackCooldown=this.attackCooldownMax;
  }
}
