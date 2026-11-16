import * as THREE from 'three';
import { applyDamage } from './Damage.js';
import { COMBAT, BOSS, PROJECTILES } from '../config.js';
import {ProjectileSystem} from './ProjectileSystem.js';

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
    this.listener=ctx.listener||null;
    this._diagDone = false;
    this._castCounter = 0;
    this.delayed=[];this.groundZones=[];
    this.projectiles=new ProjectileSystem({units:this.getEnemies,heightmap:this.heightmap,vfx:this.vfx,limit:PROJECTILES.limit});
  }

  _diagOnce(source) {
    if (this._diagDone) return;
    this._diagDone = true;
    if(!new URLSearchParams(location.search).has('debug'))return;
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
      if(this.heightmap&&!this.heightmap.lineClear(source.position.x,source.position.z,enemy.position.x,enemy.position.z,.05))continue;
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
    if (new URLSearchParams(location.search).has('debug') && this._castCounter <= 20) {
      console.log('[CAST ' + label + '] in-cone=' + inCone + ', allies-skipped=' + skipped + ', damaged=' + damaged);
    }
  }

  execute(ability, source, aimDir) {
    if (!ability || !ability.template) return false;
    this._diagOnce(source);
    if(this.audio&&(!this.listener||source.position.distanceTo(this.listener.position)<22)){const basic=ability===source.data?.abilities?.lmb;if(basic){if(ability.template==='projectile')this.audio.playShot();else this.audio.playSwing();}else this.audio.playCast();}
    const t = ability.template;
    if(t==='heal_beam')return this._healBeam(ability,source,aimDir);
    if(t==='heal_area')return this._healArea(ability,source);
    if(t==='steroid'){source.combatBuff={...ability.params,remaining:ability.params.duration};return true;}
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
    const damaged = this._applyHit(enemies, damage, source, {...p,_spell:true});
    if(source.talentMods?.doubleCone&&ability===source.data.abilities.q)this._applyHit(enemies,damage,source,{...p,_spell:true});
    if(source.talentMods?.groundBurn&&ability.id==='igni'){const pos={x:source.position.x+aimDir.x*range*.55,y:source.position.y,z:source.position.z+aimDir.z*range*.55};this.groundZones.push({pos,radius:range*.5,source,dps:p.burnDps??0,remaining:source.talentMods.groundDur,tick:0});this.vfx?.zone(pos,range*.5,source.talentMods.groundDur,0xd8783f);}
    this._reportCast(ability.id || 'cone', inCone.length, skipped, damaged);

    if (this.vfx) {
      for (const e of enemies) this.vfx.burst({ x: e.position.x, y: e.position.y + 1.2, z: e.position.z }, color, 6);
    }
    return true;
  }

  _projectile(ability, source, aimDir) {
    const p = ability.params || {};
    const range = p.range ?? 12;
    const damage = ability===source.data?.abilities?.lmb ? (p.damage??source.data.stats.attackDamage)+(source.stats.attackDamage-source.data.stats.attackDamage)+(p.flatDamage||0) : (p.damage??60);
    if(this.vfx&&(!this.listener||source.position.distanceTo(this.listener.position)<22)){const muzzle=source.visual?.muzzle?.()||{x:source.position.x+aimDir.x*.45,y:source.position.y+1.05,z:source.position.z+aimDir.z*.45};this.vfx.beam(muzzle,{x:muzzle.x+aimDir.x*.4,y:muzzle.y,z:muzzle.z+aimDir.z*.4},0xffe2a7);}
    const params={...p,_spell:ability!==source.data?.abilities?.lmb};if(source.talentMods?.executeKunai)params.execute=true;
    return this.projectiles.shoot({source,direction:aimDir,range,speed:p.speed??PROJECTILES.speed,radius:p.radius??PROJECTILES.radius,color:source.faction==='red'?0xff9e5b:0xb9e6ff,pierce:!!p.pierce,hit:target=>{this._applyHit([target],damage,source,params);this._reportCast(ability.id,1,0,1);}});
  }

  update(dt){
    this.projectiles.update(dt);
    for(let i=this.groundZones.length-1;i>=0;i--){const zone=this.groundZones[i];const tick=Math.min(dt,zone.remaining);zone.remaining-=dt;for(const e of this.getEnemies()){if(e.faction===zone.source.faction||e.hp<=0||e.isDead||Math.hypot(e.position.x-zone.pos.x,e.position.z-zone.pos.z)>zone.radius+(e.radius||.4))continue;const amount=applyDamage(e,zone.dps*tick,zone.source,{dot:true,spell:true});if(amount>0)this.onDamage(e,amount,zone.source);}if(zone.remaining<=0)this.groundZones.splice(i,1);}
    for(let i=this.delayed.length-1;i>=0;i--){const task=this.delayed[i];task.remaining-=dt;if(task.remaining<=0){task.run();this.delayed.splice(i,1);}}
  }

  _allies(source){return this.getEnemies().filter(u=>u.faction===source.faction&&u.hp>0&&!u.isDead&&u.isHero);}
  _healBeam(ability,source,aimDir){
    const p=ability.params;let best=null,distance=Infinity;
    for(const u of this._allies(source)){if(u===source||u.hp>=u.maxHp)continue;const dx=u.position.x-source.position.x,dz=u.position.z-source.position.z,along=dx*aimDir.x+dz*aimDir.z,perp=Math.abs(dx*aimDir.z-dz*aimDir.x);if(along<0||along>p.range||perp>1.6)continue;if(along<distance){best=u;distance=along;}}
    if(!best)best=source;
    if(best.hp>=best.maxHp)return false;const restored=Math.min(best.maxHp-best.hp,p.heal);best.hp+=restored;if(source.metrics)source.metrics.healing+=restored;this.vfx?.beam({...source.position,y:source.position.y+1.2},{...best.position,y:best.position.y+1.2},0x8fddab);this.vfx?.ring(best.position,.7,0x8fddab);this.audio?.playHeal();return true;
  }
  _healArea(ability,source){const p=ability.params;for(const u of this._allies(source)){if(u.position.distanceTo(source.position)>p.radius)continue;const restored=Math.min(u.maxHp-u.hp,p.heal);u.hp+=restored;if(source.metrics)source.metrics.healing+=restored;if(p.shieldAmount)u.shield={amount:Math.max(u.shield?.amount||0,p.shieldAmount),expires:p.duration||3,source};this.vfx?.ring(u.position,1,0x8fddab);}return true;}

  _shield(ability, source, aimDir) {
    const p = ability.params || {};
    source.shield = { source, amount: p.shieldAmount ?? 100, expires: p.duration ?? 4 };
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
      if (source.stance === 'defense') {
        source.stance = 'attack';
        if (this.vfx) this.vfx.ring(source.position, 1.0, 0xffcc33);
      } else {
        source.stance = 'defense';
        const mult = (source.talentMods && source.talentMods.stanceMult) ? source.talentMods.stanceMult : 1.6;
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

    const requested=source.aimPoint??{x:source.position.x+aimDir.x*range,z:source.position.z+aimDir.z*range};
    const distance=Math.hypot(requested.x-source.position.x,requested.z-source.position.z),clamp=Math.min(1,range/Math.max(.001,distance));
    const tx=source.position.x+(requested.x-source.position.x)*clamp,tz=source.position.z+(requested.z-source.position.z)*clamp;
    const origin={x:tx,y:this.heightmap?.getHeightAt(tx,tz)??source.position.y,z:tz};
    const run=()=>{const zone=this.getEnemies().filter(e=>e&&e.hp>0&&!e.isDead&&e!==source&&Math.hypot(e.position.x-tx,e.position.z-tz)<=radius+(e.radius||.4));const[enemies,skipped]=this._filterEnemies(zone,source);const damaged=this._applyHit(enemies,damage,source,{...p,_spell:true});this._reportCast(ability.id,zone.length,skipped,damaged);this.vfx?.burst({...origin,y:origin.y+.5},0xe8a76b,12);this.vfx?.ring(origin,radius,0xe8a76b);};
    if(p.delay>0){this.vfx?.zone(origin,radius,p.delay,source.faction==='red'?0xfa865b:0x74c7e6);this.delayed.push({remaining:p.delay,run});}else run();
    return true;
  }

  _dash(ability, source, aimDir) {
    const p = ability.params || {};
    const range = p.range ?? 4.5;
    const dir = p.forward ? 1 : -1;
    const nx = source.position.x + dir * aimDir.x * range;
    const nz = source.position.z + dir * aimDir.z * range;

    if (source.canMoveTo && !source.canMoveTo(nx, nz, this.getEnemies(), this.heightmap)) {
       return false;
    }

    source.position.x = nx;
    source.position.z = nz;
    if(source.talentMods?.shieldOnDash)source.shield={amount:source.talentMods.shieldOnDash,expires:2};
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

      if (e.isTower && source && source.towerBuffTimer > 0) {
        dmg *= BOSS.buffMult;
      }

      const applied = applyDamage(e, dmg, source, {spell:!!params._spell});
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
