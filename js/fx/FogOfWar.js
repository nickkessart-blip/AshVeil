import * as THREE from 'three';
import { GAMEPLAY } from '../config.js';

export class FogOfWar {
  constructor() {
    this.canvas = document.getElementById('fow-canvas');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this._tmp = new THREE.Vector3();
    
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 256;
    this.lightCanvas.height = 256;
    const lCtx = this.lightCanvas.getContext('2d');
    const grad = lCtx.createRadialGradient(128, 128, 128 * 0.3, 128, 128, 128);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lCtx.fillStyle = grad;
    lCtx.fillRect(0, 0, 256, 256);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  update(camera, allUnits, isNight) {
    if (!this.ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    
    // Днем туман почти прозрачный, ночью — гуще
    const alpha = isNight ? GAMEPLAY.nightFogAlpha : GAMEPLAY.dayFogAlpha;
    
    this.ctx.clearRect(0, 0, w, h);
    this.ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`; 
    this.ctx.fillRect(0, 0, w, h);

    this.ctx.globalCompositeOperation = 'destination-out';

    for (const u of allUnits) {
      if (u.hp <= 0) continue;
      if (u.faction !== 'blue') continue; 
      
      this._tmp.set(u.position.x, u.position.y + (u.height || 1.8) * 0.5, u.position.z);
      this._tmp.project(camera);
      
      if (this._tmp.z > 1) continue; 

      const sx = (this._tmp.x * 0.5 + 0.5) * w;
      const sy = (-this._tmp.y * 0.5 + 0.5) * h;
      
      let radius = 120;
      if (u.isHero) radius = 320; // Увеличен обзор героя
      if (u.isTower || u.isNexus) radius = 220;
      
      this.ctx.drawImage(this.lightCanvas, sx - radius, sy - radius, radius * 2, radius * 2);
    }

    this.ctx.globalCompositeOperation = 'source-over';
  }
}
