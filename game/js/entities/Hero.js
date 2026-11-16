import * as THREE from 'three';
import { Unit } from './Unit.js';
import { PROGRESSION, DASH, GAMEPLAY } from '../config.js';
import {ModelLibrary} from '../loaders/ModelLibrary.js';
import { getTalentApplier } from '../systems/Talents.js';

const ROLE_COLORS = {
  fighter: 0x8a8a92, woodsman: 0x8a5a3b, ranger: 0x2a7a4a,
  assassin: 0x6a3b8a, tank: 0x3b6ac2
};

export class Hero extends Unit {
  constructor(data, opts = {}) {
    if (!data || !data.id) throw new Error('Hero: data.id is required');
    super({
      x: opts.x, z: opts.z,
      color: ROLE_COLORS[data.role] ?? 0x4a90d9,
      radius: 0.45, height: 1.9,
      speed: data.stats?.moveSpeed ?? 6,
      maxHp: data.stats?.maxHp ?? 100,
      creatureType: 'humanoid'
    });

    this.audio = opts.audio || null;
    this.data = JSON.parse(JSON.stringify(data));
    this.isHero = true;
    this.casts={};
    this.metrics={heroDamage:0,structureDamage:0,neutralDamage:0,healing:0,shielding:0,defenseDamage:0,captures:0};
    this.id = data.id;
    this.name = data.name;
    this.role = data.role;
    this.stats = { ...(data.stats ?? {}) };
    this.maxMana = this.stats.manaMax ?? 0;
    this.mana = this.maxMana;

    this.level = 1;
    this.xp = 0;
    this.xpToNext = Hero.xpForLevel(1);
    this.pendingTalentLevels = [];
    this.talents = {};
    this.talentMods = {};
    this.swordBonusMult = 1.2;

    this.stance = undefined;
    this.mode = undefined;
    this._baseArmor = undefined;

    this.perkFlags = {};
    this.perkXpMult = 1;
    this.towerBuffTimer = 0;

    this.attackCooldown = 0;
    this.cooldowns = { lmb: 0, rmb: 0, q: 0, e: 0, f: 0 };
    this.shield = { amount: 0, expires: 0 };
    this.swordMode = this.id==='kael'?'steel':undefined;

    this.isDashing = false;
    this.dashTime = 0;
    this.dashDir = new THREE.Vector3();
    this.dashCooldown = 0;

    this.isDead = false;
    this.respawnTimer = 0;
    this.basePos = new THREE.Vector3(opts.x, 0, opts.z);

    this.kills = 0;
    this.deaths = 0;
    this.assists=0;
    this.aimPoint=null;
    this.combatBuff=null;
    this.combatTime=0;

    const passive = this.data.abilities?.passive;
    this.evadeReady = passive && passive.params?.effect === 'evade';
    this.evadeInterval = passive?.params?.cooldown ?? 8;
    this.evadeCooldown = 0;
    this.evadeMaxCharges=1;this.evadeCharges=this.evadeReady?1:0;

    this.mesh.name = 'hero:' + this.id;
    this.visual=ModelLibrary.attach(this);
    if(!this.visual)this._addRoleVisuals();
  }

  static xpForLevel(level) {
    const l = Math.max(1, Math.min(PROGRESSION.maxLevel, level));
    return Math.round(PROGRESSION.xpBase * Math.pow(PROGRESSION.xpGrowth, l - 1));
  }

  addXp(amount) {
    if (!amount || amount <= 0) return;
    if (this.level >= PROGRESSION.maxLevel) { this.xp = 0; return; }
    this.xp += amount;
    while (this.level < PROGRESSION.maxLevel && this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Hero.xpForLevel(this.level);
      if (PROGRESSION.talentLevels.includes(this.level)) {
        this.pendingTalentLevels.push(this.level);
      }
      if (this.onLevelUp) this.onLevelUp(this.level);
    }
    if (this.level >= PROGRESSION.maxLevel) this.xp = 0;
  }

