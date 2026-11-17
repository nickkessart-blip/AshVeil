import * as THREE from 'three';
import {PICKUPS} from '../config.js';
export class HealthPickups {
  constructor(scene,heightmap,vfx,audio){
    this.vfx=vfx;this.audio=audio;this.items=PICKUPS.positions.map(([x,z])=>{
      const group=new THREE.Group();group.position.set(x,heightmap.getHeightAt(x,z)+.35,z);
      const base=new THREE.Mesh(new THREE.CylinderGeometry(.9,1,.16,8),new THREE.MeshLambertMaterial({color:0x454c47}));group.add(base);
      const med=new THREE.Group();const material=new THREE.MeshBasicMaterial({color:0x8ed6a2});
      med.add(new THREE.Mesh(new THREE.BoxGeometry(.22,.65,.16),material));med.add(new THREE.Mesh(new THREE.BoxGeometry(.65,.22,.16),material));med.position.y=.6;group.add(med);scene.add(group);return{x,z,group,med,timer:0};
    });
  }
  update(dt,heroes){for(const item of this.items){item.timer=Math.max(0,item.timer-dt);item.med.visible=item.timer===0;item.med.rotation.y+=dt*.7;if(item.timer)continue;const hero=heroes.find(h=>!h.isDead&&h.hp>0&&(h.hp<h.maxHp-5||h.mana<h.maxMana-5)&&Math.hypot(h.position.x-item.x,h.position.z-item.z)<PICKUPS.radius);if(!hero)continue;hero.hp=Math.min(hero.maxHp,hero.hp+hero.maxHp*PICKUPS.healFraction);hero.mana=Math.min(hero.maxMana,hero.mana+hero.maxMana*PICKUPS.manaFraction);item.timer=PICKUPS.respawn;this.vfx.ring(hero.position,1.4,0x8ed6a2);if(!hero.isBot)this.audio.playHeal();}}
  snapshot(){return this.items.map(i=>({x:i.x,z:i.z,ready:i.timer===0,respawn:Math.ceil(i.timer)}));}
}
