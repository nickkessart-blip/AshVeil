// Вкладка Talents: 5 тиров (3/6/9/12/15), по 3 таланта в каждом.
// Схема talentTier: minItems 3, maxItems 3 — то есть строго 3. Кнопки
// add/remove показываются только если структура повреждена (не 3), чтобы
// можно было восстановить. В норме — только редактирование.
//
// params таланта — object, но опционален (в talentTier требуется только
// id/name/description). Вводится JSON-строкой: при валидном JSON пишем
// объект, при невалидном — красная рамка, объект не трогаем, изменения
// не эмитятся. Пустая строка — params удаляется (не сохраняем {}).
//
// Редактор мутирует hero.talents по ссылке и вызывает onChange() без
// аргументов. main.js просто помечает dirty и планирует автосейв.

const TIER_KEYS = ['3', '6', '9', '12', '15'];
const TIER_SIZE = 3;

export class TalentsEditor {
  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    this.hero = null;
    this._buildEmpty();
  }

  _buildEmpty() {
    this.root.innerHTML =
      '<div class="section-title">Talents</div>' +
      '<div class="editor-hint">Выбери героя, чтобы редактировать таланты.</div>';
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
    title.textContent = 'Talents';
    this.root.appendChild(title);

    hero.talents = hero.talents || {};
    for (const k of TIER_KEYS) {
      if (!Array.isArray(hero.talents[k])) hero.talents[k] = [];
      this.root.appendChild(this._buildTier(k));
    }
  }

  _emit() {
    if (this.onChange) this.onChange();
  }

  _buildTier(tierKey) {
    const wrap = document.createElement('div');
    wrap.className = 'talent-tier';

    const head = document.createElement('div');
    head.className = 'talent-tier-head';
    const lbl = document.createElement('span');
    lbl.className = 'talent-tier-label';
    lbl.textContent = 'Уровень ' + tierKey;
    head.appendChild(lbl);

    const arr = this.hero.talents[tierKey];

    if (arr.length < TIER_SIZE) {
      const addBtn = document.createElement('button');
      addBtn.className = 'talent-mini-btn';
      addBtn.textContent = '+ талант';
      addBtn.addEventListener('click', () => {
        arr.push({ id: 'talent_' + tierKey + '_' + (arr.length + 1), name: 'Новый талант', description: '' });
        this._emit();
        this._build();
      });
      head.appendChild(addBtn);
    }
    wrap.appendChild(head);

    for (let i = 0; i < arr.length; i++) {
      wrap.appendChild(this._buildTalentCard(tierKey, arr, i));
    }
    return wrap;
  }

  _buildTalentCard(tierKey, arr, idx) {
    const card = document.createElement('div');
    card.className = 'talent-card';

    const head = document.createElement('div');
    head.className = 'talent-card-head';
    const num = document.createElement('span');
    num.className = 'talent-num';
    num.textContent = '#' + (idx + 1);
    head.appendChild(num);

    const delBtn = document.createElement('button');
    delBtn.className = 'talent-mini-btn danger';
    delBtn.textContent = '×';
    delBtn.title = 'Удалить (доступно, если талантов > ' + TIER_SIZE + ')';
    delBtn.disabled = arr.length <= TIER_SIZE;
    delBtn.addEventListener('click', () => {
      if (arr.length <= TIER_SIZE) return;
      arr.splice(idx, 1);
      this._emit();
      this._build();
    });
    head.appendChild(delBtn);
    card.appendChild(head);

    const t = arr[idx];

    card.appendChild(this._textField('ID', t.id || '', (v) => {
      t.id = v;
      this._emit();
    }));
    card.appendChild(this._textField('Имя', t.name || '', (v) => {
      t.name = v;
      this._emit();
    }));
    card.appendChild(this._textField('Описание', t.description || '', (v) => {
      t.description = v;
      this._emit();
    }, 'textarea'));

    card.appendChild(this._paramsField(t));

    return card;
  }

  _textField(label, value, onInput, kind) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = label;
    wrap.appendChild(lbl);

    let el;
    if (kind === 'textarea') {
      el = document.createElement('textarea');
      el.rows = 2;
      el.value = value;
    } else {
      el = document.createElement('input');
      el.type = 'text';
      el.value = value;
    }
    el.addEventListener('input', () => onInput(el.value));
    wrap.appendChild(el);
    return wrap;
  }

  _paramsField(talent) {
    const wrap = document.createElement('div');
    wrap.className = 'field';
    const lbl = document.createElement('label');
    lbl.textContent = 'params (JSON)';
    wrap.appendChild(lbl);

    const el = document.createElement('textarea');
    el.rows = 3;
    el.className = 'json-field';
    el.placeholder = '{ "bonus": 20 }';
    if (talent.params !== undefined && talent.params !== null) {
      try {
        el.value = JSON.stringify(talent.params, null, 2);
      } catch (e) {
        el.value = '';
      }
    }

    const hint = document.createElement('div');
    hint.className = 'hint json-hint';
    hint.textContent = talent.params !== undefined && talent.params !== null
      ? 'объект' : 'пусто';
    if (talent.params !== undefined && talent.params !== null) hint.style.color = '#4ad46b';

    el.addEventListener('input', () => {
      const raw = el.value.trim();
      if (raw === '') {
        delete talent.params;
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
        talent.params = parsed;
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
