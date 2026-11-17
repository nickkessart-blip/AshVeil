import * as THREE from 'three';
import { MAP_W, MAP_H } from '../config.js';

export class Map {
  constructor(scene, heightmap) {
    this.scene = scene;
    this.heightmap = heightmap;
    this.mesh = null;
    this._build();
  }

  _build() {
    const segs = 200;
    const geo = new THREE.PlaneGeometry(MAP_W, MAP_H, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = [];

    const cWater = new THREE.Color(0x2a5a8a);
    const cSand = new THREE.Color(0x8a7a50);
    const cLane = new THREE.Color(0x9a8a50);
    const cJungle = new THREE.Color(0x3a5a24);
    const cHill = new THREE.Color(0x5a4a2a);
    const cRock = new THREE.Color(0x6a6a6a);
    const cBase = new THREE.Color(0x8a8a8a);

    const blueBase = { x: MAP_W * 0.20, z: MAP_H * 0.50 };
    const redBase = { x: MAP_W * 0.80, z: MAP_H * 0.50 };

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);

      const hx = x + MAP_W / 2;
      const hz = z + MAP_H / 2;

      const h = this.heightmap.getHeightAt(hx, hz);
      pos.setY(i, h);

      const dBase = Math.min(
        Math.hypot(hx - blueBase.x, hz - blueBase.z),
        Math.hypot(hx - redBase.x, hz - redBase.z)
      );

      let color = new THREE.Color();
      if (dBase < Math.min(MAP_W, MAP_H) * 0.12) {
        color.copy(cBase);
      } else if (h < -0.5) {
        color.copy(cWater);
      } else if (h < -0.1) {
        color.copy(cSand);
      } else if (h < 0.15) {
        color.copy(cLane);
      } else if (h < 1.0) {
        color.copy(cLane).lerp(cJungle, (h - 0.15) / 0.85);
      } else if (h < 2.0) {
        color.copy(cJungle).lerp(cHill, (h - 1.0) / 1.0);
      } else {
        color.copy(cRock);
      }

      colors.push(color.r, color.g, color.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(MAP_W / 2, 0, MAP_H / 2);
    this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
  }
}
