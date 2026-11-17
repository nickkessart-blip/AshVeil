const caches=new WeakMap();
export class Navigator {
  static for(world){if(!caches.has(world))caches.set(world,new Navigator(world));return caches.get(world);}
  constructor(world){this.world=world;this.cell=2;this.w=Math.ceil(world.w/2);this.h=Math.ceil(world.h/2);this.cache=new Map();this._obstacleCount=0;}
  point(id){return {x:(id%this.w)*this.cell+1,z:Math.floor(id/this.w)*this.cell+1};}
  id(x,z){return Math.max(0,Math.min(this.h-1,Math.floor(z/this.cell)))*this.w+Math.max(0,Math.min(this.w-1,Math.floor(x/this.cell)));}
  find(from,to){
    if(this.world.lineClear(from.x,from.z,to.x,to.z,.5))return [{x:to.x,z:to.z}];
    const count=this.world.obstacles?.length||0;if(count!==this._obstacleCount){this.cache.clear();this._obstacleCount=count;}
    const start=this.id(from.x,from.z),goal=this.id(to.x,to.z),key=start+':'+to.x+':'+to.z;
    if(this.cache.has(key))return this._smooth(from,this.cache.get(key));
    const n=this.w*this.h;
    const score=new Float32Array(n);score.fill(Infinity);score[start]=0;
    const prev=new Int32Array(n);prev.fill(-1);const closed=new Uint8Array(n),heap=[];
    const heuristic=id=>{const p=this.point(id);return Math.hypot(p.x-to.x,p.z-to.z);};
    const push=(id,f)=>{let i=heap.length;heap.push({id,f});while(i>0){const j=(i-1)>>1;if(heap[j].f<=f)break;heap[i]=heap[j];i=j;}heap[i]={id,f};};
    const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(last.f<=heap[j].f)break;heap[i]=heap[j];i=j;}heap[i]=last;}return top.id;};
    push(start,heuristic(start));let end=-1,visited=0;
    while(heap.length&&visited++<6000){const id=pop();if(closed[id])continue;closed[id]=1;if(id===goal){end=id;break;}const p=this.point(id),gx=id%this.w,gz=Math.floor(id/this.w);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const x=gx+dx,z=gz+dz;if(x<0||z<0||x>=this.w||z>=this.h)continue;const next=z*this.w+x;if(closed[next])continue;const q=this.point(next);if(!this.world.isWalkable(p.x,p.z,q.x,q.z,.5))continue;const value=score[id]+Math.hypot(dx,dz)*this.cell;if(value>=score[next])continue;score[next]=value;prev[next]=id;push(next,value+heuristic(next));}
    }
    if(end<0){this._remember(key,[]);return [];}
    const path=[];while(end!==start&&end>=0){path.push(this.point(end));end=prev[end];}path.reverse();this._remember(key,path);return this._smooth(from,path);
  }
  _remember(key,path){if(this.cache.size>=512)this.cache.delete(this.cache.keys().next().value);this.cache.set(key,path);}
  _smooth(from,path){
    const smooth=[];let anchor=from;for(let i=0;i<path.length;){let j=i;while(j+1<path.length&&this.world.lineClear(anchor.x,anchor.z,path[j+1].x,path[j+1].z,.5))j++;smooth.push(path[j]);anchor=path[j];i=j+1;}return smooth;
  }
}
