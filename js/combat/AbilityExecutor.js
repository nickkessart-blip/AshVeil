import * as THREE from 'three';
import { applyDamage } from './Damage.js';
import { COMBAT } from '../config.js';

if (typeof window !== 'undefined') {
  window.__execStats = window.__execStats || { casts: 0, damaged: 0, alliedSkipped: 0, noFaction: 0 };
}

export class AbilityExecutor {
  constructor(ctx) {
    this.scene = ctx.scene;
    this.getEnemies = ctx.getEnemies || (() => []);
    this.onDamage = ctx.onDamage || (() => {});
    this.buffs = ctx.buffs || null;
    this.vfx = ctx.vfx || null;
    this.heightmap = ctx.heightmap || null;
    this.onShield = ctx.onShield || (() => {});
    this.audio = ctx.audio || null;
    this._diagDone = false;
    this._castCounter = 0;
  }

  _diagOnce(source) {
    if (this._diagDone) return;
    this._diagDone = true;
    try {
      const sName = (source && source.constructor && source.constructor.name) || '?';
      console.log('[EXEC diag] source:', sName, 'faction=', source && source.faction);
      const all = this.getEnemies();
      console.log('[EXEC diag] getEnemies:', all.length, 'units');
      for (const u of all) {
        const nm = (u && u.constructor && u.constructor.name) || '?';
        const extra = u && u.isMinion ? ' (minion:' + u.minionType + ')' : '';
        console.log('  -', nm + extra, 'faction=', u && u.faction, 'hp=', u && u.hp);
      }
    } catch (e) {
      console.warn('[EXEC diag] failed:', e);
    }
  }

