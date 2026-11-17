import { IOAdapter } from './core/IOAdapter.js';
import { SavesAdapter } from './core/SavesAdapter.js';
import { SchemaValidator } from './core/SchemaValidator.js';
import { History } from './core/History.js';
import { Preview3D } from './core/Preview3D.js';
import { Sidebar } from './ui/Sidebar.js';
import { Tabs } from './ui/Tabs.js';
import { VersionsPanel } from './ui/VersionsPanel.js';
import { MetaEditor } from './editors/MetaEditor.js';
import { StatsEditor } from './editors/StatsEditor.js';
import { AbilitiesEditor } from './editors/AbilitiesEditor.js';
import { TalentsEditor } from './editors/TalentsEditor.js';
import { SkinsEditor } from './editors/SkinsEditor.js';
import { SandboxScene } from './test/SandboxScene.js';
import heroSchema from '../../schema/hero.schema.json';

const HEROES_CHANGED_KEY = 'ashveil_heroes_changed';
const AUTOSAVE_DEBOUNCE_MS = 400;
const AUTOSAVE_PERIODIC_MS = 30000;

const app = {
  heroes: [],
  current: null,
  dirty: false,
  io: new IOAdapter(),
  saves: new SavesAdapter(),
  schema: null,
  history: new History(50),
  preview: new Preview3D(document.getElementById('viewport-canvas')),
  sidebar: null,
  tabs: null,
  versions: null,
  editors: {},
  sandbox: null,
  _saveTimer: null,
  _periodicTimer: null,
  _saving: false,
  _saveQueue: false
};

function toast(msg, isError = false) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.classList.remove('hidden');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add('hidden'), 2200);
}

function setSaveStatus(text, kind) {
  const el = document.getElementById('save-status');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('ok', 'pending', 'error');
  if (kind) el.classList.add(kind);
}

function updateSaveButton() {
  const btn = document.getElementById('save-hero');
  if (!btn) return;
  const canSave = !!app.current && app.io.hasFolder();
  btn.disabled = !canSave;
  btn.textContent = app.dirty ? '💾 Сохранить *' : '💾 Сохранить';
}

function updateUndoRedoButtons() {
  const undoBtn = document.getElementById('undo-btn');
  const redoBtn = document.getElementById('redo-btn');
  if (undoBtn) undoBtn.disabled = !app.history.canUndo();
  if (redoBtn) redoBtn.disabled = !app.history.canRedo();
}

function setDirty(v) {
  app.dirty = v;
  const item = document.querySelector('.hero-item.active');
  if (item && app.current) {
    const idSpan = item.querySelector('.hi-id');
    if (idSpan) idSpan.textContent = app.current.id + (v ? ' *' : '');
  }
  updateSaveButton();
  if (v) setSaveStatus('● изменения не сохранены', 'pending');
}

function scheduleSave() {
  if (!app.io.hasFolder() || !app.current) {
    updateSaveButton();
    return;
  }
  setSaveStatus('● сохраняется…', 'pending');
  if (app._saveTimer) clearTimeout(app._saveTimer);
  app._saveTimer = setTimeout(() => {
    app._saveTimer = null;
    doSave();
  }, AUTOSAVE_DEBOUNCE_MS);
}

async function flushSave() {
  if (app._saveTimer) {
    clearTimeout(app._saveTimer);
    app._saveTimer = null;
  }
  await doSave();
}

async function doSave() {
  if (!app.current || !app.io.hasFolder()) {
    updateSaveButton();
    return;
  }

  if (app.schema) {
    const validator = new SchemaValidator(app.schema);
    const errors = validator.validate(app.current);
    if (errors.length > 0) {
      const first = errors[0];
      setSaveStatus('! валидация: ' + errors.length + ' ошибок', 'error');
      toast('Сохранение отклонено: ' + (first.path || '/') + ' — ' + first.message, true);
      console.warn('Schema errors for ' + (app.current.id || '?') + ':', errors);
      return;
    }
  }

  if (app._saving) {
    app._saveQueue = true;
    return;
  }
  app._saving = true;
  try {
    await app.io.writeHero(app.current.id + '.json', app.current);
    app._saving = false;
    app.dirty = false;
    const item = document.querySelector('.hero-item.active');
    if (item && app.current) {
      const idSpan = item.querySelector('.hi-id');
      if (idSpan) idSpan.textContent = app.current.id;
      item.dataset.id = app.current.id;
    }

    if (app.saves.hasFolder()) {
      try {
        await app.saves.writeVersion(app.current.id, app.current);
        await refreshVersions();
      } catch (e) {
        console.warn('saves write failed:', e);
      }
    }

    const t = new Date();
    const hh = String(t.getHours()).padStart(2, '0');
    const mm = String(t.getMinutes()).padStart(2, '0');
    const ss = String(t.getSeconds()).padStart(2, '0');
    setSaveStatus('✓ сохранено ' + hh + ':' + mm + ':' + ss, 'ok');
    updateSaveButton();
    try {
      localStorage.setItem(HEROES_CHANGED_KEY, String(Date.now()));
    } catch (e) { /* приватный режим — игнор */ }
    if (app._saveQueue) {
      app._saveQueue = false;
      doSave();
    }
  } catch (e) {
    app._saving = false;
    setSaveStatus('! ошибка: ' + (e.message || e), 'error');
    toast('Ошибка сохранения: ' + (e.message || e), true);
  }
}

