import * as THREE from 'three';
import {TrainingDirector} from './systems/TrainingDirector.js';
import {TeamDirector} from './ai/TeamDirector.js';
import {MatchTelemetry} from './systems/MatchTelemetry.js';
import {coreProtected,resolveTimeout} from './systems/MatchRules.js';
import {setCombatSeed} from './core/CombatRandom.js';
import {ModelLibrary} from './loaders/ModelLibrary.js';
import {PauseMenu} from './ui/PauseMenu.js';
import {DroneCamps} from './systems/DroneCamps.js';
import {HealthPickups} from './systems/HealthPickups.js';
import { Engine } from './core/Engine.js';
import { Input } from './core/Input.js';
import { CameraRig } from './core/CameraRig.js';
import { AudioEngine } from './core/AudioEngine.js';
import { Heightmap } from './world/Heightmap.js';
import { Map } from './world/Map.js';
import { DayNight } from './world/DayNight.js';
import { Hero } from './entities/Hero.js';
import { Bot } from './entities/Bot.js';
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
import { EquipmentPicker } from './ui/EquipmentPicker.js';
import { ClientProfile } from './systems/ClientProfile.js';
import { MinionSpawner } from './systems/MinionSpawner.js';
import { MainMenu } from './ui/MainMenu.js';
import { HUD } from './ui/HUD.js';
import { MAP_W, MAP_H, BUILD_VERSION, DAYNIGHT, PROGRESSION, MINIONS, GAMEPLAY, BOSS, WORLD, MATCH, CONTROLS, VISION, CAMPS, STRUCTURES, AI, TELEMETRY } from './config.js';

const FREE_FLY_SPEED = 40;
const OUTLINE_ENEMY = 0xff3030;
const OUTLINE_ALLY  = 0x30ff50;

const _hoverRaycaster = new THREE.Raycaster();
const _hoverNdc = new THREE.Vector2();

function xpForKill(unit) {
  if (unit.isNexus) return PROGRESSION.xpPerNexus;
  if (unit.isTower) return PROGRESSION.xpPerTower;
  if (unit.isMinion) return PROGRESSION.xpPerMinion;
  if (unit.isHero || unit.isBot) return PROGRESSION.xpPerHero || 150;
  return 0;
}

