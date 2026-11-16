import * as THREE from 'three';
import { WORLD, CAMERA } from '../config.js';

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance'
    });
    this.quality=this._savedQuality();
    try{this.frameLimit=Number(localStorage.getItem('ashveil_frame_limit_v1'))===60?60:30;}catch{this.frameLimit=30;}
    this.renderer.setPixelRatio(this.quality==='low'?.75:this.quality==='high'?1.25:1);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(WORLD.background);
    this.scene.fog = new THREE.Fog(WORLD.fogColor, WORLD.fogNear, WORLD.fogFar);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA.fov,
      window.innerWidth / window.innerHeight,
      CAMERA.near,
      CAMERA.far
    );

    this.clock = new THREE.Clock();
    this._running = false;
    this._update = null;
    this._raf = 0;
    this._lastFrame=0;

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    this._setupLights();
  }

  _savedQuality(){try{const q=localStorage.getItem('ashveil_quality_v1');return ['low','medium','high'].includes(q)?q:'low';}catch{return 'low';}}

  setFrameLimit(value){if(![30,60].includes(value))return;this.frameLimit=value;try{localStorage.setItem('ashveil_frame_limit_v1',String(value));}catch{}}

  setQuality(quality){if(!['low','medium','high'].includes(quality))return;this.quality=quality;this.renderer.setPixelRatio(quality==='low'?.75:quality==='high'?1.25:1);this.resize();try{localStorage.setItem('ashveil_quality_v1',quality);}catch{}}

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0x7292b7, 0x0c0d10, 0.58);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xc9dcff, 0.95);
    this.dirLight.position.set(20, 40, 10);
    this.scene.add(this.dirLight);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  start(update) {
    if (this._running) return;
    this._running = true;
    this._update = update;
    this.clock.start();

    const loop = () => {
      if (!this._running) return;
      const now=performance.now(),interval=1000/this.frameLimit;
      if(document.hidden||now-this._lastFrame<interval-1){this._raf=requestAnimationFrame(loop);return;}
      this._lastFrame=now;
      const dt = Math.min(this.clock.getDelta(), 0.05);
      if (this._update) this._update(dt);
      this.renderer.render(this.scene, this.camera);
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this._running = false;
    cancelAnimationFrame(this._raf);
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
