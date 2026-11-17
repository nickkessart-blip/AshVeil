import * as THREE from 'three';
import { Unit } from './Unit.js';
import {STRUCTURES} from '../config.js';

export class Nexus extends Unit {
  constructor(opts = {}) {
    super({
      x: opts.x, z: opts.z,
      radius: 1.9, height: 4.2,
      speed: 0,
      maxHp: opts.maxHp ?? STRUCTURES.nexusHp,
      color: 0x222427,
      creatureType: 'structure',
      faction: opts.faction ?? 'neutral'
    });
    this.isNexus = true;
    this._pulseTime = 0;
    this.mesh.name = 'nexus:' + this.faction;
    this._body.visible = false;

    const teamColor = this.faction === 'red' ? 0xff5a35 : 0x3fd7ff;
    const dark = new THREE.MeshLambertMaterial({ color: 0x4b5154 });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.4, 0.48, 10), dark);
    plinth.position.y = 0.24;
    this.mesh.add(plinth);

    // Tall spawn / base energy capsule, closer to surviving Empire City shots.
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.72, .35, 8), new THREE.MeshLambertMaterial({ color: 0x697075 }));
    tower.position.y = .8;
    this.mesh.add(tower);

    const window = new THREE.Mesh(
      new THREE.CylinderGeometry(0.94, 1.04, 2.7, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.58, side: THREE.DoubleSide })
    );
    window.position.y = 2.35;
    this.mesh.add(window);
    this._core = window;

    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.35, 8), dark);
    top.position.y = 4.05;
    this.mesh.add(top);

    this._rings = [];
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.78 + i * 0.38, 0.08, 5, 40),
        new THREE.MeshBasicMaterial({ color: teamColor, transparent: true, opacity: 0.46 - i * 0.11 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.56 + i * 3.25;
      this.mesh.add(ring);
      this._rings.push(ring);
    }

    for (const sx of [-1, 1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.25, 0.42), new THREE.MeshLambertMaterial({ color: 0x434a4f }));
      brace.position.set(sx * 1.55, 2.05, 0);
      brace.rotation.z = sx * -0.08;
      this.mesh.add(brace);
    }
  }

  update(dt, heightmap) {
    const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
    this.position.y = groundY;
    this.mesh.position.set(this.position.x, groundY, this.position.z);
    this.shadow.setPosition(this.position.x, groundY, this.position.z);
    this._pulseTime += dt;

    if (this.hp <= 0) {
      if (this._core) this._core.material.opacity = 0.08;
      return;
    }
    const hpRatio = Math.max(0, this.hp / this.maxHp);
    if (this._core) this._core.material.opacity = 0.34 + hpRatio * 0.34 + Math.sin(this._pulseTime * 3.2) * 0.04;
    this._rings.forEach((r, i) => { r.rotation.z += dt * (i === 0 ? 0.38 : -0.28); });
  }
}
