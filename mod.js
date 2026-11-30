(() => {
  'use strict';

  // Clean up previous instance on reload / hot-inject
  if (typeof window.__agColorModCleanup === 'function') {
    try {
      window.__agColorModCleanup();
    } catch (_) {}
  }

  const LOCAL_STORAGE_KEY = 'ag_better_projects_v2';
  const LEGACY_LOCAL_STORAGE_KEY = 'ag_color_mod_v1';

  const LEGACY_PRESET_HEX = {
    red: '#e05252',
    orange: '#e0823d',
    yellow: '#d9b53b',
    green: '#42b86e',
    teal: '#2fb8a6',
    blue: '#4a90e2',
    violet: '#9d6be8',
    pink: '#e05c9c',
    gray: '#8e949e',
  };

  const QUICK_SWATCHES = [
    { id: 'red', hex: '#e05252' },
    { id: 'coral', hex: '#e8685c' },
    { id: 'orange', hex: '#e0823d' },
    { id: 'amber', hex: '#e5a435' },
    { id: 'yellow', hex: '#d9b53b' },
    { id: 'lime', hex: '#88c440' },
    { id: 'green', hex: '#42b86e' },
    { id: 'teal', hex: '#2fb8a6' },
    { id: 'cyan', hex: '#38b6d9' },
    { id: 'blue', hex: '#4a90e2' },
    { id: 'indigo', hex: '#6c72e8' },
    { id: 'violet', hex: '#9d6be8' },
    { id: 'pink', hex: '#e05c9c' },
    { id: 'gray', hex: '#8e949e' },
  ];

  const MENU_SWATCHES = [
    { id: 'red', hex: '#e05252' },
    { id: 'orange', hex: '#e0823d' },
    { id: 'yellow', hex: '#d9b53b' },
    { id: 'green', hex: '#42b86e' },
    { id: 'blue', hex: '#4a90e2' },
    { id: 'violet', hex: '#9d6be8' },
    { id: 'pink', hex: '#e05c9c' },
    { id: 'gray', hex: '#8e949e' },
  ];

  const VALID_FILL_MODES = new Set(['subtle', 'medium', 'strong', 'icon']);
  const ICON_ID_RE = /^(?:folder|file|mat):[A-Za-z0-9_.\-]+$/;
  const HEX6_RE = /^#([0-9a-f]{6})$/i;
  const HEX3_RE = /^#([0-9a-f]{3})$/i;

  const I18N = {
    en: {
      lang: 'en',
      chatTitle: 'Chat Appearance',
      projectTitle: 'Folder Appearance',
      chatKind: 'Chat',
      projectKind: 'Project',
      colorTab: 'Color',
      iconTab: 'Icons',
      paletteBtn: 'Palette…',
      iconBtn: 'Icon…',
      changeIconBtn: 'Change Icon',
      resetIcon: 'Reset Icon',
      noColor: 'No Color',
      resetAll: 'Reset All',
      fillModeLabel: 'Fill style',
      fillModes: {
        subtle: 'Soft',
        medium: 'Classic',
        strong: 'Vivid',
        icon: 'Icon Only',
      },
      presetsLabel: 'Quick Colors',
      recentColorsLabel: 'Recent',
      nativePickerTitle: 'System color picker / Eyedropper',
      searchPlaceholder: 'Search icons (EN / RU)…',
      allCategory: 'All',
      recentCategory: 'Recent',
      noResults: 'No icons match your search',
      hoverHint: 'Click an icon to apply',
      customColorTitle: 'Open full color palette',
      clearColorTitle: 'Remove color',
      clearIconTitle: 'Reset to default icon',
      colors: {
        red: 'Red', coral: 'Coral', orange: 'Orange', amber: 'Amber',
        yellow: 'Yellow', lime: 'Lime', green: 'Green', teal: 'Teal',
        cyan: 'Cyan', blue: 'Blue', indigo: 'Indigo', violet: 'Violet',
        pink: 'Pink', gray: 'Gray',
      },
    },
    ru: {
      lang: 'ru',
      chatTitle: 'Оформление чата',
      projectTitle: 'Оформление папки',
      chatKind: 'Чат',
      projectKind: 'Проект',
      colorTab: 'Цвет',
      iconTab: 'Иконки',
      paletteBtn: 'Палитра…',
      iconBtn: 'Иконка…',
      changeIconBtn: 'Сменить иконку',
      resetIcon: 'Сбросить иконку',
      noColor: 'Без цвета',
      resetAll: 'Сбросить всё',
      fillModeLabel: 'Стиль заливки',
      fillModes: {
        subtle: 'Мягкий',
        medium: 'Классика',
        strong: 'Яркий',
        icon: 'Только иконка',
      },
      presetsLabel: 'Быстрые цвета',
      recentColorsLabel: 'Недавние',
      nativePickerTitle: 'Системная палитра / Пипетка',
      searchPlaceholder: 'Поиск иконок (RU / EN)…',
      allCategory: 'Все',
      recentCategory: 'Недавние',
      noResults: 'Иконки не найдены',
      hoverHint: 'Нажми на иконку, чтобы применить',
      customColorTitle: 'Открыть произвольную палитру',
      clearColorTitle: 'Убрать цвет',
      clearIconTitle: 'Вернуть стандартную иконку',
      colors: {
        red: 'Красный', coral: 'Коралловый', orange: 'Оранжевый', amber: 'Янтарный',
        yellow: 'Жёлтый', lime: 'Лайм', green: 'Зелёный', teal: 'Бирюзовый',
        cyan: 'Голубой', blue: 'Синий', indigo: 'Индиго', violet: 'Фиолетовый',
        pink: 'Розовый', gray: 'Серый',
      },
    },
    uk: {
      lang: 'uk',
      chatTitle: 'Оформлення чату',
      projectTitle: 'Оформлення теки',
      chatKind: 'Чат',
      projectKind: 'Проєкт',
      colorTab: 'Колір',
      iconTab: 'Іконки',
      paletteBtn: 'Палітра…',
      iconBtn: 'Іконка…',
      changeIconBtn: 'Змінити іконку',
      resetIcon: 'Скинути іконку',
      noColor: 'Без кольору',
      resetAll: 'Скинути все',
      fillModeLabel: 'Стиль заливки',
      fillModes: {
        subtle: 'Мʼякий',
        medium: 'Класика',
        strong: 'Яскравий',
        icon: 'Лише іконка',
      },
      presetsLabel: 'Швидкі кольори',
      recentColorsLabel: 'Нещодавні',
      nativePickerTitle: 'Системна палітра / Піпетка',
      searchPlaceholder: 'Пошук іконок (UK / RU / EN)…',
      allCategory: 'Усі',
      recentCategory: 'Нещодавні',
      noResults: 'Іконки не знайдено',
      hoverHint: 'Натисни на іконку, щоб застосувати',
      customColorTitle: 'Відкрити довільну палітру',
      clearColorTitle: 'Прибрати колір',
      clearIconTitle: 'Повернути стандартну іконку',
      colors: {
        red: 'Червоний', coral: 'Кораловий', orange: 'Помаранчевий', amber: 'Бурштиновий',
        yellow: 'Жовтий', lime: 'Лайм', green: 'Зелений', teal: 'Бірюзовий',
        cyan: 'Блакитний', blue: 'Синій', indigo: 'Індиго', violet: 'Фіолетовий',
        pink: 'Рожевий', gray: 'Сірий',
      },
    },
  };

  function getStrings() {
    const lang = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').toLowerCase();
    if (lang.startsWith('uk')) return I18N.uk;
    if (lang.startsWith('ru')) return I18N.ru;
    return I18N.en;
  }

  const STRINGS = getStrings();

  const CONVERSATION_MENU_ITEM_SELECTOR = [
    '[data-testid="conversation-rename-menu-item"]',
    '[data-testid="conversation-pin-menu-item"]',
    '[data-testid="conversation-mark-read-menu-item"]',
    '[data-testid="conversation-delete-menu-item"]',
    '[data-testid="conversation-restore-menu-item"]',
    '[data-testid="conversation-archive-menu-item"]',
  ].join(',');

  const PROJECT_MENU_ITEM_SELECTOR = [
    '[data-testid="group-header-pin-item"]',
    '[data-testid="group-header-copy-item"]',
    '[data-testid="group-header-settings-item"]',
    '[data-testid="group-header-reveal-item"]',
    '[data-testid="group-header-archive-item"]',
  ].join(',');

  const CHAT_ROW_SELECTOR = '[data-cascade-id]';
  const PROJECT_CONTAINER_SELECTOR = '[data-testid="project-header-container"]';
  const PROJECT_HEADER_SELECTOR = '[data-testid="project-header"]';

  let state = createEmptyState();
  let catalog = { version: 1, total: 0, categories: [], icons: [] };
  let iconById = new Map();

  let lastMenuTarget = null; // { kind: 'chat'|'project', id, label, x, y, ts }
  let rafScheduled = false;
  let saveTimer = null;
  let disposed = false;
  let unsubState = null;
  let unsubOpenPicker = null;
  let activeStudio = null; // { root, target, tab, destroy }

  // --- Color math & theme utilities ---
  function normalizeHex(val) {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim().toLowerCase();
    if (!trimmed) return null;
    if (LEGACY_PRESET_HEX[trimmed]) return LEGACY_PRESET_HEX[trimmed];
    if (HEX6_RE.test(trimmed)) return trimmed;
    const m3 = HEX3_RE.exec(trimmed);
    if (m3) {
      const s = m3[1];
      return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`;
    }
    return null;
  }

  function hexToRgb(hex) {
    const norm = normalizeHex(hex);
    if (!norm) return null;
    const n = parseInt(norm.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return (
      '#' +
      [clamp(r), clamp(g), clamp(b)]
        .map((c) => c.toString(16).padStart(2, '0'))
        .join('')
    );
  }

  function rgbToHsv(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d) % 6;
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : d / max;
    return [h, s, max];
  }

  function hsvToRgb(h, s, v) {
    const c = v * s;
    const hp = (((h % 360) + 360) % 360) / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    let r = 0, g = 0, b = 0;
    if (hp < 1) { r = c; g = x; }
    else if (hp < 2) { r = x; g = c; }
    else if (hp < 3) { g = c; b = x; }
    else if (hp < 4) { g = x; b = c; }
    else if (hp < 5) { r = x; b = c; }
    else { r = c; b = x; }
    const m = v - c;
    return [
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255),
    ];
  }

  function mixRgb(a, b, t) {
    return [
      Math.round(a[0] * (1 - t) + b[0] * t),
      Math.round(a[1] * (1 - t) + b[1] * t),
      Math.round(a[2] * (1 - t) + b[2] * t),
    ];
  }

  function relativeLuminance(rgb) {
    const toLin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(rgb[0]) + 0.7152 * toLin(rgb[1]) + 0.0722 * toLin(rgb[2]);
  }

  function isLightTheme() {
    const html = document.documentElement;
    if (!html) return false;
    if (html.classList.contains('light')) return true;
    if (html.classList.contains('dark')) return false;
    if (html.style.colorScheme === 'light') return true;
    if (html.style.colorScheme === 'dark') return false;
    return false;
  }

  function computePaletteTokens(hex, fillMode) {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    const mode = VALID_FILL_MODES.has(fillMode) ? fillMode : 'medium';
    const light = isLightTheme();
    const baseSurface = light ? [255, 255, 255] : [24, 25, 30];

    const ratios = light
      ? {
          subtle: [0.13, 0.21, 0.28],
          medium: [0.22, 0.31, 0.39],
          strong: [0.46, 0.56, 0.64],
          icon: [0, 0, 0],
        }
      : {
          subtle: [0.16, 0.24, 0.31],
          medium: [0.28, 0.37, 0.44],
          strong: [0.54, 0.64, 0.72],
          icon: [0, 0, 0],
        };

    const [rBg, rHover, rSel] = ratios[mode];
    const bgRgb = mixRgb(baseSurface, rgb, rBg);
    const hoverRgb = mixRgb(baseSurface, rgb, rHover);
    const selRgb = mixRgb(baseSurface, rgb, rSel);

    // Ensure accent/icon tint stays visible on dark or light backgrounds
    const lumRaw = relativeLuminance(rgb);
    let accentRgb = rgb;
    if (!light && lumRaw < 0.14) {
      accentRgb = mixRgb(rgb, [255, 255, 255], 0.38);
    } else if (light && lumRaw > 0.76) {
      accentRgb = mixRgb(rgb, [20, 22, 28], 0.38);
    }

    const bgLum = relativeLuminance(bgRgb);
    const useDarkInk = bgLum > 0.44;
    const text = useDarkInk ? 'rgba(18, 19, 24, 0.90)' : 'rgba(255, 255, 255, 0.92)';
    const textStrong = useDarkInk ? '#0c0d11' : '#ffffff';
    const textMuted = useDarkInk ? 'rgba(18, 19, 24, 0.64)' : 'rgba(255, 255, 255, 0.68)';

    return {
      mode,
      bg: rgbToHex(bgRgb[0], bgRgb[1], bgRgb[2]),
      hover: rgbToHex(hoverRgb[0], hoverRgb[1], hoverRgb[2]),
      selected: rgbToHex(selRgb[0], selRgb[1], selRgb[2]),
      ring: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, ${light ? 0.76 : 0.80})`,
      accent: rgbToHex(accentRgb[0], accentRgb[1], accentRgb[2]),
      text,
      textStrong,
      textMuted,
    };
  }

  // --- State management ---
  function createEmptyState() {
    return {
      version: 2,
      chats: {},
      projects: {},
      recentColors: [],
      recentIcons: [],
    };
  }

  function sanitizeIconId(val) {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return ICON_ID_RE.test(trimmed) ? trimmed : null;
  }

  function sanitizeFillMode(val) {
    return typeof val === 'string' && VALID_FILL_MODES.has(val) ? val : undefined;
  }

  function sanitizeEntry(raw, allowLabel) {
    if (!raw || typeof raw !== 'object') return null;
    const out = {};
    const color = normalizeHex(raw.color);
    if (color) out.color = color;
    const fill = sanitizeFillMode(raw.fill);
    if (fill && fill !== 'medium') out.fill = fill;
    const icon = sanitizeIconId(raw.icon);
    if (icon) out.icon = icon;
    if (allowLabel && typeof raw.label === 'string' && raw.label.trim()) {
      out.label = raw.label.trim().slice(0, 140);
    }
    if (!out.color && !out.icon) return null;
    return out;
  }

  function sanitizeState(raw) {
    const out = createEmptyState();
    if (!raw || typeof raw !== 'object') return out;

    if (!raw.chats && !raw.projects && raw.version !== 2) {
      for (const [k, v] of Object.entries(raw)) {
        const hex = normalizeHex(v);
        if (typeof k === 'string' && k && hex) {
          out.chats[k] = { color: hex };
        }
      }
      return out;
    }

    if (raw.chats && typeof raw.chats === 'object') {
      for (const [k, v] of Object.entries(raw.chats)) {
        if (!k) continue;
        if (typeof v === 'string') {
          const hex = normalizeHex(v);
          if (hex) out.chats[k] = { color: hex };
        } else {
          const clean = sanitizeEntry(v, false);
          if (clean) out.chats[k] = clean;
        }
      }
    }

    if (raw.projects && typeof raw.projects === 'object') {
      for (const [k, v] of Object.entries(raw.projects)) {
        if (!k) continue;
        const clean = sanitizeEntry(v, true);
        if (clean) out.projects[k] = clean;
      }
    }

    if (Array.isArray(raw.recentColors)) {
      const seen = new Set();
      for (const c of raw.recentColors) {
        const hex = normalizeHex(c);
        if (hex && !seen.has(hex)) {
          seen.add(hex);
          out.recentColors.push(hex);
          if (out.recentColors.length >= 12) break;
        }
      }
    }

    if (Array.isArray(raw.recentIcons)) {
      const seen = new Set();
      for (const ic of raw.recentIcons) {
        const clean = sanitizeIconId(ic);
        if (clean && !seen.has(clean)) {
          seen.add(clean);
          out.recentIcons.push(clean);
          if (out.recentIcons.length >= 16) break;
        }
      }
    }

    return out;
  }

  function pushRecent(arr, val, maxLen) {
    if (!val) return arr;
    const next = arr.filter((x) => x !== val);
    next.unshift(val);
    return next.slice(0, maxLen);
  }

  function getEntry(kind, id, label) {
    const bucket = kind === 'project' ? state.projects : state.chats;
    if (id && bucket[id]) return bucket[id];
    if (kind === 'project' && label) {
      const labelKey = 'label:' + label;
      if (bucket[labelKey]) return bucket[labelKey];
      for (const entry of Object.values(bucket)) {
        if (entry && entry.label === label) return entry;
      }
    }
    return null;
  }

  function setEntryPatch(kind, id, patch, label, immediate) {
    if (!id) return;
    const bucketName = kind === 'project' ? 'projects' : 'chats';
    const bucket = state[bucketName];

    // If project was previously saved under label:<label> and now we have id:<uuid>, migrate cleanly
    let existing = bucket[id] ? { ...bucket[id] } : null;
    if (!existing && kind === 'project' && label && id.startsWith('id:')) {
      const fallbackKey = 'label:' + label;
      if (bucket[fallbackKey]) {
        existing = { ...bucket[fallbackKey] };
        delete bucket[fallbackKey];
      }
    }
    const next = existing || {};

    if (Object.prototype.hasOwnProperty.call(patch, 'color')) {
      const hex = normalizeHex(patch.color);
      if (!hex || patch.color === 'none' || (patch.toggle && next.color === hex)) {
        delete next.color;
      } else {
        next.color = hex;
        if (patch.recordRecent !== false) {
          state.recentColors = pushRecent(state.recentColors, hex, 12);
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(patch, 'fill')) {
      const fm = sanitizeFillMode(patch.fill);
      if (!fm || fm === 'medium') delete next.fill;
      else next.fill = fm;
    }

    if (Object.prototype.hasOwnProperty.call(patch, 'icon')) {
      const ic = sanitizeIconId(patch.icon);
      if (!ic || patch.icon === 'none') {
        delete next.icon;
      } else {
        next.icon = ic;
        state.recentIcons = pushRecent(state.recentIcons, ic, 16);
      }
    }

    if (kind === 'project' && typeof label === 'string' && label.trim()) {
      next.label = label.trim().slice(0, 140);
    }

    if (!next.color && !next.icon) {
      delete bucket[id];
    } else {
      bucket[id] = next;
    }

    paintEverything();
    scheduleSave(Boolean(immediate));
  }

  function scheduleSave(immediate) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (immediate) {
      void persistState();
      return;
    }
    saveTimer = setTimeout(() => {
      saveTimer = null;
      void persistState();
    }, 180);
  }

  async function persistState() {
    const snapshot = sanitizeState(state);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
    } catch (_) {}

    try {
      if (window.__agColorMod && typeof window.__agColorMod.saveState === 'function') {
        await window.__agColorMod.saveState(snapshot);
      }
    } catch (err) {
      console.warn('[AgBetterProjects] IPC saveState failed:', err);
    }
  }

  async function loadInitialData() {
    // 1. Load icon catalog
    try {
      if (window.__agColorMod && typeof window.__agColorMod.getCatalog === 'function') {
        const cat = await window.__agColorMod.getCatalog();
        if (cat && Array.isArray(cat.icons)) {
          setCatalog(cat);
        }
      } else if (window.__agBetterProjectsCatalog) {
        setCatalog(window.__agBetterProjectsCatalog);
      }
    } catch (err) {
      console.warn('[AgBetterProjects] Failed to load icon catalog:', err);
    }

    // 2. Load state
    try {
      if (window.__agColorMod && typeof window.__agColorMod.loadState === 'function') {
        const data = await window.__agColorMod.loadState();
        state = sanitizeState(data);
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
        } catch (_) {}
        return;
      }
    } catch (err) {
      console.warn('[AgBetterProjects] IPC loadState failed, falling back to localStorage:', err);
    }

    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
      if (saved) {
        state = sanitizeState(JSON.parse(saved));
      }
    } catch (_) {
      state = createEmptyState();
    }
  }

  function setCatalog(cat) {
    catalog = cat;
    iconById = new Map();
    for (const ic of cat.icons || []) {
      if (ic && ic.id) iconById.set(ic.id, ic);
    }
  }

  // --- DOM Resolution Helpers ---
  function targetElement(target) {
    if (target instanceof Element) return target;
    if (target && target.parentElement instanceof Element) return target.parentElement;
    return null;
  }

  function resolveProjectFromContainer(container) {
    if (!container) return null;
    const headerBtn = container.matches(PROJECT_HEADER_SELECTOR)
      ? container
      : container.querySelector(PROJECT_HEADER_SELECTOR);
    if (!headerBtn) return null;

    const label = (
      headerBtn.getAttribute('data-project-label') ||
      headerBtn.querySelector('.truncate')?.textContent ||
      headerBtn.textContent ||
      ''
    ).trim();

    let projectId = null;
    const addLink =
      container.querySelector('[data-testid="project-header-actions"] a[href*="project="]') ||
      container.querySelector('a[href*="project="]');
    if (addLink) {
      try {
        const u = new URL(addLink.getAttribute('href') || '', window.location.href);
        projectId = u.searchParams.get('project');
      } catch (_) {}
    }

    const id = projectId ? 'id:' + projectId : label ? 'label:' + label : null;
    if (!id) return null;
    return { kind: 'project', id, label, container, headerBtn };
  }

  function resolveChatFromRow(row) {
    if (!row) return null;
    const id = row.getAttribute('data-cascade-id');
    if (!id) return null;
    const link = row.querySelector('a[aria-label]');
    const titleSpan = row.querySelector('.truncate');
    const label = (link?.getAttribute('aria-label') || titleSpan?.textContent || '').trim().slice(0, 120);
    return { kind: 'chat', id, label, row };
  }

  // --- Icon DOM Rendering (100% React-Safe) ---
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function createIconNode(iconMeta, sizePx, extraClass) {
    if (!iconMeta) return null;
    if (iconMeta.kind === 'url' && iconMeta.src) {
      const img = document.createElement('img');
      img.src = iconMeta.src;
      img.width = sizePx;
      img.height = sizePx;
      img.alt = '';
      img.draggable = false;
      img.loading = 'lazy';
      img.decoding = 'async';
      img.className = extraClass ? `ag-bp-icon-img ${extraClass}` : 'ag-bp-icon-img';
      return img;
    }
    if (iconMeta.kind === 'svg' && iconMeta.d) {
      const svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', iconMeta.vb || '0 -960 960 960');
      svg.setAttribute('width', String(sizePx));
      svg.setAttribute('height', String(sizePx));
      svg.setAttribute('fill', 'currentColor');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('class', extraClass ? `ag-bp-icon-svg ${extraClass}` : 'ag-bp-icon-svg');
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', iconMeta.d);
      svg.appendChild(path);
      return svg;
    }
    return null;
  }

  function createCheckSvg(className) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('class', className || 'ag-color-swatch-check');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M3.5 8.5L6.5 11.5L12.5 4.5');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2.2');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    return svg;
  }

  function createSmallSvg(pathD, viewBox, className) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', viewBox || '0 -960 960 960');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('aria-hidden', 'true');
    if (className) svg.setAttribute('class', className);
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', pathD);
    svg.appendChild(path);
    return svg;
  }

  function applyColorVars(el, hex, fillMode) {
    if (!hex) {
      el.removeAttribute('data-ag-color');
      el.removeAttribute('data-ag-fill');
      el.style.removeProperty('--ag-bg');
      el.style.removeProperty('--ag-hover');
      el.style.removeProperty('--ag-selected');
      el.style.removeProperty('--ag-ring');
      el.style.removeProperty('--ag-accent');
      el.style.removeProperty('--ag-text');
      el.style.removeProperty('--ag-text-strong');
      el.style.removeProperty('--ag-text-muted');
      return;
    }
    const tokens = computePaletteTokens(hex, fillMode);
    if (!tokens) return;
    el.setAttribute('data-ag-color', hex);
    el.setAttribute('data-ag-fill', tokens.mode);
    el.style.setProperty('--ag-bg', tokens.bg);
    el.style.setProperty('--ag-hover', tokens.hover);
    el.style.setProperty('--ag-selected', tokens.selected);
    el.style.setProperty('--ag-ring', tokens.ring);
    el.style.setProperty('--ag-accent', tokens.accent);
    el.style.setProperty('--ag-text', tokens.text);
    el.style.setProperty('--ag-text-strong', tokens.textStrong);
    el.style.setProperty('--ag-text-muted', tokens.textMuted);
  }

  function syncCustomIconHost(host, iconId, sizePx, wrapperClass, hideNative) {
    const iconMeta = iconId ? iconById.get(iconId) : null;
    const existing = host.querySelector(`:scope > .${wrapperClass}`);
    if (!iconMeta) {
      host.removeAttribute('data-ag-hide-native-icon');
      if (existing) existing.remove();
      return false;
    }
    if (hideNative) {
      host.setAttribute('data-ag-hide-native-icon', 'true');
    } else {
      host.removeAttribute('data-ag-hide-native-icon');
    }
    if (existing && existing.getAttribute('data-ag-rendered-icon') === iconId) {
      return true;
    }
    const wrap = existing || document.createElement('span');
    wrap.className = `ag-bp-custom-icon ${wrapperClass}`;
    wrap.setAttribute('data-ag-rendered-icon', iconId);
    wrap.setAttribute('aria-hidden', 'true');
    wrap.textContent = '';
    const node = createIconNode(iconMeta, sizePx, '');
    if (node) wrap.appendChild(node);
    if (!existing) {
      host.appendChild(wrap);
    }
    return true;
  }

  // --- Paint Chats ---
  function findChatTitleLine(row) {
    // Structure in main.js:
    // div[data-cascade-id] > a (overlay) + div.relative.flex.gap-2.grow.min-w-0 > ... > div.flex.flex-col > div.flex.items-center.gap-1.5
    const contentDiv = row.querySelector(':scope > div.grow, :scope > div.relative.flex.min-w-0');
    if (!contentDiv) return null;
    const col = contentDiv.querySelector(':scope > div.flex-col');
    if (col) {
      const line = col.querySelector(':scope > div.flex');
      if (line) return line;
    }
    return contentDiv;
  }

  function applyStyleToChatRow(row) {
    const id = row.getAttribute('data-cascade-id');
    if (!id) return;
    const entry = state.chats[id] || null;
    applyColorVars(row, entry?.color || null, entry?.fill);

    const iconId = entry?.icon || null;
    const titleLine = findChatTitleLine(row);
    if (titleLine) {
      const applied = syncCustomIconHost(titleLine, iconId, 15, 'ag-bp-chat-icon', false);
      if (applied) {
        row.setAttribute('data-ag-icon', iconId);
      } else {
        row.removeAttribute('data-ag-icon');
      }
    } else if (!iconId) {
      row.removeAttribute('data-ag-icon');
    }
  }

  // --- Paint Project Folders ---
  function applyStyleToProjectContainer(container) {
    const info = resolveProjectFromContainer(container);
    if (!info) return;
    const { id, label, headerBtn } = info;
    const entry = getEntry('project', id, label);

    applyColorVars(headerBtn, entry?.color || null, entry?.fill);
    if (entry?.color) {
      container.setAttribute('data-ag-project-colored', entry.fill || 'medium');
      const tokens = computePaletteTokens(entry.color, entry.fill);
      if (tokens) {
        container.style.setProperty('--ag-bg', tokens.bg);
        container.style.setProperty('--ag-hover', tokens.hover);
        container.style.setProperty('--ag-accent', tokens.accent);
        container.style.setProperty('--ag-text', tokens.text);
      }
    } else {
      container.removeAttribute('data-ag-project-colored');
      container.style.removeProperty('--ag-bg');
      container.style.removeProperty('--ag-hover');
      container.style.removeProperty('--ag-accent');
      container.style.removeProperty('--ag-text');
    }

    const iconOuter = headerBtn.querySelector('[data-testid="project-header-icon"]');
    const iconSlot = iconOuter?.querySelector(':scope > span') || iconOuter;
    const iconId = entry?.icon || null;
    if (iconSlot) {
      const applied = syncCustomIconHost(iconSlot, iconId, 16, 'ag-bp-project-icon', true);
      if (applied) {
        headerBtn.setAttribute('data-ag-icon', iconId);
      } else {
        headerBtn.removeAttribute('data-ag-icon');
      }
    } else if (!iconId) {
      headerBtn.removeAttribute('data-ag-icon');
    }
  }

  // Sync pinned conversation project subtitle glyphs ([data-project-glyph]) with project styles
  function paintProjectSubtitles() {
    const byLabel = new Map();
    for (const [key, entry] of Object.entries(state.projects || {})) {
      if (!entry) continue;
      if (entry.label) byLabel.set(entry.label, entry);
      if (key.startsWith('label:')) byLabel.set(key.slice(6), entry);
    }

    const glyphs = document.querySelectorAll('[data-project-glyph]');
    for (let i = 0; i < glyphs.length; i++) {
      const glyph = glyphs[i];
      const host = glyph.parentElement;
      if (!host) continue;
      const labelSpan = glyph.nextElementSibling;
      const projLabel = labelSpan ? labelSpan.textContent.trim() : '';
      const entry = projLabel ? byLabel.get(projLabel) : null;

      if (entry?.color) {
        const tokens = computePaletteTokens(entry.color, entry.fill);
        if (tokens) {
          host.style.setProperty('--ag-sub-accent', tokens.accent);
          host.setAttribute('data-ag-sub-colored', 'true');
        }
      } else {
        host.removeAttribute('data-ag-sub-colored');
        host.style.removeProperty('--ag-sub-accent');
      }

      syncCustomIconHost(host, entry?.icon || null, 13, 'ag-bp-subtitle-icon', true);
    }
  }

  function paintEverything() {
    const chatRows = document.querySelectorAll(CHAT_ROW_SELECTOR);
    for (let i = 0; i < chatRows.length; i++) {
      applyStyleToChatRow(chatRows[i]);
    }
    const projContainers = document.querySelectorAll(PROJECT_CONTAINER_SELECTOR);
    for (let i = 0; i < projContainers.length; i++) {
      applyStyleToProjectContainer(projContainers[i]);
    }
    paintProjectSubtitles();
  }

  // --- Dropdown (⋮) Menu Injection ---
  function closeOpenMenu(popup) {
    const target = popup || document.activeElement || document.body;
    try {
      const esc = new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true,
        composed: true,
      });
      target.dispatchEvent(esc);
    } catch (_) {}
  }

  function resolveMenuTarget(expectedKind) {
    if (lastMenuTarget && lastMenuTarget.kind === expectedKind && Date.now() - lastMenuTarget.ts < 12000) {
      return lastMenuTarget;
    }
    const active = document.activeElement;
    if (active instanceof Element) {
      if (expectedKind === 'chat') {
        const row = active.closest(CHAT_ROW_SELECTOR);
        const info = resolveChatFromRow(row);
        if (info) return { ...info, x: 0, y: 0, ts: Date.now() };
      } else if (expectedKind === 'project') {
        const container = active.closest(PROJECT_CONTAINER_SELECTOR);
        const info = resolveProjectFromContainer(container);
        if (info) return { ...info, x: 0, y: 0, ts: Date.now() };
      }
    }
    return lastMenuTarget && lastMenuTarget.kind === expectedKind ? lastMenuTarget : null;
  }

  function syncMenuSectionState(section, target) {
    section.dataset.targetKind = target.kind;
    section.dataset.targetId = target.id;
    section.dataset.targetLabel = target.label || '';

    const entry = getEntry(target.kind, target.id, target.label);
    const activeColor = entry?.color || null;
    const activeIcon = entry?.icon || null;
    const titleBase = target.kind === 'project' ? STRINGS.projectTitle : STRINGS.chatTitle;

    const labelEl = section.querySelector('.ag-color-menu-label');
    const caption = activeColor ? `${titleBase} · ${activeColor.toUpperCase()}` : titleBase;
    section.dataset.defaultCaption = caption;
    if (labelEl) labelEl.textContent = caption;

    const buttons = section.querySelectorAll('.ag-color-swatch[data-color-hex]');
    buttons.forEach((btn) => {
      const hex = btn.dataset.colorHex;
      const isActive = Boolean(activeColor && hex === activeColor);
      btn.setAttribute('data-active', isActive ? 'true' : 'false');
      const existingCheck = btn.querySelector('.ag-color-swatch-check');
      if (isActive && !existingCheck) {
        btn.appendChild(createCheckSvg('ag-color-swatch-check'));
      } else if (!isActive && existingCheck) {
        existingCheck.remove();
      }
    });

    const iconBtn = section.querySelector('.ag-bp-menu-icon-btn');
    if (iconBtn) {
      const previewSlot = iconBtn.querySelector('.ag-bp-menu-icon-preview');
      const textSlot = iconBtn.querySelector('.ag-bp-menu-icon-text');
      if (previewSlot) {
        previewSlot.textContent = '';
        const iconMeta = activeIcon ? iconById.get(activeIcon) : null;
        if (iconMeta) {
          const node = createIconNode(iconMeta, 14, '');
          if (node) previewSlot.appendChild(node);
        } else {
          previewSlot.appendChild(
            createSmallSvg(
              'M480-80q-82 0-155-31.5t-127.5-86Q143-252 111.5-325T80-480q0-83 32.5-156t88-127Q256-817 330-848.5T488-880q80 0 151 27.5t124.5 76q53.5 48.5 85 115T880-518q0 115-70 176.5T640-280h-74q-9 0-12.5 5t-3.5 11q0 12 15 34.5t15 51.5q0 50-27.5 74T480-80Zm-220-400q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm120-160q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm200 0q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Zm120 160q26 0 43-17t17-43q0-26-17-43t-43-17q-26 0-43 17t-17 43q0 26 17 43t43 17Z',
              '0 -960 960 960',
              'ag-bp-mini-svg'
            )
          );
        }
      }
      if (textSlot) {
        const iconMeta = activeIcon ? iconById.get(activeIcon) : null;
        textSlot.textContent = iconMeta ? iconMeta.name : STRINGS.iconBtn;
      }
    }
  }

  function buildMenuSection(popup, target) {
    const wrapper = document.createElement('div');
    wrapper.className = 'ag-color-menu-wrap';

    const sep = document.createElement('div');
    sep.className = 'ag-color-menu-sep';
    wrapper.appendChild(sep);

    const section = document.createElement('div');
    section.className = 'ag-color-menu-section';

    const stopProp = (e) => e.stopPropagation();
    section.addEventListener('pointerdown', stopProp);
    section.addEventListener('mousedown', stopProp);

    const header = document.createElement('div');
    header.className = 'ag-color-menu-header';
    const labelEl = document.createElement('span');
    labelEl.className = 'ag-color-menu-label';
    header.appendChild(labelEl);
    section.appendChild(header);

    const swatches = document.createElement('div');
    swatches.className = 'ag-color-menu-swatches';

    for (const item of MENU_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-color-swatch';
      btn.dataset.colorHex = item.hex;
      const colorLabel = STRINGS.colors[item.id] || item.id;
      btn.title = colorLabel;
      btn.setAttribute('aria-label', colorLabel);
      btn.style.backgroundColor = item.hex;

      btn.addEventListener('mouseenter', () => {
        labelEl.textContent = colorLabel;
      });
      btn.addEventListener('mouseleave', () => {
        labelEl.textContent = section.dataset.defaultCaption || '';
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const curKind = section.dataset.targetKind || target.kind;
        const curId = section.dataset.targetId || target.id;
        const curLabel = section.dataset.targetLabel || target.label;
        setEntryPatch(curKind, curId, { color: item.hex, toggle: true }, curLabel, true);
        closeOpenMenu(popup);
      });
      swatches.appendChild(btn);
    }

    // Custom palette trigger swatch
    const wheelBtn = document.createElement('button');
    wheelBtn.type = 'button';
    wheelBtn.className = 'ag-color-swatch ag-color-swatch-wheel';
    wheelBtn.title = STRINGS.customColorTitle;
    wheelBtn.setAttribute('aria-label', STRINGS.customColorTitle);
    wheelBtn.addEventListener('mouseenter', () => {
      labelEl.textContent = STRINGS.paletteBtn;
    });
    wheelBtn.addEventListener('mouseleave', () => {
      labelEl.textContent = section.dataset.defaultCaption || '';
    });
    wheelBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = wheelBtn.getBoundingClientRect();
      const curTarget = {
        kind: section.dataset.targetKind || target.kind,
        id: section.dataset.targetId || target.id,
        label: section.dataset.targetLabel || target.label,
        x: rect.right,
        y: rect.top,
      };
      closeOpenMenu(popup);
      setTimeout(() => openStudio(curTarget, 'color'), 20);
    });
    swatches.appendChild(wheelBtn);

    // Clear color swatch
    const noneBtn = document.createElement('button');
    noneBtn.type = 'button';
    noneBtn.className = 'ag-color-swatch ag-color-swatch-none';
    noneBtn.title = STRINGS.clearColorTitle;
    noneBtn.setAttribute('aria-label', STRINGS.noColor);
    noneBtn.addEventListener('mouseenter', () => {
      labelEl.textContent = STRINGS.noColor;
    });
    noneBtn.addEventListener('mouseleave', () => {
      labelEl.textContent = section.dataset.defaultCaption || '';
    });
    noneBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setEntryPatch(
        section.dataset.targetKind || target.kind,
        section.dataset.targetId || target.id,
        { color: 'none' },
        section.dataset.targetLabel || target.label,
        true
      );
      closeOpenMenu(popup);
    });
    swatches.appendChild(noneBtn);
    section.appendChild(swatches);

    // Compact action buttons row: Palette + Icon picker
    const actionsRow = document.createElement('div');
    actionsRow.className = 'ag-bp-menu-actions';

    const palAction = document.createElement('button');
    palAction.type = 'button';
    palAction.className = 'ag-bp-menu-btn';
    palAction.textContent = STRINGS.paletteBtn;
    palAction.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = palAction.getBoundingClientRect();
      const curTarget = {
        kind: section.dataset.targetKind || target.kind,
        id: section.dataset.targetId || target.id,
        label: section.dataset.targetLabel || target.label,
        x: rect.right,
        y: rect.top,
      };
      closeOpenMenu(popup);
      setTimeout(() => openStudio(curTarget, 'color'), 20);
    });

    const iconAction = document.createElement('button');
    iconAction.type = 'button';
    iconAction.className = 'ag-bp-menu-btn ag-bp-menu-icon-btn';
    const previewSlot = document.createElement('span');
    previewSlot.className = 'ag-bp-menu-icon-preview';
    const textSlot = document.createElement('span');
    textSlot.className = 'ag-bp-menu-icon-text';
    iconAction.appendChild(previewSlot);
    iconAction.appendChild(textSlot);
    iconAction.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = iconAction.getBoundingClientRect();
      const curTarget = {
        kind: section.dataset.targetKind || target.kind,
        id: section.dataset.targetId || target.id,
        label: section.dataset.targetLabel || target.label,
        x: rect.right,
        y: rect.top,
      };
      closeOpenMenu(popup);
      setTimeout(() => openStudio(curTarget, 'icon'), 20);
    });

    actionsRow.appendChild(palAction);
    actionsRow.appendChild(iconAction);
    section.appendChild(actionsRow);

    wrapper.appendChild(section);
    syncMenuSectionState(section, target);
    return wrapper;
  }

  function injectIntoMenusBySelector(selector, expectedKind) {
    const markerItems = document.querySelectorAll(selector);
    if (!markerItems.length) return;

    const processedContainers = new Set();
    for (let i = 0; i < markerItems.length; i++) {
      const item = markerItems[i];
      const listContainer = item.parentElement;
      if (!listContainer || processedContainers.has(listContainer)) continue;
      processedContainers.add(listContainer);

      const target = resolveMenuTarget(expectedKind);
      if (!target || !target.id) continue;

      const popup = item.closest('[data-testid="context-menu-popup"], [role="menu"], .agy-overlay') || listContainer;
      const existingWrap = listContainer.querySelector(':scope > .ag-color-menu-wrap');
      if (existingWrap) {
        const sec = existingWrap.querySelector('.ag-color-menu-section');
        if (sec && (sec.dataset.targetId !== target.id || sec.dataset.targetKind !== target.kind)) {
          syncMenuSectionState(sec, target);
        }
        continue;
      }

      const wrap = buildMenuSection(popup, target);
      listContainer.appendChild(wrap);
    }
  }

  function injectIntoAllMenus() {
    injectIntoMenusBySelector(CONVERSATION_MENU_ITEM_SELECTOR, 'chat');
    injectIntoMenusBySelector(PROJECT_MENU_ITEM_SELECTOR, 'project');
  }

  // --- Floating Appearance Studio (Arbitrary Color Palette + Categorized Searchable Icons) ---
  function closeStudio() {
    if (!activeStudio) return;
    try {
      activeStudio.destroy();
    } catch (_) {}
    activeStudio = null;
  }

  function openStudio(target, initialTab) {
    if (!target || !target.id) return;
    closeStudio();

    const kind = target.kind === 'project' ? 'project' : 'chat';
    const id = target.id;
    const label = target.label || (kind === 'project' ? STRINGS.projectKind : STRINGS.chatKind);

    let currentTab = initialTab === 'icon' ? 'icon' : 'color';
    let searchQuery = '';
    let selectedCategory = 'all';

    // Read current color -> initialize HSV state
    const existing = getEntry(kind, id, label);
    const startHex = existing?.color || '#4a90e2';
    const startRgb = hexToRgb(startHex) || [74, 144, 226];
    let [curH, curS, curV] = rgbToHsv(startRgb[0], startRgb[1], startRgb[2]);

    const backdrop = document.createElement('div');
    backdrop.id = 'ag-bp-studio-backdrop';
    backdrop.className = 'ag-bp-studio-backdrop';

    const panel = document.createElement('div');
    panel.id = 'ag-bp-studio-panel';
    panel.className = 'ag-bp-studio-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', kind === 'project' ? STRINGS.projectTitle : STRINGS.chatTitle);

    const stopProp = (e) => e.stopPropagation();
    panel.addEventListener('pointerdown', stopProp);
    panel.addEventListener('mousedown', stopProp);
    panel.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') e.stopPropagation();
    });

    // Header
    const header = document.createElement('div');
    header.className = 'ag-bp-studio-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'ag-bp-studio-title-wrap';

    const kindPill = document.createElement('span');
    kindPill.className = 'ag-bp-studio-kind';
    kindPill.textContent = kind === 'project' ? STRINGS.projectKind : STRINGS.chatKind;

    const targetNameEl = document.createElement('span');
    targetNameEl.className = 'ag-bp-studio-target-name';
    targetNameEl.textContent = label;
    targetNameEl.title = label;

    titleWrap.appendChild(kindPill);
    titleWrap.appendChild(targetNameEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ag-bp-studio-close';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeStudio);

    header.appendChild(titleWrap);
    header.appendChild(closeBtn);
    panel.appendChild(header);

    // Live Preview Bar
    const previewBar = document.createElement('div');
    previewBar.className = 'ag-bp-preview-bar';
    const previewRow = document.createElement('div');
    previewRow.className = 'ag-bp-preview-row';
    const previewIconWrap = document.createElement('span');
    previewIconWrap.className = 'ag-bp-preview-icon';
    const previewText = document.createElement('span');
    previewText.className = 'ag-bp-preview-text';
    previewText.textContent = label;
    const previewHexBadge = document.createElement('span');
    previewHexBadge.className = 'ag-bp-preview-hex';
    previewRow.appendChild(previewIconWrap);
    previewRow.appendChild(previewText);
    previewRow.appendChild(previewHexBadge);
    previewBar.appendChild(previewRow);
    panel.appendChild(previewBar);

    // Tabs
    const tabsRow = document.createElement('div');
    tabsRow.className = 'ag-bp-tabs';

    const colorTabBtn = document.createElement('button');
    colorTabBtn.type = 'button';
    colorTabBtn.className = 'ag-bp-tab';
    colorTabBtn.textContent = STRINGS.colorTab;

    const iconTabBtn = document.createElement('button');
    iconTabBtn.type = 'button';
    iconTabBtn.className = 'ag-bp-tab';
    iconTabBtn.textContent = `${STRINGS.iconTab} (${catalog.icons.length})`;

    tabsRow.appendChild(colorTabBtn);
    tabsRow.appendChild(iconTabBtn);
    panel.appendChild(tabsRow);

    // Body container
    const body = document.createElement('div');
    body.className = 'ag-bp-studio-body';
    panel.appendChild(body);

    // === COLOR TAB DOM ===
    const colorPane = document.createElement('div');
    colorPane.className = 'ag-bp-color-pane';

    // 2D SV Picker Box
    const svBox = document.createElement('div');
    svBox.className = 'ag-bp-sv-box';
    const svWhite = document.createElement('div');
    svWhite.className = 'ag-bp-sv-white';
    const svBlack = document.createElement('div');
    svBlack.className = 'ag-bp-sv-black';
    const svCursor = document.createElement('div');
    svCursor.className = 'ag-bp-sv-cursor';
    svBox.appendChild(svWhite);
    svBox.appendChild(svBlack);
    svBox.appendChild(svCursor);
    colorPane.appendChild(svBox);

    // Hue Slider
    const hueTrack = document.createElement('div');
    hueTrack.className = 'ag-bp-hue-track';
    const hueThumb = document.createElement('div');
    hueThumb.className = 'ag-bp-hue-thumb';
    hueTrack.appendChild(hueThumb);
    colorPane.appendChild(hueTrack);

    // Hex + Native Eyedropper + Clear Color row
    const hexRow = document.createElement('div');
    hexRow.className = 'ag-bp-hex-row';

    const hexPreviewDot = document.createElement('label');
    hexPreviewDot.className = 'ag-bp-native-color-wrap';
    hexPreviewDot.title = STRINGS.nativePickerTitle;
    const nativeColorInput = document.createElement('input');
    nativeColorInput.type = 'color';
    nativeColorInput.className = 'ag-bp-native-color';
    nativeColorInput.value = startHex;
    hexPreviewDot.appendChild(nativeColorInput);

    const hexInput = document.createElement('input');
    hexInput.type = 'text';
    hexInput.className = 'ag-bp-hex-input';
    hexInput.maxLength = 7;
    hexInput.spellcheck = false;
    hexInput.placeholder = '#4A90E2';
    hexInput.value = (existing?.color || startHex).toUpperCase();

    const clearColorBtn = document.createElement('button');
    clearColorBtn.type = 'button';
    clearColorBtn.className = 'ag-bp-secondary-btn';
    clearColorBtn.textContent = STRINGS.noColor;

    hexRow.appendChild(hexPreviewDot);
    hexRow.appendChild(hexInput);
    hexRow.appendChild(clearColorBtn);
    colorPane.appendChild(hexRow);

    // Fill Style Segmented Control
    const fillSection = document.createElement('div');
    fillSection.className = 'ag-bp-sub-section';
    const fillLabel = document.createElement('div');
    fillLabel.className = 'ag-bp-sub-label';
    fillLabel.textContent = STRINGS.fillModeLabel;
    const fillGroup = document.createElement('div');
    fillGroup.className = 'ag-bp-fill-group';

    const fillButtons = new Map();
    for (const modeId of ['subtle', 'medium', 'strong', 'icon']) {
      const fb = document.createElement('button');
      fb.type = 'button';
      fb.className = 'ag-bp-fill-btn';
      fb.dataset.mode = modeId;
      fb.textContent = STRINGS.fillModes[modeId] || modeId;
      fb.addEventListener('click', () => {
        const cur = getEntry(kind, id, label);
        const targetHex = cur?.color || rgbToHex(...hsvToRgb(curH, curS, curV));
        setEntryPatch(kind, id, { color: targetHex, fill: modeId }, label, true);
        refreshAllUI();
      });
      fillButtons.set(modeId, fb);
      fillGroup.appendChild(fb);
    }
    fillSection.appendChild(fillLabel);
    fillSection.appendChild(fillGroup);
    colorPane.appendChild(fillSection);

    // Recent Colors section
    const recentColorsSection = document.createElement('div');
    recentColorsSection.className = 'ag-bp-sub-section';
    const recentColorsLabel = document.createElement('div');
    recentColorsLabel.className = 'ag-bp-sub-label';
    recentColorsLabel.textContent = STRINGS.recentColorsLabel;
    const recentColorsGrid = document.createElement('div');
    recentColorsGrid.className = 'ag-bp-swatch-grid';
    recentColorsSection.appendChild(recentColorsLabel);
    recentColorsSection.appendChild(recentColorsGrid);
    colorPane.appendChild(recentColorsSection);

    // Quick Presets section
    const presetsSection = document.createElement('div');
    presetsSection.className = 'ag-bp-sub-section';
    const presetsLabel = document.createElement('div');
    presetsLabel.className = 'ag-bp-sub-label';
    presetsLabel.textContent = STRINGS.presetsLabel;
    const presetsGrid = document.createElement('div');
    presetsGrid.className = 'ag-bp-swatch-grid';
    presetsSection.appendChild(presetsLabel);
    presetsSection.appendChild(presetsGrid);
    colorPane.appendChild(presetsSection);

    // === ICON TAB DOM ===
    const iconPane = document.createElement('div');
    iconPane.className = 'ag-bp-icon-pane';

    // Search bar
    const searchWrap = document.createElement('div');
    searchWrap.className = 'ag-bp-search-wrap';
    const searchIcon = createSmallSvg(
      'M784-120 532-372q-30 24-69 38t-83 14q-109 0-184.5-75.5T120-580q0-109 75.5-184.5T380-840q109 0 184.5 75.5T640-580q0 44-14 83t-38 69l252 252-56 56ZM380-400q75 0 127.5-52.5T560-580q0-75-52.5-127.5T380-760q-75 0-127.5 52.5T200-580q0 75 52.5 127.5T380-400Z',
      '0 -960 960 960',
      'ag-bp-search-icon'
    );
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'ag-bp-search-input';
    searchInput.placeholder = STRINGS.searchPlaceholder;
    searchInput.autocomplete = 'off';
    searchInput.spellcheck = false;

    const searchCount = document.createElement('span');
    searchCount.className = 'ag-bp-search-count';

    const searchClear = document.createElement('button');
    searchClear.type = 'button';
    searchClear.className = 'ag-bp-search-clear';
    searchClear.textContent = '×';
    searchClear.hidden = true;
    searchClear.addEventListener('click', () => {
      searchQuery = '';
      searchInput.value = '';
      searchClear.hidden = true;
      renderIconGrid();
      searchInput.focus();
    });

    searchWrap.appendChild(searchIcon);
    searchWrap.appendChild(searchInput);
    searchWrap.appendChild(searchCount);
    searchWrap.appendChild(searchClear);
    iconPane.appendChild(searchWrap);

    // Two-column layout: vertical category sidebar + icon grid
    const iconSplit = document.createElement('div');
    iconSplit.className = 'ag-bp-icon-split';

    const catBar = document.createElement('div');
    catBar.className = 'ag-bp-cat-bar';

    const iconGrid = document.createElement('div');
    iconGrid.className = 'ag-bp-icon-grid';

    iconSplit.appendChild(catBar);
    iconSplit.appendChild(iconGrid);
    iconPane.appendChild(iconSplit);

    // Icon Footer
    const iconFooter = document.createElement('div');
    iconFooter.className = 'ag-bp-icon-footer';
    const iconStatus = document.createElement('span');
    iconStatus.className = 'ag-bp-icon-status';
    iconStatus.textContent = STRINGS.hoverHint;

    const resetIconBtn = document.createElement('button');
    resetIconBtn.type = 'button';
    resetIconBtn.className = 'ag-bp-secondary-btn';
    resetIconBtn.textContent = STRINGS.resetIcon;
    resetIconBtn.addEventListener('click', () => {
      setEntryPatch(kind, id, { icon: 'none' }, label, true);
      refreshAllUI();
    });

    iconFooter.appendChild(iconStatus);
    iconFooter.appendChild(resetIconBtn);
    iconPane.appendChild(iconFooter);

    body.appendChild(colorPane);
    body.appendChild(iconPane);

    // --- Interactive Color Picker Logic ---
    function syncColorWidgetsFromHsv(applyToModel, recordRecent, immediateSave) {
      const rgb = hsvToRgb(curH, curS, curV);
      const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
      const pureHueRgb = hsvToRgb(curH, 1, 1);
      const pureHueHex = rgbToHex(pureHueRgb[0], pureHueRgb[1], pureHueRgb[2]);

      svBox.style.backgroundColor = pureHueHex;
      svCursor.style.left = `${Math.max(0, Math.min(100, curS * 100))}%`;
      svCursor.style.top = `${Math.max(0, Math.min(100, (1 - curV) * 100))}%`;
      svCursor.style.backgroundColor = hex;

      hueThumb.style.left = `${Math.max(0, Math.min(100, (curH / 360) * 100))}%`;
      hueThumb.style.backgroundColor = pureHueHex;

      hexPreviewDot.style.backgroundColor = hex;
      nativeColorInput.value = hex;
      if (document.activeElement !== hexInput) {
        hexInput.value = hex.toUpperCase();
      }

      if (applyToModel) {
        setEntryPatch(kind, id, { color: hex, recordRecent }, label, immediateSave);
        refreshPreviewAndBadges();
      }
    }

    function selectHex(hex, immediate) {
      const norm = normalizeHex(hex);
      if (!norm) return;
      const rgb = hexToRgb(norm);
      if (!rgb) return;
      [curH, curS, curV] = rgbToHsv(rgb[0], rgb[1], rgb[2]);
      syncColorWidgetsFromHsv(true, true, immediate);
      renderColorSwatches();
    }

    function bindDragTrack(el, onUpdate, onEnd) {
      let dragging = false;
      const handleMove = (e) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        onUpdate(rx, ry);
      };
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragging = true;
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        handleMove(e);
      });
      el.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        handleMove(e);
      });
      const finish = (e) => {
        if (!dragging) return;
        dragging = false;
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}
        onEnd();
      };
      el.addEventListener('pointerup', finish);
      el.addEventListener('pointercancel', finish);
    }

    bindDragTrack(
      svBox,
      (rx, ry) => {
        curS = rx;
        curV = 1 - ry;
        syncColorWidgetsFromHsv(true, false, false);
      },
      () => {
        syncColorWidgetsFromHsv(true, true, true);
        renderColorSwatches();
      }
    );

    bindDragTrack(
      hueTrack,
      (rx) => {
        curH = rx * 360;
        syncColorWidgetsFromHsv(true, false, false);
      },
      () => {
        syncColorWidgetsFromHsv(true, true, true);
        renderColorSwatches();
      }
    );

    nativeColorInput.addEventListener('input', () => {
      selectHex(nativeColorInput.value, false);
    });
    nativeColorInput.addEventListener('change', () => {
      selectHex(nativeColorInput.value, true);
    });

    hexInput.addEventListener('input', () => {
      let v = hexInput.value.trim();
      if (v && !v.startsWith('#')) v = '#' + v;
      const norm = normalizeHex(v);
      if (norm) {
        const rgb = hexToRgb(norm);
        [curH, curS, curV] = rgbToHsv(rgb[0], rgb[1], rgb[2]);
        syncColorWidgetsFromHsv(true, true, false);
        renderColorSwatches();
      }
    });
    hexInput.addEventListener('blur', () => {
      const entry = getEntry(kind, id, label);
      hexInput.value = (entry?.color || rgbToHex(...hsvToRgb(curH, curS, curV))).toUpperCase();
      void persistState();
    });

    clearColorBtn.addEventListener('click', () => {
      setEntryPatch(kind, id, { color: 'none' }, label, true);
      refreshAllUI();
    });

    function renderColorSwatches() {
      const entry = getEntry(kind, id, label);
      const activeColor = entry?.color || null;

      // Recent colors
      recentColorsGrid.textContent = '';
      const recents = state.recentColors || [];
      recentColorsSection.hidden = recents.length === 0;
      for (const hex of recents) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ag-bp-grid-swatch';
        btn.style.backgroundColor = hex;
        btn.title = hex.toUpperCase();
        const isActive = activeColor === hex;
        btn.setAttribute('data-active', isActive ? 'true' : 'false');
        if (isActive) btn.appendChild(createCheckSvg('ag-color-swatch-check'));
        btn.addEventListener('click', () => selectHex(hex, true));
        recentColorsGrid.appendChild(btn);
      }

      // Quick presets
      presetsGrid.textContent = '';
      for (const p of QUICK_SWATCHES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ag-bp-grid-swatch';
        btn.style.backgroundColor = p.hex;
        btn.title = `${STRINGS.colors[p.id] || p.id} (${p.hex.toUpperCase()})`;
        const isActive = activeColor === p.hex;
        btn.setAttribute('data-active', isActive ? 'true' : 'false');
        if (isActive) btn.appendChild(createCheckSvg('ag-color-swatch-check'));
        btn.addEventListener('click', () => selectHex(p.hex, true));
        presetsGrid.appendChild(btn);
      }
    }

    // --- Interactive Icon Search & Categories Logic ---
    function getCategoryLabel(catMeta) {
      if (!catMeta) return '';
      return catMeta[STRINGS.lang] || catMeta.en || catMeta.id;
    }

    function matchesQuery(icon, qTokens) {
      if (qTokens.length === 0) return true;
      const hay = `${icon.name} ${icon.id} ${icon.tags || ''}`.toLowerCase();
      for (let i = 0; i < qTokens.length; i++) {
        if (!hay.includes(qTokens[i])) return false;
      }
      return true;
    }

    function getFilteredIcons() {
      const qTokens = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const matchingAll = [];
      const catCounts = {};
      for (const ic of catalog.icons) {
        if (matchesQuery(ic, qTokens)) {
          matchingAll.push(ic);
          catCounts[ic.cat] = (catCounts[ic.cat] || 0) + 1;
        }
      }

      const recentSet = new Set(state.recentIcons || []);
      let recentMatches = [];
      if (recentSet.size > 0) {
        for (const rid of state.recentIcons) {
          const ic = iconById.get(rid);
          if (ic && matchesQuery(ic, qTokens)) recentMatches.push(ic);
        }
      }

      let visible = matchingAll;
      if (selectedCategory === 'recent') {
        visible = recentMatches;
      } else if (selectedCategory !== 'all') {
        visible = matchingAll.filter((ic) => ic.cat === selectedCategory);
      }

      return { visible, matchingAllCount: matchingAll.length, recentCount: recentMatches.length, catCounts };
    }

    function renderCategoryBar(matchingAllCount, recentCount, catCounts) {
      const prevScrollTop = catBar.scrollTop;
      catBar.textContent = '';

      const pills = [{ id: 'all', label: STRINGS.allCategory, count: matchingAllCount }];
      if ((state.recentIcons || []).length > 0) {
        pills.push({ id: 'recent', label: STRINGS.recentCategory, count: recentCount });
      }
      for (const cat of catalog.categories || []) {
        pills.push({
          id: cat.id,
          label: getCategoryLabel(cat),
          count: catCounts[cat.id] || 0,
        });
      }

      for (const p of pills) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ag-bp-cat-pill';
        btn.title = `${p.label} (${p.count})`;
        btn.setAttribute('data-active', selectedCategory === p.id ? 'true' : 'false');
        if (p.count === 0) btn.setAttribute('data-empty', 'true');
        const txt = document.createElement('span');
        txt.className = 'ag-bp-cat-label';
        txt.textContent = p.label;
        const cnt = document.createElement('span');
        cnt.className = 'ag-bp-cat-count';
        cnt.textContent = String(p.count);
        btn.appendChild(txt);
        btn.appendChild(cnt);
        btn.addEventListener('click', () => {
          selectedCategory = p.id;
          renderIconGrid();
        });
        catBar.appendChild(btn);
      }

      catBar.scrollTop = prevScrollTop;
    }

    function renderIconGrid() {
      const entry = getEntry(kind, id, label);
      const activeIconId = entry?.icon || null;
      const accentColor = entry?.color ? computePaletteTokens(entry.color, entry.fill)?.accent : null;
      iconGrid.style.setProperty('--ag-picker-icon-tint', accentColor || 'currentColor');

      const { visible, matchingAllCount, recentCount, catCounts } = getFilteredIcons();
      renderCategoryBar(matchingAllCount, recentCount, catCounts);

      searchCount.textContent = `${visible.length} / ${catalog.icons.length}`;
      iconGrid.textContent = '';

      if (visible.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'ag-bp-empty';
        empty.textContent = STRINGS.noResults;
        iconGrid.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      for (let i = 0; i < visible.length; i++) {
        const ic = visible[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ag-bp-icon-tile';
        btn.dataset.iconId = ic.id;
        btn.title = ic.name;
        btn.setAttribute('aria-label', ic.name);
        if (ic.id === activeIconId) {
          btn.setAttribute('data-active', 'true');
        }
        const node = createIconNode(ic, 20, ic.kind === 'svg' ? 'ag-bp-tintable' : '');
        if (node) btn.appendChild(node);

        btn.addEventListener('mouseenter', () => {
          iconStatus.textContent = ic.name;
        });
        btn.addEventListener('mouseleave', () => {
          const curEntry = getEntry(kind, id, label);
          const curMeta = curEntry?.icon ? iconById.get(curEntry.icon) : null;
          iconStatus.textContent = curMeta ? curMeta.name : STRINGS.hoverHint;
        });
        btn.addEventListener('click', () => {
          setEntryPatch(kind, id, { icon: ic.id }, label, true);
          refreshAllUI();
        });
        frag.appendChild(btn);
      }
      iconGrid.appendChild(frag);
    }

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      searchClear.hidden = searchQuery.length === 0;
      renderIconGrid();
    });

    // --- Live Preview & Tab State Sync ---
    function refreshPreviewAndBadges() {
      const entry = getEntry(kind, id, label);
      const activeColor = entry?.color || null;
      const activeFill = entry?.fill || 'medium';
      const activeIconId = entry?.icon || null;

      applyColorVars(previewRow, activeColor, activeFill);
      previewHexBadge.textContent = activeColor ? activeColor.toUpperCase() : STRINGS.noColor;
      clearColorBtn.disabled = !activeColor;
      resetIconBtn.disabled = !activeIconId;

      for (const [modeId, fb] of fillButtons.entries()) {
        fb.setAttribute('data-active', activeFill === modeId ? 'true' : 'false');
      }

      previewIconWrap.textContent = '';
      const iconMeta = activeIconId ? iconById.get(activeIconId) : null;
      if (iconMeta) {
        const node = createIconNode(iconMeta, 16, '');
        if (node) previewIconWrap.appendChild(node);
      } else {
        // Default folder or chat icon preview
        const defaultPath =
          kind === 'project'
            ? 'M160-160q-33 0-56.5-23.5T80-240v-480q0-33 23.5-56.5T160-800h240l80 80h320q33 0 56.5 23.5T880-640v400q0 33-23.5 56.5T800-160H160Zm0-80h640v-400H447l-80-80H160v480Z'
            : 'M240-400h480v-80H240v80Zm0-120h480v-80H240v80Zm0-120h480v-80H240v80ZM80-80v-720q0-33 23.5-56.5T160-880h640q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H240L80-80Z';
        previewIconWrap.appendChild(createSmallSvg(defaultPath, '0 -960 960 960', 'ag-bp-icon-svg'));
      }

      if (iconMeta) {
        iconStatus.textContent = iconMeta.name;
      } else {
        iconStatus.textContent = STRINGS.hoverHint;
      }
    }

    function refreshAllUI() {
      refreshPreviewAndBadges();
      renderColorSwatches();
      if (currentTab === 'icon') {
        renderIconGrid();
      }
    }

    function clampPanelToViewport() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = panel.offsetWidth || (currentTab === 'icon' ? 504 : 368);
      const h = panel.offsetHeight || 472;
      let curLeft = parseFloat(panel.style.left);
      let curTop = parseFloat(panel.style.top);
      if (Number.isNaN(curLeft)) curLeft = Math.round((vw - w) / 2);
      if (Number.isNaN(curTop)) curTop = Math.round((vh - h) / 2);
      if (curLeft + w > vw - 12) curLeft = Math.max(12, vw - w - 12);
      if (curTop + h > vh - 12) curTop = Math.max(12, vh - h - 12);
      if (curLeft < 12) curLeft = 12;
      if (curTop < 12) curTop = 12;
      panel.style.left = `${Math.round(curLeft)}px`;
      panel.style.top = `${Math.round(curTop)}px`;
    }

    function setTab(nextTab) {
      currentTab = nextTab === 'icon' ? 'icon' : 'color';
      panel.dataset.tab = currentTab;
      colorTabBtn.setAttribute('data-active', currentTab === 'color' ? 'true' : 'false');
      iconTabBtn.setAttribute('data-active', currentTab === 'icon' ? 'true' : 'false');
      colorPane.hidden = currentTab !== 'color';
      iconPane.hidden = currentTab !== 'icon';
      if (currentTab === 'icon') {
        renderIconGrid();
        clampPanelToViewport();
        requestAnimationFrame(() => {
          clampPanelToViewport();
          searchInput.focus();
        });
      } else {
        syncColorWidgetsFromHsv(false, false, false);
        renderColorSwatches();
        clampPanelToViewport();
      }
    }

    colorTabBtn.addEventListener('click', () => setTab('color'));
    iconTabBtn.addEventListener('click', () => setTab('icon'));

    // Draggable header
    let dragOffset = null;
    header.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      e.preventDefault();
      const rect = panel.getBoundingClientRect();
      dragOffset = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
      try { header.setPointerCapture(e.pointerId); } catch (_) {}
    });
    header.addEventListener('pointermove', (e) => {
      if (!dragOffset) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = panel.offsetWidth;
      const h = panel.offsetHeight;
      const nx = Math.max(8, Math.min(vw - w - 8, e.clientX - dragOffset.dx));
      const ny = Math.max(8, Math.min(vh - h - 8, e.clientY - dragOffset.dy));
      panel.style.left = `${nx}px`;
      panel.style.top = `${ny}px`;
    });
    const endDrag = (e) => {
      if (!dragOffset) return;
      dragOffset = null;
      try { header.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    header.addEventListener('pointerup', endDrag);
    header.addEventListener('pointercancel', endDrag);

    // Mount & position near cursor/row
    panel.dataset.tab = currentTab;
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const panelW = currentTab === 'icon' ? 504 : 368;
    const panelH = 472;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = target.x ? target.x + 14 : Math.round((vw - panelW) / 2);
    let top = target.y ? target.y - 40 : Math.round((vh - panelH) / 2);
    if (left + panelW > vw - 12) left = Math.max(12, vw - panelW - 12);
    if (top + panelH > vh - 12) top = Math.max(12, vh - panelH - 12);
    if (left < 12) left = 12;
    if (top < 12) top = 12;
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;

    // Initialize state
    syncColorWidgetsFromHsv(false, false, false);
    refreshPreviewAndBadges();
    renderColorSwatches();
    setTab(currentTab);

    // Close handlers
    const onBackdropDown = (e) => {
      if (e.target === backdrop) closeStudio();
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeStudio();
      }
    };
    backdrop.addEventListener('pointerdown', onBackdropDown);
    document.addEventListener('keydown', onKeyDown, true);

    activeStudio = {
      root: backdrop,
      target: { kind, id, label },
      refresh: refreshAllUI,
      destroy: () => {
        backdrop.removeEventListener('pointerdown', onBackdropDown);
        document.removeEventListener('keydown', onKeyDown, true);
        backdrop.remove();
      },
    };
  }

  // --- Event Capturing & MutationObserver ---
  function captureEventTarget(e) {
    const el = targetElement(e.target);
    if (!el) return;

    const chatRow = el.closest(CHAT_ROW_SELECTOR);
    if (chatRow) {
      const info = resolveChatFromRow(chatRow);
      if (info) {
        lastMenuTarget = { ...info, x: e.clientX || 0, y: e.clientY || 0, ts: Date.now() };
        return;
      }
    }

    const projContainer = el.closest(PROJECT_CONTAINER_SELECTOR);
    if (projContainer) {
      const info = resolveProjectFromContainer(projContainer);
      if (info) {
        lastMenuTarget = { ...info, x: e.clientX || 0, y: e.clientY || 0, ts: Date.now() };
      }
    }
  }

  function scheduleSync() {
    if (rafScheduled || disposed) return;
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      if (disposed) return;
      paintEverything();
      injectIntoAllMenus();
    });
  }

  function onContextMenuCapture(e) {
    captureEventTarget(e);
    scheduleSync();
    setTimeout(scheduleSync, 40);
  }

  function onPointerDownCapture(e) {
    const el = targetElement(e.target);
    if (!el) return;
    const isKebab =
      el.closest('[data-testid="conversation-kebab"]') ||
      el.closest('[data-testid="project-header-actions"]');
    if (e.button === 2 || isKebab) {
      captureEventTarget(e);
      scheduleSync();
      setTimeout(scheduleSync, 40);
    }
  }

  function onClickCapture(e) {
    const el = targetElement(e.target);
    if (!el) return;
    if (
      el.closest('[data-testid="conversation-kebab"]') ||
      el.closest('[data-testid="project-header-actions"]')
    ) {
      captureEventTarget(e);
      scheduleSync();
      setTimeout(scheduleSync, 40);
    }
  }

  const domObserver = new MutationObserver((mutations) => {
    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      // Ignore mutations inside our own floating studio panel
      if (m.target instanceof Element && m.target.closest('#ag-bp-studio-backdrop')) {
        continue;
      }
      if (m.type === 'attributes') {
        if (m.target instanceof Element) {
          if (m.target.hasAttribute('data-cascade-id')) {
            applyStyleToChatRow(m.target);
          } else if (m.target.matches(PROJECT_HEADER_SELECTOR)) {
            const container = m.target.closest(PROJECT_CONTAINER_SELECTOR);
            if (container) applyStyleToProjectContainer(container);
          }
        }
      } else if (m.addedNodes && m.addedNodes.length > 0) {
        // Ignore our own injected spans
        let onlyOurs = true;
        for (let j = 0; j < m.addedNodes.length; j++) {
          const n = m.addedNodes[j];
          if (!(n instanceof Element) || (!n.classList.contains('ag-bp-custom-icon') && !n.classList.contains('ag-color-menu-wrap'))) {
            onlyOurs = false;
            break;
          }
        }
        if (!onlyOurs) {
          scheduleSync();
          return;
        }
      }
    }
  });

  const themeObserver = new MutationObserver(() => {
    paintEverything();
    if (activeStudio && typeof activeStudio.refresh === 'function') {
      activeStudio.refresh();
    }
  });

  function start() {
    document.addEventListener('contextmenu', onContextMenuCapture, true);
    document.addEventListener('pointerdown', onPointerDownCapture, true);
    document.addEventListener('click', onClickCapture, true);

    if (document.body) {
      domObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-cascade-id', 'data-project-label', 'aria-expanded'],
      });
    }

    if (document.documentElement) {
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class', 'style'],
      });
    }

    if (window.__agColorMod && typeof window.__agColorMod.onStateChanged === 'function') {
      unsubState = window.__agColorMod.onStateChanged((nextState) => {
        state = sanitizeState(nextState);
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
        } catch (_) {}
        paintEverything();
        if (activeStudio && typeof activeStudio.refresh === 'function') {
          activeStudio.refresh();
        }
      });
    }

    if (window.__agColorMod && typeof window.__agColorMod.onOpenPicker === 'function') {
      unsubOpenPicker = window.__agColorMod.onOpenPicker((payload) => {
        if (!payload || !payload.id) return;
        openStudio(
          {
            kind: payload.kind === 'project' ? 'project' : 'chat',
            id: payload.id,
            label: payload.label || '',
            x: payload.x || 0,
            y: payload.y || 0,
          },
          payload.tab || 'color'
        );
      });
    }

    void loadInitialData().then(() => {
      if (!disposed) {
        paintEverything();
        injectIntoAllMenus();
      }
    });
  }

  // Expose helper for debugging / preview harness
  window.__agBetterProjectsDebug = {
    openStudio,
    closeStudio,
    getState: () => state,
    getCatalog: () => catalog,
    repaint: paintEverything,
  };

  window.__agColorModCleanup = () => {
    disposed = true;
    closeStudio();
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    domObserver.disconnect();
    themeObserver.disconnect();
    document.removeEventListener('contextmenu', onContextMenuCapture, true);
    document.removeEventListener('pointerdown', onPointerDownCapture, true);
    document.removeEventListener('click', onClickCapture, true);
    if (typeof unsubState === 'function') {
      try { unsubState(); } catch (_) {}
      unsubState = null;
    }
    if (typeof unsubOpenPicker === 'function') {
      try { unsubOpenPicker(); } catch (_) {}
      unsubOpenPicker = null;
    }
    document.querySelectorAll('.ag-color-menu-wrap, .ag-bp-custom-icon').forEach((el) => el.remove());
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
