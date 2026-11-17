export class VersionsPanel {
  constructor(root, { onRevert }) {
    this.root = root;
    this.onRevert = onRevert;
    this.heroId = null;
    this.versions = [];
    this._build();
  }

  _build() {
    this.root.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'sb-label';
    title.textContent = 'Версии (saves)';
    this.root.appendChild(title);

    this.statusEl = document.createElement('div');
    this.statusEl.className = 'sb-status';
    this.statusEl.textContent = 'папка не выбрана';
    this.root.appendChild(this.statusEl);

    this.listEl = document.createElement('div');
    this.listEl.className = 'version-list';
    this.root.appendChild(this.listEl);
  }

  setStatus(text, kind) {
    this.statusEl.textContent = text;
    this.statusEl.classList.remove('ok', 'pending', 'error');
    if (kind) this.statusEl.classList.add(kind);
  }

  setHero(heroId) {
    this.heroId = heroId;
    this.render();
  }

  setVersions(versions) {
    this.versions = versions;
    this.render();
  }

  render() {
    this.listEl.innerHTML = '';
    if (!this.heroId) return;
    if (this.versions.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'editor-hint';
      empty.style.fontSize = '10px';
      empty.textContent = 'нет сохранённых версий';
      this.listEl.appendChild(empty);
      return;
    }
    for (const v of this.versions) {
      const row = document.createElement('div');
      row.className = 'version-row';
      const label = document.createElement('span');
      label.className = 'version-label';
      label.textContent = this._fmtTs(v.ts);
      row.appendChild(label);
      const btn = document.createElement('button');
      btn.className = 'talent-mini-btn';
      btn.textContent = '⟲';
      btn.title = 'Откатить к этой версии';
      btn.addEventListener('click', () => {
        if (this.onRevert) this.onRevert(v);
      });
      row.appendChild(btn);
      this.listEl.appendChild(row);
    }
  }

  _fmtTs(ts) {
    if (!ts) return '?';
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
}
