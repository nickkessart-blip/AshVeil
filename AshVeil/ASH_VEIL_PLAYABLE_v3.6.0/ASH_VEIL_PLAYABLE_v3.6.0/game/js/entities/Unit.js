import * as THREE from 'three';
import { UNIT } from '../config.js';
import { BlobShadow } from '../fx/BlobShadow.js';

export class Unit {
  constructor(opts = {}) {
    this.radius = opts.radius ?? UNIT.radius;
    this.height = opts.height ?? UNIT.height;
    this.speed = opts.speed ?? UNIT.speed;
    this.maxHp = opts.maxHp ?? 100;
    this.hp = this.maxHp;
    this.creatureType = opts.creatureType ?? 'humanoid';
    this.faction = opts.faction ?? 'neutral';
    this.lastDamageTime = 0;

    this.position = new THREE.Vector3(opts.x ?? 50, 0, opts.z ?? 50);
    this._facing = new THREE.Vector3(0, 0, -1);
    this._tmp = new THREE.Vector3();

    const cylLen = Math.max(0.01, this.height - this.radius * 2);
    const geo = new THREE.CapsuleGeometry(this.radius, cylLen, 6, 12);
    const mat = new THREE.MeshLambertMaterial({
      color: opts.color ?? UNIT.color
    });

    this.mesh = new THREE.Group();
    this.mesh.name = 'unit';
    this.mesh.renderOrder = 2;

    const body = new THREE.Mesh(geo, mat);
    body.position.y = this.height / 2;
    this.mesh.add(body);
    this._body = body;

    const outlineGeo = new THREE.CapsuleGeometry(this.radius, cylLen, 6, 12);
    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0xff3030,
      side: THREE.BackSide,
      depthWrite: false
    });
    this._outline = new THREE.Mesh(outlineGeo, outlineMat);
    this._outline.position.copy(body.position);
    this._outline.scale.setScalar(1.09);
    this._outline.visible = false;
    this.mesh.add(this._outline);

    this.shadow = new BlobShadow(this.radius * 1.3, 0.35);
  }

  setOutline(color) {
    if (!this._outline) return;
    if (color === null || color === undefined) {
      this._outline.visible = false;
    } else {
      this._outline.material.color.setHex(color);
      this._outline.visible = true;
    }
  }

  // Проверка: можно ли сделать шаг в точку nx, nz
  canMoveTo(nx, nz, allUnits, heightmap) {
    if (heightmap && !heightmap.isWalkable(this.position.x, this.position.z, nx, nz, this.radius)) {
      return false;
    }
    if (!allUnits) return true;
    
    for (const other of allUnits) {
      if (other === this || !other || other.hp <= 0) continue;
      const dx = nx - other.position.x;
      const dz = nz - other.position.z;
      const dist = Math.hypot(dx, dz);
      const minDist = this.radius + other.radius;
      
      // Небольшой зазор, чтобы не застревать
      if (dist < minDist - 0.05) {
        return false;
      }
    }
    return true;
  }

  update(dt, input, heightmap, cameraRig, allUnits) {
    const { forward, right } = cameraRig.getForwardRight();

    this._tmp.set(0, 0, 0);
    if (input.isDown('KeyW')) this._tmp.add(forward);
    if (input.isDown('KeyS')) this._tmp.sub(forward);
    if (input.isDown('KeyD')) this._tmp.add(right);
    if (input.isDown('KeyA')) this._tmp.sub(right);

    const len = this._tmp.length();
    if (len > 0.0001) {
      this._tmp.multiplyScalar((this.speed * dt) / len);
      const nx = this.position.x + this._tmp.x;
      const nz = this.position.z + this._tmp.z;
      
      // Жесткая проверка коллизий
      if (this.canMoveTo(nx, nz, allUnits, heightmap)) {
        this.position.x = nx;
        this.position.z = nz;
      } else if(this.canMoveTo(nx,this.position.z,allUnits,heightmap)) {
        this.position.x=nx;
      } else if(this.canMoveTo(this.position.x,nz,allUnits,heightmap)) {
        this.position.z=nz;
      }
    }

    const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
    this.position.y = groundY;
    this.mesh.position.set(this.position.x, groundY, this.position.z);

    if (this._facing.lengthSq() > 0.0001) {
      this.mesh.rotation.y = Math.atan2(this._facing.x, this._facing.z);
    }
    this.shadow.setPosition(this.position.x, groundY, this.position.z);
  }

  dispose() {
    this.mesh.traverse(o => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
        else o.material.dispose();
      }
    });
    this.shadow.dispose();
  }
}
