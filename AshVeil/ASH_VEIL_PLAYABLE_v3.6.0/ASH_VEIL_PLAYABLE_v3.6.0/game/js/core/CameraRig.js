import * as THREE from 'three';
import { CAMERA, MAP_W, MAP_H } from '../config.js';

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.azimuth = CAMERA.azimuth;
    this.elevation = CAMERA.elevation;
    this.zoomLevels = CAMERA.zoomLevels;
    this.zoomIndex = CAMERA.defaultZoom;

    this.target = new THREE.Vector3();
    this.desiredTarget = new THREE.Vector3();
    this._edgeOffset = new THREE.Vector3();
    this._offset = new THREE.Vector3();

    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._snap = true;

    this._recalcOffset();
  }

  _recalcOffset() {
    const d = this.zoomLevels[this.zoomIndex];
    const ce = Math.cos(this.elevation);
    const se = Math.sin(this.elevation);
    this._offset
      .set(Math.sin(this.azimuth) * ce, se, Math.cos(this.azimuth) * ce)
      .multiplyScalar(d);
  }

  setTarget(v) {
    this.desiredTarget.copy(v);
  }

  snap() {
    this._snap = true;
  }

  resetEdgeOffset() {
    this._edgeOffset.set(0, 0, 0);
  }

  zoom(dir) {
    const next = this.zoomIndex + dir;
    this.zoomIndex = Math.max(0, Math.min(this.zoomLevels.length - 1, next));
    this._recalcOffset();
  }

  getForwardRight() {
    this._forward
      .set(-Math.sin(this.azimuth), 0, -Math.cos(this.azimuth))
      .normalize();
    this._right.copy(this._forward).cross(this._up).normalize();
    return { forward: this._forward, right: this._right };
  }

  update(dt, opts = {}) {
    const { heroPos, heightmap } = opts;

    // Камера жёстко следует за героем — без edge-pan.
    this._edgeOffset.set(0, 0, 0);

    if (heroPos) {
      this.desiredTarget.x = heroPos.x;
      this.desiredTarget.z = heroPos.z;
    }

    if (this._snap) {
      this.target.copy(this.desiredTarget);
      this._snap = false;
    } else {
      const tf = 1 - Math.exp(-CAMERA.followLerp * dt);
      this.target.lerp(this.desiredTarget, tf);
    }

    this.target.x = Math.max(0, Math.min(MAP_W - 1, this.target.x));
    this.target.z = Math.max(0, Math.min(MAP_H - 1, this.target.z));

    if (heightmap) {
      this.target.y = heightmap.getHeightAt(this.target.x, this.target.z);
    }

    this.camera.position.copy(this.target).add(this._offset);

    if (heightmap) {
      const camGround = heightmap.getHeightAt(this.camera.position.x, this.camera.position.z);
      const minY = camGround + CAMERA.groundClearance;
      if (this.camera.position.y < minY) this.camera.position.y = minY;
    }

    this.camera.lookAt(this.target);
  }

  getAimPoint(mouse,heroPos,out=new THREE.Vector3()){
    this._ndc.set(mouse.x/window.innerWidth*2-1,-mouse.y/window.innerHeight*2+1);this._raycaster.setFromCamera(this._ndc,this.camera);const ray=this._raycaster.ray;const t=((heroPos?.y??0)-ray.origin.y)/ray.direction.y;if(!Number.isFinite(t)||t<=0)return out.copy(heroPos);return out.copy(ray.direction).multiplyScalar(t).add(ray.origin);
  }

  // Направление от героя к точке под курсором на горизонтальной плоскости
  // на текущей высоте героя. Это сохраняет точный aim на возвышенностях.
  getAimDirection(mouse, heroPos, out) {
    this._ndc.set(
      (mouse.x / window.innerWidth) * 2 - 1,
      -(mouse.y / window.innerHeight) * 2 + 1
    );
    this._raycaster.setFromCamera(this._ndc, this.camera);

    const ray = this._raycaster.ray;
    const dy = ray.direction.y;
    if (Math.abs(dy) < 1e-6) return out; // луч параллелен земле

    const planeY = heroPos?.y ?? 0;
    const t = (planeY - ray.origin.y) / dy;
    if (t <= 0) return out; // плоскость позади камеры

    const px = ray.origin.x + ray.direction.x * t;
    const pz = ray.origin.z + ray.direction.z * t;

    const dx = px - heroPos.x;
    const dz = pz - heroPos.z;
    const len2 = dx * dx + dz * dz;

    // Точка под курсором слишком близко к герою — не дёргаем направление.
    if (len2 < 1.0) return out;

    out.set(dx, 0, dz).normalize();
    return out;
  }
}
