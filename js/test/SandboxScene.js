// Test-sandbox для конструктора (Phase 3b).
//
// ВАЖНО: это УПРОЩЁННАЯ имитация боевой логики. Боевой AbilityExecutor
// лежит в game/js/combat/ и сюда не импортируется (разделение game/ и
// constructor/, диздок 9.2). Здесь повторены 1:1 только:
//  - геометрия сектора (arc/cone) и луча (projectile);
//  - формула снижения урона бронёй: armor/(100+armor), min 1 урона.
// Всё остальное (Buffs-менеджер, i-frames, снап, day/night) — НЕ
// повторяется. Sandbox нужен, чтобы автор героя видел "попал/промахнулся/
// сколько урона" при правке params.
//
// Сцена: герой-капсула в (0,0,0) смотрит в +Z, манекен на (0,0,dist).
// Слот выбирается из текущего героя (только шаблоны arc/cone/projectile/
// shield/toggle — passive_timer не кастуется).

import * as THREE from 'three';

const TEMPLATES = ['arc', 'cone', 'projectile', 'shield', 'toggle'];
const SLOT_LABELS = { lmb: 'ЛКМ', rmb: 'ПКМ', q: 'Q', e: 'E', f: 'F' };
const SLOT_ORDER = ['lmb', 'rmb', 'q', 'e', 'f'];

export class SandboxScene {
  constructor(root) {
    this.root = root;
    this.hero = null;
    this._vfx = [];
    this._build();
    this._initThree();
    this._bindControls();
    this._loop();
  }

  _build() {
    this.root.innerHTML =
      '<div class="section-title">Test Sandbox</div>' +
      '<div id="sandbox-wrap">' +
      '  <canvas id="sandbox-canvas"></canvas>' +
      '</div>' +
      '<div class="field">' +
      '  <label>Слот способности</label>' +
      '  <select id="sandbox-slot"></select>' +
      '</div>' +
      '<div class="field">' +
      '  <label>Дистанция до манекена</label>' +
      '  <input id="sandbox-dist" type="number" min="0.5" max="10" step="0.1" value="1.5" />' +
      '</div>' +
      '<button id="sandbox-cast" class="sb-btn primary" style="width:100%">⚡ Кастовать</button>' +
      '<button id="sandbox-respawn" class="sb-btn" style="width:100%;margin-top:6px">♻ Респавн манекена</button>' +
      '<div id="sandbox-log" class="sandbox-log"></div>';
  }

  _initThree() {
    this.canvas = this.root.querySelector('#sandbox-canvas');
    this.wrap = this.root.querySelector('#sandbox-wrap');

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0c10);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.camera.position.set(4, 3.5, -3);
    this.camera.lookAt(0, 0.9, 0.8);