async function main() {
  try{const scale=localStorage.getItem('ashveil_hud_scale_v1');if(['.9','1','1.1'].includes(scale))document.documentElement.style.setProperty('--hud-scale',scale);}catch{}
  console.log(`ASH VEIL v${BUILD_VERSION}`);
  const canvas = document.getElementById('game-canvas');
  const engine = new Engine(canvas);
  const seed=setCombatSeed(new URLSearchParams(location.search).get('seed')??Date.now());
  const telemetry=new MatchTelemetry(seed,TELEMETRY.maxEvents);
  const audio = new AudioEngine();
  audio.init();

  const heightmap = new Heightmap(MAP_W, MAP_H);
  heightmap.generateClassicRift();

  const dayNight = new DayNight();
  const input = new Input(canvas);
  const pauseMenu=new PauseMenu(engine,audio,input);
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
  const equipmentPicker = new EquipmentPicker(document.getElementById('equipment-picker'),audio);
  const testMode = new URLSearchParams(location.search).has('test');
  const debugEnabled=testMode || new URLSearchParams(location.search).has('debug');

  // === ПРЕВЬЮ СЦЕНА ДЛЯ МЕНЮ ===
  // The original client was a dark, utilitarian military/sci-fi shell. Keep the
  // live 3D Sentinel preview, but remove the glossy neon-hangar presentation.
  engine.scene.background = new THREE.Color(0x090a0b);
  engine.camera.position.set(0, 1.7, 5.6);
  engine.camera.lookAt(0, 1.22, 0);

  const platformGeo = new THREE.CylinderGeometry(2.25, 2.42, 0.16, 24);
  const platformMat = new THREE.MeshLambertMaterial({ color: 0x222426 });
  const platform = new THREE.Mesh(platformGeo, platformMat);
  platform.position.y = -0.08;
  engine.scene.add(platform);

  const previewDecor = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.88, metalness: 0.16 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x34383b, roughness: 0.75, metalness: 0.35 });
  const blueLamp = new THREE.MeshBasicMaterial({ color: 0x249ed7, transparent: true, opacity: 0.58 });
  const orangeLamp = new THREE.MeshBasicMaterial({ color: 0xd25a28, transparent: true, opacity: 0.50 });

  const rear = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.9, 0.25), wallMat);
  rear.position.set(0, 2.0, -2.72);
  previewDecor.add(rear);
  for (let i = -4; i <= 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.1, 0.16), trimMat);
    rib.position.set(i * 0.88, 2.0, -2.54);
    previewDecor.add(rib);
  }
  const lowerBlue = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.06, 0.06), blueLamp);
  lowerBlue.position.set(-1.45, 0.48, -2.36);
  previewDecor.add(lowerBlue);
  const lowerOrange = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.06), orangeLamp);
  lowerOrange.position.set(2.2, 0.48, -2.35);
  previewDecor.add(lowerOrange);

  const platformRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.82, 0.035, 5, 42),
    new THREE.MeshBasicMaterial({ color: 0x2e91bd, transparent: true, opacity: 0.42 })
  );
  platformRing.rotation.x = Math.PI / 2;
  platformRing.position.y = 0.02;
  previewDecor.add(platformRing);
  engine.scene.add(previewDecor);

  const hemiLight = new THREE.HemisphereLight(0xb7c2c8, 0x251c18, 1.8);
  engine.scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xffd2ad, 2.8);
  dirLight.position.set(4, 8, 5);
  engine.scene.add(dirLight);

  let previewHero = null;
  let previewAnimId = 0;
  let previewDrawAt = 0;

  function setPreviewHero(heroData) {
    if (previewHero) {
      engine.scene.remove(previewHero.mesh);
      engine.scene.remove(previewHero.shadow.mesh);
      previewHero.dispose();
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
    if(testMode && !new URLSearchParams(location.search).has('render'))return;
    const now=performance.now();
    if(pauseMenu.paused||document.hidden||!document.getElementById('loadout-screen').classList.contains('hidden')||!document.getElementById('client-panel').classList.contains('hidden')||now-previewDrawAt<1000/24)return;
    previewDrawAt=now;
    if(previewHero){previewHero.mesh.rotation.y+=.005;previewHero.visual?.update(1/24);}
    platformRing.rotation.z += 0.0014;
    engine.renderer.render(engine.scene, engine.camera);
  }
  renderPreview();

  // Загрузка героев
  const allHeroes = await HeroLoader.loadAll();
  const mainMenu = new MainMenu(audio);
  const menuSelection = mainMenu.show(allHeroes, (heroData) => {
    setPreviewHero(heroData);
  });
  mainMenu.setLoading(true);
  await ModelLibrary.preload();
  setPreviewHero(allHeroes[mainMenu.selectedIndex]);
  mainMenu.setLoading(false);
  console.log('[Main] allHeroes loaded:', allHeroes.length);
  const selectedHeroId = await menuSelection;

  const trainingMode=!!mainMenu.training;
  // Показываем прицел после старта
  if (crosshair) crosshair.style.display = 'block';

  // Очистка превью сцены
  cancelAnimationFrame(previewAnimId);
  if (previewHero) {
    engine.scene.remove(previewHero.mesh);
    engine.scene.remove(previewHero.shadow.mesh);
    previewHero.dispose();previewHero=null;
  }
  engine.scene.remove(platform);
  engine.scene.remove(previewDecor);
  engine.scene.remove(hemiLight);
  engine.scene.remove(dirLight);
  engine.scene.background = new THREE.Color(WORLD.background);

  // === СТАРТ ИГРЫ ===
  const arena=new Map(engine.scene, heightmap);
  const pickups=new HealthPickups(engine.scene,heightmap,vfx,audio);
  
  const heroData = allHeroes.find(h => h.id === selectedHeroId) || allHeroes[0];
  if (!heroData) {
    console.error('[Main] No hero data available to start the game!');
    return;
  }

  const spawnX = MAP_W * 0.20;
  const spawnZ = MAP_H * 0.50;

  const hero = new Hero(heroData, { x: spawnX + 11, z: spawnZ, audio });
  hero.faction = 'blue';
  engine.scene.add(hero.mesh);
  engine.scene.add(hero.shadow.mesh);

  hero.onLevelUp = (lvl) => {
    vfx.ring(hero.position, 1.2, 0xffdd44);
  };

  const bots = [];
  const referenceRoster=['striker','bulwark','flatline','rin','kenta'].map(id=>allHeroes.find(h=>h.id===id)).filter(Boolean);
  const roster=referenceRoster.length?referenceRoster:allHeroes;
  const pickHero = (index) => roster[index % roster.length] || heroData;
  const enemyX = MAP_W * 0.80;

  const lanes=['mid','top','top','bot','bot'];
  const replacement=Math.max(0,roster.findIndex(h=>h.id===hero.id));
  const roleSlot=roster.some(h=>h.id===hero.id)?replacement:({tank:1,support:2,ranger:0,woodsman:3,assassin:4,fighter:3}[hero.role]??0);
  hero.lane=lanes[roleSlot];
  const spec=(faction,index)=>{const lane=lanes[index],sign=faction==='blue'?1:-1;return{x:(faction==='blue'?spawnX:enemyX)+sign*(5+index%2*3),z:spawnZ+(lane==='top'?7+index%2*3:lane==='bot'?-7-index%2*3:0),faction,lane,data:pickHero(index)};};
  const botSpawns=[...roster.flatMap((_,i)=>i===roleSlot?[]:[spec('blue',i)]),...roster.map((_,i)=>spec('red',i))];

  for (const s of trainingMode?[]:botSpawns) {
    const b = new Bot(s.data, { x: s.x, z: s.z, faction: s.faction, lane: s.lane, audio });
    engine.scene.add(b.mesh);
    engine.scene.add(b.shadow.mesh);
    Loadout.prepare(b,Loadout.defaultPlan(b.role==='tank'?1:['woodsman','support'].includes(b.role)?2:0));
    bots.push(b);
  }

  const nexusBlue = new Nexus({ x: spawnX, z: spawnZ, faction: 'blue' });
  const nexusRed = new Nexus({ x: enemyX, z: spawnZ, faction: 'red' });
  engine.scene.add(nexusBlue.mesh);
  engine.scene.add(nexusBlue.shadow.mesh);
  engine.scene.add(nexusRed.mesh);
  engine.scene.add(nexusRed.shadow.mesh);

  // Two defensive towers per lane per faction. Positions follow the current
  // L-shaped top/bottom lanes and the straight mid lane.
  const towerSpecs = [
    ['blue', spawnX + 2, 112], ['blue', 56, 128],
    ['blue', 52, spawnZ], ['blue', 70, spawnZ],
    ['blue', spawnX + 2, 48], ['blue', 56, 32],
    ['red', enemyX - 2, 112], ['red', 104, 128],
    ['red', 108, spawnZ], ['red', 90, spawnZ],
    ['red', enemyX - 2, 48], ['red', 104, 32]
  ];
  const towers = towerSpecs.map(([faction, x, z],index) => {
    const t = new Tower({ x, z, faction });
    t.lane=['top','mid','bot'][Math.floor((index%6)/2)];t.stage=index%2?'outer':'inner';
    engine.scene.add(t.mesh);
    engine.scene.add(t.shadow.mesh);
    return t;
  });

  for(const t of towers)t.isProtected=()=>t.stage==='inner'&&towers.some(o=>o.faction===t.faction&&o.lane===t.lane&&o.stage==='outer'&&o.hp>0);
  nexusBlue.isProtected=()=>coreProtected('blue',towers);nexusRed.isProtected=()=>coreProtected('red',towers);
  const allUnits = [hero, ...bots, nexusBlue, nexusRed, ...towers];
  for(const structure of [nexusBlue,nexusRed,...towers])structure.hasHostileWave=()=>allUnits.some(u=>u.isMinion&&u.faction!=='neutral'&&u.faction!==structure.faction&&u.hp>0&&u.position.distanceTo(structure.position)<=STRUCTURES.waveSupportRadius);
  const unitRegistry = [
    { unit: hero, faction: 'blue' },
    ...bots.map(b => ({ unit: b, faction: b.faction })),
    { unit: nexusBlue, faction: 'blue' },
    { unit: nexusRed, faction: 'red' },
    ...towers.map(t => ({ unit: t, faction: t.faction }))
  ];

  const worldUI = new WorldUI(engine.camera);
  for (const u of allUnits) worldUI.ensureHPBar(u);

  const showDamage = (target, amount) => {
    if (!target || amount <= 0) return;
    worldUI.spawnDamageNumber(
      target.position.x,
      target.position.y + (target.height || 1.8) + 0.4,
      target.position.z,
      amount
    );
  };

  // AbilityExecutor already applies ability damage. This callback is visual
  // only; applying damage here caused the historical double-damage bug.
  const onAbilityDamage = (target, applied) => showDamage(target, applied);

  // Towers, drones and neutral units use direct raw-hit callbacks and therefore
  // still need to call applyDamage exactly once here.
  const onDirectHit = (target, amount, source) => {
    if (!target || target.hp <= 0 || target.isDead || target === source) return;
    const applied = applyDamage(target, amount, source);
    if(applied>0){showDamage(target,applied);if(source?.isTower&&source.position.distanceTo(hero.position)<22)audio.playTowerShot();}
  };

  const executor = new AbilityExecutor({
    scene: engine.scene,
    getEnemies: () => allUnits.filter(u => u && u.hp > 0 && !u.isDead),
    onDamage: onAbilityDamage,
    buffs,
    vfx,
    heightmap,
    audio,
    listener:hero
  });

  const minions = [];
  const spawner = new MinionSpawner(engine.scene);

  const loadoutIds = await LoadoutScreen.show(hero);
  Loadout.prepare(hero, loadoutIds);
  Loadout.activateForLevel(hero, hero.level);
  Loadout.save(loadoutIds);
  input.reset();
  pauseMenu.inMatch=true;

  const blueTeam = [hero, ...bots.filter(b => b.faction === 'blue')];
  const redTeam = bots.filter(b => b.faction === 'red');

  const teamUnits = (faction) => faction === 'blue' ? blueTeam : redTeam;
  const teamLevel = (faction) => {
    const team = teamUnits(faction);
    return team.length ? team[0].level : 1;
  };
  const teamScore = (faction) => teamUnits(faction).reduce((sum, u) => sum + (u.kills || 0), 0);
  const grantTeamXp = (faction, amount) => {
    if (trainingMode||!amount || amount <= 0) return;
    const before=teamLevel(faction);for (const member of teamUnits(faction)) member.addXp(amount);
    if(teamLevel(faction)!==before)telemetry.record('team-level',{faction,level:teamLevel(faction)});
  };

  const registerDrone=m=>{if(m.faction!=='neutral'&&m.lane){const lane=minions.filter(u=>u.hp>0&&u.faction===m.faction&&u.lane===m.lane);if(lane.length>=MINIONS.activePerLane){if(!m.isReinforcement){engine.scene.remove(m.mesh,m.shadow.mesh);m.dispose();return;}const old=lane.find(u=>!u.isReinforcement)||lane[0];old.retired=true;old.hp=0;}}minions.push(m);allUnits.push(m);unitRegistry.push({unit:m,faction:m.faction});if(!m.mesh.parent){engine.scene.add(m.mesh);engine.scene.add(m.shadow.mesh);}worldUI.ensureHPBar(m);};
  const camps=new DroneCamps({scene:engine.scene,heightmap,spawn:registerDrone,vfx,onCapture:(faction,camp,source)=>{grantTeamXp(faction,CAMPS.xp);if(source?.metrics)source.metrics.captures++;telemetry.record('camp-captured',{faction,camp:camp.index});}});
  const director=new TeamDirector(telemetry);
  hud.init(hero, { blue: blueTeam, red: redTeam });
  cameraRig.setTarget(hero.position);

  const training=trainingMode?new TrainingDirector({hero,scene:engine.scene,units:allUnits,heightmap,camps,spawn:registerDrone,onComplete:()=>endMatch(true,'training-complete')}):null;
  if(training){worldUI.ensureHPBar(training.dummy);unitRegistry.push({unit:training.dummy,faction:'neutral'});}
  let lPrev = false, vPrev = false, xPrev = false, oPrev = false, bPrev = false;
  let freeFly = false;
  let bossSpawned = false;
  let bossState='waiting',bossNextSpawn=BOSS.spawnTime,bossWinner=null;
  let dangerUntil=0,lastCoreHp=nexusBlue.hp;const breached=new Set();
  let bossTimer = 0;
  let matchTime = 0;
  let matchOver = false;
  const freeTarget = new THREE.Vector3();
  const noInput = { isDown: () => false, isMouseDown: () => false };
  const deadSet = new Set();
  let updateErrorLogged = false;
  let visionTimer=0;
  const feed=document.createElement('div');feed.id='battle-feed';document.body.append(feed);
  function noteDeath(victim){telemetry.record('hero-death',{faction:victim.faction,hero:victim.id,killer:victim.lastAttacker?.id||victim.lastAttacker?.mesh?.name});const killer=victim.lastAttacker;const line=document.createElement('div');const name=killer?.name||(killer?.isTower?'ТУРЕЛЬ':'ДРОНЫ');line.textContent=name+'  ›  '+victim.name;line.className=killer?.faction==='blue'?'feed-blue':'feed-red';feed.prepend(line);while(feed.children.length>4)feed.lastChild.remove();setTimeout(()=>line.remove(),5500);}


  function spawnBoss() {
    if (bossState==='active') return;
    bossSpawned = true;bossState='active';bossWinner=null;telemetry.record('boss-spawn');
    const boss = new Boss({ x:BOSS.position[0],z:BOSS.position[1] });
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

    const meshes = unitRegistry.filter(e=>e.unit.hp>0&&e.unit.mesh.visible).map(e => e.unit.mesh);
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
      crosshair.style.color = targetColor;
      crosshair.style.filter = targetShadow === 'none' ? 'drop-shadow(0 0 3px rgba(0,0,0,.9))' : `drop-shadow(${targetShadow})`;
    }
  }

  function endMatch(win,reason='core-destroyed') {
    if (matchOver) return;
    matchOver = true;
    telemetry.result={winner:win===null?null:win?'blue':'red',reason,time:matchTime};telemetry.record('match-end',telemetry.result);
    pauseMenu.inMatch=false;
    pauseMenu.button.classList.add('hidden');
    executor.projectiles.clear();
    engine.stop();
    equipmentPicker.hide();
    talentPicker.hide();
    ClientProfile.record({win,heroId:hero.id,heroName:hero.name,kills:hero.kills,deaths:hero.deaths,time:matchTime,equipment:{...hero._equipment},metrics:{...hero.metrics},reason,seed,training:trainingMode});

    const title = document.getElementById('result-title');
    document.getElementById('result-screen').classList.toggle('result-loss',win===false);
    title.textContent = win===null?'DRAW':win?'VICTORY':'DEFEAT';
    title.style.color = win===null?'#e0c084':win?'#4ad46b':'#e04040';

    const mins = Math.floor(matchTime / 60);
    const secs = String(Math.floor(matchTime % 60)).padStart(2, '0');
    const renderTeam = (members, faction) => (members || []).slice(0, MATCH.teamSize).map((u, idx) => {
      const name = (u.name || u.id || `SENTINEL ${idx + 1}`).toUpperCase();
      const role = (u.role || 'SENTINEL').toUpperCase();
      const contribution=m=>Object.entries(MATCH.mvpWeights).reduce((sum,[key,weight])=>sum+(m.metrics?.[key]||0)*weight,0);
      const isMvp=members.reduce((best,m)=>contribution(m)>contribution(best)?m:best,members[0]||u)===u;
      return `<div class="result-card ${faction} ${isMvp ? 'mvp' : ''}">
        <div class="result-card-portrait">${name.slice(0,1)}</div>
        <div class="result-card-name">${name}</div>
        <div class="result-card-role">${role}</div>
        <div class="result-card-kd"><b>${u.kills || 0}</b><span>K</span><b>${u.deaths || 0}</b><span>D</span></div>
        <div class="result-card-level">LV ${u.level||1}</div><div class="result-contribution">Строения: ${Math.round(u.metrics.structureDamage)}<br>Лечение: ${Math.round(u.metrics.healing)} · Щит: ${Math.round(u.metrics.shielding)}<br>Захваты: ${u.metrics.captures}</div>
        ${isMvp ? '<div class="result-mvp">MVP</div>' : ''}
      </div>`;
    }).join('');
    document.getElementById('result-stats').innerHTML = `
      <div class="result-meta">EMPIRE CITY &nbsp; • &nbsp; ${mins}:${secs} &nbsp; • &nbsp; ${teamScore('blue')} : ${teamScore('red')}</div>
      <div class="result-team-label blue">YOUR TEAM</div>
      <div class="result-team-row">${renderTeam(blueTeam, 'blue')}</div>
      <div class="result-team-label red">ENEMY TEAM</div>
      <div class="result-team-row">${renderTeam(redTeam, 'red')}</div><div class="result-recap"><b>ХОД ОПЕРАЦИИ</b>${telemetry.events.filter(e=>['tower-destroyed','core-breached','camp-captured','boss-killed'].includes(e.type)).slice(-6).map(e=>`<span>${Math.floor(e.time/60)}:${String(Math.floor(e.time%60)).padStart(2,'0')} · ${({'tower-destroyed':'Пала башня','core-breached':'Открыт Нексус','camp-captured':'Взято подкрепление','boss-killed':'Конструкт уничтожен'})[e.type]} · ${e.faction==='blue'?'синие':'красные'} ${e.lane||''}</span>`).join('')}</div>`;

    if (hud.root) hud.root.classList.add('hidden');
    if (crosshair) crosshair.style.display = 'none';
    document.getElementById('result-screen').classList.remove('hidden');
    document.getElementById('btn-play-again').onclick = () => {
      if (audio) audio.playUIClick();
      window.location.reload();
    };
  }

  function _doUpdate(dt) {
    if(matchOver||pauseMenu.paused)return;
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

    // Shared team progression: both teams level together internally.
    if (teamLevel('blue') < PROGRESSION.maxLevel) grantTeamXp('blue', PROGRESSION.xpPerSecond * dt);
    if (teamLevel('red') < PROGRESSION.maxLevel) grantTeamXp('red', PROGRESSION.xpPerSecond * dt);

    if(input.wasPressed('F3'))hud.toggleDebug();

    if(debugEnabled){
    if (input.isDown('KeyL') && !lPrev) { lPrev = true; grantTeamXp('blue', hero.xpToNext); } else if (!input.isDown('KeyL')) lPrev = false;
    if (input.isDown(PROGRESSION.debugXpKey) && !xPrev) { xPrev = true; grantTeamXp('blue', PROGRESSION.debugXpAmount); } else if (!input.isDown(PROGRESSION.debugXpKey)) xPrev = false;
    if (input.isDown(MINIONS.debugSpawnKey) && !oPrev) { oPrev = true; spawner.spawnNow(); } else if (!input.isDown(MINIONS.debugSpawnKey)) oPrev = false;
    if (input.isDown('KeyB') && !bPrev) { bPrev = true; spawnBoss(); } else if (!input.isDown('KeyB')) bPrev = false;

    if (input.isDown('KeyV') && !vPrev) {
      vPrev = true; freeFly = !freeFly;
      if (freeFly) { freeTarget.copy(cameraRig.target); cameraRig.snap(); }
      else { cameraRig.snap(); cameraRig.resetEdgeOffset(); }
    } else if (!input.isDown('KeyV')) vPrev = false;

    }

    if (!trainingMode&&bossState!=='active'&&matchTime>=bossNextSpawn) spawnBoss();
    bossTimer += dt;
    matchTime += dt;telemetry.time=matchTime;

    // Loadout slots come online with team levels, mirroring the source game's
    // in-match equipment progression instead of applying everything at spawn.
    Loadout.activateForLevel(hero, teamLevel('blue'));
    for(const bot of bots)Loadout.activateForLevel(bot,bot.level);
    if(hero.isDead&&equipmentPicker.isOpen())equipmentPicker.hide();
    const offer=Loadout.nextOffer(hero,teamLevel('blue'));
    if(offer&&!hero.deferChoices&&!hero.isDead&&!equipmentPicker.isOpen()&&!talentPicker.isOpen())equipmentPicker.show(hero,offer,()=>{vfx.ring(hero.position,1.2,0xc97039);input.clearActions();});

    if (matchTime >= MATCH.duration && !matchOver) {
      const outcome=resolveTimeout(nexusBlue,nexusRed,teamScore('blue'),teamScore('red'));
      endMatch(outcome.winner===null?null:outcome.winner==='blue',outcome.reason);
      return;
    }

    if (hero.pendingTalentLevels.length > 0 && !hero.deferChoices && !equipmentPicker.isOpen() && !talentPicker.isOpen() && !hero.isDead) {
      const lvl = hero.pendingTalentLevels[0];
      talentPicker.show(hero, lvl, (talent) => {
        if (talent) hero.applyTalent(talent, lvl);
        hero.pendingTalentLevels.shift();
      });
    }

    const canAct = !talentPicker.isOpen() && !equipmentPicker.isOpen() && !hero.isDead && !buffs.isStunned(hero);
    const timeScale = debugEnabled && input.isDown(DAYNIGHT.debugFastKey) ? DAYNIGHT.debugFastForward : 1;

    if (!hero.isDead) {
      cameraRig.getAimDirection(input.getMouse(), hero.position, hero._facing);
      hero.mesh.rotation.y = Math.atan2(hero._facing.x, hero._facing.z);
    }

    hero.aimPoint=cameraRig.getAimPoint(input.getMouse(),hero.position,hero.aimPoint??new THREE.Vector3());
    // Source-style controls: LMB basic, RMB skill 1, E skill 2,
    // Space skill 3, R ultimate. Universal prototype dash is intentionally gone.
    if (canAct && input.isMouseDown('left')) hero.tryCastAbility(CONTROLS.basic, hero._facing, executor);
    if (canAct && input.wasClicked('right')) hero.tryCastAbility(CONTROLS.skill1, hero._facing, executor);
    if (canAct && input.wasPressed(CONTROLS.keySkill2)) hero.tryCastAbility(CONTROLS.skill2, hero._facing, executor);
    if (canAct && input.wasPressed(CONTROLS.keySkill3)) hero.tryCastAbility(CONTROLS.skill3, hero._facing, executor);
    if (canAct && input.wasPressed(CONTROLS.keyUltimate)) hero.tryCastAbility(CONTROLS.ultimate, hero._facing, executor);

    const wheel = input.consumeWheel();
    if (wheel !== 0) cameraRig.zoom(Math.sign(wheel));

    const stunned = buffs.isStunned(hero);
    const slowed = buffs.isSlowed(hero);
    hero.update(dt, freeFly ? noInput : input, heightmap, cameraRig, { stunned, slowed, allUnits, isNight });

    if (hero.isDead && !deadSet.has(hero)) {
      const killer = hero.lastAttacker;
      if (killer && typeof killer.kills === 'number') killer.kills += 1;
      if (killer && (killer.faction === 'blue' || killer.faction === 'red')) {
        grantTeamXp(killer.faction, xpForKill(hero));
      }
      deadSet.add(hero);
      noteDeath(hero);
    }
    if (!hero.isDead && deadSet.has(hero)) deadSet.delete(hero);

    director.update(dt,matchTime,allUnits,[...bots,...(hero.isAutomated?[hero]:[])],camps);
    for (const b of bots) {
      if (b.hp <= 0 && !b.isDead) {
        const killer = b.lastAttacker;
        b.die();
        if (killer && typeof killer.kills === 'number') killer.kills += 1;
        if (killer && (killer.faction === 'blue' || killer.faction === 'red')) {
          grantTeamXp(killer.faction, xpForKill(b));
        }
        deadSet.add(b);
        noteDeath(b);
      }
      b.updateAI(dt, allUnits, heightmap, cameraRig, executor, buffs);
      if (!b.isDead && deadSet.has(b)) deadSet.delete(b);
    }

    executor.update(dt);
    pickups.update(dt,[hero,...bots]);
    for(const u of [hero,...bots]){u._aggroRemaining=Math.max(0,(u._aggroRemaining||0)-dt);u.auraArmor=0;u.nearbyArmor=0;}
    for(const u of [hero,...bots]){if(u.isDead)continue;const p=u.data.abilities.passive?.params;
      if(p?.allyArmor)for(const ally of [hero,...bots])if(!ally.isDead&&ally.faction===u.faction&&ally.position.distanceTo(u.position)<p.radius)ally.auraArmor=Math.max(ally.auraArmor,p.allyArmor);
      if(p?.armorNearEnemies&&allUnits.some(e=>e.hp>0&&e.faction!==u.faction&&e.position.distanceTo(u.position)<p.radius))u.nearbyArmor=p.armorNearEnemies;
    }
    nexusBlue.update(dt, heightmap);
    nexusRed.update(dt, heightmap);

    if(nexusRed.hp<=0&&nexusBlue.hp<=0){endMatch(null,'mutual-destruction');return;}
    if (nexusRed.hp <= 0) { endMatch(true); return; }
    if (nexusBlue.hp <= 0) { endMatch(false); return; }

    const towerOpts = { heightmap, enemies: allUnits, onHit: onDirectHit, vfx };
    for (const tower of trainingMode?[]:towers) tower.update(dt, towerOpts);

    for (const u of allUnits) {
      if (u.isBoss && u.hp > 0) u.update(dt, { heightmap, enemies: allUnits, onHit: onDirectHit, vfx });
    }

    if(!trainingMode)spawner.update(dt,registerDrone);
    camps.update(dt);
    training?.update(dt);if(matchOver)return;

    for (const m of minions) {
      if (m.hp > 0) m.update(dt, { heightmap, enemies: allUnits, allUnits, onHit: onDirectHit, projectiles:executor.projectiles });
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
        if(applied>0){entity._dotNumber=(entity._dotNumber||0)+applied;entity._dotNumberTime=(entity._dotNumberTime||0)+dt;if(entity._dotNumberTime>=.35){if(entity.visibleToPlayer!==false)worldUI.spawnDamageNumber(entity.position.x,entity.position.y+1.8,entity.position.z,entity._dotNumber);entity._dotNumber=0;entity._dotNumberTime=0;}}
      }
    });

    for (const u of [...allUnits]) {
      if (u.hp <= 0 && !deadSet.has(u) && !u.isHero && !u.isBot) {
        deadSet.add(u);
        if (u.isBoss) {
          const winnerFaction = u.lastAttacker && (u.lastAttacker.faction === 'blue' || u.lastAttacker.faction === 'red')
            ? u.lastAttacker.faction
            : null;
          for (const member of winnerFaction?teamUnits(winnerFaction):[]) member.towerBuffTimer = BOSS.buffDuration;
          bossState='cooldown';bossWinner=winnerFaction;bossNextSpawn=matchTime+BOSS.respawnTime;telemetry.record('boss-killed',{faction:winnerFaction});
          engine.scene.remove(u.mesh);
          engine.scene.remove(u.shadow.mesh);
          const ai = allUnits.indexOf(u);
          if (ai >= 0) allUnits.splice(ai, 1);
          const ri = unitRegistry.findIndex(e => e.unit === u);
          if (ri >= 0) unitRegistry.splice(ri, 1);
          worldUI.removeHPBar(u);u.dispose();deadSet.delete(u);
        } else if (u.isMinion) {
          // No last-hit economy: when a drone dies, the opposing team receives
          // the shared experience packet.
          const faction = u.faction === 'blue' ? 'red' : 'blue';
          if(!u.isCampGuard&&!u.retired)grantTeamXp(faction, xpForKill(u));
          engine.scene.remove(u.mesh);
          engine.scene.remove(u.shadow.mesh);
          const mi = minions.indexOf(u);
          if (mi >= 0) minions.splice(mi, 1);
          const ai = allUnits.indexOf(u);
          if (ai >= 0) allUnits.splice(ai, 1);
          const ri = unitRegistry.findIndex(e => e.unit === u);
          if (ri >= 0) unitRegistry.splice(ri, 1);
          worldUI.removeHPBar(u);u.dispose();deadSet.delete(u);
        } else if (u.isTower) {
          telemetry.record('tower-destroyed',{faction:u.faction,lane:u.lane,stage:u.stage});
          const faction = u.faction === 'blue' ? 'red' : 'blue';
          grantTeamXp(faction, xpForKill(u));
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

    arena.updateFocus(hero,engine.camera,engine.renderer);
    dayNight.update(dt * timeScale);
    dayNight.applyTo(engine);

    visionTimer-=dt;
    if(visionTimer<=0){visionTimer=VISION.interval;const scouts=allUnits.filter(u=>u.faction==='blue'&&u.hp>0&&!u.isDead);for(const u of allUnits){if(u.faction==='blue'||u.isTower||u.isNexus)u.visibleToPlayer=true;else u.visibleToPlayer=scouts.some(a=>a.position.distanceTo(u.position)<(a.isHero?VISION.hero:a.isTower||a.isNexus?VISION.tower:VISION.minion));if(u.faction!=='blue'&&!u.isDead)u.mesh.visible=u.visibleToPlayer;}}
    fow.update(engine.camera, allUnits, isNight);

    for(const core of [nexusBlue,nexusRed])if(!core.isProtected()&&!breached.has(core)){breached.add(core);telemetry.record('core-breached',{faction:core.faction});}
    if(nexusBlue.hp<lastCoreHp)dangerUntil=matchTime+STRUCTURES.baseAlertDuration;lastCoreHp=nexusBlue.hp;
    const baseDanger=matchTime<dangerUntil||allUnits.some(u=>u.hp>0&&!u.isDead&&u.faction==='red'&&u.position.distanceTo(nexusBlue.position)<AI.defenseRadius);
    if(!telemetry.counts['first-contact']&&[hero,...bots].some(u=>u.metrics.heroDamage>0))telemetry.record('first-contact');
    worldUI.update(allUnits, dt, buffs);
    hud.update(dt, hero, matchTime, Math.max(0, BOSS.spawnTime - bossTimer), bossSpawned, {
      objective:{status:bossState,remaining:Math.max(0,bossNextSpawn-matchTime),winner:bossWinner,position:BOSS.position},
      baseDanger,coreProtected:nexusBlue.isProtected(),
      trainingTarget:training?.target,
      choicesPending:!!(offer||hero.pendingTalentLevels.length),onChoicesClick:()=>{hero.deferChoices=false;},
      blueScore: teamScore('blue'),
      redScore: teamScore('red'),
      blueLevel: teamLevel('blue'),
      redLevel: teamLevel('red'),
      blueTeam,
      redTeam,
      units: allUnits.filter(u=>u.visibleToPlayer!==false),
      camps:camps.snapshot(),pickups:pickups.snapshot(),
      equipment: Loadout.snapshot(hero),
      onEquipmentClick: () => {const offer=Loadout.nextOffer(hero);if(offer&&!equipmentPicker.isOpen()&&!talentPicker.isOpen()&&!hero.isDead)equipmentPicker.show(hero,offer,()=>input.clearActions());}
    });
    vfx.update(dt);
    updateCrosshairAndHover();
    input.endFrame();

    if (hudDebug) {
      const cam = cameraRig.camera.position;
      const xpStr = hero.level >= PROGRESSION.maxLevel ? 'MAX' : `${Math.round(hero.xp)}/${hero.xpToNext}`;
      const bossStr = `${bossState} ${Math.max(0,bossNextSpawn-matchTime).toFixed(0)}s`;
      const buffStr = hero.towerBuffTimer > 0 ? `TOWER BUFF ${hero.towerBuffTimer.toFixed(0)}s` : '';
      const respawnStr = hero.isDead ? `RESPAWN IN ${hero.respawnTimer.toFixed(1)}s` : '';
      const stanceStr = hero.stance ? `  [${hero.stance}]` : '';
      const modeStr = hero.mode ? `  [${hero.mode}]` : '';

      hudDebug.textContent =
        `Hero: ${hero.name}${stanceStr}${modeStr}  Lv ${hero.level}  XP ${xpStr}\n` +
        `HP ${Math.round(hero.hp)}/${Math.round(hero.maxHp)}  MP ${Math.round(hero.mana)}/${Math.round(hero.maxMana)}\n` +
        `Pos ${hero.position.x.toFixed(1)}, ${hero.position.z.toFixed(1)}   ${respawnStr}\n` +
        `Kills: ${hero.kills}  Deaths: ${hero.deaths}\n` +
        `Minions ${minions.length}  Wave#${spawner.waveCount}\n` +
        `Team ${teamLevel('blue')}  Match ${Math.floor(matchTime/60)}:${String(Math.floor(matchTime%60)).padStart(2,'0')}  ${bossStr}  ${buffStr}\n` +
        `Cam ${cam.x.toFixed(1)}, ${cam.y.toFixed(1)}   ${dayNight.isDay() ? 'Day' : 'Night'}`;
    }
  }

  window.ASH_VEIL_API = {
    getState: () => {
      return {
        version: BUILD_VERSION,
        status: matchOver ? 'finished' : pauseMenu.paused?'paused':'playing',
        seed,mode:trainingMode?'training':'operation',training:training?{phase:training.phase,target:training.target}:null,objective:{status:bossState,remaining:Math.max(0,bossNextSpawn-matchTime),winner:bossWinner},
        result:telemetry.result,
        models:ModelLibrary.available,
        projectiles:executor.projectiles.active.length,
        pickups:pickups.snapshot(),
        camps:camps.snapshot(),
        equipment: Loadout.snapshot(hero),
        stats: {...hero.stats,armor:hero.getArmor()},
        time: matchTime,
        heroId: hero.id,
        units: allUnits.map(u => ({
          type: u.isBot ? 'bot' : (u.isHero ? 'hero' : (u.isMinion ? 'minion' : (u.isTower ? 'tower' : (u.isNexus ? 'nexus' : 'neutral')))),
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
          deaths: u.deaths || 0,
          lane:u.lane,protected:!!u.isProtected?.(),metrics:u.metrics?{...u.metrics}:undefined,task:u.assignment?.kind
        }))
      };
    },
    getTelemetry:()=>telemetry.snapshot(),
    step: (dt = 1/60) => {
      if(!Number.isFinite(dt)||dt<=0||dt>0.05)throw new Error('step: dt должен быть 0 < dt <= 0.05');
      _doUpdate(dt);
      if(!testMode || new URLSearchParams(location.search).has('render'))engine.renderer.render(engine.scene,engine.camera);
      return window.ASH_VEIL_API.getState();
    }
  };

  engine.start((dt) => {
    try { _doUpdate(dt); } catch (e) {
      if (!updateErrorLogged) { updateErrorLogged = true; console.error('[update loop] EXCEPTION', e); const box=document.getElementById('boot-error');box.style.display='block';box.textContent='Ошибка матча: '+e.message;engine.stop(); }
    }
  });
  if(testMode){engine.stop();window.ASH_VEIL_TEST={hero,bots,allUnits,input,engine,executor,buffs,pauseMenu,pickups,camps,heightmap,ModelLibrary,Loadout,equipmentPicker,telemetry,director,training,spawnDrone:registerDrone,grantTeamXp,endMatch,talentPicker,advance:(seconds)=>{if(!Number.isFinite(seconds)||seconds<0||seconds>1200)throw new Error('advance: 0–1200 seconds');for(let t=0;t<seconds;t+=1/30)_doUpdate(Math.min(1/30,seconds-t));return window.ASH_VEIL_API.getState();}};}
}

main().catch(e => {console.error(e);const box=document.getElementById('boot-error');box.style.display='block';box.textContent='Ошибка запуска: '+e.message;});