  _collectInSector(source, aimAngle, halfArc, range) {
    const out = [];
    for (const enemy of this.getEnemies()) {
      if (!enemy || enemy.hp <= 0 || enemy.isDead || enemy === source) continue;
      const dx = enemy.position.x - source.position.x;
      const dz = enemy.position.z - source.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > range + (enemy.radius || 0)) continue;
      let diff = Math.atan2(dx, dz) - aimAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= halfArc) out.push(enemy);
    }
    return out;
  }

  _filterEnemies(all, source) {
    const stats = window.__execStats;
    const srcFaction = source && source.faction;
    if (!srcFaction) {
      if (stats) stats.noFaction++;
      console.error('[EXEC] cast WITHOUT faction — abort all hits', source);
      return [[], all.length];
    }
    const out = [];
    let skipped = 0;
    for (const e of all) {
      if (!e) continue;
      if (e.faction && e.faction === srcFaction) {
        skipped++;
        if (stats) stats.alliedSkipped++;
        continue;
      }
      out.push(e);
    }
    return [out, skipped];
  }

  _reportCast(label, inCone, skipped, damaged) {
    this._castCounter++;
    const stats = window.__execStats;
    if (stats) { stats.casts++; stats.damaged += damaged; }
    if (this._castCounter <= 20) {
      console.log('[CAST ' + label + '] in-cone=' + inCone + ', allies-skipped=' + skipped + ', damaged=' + damaged);
    }
  }

  execute(ability, source, aimDir) {
    if (!ability || !ability.template) return false;
    this._diagOnce(source);
    if (this.audio) this.audio.playCast();
    const t = ability.template;
    if (t === 'arc') return this._arc(ability, source, aimDir);
    if (t === 'cone') return this._cone(ability, source, aimDir);
    if (t === 'projectile') return this._projectile(ability, source, aimDir);
    if (t === 'shield') return this._shield(ability, source, aimDir);
    if (t === 'toggle') return this._toggle(ability, source, aimDir);
    if (t === 'aoe_circle') return this._aoeCircle(ability, source, aimDir);
    if (t === 'dash') return this._dash(ability, source, aimDir);
    return false;
  }

  _arc(ability, source, aimDir) {
    const p = ability.params || {};
    const arcRad = ((p.arcDeg ?? 60) * Math.PI) / 180;
    const halfArc = arcRad / 2;
    const range = p.range ?? 1.7;
    const aimAngle = Math.atan2(aimDir.x, aimDir.z);
    const baseDamage = (source.stats && source.stats.attackDamage) || COMBAT.defaultAttackDamage;
    const damage = baseDamage * (p.damageMult ?? 1) + (p.flatDamage || 0);

    if (this.vfx) this.vfx.arc(source.position, aimAngle, range, arcRad, 0xffe0a0);

    const inCone = this._collectInSector(source, aimAngle, halfArc, range);
    const [enemies, skipped] = this._filterEnemies(inCone, source);
    const damaged = this._applyHit(enemies, damage, source, p);
    this._reportCast('Взмах', inCone.length, skipped, damaged);
    if (source.talentMods && source.talentMods.doubleSlash) {
      this._applyHit(enemies, damage, source, p);
    }
    return true;
  }

  _cone(ability, source, aimDir) {
    const p = ability.params || {};
    const arcRad = ((p.arcDeg ?? 45) * Math.PI) / 180;
    const halfArc = arcRad / 2;
    const range = p.range ?? 5;
    const aimAngle = Math.atan2(aimDir.x, aimDir.z);
    const damage = p.damage ?? 40;

    const color = ability.id === 'aard' ? 0x66ccff : 0xff8844;
    if (this.vfx) this.vfx.arc(source.position, aimAngle, range, arcRad, color);

    const inCone = this._collectInSector(source, aimAngle, halfArc, range);
    const [enemies, skipped] = this._filterEnemies(inCone, source);
    const damaged = this._applyHit(enemies, damage, source, p);
    this._reportCast(ability.id || 'cone', inCone.length, skipped, damaged);

    if (this.vfx) {
      for (const e of enemies) this.vfx.burst({ x: e.position.x, y: e.position.y + 1.2, z: e.position.z }, color, 6);
    }
    return true;
  }

  _projectile(ability, source, aimDir) {
    const p = ability.params || {};
    const range = p.range ?? 12;
    const damage = p.damage ?? 60;
    const aimAngle = Math.atan2(aimDir.x, aimDir.z);
    const ax = Math.sin(aimAngle), az = Math.cos(aimAngle);

    const inLine = [];
    for (const enemy of this.getEnemies()) {
      if (!enemy || enemy.hp <= 0 || enemy.isDead || enemy === source) continue;
      const dx = enemy.position.x - source.position.x;
      const dz = enemy.position.z - source.position.z;
      const along = dx * ax + dz * az;
      if (along < 0 || along > range) continue;
      const perp = Math.hypot(dx - ax * along, dz - az * along);
      if (perp <= (enemy.radius || 0.4) + 0.4) inLine.push(enemy);
    }

    const [enemies, skipped] = this._filterEnemies(inLine, source);
    const params = { ...p };
    if (source.talentMods && source.talentMods.executeKunai) params.execute = true;
    const damaged = this._applyHit(enemies, damage, source, params);
    this._reportCast(ability.id || 'projectile', inLine.length, skipped, damaged);
    return true;
  }

  _shield(ability, source, aimDir) {
    const p = ability.params || {};
    source.shield = { amount: p.shieldAmount ?? 100, expires: p.duration ?? 4 };
    if (this.vfx) this.vfx.ring(source.position, 1.2, 0x4aa0ff);
    return true;
  }

  _toggle(ability, source, aimDir) {
    if (ability.id === 'sword_swap') {
      source.swordMode = source.swordMode === 'silver' ? 'steel' : 'silver';
      if (this.vfx) this.vfx.ring(source.position, 0.8, source.swordMode === 'silver' ? 0xcfd8e3 : 0xffd070);
    } else if (ability.id === 'stance_swap') {
      source.stance = source.stance === 'shadow' ? 'blade' : 'shadow';
      if (this.vfx) this.vfx.ring(source.position, 0.9, source.stance === 'shadow' ? 0x8040ff : 0xffaa44);
    } else if (ability.id === 'symbiosis') {
      source.mode = source.mode === 'poison' ? 'roots' : 'poison';
      if (this.vfx) this.vfx.ring(source.position, 0.9, source.mode === 'poison' ? 0x40ff40 : 0x8a5a3b);
    } else if (ability.id === 'mountain_stance') {
      if (!source._baseArmor) source._baseArmor = source.stats.armor;
      if (source.stance === 'defense') {
        source.stance = 'attack';
        source.stats.armor = source._baseArmor;
        if (this.vfx) this.vfx.ring(source.position, 1.0, 0xffcc33);
      } else {
        source.stance = 'defense';
        const mult = (source.talentMods && source.talentMods.stanceMult) ? source.talentMods.stanceMult : 1.6;
        source.stats.armor = Math.round(source._baseArmor * mult);
        if (this.vfx) this.vfx.ring(source.position, 1.2, 0x888888);
      }
    }
    return true;
  }

  _aoeCircle(ability, source, aimDir) {
    const p = ability.params || {};
    const range = p.range ?? 7.0;
    const radius = p.radius ?? 2.5;
    const damage = p.damage ?? 70;

    const tx = source.position.x + aimDir.x * range;
    const tz = source.position.z + aimDir.z * range;

    if (this.vfx) {
      this.vfx.ring({ x: tx, y: source.position.y, z: tz }, radius, 0xff8844);
    }

    const inZone = [];
    for (const e of this.getEnemies()) {
      if (!e || e.hp <= 0 || e.isDead || e === source) continue;
      const d = Math.hypot(e.position.x - tx, e.position.z - tz);
      if (d <= radius + (e.radius || 0.4)) inZone.push(e);
    }

    const [enemies, skipped] = this._filterEnemies(inZone, source);
    const damaged = this._applyHit(enemies, damage, source, p);
    this._reportCast(ability.id || 'aoe', inZone.length, skipped, damaged);
    if (this.vfx) this.vfx.burst({ x: tx, y: source.position.y + 1, z: tz }, 0xff8844, 10);
    return true;
  }

  _dash(ability, source, aimDir) {
    const p = ability.params || {};
    const range = p.range ?? 4.5;
    const dir = p.forward ? 1 : -1;
    const nx = source.position.x + dir * aimDir.x * range;
    const nz = source.position.z + dir * aimDir.z * range;

    if (source.canMoveTo && !source.canMoveTo(nx, nz, [], this.heightmap)) {
       return false;
    }

    source.position.x = nx;
    source.position.z = nz;
    if (this.vfx) this.vfx.burst({ x: source.position.x, y: source.position.y + 1, z: source.position.z }, 0xffffff, 6);
    return true;
  }

  _applyHit(enemies, damage, source, params) {
    let damaged = 0;
    const srcFaction = source && source.faction;
    for (const e of enemies) {
      if (!e) continue;
      if (e.faction && srcFaction && e.faction === srcFaction) {
        const nm = (e.constructor && e.constructor.name) || '?';
        console.warn('[FACTION LEAK]', nm, 'faction=' + e.faction, 'srcFaction=' + srcFaction);
        continue;
      }

      let dmg = damage;

      if (source && source.stance === 'shadow') {
        dmg *= 0.85;
      } else if (source && source.talentMods && source.talentMods.bladeDmgMult) {
        dmg *= source.talentMods.bladeDmgMult;
      }

      if (params.execute && e.maxHp > 0 && e.hp / e.maxHp < 0.3) {
        dmg *= 1.5;
      }

      const applied = applyDamage(e, dmg, source);
      if (applied > 0) {
        damaged++;
        this.onDamage(e, applied, source);
        if (this.vfx) this.vfx.flash(e, 0xff5533);
        if (this.buffs) {
          if (params.burnDps) this.buffs.apply(e, { type: 'burn', duration: params.burnDur || 3, dps: params.burnDps, source });
          if (params.stunDur) this.buffs.apply(e, { type: 'stun', duration: params.stunDur, source });
          if (params.slowPct) this.buffs.apply(e, { type: 'slow', duration: params.slowDur || 2, pct: params.slowPct, source });

          if (source && source.mode === 'poison' && !params.burnDps) {
            const dps = (source.talentMods && source.talentMods.poisonMaster) ? 15 : 10;
            this.buffs.apply(e, { type: 'burn', duration: 2, dps, source });
          }
          if (source && source.mode === 'roots' && !params.slowPct) {
            this.buffs.apply(e, { type: 'slow', duration: 1.5, pct: 0.3, source });
          }
        }
        if (params.knockback && this.heightmap) {
          const dx = e.position.x - source.position.x;
          const dz = e.position.z - source.position.z;
          const len = Math.hypot(dx, dz) || 1;
          const kb = params.knockback * 0.01;
          const nx = e.position.x + (dx / len) * kb;
          const nz = e.position.z + (dz / len) * kb;
          if (this.heightmap.isWalkable(e.position.x, e.position.z, nx, nz)) {
            e.position.x = nx; e.position.z = nz;
          }
        }
      }
    }
    if (damaged > 0 && this.audio) this.audio.playHit();
    return damaged;
  }
}
