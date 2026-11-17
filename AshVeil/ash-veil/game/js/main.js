import * as THREE from 'three';
import { Engine } from './core/Engine.js';
import { Input } from './core/Input.js';
import { CameraRig } from './core/CameraRig.js';
import { AudioEngine } from './core/AudioEngine.js';
import { Heightmap } from './world/Heightmap.js';
import { Map } from './world/Map.js';
import { DayNight } from './world/DayNight.js';
import { Hero } from './entities/Hero.js';
import { Bot } from './entities/Bot.js';
import { Dummy } from './entities/Dummy.js';
import { Nexus } from './entities/Nexus.js';
import { Tower } from './entities/Tower.js';
import { Boss } from './entities/Boss.js';
import { HeroLoader } from './loaders/HeroLoader.js';
import { WorldUI } from './fx/WorldUI.js';
import { VFXPlayer } from './fx/VFXPlayer.js';
import { FogOfWar } from './fx/FogOfWar.js';
import { AbilityExecutor } from './combat/AbilityExecutor.js';
import { Buffs } from './combat/Buffs.js';
import { applyDamage } from './combat/Damage.js';
import { TalentPicker } from './ui/TalentPicker.js';
import { LoadoutScreen } from './ui/LoadoutScreen.js';
import { Loadout } from './systems/Loadout.js';
import { MinionSpawner } from './systems/MinionSpawner.js';
import { MainMenu } from './ui/MainMenu.js';
import { HUD } from './ui/HUD.js';
import { MAP_W, MAP_H, BUILD_VERSION, DAYNIGHT, PROGRESSION, MINIONS, GAMEPLAY, BOSS, WORLD } from './config.js';

const FREE_FLY_SPEED = 40;
const OUTLINE_ENEMY = 0xff3030;
const OUTLINE_ALLY  = 0x30ff50;

const _hoverRaycaster = new THREE.Raycaster();
const _hoverNdc = new THREE.Vector2();

function xpForKill(unit) {
  if (unit.isNexus) return PROGRESSION.xpPerNexus;
  if (unit.isTower) return PROGRESSION.xpPerTower;
  if (unit.isMinion) return PROGRESSION.xpPerMinion;
  if (unit.isDummy) return PROGRESSION.xpPerDummy;
  return 0;
}

