import * as THREE from 'three';
import {Hero} from './Hero.js';
import {MAP_W,MAP_H,AI} from '../config.js';
import {createBotTree} from '../ai/BotBrain.js';
import {Navigator} from '../ai/Navigator.js';
import {isAttackable,hasLineOfFire} from '../combat/Targeting.js';
export class Bot extends Hero {
  constructor(data,opts={}){
    super(data,opts);this.isBot=true;this.brain=createBotTree();this.faction=opts.faction||'red';this.lane=opts.lane||'mid';this.thinkTimer=0;this.target=null;this._path=[];this._pathTimer=0;this._goal=null;this.retreating=false;this.waypoints=this._buildWaypoints();this.wpIndex=1;
  }
  _buildWaypoints(){const b=MAP_W*.2+6,r=MAP_W*.8-6,z=MAP_H*.5,outer=this.lane==='top'?MAP_H*.8:MAP_H*.2;return this.faction==='blue'?(this.lane==='mid'?[[b,z],[r,z]]:[[b,z],[b,outer],[r,outer],[r,z]]):(this.lane==='mid'?[[r,z],[b,z]]:[[r,z],[r,outer],[b,outer],[b,z]]);}
  _moveTo(goal,dt,allUnits,world){
    this._pathTimer-=dt;
    if(this._pathTimer<=0||!this._goal||Math.hypot(goal.x-this._goal.x,goal.z-this._goal.z)>2){this._path=Navigator.for(world).find(this.position,goal);this._goal={x:goal.x,z:goal.z};this._pathTimer=AI.pathRefresh;}
    while(this._path.length&&Math.hypot(this._path[0].x-this.position.x,this._path[0].z-this.position.z)<.5)this._path.shift();
    const p=this._path[0];if(!p)return;const dx=p.x-this.position.x,dz=p.z-this.position.z,len=Math.hypot(dx,dz)||1,step=Math.min(len,this.speed*dt);const nx=this.position.x+dx/len*step,nz=this.position.z+dz/len*step;
    if(this.canMoveTo(nx,nz,allUnits,world)){this.position.x=nx;this.position.z=nz;}
    else if(this.canMoveTo(nx,this.position.z,allUnits,world))this.position.x=nx;
    else if(this.canMoveTo(this.position.x,nz,allUnits,world))this.position.z=nz;
    if(!this.target)this._facing.set(dx/len,0,dz/len);
  }
  updateAI(dt,allUnits,heightmap,cameraRig,executor,buffs){
    if(this.isDead||this.hp<=0){super.update(dt,{isDown:()=>false},heightmap,cameraRig,{allUnits});return;}
    while(this.pendingTalentLevels.length){const level=this.pendingTalentLevels.shift(),options=this.data.talents[level]||[];const pick=options[this.role==='tank'?0:this.role==='support'?2:1]||options[0];if(pick)this.applyTalent(pick,level);}
    const stunned=buffs?.isStunned(this),slow=buffs?.isSlowed(this)||0;
    this.speed=this.stats.moveSpeed*Math.max(.3,1-slow)*(this.combatBuff?.speedMult??1);
    this.thinkTimer-=dt;
    if(this.thinkTimer<=0){this.thinkTimer=AI.thinkInterval;
      const focus=this.assignment?.target;
      const enemies=allUnits.filter(u=>isAttackable(this,u)&&(u.faction!=='neutral'||u===focus)&&u.position.distanceTo(this.position)<=AI.sightRange);
      enemies.sort((a,b)=>{const score=u=>u.position.distanceTo(this.position)+(u.isHero?-2:u.isTower?3:0);return score(a)-score(b);});this.target=(enemies.includes(focus)&&['defend','camp','boss'].includes(this.assignment?.kind)?focus:enemies[0])||null;
      if(this.hp/this.maxHp<AI.retreatHealth)this.retreating=true;else if(this.hp/this.maxHp>AI.recoverHealth)this.retreating=false;
      if(!stunned){
        if(this.role==='support'){
          const ally=allUnits.filter(u=>u.isHero&&u.faction===this.faction&&!u.isDead&&u.hp<u.maxHp*.8&&u.position.distanceTo(this.position)<9).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
          if(ally){this._facing.copy(ally.position).sub(this.position).setY(0).normalize();this.tryCastAbility('q',this._facing,executor);if(ally.hp<ally.maxHp*.45)this.tryCastAbility('f',this._facing,executor);}
        }
        if(this.hp<this.maxHp*.65)for(const slot of ['q','e'])if(this.data.abilities[slot]?.template==='shield')this.tryCastAbility(slot,this._facing,executor);
        if(this.target){this._facing.copy(this.target.position).sub(this.position).setY(0).normalize();this.aimPoint=this.target.position.clone();const distance=this.target.position.distanceTo(this.position);
          for(const slot of ['rmb','q','f']){const ab=this.data.abilities[slot];if(!ab||['shield','heal_beam','heal_area','toggle'].includes(ab.template))continue;if(ab.template==='steroid'||distance<=(ab.params.range??5)+this.target.radius)this.tryCastAbility(slot,this._facing,executor);}
        }
      }
    }
    if(this.target&&!isAttackable(this,this.target))this.target=null;
    const hazard=allUnits.find(u=>u.isBoss&&u.hp>0&&u.pending&&Math.hypot(this.position.x-u.pending.x,this.position.z-u.pending.z)<u.pending.radius+this.radius);
    if(hazard&&!stunned){const dx=this.position.x-hazard.pending.x,dz=this.position.z-hazard.pending.z,len=Math.hypot(dx,dz)||1;this._moveTo({x:this.position.x+(dx||1)/len*4,z:this.position.z+dz/len*4},dt,allUnits,heightmap);super.update(dt,{isDown:()=>false},heightmap,cameraRig,{allUnits,slowed:slow,stunned});return;}
    this.brain.tick({bot:this,stunned,
      retreat:()=>{this._moveTo(this.basePos,dt,allUnits,heightmap);if(this.position.distanceTo(this.basePos)<5)this.hp=Math.min(this.maxHp,this.hp+this.maxHp*.1*dt);},
      engage:()=>{const distance=this.target.position.distanceTo(this.position);this._facing.copy(this.target.position).sub(this.position).setY(0).normalize();this.aimPoint=this.target.position.clone();
        if(distance<=this.stats.attackRange+(this.target.radius||.4)&&hasLineOfFire(heightmap,this,this.target))this.tryCastAbility('lmb',this._facing,executor);else this._moveTo(this.target.position,dt,allUnits,heightmap);
        if(distance<this.stats.attackRange*.45&&this.stats.attackRange>3)this._moveTo(this.position.clone().addScaledVector(this._facing,-2),dt,allUnits,heightmap);
      },
      advance:()=>{if(this.assignment?.goal){this._moveTo(this.assignment.goal,dt,allUnits,heightmap);return;}if(this.wpIndex>=this.waypoints.length)return;const[x,z]=this.waypoints[this.wpIndex];if(Math.hypot(x-this.position.x,z-this.position.z)<1.8)this.wpIndex++;else this._moveTo({x,z},dt,allUnits,heightmap);}
    });
    super.update(dt,{isDown:()=>false},heightmap,cameraRig,{allUnits,slowed:slow,stunned});
  }
}
