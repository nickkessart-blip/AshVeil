import {abilityIcon} from './Icons.js';
import { MAP_W, MAP_H, MATCH, STRUCTURES } from '../config.js';
import { Loadout } from '../systems/Loadout.js';

export class HUD {
  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'hud';
    this.root.className = 'hidden';
    document.body.appendChild(this.root);
    this._debugVisible = false;
    this._teamMembers = { blue: [], red: [] };
    this._build();
    this._mapCanvas = this.root.querySelector('#hud-minimap');
    this._mapCtx = this._mapCanvas ? this._mapCanvas.getContext('2d') : null;
  }

  _build() {
    this.root.innerHTML = `
      <div id="hud-base-alert" class="hidden" role="status"></div><button id="hud-choices" class="hidden">ВЫБРАТЬ УЛУЧШЕНИЕ</button><div id="hud-core-rule"></div>
      <div id="hud-top">
        <div class="sow-top-wing blue">
          <div class="hud-roster" id="hud-blue-roster"></div>
          <div class="sow-team-strip">
            <span class="sow-team-level">LV <b id="hud-blue-level">1</b></span>
            <div class="sow-objective-track"><i id="hud-blue-objective"></i></div>
            <strong class="hud-team-score blue" id="hud-blue-score">0</strong>
          </div>
        </div>

        <div class="hud-match-core">
          <div class="hud-timer" id="hud-timer">00:00</div>
          <div class="hud-time-limit">EMPIRE CITY</div>
        </div>

        <div class="sow-top-wing red">
          <div class="hud-roster" id="hud-red-roster"></div>
          <div class="sow-team-strip">
            <strong class="hud-team-score red" id="hud-red-score">0</strong>
            <div class="sow-objective-track"><i id="hud-red-objective"></i></div>
            <span class="sow-team-level">LV <b id="hud-red-level">1</b></span>
          </div>
        </div>
      </div>

      <div id="hud-respawn" class="hidden">
        <div class="hud-respawn-title">DEPLOYMENT IN</div>
        <div class="hud-respawn-time" id="hud-respawn-time">6</div>
      </div>

      <div id="hud-bottom">
        <div class="hud-left-stack">
          <div class="hud-minimap-frame">
            <canvas id="hud-minimap" width="180" height="180"></canvas>
          </div>
          <div class="hud-boss" id="hud-boss">DRONE CAMP 05:00</div>
        </div>

        <div class="hud-combat-deck">
          <div class="sow-status-row">
            <div class="hud-portrait">
              <div class="hud-portrait-img" id="hud-portrait-letter">?</div>
              <div class="hud-level" id="hud-level">1</div>
            </div>
            <div class="hud-bars">
              <div class="hud-bar-bg hp-bg">
                <div class="hud-bar-fill hp" id="hud-hp-bar"></div>
                <div class="hud-bar-text" id="hud-hp-text">0 / 0</div>
              </div>
              <div class="hud-bar-bg mp-bg">
                <div class="hud-bar-fill mp" id="hud-mp-bar"></div>
                <div class="hud-bar-text" id="hud-mp-text">0 / 0</div>
              </div>
              <div class="hud-bar-bg small"><div class="hud-bar-fill xp" id="hud-xp-bar"></div></div>
            </div>
          </div>

          <div class="sow-action-row">
            <div class="hud-loadout" id="hud-loadout">
              ${[0,1,2].map(i => `<div class="hud-loadout-slot" data-slot="${i}"><span>${i + 1}</span></div>`).join('')}
            </div>
            <div class="hud-skills">
              ${this._skillHTML('lmb', 'LMB')}
              ${this._skillHTML('rmb', 'RMB')}
              ${this._skillHTML('q', 'E')}
              ${this._skillHTML('e', 'SPACE')}
              ${this._skillHTML('f', 'R')}
            </div>
            <div class="hud-loadout tail" id="hud-loadout-tail">
              ${[3,4,5].map(i => `<div class="hud-loadout-slot" data-slot="${i}"><span>${i + 1}</span></div>`).join('')}
            </div>
          </div>

          <div class="hud-stats">
            <div class="hud-kda"><span class="kda-kills" id="hud-kills">0</span><span class="hud-kda-sep"> / </span><span class="kda-deaths" id="hud-deaths">0</span></div>
            <div class="hud-control-hint">WASD · AIM WITH MOUSE</div>
          </div>
        </div>
      </div>
    `;
  }

  _skillHTML(slot, key) {
    return `
      <div class="hud-skill skill-${slot}" id="skill-${slot}">
        <div class="skill-key">${key}</div>
        <div class="skill-icon">${key}</div>
        <div class="skill-cd-mask"></div>
        <div class="skill-cd-text"></div>
        <div class="skill-lock"></div>
      </div>`;
  }

  init(hero, teams = {}) {
    this.hero = hero;
    this._teamMembers.blue = teams.blue || [];
    this._teamMembers.red = teams.red || [];
    this.root.classList.remove('hidden');

    const letter = this.root.querySelector('#hud-portrait-letter');
    if(letter){letter.textContent='';letter.style.backgroundImage=`url(/assets/portraits/${hero.id}.webp)`;letter.style.backgroundSize='cover';}

    this._updateSkillIcon('lmb', hero.data.abilities.lmb);
    this._updateSkillIcon('rmb', hero.data.abilities.rmb);
    this._updateSkillIcon('q', hero.data.abilities.q);
    this._updateSkillIcon('e', hero.data.abilities.e);
    this._updateSkillIcon('f', hero.data.abilities.f);
  }

  _updateSkillIcon(slot, ability) {
    if (!ability) return;
    const el = this.root.querySelector(`#skill-${slot}`);
    if (!el) return;
    const iconEl = el.querySelector('.skill-icon');
    const compact = (ability.name || slot).replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 3).toUpperCase();
    iconEl.innerHTML=abilityIcon(ability);
    el.title = `${ability.name || ''}\n${ability.description || ''}`;
  }

  update(dt, hero, matchTime, bossTimer, bossSpawned, state = {}) {
    if (!this.hero) return;

    const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
    const mpPct = hero.maxMana > 0 ? Math.max(0, Math.min(100, (hero.mana / hero.maxMana) * 100)) : 0;
    const xpPct = hero.level >= 15 ? 100 : Math.max(0, Math.min(100, (hero.xp / hero.xpToNext) * 100));

    this.root.querySelector('#hud-hp-bar').style.width = `${hpPct}%`;
    this.root.querySelector('#hud-hp-text').textContent = `${Math.round(hero.hp)} / ${Math.round(hero.maxHp)}`;
    this.root.querySelector('#hud-mp-bar').style.width = `${mpPct}%`;
    this.root.querySelector('#hud-mp-text').textContent = `${Math.round(hero.mana)} / ${Math.round(hero.maxMana)}`;
    this.root.querySelector('#hud-xp-bar').style.width = `${xpPct}%`;
    this.root.querySelector('#hud-level').textContent = hero.level;

    this.root.querySelector('#hud-kills').textContent = hero.kills;
    this.root.querySelector('#hud-deaths').textContent = hero.deaths;

    const mins = Math.floor(matchTime / 60);
    const secs = Math.floor(matchTime % 60);
    this.root.querySelector('#hud-timer').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    this.root.querySelector('#hud-blue-score').textContent = state.blueScore ?? 0;
    this.root.querySelector('#hud-red-score').textContent = state.redScore ?? 0;
    this.root.querySelector('#hud-blue-level').textContent = state.blueLevel ?? hero.level;
    this.root.querySelector('#hud-red-level').textContent = state.redLevel ?? 1;

    const blueCore = (state.units || []).find(u => u && u.isNexus && u.faction === 'blue');
    const redCore = (state.units || []).find(u => u && u.isNexus && u.faction === 'red');
    const blueCorePct = blueCore?.maxHp ? Math.max(0, Math.min(100, blueCore.hp / blueCore.maxHp * 100)) : 100;
    const redCorePct = redCore?.maxHp ? Math.max(0, Math.min(100, redCore.hp / redCore.maxHp * 100)) : 100;
    const blueObj = this.root.querySelector('#hud-blue-objective');
    const redObj = this.root.querySelector('#hud-red-objective');
    if (blueObj) blueObj.style.width = `${blueCorePct}%`;
    if (redObj) redObj.style.width = `${redCorePct}%`;

    this._uiClock=(this._uiClock||0)+dt;
    const redraw=this._uiClock>=0.1||!this._uiDrawn;
    if(redraw){this._uiClock=0;this._uiDrawn=true;this._renderRoster('blue', state.blueTeam || this._teamMembers.blue);this._renderRoster('red', state.redTeam || this._teamMembers.red);}

    const bossEl = this.root.querySelector('#hud-boss');
    const objective=state.objective||{status:bossSpawned?'active':'waiting',remaining:bossTimer};
    const left=Math.max(0,objective.remaining),clock=String(Math.floor(left/60)).padStart(2,'0')+':'+String(Math.floor(left%60)).padStart(2,'0');
    bossEl.textContent=hero.towerBuffTimer>0?`ОСАДНОЕ УСИЛЕНИЕ ${Math.ceil(hero.towerBuffTimer)}с`:objective.status==='active'?'КОНСТРУКТ ДОСТУПЕН':objective.status==='cooldown'?`КОНСТРУКТ: ПОВТОР ${clock}`:`КОНСТРУКТ ${clock}`;
    bossEl.title='Уничтожьте конструкта: +15% урона строениям на 60 секунд, включая время смерти.';
    bossEl.classList.toggle('active',hero.towerBuffTimer>0);
    const alert=this.root.querySelector('#hud-base-alert');alert.classList.toggle('hidden',!state.baseDanger);alert.textContent='НЕКСУС В ОПАСНОСТИ · ВЕРНИТЕСЬ НА ЗАЩИТУ';
    const core=this.root.querySelector('#hud-core-rule');core.textContent=state.coreProtected?'ПРОРВИТЕ ОДНУ ЛИНИЮ · СОПРОВОЖДАЙТЕ ДРОНОВ':'НЕКСУС ОТКРЫТ · СОПРОВОЖДАЙТЕ ДРОНОВ';core.title=`Герои наносят строениям только ${Math.round(STRUCTURES.heroDamageWithoutWave*100)}% урона без союзных дронов поблизости.`;
    const choices=this.root.querySelector('#hud-choices');choices.classList.toggle('hidden',!state.choicesPending||!hero.deferChoices);choices.onclick=state.onChoicesClick;

    this._updateCooldown('lmb', hero.cooldowns.lmb, this._maxCooldown(hero, 'lmb'), hero.mana, hero.data.abilities.lmb?.params?.manaCost || 0, hero.level);
    this._updateCooldown('rmb', hero.cooldowns.rmb, this._maxCooldown(hero, 'rmb'), hero.mana, hero.data.abilities.rmb?.params?.manaCost || 0, hero.level);
    this._updateCooldown('q', hero.cooldowns.q, this._maxCooldown(hero, 'q'), hero.mana, hero.data.abilities.q?.params?.manaCost || 0, hero.level);
    this._updateCooldown('e', hero.cooldowns.e, this._maxCooldown(hero, 'e'), hero.mana, hero.data.abilities.e?.params?.manaCost || 0, hero.level);
    this._updateCooldown('f', hero.cooldowns.f, this._maxCooldown(hero, 'f'), hero.mana, hero.data.abilities.f?.params?.manaCost || 0, hero.level);

    const respawn = this.root.querySelector('#hud-respawn');
    respawn.classList.toggle('hidden', !hero.isDead);
    if (hero.isDead) this.root.querySelector('#hud-respawn-time').textContent = Math.max(0, Math.ceil(hero.respawnTimer));

    this._updateLoadout(state.equipment || [], state.onEquipmentClick);
    if(redraw)this._drawMinimap(state.units || [],state);
  }

  _maxCooldown(hero, slot) {
    const p = hero.data.abilities[slot]?.params || {};
    if (p.cooldown) return p.cooldown;
    if (slot === 'lmb') return 1 / Math.max(0.1, hero.stats.attackSpeed || 1);
    return 1;
  }

  _updateCooldown(slot, cd, maxCd, mana, manaCost, level) {
    const el = this.root.querySelector(`#skill-${slot}`);
    if (!el) return;
    const mask = el.querySelector('.skill-cd-mask');
    const text = el.querySelector('.skill-cd-text');
    const lock = el.querySelector('.skill-lock');
    const ability = this.hero.data.abilities[slot];
    const unlockLevel = ability?.params?.unlockLevel || 1;
    const locked = level < unlockLevel;

    el.classList.toggle('locked', locked);
    lock.textContent = locked ? `LV ${unlockLevel}` : '';

    if (cd > 0 && maxCd > 0) {
      const pct = Math.max(0, Math.min(100, (cd / maxCd) * 100));
      mask.style.height = `${pct}%`;
      text.textContent = cd >= 1 ? Math.ceil(cd) : cd.toFixed(1);
    } else {
      mask.style.height = '0%';
      text.textContent = '';
    }
    el.classList.toggle('no-mana', mana < manaCost);
  }

  _renderRoster(faction, members) {
    const root = this.root.querySelector(`#hud-${faction}-roster`);
    if (!root) return;
    const arr = (members || []).slice(0, MATCH.teamSize);
    let html = '';
    for (let i = 0; i < MATCH.teamSize; i++) {
      const u = arr[i];
      const alive = u && !u.isDead && u.hp > 0;
      const hp = u && u.maxHp ? Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100)) : 0;
      const name = u ? (u.name || u.id || 'BOT').slice(0, 7).toUpperCase() : '---';
      const initial = u ? (u.name || u.id || 'B').slice(0, 1).toUpperCase() : '—';
      html += `<div class="hud-roster-card ${alive ? '' : 'dead'}" title="${name}">
        <div class="hud-roster-face">${initial}</div>
        <div class="hud-roster-hp"><i style="width:${hp}%"></i></div>
      </div>`;
    }
    root.innerHTML = html;
  }

  _updateLoadout(slots, onClick) {
    this.root.querySelectorAll('.hud-loadout-slot').forEach(el=>{
      const idx=Number(el.dataset.slot),slot=slots[idx];if(!slot)return;
      const item=Loadout.getItem(slot.id);el.classList.toggle('active',!!item);el.classList.toggle('queued',!item&&!slot.available);el.classList.toggle('choice-ready',!item&&slot.available);
      const stamp=slot.id??(slot.available?'offer':'locked');
      if(el.dataset.stamp!==stamp){el.dataset.stamp=stamp;el.innerHTML=`<small class="hud-tier-letter">${slot.tier}</small>${item?Loadout.icon(item.category):`<span>${slot.available?'+':slot.level}</span>`}`;}
      el.title=item?`${slot.tier}: ${item.name}\n${item.description}`:slot.available?`Тир ${slot.tier}: выберите усиление`:`Тир ${slot.tier}: с уровня ${slot.level}`;
      el.onclick=slot.available&&!item?onClick:null;
    });
  }

  _drawMinimap(units,state={}) {
    if (!this._mapCtx || !this._mapCanvas) return;
    const ctx = this._mapCtx;
    const w = this._mapCanvas.width;
    const h = this._mapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#070809';
    ctx.fillRect(0, 0, w, h);

    // Ruined-city block masses around the three combat roads.
    ctx.fillStyle = '#17191b';
    const blocks = [
      [0,0,.17,.34],[0,.66,.17,.34],[.25,0,.18,.16],[.25,.84,.18,.16],
      [.57,0,.18,.16],[.57,.84,.18,.16],[.83,0,.17,.34],[.83,.66,.17,.34],
      [.30,.31,.14,.14],[.30,.55,.14,.14],[.56,.31,.14,.14],[.56,.55,.14,.14]
    ];
    for (const [x,y,bw,bh] of blocks) ctx.fillRect(x*w,y*h,bw*w,bh*h);

    ctx.strokeStyle = '#4b4d4f';
    ctx.lineWidth = 8;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(w*.20,h*.50); ctx.lineTo(w*.80,h*.50);
    ctx.moveTo(w*.20,h*.50); ctx.lineTo(w*.20,h*.20); ctx.lineTo(w*.80,h*.20); ctx.lineTo(w*.80,h*.50);
    ctx.moveTo(w*.20,h*.50); ctx.lineTo(w*.20,h*.80); ctx.lineTo(w*.80,h*.80); ctx.lineTo(w*.80,h*.50);
    ctx.stroke();

    ctx.strokeStyle = '#27292b';
    ctx.lineWidth = 4;
    ctx.stroke();

    for(const p of state.pickups||[]){if(!p.ready)continue;const x=p.x/MAP_W*w,y=(1-p.z/MAP_H)*h;ctx.strokeStyle='#9acda9';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke();}
    for(const c of state.camps||[]){const x=c.x/MAP_W*w,y=(1-c.z/MAP_H)*h;ctx.strokeStyle=c.owner==='blue'?'#6ac3df':c.owner==='red'?'#df956c':'#d4b57f';ctx.lineWidth=1.5;ctx.strokeRect(x-3,y-3,6,6);}
    if(state.objective?.status==='active'){const[x,z]=state.objective.position;ctx.strokeStyle='#f3bb55';ctx.lineWidth=2;ctx.strokeRect(x/MAP_W*w-4,(1-z/MAP_H)*h-4,8,8);}
    if(state.baseDanger){ctx.strokeStyle='#ffce9e';ctx.lineWidth=3;ctx.beginPath();ctx.arc(w*.2,h*.5,10,0,Math.PI*2);ctx.stroke();}
    if(state.trainingTarget){const p=state.trainingTarget,x=p.x/MAP_W*w,y=(1-p.z/MAP_H)*h;ctx.strokeStyle='#ffe19a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y-7);ctx.lineTo(x+7,y);ctx.lineTo(x,y+7);ctx.lineTo(x-7,y);ctx.closePath();ctx.stroke();}
    // Base markers.
    for (const [x, color] of [[.20,'#22b8ef'],[.80,'#e64d31']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(w*x,h*.50,7,0,Math.PI*2); ctx.stroke();
    }

    for (const u of units) {
      if (!u || u.hp <= 0 || u.isDead) continue;
      const x = (u.position.x / MAP_W) * w;
      const y = (1 - u.position.z / MAP_H) * h;
      let radius = 1.8;
      if (u.isHero || u.isBot) radius = 3.3;
      if (u.isTower) radius = 2.5;
      if (u.isNexus) radius = 4.0;
      if (u.isBoss) radius = 3.4;
      if (u.faction === 'blue') ctx.fillStyle = '#31c7f5';
      else if (u.faction === 'red') ctx.fillStyle = '#ed5335';
      else ctx.fillStyle = '#e08a32';
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      if (u === this.hero) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
    }

    ctx.strokeStyle = '#555a5d';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  toggleDebug() {
    this._debugVisible = !this._debugVisible;
    const hudDebug = document.getElementById('hud-debug');
    if (hudDebug) hudDebug.style.display = this._debugVisible ? 'block' : 'none';
  }
}
