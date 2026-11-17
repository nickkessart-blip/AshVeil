import * as THREE from 'three';
import { Hero } from './Hero.js';
import { MAP_W, MAP_H } from '../config.js';
import { createBotTree } from '../ai/BotBrain.js';

export class Bot extends Hero {
  constructor(data, opts = {}) {
    super(data, opts);
    this.isBot = true;
    this.lane = opts.lane || 'mid';
    this.attackCooldown = 0;
    this.speed = 3.5;

    this.thinkTimer = 0;
    this.waypoints = this._buildWaypoints();
    this.wpIndex = 1;
    this.basePos = new THREE.Vector3(opts.x, 0, opts.z);
    this.brain = createBotTree();
  }

  _buildWaypoints() {
    const bx = MAP_W * 0.20 + 6;
    const bz = MAP_H * 0.50;
    const rx = MAP_W * 0.80 - 6;
    const rz = MAP_H * 0.50;
    const topZ = MAP_H * 0.80;
    const botZ = MAP_H * 0.20;

    if (this.faction === 'blue') {
      if (this.lane === 'top') return [[bx, bz], [bx, topZ], [rx, topZ], [rx, rz]];
      if (this.lane === 'bot') return [[bx, bz], [bx, botZ], [rx, botZ], [rx, rz]];
      return [[bx, bz], [rx, rz]];
    } else {
      if (this.lane === 'top') return [[rx, rz], [rx, topZ], [bx, topZ], [bx, bz]];
      if (this.lane === 'bot') return [[rx, rz], [rx, botZ], [bx, botZ], [bx, bz]];
      return [[rx, rz], [bx, bz]];
    }
  }

  updateAI(dt, allUnits, heightmap, cameraRig, executor, buffs) {
    if (this.isDead) {
      super.update(dt, { isDown: () => false }, heightmap, cameraRig, { allUnits, slowed: 0 });
      return;
    }
    if (this.hp <= 0) return;

    this.thinkTimer -= dt;
    const canThink = this.thinkTimer <= 0;
    if (canThink) this.thinkTimer = 0.5;

    let target = null;
    let minDist = 9999;
    for (const u of allUnits) {
      if (u === this || u.hp <= 0 || u.isDead || u.faction === this.faction) continue;
      const dist = Math.hypot(u.position.x - this.position.x, u.position.z - this.position.z);
      if (dist < minDist) {
        minDist = dist;
        target = u;
      }
    }
    
    if (minDist > 8) target = null;

    if (canThink && target && minDist < 5 && this.mana > 40 && Math.random() < 0.2) {
      this._facing.set(target.position.x - this.position.x, 0, target.position.z - this.position.z).normalize();
      this.tryCastAbility('rmb', this._facing, executor);
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    const ctx = {
      bot: this,
      dt,
      target,
      distToTarget: minDist,
      allUnits,
      heightmap,
      executor,
      buffs
    };

    this.brain.tick(ctx);

    super.update(dt, { isDown: () => false }, heightmap, cameraRig, { allUnits, slowed: buffs ? buffs.isSlowed(this) : 0 });
  }
}