async function refreshVersions() {
  if (!app.versions || !app.current) return;
  if (!app.saves.hasFolder()) {
    app.versions.setVersions([]);
    app.versions.setStatus('папка не выбрана', null);
    return;
  }
  try {
    const versions = await app.saves.listVersions(app.current.id);
    app.versions.setVersions(versions);
    app.versions.setStatus('✓ ' + versions.length + ' версий', 'ok');
  } catch (e) {
    app.versions.setStatus('! ' + (e.message || e), 'error');
  }
}

async function onRevert(version) {
  if (!app.current || !app.saves.hasFolder()) return;
  try {
    const data = await app.saves.readVersion(app.current.id, version.name);
    for (const k of Object.keys(app.current)) delete app.current[k];
    Object.assign(app.current, data);
    app.history.push(app.current);
    updateUndoRedoButtons();
    app.preview.rebuild(app.current);
    app.sidebar.highlight(app.current.id);
    app.editors.meta.render(app.current);
    app.editors.stats.render(app.current);
    app.editors.abilities.render(app.current);
    app.editors.talents.render(app.current);
    app.editors.skins.render(app.current);
    if (app.sandbox) app.sandbox.setHero(app.current);
    showTab(app.tabs.current);
    setDirty(true);
    scheduleSave();
    toast('⟲ откат: ' + version.name);
  } catch (e) {
    toast('Ошибка отката: ' + (e.message || e), true);
  }
}

function onFieldChange(field, value) {
  if (!app.current) return;
  app.current[field] = value;
  app.history.push(app.current);
  updateUndoRedoButtons();
  setDirty(true);
  app.preview.rebuild(app.current);
  scheduleSave();
}

function onStatChange(field, value) {
  if (!app.current) return;
  app.current.stats = app.current.stats || {};
  app.current.stats[field] = value;
  app.history.push(app.current);
  updateUndoRedoButtons();
  setDirty(true);
  app.preview.rebuild(app.current);
  scheduleSave();
}

function onAbilityChange(slotKey, ability) {
  if (!app.current) return;
  app.current.abilities = app.current.abilities || {};
  app.current.abilities[slotKey] = ability;
  app.history.push(app.current);
  updateUndoRedoButtons();
  setDirty(true);
  scheduleSave();
  if (app.sandbox) app.sandbox.setHero(app.current);
}

function onTalentsChange() {
  if (!app.current) return;
  app.history.push(app.current);
  updateUndoRedoButtons();
  setDirty(true);
  scheduleSave();
}

function onSkinsChange() {
  if (!app.current) return;
  app.history.push(app.current);
  updateUndoRedoButtons();
  setDirty(true);
  scheduleSave();
}

function applyHistoryState(state) {
  if (!state || !app.current) return;
  for (const k of Object.keys(app.current)) delete app.current[k];
  Object.assign(app.current, state);
  app.preview.rebuild(app.current);
  app.sidebar.highlight(app.current.id);
  app.editors.meta.render(app.current);
  app.editors.stats.render(app.current);
  app.editors.abilities.render(app.current);
  app.editors.talents.render(app.current);
  app.editors.skins.render(app.current);
  if (app.sandbox) app.sandbox.setHero(app.current);
  showTab(app.tabs.current);
  setDirty(true);
  updateUndoRedoButtons();
  scheduleSave();
}

function doUndo() {
  const state = app.history.undo();
  if (!state) return;
  applyHistoryState(state);
  toast('↶ Undo');
}

function doRedo() {
  const state = app.history.redo();
  if (!state) return;
  applyHistoryState(state);
  toast('↷ Redo');
}

async function selectHero(heroData) {
  if (app.current === heroData) return;
  if (app.dirty && app.current) {
    await flushSave();
  }
  app.current = heroData;
  app.history.reset(heroData);
  updateUndoRedoButtons();
  setDirty(false);
  app.preview.rebuild(heroData);
  app.sidebar.highlight(heroData.id);
  app.editors.meta.render(heroData);
  app.editors.stats.render(heroData);
  app.editors.abilities.render(heroData);
  app.editors.talents.render(heroData);
  app.editors.skins.render(heroData);
  if (app.sandbox) app.sandbox.setHero(heroData);
  if (app.versions) {
    app.versions.setHero(heroData.id);
    refreshVersions();
  }
  showTab(app.tabs.current);
  updateSaveButton();
  setSaveStatus('—', null);
}

