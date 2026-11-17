import assert from 'node:assert/strict';
import {ProjectileSystem} from '../game/js/combat/ProjectileSystem.js';
import {Heightmap} from '../game/js/world/Heightmap.js';
import {Navigator} from '../game/js/ai/Navigator.js';
let count=0;const check=fn=>{fn();count++;};
const unit=(x,z,faction='red',radius=.4)=>({position:{x,y:0,z},faction,radius,hp:100});
const source=unit(10,10,'blue'),world=new Heightmap(160,160);
function fire(units,extra={}){const projectiles=new ProjectileSystem({units:()=>units,heightmap:world});projectiles.shoot({source,direction:{x:1,z:0},range:30,speed:20,radius:.1,hit:u=>{u.hp-=25;},...extra});return projectiles;}
{
 const a=unit(15,10),b=unit(20,10),ally=unit(12,10,'blue');const p=fire([source,ally,b,a]);check(()=>assert.equal(a.hp,100));p.update(.1);check(()=>assert.equal(a.hp,100));p.update(.5);check(()=>assert.equal(a.hp,75));check(()=>assert.equal(b.hp,100));check(()=>assert.equal(ally.hp,100));check(()=>assert.equal(p.active.length,0));
}
{
 const a=unit(15,10),b=unit(20,10);const p=fire([b,a],{speed:1000,pierce:true});p.update(.05);check(()=>assert.equal(a.hp,75));check(()=>assert.equal(b.hp,75));check(()=>assert.equal(p.hits,2));
}
{
 const a=unit(16,10),p=fire([a]);p.update(.1);a.position.z=14;p.update(1);check(()=>assert.equal(a.hp,100));
}
{
 world.addObstacle(15,10,1,5);const a=unit(19,10),p=fire([a],{speed:1000});p.update(.05);check(()=>assert.equal(a.hp,100));check(()=>assert.equal(p.active.length,0));check(()=>assert(!world.isWalkable(10,10,20,10)));check(()=>assert(!world.isOpen(15,10)));check(()=>assert(!world.isOpen(-1,10)));check(()=>assert(!world.isOpen(160,10)));
 const path=Navigator.for(world).find({x:10,z:10},{x:20,z:10});check(()=>assert(path.length>=2));let prev={x:10,z:10};for(const next of path){check(()=>assert(world.lineClear(prev.x,prev.z,next.x,next.z,.5)));prev=next;}check(()=>assert(Math.hypot(prev.x-20,prev.z-10)<2));
 check(()=>assert.deepEqual(Navigator.for(world).find({x:10,z:10},{x:15,z:10}),[]));
}
{
 const p=new ProjectileSystem({units:()=>[],limit:1});const args={source,direction:{x:1,z:0},range:10,speed:10,hit:()=>{}};check(()=>assert(p.shoot(args)));check(()=>assert(!p.shoot(args)));p.clear();check(()=>assert.equal(p.active.length,0));check(()=>assert(!p.shoot({...args,direction:{x:0,z:0}})));
}
console.log('PASS',count,'simulation checks: projectile flight, nearest hit, friendly filtering, piercing, dodge, swept collision, walls, navigation, bounds and limits.');
