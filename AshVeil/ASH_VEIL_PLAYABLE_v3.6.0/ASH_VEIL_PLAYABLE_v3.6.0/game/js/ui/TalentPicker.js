// HotS-стиль: модалка поверх игры. Игра не останавливается,
// движение (WASD) работает, способности блокируются в main.js,
// пока isOpen() === true.
// Очередь: если игрок получил несколько уровней разом (3 и 6),
// main.js открывает пикер за пикером по pendingTalentLevels.

import { isTalentImplemented } from '../systems/Talents.js';

export class TalentPicker {
  constructor(rootEl) {
    this.root = rootEl;
    this._open = false;
    this._onPick = null;
    this._buildShell();
  }

  isOpen() { return this._open; }

  _buildShell() {
    this.root.innerHTML =
      '<div class="tp-modal">' +
      '  <div class="tp-title" id="tp-title">Выбор таланта</div>' +
      '  <button class="tp-defer">ПОЗЖЕ · МАТЧ ПРОДОЛЖАЕТСЯ</button>' +
      '  <div class="tp-cards" id="tp-cards"></div>' +
      '</div>';
    this.titleEl = this.root.querySelector('#tp-title');
    this.cardsEl = this.root.querySelector('#tp-cards');
  }

  show(hero, level, onPick) {
    const talents = (hero.data.talents && hero.data.talents[String(level)]) || [];
    if (talents.length === 0) {
      // Нет талантов на этот уровень — колбэк сразу, чтобы очередь не залипла.
      onPick(null);
      return;
    }
    this._onPick = onPick;
    this.root.querySelector('.tp-defer').onclick=()=>{hero.deferChoices=true;this.hide();};
    this.titleEl.textContent = 'Уровень ' + level + ' — выбери талант';
    this.cardsEl.innerHTML = '';

    for (const t of talents) {
      const impl = (t.effects?.stats || isTalentImplemented(t.id));
      const card = document.createElement('div');
      card.className = 'tp-card';
      card.dataset.talentId = t.id;
      const tag = impl
        ? ''
        : '<div class="tp-tag">⚙ в разработке</div>';
      card.innerHTML =
        '<div class="tp-name">' + this._esc(t.name || t.id) + '</div>' +
        '<div class="tp-desc">' + this._esc(t.description || '') + '</div>' +
        tag;
      card.addEventListener('click', () => {
        const cb = this._onPick;
        this.hide();
        if (cb) cb(t);
      });
      this.cardsEl.appendChild(card);
    }

    this.root.classList.remove('hidden');
    this._open = true;
  }

  hide() {
    this.root.classList.add('hidden');
    this._open = false;
    this._onPick = null;
  }

  _esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}
