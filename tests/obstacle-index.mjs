import assert from 'node:assert/strict';
import {Heightmap} from '../game/js/world/Heightmap.js';
let count=0,points=0,rays=0;
const linearOpen=(w,x,z,r=.45)=>!(x<r+1||z<r+1||x>w.w-r-1||z>w.h-r-1)&&!w.obstacles.some(o=>Math.abs(x-o.x)<o.w*.5+r&&Math.abs(z-o.z)<o.d*.5+r);
const linearRay=(w,x1,z1,x2,z2,r=.45)=>{const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,z2-z1)/.45));for(let i=1;i<=n;i++){const t=i/n;if(!linearOpen(w,x1+(x2-x1)*t,z1+(z2-z1)*t,r))return false;}return true;};
const point=(w,x,z,r)=>{assert.equal(w.isOpen(x,z,r),linearOpen(w,x,z,r),JSON.stringify({x,z,r}));points++;};
let seed=7301;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const world=new Heightmap(160,160);
for(let i=0;i<220;i++)world.addObstacle(random()*180-10,random()*180-10,random()*15,random()*15);
for(const r of[0,.05,.45,.5,.8,2,8,15]){for(let i=0;i<1500;i++)point(world,random()*164-2,random()*164-2,r);count++;}
for(let i=0;i<1200;i++){const args=[random()*160,random()*160,random()*160,random()*160,[.05,.45,.5,2][i%4]];assert.equal(world.lineClear(...args),linearRay(world,...args));rays++;}count++;
const edge=new Heightmap(160,160);edge.addObstacle(16,24,8,8);
for(const x of[11.55,12,12.45,15.55,16,19.55,20,20.45])for(const z of[19.55,20,20.45,24,27.55,28,28.45])for(const r of[0,.45,.5,8])point(edge,x,z,r);count++;
point(edge,40,40,.5);edge.addObstacle(40,40,2,2);point(edge,40,40,.5);edge.obstacles=[];point(edge,40,40,.5);count++;
for(const [x,z,r]of[[NaN,5,.5],[5,NaN,.5],[Infinity,5,.5],[10,10,-.1],[10,10,NaN]])point(edge,x,z,r);count++;
edge.addObstacle(80,80,200,200);point(edge,80,80,0);point(edge,2,2,.5);count++;
const thin=new Heightmap(160,160);thin.addObstacle(10.23,10,.005,.1);
for(const args of[[10,10,11,10,0],[0,10,10,10,.45],[1,1,159,159,0],[10,10,10,10,.45],[10,10,15,10,-.1],[10,10,15,10,NaN]]){assert.equal(thin.lineClear(...args),linearRay(thin,...args));rays++;}count++;
console.log(`PASS ${count} obstacle-index equivalence checks (${points} points, ${rays} rays against original linear rules)`);
