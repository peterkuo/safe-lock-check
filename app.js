'use strict';

const SCHEMA_VERSION = 1;
const MIN_ITEMS = 3;
const MAX_ITEMS = 5;
const MAX_PHOTO_PX = 800;
const JUST_NOW_MS = 10 * 60 * 1000;
const DEFAULT_SLOTS = ['defaultItem1', 'defaultItem2', 'defaultItem3', 'defaultItem4'];

function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatClock(ts) {
  const date = new Date(ts);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function createDefaultItems() {
  return DEFAULT_SLOTS.map((defaultKey, index) => ({
    id: `item-${index + 1}`,
    defaultKey,
    customLabel: null,
    checked: false,
    checkedAt: null
  }));
}

function createFreshState(now = Date.now()) {
  return {
    schemaVersion: SCHEMA_VERSION,
    dateKey: localDateKey(new Date(now)),
    items: createDefaultItems()
  };
}

function sanitizeLabel(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, 24);
  return trimmed || null;
}

function restoreState(raw, now = Date.now()) {
  const today = localDateKey(new Date(now));
  if (!raw || typeof raw !== 'string') return createFreshState(now);
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return createFreshState(now);
    if (parsed.schemaVersion !== undefined && parsed.schemaVersion !== SCHEMA_VERSION) {
      return createFreshState(now);
    }
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    if (rawItems.length < MIN_ITEMS || rawItems.length > MAX_ITEMS) {
      return createFreshState(now);
    }
    const sameDay = parsed.dateKey === today;
    const seenIds = new Set();
    const items = [];
    for (let i = 0; i < rawItems.length; i++) {
      const entry = rawItems[i];
      if (!entry || typeof entry !== 'object') return createFreshState(now);
      const id = typeof entry.id === 'string' && /^[A-Za-z0-9_-]{1,32}$/.test(entry.id) && !seenIds.has(entry.id)
        ? entry.id
        : `item-${i + 1}`;
      seenIds.add(id);
      const defaultKey = typeof entry.defaultKey === 'string' && /^defaultItem[1-5]$/.test(entry.defaultKey)
        ? entry.defaultKey
        : null;
      const customLabel = sanitizeLabel(entry.customLabel);
      if (!defaultKey && !customLabel) {
        return createFreshState(now);
      }
      const checked = sameDay && Boolean(entry.checked);
      const checkedAt = checked && Number.isSafeInteger(entry.checkedAt) && entry.checkedAt > 0
        ? entry.checkedAt
        : null;
      items.push({
        id,
        defaultKey,
        customLabel,
        checked: Boolean(checked && checkedAt !== null),
        checkedAt
      });
    }
    return { schemaVersion: SCHEMA_VERSION, dateKey: today, items };
  } catch {
    return createFreshState(now);
  }
}

function reconcileDay(state, now = Date.now()) {
  const today = localDateKey(new Date(now));
  if (state.dateKey === today) return { state, rolledOver: false };
  return {
    rolledOver: true,
    state: {
      schemaVersion: SCHEMA_VERSION,
      dateKey: today,
      items: state.items.map(item => ({
        ...item,
        checked: false,
        checkedAt: null
      }))
    }
  };
}

function toggleItem(state, id, now = Date.now()) {
  const today = localDateKey(new Date(now));
  const items = state.items.map(item => {
    if (item.id !== id) return item;
    if (item.checked) return { ...item, checked: false, checkedAt: null };
    return { ...item, checked: true, checkedAt: now };
  });
  return { schemaVersion: SCHEMA_VERSION, dateKey: today, items };
}

function markItemChecked(state, id, now = Date.now()) {
  const today = localDateKey(new Date(now));
  const items = state.items.map(item => {
    if (item.id !== id) return item;
    return { ...item, checked: true, checkedAt: now };
  });
  return { schemaVersion: SCHEMA_VERSION, dateKey: today, items };
}

