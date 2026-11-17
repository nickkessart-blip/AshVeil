import { Minion } from '../entities/Minion.js';
import { MINIONS, MAP_W, MAP_H } from '../config.js';

export class MinionSpawner {
  constructor(scene) {
    this.scene = scene;
    this.timeUntilNextWave = MINIONS.waveOffsetInitial;
    this.waveCount = 0;
    this._newlySpawned = [];
    this._laneWaypoints = this._buildLaneWaypoints();
    console.log('[spawner] init: first wave in', this.timeUntilNextWave, 's, wave every', MINIONS.waveInterval, 's');
  }

  update(dt, onSpawn) {
    this.timeUntilNextWave -= dt;
    if (this.timeUntilNextWave <= 0) {
      this.timeUntilNextWave = MINIONS.waveInterval;
      this._spawnWave();
    }

    if (this._newlySpawned.length > 0) {
      const out = this._newlySpawned;
      this._newlySpawned = [];
      if (onSpawn) for (const m of out) onSpawn(m);
    }
  }

  spawnNow() {
    this.timeUntilNextWave = MINIONS.waveInterval;
    this._spawnWave();
  }

  _spawnWave() {
    this.waveCount += 1;
    for (const faction of ['blue', 'red']) {
      for (const lane of ['top', 'mid', 'bot']) {
        this._spawnLine(faction, lane);
      }
    }
  }

  _spawnLine(faction, lane) {
    const wps = this._laneWaypoints[faction] && this._laneWaypoints[faction][lane];
    if (!wps || wps.length < 2) return;

    const start = wps[0];
    const next = wps[1];
    const ddx = next[0] - start[0];
    const ddz = next[1] - start[1];
    const dlen = Math.hypot(ddx, ddz) || 1;
    const nx = ddx / dlen, nz = ddz / dlen;
    const px = -nz, pz = nx;

    const total = MINIONS.meleeCount + MINIONS.rangedCount;
    for (let i = 0; i < total; i++) {
      const type = i < MINIONS.meleeCount ? 'melee' : 'ranged';
      const lateral = (i - (total - 1) / 2) * 1.2;
      const forward = 1.5 + (i * 0.4);
      const sx = start[0] + nx * forward + px * lateral;
      const sz = start[1] + nz * forward + pz * lateral;
      
      const m = new Minion({ x: sx, z: sz, faction, type, lane, waypoints: wps });
      this.scene.add(m.mesh);
      this.scene.add(m.shadow.mesh);
      this._newlySpawned.push(m);
    }
  }

  _buildLaneWaypoints() {
    const bx = MAP_W * 0.20, bz = MAP_H * 0.50;
    const rx = MAP_W * 0.80, rz = MAP_H * 0.50;
    const topZ = MAP_H * 0.80;
    const botZ = MAP_H * 0.20;
    return {
      blue: {
        top: [[bx, bz], [bx, topZ], [rx, topZ], [rx, rz]],
        mid: [[bx, bz], [rx, rz]],
        bot: [[bx, bz], [bx, botZ], [rx, botZ], [rx, rz]]
      },
      red: {
        top: [[rx, rz], [rx, topZ], [bx, topZ], [bx, bz]],
        mid: [[rx, rz], [bx, bz]],
        bot: [[rx, rz], [rx, botZ], [bx, botZ], [bx, bz]]
      }
    };
  }
}
