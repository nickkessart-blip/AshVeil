import * as THREE from 'three';
import { Unit } from './Unit.js';
import { PROGRESSION, DASH, GAMEPLAY } from '../config.js';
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
    this.swordMode = 'steel';

    this.isDashing = false;
    this.dashTime = 0;
    this.dashDir = new THREE.Vector3();
    this.dashCooldown = 0;

    this.isDead = false;
    this.respawnTimer = 0;
    this.basePos = new THREE.Vector3(opts.x, 0, opts.z);

    this.kills = 0;
    this.deaths = 0;

    const passive = this.data.abilities?.passive;
    this.evadeReady = passive && passive.params?.effect === 'evade';
    this.evadeInterval = passive?.params?.cooldown ?? 8;
    this.evadeCooldown = 0;

    this.mesh.name = 'hero:' + this.id;
    this._addRoleVisuals();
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
    if (!talent || !talent.id) return;
    this.talents[level] = talent.id;
    const applier = getTalentApplier(talent.id);
    if (!applier || !applier.implemented) return;
    try { applier.apply(this); } catch (e) { console.error(e); }
  }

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
    this.respawnTimer = 5;
    this.isDashing = false;
    this.hp = 0;
    this.mana = 0;
    this.mesh.visible = false;
    this.shadow.mesh.visible = false;
    if (this.shield) this.shield.amount = 0;
    this.deaths += 1;
    if (this.audio) this.audio.playDeath();
  }

  respawn() {
    this.isDead = false;
    this.hp = this.maxHp;
    this.mana = this.maxMana;
    this.position.copy(this.basePos);
    this.mesh.visible = true;
    this.shadow.mesh.visible = true;
    this.lastAttacker = null;
  }

  _addRoleVisuals() {
    const headGeo = new THREE.SphereGeometry(this.radius * 0.55, 8, 8);
    const headMat = new THREE.MeshLambertMaterial({ color: 0x2a2a30 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = this.height + this.radius * 0.15;
    this.mesh.add(head);

    if (this.role === 'fighter') {
      const swordGeo = new THREE.BoxGeometry(0.08, 1.3, 0.08);
      const swordMat = new THREE.MeshLambertMaterial({ color: 0xcfd8e3 });
      const sword = new THREE.Mesh(swordGeo, swordMat);
      sword.position.set(this.radius + 0.18, 1.0, 0.05);
      sword.rotation.z = 0.12;
      this.mesh.add(sword);
    } else if (this.role === 'ranger') {
      const rifleGroup = new THREE.Group();

      const barrelGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6);
      barrelGeo.rotateX(Math.PI / 2);
      const barrelMat = new THREE.MeshLambertMaterial({ color: 0x333333 });
      const barrel = new THREE.Mesh(barrelGeo, barrelMat);
      barrel.position.set(0, 0, 0.5);
      rifleGroup.add(barrel);

      const stockGeo = new THREE.BoxGeometry(0.1, 0.15, 0.6);
      const stockMat = new THREE.MeshLambertMaterial({ color: 0x5a3a1a });
      const stock = new THREE.Mesh(stockGeo, stockMat);
      stock.position.set(0, -0.05, -0.2);
      rifleGroup.add(stock);

      const scopeGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6);
      scopeGeo.rotateX(Math.PI / 2);
      const scopeMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
      const scope = new THREE.Mesh(scopeGeo, scopeMat);
      scope.position.set(0, 0.1, 0.2);
      rifleGroup.add(scope);

      rifleGroup.position.set(this.radius + 0.3, 1.0, 0);
      this.mesh.add(rifleGroup);
    } else if (this.role === 'assassin') {
      const bladeGeo = new THREE.BoxGeometry(0.05, 0.6, 0.05);
      const bladeMat = new THREE.MeshLambertMaterial({ color: 0xa040c0 });
      const b1 = new THREE.Mesh(bladeGeo, bladeMat);
      b1.position.set(this.radius + 0.15, 0.85, 0.05);
      b1.rotation.z = 0.3;
      this.mesh.add(b1);
      const b2 = new THREE.Mesh(bladeGeo, bladeMat);
      b2.position.set(-(this.radius + 0.15), 0.85, 0.05);
      b2.rotation.z = -0.3;
      this.mesh.add(b2);
    } else if (this.role === 'woodsman') {
      const staffGeo = new THREE.BoxGeometry(0.06, 1.5, 0.06);
      const staffMat = new THREE.MeshLambertMaterial({ color: 0x3a5a24 });
      const staff = new THREE.Mesh(staffGeo, staffMat);
      staff.position.set(this.radius + 0.2, 1.0, 0.05);
      staff.rotation.z = 0.08;
      this.mesh.add(staff);
      const leafGeo = new THREE.SphereGeometry(0.12, 6, 6);
      const leafMat = new THREE.MeshLambertMaterial({ color: 0x40ff40, emissive: 0x104010 });
      const leaf = new THREE.Mesh(leafGeo, leafMat);
      leaf.position.set(this.radius + 0.35, 1.7, 0.05);
      this.mesh.add(leaf);
    } else if (this.role === 'tank') {
      const handleGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6);
      const handleMat = new THREE.MeshLambertMaterial({ color: 0x3a2a1a });
      const handle = new THREE.Mesh(handleGeo, handleMat);
      handle.position.set(this.radius + 0.2, 1.0, 0.05);
      this.mesh.add(handle);
      const headGeo2 = new THREE.BoxGeometry(0.35, 0.35, 0.35);
      const headMat2 = new THREE.MeshLambertMaterial({ color: 0x555555 });
      const hammerHead = new THREE.Mesh(headGeo2, headMat2);
      hammerHead.position.set(this.radius + 0.2, 1.75, 0.05);
      this.mesh.add(hammerHead);
    }
  }

  update(dt, input, heightmap, cameraRig, opts = {}) {
    if (this.isDead) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) this.respawn();
      return;
    }

    if (this.hp <= 0) {
      this.die();
      return;
    }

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
    
    this.speed = (this.stats.moveSpeed || 6) * speedMult;

    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.towerBuffTimer > 0) this.towerBuffTimer -= dt;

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
    if (this.evadeCooldown > 0) this.evadeCooldown = Math.max(0, this.evadeCooldown - dt);

    if (this.shield.expires > 0) {
      this.shield.expires = Math.max(0, this.shield.expires - dt);
      if (this.shield.expires === 0) this.shield.amount = 0;
    }

    this.hp = Math.min(this.maxHp, this.hp + (this.stats.hpRegen || 0) * dt);
    this.mana = Math.min(this.maxMana, this.mana + (this.stats.manaRegen || 0) * dt);
  }

  tryCastAbility(slot, aimDir, executor) {
    if (this.isDead) return false;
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
    this.cooldowns[slot] = p.cooldown || 1;
    if (ab.template === 'shield' && this.talentMods.healOnCast) {
      this.hp = Math.min(this.maxHp, this.hp + this.talentMods.healOnCast);
    }
    return true;
  }
}