function resetAllChecks(state, now = Date.now()) {
  const today = localDateKey(new Date(now));
  return {
    schemaVersion: SCHEMA_VERSION,
    dateKey: today,
    items: state.items.map(item => ({ ...item, checked: false, checkedAt: null }))
  };
}

function addChecklistItem(state, fallbackLabel) {
  if (state.items.length >= MAX_ITEMS) return state;
  const usedIds = new Set(state.items.map(item => item.id));
  let n = 1;
  while (usedIds.has(`item-${n}`)) n++;
  const nextId = `item-${n}`;
  const hasDefault5 = state.items.some(item => item.defaultKey === 'defaultItem5');
  const newItem = hasDefault5
    ? { id: nextId, defaultKey: null, customLabel: sanitizeLabel(fallbackLabel) || 'Check', checked: false, checkedAt: null }
    : { id: nextId, defaultKey: 'defaultItem5', customLabel: null, checked: false, checkedAt: null };
  return { ...state, items: [...state.items, newItem] };
}

function removeChecklistItem(state, id) {
  if (state.items.length <= MIN_ITEMS) return state;
  const items = state.items.filter(item => item.id !== id);
  if (items.length === state.items.length) return state;
  return { ...state, items };
}

function updateChecklistItemLabel(state, id, label) {
  const cleaned = sanitizeLabel(label);
  const items = state.items.map(item => {
    if (item.id !== id) return item;
    if (!cleaned && item.defaultKey) return { ...item, customLabel: null };
    return { ...item, customLabel: cleaned || item.customLabel };
  });
  return { ...state, items };
}

function resolveItemTitle(item, t) {
  if (item.customLabel) return item.customLabel;
  if (item.defaultKey && t[item.defaultKey]) return t[item.defaultKey];
  return item.id;
}

function formatConfirmedText(checkedAt, t, now = Date.now()) {
  const time = formatClock(checkedAt);
  const tpl = now - checkedAt < JUST_NOW_MS ? t.justConfirmed : t.todayConfirmed;
  return tpl.replace('{time}', time);
}

function formatPhotoMetaText(takenAt, t, now = Date.now()) {
  const time = formatClock(takenAt);
  const tpl = now - takenAt < JUST_NOW_MS ? t.photoTakenJust : t.photoTakenToday;
  return tpl.replace('{time}', time);
}

if (typeof module !== 'undefined') {
  module.exports = {
    SCHEMA_VERSION,
    MIN_ITEMS,
    MAX_ITEMS,
    MAX_PHOTO_PX,
    localDateKey,
    formatClock,
    createDefaultItems,
    createFreshState,
    restoreState,
    reconcileDay,
    toggleItem,
    markItemChecked,
    resetAllChecks,
    addChecklistItem,
    removeChecklistItem,
    updateChecklistItemLabel,
    resolveItemTitle,
    formatConfirmedText,
    formatPhotoMetaText
  };
}

function setRichText(node, text) {
  if (!text || !text.includes('**')) {
    node.textContent = text || '';
    return;
  }
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  const nodes = [];
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      nodes.push(strong);
    } else {
      nodes.push(document.createTextNode(part));
    }
  }
  node.replaceChildren(...nodes);
}

function createCheckSvg(isChecked) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('width', '32');
  svg.setAttribute('height', '32');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add(isChecked ? 'icon-checked' : 'icon-unchecked');

  const circle = document.createElementNS(ns, 'circle');
  circle.setAttribute('cx', '16');
  circle.setAttribute('cy', '16');
  circle.setAttribute('r', '13');
  circle.setAttribute('stroke', 'currentColor');
  circle.setAttribute('stroke-width', '2.5');
  svg.append(circle);

  if (isChecked) {
    const check = document.createElementNS(ns, 'path');
    check.setAttribute('d', 'M10.2 16.4 14.2 20.4 22.2 12');
    check.setAttribute('stroke', 'currentColor');
    check.setAttribute('stroke-width', '3');
    check.setAttribute('stroke-linecap', 'round');
    check.setAttribute('stroke-linejoin', 'round');
    svg.append(check);
  }
  return svg;
}

