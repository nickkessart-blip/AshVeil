import assert from'node:assert/strict';
import{Heightmap}from'../game/js/world/Heightmap.js';import{Navigator}from'../game/js/ai/Navigator.js';
const world=new Heightmap(160,160);world.addObstacle(15,10,2,7);const cached=new Navigator(world),goal={x:24,z:10};let count=0;
for(const from of[{x:10,z:10},{x:10.2,z:10.2},{x:10.8,z:10.7}]){assert.deepEqual(cached.find(from,goal),new Navigator(world).find(from,goal));count++;}
const p=cached.find({x:10,z:10},goal);p.shift();assert.deepEqual(cached.find({x:10,z:10},goal),new Navigator(world).find({x:10,z:10},goal));count++;
world.addObstacle(19,15,7,1);assert.deepEqual(cached.find({x:10,z:10},goal),new Navigator(world).find({x:10,z:10},goal));count++;
console.log('PASS',count,'navigation cache equivalence checks');