function showTab(name) {
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === name && !t.disabled);
  });

  const hasHero = !!app.current;
  document.getElementById('editor-empty').classList.toggle('hidden', hasHero);
  document.getElementById('editor-meta').classList.toggle('hidden', !(name === 'meta' && hasHero));
  document.getElementById('editor-stats').classList.toggle('hidden', !(name === 'stats' && hasHero));
  document.getElementById('editor-abilities').classList.toggle('hidden', !(name === 'abilities' && hasHero));
  document.getElementById('editor-talents').classList.toggle('hidden', !(name === 'talents' && hasHero));
  document.getElementById('editor-skins').classList.toggle('hidden', !(name === 'skins' && hasHero));
  document.getElementById('editor-test').classList.toggle('hidden', !(name === 'test' && hasHero));

  if (name === 'abilities' && hasHero && app.editors.abilities) {
    app.editors.abilities.render(app.current);
  }
  if (name === 'talents' && hasHero && app.editors.talents) {
    app.editors.talents.render(app.current);
  }
  if (name === 'skins' && hasHero && app.editors.skins) {
    app.editors.skins.render(app.current);
  }
  if (name === 'test' && hasHero) {
    if (!app.sandbox) {
      app.sandbox = new SandboxScene(document.getElementById('editor-test'));
    }
    app.sandbox.setHero(app.current);
  }
}

async function openFolder() {
  try {
    await app.io.pickFolder();
    const heroFiles = await app.io.listHeroFiles();
    if (heroFiles.length === 0) {
      toast('В папке нет .json героев', true);
      return;
    }
    app.heroes = [];
    for (const name of heroFiles) {
      try {
        const data = await app.io.readHero(name);
        app.heroes.push(data);
      } catch (e) {
        console.warn('Skip ' + name, e);
      }
    }
    app.sidebar.setHeroes(app.heroes);
    document.getElementById('folder-status').textContent = app.io.folderName;
    document.getElementById('folder-status').style.color = '#4ad46b';
    toast('Загружено героев: ' + app.heroes.length);
    updateSaveButton();
    if (app.heroes.length > 0) await selectHero(app.heroes[0]);
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    toast('Ошибка: ' + (e.message || e), true);
  }
}

async function openSavesFolder() {
  try {
    await app.saves.pickFolder();
    document.getElementById('saves-status').textContent = app.saves.folderName;
    document.getElementById('saves-status').style.color = '#4ad46b';
    await refreshVersions();
    toast('Папка saves: ' + app.saves.folderName);
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    toast('Ошибка: ' + (e.message || e), true);
  }
}

async function manualSave() {
  if (!app.current) { toast('Нет выбранного героя', true); return; }
  if (!app.io.hasFolder()) { toast('Сначала открой папку heroes', true); return; }
  if (!app.dirty) {
    toast('Нечего сохранять — изменений нет');
    return;
  }
  await flushSave();
  if (!app.dirty) toast('Сохранено: ' + app.current.id + '.json');
}

function startPeriodicFlush() {
  if (app._periodicTimer) clearInterval(app._periodicTimer);
  app._periodicTimer = setInterval(() => {
    if (app.dirty && app.current && app.io.hasFolder()) {
      flushSave();
    }
  }, AUTOSAVE_PERIODIC_MS);
}

function init() {
  if (!app.io.isSupported()) {
    document.getElementById('folder-status').textContent =
      'File System Access API не поддерживается. Используй Chrome/Edge/Opera.';
    document.getElementById('folder-status').style.color = '#a03030';
    document.getElementById('open-folder').disabled = true;
    document.getElementById('open-saves').disabled = true;
  }

  app.schema = heroSchema;
  console.log('[schema] loaded (bundled)');

  app.sidebar = new Sidebar({
    onSelect: (data) => selectHero(data),
    onOpenFolder: openFolder,
    onSave: manualSave
  });

  app.tabs = new Tabs({ onSwitch: showTab });

  app.versions = new VersionsPanel(
    document.getElementById('versions-panel'),
    { onRevert }
  );

  app.editors.meta = new MetaEditor(
    document.getElementById('editor-meta'),
    onFieldChange
  );
  app.editors.stats = new StatsEditor(
    document.getElementById('editor-stats'),
    onStatChange
  );
  app.editors.abilities = new AbilitiesEditor(
    document.getElementById('editor-abilities'),
    onAbilityChange
  );
  app.editors.talents = new TalentsEditor(
    document.getElementById('editor-talents'),
    onTalentsChange
  );
  app.editors.skins = new SkinsEditor(
    document.getElementById('editor-skins'),
    onSkinsChange
  );

  document.getElementById('open-folder').addEventListener('click', openFolder);
  document.getElementById('open-saves').addEventListener('click', openSavesFolder);
  document.getElementById('undo-btn').addEventListener('click', doUndo);
  document.getElementById('redo-btn').addEventListener('click', doRedo);

  window.addEventListener('beforeunload', (e) => {
    if (app.dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app.dirty && app.current && app.io.hasFolder()) {
      flushSave();
    }
  });

  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    const inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      manualSave();
      return;
    }

    if (inField) return;

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      doUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (
      e.key === 'y' || e.key === 'Y' ||
      (e.shiftKey && (e.key === 'z' || e.key === 'Z'))
    )) {
      e.preventDefault();
      doRedo();
      return;
    }
  });

  showTab('meta');
  updateSaveButton();
  updateUndoRedoButtons();
  setSaveStatus('—', null);
  startPeriodicFlush();
}

init();