function createCameraSvg() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '26');
  svg.setAttribute('height', '26');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const body = document.createElementNS(ns, 'path');
  body.setAttribute('d', 'M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-2h4.6l1.2 2h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5Z');
  const lens = document.createElementNS(ns, 'circle');
  lens.setAttribute('cx', '12');
  lens.setAttribute('cy', '13');
  lens.setAttribute('r', '3.5');
  svg.append(body, lens);
  return svg;
}

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const suffix = location.protocol === 'file:' ? location.pathname : '';
  const langKey = 'safeLockCheck.language' + suffix;
  const stateKey = 'safeLockCheck.state.v1' + suffix;
  const DB_NAME = 'safe-lock-check-photos';
  const STORE_NAME = 'photos';

  const language = el('language');
  const helpDialog = el('helpDialog');
  const resetDialog = el('resetDialog');
  const photoDialog = el('photoDialog');
  const checklistEl = el('checklist');
  const todayDateEl = el('todayDate');
  const progressTextEl = el('progressText');
  const statusBarEl = document.querySelector('.status-bar');
  const resetAllBtn = el('resetAll');
  const cameraInput = el('cameraInput');
  const customItemsListEl = el('customItemsList');
  const addItemBtn = el('addItemBtn');
  const restoreDefaultsBtn = el('restoreDefaultsBtn');
  const errorBanner = el('errorBanner');
  const toast = el('toast');

  let toastTimer = 0;
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(langKey)); } catch {}

  let state = createFreshState();
  try { state = restoreState(localStorage.getItem(stateKey)); } catch {}

  let photos = new Map();
  let activePhotoItemId = null;
  let dbPromise = null;
  let idbSupported = typeof indexedDB !== 'undefined';

  function showToast(message, durationMs = 2200) {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = String(message ?? '');
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  function showErrorEscape(err) {
    const msg = typeof err === 'string' ? err : err?.message || '';
    if (!msg || msg === 'Script error.' || /ResizeObserver loop/i.test(msg)) return;
    if (!errorBanner) return;
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    errorBanner.hidden = false;
  }

  const prevOnError = window.onerror;
  window.onerror = (message, source, lineno, colno, error) => {
    if (typeof prevOnError === 'function') prevOnError(message, source, lineno, colno, error);
    if (source && location.protocol !== 'file:' && !source.startsWith(location.origin)) return false;
    showErrorEscape(error || message);
    return false;
  };
  window.addEventListener('error', event => {
    if (event.filename && location.protocol !== 'file:' && !event.filename.startsWith(location.origin)) return;
    if (event.error || event.message) showErrorEscape(event.error || event.message);
  });
  window.addEventListener('unhandledrejection', event => {
    if (event.reason) showErrorEscape(event.reason);
  });

  el('errorReload').onclick = () => location.assign(location.href);
  el('errorReset').onclick = async () => {
    try { localStorage.removeItem(stateKey); } catch {}
    try { localStorage.removeItem(langKey); } catch {}
    await clearAllPhotos();
    location.assign(location.href);
  };

  function saveState() {
    try {
      localStorage.setItem(stateKey, JSON.stringify(state));
    } catch {}
  }

  function openPhotosDB() {
    if (!idbSupported) return Promise.resolve(null);
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          idbSupported = false;
          resolve(null);
        };
      } catch {
        idbSupported = false;
        resolve(null);
      }
    });
    return dbPromise;
  }

  async function loadTodayPhotos(today) {
    const db = await openPhotosDB();
    if (!db) return;
    try {
      const records = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      const validIds = new Set(state.items.map(item => item.id));
      const staleIds = [];
      const fresh = new Map();
      for (const rec of records) {
        if (rec && rec.dateKey === today && validIds.has(rec.id) && typeof rec.dataUrl === 'string') {
          fresh.set(rec.id, rec);
        } else if (rec?.id) {
          staleIds.push(rec.id);
        }
      }
      photos = fresh;
      if (staleIds.length) {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const id of staleIds) store.delete(id);
      }
    } catch {}
  }

  async function savePhotoRecord(record) {
    photos.set(record.id, record);
    const db = await openPhotosDB();
    if (!db) return false;
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch {
      return false;
    }
  }

  async function deletePhotoRecord(id) {
    photos.delete(id);
    const db = await openPhotosDB();
    if (!db) return;
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  }

  async function clearAllPhotos() {
    photos.clear();
    const db = await openPhotosDB();
    if (!db) return;
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h) throw Error('Empty image');
          const scale = Math.min(1, MAX_PHOTO_PX / Math.max(w, h));
          const targetW = Math.max(1, Math.round(w * scale));
          const targetH = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) throw Error('Canvas unavailable');
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve(dataUrl);
        } catch (err) {
          reject(err);
        } finally {
          URL.revokeObjectURL(objectUrl);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(Error('Image load failed'));
      };
      img.setAttribute('src', objectUrl);
    });
  }

  function getLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function formatDisplayDate(code) {
    try {
      return new Intl.DateTimeFormat(code, {
        month: 'numeric',
        day: 'numeric',
        weekday: 'short'
      }).format(new Date());
    } catch {
      return state.dateKey;
    }
  }

  function renderChecklist() {
    const code = getLang();
    const t = messages[code];
    const now = Date.now();
    const total = state.items.length;
    const done = state.items.filter(item => item.checked).length;

    todayDateEl.textContent = formatDisplayDate(code);
    if (done === total && total > 0) {
      progressTextEl.textContent = t.allDoneLabel.replace('{total}', String(total));
      statusBarEl.classList.add('all-done');
    } else {
      progressTextEl.textContent = t.statusSummary
        .replace('{done}', String(done))
        .replace('{total}', String(total));
      statusBarEl.classList.remove('all-done');
    }

    resetAllBtn.disabled = done === 0 && photos.size === 0;

    const fragment = document.createDocumentFragment();
    for (const item of state.items) {
      const li = document.createElement('li');
      li.className = 'check-card' + (item.checked ? ' is-checked' : '');

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'check-btn';
      checkBtn.setAttribute('aria-pressed', item.checked ? 'true' : 'false');

      const iconWrap = document.createElement('span');
      iconWrap.className = 'check-icon';
      iconWrap.append(createCheckSvg(false), createCheckSvg(true));

      const textWrap = document.createElement('span');
      textWrap.className = 'check-text';

      const titleSpan = document.createElement('span');
      titleSpan.className = 'item-title';
      titleSpan.textContent = resolveItemTitle(item, t);

      const statusSpan = document.createElement('span');
      statusSpan.className = 'item-status';
      statusSpan.textContent = item.checked && item.checkedAt
        ? formatConfirmedText(item.checkedAt, t, now)
        : t.uncheckedHint;

      textWrap.append(titleSpan, statusSpan);
      checkBtn.append(iconWrap, textWrap);
      checkBtn.addEventListener('click', () => {
        checkAndHandleRollover();
        state = toggleItem(state, item.id, Date.now());
        saveState();
        renderChecklist();
      });

      const photoBtn = document.createElement('button');
      photoBtn.type = 'button';
      photoBtn.className = 'photo-btn';
      const photo = photos.get(item.id);
      if (photo) {
        photoBtn.classList.add('has-photo');
        const thumb = document.createElement('img');
        thumb.className = 'photo-thumb';
        thumb.alt = '';
        thumb.setAttribute('src', photo.dataUrl);
        const label = document.createElement('span');
        label.textContent = t.viewPhotoLabel;
        photoBtn.append(thumb, label);
        photoBtn.setAttribute('aria-label', `${resolveItemTitle(item, t)} — ${t.viewPhotoLabel}`);
      } else {
        const label = document.createElement('span');
        label.textContent = t.photoLabel;
        photoBtn.append(createCameraSvg(), label);
        photoBtn.setAttribute('aria-label', `${resolveItemTitle(item, t)} — ${t.photoLabel}`);
      }

      photoBtn.addEventListener('click', () => {
        checkAndHandleRollover();
        const currentPhoto = photos.get(item.id);
        if (currentPhoto) {
          openPhotoDialog(item, currentPhoto);
        } else {
          triggerCameraForItem(item.id);
        }
      });

      li.append(checkBtn, photoBtn);
      fragment.append(li);
    }
    checklistEl.replaceChildren(fragment);
  }

  function renderCustomItemsEditor() {
    const t = messages[getLang()];
    const fragment = document.createDocumentFragment();
    const canRemove = state.items.length > MIN_ITEMS;
    for (const item of state.items) {
      const row = document.createElement('div');
      row.className = 'custom-item-row';

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'custom-item-input';
      input.maxLength = 24;
      input.value = resolveItemTitle(item, t);
      input.placeholder = t.itemPlaceholder;
      input.setAttribute('aria-label', t.itemPlaceholder);
      input.addEventListener('change', () => {
        state = updateChecklistItemLabel(state, item.id, input.value);
        saveState();
        renderChecklist();
        renderCustomItemsEditor();
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'custom-remove-btn';
      removeBtn.textContent = '×';
      removeBtn.disabled = !canRemove;
      removeBtn.setAttribute('aria-label', t.removeItemLabel);
      removeBtn.addEventListener('click', () => {
        if (state.items.length <= MIN_ITEMS) return;
        state = removeChecklistItem(state, item.id);
        deletePhotoRecord(item.id);
        saveState();
        renderChecklist();
        renderCustomItemsEditor();
      });

      row.append(input, removeBtn);
      fragment.append(row);
    }
    customItemsListEl.replaceChildren(fragment);
    addItemBtn.disabled = state.items.length >= MAX_ITEMS;
  }

  function openPhotoDialog(item, photo) {
    const t = messages[getLang()];
    activePhotoItemId = item.id;
    const itemTitle = resolveItemTitle(item, t);
    el('photoTitle').textContent = itemTitle;
    el('photoMeta').textContent = formatPhotoMetaText(photo.takenAt, t, Date.now());
    const preview = el('photoPreview');
    preview.alt = itemTitle;
    preview.setAttribute('src', photo.dataUrl);
    photoDialog.showModal();
  }

  function triggerCameraForItem(itemId) {
    activePhotoItemId = itemId;
    cameraInput.value = '';
    cameraInput.click();
  }

  function checkAndHandleRollover(notifyIfRolled = true) {
    const { state: nextState, rolledOver } = reconcileDay(state, Date.now());
    if (!rolledOver) return false;
    state = nextState;
    saveState();
    clearAllPhotos();
    renderChecklist();
    if (notifyIfRolled) {
      showToast(messages[getLang()].midnightResetToast, 2600);
    }
    return true;
  }

  function translate() {
    const code = getLang();
    const t = messages[code];
    document.documentElement.lang = code;
    document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
    document.title = t.appTitle;
    language.options[0].textContent = t.auto;
    language.value = choice || 'auto';
    for (const id of ['language', 'help', 'close', 'photoClose']) {
      el(id).setAttribute('aria-label', t[id === 'photoClose' ? 'close' : id]);
    }
    el('moreApps').setAttribute('aria-label', t.moreAppsLabel);
    for (const node of document.querySelectorAll('[data-text]')) {
      setRichText(node, t[node.dataset.text]);
    }
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'safe-lock-check', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    renderChecklist();
    renderCustomItemsEditor();
  }

  el('version').textContent = RELEASE + ' · Beta';
  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    language.add(new Option(text.name, code));
  }

  language.onchange = () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(langKey, choice);
      else localStorage.removeItem(langKey);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  };

  el('help').onclick = () => {
    renderCustomItemsEditor();
    helpDialog.showModal();
  };

  el('share').onclick = async () => {
    const code = getLang();
    const t = messages[code];
    const url = 'https://peterkuo.github.io/safe-lock-check/' + (choice ? '?lang=' + encodeURIComponent(choice) : '');
    if (navigator.share) {
      try {
        await navigator.share({ title: t.appTitle, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        showToast(t.shareCopied);
        return;
      } catch {}
    }
    showToast(t.shareManual + ' ' + url, 3600);
  };

  addItemBtn.onclick = () => {
    const t = messages[getLang()];
    state = addChecklistItem(state, t.newItemDefault);
    saveState();
    renderChecklist();
    renderCustomItemsEditor();
  };

  restoreDefaultsBtn.onclick = () => {
    state = {
      schemaVersion: SCHEMA_VERSION,
      dateKey: localDateKey(new Date()),
      items: createDefaultItems()
    };
    saveState();
    clearAllPhotos();
    renderChecklist();
    renderCustomItemsEditor();
    showToast(messages[getLang()].defaultsRestoredToast);
  };

  resetAllBtn.onclick = () => {
    resetDialog.showModal();
  };

  el('resetCancel').onclick = () => {
    resetDialog.close();
  };

  el('resetConfirm').onclick = async () => {
    state = resetAllChecks(state, Date.now());
    saveState();
    await clearAllPhotos();
    resetDialog.close();
    renderChecklist();
    showToast(messages[getLang()].resetDoneToast);
  };

  el('retakePhoto').onclick = () => {
    if (!activePhotoItemId) return;
    photoDialog.close();
    triggerCameraForItem(activePhotoItemId);
  };

  el('deletePhoto').onclick = async () => {
    if (!activePhotoItemId) return;
    const targetId = activePhotoItemId;
    photoDialog.close();
    await deletePhotoRecord(targetId);
    renderChecklist();
    showToast(messages[getLang()].photoRemovedToast);
  };

  el('photoDone').onclick = () => {
    photoDialog.close();
  };

  cameraInput.addEventListener('change', async () => {
    const file = cameraInput.files?.[0];
    const targetId = activePhotoItemId;
    cameraInput.value = '';
    if (!file || !targetId) return;
    const t = messages[getLang()];
    try {
      const dataUrl = await compressImageFile(file);
      const now = Date.now();
      const today = localDateKey(new Date(now));
      await savePhotoRecord({ id: targetId, dataUrl, takenAt: now, dateKey: today });
      state = markItemChecked(state, targetId, now);
      saveState();
      renderChecklist();
      const item = state.items.find(entry => entry.id === targetId);
      const itemName = item ? resolveItemTitle(item, t) : '';
      showToast(t.photoSavedToast.replace('{name}', itemName), 2400);
    } catch {
      showToast(t.photoErrorToast, 2600);
    }
  });

  window.addEventListener('languagechange', () => { if (!choice) translate(); });
  window.addEventListener('keydown', event => {
    if (!event.defaultPrevented && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey &&
        event.key === '?' && !/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || '')) {
      event.preventDefault();
      if (helpDialog.open) helpDialog.close();
      else {
        renderCustomItemsEditor();
        helpDialog.showModal();
      }
    }
  });

  const rolloverTimer = setInterval(() => {
    if (!checkAndHandleRollover(true)) renderChecklist();
  }, 30000);
  window.addEventListener('pagehide', () => clearInterval(rolloverTimer));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !checkAndHandleRollover(true)) renderChecklist();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      try { state = restoreState(localStorage.getItem(stateKey)); } catch {}
      loadTodayPhotos(state.dateKey).then(() => renderChecklist());
    }
  });

  translate();
  loadTodayPhotos(state.dateKey).then(() => renderChecklist());
}
