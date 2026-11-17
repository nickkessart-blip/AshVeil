import * as THREE from 'three';
import { VFX } from '../config.js';

export class VFXPlayer {
  constructor(scene) {
    this.scene = scene;
    this.active = [];
    this._boltPool=[];this._boltMaterials=new Map();this._boltGeometry=null;
    this._tmp = new THREE.Vector3();
  }

  _spawn(mesh, ttl, onUpdate) {
    this.scene.add(mesh);
    this.active.push({ mesh, ttl, t: 0, onUpdate });
  }

  bolt(state,color){
    if(!this._boltGeometry)this._boltGeometry=new THREE.CylinderGeometry(.045,.075,.7,4);
    if(!this._boltMaterials.has(color))this._boltMaterials.set(color,new THREE.MeshBasicMaterial({color}));
    const mesh=this._boltPool.pop()||new THREE.Mesh(this._boltGeometry);mesh.material=this._boltMaterials.get(color);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(state.dx,0,state.dz));this.scene.add(mesh);
    let disposed=false;const move=p=>mesh.position.set(p.x,p.y,p.z);move(state);return{move,dispose:()=>{if(disposed)return;disposed=true;this.scene.remove(mesh);this._boltPool.push(mesh);}};
  }

  zone(pos,radius,duration,color=0xe4874b){
    const geometry=new THREE.RingGeometry(radius*.94,radius,40);geometry.rotateX(-Math.PI/2);const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}));mesh.position.set(pos.x,pos.y+.08,pos.z);this._spawn(mesh,duration,(m,t,p)=>{m.material.opacity=.65+Math.sin(p*Math.PI*2)*.08;});
  }

  flash(entity, color = 0xffffff) {
    if (!entity || !entity.mesh) return;
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false
    });
    const geo = new THREE.SphereGeometry((entity.radius || 0.45) * 1.4, 8, 6);
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(entity.mesh.position);
    m.position.y += (entity.height || 1.8) * 0.5;
    this._spawn(m, VFX.hitFlashDur, (mesh, t, p) => {
      mesh.material.opacity = 0.9 * (1 - p);
      mesh.scale.setScalar(1 + p * 0.5);
    });
  }

  // Плоский сектор на земле. rotation.y = aimRad — 0 = +Z.
  // rotateX(+π/2): (0, range) в 2D → (0, 0, +range) в 3D. Без минуса!
  arc(origin, aimRad, range, arcRad, color = 0xffd070) {
    const seg = 20;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    for (let i = 0; i <= seg; i++) {
      const a = -arcRad / 2 + (arcRad * i) / seg;
      shape.lineTo(Math.sin(a) * range, Math.cos(a) * range);
    }
    shape.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(origin.x, origin.y + 0.05, origin.z);
    m.rotation.y = aimRad;
    this._spawn(m, VFX.arcDur, (mesh, t, p) => {
      mesh.material.opacity = 0.35 * (1 - p);
    });
  }

  burst(pos, color = 0xffaa33, count = VFX.burstCount) {
    const group = new THREE.Group();
    group.position.copy(pos);
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(geo, mat.clone());
      const a = (Math.PI * 2 * i) / count;
      p.userData.v = new THREE.Vector3(Math.cos(a) * 3, 2 + Math.random() * 2, Math.sin(a) * 3);
      group.add(p);
    }
    this._spawn(group, VFX.burstDur, (g, t, prog, dt) => {
      for (const p of g.children) {
        p.position.addScaledVector(p.userData.v, dt * (1 - prog));
        p.userData.v.y -= 10 * dt;
        p.material.opacity = 1 - prog;
      }
    });
  }


  beam(from, to, color = 0x31b4ff) {
    const a = new THREE.Vector3(from.x, from.y, from.z);
    const b = new THREE.Vector3(to.x, to.y, to.z);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len <= 0.001) return;

    const geo = new THREE.CylinderGeometry(0.035, 0.035, len, 5);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(mid);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    this._spawn(m, 0.09, (mesh, t, p) => {
      mesh.material.opacity = 0.9 * (1 - p);
      mesh.scale.x = mesh.scale.z = 1 + p * 1.8;
    });
  }

  ring(pos, radius = 1.5, color = 0x4aa0ff) {
    const geo = new THREE.RingGeometry(0.1, 0.2, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos.x, pos.y + 0.06, pos.z);
    this._spawn(m, VFX.ringDur, (mesh, t, p) => {
      mesh.scale.setScalar(1 + p * radius * 8);
      mesh.material.opacity = 0.8 * (1 - p);
    });
  }

  update(dt) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      e.t += dt;
      const p = Math.min(1, e.t / e.ttl);
      if (e.onUpdate) e.onUpdate(e.mesh, e.t, p, dt);
      if (e.t >= e.ttl) {
        this.scene.remove(e.mesh);
        e.mesh.traverse(o => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
            else o.material.dispose();
          }
        });
        this.active.splice(i, 1);
      }
    }
  }
}
