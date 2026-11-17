// Модалка выбора лоадаута до матча.
// Показывается до engine.start(). Резолвит промис массивом выбранных id.
// Не блокирует управление — движок ещё не запущен, любой ввод игнорируется.

import { Loadout } from '../systems/Loadout.js';
import { LOADOUT } from '../config.js';

export class LoadoutScreen {
  static show(hero) {
    return new Promise(resolve => {
      const root = document.getElementById('loadout-screen');
      if (!root) { resolve([]); return; }

      const perks = Loadout.getPerks();
      const saved = Loadout.loadSelected();
      const selected = new Set(saved);
      const maxSlots = LOADOUT.slots;

      root.innerHTML =
        '<div class="lo-modal">' +
        '  <div class="lo-header">' +
        '    <div class="lo-title">Лоадаут — выбери до ' + maxSlots + ' перков</div>' +
        '    <div class="lo-hero">' + LoadoutScreen._esc(hero.name || hero.id || '') + '</div>' +
        '  </div>' +
        '  <div class="lo-counter" id="lo-counter">Выбрано 0 / ' + maxSlots + '</div>' +
        '  <div class="lo-grid" id="lo-grid"></div>' +
        '  <div class="lo-actions">' +
        '    <button class="lo-btn lo-btn-ghost" id="lo-clear">Сбросить</button>' +
        '    <button class="lo-btn lo-btn-primary" id="lo-fight">В бой</button>' +
        '  </div>' +
        '</div>';

      const grid = root.querySelector('#lo-grid');
      const counter = root.querySelector('#lo-counter');
      const clearBtn = root.querySelector('#lo-clear');
      const fightBtn = root.querySelector('#lo-fight');

      const update = () => {
        counter.textContent = 'Выбрано ' + selected.size + ' / ' + maxSlots;
        counter.classList.toggle('lo-counter-full', selected.size >= maxSlots);
        grid.querySelectorAll('.lo-card').forEach(card => {
          card.classList.toggle('selected', selected.has(card.dataset.id));
        });
      };

      for (const p of perks) {
        const card = document.createElement('div');
        card.className = 'lo-card';
        card.dataset.id = p.id;
        card.innerHTML =
          '<div class="lo-name">' + LoadoutScreen._esc(p.name || p.id) + '</div>' +
          '<div class="lo-desc">' + LoadoutScreen._esc(p.description || '') + '</div>';
        card.addEventListener('click', () => {
          if (selected.has(p.id)) {
            selected.delete(p.id);
          } else {
            if (selected.size >= maxSlots) return;
            selected.add(p.id);
          }
          update();
        });
        grid.appendChild(card);
      }

      clearBtn.addEventListener('click', () => {
        selected.clear();
        update();
      });

      fightBtn.addEventListener('click', () => {
        root.classList.add('hidden');
        root.innerHTML = '';
        resolve([...selected]);
      });

      root.classList.remove('hidden');
      update();
    });
  }

  static _esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
