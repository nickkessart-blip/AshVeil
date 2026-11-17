export class Heightmap {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Float32Array(w * h);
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

  isWalkable(x1, z1, x2, z2) {
    const h1 = this.getHeightAt(x1, z1);
    const h2 = this.getHeightAt(x2, z2);
    return Math.abs(h1 - h2) <= 0.8;
  }

  generateClassicRift() {
    const w = this.w;
    const h = this.h;
    const blueBase = { x: w * 0.20, z: h * 0.50 };
    const redBase = { x: w * 0.80, z: h * 0.50 };
    const riverX = w * 0.50;
    const topLaneZ = h * 0.80;
    const botLaneZ = h * 0.20;

    const baseRadius = Math.min(w, h) * 0.12;
    const laneWidth = Math.min(w, h) * 0.04;
    const riverWidth = Math.min(w, h) * 0.08;

    const distToSeg = (px, pz, x1, z1, x2, z2) => {
      const l2 = (x2 - x1) ** 2 + (z2 - z1) ** 2;
      if (l2 === 0) return Math.hypot(px - x1, pz - z1);
      let t = ((px - x1) * (x2 - x1) + (pz - z1) * (z2 - z1)) / l2;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(px - (x1 + t * (x2 - x1)), pz - (z1 + t * (z2 - z1)));
    };

    for (let z = 0; z < h; z++) {
      for (let x = 0; x < w; x++) {
        let height = 1.0;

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

        const dRiver = Math.abs(x - riverX);

        if (dBase < baseRadius) {
          height = 0.0;
        } else if (dBase < baseRadius * 1.5) {
          height = ((dBase - baseRadius) / (baseRadius * 0.5)) * 1.0;
        }

        if (dLane < laneWidth) {
          height = 0.0;
        } else if (dLane < laneWidth * 2) {
          height = Math.max(height, ((dLane - laneWidth) / laneWidth) * 1.0);
        }

        if (dRiver < riverWidth) {
          height = -0.8;
        } else if (dRiver < riverWidth * 1.5) {
          const t = (dRiver - riverWidth) / (riverWidth * 0.5);
          height = height * t + (-0.8) * (1 - t);
        }

        if (height > 0.5 && dLane > laneWidth * 2 && dRiver > riverWidth * 1.5) {
          const noise = Math.sin(x * 0.3) * Math.cos(z * 0.3) +
                        Math.sin(x * 0.6) * Math.cos(z * 0.6) * 0.5;
          height += Math.max(0, noise) * 1.5;
        }

        this.data[z * w + x] = Math.max(-0.8, Math.min(3.0, height));
      }
    }
  }
}
