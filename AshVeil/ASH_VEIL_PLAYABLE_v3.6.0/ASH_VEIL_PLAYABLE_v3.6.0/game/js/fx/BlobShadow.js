import * as THREE from 'three';

let texture;
function softTexture(){if(texture||typeof document==='undefined')return texture;const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,3,32,32,31);g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(.5,'rgba(0,0,0,.45)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);texture=new THREE.CanvasTexture(canvas);return texture;}

export class BlobShadow {
  constructor(radius = 0.5, opacity = 0.35) {
    const geo = new THREE.CircleGeometry(radius, 24);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, map:softTexture(),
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
