export class Heightmap {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Float32Array(w * h);
    this.obstacles=[];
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

  isOpen(x,z,radius=.45) {
    if(x<radius+1||z<radius+1||x>this.w-radius-1||z>this.h-radius-1)return false;
    return !this.obstacles.some(o=>Math.abs(x-o.x)<o.w*.5+radius&&Math.abs(z-o.z)<o.d*.5+radius);
  }

  lineClear(x1,z1,x2,z2,radius=.45) {
    const distance=Math.hypot(x2-x1,z2-z1),steps=Math.max(1,Math.ceil(distance/.45));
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
