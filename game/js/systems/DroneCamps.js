import * as THREE from 'three';
import {Minion} from '../entities/minion.js';
import {CAMPS} from '../config.js';
export class DroneCamps {
  constructor({scene,heightmap,spawn,onCapture,vfx}){
    this.spawn=spawn;this.onCapture=onCapture;this.vfx=vfx;
    this.camps=CAMPS.positions.map(([x,z],index)=>{
      const marker=new THREE.Mesh(new THREE.RingGeometry(2.4,2.6,36),new THREE.MeshBasicMaterial({color:0xd4ad70,transparent:true,opacity:.55,side:THREE.DoubleSide}));marker.rotation.x=-Math.PI/2;marker.position.set(x,heightmap.getHeightAt(x,z)+.05,z);scene.add(marker);
      const camp={x,z,index,guards:[],timer:0,owner:'neutral',marker};this._spawnGuards(camp);return camp;
    });
  }
  _spawnGuards(camp){camp.guards=[];camp.owner='neutral';camp.marker.material.color.setHex(0xd4ad70);
    for(let i=0;i<CAMPS.guardCount;i++){const a=i*Math.PI*2/CAMPS.guardCount;const guard=new Minion({x:camp.x+Math.cos(a)*1.4,z:camp.z+Math.sin(a)*1.4,faction:'neutral',type:'ranged',waypoints:[]});guard.hp=guard.maxHp=CAMPS.guardHp;guard.attackDamage=CAMPS.guardDamage;guard.attackRange=CAMPS.guardRange;guard.speed=0;guard.isCampGuard=true;guard.mesh.scale.setScalar(1.2);camp.guards.push(guard);this.spawn(guard);}
  }
  update(dt){for(const camp of this.camps){
    if(camp.timer>0){camp.timer=Math.max(0,camp.timer-dt);if(!camp.timer)this._spawnGuards(camp);continue;}
    if(!camp.guards.length||!camp.guards.every(g=>g.hp<=0))continue;
    const final=camp.guards.reduce((best,g)=>(g.lastDamageOrder??g.lastDamageTime??0)>(best.lastDamageOrder??best.lastDamageTime??0)?g:best,camp.guards[0]);const faction=final.lastAttacker?.faction;
    camp.timer=CAMPS.respawn;if(!['blue','red'].includes(faction))continue;camp.owner=faction;camp.marker.material.color.setHex(faction==='blue'?0x69b9da:0xe48c56);
    const laneZ=camp.z>80?128:32,endX=faction==='blue'?128:32;
    for(let i=0;i<CAMPS.rewardCount;i++){const waypoints=[[camp.x,camp.z],[camp.x,laneZ],[endX,laneZ],[endX,80]];const drone=new Minion({x:camp.x+(i-1)*1.4,z:camp.z+2,faction,type:'ranged',lane:camp.z>80?'top':'bot',waypoints});drone.hp=drone.maxHp=CAMPS.rewardHp;drone.attackDamage=CAMPS.rewardDamage;drone.mesh.scale.setScalar(1.2);drone.isReinforcement=true;this.spawn(drone);}
    this.onCapture(faction,camp,final.lastAttacker);this.vfx.ring({x:camp.x,y:camp.marker.position.y,z:camp.z},3,faction==='blue'?0x69b9da:0xe48c56);
  }}
  snapshot(){return this.camps.map(c=>({x:c.x,z:c.z,owner:c.owner,respawn:Math.ceil(c.timer),guards:c.guards.filter(g=>g.hp>0).length}));}
}
