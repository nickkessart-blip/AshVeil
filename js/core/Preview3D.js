import * as THREE from 'three';

const ROLE_COLORS = {
  fighter: 0x8a8a92, woodsman: 0x8a5a3b, ranger: 0xc23b3b,
  assassin: 0x6a3b8a, tank: 0x3b6ac2
};

// Мини-сцена для 3D-превью героя. Пока — капсула + голова + меч для бойца.
// Полноценный viewport (OrbitControls, загрузка .glb) — Патч 8б.

export class Preview3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0c10);

    this.camera = new THREE.PerspectiveCamera(40, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
    this.camera.position.set(3, 2.5, 3);
    this.camera.lookAt(0, 1, 0);

    const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x2a1f14, 0.9);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffe0b0, 1.2);
    dir.position.set(4, 6, 3);
    this.scene.add(dir);

    this.grid = new THREE.GridHelper(10, 10, 0x1a1e26, 0x14171d);
    this.scene.add(this.grid);

    this.characterGroup = new THREE.Group();
    this.scene.add(this.characterGroup);

    this._onResize = () => this._resize();
    window.addEventListener('resize', this._onResize);

    this._animating = true;
    this._t = 0;
    this._loop();
  }

  _resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _loop() {
    if (!this._animating) return;
    requestAnimationFrame(() => this._loop());
    this._t += 0.016;
    if (this.characterGroup.children.length > 0) {
      this.characterGroup.children[0].rotation.y = this._t * 0.5;
    }
    this.renderer.render(this.scene, this.camera);
  }

  rebuild(heroData) {
    while (this.characterGroup.children.length > 0) {
      const c = this.characterGroup.children[0];
      this.characterGroup.remove(c);
      c.traverse?.(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach(m => m.dispose());
          else o.material.dispose();
        }
      });
    }
    const g = new THREE.Group();
    const color = ROLE_COLORS[heroData.role] ?? 0x4a90d9;

    const bodyGeo = new THREE.CapsuleGeometry(0.45, 1.0, 6, 12);
    const bodyMat = new THREE.MeshLambertMaterial({ color });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.95;
    g.add(body);

    const headGeo = new THREE.SphereGeometry(0.25, 12, 12);
    const headMat = new THREE.MeshLambertMaterial({ color: 0x2a2a30 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.05;
    g.add(head);

    if (heroData.role === 'fighter') {
      const swordGeo = new THREE.BoxGeometry(0.08, 1.3, 0.08);
      const swordMat = new THREE.MeshLambertMaterial({ color: 0xcfd8e3 });
      const sword = new THREE.Mesh(swordGeo, swordMat);
      sword.position.set(0.63, 1.0, 0.05);
      sword.rotation.z = 0.12;
      g.add(sword);
    }

    this.characterGroup.add(g);
  }
}
