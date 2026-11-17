import * as THREE from 'three';
import { Unit } from './Unit.js';

export class Nexus extends Unit {
  constructor(opts = {}) {
    super({
      x: opts.x, z: opts.z,
      radius: 1.5, height: 3.0,
      speed: 0,
      maxHp: opts.maxHp ?? 5000,
      color: opts.faction === 'red' ? 0xc23b3b : 0x3b6ac2,
      creatureType: 'structure',
      faction: opts.faction ?? 'neutral'
    });
    this.isNexus = true;
    this._rotationSpeed = 0.4;
    this._pulseTime = 0;
    this.mesh.name = 'nexus:' + this.faction;

    const color = this.faction === 'red' ? 0xff4040 : 0x4080ff;
    const crystalGeo = new THREE.OctahedronGeometry(this.radius * 0.85, 0);
    const crystalMat = new THREE.MeshLambertMaterial({
      color, emissive: color, emissiveIntensity: 0.4
    });
    this._crystal = new THREE.Mesh(crystalGeo, crystalMat);
    this._crystal.position.y = this.height + 0.7;
    this._crystal.scale.set(1, 1.7, 1);
    this.mesh.add(this._crystal);

    const ringGeo = new THREE.TorusGeometry(this.radius * 1.05, 0.12, 8, 24);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshLambertMaterial({ color: 0x3a3a40 });
    this._ring = new THREE.Mesh(ringGeo, ringMat);
    this._ring.position.y = this.height + 0.7;
    this.mesh.add(this._ring);
  }

  update(dt, heightmap) {
    const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
    this.position.y = groundY;
    this.mesh.position.set(this.position.x, groundY, this.position.z);
    this.shadow.setPosition(this.position.x, groundY, this.position.z);

    if (this.hp <= 0) {
      if (this._crystal) this._crystal.material.emissiveIntensity = 0;
      return;
    }

    this._pulseTime += dt;
    if (this._crystal) {
      this._crystal.rotation.y += dt * this._rotationSpeed;
      const pulse = 1 + Math.sin(this._pulseTime * 2) * 0.05;
      this._crystal.scale.set(pulse, 1.7 * pulse, pulse);
    }
    if (this._ring) {
      this._ring.rotation.z += dt * this._rotationSpeed * 1.5;
    }
  }
}
