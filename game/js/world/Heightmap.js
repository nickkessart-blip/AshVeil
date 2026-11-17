export class Heightmap {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Float32Array(w * h);
    this.obstacles=[];
    this._obstacleCell = 8;
    this._obstacleIndex = [];
    this._indexedObstacleCount = -1;
  }

  getHeightAt(wx, wz) {
    const x = Math.max(0, Math.min(this.w - 1.001, wx));
    const z = Math.max(0, Math.min(this.h - 1.001, wz));
    const x0 = Math.floor(x);
    const z0 = Math.floor(z);
    const fx = x - x0;
    const fz = z - z0;

    const h00 = this.data[z0 * this.w + x0];
    const h10 = this.data[z0 * this.w + (x0 + 1)];
    const h01 = this.data[(z0 + 1) * this.w + x0];
    const h11 = this.data[(z0 + 1) * this.w + (x0 + 1)];

    const top = h00 * (1 - fx) + h10 * fx;
    const bot = h01 * (1 - fx) + h11 * fx;
    return top * (1 - fz) + bot * fz;
  }

  addObstacle(x,z,w,d) {this.obstacles.push({x,z,w,d});}

  _indexObstacles() {
    const cell = this._obstacleCell;
    const cols = Math.ceil(this.w / cell), rows = Math.ceil(this.h / cell);
    const index = new Array(cols * rows);
    for (const o of this.obstacles) {
      const x0 = Math.max(0, Math.floor((o.x - Math.abs(o.w) * .5) / cell));
      const x1 = Math.min(cols - 1, Math.floor((o.x + Math.abs(o.w) * .5) / cell));
      const z0 = Math.max(0, Math.floor((o.z - Math.abs(o.d) * .5) / cell));
      const z1 = Math.min(rows - 1, Math.floor((o.z + Math.abs(o.d) * .5) / cell));
      for (let iz = z0; iz <= z1; iz++) {
        for (let ix = x0; ix <= x1; ix++) {
          const key = iz * cols + ix;
          (index[key] ??= []).push(o);
        }
      }
    }
    this._obstacleIndex = index;
    this._indexedObstacleCount = this.obstacles.length;
  }

  isOpen(x,z,radius=.45) {
    if(x<radius+1||z<radius+1||x>this.w-radius-1||z>this.h-radius-1)return false;
    // Keep the exact original rectangle test. The grid only removes distant
    // candidates; lineClear still samples the same points at the same spacing.
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) {
      return !this.obstacles.some(o=>Math.abs(x-o.x)<o.w*.5+radius&&Math.abs(z-o.z)<o.d*.5+radius);
    }
    if (this._indexedObstacleCount !== this.obstacles.length) this._indexObstacles();
    const cell = this._obstacleCell, cols = Math.ceil(this.w / cell), rows = Math.ceil(this.h / cell);
    const x0 = Math.max(0, Math.floor((x - radius) / cell));
    const x1 = Math.min(cols - 1, Math.floor((x + radius) / cell));
    const z0 = Math.max(0, Math.floor((z - radius) / cell));
    const z1 = Math.min(rows - 1, Math.floor((z + radius) / cell));
    for (let iz = z0; iz <= z1; iz++) {
      for (let ix = x0; ix <= x1; ix++) {
        const candidates = this._obstacleIndex[iz * cols + ix];
        if (!candidates) continue;
        for (const o of candidates) {
          if (Math.abs(x-o.x)<o.w*.5+radius&&Math.abs(z-o.z)<o.d*.5+radius) return false;
        }
      }
    }
    return true;
  }

  lineClear(x1,z1,x2,z2,radius=.45) {
    const distance=Math.hypot(x2-x1,z2-z1),steps=Math.max(1,Math.ceil(distance/.45));
    if ([x1,z1,x2,z2,radius].every(Number.isFinite) && radius >= 0) {
      if (this._indexedObstacleCount !== this.obstacles.length) this._indexObstacles();
      const dx=x2-x1,dz=z2-z1,t=1/steps;
      const firstX=x1+dx*t,firstZ=z1+dz*t,lastX=x1+dx,lastZ=z1+dz;
      const lo=radius+1,hiX=this.w-radius-1,hiZ=this.h-radius-1;
      // The sampled segment is inside a convex map rectangle iff its first
      // and last samples are inside. The unsampled origin remains unsampled.
      if(firstX<lo||firstZ<lo||firstX>hiX||firstZ>hiZ||lastX<lo||lastZ<lo||lastX>hiX||lastZ>hiZ)return false;
      const cell=this._obstacleCell,cols=Math.ceil(this.w/cell),rows=Math.ceil(this.h/cell);
      const minX=Math.min(firstX,lastX)-radius,minZ=Math.min(firstZ,lastZ)-radius;
      const maxX=Math.max(firstX,lastX)+radius,maxZ=Math.max(firstZ,lastZ)+radius;
      const ix0=Math.max(0,Math.floor(minX/cell)),ix1=Math.min(cols-1,Math.floor(maxX/cell));
      const iz0=Math.max(0,Math.floor(minZ/cell)),iz1=Math.min(rows-1,Math.floor(maxZ/cell));
      if((ix1-ix0+1)*(iz1-iz0+1)<=64){
        const candidates=new Set();
        for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
          const bucket=this._obstacleIndex[iz*cols+ix];if(!bucket)continue;
          for(const o of bucket)if(o.x+Math.abs(o.w)*.5>=minX&&o.x-Math.abs(o.w)*.5<=maxX&&o.z+Math.abs(o.d)*.5>=minZ&&o.z-Math.abs(o.d)*.5<=maxZ)candidates.add(o);
        }
        if(!candidates.size)return true;
        for(let i=1;i<=steps;i++){
          const p=i/steps,x=x1+dx*p,z=z1+dz*p;
          for(const o of candidates)if(Math.abs(x-o.x)<o.w*.5+radius&&Math.abs(z-o.z)<o.d*.5+radius)return false;
        }
        return true;
      }
    }
    for(let i=1;i<=steps;i++){const t=i/steps;if(!this.isOpen(x1+(x2-x1)*t,z1+(z2-z1)*t,radius))return false;}
    return true;
  }

  isWalkable(x1,z1,x2,z2,radius=.45) {
    return Math.abs(this.getHeightAt(x1,z1)-this.getHeightAt(x2,z2))<=.8&&this.lineClear(x1,z1,x2,z2,radius);
  }

  // Shards-style city battlefield: mostly flat streets with only shallow
  // broken sidewalks / rubble shelves. The original game reads as a ruined
  // urban combat space, not a fantasy heightmap with hills and a river.
  generateClassicRift() {
    const w = this.w;
    const h = this.h;
    const blueBase = { x: w * 0.20, z: h * 0.50 };
    const redBase = { x: w * 0.80, z: h * 0.50 };
    const topLaneZ = h * 0.80;
    const botLaneZ = h * 0.20;

    const distToSeg = (px, pz, x1, z1, x2, z2) => {
      const l2 = (x2 - x1) ** 2 + (z2 - z1) ** 2;
      if (l2 === 0) return Math.hypot(px - x1, pz - z1);
      let t = ((px - x1) * (x2 - x1) + (pz - z1) * (z2 - z1)) / l2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(px - (x1 + t * (x2 - x1)), pz - (z1 + t * (z2 - z1)));
    };

    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        const dMid = distToSeg(x, z, blueBase.x, blueBase.z, redBase.x, redBase.z);
        const dTop = Math.min(
          distToSeg(x, z, blueBase.x, blueBase.z, blueBase.x, topLaneZ),
          distToSeg(x, z, blueBase.x, topLaneZ, redBase.x, topLaneZ),
          distToSeg(x, z, redBase.x, topLaneZ, redBase.x, redBase.z)
        );
        const dBot = Math.min(
          distToSeg(x, z, blueBase.x, blueBase.z, blueBase.x, botLaneZ),
          distToSeg(x, z, blueBase.x, botLaneZ, redBase.x, botLaneZ),
          distToSeg(x, z, redBase.x, botLaneZ, redBase.x, redBase.z)
        );
        const dLane = Math.min(dMid, dTop, dBot);
        const dBase = Math.min(
          Math.hypot(x - blueBase.x, z - blueBase.z),
          Math.hypot(x - redBase.x, z - redBase.z)
        );

        let y = 0;
        // Broken sidewalk shelves outside the drivable / combat roads.
        if (dLane > 8.2 && dBase > 13.5) {
          const blockNoise = Math.sin(x * 0.16) * Math.cos(z * 0.14);
          y = 0.22 + Math.max(0, blockNoise) * 0.18;
        }
        // Small collapsed patches. Kept low enough to preserve shooter aim.
        const rubble = Math.sin(x * 0.47 + z * 0.13) * Math.cos(z * 0.39 - x * 0.08);
        if (dLane > 10.5 && rubble > 0.82) y += 0.18;
        this.data[z * w + x] = Math.min(0.58, y);
      }
    }
  }
}
