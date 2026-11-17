// Менеджер статус-эффектов. Каждый бафф — плоская запись:
// { type: 'burn'|'stun'|'slow', duration, ...params }

export class Buffs {
  constructor() {
    this.byEntity = new Map(); // entity -> [buff, ...]
  }

  apply(entity, buff) {
    if (!entity) return;
    let arr = this.byEntity.get(entity);
    if (!arr) { arr = []; this.byEntity.set(entity, arr); }
    // Обновление существующего того же типа (не стакаем burn, обновляем).
    const existing = arr.find(b => b.type === buff.type);
    if (existing) {
      existing.duration = Math.max(existing.duration, buff.duration);
      Object.assign(existing, buff, { duration: existing.duration });
      return;
    }
    arr.push({ ...buff });
  }

  isStunned(entity) {
    const arr = this.byEntity.get(entity);
    if (!arr) return false;
    return arr.some(b => b.type === 'stun' && b.duration > 0);
  }

  isSlowed(entity) {
    const arr = this.byEntity.get(entity);
    if (!arr) return 0;
    let m = 0;
    for (const b of arr) if (b.type === 'slow') m = Math.max(m, b.pct || 0.2);
    return m;
  }

  // dt раз в кадр; onTick(entity, amount, type, source) вызывается для DoT.
  update(dt, onTick) {
    for (const [entity, arr] of this.byEntity.entries()) {
      for (let i = arr.length - 1; i >= 0; i--) {
        const b = arr[i];
        const elapsed=Math.min(dt,Math.max(0,b.duration));
        b.duration -= dt;
        if (b.type === 'burn' && onTick) {
          onTick(entity, (b.dps ?? 10) * elapsed, 'burn', b.source || null);
        }
        if (b.duration <= 0) arr.splice(i, 1);
      }
      if (arr.length === 0) this.byEntity.delete(entity);
    }
  }

  clear(entity) {
    this.byEntity.delete(entity);
  }

  getActiveTypes(entity) {
    const arr = this.byEntity.get(entity);
    if (!arr) return [];
    return arr.map(b => b.type);
  }
}