    const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x2a1f14, 0.9);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffe0b0, 1.1);
    dir.position.set(4, 8, 2);
    this.scene.add(dir);

    const grid = new THREE.GridHelper(20, 20, 0x1a1e26, 0x14171d);
    this.scene.add(grid);

    // Герой
    this.heroGroup = new THREE.Group();
    const hBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.45, 1.0, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0x8a8a92 })
    );
    hBody.position.y = 0.95;
    this.heroGroup.add(hBody);
    this.scene.add(this.heroGroup);

    // Манекен
    this.dummyGroup = new THREE.Group();
    const dBody = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.45, 1.0, 6, 12),
      new THREE.MeshLambertMaterial({ color: 0xa04040 })
    );
    dBody.position.y = 0.95;
    this.dummyGroup.add(dBody);
    this.scene.add(this.dummyGroup);

    this.dummy = {
      position: new THREE.Vector3(0, 0, 1.5),
      radius: 0.45,
      height: 1.8,
      hp: 300,
      maxHp: 300,
      armor: 0,
      creatureType: 'monster'
    };
    this._applyDummyPos();
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _bindControls() {
    this.root.querySelector('#sandbox-cast').addEventListener('click', () => this._cast());
    this.root.querySelector('#sandbox-respawn').addEventListener('click', () => this._respawn());
    const distEl = this.root.querySelector('#sandbox-dist');
    distEl.addEventListener('change', () => {
      const d = parseFloat(distEl.value);
      if (isFinite(d) && d > 0) {
        this.dummy.position.z = d;
        this._applyDummyPos();
      }
    });
  }

  setHero(hero) {
    if (this.hero === hero) return;
    this.hero = hero;

    const sel = this.root.querySelector('#sandbox-slot');
    const prev = sel.value;
    sel.innerHTML = '';

    for (const k of SLOT_ORDER) {
      const ab = hero && hero.abilities ? hero.abilities[k] : null;
      if (!ab) continue;
      if (!TEMPLATES.includes(ab.template)) continue;
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = (SLOT_LABELS[k] || k) + ' — ' + (ab.name || ab.id || '?') + ' (' + ab.template + ')';
      sel.appendChild(opt);
    }
    if ([...sel.options].some(o => o.value === prev)) sel.value = prev;

    this._respawn();
    this._log('Герой: ' + (hero && hero.name ? hero.name : '—'));
  }

  _resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (w === 0 || h === 0) return;
    if (this.camera.aspect !== w / h) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    if (this.renderer.domElement.width !== Math.floor(w * this.renderer.getPixelRatio()) ||
        this.renderer.domElement.height !== Math.floor(h * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
    }
  }

  _applyDummyPos() {
    this.dummyGroup.position.set(this.dummy.position.x, 0, this.dummy.position.z);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    this._resize();

    if (this.dummy.hp <= 0) {
      this.dummyGroup.rotation.z = Math.min(Math.PI / 2, this.dummyGroup.rotation.z + 0.04);
    }

    this._updateVFX(0.016);
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _cast() {
    if (!this.hero) { this._log('Нет героя'); return; }
    const sel = this.root.querySelector('#sandbox-slot');
    const slot = sel.value;
    const ab = this.hero.abilities ? this.hero.abilities[slot] : null;
    if (!ab) { this._log('Способность не выбрана'); return; }
    if (this.dummy.hp <= 0) { this._log('Манекен мёртв — респавн'); return; }

    const t = ab.template;
    const p = ab.params || {};
    const dist = this.dummy.position.z;
    const dR = this.dummy.radius;

    if (t === 'arc' || t === 'cone') {
      const range = p.range ?? (t === 'arc' ? 1.7 : 5);
      const arcDeg = p.arcDeg ?? (t === 'arc' ? 60 : 45);
      const arcRad = (arcDeg * Math.PI) / 180;
      this._spawnArc(range, arcRad, t === 'cone' ? 0xff8844 : 0xffe0a0);

      const inRange = (dist - dR) <= range;
      const inArc = true; // манекен строго на оси +Z, aim тоже +Z → угол 0
      if (inRange && inArc) {
        let raw;
        if (t === 'arc') {
          raw = (this.hero.stats && this.hero.stats.attackDamage ? this.hero.stats.attackDamage : 30) * (p.damageMult ?? 1);
        } else {
          raw = p.damage ?? 40;
        }
        const dmg = this._applyDamage(raw);
        let extra = '';
        if (p.burnDps) extra += ' + горение ' + p.burnDps + '/с ' + (p.burnDur ?? 3) + 'с';
        if (p.stunDur) extra += ' + оглушение ' + p.stunDur + 'с';
        this._log((t === 'arc' ? 'Взмах' : 'Конус') + ': попадание, ' + dmg.toFixed(0) + ' урона' + extra);
        this._spawnFlashAtDummy(0xff5533);
      } else {
        this._log((t === 'arc' ? 'Взмах' : 'Конус') + ': промах (дист ' + dist.toFixed(1) +
          ' > ' + (range + dR).toFixed(1) + ')');
      }
      return;
    }

    if (t === 'projectile') {
      const range = p.range ?? 12;
      this._spawnFlashAtDummy(0xff8844);
      const along = dist;
      const hit = along >= 0 && along <= range + dR;
      if (hit) {
        const raw = p.damage ?? 60;
        const dmg = this._applyDamage(raw);
        this._log('Снаряд: попадание, ' + dmg.toFixed(0) + ' урона');
      } else {
        this._log('Снаряд: промах (дист ' + dist.toFixed(1) + ' > ' + (range + dR).toFixed(1) + ')');
      }
      return;
    }

    if (t === 'shield') {
      this._spawnRing(0x4aa0ff);
      this._log('Щит ' + (p.shieldAmount ?? 100) + ' на ' + (p.duration ?? 4) + 'с');
      return;
    }

    if (t === 'toggle') {
      this._spawnRing(0xcfd8e3);
      this._log('Переключение (toggle): ' +
        (p.steelBonusVs || 'steel') + ' ↔ ' + (p.silverBonusVs || 'silver') +
        ', бонус ×' + (p.bonusMult ?? 1.2));
      return;
    }

    this._log('Шаблон ' + t + ' не поддерживается в sandbox');
  }

  _applyDamage(raw) {
    const armor = this.dummy.armor || 0;
    const reduced = Math.max(1, raw * (1 - armor / (100 + armor)));
    this.dummy.hp = Math.max(0, this.dummy.hp - reduced);
    this._spawnDamageNumber(reduced);
    if (this.dummy.hp <= 0) {
      this._log('Манекен уничтожен');
    }
    return reduced;
  }

  _respawn() {
    const distEl = this.root.querySelector('#sandbox-dist');
    const d = parseFloat(distEl.value);
    if (isFinite(d) && d > 0) this.dummy.position.z = d;
    this.dummy.hp = this.dummy.maxHp;
    this.dummyGroup.rotation.z = 0;
    this._applyDummyPos();
    this._log('Манекен: ' + this.dummy.hp + ' HP, дист ' + this.dummy.position.z.toFixed(1));
  }

  _log(msg) {
    const el = this.root.querySelector('#sandbox-log');
    if (!el) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const line = document.createElement('div');
    line.textContent = '[' + hh + ':' + mm + ':' + ss + '] ' + msg;
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;
    while (el.children.length > 50) el.removeChild(el.firstChild);
  }

  _spawnArc(range, arcRad, color) {
    const seg = 20;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    for (let i = 0; i <= seg; i++) {
      const a = -arcRad / 2 + (arcRad * i) / seg;
      shape.lineTo(Math.sin(a) * range, Math.cos(a) * range);
    }
    shape.lineTo(0, 0);
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.05, 0);
    this.scene.add(mesh);
    this._vfx.push({ mesh, t: 0, ttl: 0.2, baseOpacity: 0.35 });
  }

  _spawnRing(color) {
    const geo = new THREE.RingGeometry(0.1, 0.2, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, 0.06, 0);
    this.scene.add(m);
    this._vfx.push({ mesh: m, t: 0, ttl: 0.45, baseOpacity: 0.8, kind: 'ring' });
  }

  _spawnFlashAtDummy(color) {
    const geo = new THREE.SphereGeometry(0.6, 8, 6);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, depthWrite: false
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(this.dummy.position.x, 1.0, this.dummy.position.z);
    this.scene.add(m);
    this._vfx.push({ mesh: m, t: 0, ttl: 0.15, baseOpacity: 0.9 });
  }

  _spawnDamageNumber(amount) {
    const el = document.createElement('div');
    el.className = 'sandbox-dmg';
    el.textContent = String(Math.round(amount));
    this.wrap.appendChild(el);

    const v = new THREE.Vector3(
      this.dummy.position.x,
      this.dummy.position.y + this.dummy.height + 0.4,
      this.dummy.position.z
    );
    v.project(this.camera);
    const w = this.wrap.clientWidth;
    const h = this.wrap.clientHeight;
    const sx = (v.x * 0.5 + 0.5) * w;
    const sy = (-v.y * 0.5 + 0.5) * h;
    el.style.left = sx + 'px';
    el.style.top = sy + 'px';

    let t = 0;
    const anim = () => {
      t += 0.016;
      el.style.top = (sy - t * 40) + 'px';
      el.style.opacity = String(Math.max(0, 1 - t * 1.2));
      if (t < 1) requestAnimationFrame(anim);
      else el.remove();
    };
    requestAnimationFrame(anim);
  }

  _updateVFX(dt) {
    for (let i = this._vfx.length - 1; i >= 0; i--) {
      const e = this._vfx[i];
      e.t += dt;
      const p = Math.min(1, e.t / e.ttl);
      if (e.kind === 'ring') {
        e.mesh.scale.setScalar(1 + p * 8);
      }
      if (e.mesh.material) {
        e.mesh.material.opacity = e.baseOpacity * (1 - p);
      }
      if (e.t >= e.ttl) {
        this.scene.remove(e.mesh);
        e.mesh.geometry.dispose();
        if (e.mesh.material) e.mesh.material.dispose();
        this._vfx.splice(i, 1);
      }
    }
  }
}
