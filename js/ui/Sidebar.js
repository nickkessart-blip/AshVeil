export class Sidebar {
  constructor({ onSelect, onOpenFolder, onSave }) {
    this.onSelect = onSelect;
    this.onOpenFolder = onOpenFolder;
    this.onSave = onSave;
    this.heroes = [];
    this.activeId = null;
    this.listEl = document.getElementById('hero-list');
    this._bind();
  }

  _bind() {
    document.getElementById('open-folder').addEventListener('click', () => this.onOpenFolder());
    const saveBtn = document.getElementById('save-hero');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => this.onSave && this.onSave());
    }
  }

  setHeroes(heroes) {
    this.heroes = heroes;
    this.listEl.innerHTML = '';
    for (const h of heroes) {
      const el = document.createElement('div');
      el.className = 'hero-item';
      el.dataset.id = h.id;
      el.innerHTML =
        '<div>' + (h.name || h.id) + '</div>' +
        '<div class="hi-id">' + h.id + '</div>';
      el.addEventListener('click', () => this.onSelect(h));
      this.listEl.appendChild(el);
    }
  }

  highlight(id) {
    this.activeId = id;
    this.listEl.querySelectorAll('.hero-item').forEach(el => {
      el.classList.toggle('active', el.dataset.id === id);
    });
  }
}
