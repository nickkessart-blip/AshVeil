// Вкладка Meta: id, name, role, lore.

const ROLES = [
  { value: 'fighter', label: 'Боец' },
  { value: 'woodsman', label: 'Лесник' },
  { value: 'ranger', label: 'Стрелок' },
  { value: 'assassin', label: 'Убийца' },
  { value: 'tank', label: 'Танк' }
];

export class MetaEditor {
  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    this._build();
  }

  _build() {
    this.root.innerHTML =
      '<div class="section-title">Meta</div>' +
      '<div class="field"><label>ID</label>' +
      '<input id="meta-id" type="text" placeholder="kael" />' +
      '<div class="hint">строчные латинские, [a-z0-9_], без пробелов</div></div>' +
      '<div class="field"><label>Имя</label>' +
      '<input id="meta-name" type="text" placeholder="Каэль «Серый Волк»" /></div>' +
      '<div class="field"><label>Роль</label>' +
      '<select id="meta-role">' +
      ROLES.map(r => `<option value="${r.value}">${r.label}</option>`).join('') +
      '</select></div>' +
      '<div class="field"><label>Lore</label>' +
      '<textarea id="meta-lore" rows="5"></textarea></div>' +
      '<div class="field"><label>Портрет (путь)</label>' +
      '<input id="meta-portrait" type="text" placeholder="assets/portraits/kael.png" /></div>';

    const bind = (id, field) => {
      const el = document.getElementById(id);
      el.addEventListener('input', () => {
        this.onChange(field, el.value);
        if (field === 'id') this._validateId(el);
      });
      if (id === 'meta-role') {
        el.addEventListener('change', () => this.onChange(field, el.value));
      }
    };
    bind('meta-id', 'id');
    bind('meta-name', 'name');
    bind('meta-role', 'role');
    bind('meta-lore', 'lore');
    bind('meta-portrait', 'portrait');
  }

  _validateId(el) {
    const ok = /^[a-z][a-z0-9_]*$/.test(el.value);
    el.classList.toggle('invalid', !ok && el.value.length > 0);
  }

  render(hero) {
    document.getElementById('meta-id').value = hero.id || '';
    document.getElementById('meta-name').value = hero.name || '';
    document.getElementById('meta-role').value = hero.role || 'fighter';
    document.getElementById('meta-lore').value = hero.lore || '';
    document.getElementById('meta-portrait').value = hero.portrait || '';
    this._validateId(document.getElementById('meta-id'));
  }
}
