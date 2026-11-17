export class MainMenu {
  constructor(audio) {
    this.audio = audio;
    this.heroes = [];
    this.selectedIndex = 0;
    this.root = document.getElementById('main-menu');
    this.onHeroChange = null;
  }

  show(heroes, onHeroChange) {
    return new Promise(resolve => {
      this.heroes = heroes || [];
      this.onHeroChange = onHeroChange;
      
      this._renderCarousel();
      this._selectHero(0);
      
      // Жёсткий форс видимости (на случай если CSS не прогрузился)
      this.root.classList.remove('hidden');
      this.root.style.display = 'flex'; 
      this.root.style.opacity = '1';
      this.root.style.visibility = 'visible';

      const playBtn = this.root.querySelector('#mm-btn-play');
      if (playBtn) {
        playBtn.onclick = () => {
          if (this.audio) this.audio.playUIClick();
          if (this.heroes.length === 0) {
            alert('Ошибка: список героев пуст. Проверьте консоль (F12).');
            return;
          }
          this.root.classList.add('hidden');
          this.root.style.display = 'none';
          resolve(this.heroes[this.selectedIndex].id);
        };
      }
    });
  }

  _renderCarousel() {
    const carousel = this.root.querySelector('#mm-carousel');
    if (!carousel) return;
    carousel.innerHTML = '';
    
    this.heroes.forEach((hero, index) => {
      const card = document.createElement('div');
      card.className = 'mm-card';
      
      const roleIcon = {
        fighter: '⚔️', ranger: '🎯', assassin: '🗡️', woodsman: '🌿', tank: '🛡️'
      }[hero.role] || '?';

      card.innerHTML = `
        <div class="mm-card-role">${roleIcon}</div>
        <div class="mm-card-name">${hero.name.split(' ')[0]}</div>
      `;
      
      card.onclick = () => {
        if (this.audio) this.audio.playUIClick();
        this._selectHero(index);
      };
      
      carousel.appendChild(card);
    });
  }

  _selectHero(index) {
    this.selectedIndex = index;
    const hero = this.heroes[index];

    if (!hero) {
      const nameEl = this.root.querySelector('#mm-hero-name');
      if (nameEl) nameEl.textContent = 'НЕТ ГЕРОЕВ';
      return;
    }

    this.root.querySelectorAll('.mm-card').forEach((c, i) => {
      c.classList.toggle('active', i === index);
    });

    const nameEl = this.root.querySelector('#mm-hero-name');
    if (nameEl) nameEl.textContent = hero.name;
    
    const roleEl = this.root.querySelector('#mm-hero-role');
    if (roleEl) roleEl.textContent = hero.role.toUpperCase();
    
    const loreEl = this.root.querySelector('#mm-hero-lore');
    if (loreEl) loreEl.textContent = hero.lore || 'Нет описания.';

    const statsGrid = this.root.querySelector('#mm-stats-grid');
    if (statsGrid && hero.stats) {
      const stats = hero.stats;
      statsGrid.innerHTML = `
        <div class="mm-stat-row"><span>ЗДОРОВЬЕ</span> <b>${stats.maxHp}</b></div>
        <div class="mm-stat-row"><span>УРОН</span> <b>${stats.attackDamage}</b></div>
        <div class="mm-stat-row"><span>БРОНЯ</span> <b>${stats.armor}</b></div>
        <div class="mm-stat-row"><span>СКОРОСТЬ</span> <b>${stats.moveSpeed}</b></div>
        <div class="mm-stat-row"><span>МАНА</span> <b>${stats.manaMax}</b></div>
      `;
    }

    const skillsList = this.root.querySelector('#mm-skills-list');
    if (skillsList) {
      skillsList.innerHTML = '';
      const ab = hero.abilities || {};
      if (ab.passive) skillsList.appendChild(this._buildSkillCard('P', ab.passive));
      if (ab.lmb) skillsList.appendChild(this._buildSkillCard('LMB', ab.lmb));
      if (ab.rmb) skillsList.appendChild(this._buildSkillCard('RMB', ab.rmb));
      if (ab.q) skillsList.appendChild(this._buildSkillCard('Q', ab.q));
      if (ab.e) skillsList.appendChild(this._buildSkillCard('E', ab.e));
      if (ab.f) skillsList.appendChild(this._buildSkillCard('F', ab.f));
    }

    if (this.onHeroChange) this.onHeroChange(hero);
  }

  _buildSkillCard(key, ab) {
    const el = document.createElement('div');
    el.className = 'mm-skill-card';
    el.innerHTML = `
      <div class="mm-skill-icon">${key}</div>
      <div class="mm-skill-info">
        <div class="mm-skill-name">${ab.name || '—'}</div>
        <div class="mm-skill-desc">${ab.description || 'Нет описания'}</div>
      </div>
    `;
    return el;
  }
}
