import * as THREE from 'three';

export class WorldUI {
  constructor(camera) {
    this.camera = camera;
    this.root = document.getElementById('world-ui');
    this.hpBars = new Map();
    this.statusIcons = new Map();
    this.damageNumbers = [];
    this._tmp = new THREE.Vector3();
  }

  ensureHPBar(entity) {
    if (this.hpBars.has(entity)) return this.hpBars.get(entity);
    const wrap = document.createElement('div');
    wrap.className = 'unit-bar';
    const bar = document.createElement('div');
    bar.className = 'hp-bar';
    const fill = document.createElement('div');
    fill.className = 'hp-fill';
    bar.appendChild(fill);
    const icons = document.createElement('div');
    icons.className = 'status-icons';
    wrap.appendChild(bar);
    wrap.appendChild(icons);
    this.root.appendChild(wrap);
    const entry = { wrap, fill, icons };
    this.hpBars.set(entity, entry);
    return entry;
  }

  removeHPBar(entity) {
    const bar = this.hpBars.get(entity);
    if (!bar) return;
    bar.wrap.remove();
    this.hpBars.delete(entity);
  }

  spawnDamageNumber(x, y, z, amount) {
    if(amount<1||this.damageNumbers.length>100)return;
    const el = document.createElement('div');
    el.className = 'damage-number';
    el.textContent = String(Math.round(amount));
    this.root.appendChild(el);
    this.damageNumbers.push({ el, wx: x, wy: y, wz: z, t: 0, ttl: 1.0 });
  }

  _project(wx, wy, wz) {
    this._tmp.set(wx, wy, wz);
    this._tmp.project(this.camera);
    if(this._tmp.z>1||this._tmp.z< -1||Math.abs(this._tmp.x)>1.2||Math.abs(this._tmp.y)>1.2)return null;
    return {
      sx: (this._tmp.x * 0.5 + 0.5) * window.innerWidth,
      sy: (-this._tmp.y * 0.5 + 0.5) * window.innerHeight
    };
  }

  update(entityList, dt, buffs = null) {
    for (const [entity, bar] of this.hpBars.entries()) {
      if (!entity) { bar.wrap.remove(); this.hpBars.delete(entity); continue; }
      if (entity.isDead || entity.visibleToPlayer===false || entity.hp<=0) { bar.wrap.style.display = 'none'; continue; }
      
      const topY = entity.position.y + (entity.height || 1.8) + 0.6;
      const p = this._project(entity.position.x, topY, entity.position.z);
      if (!p) { bar.wrap.style.display = 'none'; continue; }
      bar.wrap.style.display = 'block';
      bar.wrap.style.transform = 'translate(' + p.sx + 'px, ' + p.sy + 'px) translate(-50%, -50%)';
      const pct = Math.max(0, Math.min(100, (entity.hp / entity.maxHp) * 100));
      bar.fill.style.width = pct + '%';
      const healthyColor = entity.faction === 'blue'
        ? '#42b9ff'
        : entity.faction === 'red'
          ? '#ff604f'
          : '#d4b55f';
      bar.fill.style.background = entity.hp <= 0 ? '#555' : (pct < 30 ? '#ffba3b' : healthyColor);

      if (buffs) {
        const types = buffs.getActiveTypes(entity);
        let html = '';
        if(types.includes('burn'))html+='<span class="si si-burn">DOT</span>';
        if(types.includes('stun'))html+='<span class="si si-stun">STUN</span>';
        if(types.includes('slow'))html+='<span class="si si-slow">SLOW</span>';
        if (bar.icons.innerHTML !== html) bar.icons.innerHTML = html;
      }
    }
    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.t += dt;
      if (d.t > d.ttl) { d.el.remove(); this.damageNumbers.splice(i, 1); continue; }
      const prog = d.t / d.ttl;
      const p = this._project(d.wx, d.wy + prog * 1.8, d.wz);
      if (!p) { d.el.style.display = 'none'; continue; }
      d.el.style.display = 'block';
      d.el.style.transform = 'translate(' + p.sx + 'px, ' + p.sy + 'px) translate(-50%, -50%)';
      d.el.style.opacity = String(1 - prog);
    }
  }
}
