// Swept-circle collision keeps fast shots reliable at a low frame rate.
export class ProjectileSystem {
  constructor({units, heightmap, vfx, limit=140}) {
    this.units=units; this.heightmap=heightmap; this.vfx=vfx;
    this.limit=limit; this.active=[]; this.hits=0;
  }
  shoot({source, direction, range, speed, radius=.13, color=0xffce83, hit, pierce=false}) {
    if(this.active.length>=this.limit) return false;
    const len=Math.hypot(direction.x,direction.z);
    if(!source || !Number.isFinite(len) || len<.001 || range<=0 || speed<=0) return false;
    const dx=direction.x/len,dz=direction.z/len;
    const bolt={source,x:source.position.x,z:source.position.z,y:source.position.y+1.05,dx,dz,range,speed,radius,hit,pierce,seen:new Set()};
    bolt.visual=this.vfx?.bolt(bolt,color);
    this.active.push(bolt); return true;
  }
  update(dt) {
    for(let i=this.active.length-1;i>=0;i--) {
      const p=this.active[i],step=Math.min(p.range,p.speed*dt);
      let travel=step, wall=false;
      if(this.heightmap) {
        for(let d=.2;d<=step+.2;d+=.2) {
          const t=Math.min(d,step);
          if(!this.heightmap.isOpen(p.x+p.dx*t,p.z+p.dz*t,.05)) {travel=Math.max(0,t-.2);wall=true;break;}
        }
      }
      const impacts=[];
      for(const u of this.units()) {
        if(!u || u===p.source || u.hp<=0 || u.isDead || u.faction===p.source.faction || p.seen.has(u))continue;
        const ux=u.position.x-p.x,uz=u.position.z-p.z;
        const along=ux*p.dx+uz*p.dz,rad=(u.radius??.4)+p.radius;
        const perp2=ux*ux+uz*uz-along*along;
        if(perp2>rad*rad || along+rad<0 || along-rad>travel)continue;
        const entry=Math.max(0,along-Math.sqrt(Math.max(0,rad*rad-perp2)));
        if(entry<=travel)impacts.push({u,entry});
      }
      impacts.sort((a,b)=>a.entry-b.entry);
      let spent=false;
      for(const {u,entry} of impacts) {
        p.seen.add(u);p.hit(u);this.hits++;
        if(!p.pierce){travel=entry;spent=true;break;}
      }
      p.x+=p.dx*travel;p.z+=p.dz*travel;p.range-=step;
      p.visual?.move(p);
      if(spent||wall||p.range<=.001){p.visual?.dispose();this.active.splice(i,1);}
    }
  }
  clear(){for(const p of this.active)p.visual?.dispose();this.active.length=0;}
}
