export class HUD {
  constructor() {
    this.root = document.createElement('div');
    this.root.id = 'hud';
    this.root.className = 'hidden';
    document.body.appendChild(this.root);
    this._build();
    this._lastCooldowns = {};
    this._debugVisible = false;
  }

  _build() {
    this.root.innerHTML = `
      <div id="hud-top">
        <div class="hud-team-score blue">0</div>
        <div class="hud-timer" id="hud-timer">00:00</div>
        <div class="hud-team-score red">0</div>
      </div>

      <div id="hud-bottom">
        <div class="hud-portrait">
          <div class="hud-level" id="hud-level">1</div>
          <div class="hud-portrait-img">?</div>
        </div>
        
        <div class="hud-bars">
          <div class="hud-bar-bg">
            <div class="hud-bar-fill hp" id="hud-hp-bar"></div>
            <div class="hud-bar-text" id="hud-hp-text">0 / 0</div>
          </div>
          <div class="hud-bar-bg">
            <div class="hud-bar-fill mp" id="hud-mp-bar"></div>
            <div class="hud-bar-text" id="hud-mp-text">0 / 0</div>
          </div>
          <div class="hud-bar-bg small">
            <div class="hud-bar-fill xp" id="hud-xp-bar"></div>
          </div>
        </div>

        <div class="hud-skills">
          <div class="hud-skill" id="skill-lmb">
            <div class="skill-icon">LMB</div>
            <div class="skill-cd-mask"></div>
            <div class="skill-cd-text"></div>
          </div>
          <div class="hud-skill" id="skill-rmb">
            <div class="skill-icon">RMB</div>
            <div class="skill-cd-mask"></div>
            <div class="skill-cd-text"></div>
          </div>
          <div class="hud-skill" id="skill-q">
            <div class="skill-icon">Q</div>
            <div class="skill-cd-mask"></div>
            <div class="skill-cd-text"></div>
          </div>
          <div class="hud-skill" id="skill-e">
            <div class="skill-icon">E</div>
            <div class="skill-cd-mask"></div>
            <div class="skill-cd-text"></div>
          </div>
          <div class="hud-skill" id="skill-f">
            <div class="skill-icon">F</div>
            <div class="skill-cd-mask"></div>
            <div class="skill-cd-text"></div>
          </div>
        </div>

        <div class="hud-stats">
          <div class="hud-kda">
            <span class="kda-kills" id="hud-kills">0</span> /
            <span class="kda-deaths" id="hud-deaths">0</span> /
            <span class="kda-assists">0</span>
          </div>
          <div class="hud-boss" id="hud-boss">BOSS: 05:00</div>
        </div>
      </div>
    `;
  }

  init(hero) {
    this.hero = hero;
    this.root.classList.remove('hidden');
    
    // Настраиваем иконки скиллов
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
    iconEl.textContent = ability.name.substring(0, 3).toUpperCase();
    el.title = `${ability.name}\\n${ability.description || ''}`;
  }

  update(dt, hero, time, bossTimer, bossSpawned) {
    if (!this.hero) return;

    // HP / MP / XP
    const hpPct = Math.max(0, Math.min(100, (hero.hp / hero.maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (hero.mana / hero.maxMana) * 100));
    const xpPct = hero.level >= 15 ? 100 : (hero.xp / hero.xpToNext) * 100;

    this.root.querySelector('#hud-hp-bar').style.width = `${hpPct}%`;
    this.root.querySelector('#hud-hp-text').textContent = `${Math.round(hero.hp)} / ${Math.round(hero.maxHp)}`;
    
    this.root.querySelector('#hud-mp-bar').style.width = `${mpPct}%`;
    this.root.querySelector('#hud-mp-text').textContent = `${Math.round(hero.mana)} / ${Math.round(hero.maxMana)}`;
    
    this.root.querySelector('#hud-xp-bar').style.width = `${xpPct}%`;
    this.root.querySelector('#hud-level').textContent = hero.level;

    // KDA
    this.root.querySelector('#hud-kills').textContent = hero.kills;
    this.root.querySelector('#hud-deaths').textContent = hero.deaths;

    // Таймер
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    this.root.querySelector('#hud-timer').textContent = 
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    // Босс
    const bossEl = this.root.querySelector('#hud-boss');
    if (bossSpawned) {
      bossEl.textContent = hero.towerBuffTimer > 0 ? `BUFF: ${Math.ceil(hero.towerBuffTimer)}s` : 'BOSS DEFEATED';
      bossEl.style.color = '#ffaa00';
    } else {
      const bMins = Math.floor(Math.max(0, bossTimer) / 60);
      const bSecs = Math.floor(Math.max(0, bossTimer) % 60);
      bossEl.textContent = `BOSS: ${String(bMins).padStart(2, '0')}:${String(bSecs).padStart(2, '0')}`;
      bossEl.style.color = '#8a93a0';
    }

    // Кулдауны скиллов
    this._updateCooldown('lmb', hero.cooldowns.lmb, hero.data.abilities.lmb?.params?.cooldown || 0, hero.mana, hero.data.abilities.lmb?.params?.manaCost || 0);
    this._updateCooldown('rmb', hero.cooldowns.rmb, hero.data.abilities.rmb?.params?.cooldown || 0, hero.mana, hero.data.abilities.rmb?.params?.manaCost || 0);
    this._updateCooldown('q', hero.cooldowns.q, hero.data.abilities.q?.params?.cooldown || 0, hero.mana, hero.data.abilities.q?.params?.manaCost || 0);
    this._updateCooldown('e', hero.cooldowns.e, hero.data.abilities.e?.params?.cooldown || 0, hero.mana, hero.data.abilities.e?.params?.manaCost || 0);
    this._updateCooldown('f', hero.cooldowns.f, hero.data.abilities.f?.params?.cooldown || 0, hero.mana, hero.data.abilities.f?.params?.manaCost || 0);
  }

  _updateCooldown(slot, cd, maxCd, mana, manaCost) {
    const el = this.root.querySelector(`#skill-${slot}`);
    if (!el) return;

    const mask = el.querySelector('.skill-cd-mask');
    const text = el.querySelector('.skill-cd-text');

    // Кулдаун
    if (cd > 0) {
      const pct = (cd / maxCd) * 100;
      mask.style.height = `${pct}%`;
      text.textContent = cd >= 1 ? Math.ceil(cd) : cd.toFixed(1);
    } else {
      mask.style.height = '0%';
      text.textContent = '';
    }

    // Нехватка маны
    if (mana < manaCost) {
      el.classList.add('no-mana');
    } else {
      el.classList.remove('no-mana');
    }
  }

  toggleDebug() {
    this._debugVisible = !this._debugVisible;
    const hudDebug = document.getElementById('hud-debug');
    if (hudDebug) {
      hudDebug.style.display = this._debugVisible ? 'block' : 'none';
    }
  }
}
