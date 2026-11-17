import {abilityIcon} from './Icons.js';
import { LoadoutScreen } from './LoadoutScreen.js';
import { Loadout } from '../systems/Loadout.js';
import {ClientSave} from '../systems/ClientSave.js';
import { ClientProfile } from '../systems/ClientProfile.js';
export class MainMenu {
  constructor(audio) {
    this.audio = audio;
    this.heroes = [];
    this.selectedIndex = 0;
    this.root = document.getElementById('main-menu');
    this.onHeroChange = null;
  }

  setLoading(loading) {
    this.root.setAttribute('aria-busy', String(loading));
    for (const id of ['mm-btn-play','mm-btn-training']) {
      const button=this.root.querySelector('#'+id);if(button)button.disabled=loading;
    }
    this.root.querySelector('#mm-loading')?.classList.toggle('hidden',!loading);
  }

  show(heroes, onHeroChange) {
    return new Promise(resolve => {
      this.heroes = heroes || [];
      this.onHeroChange = onHeroChange;
      
      this._renderCarousel();
      this.root.classList.remove('hidden');
      this.root.style.display='flex';
      this._wireTabs();
      this._selectHero(0);
      
      // Жёсткий форс видимости (на случай если CSS не прогрузился)
      this.root.classList.remove('hidden');
      this.root.style.display = 'flex'; 
      this.root.style.opacity = '1';
      this.root.style.visibility = 'visible';

      const playBtn = this.root.querySelector('#mm-btn-play');
      let trainingBtn=this.root.querySelector('#mm-btn-training');if(!trainingBtn){trainingBtn=document.createElement('button');trainingBtn.id='mm-btn-training';trainingBtn.textContent='ОБУЧЕНИЕ · STRIKER';playBtn.before(trainingBtn);}
      trainingBtn.onclick=()=>{this.training=true;this.root.classList.add('hidden');this.root.style.display='none';resolve('striker');};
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

  _wireTabs() {
    const tabs=this.root.querySelectorAll('.mm-tab');tabs[1].textContent='ИНСТРУКТАЖ';tabs[2].textContent='КАТАЛОГ';tabs[4].textContent='СНАРЯЖЕНИЕ';
    document.getElementById('mm-catalog-count').textContent=Loadout.catalog.items.length;
    document.getElementById('mm-presets-count').textContent=Loadout.catalog.presets.length;
    const names=['group','missions','shop','arsenal','crafting','loadouts','profile'];
    this.root.querySelectorAll('.mm-tab').forEach((tab,index)=>{tab.setAttribute('role','button');tab.tabIndex=0;tab.dataset.page=names[index];const run=()=>this._openPage(names[index]);tab.onclick=run;tab.onkeydown=e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();run();}};});
  }

  async _openPage(page) {
    this.audio?.playUIClick();const hero=this.heroes[this.selectedIndex];
    if(page==='arsenal')return;
    if(page==='loadouts'){await LoadoutScreen.show(hero,{allowCancel:true,startLabel:'СОХРАНИТЬ НАБОР'});return;}
    if(page==='shop'||page==='crafting'){await LoadoutScreen.show(hero,{allowCancel:true,catalogOnly:true});return;}
    const esc=LoadoutScreen.esc,profile=ClientProfile.read(),root=document.getElementById('client-panel');
    let title,body;
    if(page==='group'){title='ЛОКАЛЬНАЯ ГРУППА';body='<p>Режим 5 × 5: вы и четыре союзных бота против пяти противников.</p><div class="client-roster">'+this.heroes.map(h=>'<div><b>'+esc(h.name)+'</b><span>'+esc(h.role)+'</span></div>').join('')+'</div><p>Выберите стража в арсенале. Состав остальных участников формируется перед матчем.</p>';}
    if(page==='missions'){title='БОЕВОЙ ПРОТОКОЛ';body='<ol><li>Сопровождайте союзных дронов по одной из трёх линий.</li><li>Получайте общий командный опыт за уничтожение противников.</li><li>На уровнях 1 / 3 / 6 / 9 / 12 / 15 выбирайте модуль A–F из своего набора.</li><li>На шестом уровне открывается ультимейт на R.</li><li>Разрушайте турели и вражеский Нексус. Осадный конструкт появляется на третьей минуте; затем повторяется через три минуты после уничтожения. Прорвите обе башни одной линии, чтобы открыть Нексус.</li></ol><p>Операция ограничена двадцатью минутами. Это офлайн-матч; внешние задания и серверная экономика не подключены.</p>';}
    if(page==='profile'){title='ПРОФИЛЬ ОПЕРАТОРА';body='<div class="client-profile-stats"><div><b>'+profile.totalMatches+'</b><span>БОЁВ</span></div><div><b>'+profile.wins+'</b><span>ПОБЕД</span></div><div><b>3</b><span>НАБОРА</span></div></div><h3>ПОСЛЕДНИЕ ОПЕРАЦИИ</h3>'+(profile.history.length?'<div class="client-history">'+profile.history.map(m=>'<div><strong class="'+(m.win?'win':'loss')+'">'+(m.win===null?'НИЧЬЯ':m.win?'ПОБЕДА':'ПОРАЖЕНИЕ')+'</strong><span>'+esc(m.heroName)+'</span><span>'+m.kills+' / '+m.deaths+'</span><span>'+Math.floor(m.time/60)+':'+String(Math.floor(m.time%60)).padStart(2,'0')+'</span></div>').join('')+'</div>':'<p>Завершите первый бой, чтобы он появился в истории.</p>');}
    if(page==='profile')body+='<h3>РЕЗЕРВНАЯ КОПИЯ</h3><p>Скачайте копию профиля, наборов и настроек. При смене локального адреса запуска её можно загрузить обратно. Импорт заменит текущие локальные данные.</p><button id="save-export" class="lo-btn">СКАЧАТЬ КОПИЮ</button> <label class="lo-btn">ЗАГРУЗИТЬ И ЗАМЕНИТЬ<input id="save-import" type="file" accept=".json,application/json" hidden></label><p id="save-feedback" role="status"></p>';
    root.innerHTML='<section class="client-modal"><button class="client-close" aria-label="Закрыть">×</button><span class="tier-kicker">ASH VEIL / 3.6.0</span><h2>'+title+'</h2>'+body+'<button class="lo-btn lo-btn-primary client-back">В АРСЕНАЛ</button></section>';root.classList.remove('hidden');const close=()=>{root.classList.add('hidden');root.innerHTML='';window.removeEventListener('keydown',onKey);};const onKey=e=>{if(e.code==='Escape')close();};window.addEventListener('keydown',onKey);root.querySelector('.client-close').onclick=close;root.querySelector('.client-back').onclick=close;root.onclick=e=>{if(e.target===root)close();};
    const exportButton=root.querySelector('#save-export');if(exportButton)exportButton.onclick=()=>ClientSave.download();
    const importInput=root.querySelector('#save-import');if(importInput)importInput.onchange=async()=>{const feedback=root.querySelector('#save-feedback');try{const file=importInput.files[0];if(!file)return;if(file.size>1048576)throw Error('Файл слишком большой');ClientSave.import(await file.text());feedback.textContent='Копия загружена. Перезапустите игру, чтобы применить все настройки.';}catch(e){feedback.textContent='Не удалось загрузить копию: '+e.message;}};
  }

  _renderCarousel() {
    const carousel = this.root.querySelector('#mm-carousel');
    if (!carousel) return;
    carousel.innerHTML = '';
    
    this.heroes.forEach((hero, index) => {
      const card = document.createElement('div');
      card.className = 'mm-card';
      card.dataset.id=hero.id;
      
      const roleIcon = {
        fighter:'MELEE',ranger:'RIFLE',assassin:'BLADE',woodsman:'TOXIN',tank:'ARMOR',support:'MEDIC'
      }[hero.role] || '?';

      card.innerHTML = `
        <img class="mm-card-image" src="/assets/portraits/${hero.id}.webp" alt=""><div class="mm-card-role">${roleIcon}</div>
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
        <div class="mm-stat-row"><span>ЭНЕРГИЯ</span> <b>${stats.manaMax}</b></div>
      `;
    }

    const skillsList = this.root.querySelector('#mm-skills-list');
    if (skillsList) {
      skillsList.innerHTML = '';
      const ab = hero.abilities || {};
      if (ab.passive) skillsList.appendChild(this._buildSkillCard('P', ab.passive));
      if (ab.lmb) skillsList.appendChild(this._buildSkillCard('LMB', ab.lmb));
      if (ab.rmb) skillsList.appendChild(this._buildSkillCard('RMB', ab.rmb));
      if (ab.q) skillsList.appendChild(this._buildSkillCard('E', ab.q));
      if (ab.e) skillsList.appendChild(this._buildSkillCard('SPACE', ab.e));
      if (ab.f) skillsList.appendChild(this._buildSkillCard('R', ab.f));
    }

    if (this.onHeroChange) this.onHeroChange(hero);
  }

  _buildSkillCard(key, ab) {
    const el = document.createElement('div');
    el.className = 'mm-skill-card';
    el.innerHTML = `
      <div class="mm-skill-icon">${abilityIcon(ab)}<small>${key}</small></div>
      <div class="mm-skill-info">
        <div class="mm-skill-name">${ab.name || '—'}</div>
        <div class="mm-skill-desc">${ab.description || 'Нет описания'}</div>
      </div>
    `;
    return el;
  }
}
