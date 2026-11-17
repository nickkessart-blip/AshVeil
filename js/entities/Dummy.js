import * as THREE from 'three';
import { Unit } from './Unit.js';

export class Dummy extends Unit {
  constructor(opts = {}) {
    super({
      x: opts.x, z: opts.z,
      color: 0xa04040, radius: 0.45, height: 1.8, speed: 0,
      maxHp: opts.maxHp ?? 300,
      creatureType: 'monster'
    });
    this.isDummy = true;
    this.stats = { armor: 0 };
    this.deathTimer = 0;
    this.mesh.name = 'dummy';
  }

  update(dt, heightmap) {
    const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
    this.position.y = groundY;
    this.mesh.position.set(this.position.x, groundY, this.position.z);
    this.shadow.setPosition(this.position.x, groundY, this.position.z);

    if (this.hp <= 0) {
      this.deathTimer += dt;
      this.mesh.rotation.z = Math.min(Math.PI / 2, this.deathTimer * 3);
    }
  }
}
