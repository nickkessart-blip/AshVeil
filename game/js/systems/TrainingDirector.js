import {TRAINING} from '../config.js';
import {Dummy} from '../entities/Dummy.js';
import {Minion} from '../entities/minion.js';
export class TrainingDirector {
 constructor({hero,scene,units,heightmap,camps,spawn,onComplete}){
  Object.assign(this,{hero,scene,units,heightmap,camps,spawn,onComplete});this.phase=0;this.start=hero.position.clone();this.skillStart=hero.casts?.rmb||0;
  this.dummy=new Dummy({x:TRAINING.dummyPosition[0],z:TRAINING.dummyPosition[1],maxHp:TRAINING.dummyHp});this.dummy.faction='neutral';this.units.push(this.dummy);scene.add(this.dummy.mesh,this.dummy.shadow.mesh);
  this.root=document.createElement('div');this.root.id='training-guide';document.body.append(this.root);this.enemies=[];this._draw();
 }
 get target(){return this.phase===4?{x:this.camps.camps[0].x,z:this.camps.camps[0].z}:this.phase===5?this.hero.basePos:this.phase===2||this.phase===3?this.dummy.position:null;}
 _draw(){const texts=TRAINING.stages;const[t,d]=texts[this.phase];this.root.innerHTML=`<strong>ОБУЧЕНИЕ ${Math.min(this.phase+1,6)}/6 · ${t}</strong><span>${d}</span>`;}
 update(dt){
  this.dummy.update(dt,this.heightmap);const h=this.hero;let done=false;
  if(this.phase===0)done=h.position.distanceTo(this.start)>TRAINING.moveDistance;
  if(this.phase===1)done=!!h._equipment?.A;
  if(this.phase===2)done=this.dummy.hp<this.dummy.maxHp;
  if(this.phase===3)done=(h.casts?.rmb||0)>this.skillStart;
  if(this.phase===4)done=this.camps.camps.some(c=>c.owner==='blue');
  if(this.phase===5){if(!this.enemies.length&&h.position.distanceTo(h.basePos)<TRAINING.regroupRange){for(let i=0;i<TRAINING.defenseCount;i++){const m=new Minion({x:TRAINING.defensePosition[0]+i*TRAINING.defenseSpacing,z:TRAINING.defensePosition[1],faction:'red',type:'ranged',lane:'mid',waypoints:[TRAINING.defensePosition,[32,80]]});m.hp=m.maxHp=TRAINING.defenseDroneHp;this.spawn(m);this.enemies.push(m);}}done=this.enemies.length>0&&this.enemies.every(e=>e.hp<=0)&&(h.metrics?.defenseDamage||0)>0;}
  if(done){this.phase++;if(this.phase===4){h.hp=h.maxHp;h.mana=h.maxMana;this.dummy.hp=0;this.dummy.mesh.visible=false;this.dummy.shadow.mesh.visible=false;}this._draw();if(this.phase===6){localStorage.setItem('ashveil_training_v1',JSON.stringify({complete:true,date:new Date().toISOString()}));this.onComplete();this.root.remove();}}
 }
}
