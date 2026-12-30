/* MinimallChromeScreen — логика страницы */
(() => {
  'use strict';

  /* ---------- Константы ---------- */

  // Chrome 159+ тоже доступен как `browser`, поэтому проверяем Firefox-специфичный API.
  const IS_FIREFOX =
    typeof globalThis.browser !== 'undefined' &&
    typeof globalThis.browser.runtime?.getBrowserInfo === 'function';
  const ext = IS_FIREFOX ? globalThis.browser : globalThis.chrome || globalThis.browser;
  const BOOKMARKS_BAR_ID = IS_FIREFOX ? 'toolbar_____' : '1';
  const FIREFOX_BOOKMARK_FALLBACKS = ['menu________', 'unfiled_____'];
  const WALLPAPER_DB_NAME = 'minimall-chrome-screen';
  const WALLPAPER_DB_VERSION = 1;
  const WALLPAPER_STORE = 'wallpapers';
  const IMAGE_EXT_RE = /\.(jpe?g|png|webp|bmp|gif|avif)$/i;
  const OLD_FONT_IDS = ['classic', 'angelwish', 'ruritania', 'cardinal', 'cloister', 'unifraktur'];
  const FALLBACK_SYSTEM_FONTS = [
    'Roboto', 'Noto Sans', 'DejaVu Sans', 'Liberation Sans', 'Ubuntu', 'Montserrat',
    'Arial', 'Helvetica', 'Segoe UI', 'Georgia', 'Times New Roman', 'Verdana',
  ];

  const KEYS = {
    settings: 'nt.settings.v1',
    weather: 'nt.weather.v1',
    location: 'nt.location.v1',
    wallpapers: 'nt.wallpapers.v1',
    wallpaperFolder: 'nt.wallpaperFolder.v1',
    bookmarkOrder: 'nt.bookmarkOrder.v1',
    serviceOrder: 'nt.serviceOrder.v1',
  };

  const DEFAULT_SETTINGS = {
    city: '',
    timeFormat: '24',
    showWeather: true,
    clockFont: 'Roboto',
    clockColor: '#ffffff',
  };

  const WEATHER_TTL = 20 * 60 * 1000;
  const LOCATION_TTL = 12 * 60 * 60 * 1000;

  /* ---------- Иконки погоды (линейные, монохром) ---------- */

  const svg = (body) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  const CLOUD = '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>';

  const ICONS = {
    sun: svg(
      '<circle cx="12" cy="12" r="4.4"/><path d="M12 2.2v2.1M12 19.7v2.1M2.2 12h2.1M19.7 12h2.1M5.1 5.1l1.5 1.5M17.4 17.4l1.5 1.5M18.9 5.1l-1.5 1.5M6.6 17.4l-1.5 1.5"/>'
    ),
    partly: svg(
      '<circle cx="8" cy="8" r="3"/><path d="M8 2.1v1.3M8 12.6v1.3M2.1 8h1.3M12.6 8h1.3M3.8 3.8l.95.95M11.25 11.25l.95.95M12.2 3.8l-.95.95M4.75 11.25l-.95.95"/><path d="M17.2 21H9.6a4.4 4.4 0 1 1 3.46-7.14A5.1 5.1 0 0 1 22 16.7 4.3 4.3 0 0 1 17.2 21Z"/>'
    ),
    cloud: svg(CLOUD),
    fog: svg(`<g transform="translate(0 -3.5)">${CLOUD}</g><path d="M4 18.5h16M6.5 22h11"/>`),
    drizzle: svg(`<g transform="translate(0 -3)">${CLOUD}</g><path d="M8.7 19l-.6 2M12.3 19l-.6 2M15.9 19l-.6 2"/>`),
    rain: svg(`<g transform="translate(0 -3)">${CLOUD}</g><path d="M8.7 18.4l-1 3.2M12.4 18.4l-1 3.2M16.1 18.4l-1 3.2"/>`),
    snow: svg(
      `<g transform="translate(0 -3)">${CLOUD}</g><circle cx="8.5" cy="20" r="0.95" fill="currentColor" stroke="none"/><circle cx="12" cy="21.6" r="0.95" fill="currentColor" stroke="none"/><circle cx="15.5" cy="20" r="0.95" fill="currentColor" stroke="none"/>`
    ),
    storm: svg(`<g transform="translate(0 -5)">${CLOUD}</g><path d="M13 15l-2.6 4h3.2l-2 3.8"/>`),
    cloudOff: svg(
      '<path d="M22.6 17A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3M2 2l20 20"/>'
    ),
  };

  /* ---------- Иконки и ссылки сервисов Google ---------- */

  const SERVICE_ICONS = {
    google:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="12" y="17.4" text-anchor="middle" font-family="Roboto, Arial, sans-serif" font-size="17" font-weight="700" fill="currentColor">G</text></svg>',
    gmail: svg('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3.8 7.3 12 12.9l8.2-5.6"/>'),
    youtube: svg(
      '<rect x="2.5" y="5.5" width="19" height="13" rx="3.6"/><path d="M10.2 9.4 14.9 12l-4.7 2.6Z" fill="currentColor" stroke="none"/>'
    ),
    drive: svg('<path d="M12 4 21 19.5H3Z"/><path d="M12 10.3 16.2 17.4H7.8Z"/>'),
    docs: svg(
      '<path d="M7 3.5h6.8L18.5 8.2V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5Z"/><path d="M13.8 3.5v4.7h4.7M8.6 12h6.8M8.6 15.5h6.8"/>'
    ),
    sheets: svg('<rect x="4" y="4" width="16" height="16" rx="2.4"/><path d="M4 9.3h16M4 14.7h16M10 4v16"/>'),
    slides: svg(
      '<rect x="3.5" y="4.2" width="17" height="12" rx="2.2"/><path d="M12 16.2v3.6M8.5 19.8h7"/><path d="M7.8 12.6l2.6-2.6 2 2 3.6-3.6"/>'
    ),
    photos: svg(
      '<rect x="3.5" y="4.5" width="17" height="15" rx="2.6"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4.6 17 4.6-4.6 3 3 2.6-2.6 4.7 4.2"/>'
    ),
    maps: svg(
      '<path d="M12 21s6.8-5.6 6.8-10.7a6.8 6.8 0 1 0-13.6 0C5.2 15.4 12 21 12 21Z"/><circle cx="12" cy="10.2" r="2.4"/>'
    ),
    calendar: svg(
      '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3.5V6.2M16 3.5V6.2"/><path d="M8 13h2M14 13h2M8 16.2h2M14 16.2h2"/>'
    ),
    meet: svg('<rect x="3" y="6.5" width="12.5" height="11" rx="2.6"/><path d="m15.5 10.6 5-2.9v8.6l-5-2.9Z"/>'),
    keep: svg(
      '<path d="M5.2 4.5h13.6a1.7 1.7 0 0 1 1.7 1.7v8.6l-5.7 5.7H5.2a1.7 1.7 0 0 1-1.7-1.7V6.2a1.7 1.7 0 0 1 1.7-1.7Z"/><path d="M14.8 20.5v-4a1.7 1.7 0 0 1 1.7-1.7h4"/><path d="M7.8 9.2h7.4M7.8 12.6h4.6"/>'
    ),
    translate: svg(
      '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>'
    ),
    play: svg(
      '<path d="M4.6 3.7v16.6a.9.9 0 0 0 1.4.8l14.2-8.3a.9.9 0 0 0 0-1.6L6 2.9a.9.9 0 0 0-1.4.8Z"/><path d="m5.2 4.2 11.9 11.7M5.2 19.8 17.1 8.1"/>'
    ),
    gemini: svg(
      '<path d="M12 2.5c.7 5.2 4.3 8.8 9.5 9.5-5.2.7-8.8 4.3-9.5 9.5-.7-5.2-4.3-8.8-9.5-9.5 5.2-.7 8.8-4.3 9.5-9.5Z" fill="currentColor" stroke="none"/><path d="M19 2.6c.2 1.3.9 2 2.2 2.2-1.3.2-2 .9-2.2 2.2-.2-1.3-.9-2-2.2-2.2 1.3-.2 2-.9 2.2-2.2Z" fill="currentColor" stroke="none"/>'
    ),
  };

  const GOOGLE_SERVICES = [
    { id: 'google', name: 'Google', url: 'https://www.google.com/', icon: SERVICE_ICONS.google },
    { id: 'gmail', name: 'Gmail', url: 'https://mail.google.com/', icon: SERVICE_ICONS.gmail },
    { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/', icon: SERVICE_ICONS.youtube },
    { id: 'drive', name: 'Диск', url: 'https://drive.google.com/', icon: SERVICE_ICONS.drive },
    { id: 'docs', name: 'Документы', url: 'https://docs.google.com/document/', icon: SERVICE_ICONS.docs },
    { id: 'sheets', name: 'Таблицы', url: 'https://docs.google.com/spreadsheets/', icon: SERVICE_ICONS.sheets },
    { id: 'slides', name: 'Презентации', url: 'https://docs.google.com/presentation/', icon: SERVICE_ICONS.slides },
    { id: 'photos', name: 'Фото', url: 'https://photos.google.com/', icon: SERVICE_ICONS.photos },
    { id: 'maps', name: 'Карты', url: 'https://www.google.com/maps/', icon: SERVICE_ICONS.maps },
    { id: 'calendar', name: 'Календарь', url: 'https://calendar.google.com/', icon: SERVICE_ICONS.calendar },
    { id: 'meet', name: 'Meet', url: 'https://meet.google.com/', icon: SERVICE_ICONS.meet },
    { id: 'keep', name: 'Keep', url: 'https://keep.google.com/', icon: SERVICE_ICONS.keep },
    { id: 'translate', name: 'Перевод', url: 'https://translate.google.com/', icon: SERVICE_ICONS.translate },
    { id: 'play', name: 'Play', url: 'https://play.google.com/', icon: SERVICE_ICONS.play },
    { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/', icon: SERVICE_ICONS.gemini },
  ];

  /* ---------- DOM ---------- */

  const bgLayers = [document.getElementById('bgA'), document.getElementById('bgB')];
  const bookmarksPanel = document.querySelector('.links-panel');
  const bookmarksList = document.getElementById('bookmarksList');
  const editBookmarksBtn = document.getElementById('editBookmarksBtn');
  const editServicesBtn = document.getElementById('editServicesBtn');
  const shuffleBtn = document.getElementById('shuffleBtn');
  const editClockBtn = document.getElementById('editClockBtn');
  const editWeatherBtn = document.getElementById('editWeatherBtn');
  const clockEl = document.getElementById('clock');
  const clockTime = document.getElementById('clockTime');
  const clockSuffix = document.getElementById('clockSuffix');
  const dateEl = document.getElementById('date');
  const weatherEl = document.getElementById('weather');
  const servicesPanel = document.getElementById('servicesPanel');
  const toastEl = document.getElementById('toast');

  const clockDialog = document.getElementById('clockDialog');
  const clockForm = document.getElementById('clockForm');
  const setTimeFormat = document.getElementById('setTimeFormat');
  const setClockFont = document.getElementById('setClockFont');
  const loadFontsBtn = document.getElementById('loadFontsBtn');
  const fontsStatus = document.getElementById('fontsStatus');
  const setClockColor = document.getElementById('setClockColor');
  const setClockColorHex = document.getElementById('setClockColorHex');
  const clockFontPreview = document.getElementById('clockFontPreview');
  const weatherDialog = document.getElementById('weatherDialog');
  const weatherForm = document.getElementById('weatherForm');
  const setCity = document.getElementById('setCity');
  const setShowWeather = document.getElementById('setShowWeather');
  const setHomeUrl = document.getElementById('setHomeUrl');
  const copyHomeBtn = document.getElementById('copyHomeBtn');
  const wallpaperDialog = document.getElementById('wallpaperDialog');
  const wallpaperStatus = document.getElementById('wallpaperStatus');
  const chooseFolderBtn = document.getElementById('chooseFolderBtn');
  const shuffleWallpapersBtn = document.getElementById('shuffleWallpapersBtn');
  const clearWallpapersBtn = document.getElementById('clearWallpapersBtn');
  const wallpaperFolderInput = document.getElementById('wallpaperFolderInput');

  /* ---------- Состояние ---------- */

  let settings = { ...DEFAULT_SETTINGS };
  let bookmarks = [];
  let bookmarksOrder = [];
  let servicesOrder = [];
  let bookmarksEditing = false;
  let servicesEditing = false;
  let bookmarksReloadTimer = 0;
  let lastDateKey = '';
  let activeBg = -1;
  let wallpaperToken = 0;
  let wallpaperEntries = [];
  let wallpaperMeta = null;
  let wallpaperImporting = false;
  const layerUrls = [null, null];
  let systemFontsLoaded = false;
  let systemFontsPending = false;
  let loadedSystemFamilies = [];
  let weatherRequestId = 0;
  let toastTimer = 0;

  /* ---------- Хранилище (browser/chrome.storage.local с запасным localStorage) ---------- */

  const hasExtStorage = Boolean(ext && ext.storage && ext.storage.local);
  const hasExtBookmarks = Boolean(ext && ext.bookmarks && typeof ext.bookmarks.getSubTree === 'function');

  const storage = {
    async get(key, fallback) {
      try {
        if (hasExtStorage) {
          const res = await ext.storage.local.get(key);
          return Object.prototype.hasOwnProperty.call(res, key) ? res[key] : fallback;
        }
        const raw = window.localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (err) {
        console.warn('[newtab] storage.get:', err);
        return fallback;
      }
    },
    async set(key, value) {
      try {
        if (hasExtStorage) {
          await ext.storage.local.set({ [key]: value });
        } else {
          window.localStorage.setItem(key, JSON.stringify(value));
        }
      } catch (err) {
        console.warn('[newtab] storage.set:', err);
      }
    },
  };

  /* ---------- Утилиты ---------- */

  function hostOf(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  }

  function nameFromUrl(url) {
    return hostOf(url).replace(/^www\./i, '') || 'Закладка';
  }

  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 1900);
  }

  /* ---------- Сервисы Google ---------- */

  function getOrderedServices() {
    if (!Array.isArray(servicesOrder) || !servicesOrder.length) return GOOGLE_SERVICES.slice();
    const byId = new Map(GOOGLE_SERVICES.map((service) => [service.id, service]));
    const ordered = [];
    for (const id of servicesOrder) {
      const service = byId.get(id);
      if (service) {
        ordered.push(service);
        byId.delete(id);
      }
    }
    for (const service of GOOGLE_SERVICES) {
      if (byId.has(service.id)) ordered.push(service);
    }
    return ordered;
  }

  function renderGoogleServices() {
    if (!servicesPanel) return;
    servicesPanel.querySelectorAll('.service').forEach((el) => el.remove());
    const fragment = document.createDocumentFragment();
    for (const service of getOrderedServices()) {
      const a = document.createElement('a');
      a.className = 'service';
      a.dataset.id = service.id;
      a.href = service.url;
      a.title = service.name;
      a.draggable = servicesEditing;

      const icon = document.createElement('span');
      icon.className = 'service-icon';
      icon.innerHTML = service.icon;

      const label = document.createElement('span');
      label.className = 'service-label';
      label.textContent = service.name;

      a.append(icon, label);
      fragment.append(a);
    }
    servicesPanel.append(fragment);
    servicesPanel.hidden = false;
  }

  /* ---------- Закладки с панели закладок ---------- */

  function flattenBookmarks(node, out = []) {
    if (!node) return out;
    if (node.url) {
      if (/^https?:\/\//i.test(node.url)) {
        out.push({
          id: node.id,
          title: (node.title || '').trim() || nameFromUrl(node.url),
          url: node.url,
        });
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) flattenBookmarks(child, out);
    }
    return out;
  }

  function createFavicon(bookmark) {
    const wrap = document.createElement('span');
    wrap.className = 'favicon';

    const letter = document.createElement('span');
    letter.textContent = (bookmark.title || hostOf(bookmark.url) || '?').trim().charAt(0).toUpperCase() || '?';
    letter.hidden = true;

    const host = hostOf(bookmark.url);
    const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);

    if (host && host !== 'localhost' && !isIp) {
      const img = document.createElement('img');
      img.alt = '';
      img.width = 16;
      img.height = 16;
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      img.draggable = false;
      img.src = `https://icons.duckduckgo.com/ip3/${encodeURIComponent(host)}.ico`;
      img.addEventListener('error', () => {
        if (img.dataset.retry) {
          img.remove();
          letter.hidden = false;
          return;
        }
        img.dataset.retry = '1';
        img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
      });
      wrap.append(img, letter);
    } else {
      wrap.append(letter);
      letter.hidden = false;
    }
    return wrap;
  }

  function getOrderedBookmarks() {
    if (!Array.isArray(bookmarksOrder) || !bookmarksOrder.length) return bookmarks.slice();
    const byId = new Map(bookmarks.map((bookmark) => [bookmark.id, bookmark]));
    const ordered = [];
    for (const id of bookmarksOrder) {
      const bookmark = byId.get(id);
      if (bookmark) {
        ordered.push(bookmark);
        byId.delete(id);
      }
    }
    for (const bookmark of bookmarks) {
      if (byId.has(bookmark.id)) ordered.push(bookmark);
    }
    return ordered;
  }

  function renderBookmarks(message) {
    bookmarksList.replaceChildren();

    if (message) {
      const note = document.createElement('li');
      note.className = 'links-empty';
      note.textContent = message;
      bookmarksList.append(note);
      return;
    }

    if (!bookmarks.length) {
      const empty = document.createElement('li');
      empty.className = 'links-empty';
      empty.textContent = 'На панели закладок пока пусто. Добавьте закладки в Chrome — они появятся здесь.';
      bookmarksList.append(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const bookmark of getOrderedBookmarks()) {
      const li = document.createElement('li');
      li.className = 'link';
      li.dataset.id = bookmark.id;
      li.draggable = bookmarksEditing;

      const a = document.createElement('a');
      a.href = bookmark.url;
      a.title = bookmark.url;
      a.draggable = false;

      const label = document.createElement('span');
      label.className = 'link-label';
      label.textContent = bookmark.title;

      a.append(createFavicon(bookmark), label);
      li.append(a);
      fragment.append(li);
    }
    bookmarksList.append(fragment);
  }

  async function loadBookmarks() {
    if (!hasExtBookmarks) {
      renderBookmarks('Закладки доступны только в установленном расширении.');
      return;
    }
    try {
      const roots = [BOOKMARKS_BAR_ID, ...(IS_FIREFOX ? FIREFOX_BOOKMARK_FALLBACKS : [])];
      let loaded = null;
      for (const rootId of roots) {
        try {
          const tree = await ext.bookmarks.getSubTree(rootId);
          const node = tree && tree[0];
          const found = flattenBookmarks(node);
          if (found.length) {
            loaded = found;
            break;
          }
        } catch (err) {
          console.warn('[newtab] bookmarks root', rootId, err);
        }
      }
      bookmarks = loaded || [];
      renderBookmarks();
    } catch (err) {
      console.warn('[newtab] bookmarks:', err);
      renderBookmarks('Не удалось загрузить закладки с панели закладок.');
    }
  }

  function scheduleBookmarksReload() {
    window.clearTimeout(bookmarksReloadTimer);
    bookmarksReloadTimer = window.setTimeout(loadBookmarks, 120);
  }

  function bindBookmarksSync() {
    if (!hasExtBookmarks) return;
    const events = ['onCreated', 'onRemoved', 'onChanged', 'onMoved', 'onChildrenReordered', 'onImportEnded'];
    for (const name of events) {
      const event = ext.bookmarks[name];
      if (event && typeof event.addListener === 'function') {
        event.addListener(scheduleBookmarksReload);
      }
    }
  }

  /* ---------- Сортировка перетаскиванием ---------- */

  function bindSortable({ container, itemSelector, canDrag, getIds, isBefore, onReorder }) {
    let dragId = null;

    const clearMarks = () => {
      container.querySelectorAll('.drop-before, .drop-after').forEach((el) => {
        el.classList.remove('drop-before', 'drop-after');
      });
    };

    const cleanup = () => {
      clearMarks();
      container.querySelectorAll('.dragging').forEach((el) => el.classList.remove('dragging'));
    };

    container.addEventListener('dragstart', (event) => {
      if (!canDrag()) {
        event.preventDefault();
        return;
      }
      const item = event.target.closest(itemSelector);
      if (!item || !container.contains(item)) return;
      const id = item.dataset.id;
      if (!id) return;
      dragId = id;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', id);
      requestAnimationFrame(() => {
        if (dragId === id) item.classList.add('dragging');
      });
    });

    container.addEventListener('dragend', () => {
      dragId = null;
      cleanup();
    });

    container.addEventListener('dragover', (event) => {
      if (!dragId || !canDrag()) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      clearMarks();
      const item = event.target.closest(itemSelector);
      if (!item || !container.contains(item) || item.dataset.id === dragId) return;
      item.classList.add(isBefore(event, item) ? 'drop-before' : 'drop-after');
    });

    container.addEventListener('dragleave', (event) => {
      if (!dragId) return;
      if (event.relatedTarget && container.contains(event.relatedTarget)) return;
      clearMarks();
    });

    container.addEventListener('drop', async (event) => {
      if (!dragId || !canDrag()) return;
      event.preventDefault();
      const sourceId = dragId;
      const item = event.target.closest(itemSelector);
      const before = item ? item.classList.contains('drop-before') : true;
      dragId = null;
      if (!item || item.dataset.id === sourceId) {
        cleanup();
        return;
      }
      const ids = getIds().slice();
      const fromIndex = ids.indexOf(sourceId);
      if (fromIndex === -1) {
        cleanup();
        return;
      }
      ids.splice(fromIndex, 1);
      let toIndex = ids.indexOf(item.dataset.id);
      if (toIndex === -1) toIndex = ids.length;
      if (!before) toIndex += 1;
      ids.splice(toIndex, 0, sourceId);
      cleanup();
      await onReorder(ids);
    });
  }

  function setBookmarksEditing(on) {
    bookmarksEditing = on;
    editBookmarksBtn.setAttribute('aria-pressed', String(on));
    editBookmarksBtn.title = on ? 'Готово' : 'Изменить порядок закладок';
    editBookmarksBtn.setAttribute('aria-label', editBookmarksBtn.title);
    bookmarksPanel.classList.toggle('is-editing', on);
    bookmarksList.querySelectorAll('.link').forEach((item) => {
      item.draggable = on;
      item.classList.remove('dragging', 'drop-before', 'drop-after');
    });
    if (on) toast('Перетащите закладки, чтобы изменить порядок');
  }

  function setServicesEditing(on) {
    servicesEditing = on;
    editServicesBtn.setAttribute('aria-pressed', String(on));
    editServicesBtn.title = on ? 'Готово' : 'Изменить порядок сервисов';
    editServicesBtn.setAttribute('aria-label', editServicesBtn.title);
    servicesPanel.classList.toggle('is-editing', on);
    servicesPanel.querySelectorAll('.service').forEach((item) => {
      item.draggable = on;
      item.classList.remove('dragging', 'drop-before', 'drop-after');
    });
    if (on) toast('Перетащите сервисы, чтобы изменить порядок');
  }

  function bindSorting() {
    bindSortable({
      container: bookmarksList,
      itemSelector: '.link',
      canDrag: () => bookmarksEditing,
      getIds: () => getOrderedBookmarks().map((bookmark) => bookmark.id),
      isBefore: (event, item) => {
        const rect = item.getBoundingClientRect();
        return event.clientY < rect.top + rect.height / 2;
      },
      onReorder: async (ids) => {
        bookmarksOrder = ids;
        await storage.set(KEYS.bookmarkOrder, bookmarksOrder);
        renderBookmarks();
      },
    });

    bindSortable({
      container: servicesPanel,
      itemSelector: '.service',
      canDrag: () => servicesEditing,
      getIds: () => getOrderedServices().map((service) => service.id),
      isBefore: (event, item) => {
        const rect = item.getBoundingClientRect();
        if (event.clientY < rect.top + rect.height * 0.25) return true;
        if (event.clientY > rect.bottom - rect.height * 0.25) return false;
        return event.clientX < rect.left + rect.width / 2;
      },
      onReorder: async (ids) => {
        servicesOrder = ids;
        await storage.set(KEYS.serviceOrder, servicesOrder);
        renderGoogleServices();
      },
    });

    editBookmarksBtn.addEventListener('click', () => setBookmarksEditing(!bookmarksEditing));
    editServicesBtn.addEventListener('click', () => setServicesEditing(!servicesEditing));

    // В режиме сортировки клики по элементам не должны открывать ссылки.
    bookmarksList.addEventListener(
      'click',
      (event) => {
        if (!bookmarksEditing) return;
        const link = event.target.closest('a');
        if (link && bookmarksList.contains(link)) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true
    );

    servicesPanel.addEventListener(
      'click',
      (event) => {
        if (!servicesEditing) return;
        const service = event.target.closest('.service');
        if (service) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true
    );
  }

  /* ---------- Обои (папка пользователя -> IndexedDB) ---------- */

  function pluralize(count, forms) {
    const n10 = count % 10;
    const n100 = count % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
    return forms[2];
  }

  function openWallpaperDb() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB недоступен'));
        return;
      }
      const request = indexedDB.open(WALLPAPER_DB_NAME, WALLPAPER_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(WALLPAPER_STORE)) {
          db.createObjectStore(WALLPAPER_STORE, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Не удалось открыть хранилище обоев'));
    });
  }

  function readWallpaperStore(db) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(WALLPAPER_STORE, 'readonly');
      const request = tx.objectStore(WALLPAPER_STORE).getAll();
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
      request.onerror = () => reject(request.error);
    });
  }

  async function loadWallpapersFromDb() {
    try {
      const db = await openWallpaperDb();
      try {
        wallpaperEntries = await readWallpaperStore(db);
      } finally {
        db.close();
      }
    } catch (err) {
      console.warn('[newtab] wallpapers db:', err);
      wallpaperEntries = [];
    }
    document.documentElement.classList.toggle('no-wallpapers', wallpaperEntries.length === 0);
  }

  async function replaceWallpapersInDb(entries) {
    const db = await openWallpaperDb();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction(WALLPAPER_STORE, 'readwrite');
        const store = tx.objectStore(WALLPAPER_STORE);
        store.clear();
        for (const entry of entries) store.put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Не удалось сохранить обои'));
        tx.onabort = () => reject(tx.error || new Error('Сохранение обоев прервано'));
      });
    } finally {
      db.close();
    }
  }

  function updateWallpaperUi() {
    const count = wallpaperEntries.length;
    if (count && wallpaperMeta && wallpaperMeta.name) {
      wallpaperStatus.textContent = `Папка «${wallpaperMeta.name}» — ${count} ${pluralize(count, ['изображение', 'изображения', 'изображений'])}.`;
    } else if (count) {
      wallpaperStatus.textContent = `Загружено обоев: ${count}.`;
    } else {
      wallpaperStatus.textContent = 'Папка не выбрана — используется фон по умолчанию.';
    }
    clearWallpapersBtn.hidden = count === 0 || wallpaperImporting;
    shuffleWallpapersBtn.disabled = count === 0 || wallpaperImporting;
    chooseFolderBtn.disabled = wallpaperImporting;
    chooseFolderBtn.textContent = wallpaperImporting ? 'Загружаю…' : 'Выбрать папку…';
  }

  function openWallpaperDialog() {
    updateWallpaperUi();
    wallpaperDialog.showModal();
  }

  function preloadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src;
    });
  }

  async function showWallpaper(entry, animate = true) {
    if (!entry || !entry.blob) return false;
    const token = ++wallpaperToken;
    const url = URL.createObjectURL(entry.blob);
    const loaded = await preloadImage(url);
    if (!loaded || token !== wallpaperToken) {
      URL.revokeObjectURL(url);
      return false;
    }

    const nextIndex = activeBg === 0 ? 1 : 0;
    const next = bgLayers[nextIndex];
    if (layerUrls[nextIndex]) {
      URL.revokeObjectURL(layerUrls[nextIndex]);
      layerUrls[nextIndex] = null;
    }
    layerUrls[nextIndex] = url;
    next.style.backgroundImage = `url("${url}")`;
    if (!animate) next.style.transition = 'none';

    const prevIndex = activeBg;
    bgLayers.forEach((layer, i) => {
      if (i !== nextIndex) layer.classList.remove('visible');
    });
    next.classList.add('visible');
    activeBg = nextIndex;
    document.documentElement.classList.remove('no-wallpapers');

    if (prevIndex >= 0 && prevIndex !== nextIndex && layerUrls[prevIndex]) {
      const oldUrl = layerUrls[prevIndex];
      layerUrls[prevIndex] = null;
      window.setTimeout(() => URL.revokeObjectURL(oldUrl), 1000);
    }

    if (!animate) {
      requestAnimationFrame(() => {
        next.style.transition = '';
      });
    }
    return true;
  }

  async function pickWallpaper() {
    const entries = wallpaperEntries;
    if (!entries.length) {
      document.documentElement.classList.add('no-wallpapers');
      bgLayers.forEach((layer) => layer.classList.remove('visible'));
      activeBg = -1;
      return;
    }

    const recentRaw = await storage.get(KEYS.wallpapers, []);
    const recent = Array.isArray(recentRaw) ? recentRaw : [];
    const fresh = entries.filter((entry) => !recent.includes(entry.id));
    const pool = (fresh.length ? fresh : entries).slice();
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    let shown = null;
    for (const entry of pool) {
      if (await showWallpaper(entry, true)) {
        shown = entry;
        break;
      }
    }
    if (!shown) return;

    const ids = new Set(entries.map((entry) => entry.id));
    const keep = Math.min(4, Math.max(0, entries.length - 1));
    const nextRecent =
      keep > 0
        ? [...recent.filter((id) => id !== shown.id && ids.has(id)), shown.id].slice(-keep)
        : [shown.id];
    await storage.set(KEYS.wallpapers, nextRecent);
  }

  async function importWallpaperFolder(fileList) {
    if (wallpaperImporting) return;
    const files = Array.from(fileList || [])
      .filter((file) => IMAGE_EXT_RE.test(file.name))
      .sort((a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, undefined, { numeric: true }));

    if (!files.length) {
      toast('В выбранной папке нет изображений');
      return;
    }

    wallpaperImporting = true;
    updateWallpaperUi();

    const folderName = ((files[0].webkitRelativePath || '').split('/')[0] || 'Выбранная папка').trim();
    const stamp = Date.now();
    const entries = files.map((file, index) => ({
      id: `${stamp}-${index}-${file.name}`,
      name: file.name,
      path: file.webkitRelativePath || file.name,
      blob: file,
      size: file.size,
    }));

    try {
      await replaceWallpapersInDb(entries);
      wallpaperEntries = entries;
      wallpaperMeta = { name: folderName, count: entries.length, updatedAt: Date.now() };
      await storage.set(KEYS.wallpaperFolder, wallpaperMeta);
      await storage.set(KEYS.wallpapers, []);
      document.documentElement.classList.remove('no-wallpapers');
      await pickWallpaper();
      toast(`Загружено ${entries.length} ${pluralize(entries.length, ['изображение', 'изображения', 'изображений'])} из папки «${folderName}»`);
    } catch (err) {
      console.error('[newtab] import wallpapers:', err);
      toast('Не удалось сохранить обои из выбранной папки');
    } finally {
      wallpaperImporting = false;
      updateWallpaperUi();
    }
  }

  async function clearWallpaperFolder() {
    if (wallpaperImporting) return;
    try {
      await replaceWallpapersInDb([]);
    } catch (err) {
      console.warn('[newtab] clear wallpapers:', err);
    }
    wallpaperEntries = [];
    wallpaperMeta = null;
    await storage.set(KEYS.wallpaperFolder, null);
    await storage.set(KEYS.wallpapers, []);
    wallpaperToken += 1;
    bgLayers.forEach((layer, i) => {
      layer.classList.remove('visible');
      layer.style.backgroundImage = '';
      if (layerUrls[i]) {
        URL.revokeObjectURL(layerUrls[i]);
        layerUrls[i] = null;
      }
    });
    activeBg = -1;
    document.documentElement.classList.add('no-wallpapers');
    updateWallpaperUi();
    toast('Обои очищены');
  }

  /* ---------- Часы и дата ---------- */

  function normalizeHexColor(value) {
    if (typeof value !== 'string') return null;
    let color = value.trim().toLowerCase();
    if (!color.startsWith('#')) color = `#${color}`;
    if (/^#[0-9a-f]{3}$/.test(color)) {
      color = `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
    }
    return /^#[0-9a-f]{6}$/.test(color) ? color : null;
  }

  function getClockParts(date, timeFormat) {
    const minutes = String(date.getMinutes()).padStart(2, '0');
    if (timeFormat === '12') {
      const hours24 = date.getHours();
      return {
        time: `${hours24 % 12 || 12}:${minutes}`,
        suffix: hours24 < 12 ? 'AM' : 'PM',
      };
    }
    return {
      time: `${String(date.getHours()).padStart(2, '0')}:${minutes}`,
      suffix: '',
    };
  }

  function normalizeClockFont(value) {
    if (typeof value !== 'string') return DEFAULT_SETTINGS.clockFont;
    const family = value.trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!family || OLD_FONT_IDS.includes(family.toLowerCase())) return DEFAULT_SETTINGS.clockFont;
    return family;
  }

  function fontStack(family) {
    const safe = normalizeClockFont(family).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    return `"${safe}", var(--font)`;
  }

  function populateFontSelect(systemFamilies = [], selected = normalizeClockFont(setClockFont.value)) {
    const seen = new Set();
    const fragment = document.createDocumentFragment();
    for (const family of systemFamilies) {
      const key = family.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const option = document.createElement('option');
      option.value = family;
      option.textContent = family;
      option.style.fontFamily = fontStack(family);
      fragment.append(option);
    }
    if (selected && !seen.has(selected.toLowerCase())) {
      const option = document.createElement('option');
      option.value = selected;
      option.textContent = `${selected} (текущий)`;
      option.style.fontFamily = fontStack(selected);
      fragment.append(option);
    }
    setClockFont.replaceChildren(fragment);
    setClockFont.value = selected;
  }

  async function loadSystemFonts(force = false) {
    if (systemFontsPending) return;
    if (systemFontsLoaded && !force) return;
    const selected = normalizeClockFont(setClockFont.value);
    if (typeof window.queryLocalFonts !== 'function') {
      populateFontSelect(FALLBACK_SYSTEM_FONTS, selected);
      fontsStatus.textContent = 'Список системных шрифтов недоступен — показан базовый список семейств.';
      return;
    }
    systemFontsPending = true;
    fontsStatus.textContent = 'Запрашиваю список системных шрифтов…';
    try {
      const fonts = await window.queryLocalFonts();
      const families = [...new Set(fonts.map((font) => font.family).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
      loadedSystemFamilies = families;
      populateFontSelect(families, selected);
      systemFontsLoaded = true;
      fontsStatus.textContent = `Найдено системных шрифтов: ${families.length}.`;
    } catch (err) {
      console.warn('[newtab] queryLocalFonts:', err);
      if (err && err.name === 'SecurityError') {
        fontsStatus.textContent = 'Нажмите «Загрузить список системных шрифтов», чтобы разрешить доступ к системным шрифтам.';
      } else if (err && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
        fontsStatus.textContent = 'Доступ к списку шрифтов не предоставлен — показан базовый список семейств.';
      } else {
        fontsStatus.textContent = 'Не удалось получить список шрифтов — показан базовый список семейств.';
      }
    } finally {
      systemFontsPending = false;
    }
  }

  function applyClockStyle() {
    const font = normalizeClockFont(settings.clockFont);
    const color = normalizeHexColor(settings.clockColor) || DEFAULT_SETTINGS.clockColor;
    clockEl.style.fontFamily = fontStack(font);
    clockEl.style.color = color;
  }

  function updateClock() {
    const now = new Date();
    const parts = getClockParts(now, settings.timeFormat);

    clockTime.textContent = parts.time;
    clockSuffix.textContent = parts.suffix;
    clockSuffix.hidden = !parts.suffix;

    const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (dateKey !== lastDateKey) {
      lastDateKey = dateKey;
      const text = new Intl.DateTimeFormat('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(now);
      dateEl.textContent = text.charAt(0).toUpperCase() + text.slice(1);
    }
  }

  /* ---------- Настройки ---------- */

  function homepageUrl() {
    try {
      if (ext && ext.runtime && typeof ext.runtime.getURL === 'function') {
        return ext.runtime.getURL('newtab.html');
      }
      return new URL('newtab.html', window.location.href).href;
    } catch {
      return window.location.href;
    }
  }

  function updateFontPreview() {
    const font = normalizeClockFont(setClockFont.value);
    const format = setTimeFormat.value === '12' ? '12' : '24';
    const color =
      normalizeHexColor(setClockColorHex.value) || normalizeHexColor(setClockColor.value) || DEFAULT_SETTINGS.clockColor;
    const parts = getClockParts(new Date(), format);
    clockFontPreview.style.fontFamily = fontStack(font);
    clockFontPreview.textContent = parts.suffix ? `${parts.time} ${parts.suffix}` : parts.time;
    clockFontPreview.style.color = color;
  }

  function openClockDialog() {
    const color = normalizeHexColor(settings.clockColor) || DEFAULT_SETTINGS.clockColor;
    setTimeFormat.value = settings.timeFormat === '12' ? '12' : '24';
    populateFontSelect(
      loadedSystemFamilies.length ? loadedSystemFamilies : FALLBACK_SYSTEM_FONTS,
      normalizeClockFont(settings.clockFont),
    );
    setClockColor.value = color;
    setClockColorHex.value = color;
    setHomeUrl.value = homepageUrl();
    updateFontPreview();
    clockDialog.showModal();
    loadSystemFonts();
  }

  function openWeatherDialog() {
    setCity.value = settings.city || '';
    setShowWeather.checked = settings.showWeather !== false;
    weatherDialog.showModal();
  }

  async function copyHomeUrl() {
    const value = setHomeUrl.value;
    if (!value) return;
    let copied = false;
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch {
      /* попробуем запасной способ */
    }
    if (!copied) {
      setHomeUrl.focus();
      setHomeUrl.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }
    toast(copied ? 'Адрес домашней страницы скопирован' : 'Не удалось скопировать — скопируйте адрес вручную');
  }

  async function handleClockSubmit(event) {
    event.preventDefault();
    const font = normalizeClockFont(setClockFont.value);
    const color =
      normalizeHexColor(setClockColorHex.value) || normalizeHexColor(setClockColor.value) || DEFAULT_SETTINGS.clockColor;
    settings = {
      ...settings,
      timeFormat: setTimeFormat.value === '12' ? '12' : '24',
      clockFont: font,
      clockColor: color,
    };
    await storage.set(KEYS.settings, settings);
    clockDialog.close();
    applyClockStyle();
    updateClock();
    toast('Настройки часов сохранены');
  }

  async function handleWeatherSubmit(event) {
    event.preventDefault();
    const previous = settings;
    const city = setCity.value.trim();
    const showWeather = setShowWeather.checked;
    const cityChanged = city.toLowerCase() !== (previous.city || '').toLowerCase();
    const weatherVisibilityChanged = showWeather !== previous.showWeather;

    settings = { ...settings, city, showWeather };
    await storage.set(KEYS.settings, settings);
    weatherDialog.close();

    if (!settings.showWeather) {
      weatherEl.hidden = true;
    } else if (cityChanged || weatherVisibilityChanged || weatherEl.hidden) {
      weatherEl.hidden = true;
      await refreshWeather(true, cityChanged);
    }
    toast('Настройки погоды сохранены');
  }

  /* ---------- Погода ---------- */

  async function fetchJson(url, timeout = 9000) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally {
      window.clearTimeout(timer);
    }
  }

  async function geocodeCity(query) {
    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=ru&format=json`;
      const data = await fetchJson(url);
      const place = data && Array.isArray(data.results) ? data.results[0] : null;
      if (!place) return null;
      return {
        lat: place.latitude,
        lon: place.longitude,
        name: place.name || query,
      };
    } catch (err) {
      console.warn('[newtab] geocode:', err);
      return null;
    }
  }

  async function locateByIp() {
    let lat = null;
    let lon = null;
    let fallbackName = '';

    try {
      const data = await fetchJson('https://ipwho.is/');
      if (data && data.success !== false && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
        lat = data.latitude;
        lon = data.longitude;
        fallbackName = data.city || '';
      }
    } catch (err) {
      console.warn('[newtab] ipwho.is:', err);
    }

    if (lat === null) {
      try {
        const data = await fetchJson('https://ipapi.co/json/');
        if (data && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          lat = data.latitude;
          lon = data.longitude;
          fallbackName = data.city || '';
        }
      } catch (err) {
        console.warn('[newtab] ipapi.co:', err);
      }
    }

    if (lat === null || lon === null) return null;

    let name = fallbackName;
    try {
      const geo = await fetchJson(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=ru`
      );
      name = (geo && (geo.city || geo.locality || geo.principalSubdivision)) || fallbackName;
    } catch (err) {
      console.warn('[newtab] reverse geocode:', err);
    }

    return { lat, lon, name };
  }

  async function resolveLocation(force = false) {
    const cityQuery = (settings.city || '').trim();
    const key = cityQuery ? `city:${cityQuery.toLowerCase()}` : 'auto';
    const maxAge = cityQuery ? 30 * 24 * 60 * 60 * 1000 : LOCATION_TTL;

    const cached = await storage.get(KEYS.location, null);
    if (!force && cached && cached.key === key && Date.now() - cached.ts < maxAge) {
      return cached.data;
    }

    const loc = cityQuery ? await geocodeCity(cityQuery) : await locateByIp();
    if (loc) {
      await storage.set(KEYS.location, { key, ts: Date.now(), data: loc });
    }
    return loc;
  }

  function coordKey(loc) {
    return `${Number(loc.lat).toFixed(2)},${Number(loc.lon).toFixed(2)}`;
  }

  async function fetchForecast(loc) {
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${encodeURIComponent(loc.lat)}&longitude=${encodeURIComponent(loc.lon)}` +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m' +
      '&daily=temperature_2m_max,temperature_2m_min' +
      '&wind_speed_unit=ms&timezone=auto&forecast_days=1';

    const data = await fetchJson(url);
    const current = data && data.current;
    const daily = data && data.daily;
    if (!current || typeof current.temperature_2m !== 'number') {
      throw new Error('Некорректный ответ Open-Meteo');
    }

    return {
      temp: current.temperature_2m,
      feels: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      code: current.weather_code,
      wind: current.wind_speed_10m,
      max: daily && Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max[0] : NaN,
      min: daily && Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min[0] : NaN,
    };
  }

  function describeWeather(code) {
    if (code === 0) return { label: 'Ясно', icon: ICONS.sun };
    if (code === 1) return { label: 'Преимущественно ясно', icon: ICONS.partly };
    if (code === 2) return { label: 'Переменная облачность', icon: ICONS.partly };
    if (code === 3) return { label: 'Пасмурно', icon: ICONS.cloud };
    if (code === 45 || code === 48) return { label: 'Туман', icon: ICONS.fog };
    if ([51, 53, 55, 56, 57].includes(code)) return { label: 'Морось', icon: ICONS.drizzle };
    if (code === 66 || code === 67) return { label: 'Ледяной дождь', icon: ICONS.rain };
    if ([61, 63, 65].includes(code)) return { label: 'Дождь', icon: ICONS.rain };
    if ([80, 81, 82].includes(code)) return { label: 'Ливень', icon: ICONS.rain };
    if (code === 77) return { label: 'Снежные зёрна', icon: ICONS.snow };
    if ([71, 73, 75, 85, 86].includes(code)) return { label: 'Снег', icon: ICONS.snow };
    if ([95, 96, 99].includes(code)) return { label: 'Гроза', icon: ICONS.storm };
    return { label: 'Погода', icon: ICONS.cloud };
  }

  function formatTemp(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '';
    const rounded = Math.round(value);
    return `${rounded < 0 ? '−' : ''}${Math.abs(rounded)}°`;
  }

  function renderWeather(data, city) {
    const info = describeWeather(data.code);

    weatherEl.hidden = false;
    weatherEl.classList.remove('is-loading', 'is-error');
    weatherEl.replaceChildren();

    const icon = document.createElement('span');
    icon.className = 'weather-icon';
    icon.innerHTML = info.icon;

    const body = document.createElement('span');
    body.className = 'weather-body';

    const main = document.createElement('span');
    main.className = 'weather-main';

    const temp = document.createElement('span');
    temp.className = 'weather-temp';
    temp.textContent = formatTemp(data.temp);

    const cond = document.createElement('span');
    cond.className = 'weather-cond';
    cond.textContent = info.label;
    main.append(temp, cond);

    const parts = [];
    if (city) parts.push(city);
    if (Number.isFinite(data.feels)) parts.push(`ощущается ${formatTemp(data.feels)}`);
    if (Number.isFinite(data.min) && Number.isFinite(data.max)) {
      parts.push(`${formatTemp(data.min)} / ${formatTemp(data.max)}`);
    }
    if (Number.isFinite(data.wind)) parts.push(`ветер ${Math.round(data.wind)} м/с`);

    const meta = document.createElement('span');
    meta.className = 'weather-meta';
    meta.textContent = parts.join(' · ');

    body.append(main, meta);
    weatherEl.append(icon, body);

    const tip = [info.label];
    if (Number.isFinite(data.humidity)) tip.push(`влажность ${Math.round(data.humidity)}%`);
    tip.push('нажмите, чтобы обновить');
    weatherEl.title = tip.join(' · ');
  }

  function renderWeatherError(message) {
    weatherEl.hidden = false;
    weatherEl.classList.remove('is-loading');
    weatherEl.classList.add('is-error');
    weatherEl.replaceChildren();

    const icon = document.createElement('span');
    icon.className = 'weather-icon';
    icon.innerHTML = ICONS.cloudOff;

    const body = document.createElement('span');
    body.className = 'weather-body';

    const main = document.createElement('span');
    main.className = 'weather-main';

    const text = document.createElement('span');
    text.className = 'weather-temp';
    text.textContent = message || 'Погода недоступна';

    main.append(text);
    body.append(main);
    weatherEl.append(icon, body);
    weatherEl.title = 'Нажмите, чтобы попробовать снова';
  }

  async function refreshWeather(forceWeather = false, forceLocation = false) {
    if (!settings.showWeather) {
      weatherEl.hidden = true;
      return;
    }

    const requestId = ++weatherRequestId;
    if (forceWeather && !weatherEl.hidden) weatherEl.classList.add('is-loading');

    let shown = false;
    let loc = null;

    try {
      loc = await resolveLocation(forceLocation);
      if (!loc) throw new Error('Не удалось определить местоположение');

      const key = coordKey(loc);
      const cached = await storage.get(KEYS.weather, null);
      const samePlace = Boolean(cached && cached.key === key);
      const cacheFresh = samePlace && Date.now() - cached.ts < WEATHER_TTL;

      if (!forceWeather && samePlace) {
        if (requestId !== weatherRequestId) return;
        renderWeather(cached.data, loc.name);
        shown = true;
        if (cacheFresh) return;
      }

      const data = await fetchForecast(loc);
      if (requestId !== weatherRequestId) return;

      await storage.set(KEYS.weather, { key, ts: Date.now(), data });
      renderWeather(data, loc.name);
      shown = true;
    } catch (err) {
      if (requestId !== weatherRequestId) return;
      console.warn('[newtab] weather:', err);
      if (!shown) {
        const message = !loc && (settings.city || '').trim() ? 'Город не найден' : 'Погода недоступна';
        renderWeatherError(message);
      }
    } finally {
      if (requestId === weatherRequestId) weatherEl.classList.remove('is-loading');
    }
  }

  /* ---------- События ---------- */

  function bindEvents() {
    shuffleBtn.addEventListener('click', openWallpaperDialog);
    weatherEl.addEventListener('click', () => refreshWeather(true, false));

    editClockBtn.addEventListener('click', openClockDialog);
    editWeatherBtn.addEventListener('click', openWeatherDialog);
    clockForm.addEventListener('submit', handleClockSubmit);
    weatherForm.addEventListener('submit', handleWeatherSubmit);
    setClockFont.addEventListener('change', updateFontPreview);
    setTimeFormat.addEventListener('change', updateFontPreview);
    loadFontsBtn.addEventListener('click', () => loadSystemFonts(true));
    chooseFolderBtn.addEventListener('click', () => wallpaperFolderInput.click());
    wallpaperFolderInput.addEventListener('change', () => {
      const files = Array.from(wallpaperFolderInput.files || []);
      wallpaperFolderInput.value = '';
      importWallpaperFolder(files);
    });
    shuffleWallpapersBtn.addEventListener('click', async () => {
      if (!wallpaperEntries.length || wallpaperImporting) return;
      await pickWallpaper();
      wallpaperDialog.close();
    });
    clearWallpapersBtn.addEventListener('click', clearWallpaperFolder);

    const syncColorFromPicker = () => {
      const color = normalizeHexColor(setClockColor.value) || DEFAULT_SETTINGS.clockColor;
      setClockColorHex.value = color;
      updateFontPreview();
    };
    setClockColor.addEventListener('input', syncColorFromPicker);
    setClockColor.addEventListener('change', syncColorFromPicker);
    setClockColorHex.addEventListener('input', () => {
      const color = normalizeHexColor(setClockColorHex.value);
      if (color) {
        setClockColor.value = color;
        updateFontPreview();
      }
    });
    setClockColorHex.addEventListener('change', () => {
      const color =
        normalizeHexColor(setClockColorHex.value) || normalizeHexColor(setClockColor.value) || DEFAULT_SETTINGS.clockColor;
      setClockColor.value = color;
      setClockColorHex.value = color;
      updateFontPreview();
    });

    copyHomeBtn.addEventListener('click', copyHomeUrl);
    setHomeUrl.addEventListener('click', () => setHomeUrl.select());

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => btn.closest('dialog').close());
    });

    document.querySelectorAll('dialog.modal').forEach((dialog) => {
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
    });

    document.addEventListener('keydown', (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (document.querySelector('dialog[open]')) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'escape') {
        if (bookmarksEditing) setBookmarksEditing(false);
        if (servicesEditing) setServicesEditing(false);
        return;
      }
      if (key === 'r' || key === 'к') {
        event.preventDefault();
        pickWallpaper();
      }
    });
  }

  /* ---------- Запуск ---------- */

  async function init() {
    bindEvents();
    bindBookmarksSync();
    bindSorting();
    populateFontSelect(FALLBACK_SYSTEM_FONTS, DEFAULT_SETTINGS.clockFont);
    if (typeof window.queryLocalFonts !== 'function') {
      loadFontsBtn.hidden = true;
      fontsStatus.textContent = 'Список системных шрифтов недоступен — показан базовый список семейств.';
    }

    const [savedSettings, savedBookmarkOrder, savedServiceOrder, savedWallpaperMeta] = await Promise.all([
      storage.get(KEYS.settings, null),
      storage.get(KEYS.bookmarkOrder, null),
      storage.get(KEYS.serviceOrder, null),
      storage.get(KEYS.wallpaperFolder, null),
    ]);

    bookmarksOrder = Array.isArray(savedBookmarkOrder)
      ? savedBookmarkOrder.filter((id) => typeof id === 'string')
      : [];
    servicesOrder = Array.isArray(savedServiceOrder)
      ? savedServiceOrder.filter((id) => typeof id === 'string')
      : [];
    wallpaperMeta = savedWallpaperMeta && typeof savedWallpaperMeta === 'object' ? savedWallpaperMeta : null;

    const loaded = savedSettings && typeof savedSettings === 'object' ? savedSettings : {};
    settings = {
      ...DEFAULT_SETTINGS,
      ...loaded,
      timeFormat: loaded.timeFormat === '12' ? '12' : '24',
      showWeather: loaded.showWeather !== false,
      city: typeof loaded.city === 'string' ? loaded.city : '',
      clockFont: normalizeClockFont(loaded.clockFont),
      clockColor: normalizeHexColor(loaded.clockColor) || DEFAULT_SETTINGS.clockColor,
    };

    applyClockStyle();
    updateClock();
    window.setInterval(updateClock, 1000);

    weatherEl.hidden = !settings.showWeather;

    await loadBookmarks();
    renderGoogleServices();
    await loadWallpapersFromDb();

    await pickWallpaper();
    if (!wallpaperEntries.length) {
      toast('Выберите папку с обоями — кнопка «Обои» внизу слева');
    }
    refreshWeather(false, false);
  }

  init();
})();