  applyTalent(talent, level) {
    if (!talent || !talent.id || this.talents[level] || this.level<level) return;
    this.talents[level] = talent.id;
    if(talent.effects?.stats){const oldHp=this.maxHp,oldMana=this.maxMana;for(const[key,value]of Object.entries(talent.effects.stats)){if(Object.hasOwn(this.stats,key)&&Number.isFinite(value))this.stats[key]+=value;}this.maxHp=this.stats.maxHp;this.maxMana=this.stats.manaMax;this.hp+=this.maxHp-oldHp;this.mana+=this.maxMana-oldMana;return;}
    const applier = getTalentApplier(talent.id);
    if (!applier || !applier.implemented) return;
    try { applier.apply(this); } catch (e) { console.error(e); }
  }

  getArmor() {return ((this.stats.armor||0)+(this.auraArmor||0)+(this.nearbyArmor||0))*(this.stance==='defense'?(this.talentMods.stanceMult||1.6):1);}

  startDash(dir) {
    if (this.dashCooldown > 0 || this.isDashing || this.isDead) return false;
    this.isDashing = true;
    this.dashTime = DASH.duration;
    this.dashCooldown = DASH.cooldown;
    this.dashDir.copy(dir);
    return true;
  }

  die() {
    if (this.isDead) return;
    this.isDead = true;
    this.respawnTimer = 6;
    this.isDashing = false;
    this.hp = 0;
    this.mana = 0;
    this.visual?.die();
    this.mesh.visible = !!this.visual;
    this.shadow.mesh.visible = false;
    if (this.shield) this.shield.amount = 0;
    this.deaths += 1;
    if (this.audio && !this.isBot) this.audio.playDeath();
  }

  respawn() {
    this.isDead = false;
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this.position.copy(this.basePos);
    this.mesh.visible = true;
    this.shadow.mesh.visible = true;
    this.lastAttacker = null;
    this._autoShieldUsed=false;
    this.visual?.respawn();
    if(this.isBot){this.wpIndex=1;this._path=[];}
  }

