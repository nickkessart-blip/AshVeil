import * as THREE from 'three';

export class BlobShadow {
  constructor(radius = 0.5, opacity = 0.35) {
    const geo = new THREE.CircleGeometry(radius, 24);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity,
      depthWrite: false
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'blobShadow';
    this.mesh.renderOrder = 1;
    this._yOffset = 0.02;
  }

  setPosition(x, groundY, z) {
    this.mesh.position.set(x, groundY + this._yOffset, z);
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
