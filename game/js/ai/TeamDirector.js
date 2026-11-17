import {AI,STRUCTURES} from '../config.js';
import {isAttackable} from '../combat/Targeting.js';
export class TeamDirector {
 constructor(telemetry){this.telemetry=telemetry;this.timer=0;}
 update(dt,time,units,bots,camps){
  this.timer-=dt;if(this.timer>0)return;this.timer=AI.strategyInterval;
  for(const faction of ['blue','red']){
   const team=bots.filter(b=>b.faction===faction&&!b.isDead&&b.hp>0),base=units.find(u=>u.isNexus&&u.faction===faction);
   const assigned=new Map(),threats=units.filter(u=>u.hp>0&&!u.isDead&&u.faction!==faction&&u.faction!=='neutral'&&(u.isHero||u.isMinion)&&u.position.distanceTo(base.position)<AI.defenseRadius);
   if(threats.length){const focus=threats.sort((a,b)=>a.position.distanceTo(base.position)-b.position.distanceTo(base.position))[0];const defenders=[...team].sort((a,b)=>a.position.distanceTo(focus.position)-b.position.distanceTo(focus.position));
    for(const b of defenders.slice(0,base.isProtected?.()?2:3))assigned.set(b,{kind:'defend',target:focus,goal:focus.position,key:'defend',reason:'Угроза Нексусу'});
   }
   const available=()=>team.filter(b=>!assigned.has(b)&&!b.retreating&&b.hp/b.maxHp>=AI.objectiveHealth);
   if(time>=AI.objectiveStart){
    const boss=units.find(u=>u.isBoss&&u.hp>0),eligible=available().filter(b=>b.level>=6);
    if(boss&&eligible.length>=2){const squad=eligible.sort((a,b)=>a.position.distanceTo(boss.position)-b.position.distanceTo(boss.position)).slice(0,3);if(squad[0].position.distanceTo(boss.position)<AI.objectivePairRadius*1.5)for(const b of squad)assigned.set(b,{kind:'boss',target:boss,goal:boss.position,key:'boss',reason:'Осадный конструкт'});}
    for(const camp of camps.camps){if(camp.timer>0)continue;const guards=camp.guards.filter(g=>g.hp>0);if(!guards.length)continue;
     const squad=available().filter(b=>Math.hypot(b.position.x-camp.x,b.position.z-camp.z)<AI.objectivePairRadius).sort((a,b)=>Math.hypot(a.position.x-camp.x,a.position.z-camp.z)-Math.hypot(b.position.x-camp.x,b.position.z-camp.z)).slice(0,2);
     if(squad.length<2)continue;for(const b of squad)assigned.set(b,{kind:'camp',target:guards[0],goal:guards[0].position,key:'camp:'+camp.index,reason:'Подкрепление на линию'});
    }
   }
   for(const b of team){let task=assigned.get(b);
    if(!task){const targets=units.filter(u=>isAttackable(b,u)&&(u.isTower||u.isNexus));targets.sort((a,c)=>{const score=u=>(u.isTower&&u.lane===b.lane?-100:0)+u.position.distanceTo(b.position);return score(a)-score(c);});const target=targets[0];task={kind:'push',target,goal:target?.position,key:'push:'+(target?.lane||'core'),reason:'Продвижение по линии'};}
    if(b.assignment?.key!==task.key){this.telemetry?.record('ai-task',{faction,hero:b.id,task:task.kind,reason:task.reason});b._pathTimer=0;}
    b.assignment=task;
   }
  }
 }
}