async function main() {
  console.log(`ASH VEIL v${BUILD_VERSION}`);
  const canvas = document.getElementById('game-canvas');
  const engine = new Engine(canvas);
  const audio = new AudioEngine();
  audio.init();

  const heightmap = new Heightmap(MAP_W, MAP_H);
  heightmap.generateClassicRift();

  const dayNight = new DayNight();
  const input = new Input(canvas);
  const buffs = new Buffs();
  const vfx = new VFXPlayer(engine.scene);
  const fow = new FogOfWar();

  const crosshair = document.getElementById('crosshair');
  const hudDebug = document.getElementById('hud-debug');
  if (hudDebug) hudDebug.style.display = 'none';
  
  // Прицел скрыт в меню!
  if (crosshair) crosshair.style.display = 'none';

  const cameraRig = new CameraRig(engine.camera);
  const talentPicker = new TalentPicker(document.getElementById('talent-picker'));
  const hud = new HUD();

  // === ПРЕВЬЮ СЦЕНА ДЛЯ МЕНЮ ===
  engine.scene.background = new THREE.Color(0x05070a);
  engine.camera.position.set(0, 1.8, 5.5);
  engine.camera.lookAt(0, 1.2, 0);

  const platformGeo = new THREE.CylinderGeometry(2.5, 2.5, 0.2, 32);
  const platformMat = new THREE.MeshLambertMaterial({ color: 0x1a1e26 });
  const platform = new THREE.Mesh(platformGeo, platformMat);
  platform.position.y = -0.1;
  engine.scene.add(platform);

  const hemiLight = new THREE.HemisphereLight(0xbfd4ff, 0x2a1f14, 1.0);
  engine.scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xffe0b0, 1.5);
  dirLight.position.set(5, 10, 5);
  engine.scene.add(dirLight);

  let previewHero = null;
  let previewAnimId = 0;

  function setPreviewHero(heroData) {
    if (previewHero) {
      engine.scene.remove(previewHero.mesh);
      engine.scene.remove(previewHero.shadow.mesh);
      previewHero.mesh.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    if (!heroData) return;
    previewHero = new Hero(heroData, { x: 0, z: 0 });
    previewHero.mesh.position.set(0, 0, 0);
    previewHero.shadow.setPosition(0, 0, 0);
    previewHero.mesh.scale.set(1.4, 1.4, 1.4);
    engine.scene.add(previewHero.mesh);
    engine.scene.add(previewHero.shadow.mesh);
  }

  function renderPreview() {
    previewAnimId = requestAnimationFrame(renderPreview);
    if (previewHero) {
      previewHero.mesh.rotation.y += 0.008;
    }
    engine.renderer.render(engine.scene, engine.camera);
  }
  renderPreview();

  // Загрузка героев
  const allHeroes = await HeroLoader.loadAll();
  console.log('[Main] allHeroes loaded:', allHeroes.length);

  const mainMenu = new MainMenu(audio);
  const selectedHeroId = await mainMenu.show(allHeroes, (heroData) => {
    setPreviewHero(heroData);
  });

  // Показываем прицел после старта
  if (crosshair) crosshair.style.display = 'block';

  // Очистка превью сцены
  cancelAnimationFrame(previewAnimId);
  if (previewHero) {
    engine.scene.remove(previewHero.mesh);
    engine.scene.remove(previewHero.shadow.mesh);
  }
  engine.scene.remove(platform);
  engine.scene.remove(hemiLight);
  engine.scene.remove(dirLight);
  engine.scene.background = new THREE.Color(WORLD.background);

  // === СТАРТ ИГРЫ ===
  new Map(engine.scene, heightmap);
  
  const heroData = allHeroes.find(h => h.id === selectedHeroId) || allHeroes[0];
  if (!heroData) {
    console.error('[Main] No hero data available to start the game!');
    return;
  }

  const spawnX = MAP_W * 0.20;
  const spawnZ = MAP_H * 0.50;

  const hero = new Hero(heroData, { x: spawnX + 4, z: spawnZ, audio });
  hero.faction = 'blue';
  engine.scene.add(hero.mesh);
  engine.scene.add(hero.shadow.mesh);

  hero.onLevelUp = (lvl) => {
    vfx.ring(hero.position, 1.2, 0xffdd44);
  };

  const botData = await HeroLoader.load('kael');
  const bots = [];
  const botSpawns = [
    { x: spawnX + 6, z: spawnZ + 6, faction: 'blue', lane: 'top', data: heroData },
    { x: spawnX + 6, z: spawnZ - 6, faction: 'blue', lane: 'bot', data: heroData },
    { x: MAP_W * 0.80 - 6, z: spawnZ + 6, faction: 'red', lane: 'bot', data: botData },
    { x: MAP_W * 0.80 - 6, z: spawnZ, faction: 'red', lane: 'mid', data: botData },
    { x: MAP_W * 0.80 - 6, z: spawnZ - 6, faction: 'red', lane: 'top', data: botData }
  ];

  for (const s of botSpawns) {
    const b = new Bot(s.data, { x: s.x, z: s.z, audio });
    b.faction = s.faction;
    b.lane = s.lane;
    engine.scene.add(b.mesh);
    engine.scene.add(b.shadow.mesh);
    bots.push(b);
  }

  const dummy = new Dummy({ x: spawnX + 8, z: spawnZ, maxHp: 300 });
  dummy.faction = 'red';
  engine.scene.add(dummy.mesh);
  engine.scene.add(dummy.shadow.mesh);

  const nexusBlue = new Nexus({ x: spawnX, z: spawnZ, faction: 'blue' });
  const nexusRed = new Nexus({ x: MAP_W * 0.80, z: spawnZ, faction: 'red' });
  engine.scene.add(nexusBlue.mesh);
  engine.scene.add(nexusBlue.shadow.mesh);
  engine.scene.add(nexusRed.mesh);
  engine.scene.add(nexusRed.shadow.mesh);

  const towerBlue = new Tower({ x: spawnX + 4, z: spawnZ - 10, faction: 'blue' });
  const towerRed = new Tower({ x: spawnX + 28, z: spawnZ, faction: 'red' });
  engine.scene.add(towerBlue.mesh);
  engine.scene.add(towerBlue.shadow.mesh);
  engine.scene.add(towerRed.mesh);
  engine.scene.add(towerRed.shadow.mesh);

  const allUnits = [hero, ...bots, dummy, nexusBlue, nexusRed, towerBlue, towerRed];
  const unitRegistry = [
    { unit: hero, faction: 'blue' },
    ...bots.map(b => ({ unit: b, faction: b.faction })),
    { unit: dummy, faction: 'red' },
    { unit: nexusBlue, faction: 'blue' },
    { unit: nexusRed, faction: 'red' },
    { unit: towerBlue, faction: 'blue' },
    { unit: towerRed, faction: 'red' }
  ];

  const worldUI = new WorldUI(engine.camera);
  for (const u of allUnits) worldUI.ensureHPBar(u);

  const onHitGeneric = (target, amount, source) => {
    if (!target || target.hp <= 0 || target.isDead || target === source) return;
    let finalAmount = amount;
    if (target.isTower && source === hero && hero.towerBuffTimer > 0) {
      finalAmount *= BOSS.buffMult;
    }
    const applied = applyDamage(target, finalAmount, source);
    if (applied > 0) {
      worldUI.spawnDamageNumber(
        target.position.x,
        target.position.y + (target.height || 1.8) + 0.4,
        target.position.z,
        applied
      );
    }
  };

  const executor = new AbilityExecutor({
    scene: engine.scene,
    getEnemies: () => allUnits.filter(u => u && u.hp > 0 && !u.isDead),
    onDamage: onHitGeneric,
    buffs,
    vfx,
    heightmap,
    audio
  });

  const minions = [];
  const spawner = new MinionSpawner(engine.scene);

  const loadoutIds = await LoadoutScreen.show(hero);
  Loadout.applyTo(hero, loadoutIds);
  Loadout.save(loadoutIds);

  hud.init(hero);
  cameraRig.setTarget(hero.position);

  let lPrev = false, vPrev = false, xPrev = false, oPrev = false, spacePrev = false, bPrev = false;
  let freeFly = false;
  let bossSpawned = false;
  let bossTimer = 0;
  let matchOver = false;
  const freeTarget = new THREE.Vector3();
  const noInput = { isDown: () => false, isMouseDown: () => false };
  const deadSet = new Set();
  let updateErrorLogged = false;

  function spawnBoss() {
    if (bossSpawned) return;
    bossSpawned = true;
    const boss = new Boss({ x: MAP_W * 0.5, z: MAP_H * 0.35 });
    allUnits.push(boss);
    unitRegistry.push({ unit: boss, faction: 'neutral' });
    engine.scene.add(boss.mesh);
    engine.scene.add(boss.shadow.mesh);
    worldUI.ensureHPBar(boss);
    vfx.ring(boss.position, 2.0, 0xffaa00);
    if (audio) audio.playCast();
  }

  function updateCrosshairAndHover() {
    const mouse = input.getMouse();
    if (crosshair) {
      crosshair.style.left = mouse.x + 'px';
      crosshair.style.top = mouse.y + 'px';
    }
    _hoverNdc.set((mouse.x / window.innerWidth) * 2 - 1, -(mouse.y / window.innerHeight) * 2 + 1);
    _hoverRaycaster.setFromCamera(_hoverNdc, engine.camera);

    const meshes = unitRegistry.map(e => e.unit.mesh);
    const hits = _hoverRaycaster.intersectObjects(meshes, true);

    for (const e of unitRegistry) e.unit.setOutline(null);

    let targetColor = 'rgba(255,255,255,0.8)';
    let targetShadow = 'none';

    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !meshes.includes(obj)) obj = obj.parent;
      if (obj) {
        const entry = unitRegistry.find(e => e.unit.mesh === obj);
        if (entry && entry.unit !== hero && entry.unit.hp > 0 && !entry.unit.isDead) {
          const color = entry.faction === 'blue' ? OUTLINE_ALLY : OUTLINE_ENEMY;
          entry.unit.setOutline(color);
          targetColor = entry.faction === 'blue' ? '#30ff50' : '#ff3030';
          targetShadow = `0 0 8px ${targetColor}`;
        }
      }
    }

    if (crosshair) {
      crosshair.style.borderColor = targetColor;
      crosshair.style.boxShadow = targetShadow;
    }
  }

  function endMatch(win) {
    if (matchOver) return;
    matchOver = true;
    engine.stop();

    const title = document.getElementById('result-title');
    title.textContent = win ? 'VICTORY' : 'DEFEAT';
    title.style.color = win ? '#4ad46b' : '#e04040';

    document.getElementById('result-stats').innerHTML =
      `Kills: ${hero.kills} | Deaths: ${hero.deaths} | Level: ${hero.level}`;

    document.getElementById('result-screen').classList.remove('hidden');
    document.getElementById('btn-play-again').onclick = () => {
      if (audio) audio.playUIClick();
      window.location.reload();
    };
  }

  function _doUpdate(dt) {
    const scoreboard = document.getElementById('scoreboard');
    if (scoreboard) {
      scoreboard.classList.toggle('hidden', !input.isDown('Tab'));
      if (!scoreboard.classList.contains('hidden')) {
        document.getElementById('sb-kills').textContent = hero.kills;
        document.getElementById('sb-deaths').textContent = hero.deaths;
        document.getElementById('sb-level').textContent = hero.level;
      }
    }

    const isNight = !dayNight.isDay();
    if (isNight) engine.scene.fog.far = WORLD.fogFar * GAMEPLAY.nightVisionMult;
    else engine.scene.fog.far = WORLD.fogFar;

    if (hero.level < PROGRESSION.maxLevel && !hero.isDead) hero.addXp(PROGRESSION.xpPerSecond * dt);

    if (input.isDown('KeyF3') && !window._f3Prev) {
      window._f3Prev = true;
      hud.toggleDebug();
    } else if (!input.isDown('KeyF3')) {
      window._f3Prev = false;
    }

    if (input.isDown('KeyL') && !lPrev) { lPrev = true; hero.addXp(hero.xpToNext); } else if (!input.isDown('KeyL')) lPrev = false;
    if (input.isDown(PROGRESSION.debugXpKey) && !xPrev) { xPrev = true; hero.addXp(PROGRESSION.debugXpAmount); } else if (!input.isDown(PROGRESSION.debugXpKey)) xPrev = false;
    if (input.isDown(MINIONS.debugSpawnKey) && !oPrev) { oPrev = true; spawner.spawnNow(); } else if (!input.isDown(MINIONS.debugSpawnKey)) oPrev = false;
    if (input.isDown('KeyB') && !bPrev) { bPrev = true; spawnBoss(); } else if (!input.isDown('KeyB')) bPrev = false;

    if (input.isDown('KeyV') && !vPrev) {
      vPrev = true; freeFly = !freeFly;
      if (freeFly) { freeTarget.copy(cameraRig.target); cameraRig.snap(); }
      else { cameraRig.snap(); cameraRig.resetEdgeOffset(); }
    } else if (!input.isDown('KeyV')) vPrev = false;

    if (!bossSpawned && bossTimer >= BOSS.spawnTime) spawnBoss();
    bossTimer += dt;

    if (hero.pendingTalentLevels.length > 0 && !talentPicker.isOpen() && !hero.isDead) {
      const lvl = hero.pendingTalentLevels[0];
      talentPicker.show(hero, lvl, (talent) => {
        if (talent) hero.applyTalent(talent, lvl);
        hero.pendingTalentLevels.shift();
      });
    }

    const canAct = !talentPicker.isOpen() && !hero.isDead;
    const timeScale = input.isDown(DAYNIGHT.debugFastKey) ? DAYNIGHT.debugFastForward : 1;

    if (!hero.isDead) {
      cameraRig.getAimDirection(input.getMouse(), hero.position, hero._facing);
      hero.mesh.rotation.y = Math.atan2(hero._facing.x, hero._facing.z);
    }

    if (canAct && input.isDown('Space')) {
      if (!spacePrev) {
        spacePrev = true;
        if (hero.startDash(hero._facing)) vfx.burst({ x: hero.position.x, y: hero.position.y + 1, z: hero.position.z }, 0xffffff, 6);
      }
    } else spacePrev = false;

    if (canAct && input.isMouseDown('left')) hero.tryCastAbility('lmb', hero._facing, executor);
    if (canAct && input.isMouseDown('right')) hero.tryCastAbility('rmb', hero._facing, executor);
    if (canAct && input.isDown('KeyQ')) hero.tryCastAbility('q', hero._facing, executor);
    if (canAct && input.isDown('KeyE')) hero.tryCastAbility('e', hero._facing, executor);
    if (canAct && input.isDown('KeyF')) hero.tryCastAbility('f', hero._facing, executor);

    const wheel = input.consumeWheel();
    if (wheel !== 0) cameraRig.zoom(Math.sign(wheel));

    const stunned = buffs.isStunned(hero);
    const slowed = buffs.isSlowed(hero);
    hero.update(dt, freeFly ? noInput : input, heightmap, cameraRig, { stunned, slowed, allUnits, isNight });

    if (hero.isDead && !deadSet.has(hero)) deadSet.add(hero);
    if (!hero.isDead && deadSet.has(hero)) deadSet.delete(hero);

    for (const b of bots) {
      if (b.hp <= 0 && !b.isDead) {
        b.die();
        if (b.lastAttacker === hero) hero.kills++;
        deadSet.add(b);
      }
      b.updateAI(dt, allUnits, heightmap, cameraRig, executor, buffs);

      if (!b.isDead && deadSet.has(b)) deadSet.delete(b);
    }

    dummy.update(dt, heightmap);
    nexusBlue.update(dt, heightmap);
    nexusRed.update(dt, heightmap);

    if (nexusRed.hp <= 0) endMatch(true);
    if (nexusBlue.hp <= 0) endMatch(false);

    const towerOpts = { heightmap, enemies: allUnits, onHit: onHitGeneric, vfx };
    towerBlue.update(dt, towerOpts);
    towerRed.update(dt, towerOpts);

    for (const u of allUnits) {
      if (u.isBoss && u.hp > 0) u.update(dt, { heightmap, enemies: allUnits, onHit: onHitGeneric, vfx });
    }

    spawner.update(dt, (m) => {
      minions.push(m);
      allUnits.push(m);
      unitRegistry.push({ unit: m, faction: m.faction });
      worldUI.ensureHPBar(m);
    });

    for (const m of minions) {
      if (m.hp > 0) m.update(dt, { heightmap, enemies: allUnits, allUnits, onHit: onHitGeneric });
    }

    for (let i = 0; i < allUnits.length; i++) {
      const u1 = allUnits[i];
      if (u1.hp <= 0 || u1.speed === 0 || u1.isDead) continue;

      let moved = false;
      for (let j = 0; j < allUnits.length; j++) {
        if (i === j) continue;
        const u2 = allUnits[j];
        if (u2.hp <= 0 || u2.isDead) continue;

        const dx = u1.position.x - u2.position.x;
        const dz = u1.position.z - u2.position.z;
        const distSq = dx*dx + dz*dz;
        const minDist = u1.radius + u2.radius;

        if (distSq > 0.001 && distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          const pushX = (dx / dist) * overlap * 0.5;
          const pushZ = (dz / dist) * overlap * 0.5;

          if (u2.speed === 0) {
             const nx = u1.position.x + pushX * 2;
             const nz = u1.position.z + pushZ * 2;
             if (heightmap.isWalkable(u1.position.x, u1.position.z, nx, nz)) {
               u1.position.x = nx; u1.position.z = nz; moved = true;
             }
          } else {
             const nx1 = u1.position.x + pushX;
             const nz1 = u1.position.z + pushZ;
             if (heightmap.isWalkable(u1.position.x, u1.position.z, nx1, nz1)) {
               u1.position.x = nx1; u1.position.z = nz1; moved = true;
             }
             const nx2 = u2.position.x - pushX;
             const nz2 = u2.position.z - pushZ;
             if (heightmap.isWalkable(u2.position.x, u2.position.z, nx2, nz2)) {
               u2.position.x = nx2; u2.position.z = nz2;
             }
          }
        }
      }

      if (moved) {
        const gy = heightmap.getHeightAt(u1.position.x, u1.position.z);
        u1.position.y = gy;
        u1.mesh.position.set(u1.position.x, gy, u1.position.z);
        if (u1.shadow) u1.shadow.setPosition(u1.position.x, gy, u1.position.z);
      }
    }

    buffs.update(dt, (entity, amount, type, source) => {
      if (!entity || entity.hp <= 0 || entity.isDead) return;
      if (type === 'burn') {
        const applied = applyDamage(entity, amount, source, { dot: true });
        if (applied > 0) worldUI.spawnDamageNumber(entity.position.x, entity.position.y + 1.8, entity.position.z, applied);
      }
    });

    for (const u of [...allUnits]) {
      if (u.hp <= 0 && !deadSet.has(u) && !u.isHero && !u.isBot) {
        deadSet.add(u);
        if (u.isBoss) {
          if (u.faction === 'neutral') hero.towerBuffTimer = BOSS.buffDuration;
          engine.scene.remove(u.mesh);
          engine.scene.remove(u.shadow.mesh);
          const ai = allUnits.indexOf(u);
          if (ai >= 0) allUnits.splice(ai, 1);
          const ri = unitRegistry.findIndex(e => e.unit === u);
          if (ri >= 0) unitRegistry.splice(ri, 1);
          worldUI.removeHPBar(u);
        } else if (u.isMinion) {
          if (u.faction !== hero.faction) {
             const base = xpForKill(u);
             if (base > 0) hero.addXp(base * (hero.perkXpMult || 1));
          }
          engine.scene.remove(u.mesh);
          engine.scene.remove(u.shadow.mesh);
          const mi = minions.indexOf(u);
          if (mi >= 0) minions.splice(mi, 1);
          const ai = allUnits.indexOf(u);
          if (ai >= 0) allUnits.splice(ai, 1);
          const ri = unitRegistry.findIndex(e => e.unit === u);
          if (ri >= 0) unitRegistry.splice(ri, 1);
          worldUI.removeHPBar(u);
        }
      }
    }

    if (freeFly) {
      const { forward, right } = cameraRig.getForwardRight();
      const step = FREE_FLY_SPEED * dt;
      if (input.isDown('KeyW')) freeTarget.addScaledVector(forward, step);
      if (input.isDown('KeyS')) freeTarget.addScaledVector(forward, -step);
      if (input.isDown('KeyD')) freeTarget.addScaledVector(right, step);
      if (input.isDown('KeyA')) freeTarget.addScaledVector(right, -step);
      freeTarget.x = Math.max(0, Math.min(MAP_W - 1, freeTarget.x));
      freeTarget.z = Math.max(0, Math.min(MAP_H - 1, freeTarget.z));
      cameraRig.setTarget(freeTarget);
      cameraRig.update(dt, { heightmap });
    } else {
      cameraRig.setTarget(hero.position);
      cameraRig.update(dt, { heroPos: hero.position, heightmap });
    }

    dayNight.update(dt * timeScale);
    dayNight.applyTo(engine);

    fow.update(engine.camera, allUnits, isNight);

    worldUI.update(allUnits, dt, buffs);
    hud.update(dt, hero, bossTimer, bossTimer - BOSS.spawnTime, bossSpawned);
    vfx.update(dt);
    updateCrosshairAndHover();

    if (hudDebug) {
      const cam = cameraRig.camera.position;
      const xpStr = hero.level >= PROGRESSION.maxLevel ? 'MAX' : `${Math.round(hero.xp)}/${hero.xpToNext}`;
      const dashStr = hero.dashCooldown > 0 ? `Dash ${hero.dashCooldown.toFixed(1)}s` : 'Dash Ready';
      const bossStr = bossSpawned ? 'Boss Spawned' : `Boss in ${Math.max(0, BOSS.spawnTime - bossTimer).toFixed(0)}s (or press B)`;
      const buffStr = hero.towerBuffTimer > 0 ? `TOWER BUFF ${hero.towerBuffTimer.toFixed(0)}s` : '';
      const respawnStr = hero.isDead ? `RESPAWN IN ${hero.respawnTimer.toFixed(1)}s` : '';
      const stanceStr = hero.stance ? `  [${hero.stance}]` : '';
      const modeStr = hero.mode ? `  [${hero.mode}]` : '';

      hudDebug.textContent =
        `Hero: ${hero.name}${stanceStr}${modeStr}  Lv ${hero.level}  XP ${xpStr}\n` +
        `HP ${Math.round(hero.hp)}/${Math.round(hero.maxHp)}  MP ${Math.round(hero.mana)}/${Math.round(hero.maxMana)}\n` +
        `Pos ${hero.position.x.toFixed(1)}, ${hero.position.z.toFixed(1)}   ${dashStr}   ${respawnStr}\n` +
        `Kills: ${hero.kills}  Deaths: ${hero.deaths}\n` +
        `Minions ${minions.length}  Wave#${spawner.waveCount}\n` +
        `${bossStr}  ${buffStr}\n` +
        `Cam ${cam.x.toFixed(1)}, ${cam.y.toFixed(1)}   ${dayNight.isDay() ? 'Day' : 'Night'}`;
    }
  }

  window.ASH_VEIL_API = {
    getState: () => {
      return {
        time: bossTimer,
        heroId: hero.id,
        units: allUnits.map(u => ({
          type: u.isHero ? 'hero' : (u.isBot ? 'bot' : (u.isMinion ? 'minion' : (u.isTower ? 'tower' : (u.isNexus ? 'nexus' : 'neutral')))),
          id: u.id || (u.role ? u.role : ''),
          faction: u.faction,
          x: Number(u.position.x.toFixed(2)),
          y: Number(u.position.y.toFixed(2)),
          z: Number(u.position.z.toFixed(2)),
          hp: Math.round(u.hp),
          maxHp: u.maxHp,
          level: u.level || 0,
          isDead: !!u.isDead,
          kills: u.kills || 0,
          deaths: u.deaths || 0
        }))
      };
    },
    step: (dt = 1/60) => {
      _doUpdate(dt);
      return window.ASH_VEIL_API.getState();
    }
  };

  engine.start((dt) => {
    try { _doUpdate(dt); } catch (e) {
      if (!updateErrorLogged) { updateErrorLogged = true; console.error('[update loop] EXCEPTION', e); }
    }
  });
}

main().catch(e => console.error(e));