  _addRoleVisuals() {
    // Procedural Sentinel-style presentation: original low-poly geometry with
    // dark armour, luminous tech accents and a distinct combat silhouette per role.
    // It deliberately avoids copying any proprietary character mesh.
    const accentByRole = {
      fighter: 0x48bfff,
      ranger: 0xffb34a,
      assassin: 0xb56cff,
      woodsman: 0x55e0b0,
      tank: 0x6aa2ff
    };
    const accent = accentByRole[this.role] ?? 0x48bfff;
    const armour = new THREE.MeshStandardMaterial({ color: 0x151b24, roughness: 0.62, metalness: 0.48 });
    const armour2 = new THREE.MeshStandardMaterial({ color: 0x2a3442, roughness: 0.5, metalness: 0.62 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x080b10, roughness: 0.72, metalness: 0.35 });
    const glow = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.65,
      roughness: 0.28,
      metalness: 0.3
    });

    if (this._body?.material) {
      this._body.material.color.setHex(0x202733);
      this._body.material.emissive?.setHex(accent);
      if ('emissiveIntensity' in this._body.material) this._body.material.emissiveIntensity = 0.08;
    }

    const selector = new THREE.Mesh(
      new THREE.RingGeometry(this.radius * 1.18, this.radius * 1.33, 36),
      new THREE.MeshBasicMaterial({ color: 0x38c8ff, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
    );
    selector.rotation.x = -Math.PI / 2;
    selector.position.y = 0.035;
    selector.renderOrder = 3;
    this.mesh.add(selector);
    this._selectorRing = selector;

    const rig = new THREE.Group();
    rig.name = 'sentinel-rig';
    this.mesh.add(rig);
    this._roleRig = rig;
    this._visualTime = 0;

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.56, 0.42), armour);
    chest.position.set(0, 1.28, 0);
    chest.rotation.x = -0.04;
    rig.add(chest);

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.08), armour2);
    chestPlate.position.set(0, 1.31, 0.245);
    rig.add(chestPlate);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), glow);
    core.position.set(0, 1.32, 0.305);
    rig.add(core);
    this._powerCore = core;

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.36), armour2);
      shoulder.position.set(side * 0.47, 1.48, 0);
      shoulder.rotation.z = side * -0.16;
      rig.add(shoulder);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.56, 6), armour);
      forearm.position.set(side * 0.5, 1.0, 0.02);
      forearm.rotation.z = side * -0.08;
      rig.add(forearm);
    }

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 8), armour);
    helmet.scale.set(1, 0.9, 0.92);
    helmet.position.set(0, 1.98, 0);
    rig.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.095, 0.07), glow);
    visor.position.set(0, 1.99, 0.285);
    visor.rotation.x = -0.05;
    rig.add(visor);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 8), dark);
    belt.position.y = 0.83;
    rig.add(belt);

    const addEnergyBlade = (side = 1, length = 1.15) => {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 6), dark);
      handle.position.set(side * 0.58, 0.92, 0.12);
      handle.rotation.z = side * -0.18;
      rig.add(handle);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.065, length, 0.055), glow);
      blade.position.set(side * 0.69, 1.5, 0.12);
      blade.rotation.z = side * -0.18;
      rig.add(blade);
      return blade;
    };

    if (this.role === 'fighter') {
      addEnergyBlade(1, 1.25);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.09), armour2);
      guard.position.set(0.59, 1.03, 0.12);
      guard.rotation.z = -0.18;
      rig.add(guard);
    } else if (this.role === 'ranger') {
      const rifle = new THREE.Group();
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.78), armour2);
      receiver.position.z = 0.25;
      rifle.add(receiver);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 7), dark);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = 0.95;
      rifle.add(barrel);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 8), glow);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.z = 1.32;
      rifle.add(muzzle);
      const sight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.24), glow);
      sight.position.set(0, 0.15, 0.32);
      rifle.add(sight);
      rifle.position.set(0.42, 1.16, 0.12);
      rifle.rotation.y = -0.12;
      rig.add(rifle);
    } else if (this.role === 'assassin') {
      addEnergyBlade(1, 0.72);
      addEnergyBlade(-1, 0.72);
      const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.0, 7, 1, true), new THREE.MeshStandardMaterial({
        color: 0x10131b, roughness: 0.88, metalness: 0.05, side: THREE.DoubleSide
      }));
      cloak.position.set(0, 1.1, -0.26);
      cloak.rotation.x = 0.08;
      rig.add(cloak);
    } else if (this.role === 'woodsman') {
      const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.42, 7), armour2);
      emitter.position.set(0.58, 1.12, 0.08);
      emitter.rotation.z = -0.08;
      rig.add(emitter);
      const emitterHead = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 6, 12), glow);
      emitterHead.position.set(0.64, 1.82, 0.08);
      emitterHead.rotation.x = Math.PI / 2;
      rig.add(emitterHead);
      const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.52, 8), dark);
      canister.position.set(-0.3, 1.15, -0.28);
      rig.add(canister);
    } else if (this.role === 'tank') {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.12, 8), armour2);
      shield.rotation.z = Math.PI / 2;
      shield.position.set(-0.66, 1.22, 0.1);
      rig.add(shield);
      const shieldCore = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.135, 8), glow);
      shieldCore.rotation.z = Math.PI / 2;
      shieldCore.position.set(-0.73, 1.22, 0.1);
      rig.add(shieldCore);
      const hammerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 7), dark);
      hammerShaft.position.set(0.62, 1.15, 0.06);
      rig.add(hammerShaft);
      const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.3), armour2);
      hammer.position.set(0.62, 1.8, 0.06);
      rig.add(hammer);
      const hammerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.31), glow);
      hammerGlow.position.set(0.62, 1.8, 0.06);
      rig.add(hammerGlow);
    }
  }

  update(dt, input, heightmap, cameraRig, opts = {}) {
    this.towerBuffTimer=Math.max(0,(this.towerBuffTimer||0)-dt);
    if (this.isDead) {
      this.respawnTimer -= dt;
      this.visual?.update(dt);if(this.respawnTimer<4.8)this.mesh.visible=false;
      if (this.respawnTimer <= 0) this.respawn();
      return;
    }

    if (this.hp <= 0) {
      this.die();
      return;
    }

    this._visualTime = (this._visualTime || 0) + dt;
    if (this._selectorRing) {
      this._selectorRing.material.color.setHex(this.faction === 'red' ? 0xff5638 : 0x39cfff);
      this._selectorRing.material.opacity = this.faction === 'neutral' ? 0.45 : 0.76;
    }
    if (this._roleRig) this._roleRig.position.y = Math.sin(this._visualTime * 3.2) * 0.012;
    if (this._powerCore) {
      this._powerCore.rotation.y += dt * 2.6;
      this._powerCore.rotation.x += dt * 1.3;
    }

    this.combatTime+=dt;
    if(this.combatBuff){this.combatBuff.remaining-=dt;if(this.combatBuff.remaining<=0)this.combatBuff=null;}
    const isNight = opts.isNight;
    let speedMult = isNight ? GAMEPLAY.nightSpeedMult : 1.0;
    if (opts.slowed) speedMult *= Math.max(0.3, 1 - opts.slowed);
    
    if (this.stance === 'shadow') {
      let shadowMult = 1.3;
      if (this.talentMods.shadowSpeedMult) shadowMult += 0.2;
      if (this.talentMods.shadowSpeedFull) shadowMult = 1.5;
      speedMult *= shadowMult;
    }
    if (this.stance === 'defense') speedMult *= 0.8;
    
    this.speed = (this.stats.moveSpeed || 6) * speedMult * (this.combatBuff?.speedMult??1);

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);


    if (this.isDashing) {
      this.dashTime -= dt;
      const step = (DASH.distance / DASH.duration) * dt;
      const nx = this.position.x + this.dashDir.x * step;
      const nz = this.position.z + this.dashDir.z * step;

      if (this.canMoveTo(nx, nz, opts.allUnits, heightmap)) {
        this.position.x = nx;
        this.position.z = nz;
      } else {
        this.isDashing = false;
      }

      const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
      this.position.y = groundY;
      this.mesh.position.set(this.position.x, groundY, this.position.z);
      this.shadow.setPosition(this.position.x, groundY, this.position.z);

      if (this.dashTime <= 0) this.isDashing = false;
    } else {
      if (opts.stunned) {
        const groundY = heightmap.getHeightAt(this.position.x, this.position.z);
        this.position.y = groundY;
        this.mesh.position.set(this.position.x, groundY, this.position.z);
        this.shadow.setPosition(this.position.x, groundY, this.position.z);
      } else {
        super.update(dt, input, heightmap, cameraRig, opts.allUnits);
      }
    }

    for (const k in this.cooldowns) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }
    if(this.evadeCooldown>0){this.evadeCooldown=Math.max(0,this.evadeCooldown-dt);if(this.evadeCooldown===0&&this.evadeCharges<this.evadeMaxCharges){this.evadeCharges++;if(this.evadeCharges<this.evadeMaxCharges)this.evadeCooldown=this.evadeInterval;}}

    if (this.shield.expires > 0) {
      this.shield.expires = Math.max(0, this.shield.expires - dt);
      if (this.shield.expires === 0) this.shield.amount = 0;
    }

    this.hp = Math.min(this.maxHp, this.hp + (this.stats.hpRegen || 0) * dt);
    this.mana = Math.min(this.maxMana, this.mana + (this.stats.manaRegen || 0) * dt);
    const passive=this.data.abilities.passive?.params;
    if(passive?.outOfCombatRegen&&this.combatTime-(this.lastCombatAt??-100)>passive.delay)this.hp=Math.min(this.maxHp,this.hp+passive.outOfCombatRegen*dt);
    if(this.talentMods.autoShield&&!this._autoShieldUsed&&this.hp<this.maxHp*.5){this._autoShieldUsed=true;this.shield={amount:this.talentMods.autoShield,expires:4};}
    this.visual?.update(dt);
  }

  dispose(){this.visual?.dispose();super.dispose();}

  tryCastAbility(slot, aimDir, executor) {
    if (this.isDead || this.hp<=0 || executor.buffs?.isStunned(this)) return false;
    const ab = this.data.abilities[slot];
    if (!ab) return false;
    if (this.cooldowns[slot] > 0) return false;
    const p = ab.params || {};
    if (p.unlockLevel && this.level < p.unlockLevel) return false;
    const mana = p.manaCost || 0;
    if (this.mana < mana) return false;
    const cast = executor.execute(ab, this, aimDir);
    if (!cast) return false;
    this.mana -= mana;
    this.casts[slot]=(this.casts[slot]||0)+1;
    this.visual?.cast(slot,ab);
    const fallbackCooldown = slot === 'lmb'
      ? 1 / Math.max(0.1, (this.stats.attackSpeed || 1)*(this.combatBuff?.attackSpeedMult??1))
      : 1;
    this.cooldowns[slot] = p.cooldown || fallbackCooldown;
    if (ab.template === 'shield' && this.talentMods.healOnCast) {
      this.hp = Math.min(this.maxHp, this.hp + this.talentMods.healOnCast);
    }
    return true;
  }
}
