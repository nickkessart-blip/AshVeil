// Вкладка Skins: массив скинов героя.
// Схема skin: { id, name, rarity (enum), model?, vfxOverrides?, sfx? }.
// minItems: 1 — последний скин удалить нельзя (кнопка disabled).
// vfxOverrides — object, редактируется JSON-textarea с try/catch.
// model/sfx — пути строками; пустые значения удаляют поле из скина.
//
// Редактор мутирует hero.skins по ссылке и вызывает onChange() без
// аргументов. main.js помечает dirty и планирует автосейв.

const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];

export class SkinsEditor {
  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    this.hero = null;
    this._buildEmpty();
  }

  _buildEmpty() {
    this.root.innerHTML =
      '<div class="section-title">Skins</div>' +
      '<div class="editor-hint">Выбери героя, чтобы редактировать скины.</div>';
  }

  render(hero) {
    this.hero = hero;
    this._build();
  }

  _build() {
    const hero = this.hero;
    if (!hero) { this._buildEmpty(); return; }

    this.root.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'section-title';
    title.textContent = 'Skins';
    this.root.appendChild(title);

    hero.skins = Array.isArray(hero.skins) ? hero.skins : [];

    for (let i = 0; i < hero.skins.length; i++) {
      this.root.appendChild(this._buildSkinCard(i));
    }

    const addBtn = document.createElement('button');
    addBtn.className = 'sb-btn';
    addBtn.style.width = '100%';
    addBtn.textContent = '+ Добавить скин';
    addBtn.addEventListener('click', () => {
      hero.skins.push({
        id: 'skin_' + (hero.skins.length + 1),
        name: 'Новый скин',
        rarity: 'common'
      });
      this._emit();
      this._build();
    });
    this.root.appendChild(addBtn);
  }

  _emit() {
    if (this.onChange) this.onChange();
  }

  _buildSkinCard(idx) {
    const hero = this.hero;
    const skin = hero.skins[idx];
    const card = document.createElement('div');
    card.className = 'skin-card';

    const head = document.createElement('div');
    head.className = 'skin-card-head';
    const num = document.createElement('span');
    num.className = 'talent-num';
    num.textContent = '#' + (idx + 1);
    head.appendChild(num);

    const delBtn = document.createElement('button');
    delBtn.className = 'talent-mini-btn danger';
    delBtn.textContent = '×';
    delBtn.title = 'Удалить (нельзя удалить последний скин)';
    delBtn.disabled = hero.skins.length <= 1;
    delBtn.addEventListener('click', () => {
      if (hero.skins.length <= 1) return;
      hero.skins.splice(idx, 1);
      this._emit();
      this._build();
    });
    head.appendChild(delBtn);
    card.appendChild(head);

    card.appendChild(this._textField('ID', skin.id || '', (v) => {
      skin.id = v;
      this._emit();
    }));

    card.appendChild(this._textField('Имя', skin.name || '', (v) => {
      skin.name = v;
      this._emit();
    }));

    const rarityWrap = document.createElement('div');
    rarityWrap.className = 'field';
    const rarityLbl = document.createElement('label');
    rarityLbl.textContent = 'Редкость';
    rarityWrap.appendChild(rarityLbl);
    const raritySel = document.createElement('select');
    for (const r of RARITIES) {
      const opt = document.createElement('option');
      opt.value = r;
      opt.textContent = r;
      raritySel.appendChild(opt);
    }
    raritySel.value = RARITIES.includes(skin.rarity) ? skin.rarity : 'common';
    raritySel.addEventListener('change', () => {
      skin.rarity = raritySel.value;
      this._emit();
    });
    rarityWrap.appendChild(raritySel);
    card.appendChild(rarityWrap);

    card.appendChild(this._optionalTextField('Модель (путь)', skin.model, (v) => {
      if (v === '') delete skin.model;
      else skin.model = v;
      this._emit();
    }));

    card.appendChild(this._optionalTextField('Звук (путь)', skin.sfx, (v) => {
      if (v === '') delete skin.sfx;
      else skin.sfx = v;
      this._emit();
    }));

    card.appendChild(this._vfxOverridesField(skin));

    return card;
  }

  _textField(label, value, onInput) {
    return this._optionalTextField(label, value, onInput, false);
  }

  _optionalTextField(label, value, onInput, allowEmpty) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    wrap.appendChild(lbl);

    const el = document.createElement('input');
    el.type = 'text';
    el.value = value === undefined || value === null ? '' : String(value);
    el.addEventListener('input', () => onInput(el.value));
    wrap.appendChild(el);
    return wrap;
  }

  _vfxOverridesField(skin) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = 'vfxOverrides (JSON)';
    wrap.appendChild(lbl);

    const el = document.createElement('textarea');
    el.rows = 3;
    el.className = 'json-field';
    el.placeholder = '{ "flash": "red", "arc": "gold" }';
    if (skin.vfxOverrides !== undefined && skin.vfxOverrides !== null) {
      try {
        el.value = JSON.stringify(skin.vfxOverrides, null, 2);
      } catch (e) {
        el.value = '';
      }
    }

    const hint = document.createElement('div');
    hint.className = 'hint json-hint';
    hint.textContent = skin.vfxOverrides !== undefined && skin.vfxOverrides !== null
      ? 'объект' : 'пусто';
    if (skin.vfxOverrides !== undefined && skin.vfxOverrides !== null) hint.style.color = '#4ad46b';

    el.addEventListener('input', () => {
      const raw = el.value.trim();
      if (raw === '') {
        delete skin.vfxOverrides;
        el.classList.remove('invalid');
        hint.textContent = 'пусто';
        hint.style.color = '#555b66';
        this._emit();
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('not an object');
        }
        skin.vfxOverrides = parsed;
        el.classList.remove('invalid');
        hint.textContent = 'объект ✓';
        hint.style.color = '#4ad46b';
        this._emit();
      } catch (e) {
        el.classList.add('invalid');
        hint.textContent = 'невалидный JSON: ' + (e.message || e);
        hint.style.color = '#e04040';
      }
    });

    wrap.appendChild(el);
    wrap.appendChild(hint);
    return wrap;
  }
}
