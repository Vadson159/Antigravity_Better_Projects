'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { spawn } = require('child_process');

let electron = null;
function getElectron() {
  if (!electron) {
    electron = require('electron');
  }
  return electron;
}

const MOD_DIR = __dirname;
const STYLES_FILE = path.join(MOD_DIR, 'styles.json');
const LEGACY_COLORS_FILE = path.join(MOD_DIR, 'colors.json');
const CATALOG_FILE = path.join(MOD_DIR, 'icons_catalog.json');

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

const QUICK_PRESETS = [
  { id: 'red', hex: '#e05252' },
  { id: 'orange', hex: '#e0823d' },
  { id: 'yellow', hex: '#d9b53b' },
  { id: 'green', hex: '#42b86e' },
  { id: 'teal', hex: '#2fb8a6' },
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
    customizeChat: 'Customize Chat…',
    customizeProject: 'Customize Folder…',
    chatColor: 'Chat Color',
    projectColor: 'Folder Color',
    chatIcon: 'Chat Icon',
    projectIcon: 'Folder Icon',
    chooseFromPalette: 'Choose Color from Palette…',
    chooseIcon: 'Choose Icon…',
    resetIcon: 'Reset Icon',
    resetAll: 'Reset Color & Icon',
    recentHeader: 'Recent Colors',
    none: 'No Color',
    colors: {
      red: 'Red',
      orange: 'Orange',
      yellow: 'Yellow',
      green: 'Green',
      teal: 'Teal',
      blue: 'Blue',
      violet: 'Violet',
      pink: 'Pink',
      gray: 'Gray',
    },
  },
  ru: {
    customizeChat: 'Настроить цвет и иконку…',
    customizeProject: 'Настроить папку (цвет и иконка)…',
    chatColor: 'Цвет чата',
    projectColor: 'Цвет папки',
    chatIcon: 'Иконка чата',
    projectIcon: 'Иконка папки',
    chooseFromPalette: 'Выбрать цвет из палитры…',
    chooseIcon: 'Выбрать иконку…',
    resetIcon: 'Сбросить иконку',
    resetAll: 'Сбросить цвет и иконку',
    recentHeader: 'Недавние цвета',
    none: 'Без цвета',
    colors: {
      red: 'Красный',
      orange: 'Оранжевый',
      yellow: 'Жёлтый',
      green: 'Зелёный',
      teal: 'Бирюзовый',
      blue: 'Синий',
      violet: 'Фиолетовый',
      pink: 'Розовый',
      gray: 'Серый',
    },
  },
  uk: {
    customizeChat: 'Налаштувати колір та іконку…',
    customizeProject: 'Налаштувати теку (колір та іконка)…',
    chatColor: 'Колір чату',
    projectColor: 'Колір теки',
    chatIcon: 'Іконка чату',
    projectIcon: 'Іконка теки',
    chooseFromPalette: 'Обрати колір із палітри…',
    chooseIcon: 'Обрати іконку…',
    resetIcon: 'Скинути іконку',
    resetAll: 'Скинути колір та іконку',
    recentHeader: 'Нещодавні кольори',
    none: 'Без кольору',
    colors: {
      red: 'Червоний',
      orange: 'Помаранчевий',
      yellow: 'Жовтий',
      green: 'Зелений',
      teal: 'Бірюзовий',
      blue: 'Синій',
      violet: 'Фіолетовий',
      pink: 'Рожевий',
      gray: 'Сірий',
    },
  },
};

function getStrings() {
  let lang = (process.env.AG_COLOR_MOD_LANG || '').toLowerCase();
  if (!lang) {
    try {
      lang = (getElectron().app?.getLocale?.() || '').toLowerCase();
    } catch {}
  }
  if (!lang) {
    try {
      lang = (Intl.DateTimeFormat().resolvedOptions().locale || '').toLowerCase();
    } catch {}
  }
  if (lang.startsWith('uk')) return I18N.uk;
  if (lang.startsWith('ru')) return I18N.ru;
  return I18N.en;
}

const CONVERSATION_MENU_LABELS = new Set([
  'Rename',
  'Pin',
  'Unpin',
  'Pin This Conversation',
  'Unpin This Conversation',
  'Mark Unread',
  'Mark Read',
  'Archive',
  'Restore',
  'Delete',
  'Delete Permanently',
]);

const PROJECT_MENU_LABELS = new Set([
  'Pin Project',
  'Unpin Project',
  'Copy Project Name',
  'Project Settings',
  'Archive Project',
  'Delete Project',
  'Pin Workspace',
  'Unpin Workspace',
  'Copy Workspace Name',
  'Workspace Settings',
  'Archive Workspace',
  'Delete Workspace',
  'Open in Cider',
]);

const trackedContents = new Set();
const ctxTargetBySender = new Map();
const iconCache = new Map();
const MAX_ICON_CACHE = 160;
let cachedCatalog = null;
let ipcRegistered = false;
let quitHookRegistered = false;
let updatePending = false;
let watcherSpawned = false;
let cachedAsarSha = '';
let cachedAsarMtimeMs = 0;

const UPDATE_PENDING_STATES = new Set(['downloading', 'downloaded', 'updating', 'ready']);

// --- Color & validation helpers ---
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

function createEmptyState() {
  return {
    version: 2,
    chats: {},
    projects: {},
    recentColors: [],
    recentIcons: [],
  };
}

function sanitizeState(raw) {
  const out = createEmptyState();
  if (!raw || typeof raw !== 'object') return out;

  // Support legacy flat map ({ cascadeId: 'red' })
  if (!raw.chats && !raw.projects && raw.version !== 2) {
    for (const [k, v] of Object.entries(raw)) {
      const hex = normalizeHex(v);
      if (typeof k === 'string' && k.length > 0 && hex) {
        out.chats[k] = { color: hex };
      }
    }
    return out;
  }

  if (raw.chats && typeof raw.chats === 'object') {
    for (const [k, v] of Object.entries(raw.chats)) {
      if (typeof k !== 'string' || !k) continue;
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
      if (typeof k !== 'string' || !k) continue;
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

function toLegacyChatColorsMap(state) {
  const legacy = {};
  for (const [id, entry] of Object.entries(state.chats || {})) {
    if (entry && entry.color) {
      legacy[id] = entry.color;
    }
  }
  return legacy;
}

function getAsarPath() {
  try {
    if (process.resourcesPath) {
      const p = path.join(process.resourcesPath, 'app.asar');
      if (fs.existsSync(p)) return p;
    }
  } catch {}
  return null;
}

function hasNewPendingUpdate() {
  if (process.platform !== 'win32') return false;
  try {
    const localAppData = process.env.LOCALAPPDATA;
    if (!localAppData) return false;
    const infoPath = path.join(localAppData, 'antigravity-updater', 'pending', 'update-info.json');
    if (!fs.existsSync(infoPath)) return false;
    const st = fs.statSync(infoPath);
    if (cachedAsarMtimeMs > 0 && st.mtimeMs <= cachedAsarMtimeMs + 5000) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function findPythonForWatcher() {
  if (process.platform !== 'win32') {
    return 'python3';
  }
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const localAppData = process.env.LOCALAPPDATA || '';
  const extraDirs = [
    path.join(localAppData, 'Python', 'bin'),
    ...pathDirs,
  ];
  const isStoreStub = (p) => p.toLowerCase().includes('\\windowsapps\\');

  for (const exeName of ['pythonw.exe', 'python.exe']) {
    let stubFallback = null;
    for (const dir of extraDirs) {
      const full = path.join(dir, exeName);
      try {
        if (fs.existsSync(full)) {
          if (!isStoreStub(full)) return full;
          if (!stubFallback) stubFallback = full;
        }
      } catch {}
    }
    if (stubFallback) return stubFallback;
  }
  return 'pythonw.exe';
}

function spawnPostUpdateWatcher(reason) {
  if (watcherSpawned) return;
  const watcherScript = path.join(MOD_DIR, 'repatch_after_update.py');
  const asarPath = getAsarPath();
  if (!asarPath || !fs.existsSync(watcherScript)) return;

  watcherSpawned = true;
  const py = findPythonForWatcher();
  const args = [
    watcherScript,
    '--asar', asarPath,
    '--exe', process.execPath,
    '--mod-dir', MOD_DIR,
    '--orig-pid', String(process.pid),
  ];
  if (cachedAsarSha) {
    args.push('--orig-sha', cachedAsarSha);
  }
  try {
    const child = spawn(py, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    console.log(`[AgBetterProjects] Spawned post-update auto-repatch watcher (${reason}, py=${py})`);
  } catch (err) {
    watcherSpawned = false;
    console.warn('[AgBetterProjects] Failed to spawn post-update watcher:', err?.message || err);
  }
}

function ensureQuitUpdateHook() {
  if (quitHookRegistered) return;
  quitHookRegistered = true;

  try {
    const asarPath = getAsarPath();
    if (asarPath) {
      cachedAsarMtimeMs = fs.statSync(asarPath).mtimeMs;
      const h = crypto.createHash('sha256');
      h.update(fs.readFileSync(asarPath));
      cachedAsarSha = h.digest('hex');
    }
  } catch {}

  const onQuitCheck = (trigger) => {
    try {
      if (updatePending || hasNewPendingUpdate()) {
        spawnPostUpdateWatcher(trigger);
      }
    } catch {}
  };

  try {
    const { app } = getElectron();
    app?.on?.('before-quit', () => onQuitCheck('before-quit'));
    app?.on?.('will-quit', () => onQuitCheck('will-quit'));
  } catch {}
}

function spyUpdaterStateOnContents(hubContents) {
  try {
    if (!hubContents || hubContents.__agUpdaterSpied || typeof hubContents.send !== 'function') return;
    hubContents.__agUpdaterSpied = true;
    const origSend = hubContents.send.bind(hubContents);
    hubContents.send = (channel, ...args) => {
      if (channel === 'updater:state-changed') {
        const st = args[0];
        if (st && typeof st.type === 'string' && UPDATE_PENDING_STATES.has(st.type)) {
          updatePending = true;
        }
      }
      return origSend(channel, ...args);
    };
  } catch {}
}

// --- Minimal pure-JS PNG encoder for crisp HiDPI menu icons ---
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function hsvToRgb(h, s, v) {
  const c = v * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else { r = c; b = x; }
  const m = v - c;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function buildSwatchPng(rgb, checked) {
  const size = 28; // 14x14 DIP @ 2x
  const rgba = Buffer.alloc(size * size * 4);
  const pad = 3;
  const radius = 5.5;
  const half = size / 2;
  const boxHalf = half - pad - radius;

  // Determine high-contrast checkmark color (dark check on very bright colors)
  const luma = rgb ? (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 : 0;
  const checkVal = luma > 0.72 ? 20 : 255;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const px = x + 0.5;
      const py = y + 0.5;

      const qx = Math.abs(px - half) - boxHalf;
      const qy = Math.abs(py - half) - boxHalf;
      const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const inside = Math.min(Math.max(qx, qy), 0);
      const sd = outside + inside - radius;

      if (sd > 0.75) continue;
      const alpha = Math.max(0, Math.min(1, 0.75 - sd));

      let r = rgb ? rgb[0] : 58;
      let g = rgb ? rgb[1] : 60;
      let b = rgb ? rgb[2] : 66;
      let a = rgb ? alpha : 0;

      if (!rgb) {
        const borderAlpha = sd > -2.0 ? Math.max(0, Math.min(1, Math.min(0.75 - sd, sd + 2.2))) : 0;
        const slashDist = distToSegment(px, py, pad + 3.5, size - pad - 3.5, size - pad - 3.5, pad + 3.5);
        const slashAlpha = sd <= -0.5 ? Math.max(0, Math.min(1, 1.4 - slashDist)) : 0;
        if (slashAlpha > borderAlpha) {
          r = 230;
          g = 105;
          b = 105;
          a = slashAlpha * 0.9;
        } else {
          r = 165;
          g = 170;
          b = 180;
          a = borderAlpha * 0.55;
        }
      } else {
        if (sd > -1.3) {
          const rim = checked ? 0.55 : 0.14;
          r = Math.round(r + (255 - r) * rim);
          g = Math.round(g + (255 - g) * rim);
          b = Math.round(b + (255 - b) * rim);
        }
        if (checked) {
          const d1 = distToSegment(px, py, 8.2, 14.3, 12.2, 18.3);
          const d2 = distToSegment(px, py, 12.2, 18.3, 19.8, 9.7);
          const cd = Math.min(d1, d2);
          const checkAlpha = Math.max(0, Math.min(1, 1.9 - cd));
          if (checkAlpha > 0) {
            r = Math.round(r * (1 - checkAlpha) + checkVal * checkAlpha);
            g = Math.round(g * (1 - checkAlpha) + checkVal * checkAlpha);
            b = Math.round(b * (1 - checkAlpha) + checkVal * checkAlpha);
          }
        }
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = Math.round(a * 255);
    }
  }
  return encodeRgbaPng(size, size, rgba);
}

function buildColorWheelPng() {
  const size = 28;
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 11.2;
  const innerR = 4.6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > outerR + 0.8 || dist < innerR - 0.8) continue;
      const aOut = Math.max(0, Math.min(1, outerR + 0.6 - dist));
      const aIn = Math.max(0, Math.min(1, dist - (innerR - 0.6)));
      const a = Math.min(aOut, aIn);
      if (a <= 0) continue;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 180;
      const [r, g, b] = hsvToRgb(angle, 0.88, 0.96);
      const idx = (y * size + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = Math.round(a * 255);
    }
  }
  return encodeRgbaPng(size, size, rgba);
}

function cacheIcon(key, png) {
  if (iconCache.size >= MAX_ICON_CACHE) {
    const firstKey = iconCache.keys().next().value;
    if (firstKey !== undefined) iconCache.delete(firstKey);
  }
  const img = getElectron().nativeImage.createFromBuffer(png, { scaleFactor: 2 });
  iconCache.set(key, img);
  return img;
}

function getSwatchIcon(colorVal, checked) {
  const norm = normalizeHex(colorVal);
  const key = `sw:${norm || 'none'}:${checked ? 1 : 0}`;
  if (iconCache.has(key)) return iconCache.get(key);
  const rgb = norm ? hexToRgb(norm) : null;
  return cacheIcon(key, buildSwatchPng(rgb, Boolean(checked)));
}

function getColorWheelIcon() {
  const key = 'wheel';
  if (iconCache.has(key)) return iconCache.get(key);
  return cacheIcon(key, buildColorWheelPng());
}

// --- Storage helpers ---
function readStateSync() {
  try {
    if (fs.existsSync(STYLES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STYLES_FILE, 'utf-8'));
      return sanitizeState(parsed);
    }
    if (fs.existsSync(LEGACY_COLORS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LEGACY_COLORS_FILE, 'utf-8'));
      const migrated = sanitizeState(parsed);
      try {
        writeStateSync(migrated, undefined, true);
      } catch {}
      return migrated;
    }
    return createEmptyState();
  } catch (err) {
    console.warn('[AgBetterProjects] Failed to read styles.json:', err?.message || err);
    return createEmptyState();
  }
}

function broadcastState(state, excludeSenderId) {
  const legacyMap = toLegacyChatColorsMap(state);
  for (const wc of Array.from(trackedContents)) {
    if (!wc || wc.isDestroyed?.()) {
      trackedContents.delete(wc);
      continue;
    }
    if (excludeSenderId !== undefined && wc.id === excludeSenderId) continue;
    try {
      wc.send('ag-color-mod:state-changed', state);
      wc.send('ag-color-mod:changed', legacyMap);
    } catch {}
  }
}

function writeStateSync(state, excludeSenderId, silent) {
  const safe = sanitizeState(state);
  if (!fs.existsSync(MOD_DIR)) {
    fs.mkdirSync(MOD_DIR, { recursive: true });
  }
  const tmpPath = `${STYLES_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(safe, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmpPath, STYLES_FILE);
  if (!silent) {
    broadcastState(safe, excludeSenderId);
  }
  return safe;
}

function pushRecent(arr, val, limit) {
  if (!val) return arr;
  const filtered = arr.filter((x) => x !== val);
  filtered.unshift(val);
  return filtered.slice(0, limit);
}

function updateTargetStyle(kind, id, patch, label) {
  if (!id) return;
  const bucket = kind === 'project' ? 'projects' : 'chats';
  const state = readStateSync();
  const prev = state[bucket][id] ? { ...state[bucket][id] } : {};

  if (Object.prototype.hasOwnProperty.call(patch, 'color')) {
    const hex = normalizeHex(patch.color);
    if (!hex || patch.color === 'none' || (patch.toggle && prev.color === hex)) {
      delete prev.color;
    } else {
      prev.color = hex;
      state.recentColors = pushRecent(state.recentColors, hex, 12);
    }
  }

  if (Object.prototype.hasOwnProperty.call(patch, 'fill')) {
    const fm = sanitizeFillMode(patch.fill);
    if (!fm || fm === 'medium') delete prev.fill;
    else prev.fill = fm;
  }

  if (Object.prototype.hasOwnProperty.call(patch, 'icon')) {
    const ic = sanitizeIconId(patch.icon);
    if (!ic || patch.icon === 'none') {
      delete prev.icon;
    } else {
      prev.icon = ic;
      state.recentIcons = pushRecent(state.recentIcons, ic, 16);
    }
  }

  if (kind === 'project' && typeof label === 'string' && label.trim()) {
    prev.label = label.trim().slice(0, 140);
  }

  if (!prev.color && !prev.icon) {
    delete state[bucket][id];
  } else {
    state[bucket][id] = prev;
  }

  writeStateSync(state, undefined, false);
}

function readCatalogSync() {
  if (cachedCatalog) return cachedCatalog;
  try {
    if (fs.existsSync(CATALOG_FILE)) {
      cachedCatalog = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf-8'));
      return cachedCatalog;
    }
  } catch (err) {
    console.warn('[AgBetterProjects] Failed to read icons_catalog.json:', err?.message || err);
  }
  return { version: 1, total: 0, categories: [], icons: [] };
}

function ensureIpc() {
  if (ipcRegistered) return;
  ipcRegistered = true;
  const { ipcMain } = getElectron();

  ipcMain.handle('ag-color-mod:load-state', async () => readStateSync());

  ipcMain.handle('ag-color-mod:save-state', async (event, nextState) => {
    try {
      writeStateSync(nextState, event?.sender?.id, false);
      return true;
    } catch (err) {
      console.warn('[AgBetterProjects] Failed to save styles.json:', err?.message || err);
      return false;
    }
  });

  ipcMain.handle('ag-color-mod:get-catalog', async () => readCatalogSync());

  // Legacy V1 handlers
  ipcMain.handle('ag-color-mod:load', async () => toLegacyChatColorsMap(readStateSync()));
  ipcMain.handle('ag-color-mod:save', async (event, legacyMap) => {
    try {
      const state = readStateSync();
      const nextChats = {};
      if (legacyMap && typeof legacyMap === 'object') {
        for (const [k, v] of Object.entries(legacyMap)) {
          const hex = normalizeHex(v);
          if (hex) {
            nextChats[k] = { ...(state.chats[k] || {}), color: hex };
          }
        }
      }
      // Preserve icon-only chat entries
      for (const [k, entry] of Object.entries(state.chats)) {
        if (!nextChats[k] && entry.icon) {
          nextChats[k] = { icon: entry.icon };
        }
      }
      state.chats = nextChats;
      writeStateSync(state, event?.sender?.id, false);
      return true;
    } catch (err) {
      console.warn('[AgBetterProjects] Legacy save failed:', err?.message || err);
      return false;
    }
  });

  ipcMain.on('ag-color-mod:set-ctx-target', (event, rawTarget) => {
    const sid = event?.sender?.id;
    if (sid === undefined) return;
    if (typeof rawTarget === 'string' && rawTarget.length > 0) {
      ctxTargetBySender.set(sid, { kind: 'chat', id: rawTarget, label: '', x: 0, y: 0, ts: Date.now() });
    } else if (rawTarget && typeof rawTarget === 'object' && typeof rawTarget.id === 'string' && rawTarget.id) {
      ctxTargetBySender.set(sid, {
        kind: rawTarget.kind === 'project' ? 'project' : 'chat',
        id: rawTarget.id,
        label: typeof rawTarget.label === 'string' ? rawTarget.label : '',
        x: Number(rawTarget.x) || 0,
        y: Number(rawTarget.y) || 0,
        ts: Date.now(),
      });
    } else {
      ctxTargetBySender.delete(sid);
    }
  });
}

function classifyContextMenu(items, targetKind) {
  if (!Array.isArray(items) || items.length === 0) return null;
  let chatHits = 0;
  let projHits = 0;
  for (const it of items) {
    if (!it || typeof it.label !== 'string') continue;
    if (CONVERSATION_MENU_LABELS.has(it.label)) chatHits++;
    if (PROJECT_MENU_LABELS.has(it.label) || it.label.startsWith('Reveal in ')) projHits++;
  }
  if (targetKind === 'project' && projHits >= 1) return 'project';
  if (targetKind === 'chat' && chatHits >= 2) return 'chat';
  if (projHits >= 2) return 'project';
  if (chatHits >= 2) return 'chat';
  return null;
}

function openPickerOnSender(sender, payload) {
  try {
    if (sender && !sender.isDestroyed?.()) {
      sender.send('ag-color-mod:open-picker', payload);
    }
  } catch (err) {
    console.warn('[AgBetterProjects] Failed to open picker:', err?.message || err);
  }
}

function getColorDisplayName(hex, t) {
  if (!hex) return null;
  const preset = QUICK_PRESETS.find((p) => p.hex === hex);
  if (preset && t.colors[preset.id]) return t.colors[preset.id];
  return hex.toUpperCase();
}

function augmentContextMenu(sender, items, template, onDone) {
  try {
    if (!sender || !Array.isArray(template)) return;
    const rec = ctxTargetBySender.get(sender.id);
    if (!rec || !rec.id || Date.now() - rec.ts > 4500) return;

    const menuKind = classifyContextMenu(items, rec.kind);
    if (!menuKind || menuKind !== rec.kind) return;

    const state = readStateSync();
    const bucket = menuKind === 'project' ? state.projects : state.chats;
    const entry = bucket[rec.id] || {};
    const activeColor = entry.color || null;
    const activeIcon = entry.icon || null;
    const t = getStrings();
    const activeColorName = getColorDisplayName(activeColor, t);

    const openPicker = (tab) => {
      openPickerOnSender(sender, {
        kind: menuKind,
        id: rec.id,
        label: rec.label || entry.label || '',
        tab,
        x: rec.x || 0,
        y: rec.y || 0,
      });
      onDone?.();
    };

    // Build Color submenu
    const colorSubmenu = [
      {
        label: t.chooseFromPalette,
        icon: getColorWheelIcon(),
        click: () => openPicker('color'),
      },
      { type: 'separator' },
    ];

    const presetHexSet = new Set(QUICK_PRESETS.map((p) => p.hex));
    const customRecents = (state.recentColors || []).filter((hex) => !presetHexSet.has(hex)).slice(0, 6);
    if (customRecents.length > 0) {
      colorSubmenu.push({ label: t.recentHeader, enabled: false });
      for (const hex of customRecents) {
        const isActive = hex === activeColor;
        colorSubmenu.push({
          label: isActive ? `${hex.toUpperCase()}  ✓` : hex.toUpperCase(),
          icon: getSwatchIcon(hex, isActive),
          click: () => {
            updateTargetStyle(menuKind, rec.id, { color: hex, toggle: true }, rec.label);
            onDone?.();
          },
        });
      }
      colorSubmenu.push({ type: 'separator' });
    }

    for (const preset of QUICK_PRESETS) {
      const isActive = preset.hex === activeColor;
      const label = t.colors[preset.id] || preset.id;
      colorSubmenu.push({
        label: isActive ? `${label}  ✓` : label,
        icon: getSwatchIcon(preset.hex, isActive),
        click: () => {
          updateTargetStyle(menuKind, rec.id, { color: preset.hex, toggle: true }, rec.label);
          onDone?.();
        },
      });
    }

    colorSubmenu.push({ type: 'separator' });
    colorSubmenu.push({
      label: t.none,
      icon: getSwatchIcon(null, false),
      enabled: Boolean(activeColor),
      click: () => {
        updateTargetStyle(menuKind, rec.id, { color: 'none' }, rec.label);
        onDone?.();
      },
    });

    const colorTitle = menuKind === 'project' ? t.projectColor : t.chatColor;
    const colorSubmenuItem = {
      label: activeColorName ? `${colorTitle} (${activeColorName})` : colorTitle,
      icon: activeColor ? getSwatchIcon(activeColor, false) : getColorWheelIcon(),
      type: 'submenu',
      submenu: colorSubmenu,
    };

    const iconTitle = menuKind === 'project' ? t.projectIcon : t.chatIcon;
    const iconItem = activeIcon
      ? {
          label: `${iconTitle} ✓`,
          type: 'submenu',
          submenu: [
            {
              label: t.chooseIcon,
              click: () => openPicker('icon'),
            },
            { type: 'separator' },
            {
              label: t.resetIcon,
              click: () => {
                updateTargetStyle(menuKind, rec.id, { icon: 'none' }, rec.label);
                onDone?.();
              },
            },
          ],
        }
      : {
          label: `${iconTitle}…`,
          click: () => openPicker('icon'),
        };

    const customizeItem = {
      label: menuKind === 'project' ? t.customizeProject : t.customizeChat,
      icon: activeColor ? getSwatchIcon(activeColor, false) : getColorWheelIcon(),
      click: () => openPicker('color'),
    };

    const injectedItems = [customizeItem, colorSubmenuItem, iconItem];
    if (activeColor && activeIcon) {
      injectedItems.push({
        label: t.resetAll,
        click: () => {
          updateTargetStyle(menuKind, rec.id, { color: 'none', icon: 'none' }, rec.label);
          onDone?.();
        },
      });
    }

    if (menuKind === 'chat') {
      const splitIdx = template.findIndex((it) => it && (it.label === 'Split' || it.label === 'Copy'));
      if (splitIdx !== -1) {
        let idx = splitIdx;
        while (idx + 1 < template.length && template[idx + 1]?.type !== 'separator') {
          idx++;
        }
        template.splice(idx + 1, 0, { type: 'separator' }, ...injectedItems);
      } else {
        template.push({ type: 'separator' }, ...injectedItems);
      }
    } else {
      // Project context menu: place right before Archive / Delete
      const dangerIdx = template.findIndex(
        (it) =>
          it &&
          typeof it.label === 'string' &&
          (it.label.startsWith('Archive') || it.label.startsWith('Delete'))
      );
      if (dangerIdx > 0) {
        template.splice(dangerIdx, 0, { type: 'separator' }, ...injectedItems, { type: 'separator' });
      } else {
        template.push({ type: 'separator' }, ...injectedItems);
      }
    }
  } catch (err) {
    console.warn('[AgBetterProjects] augmentContextMenu error:', err?.message || err);
  }
}

function attach(win, hubContents, injectedElectron) {
  try {
    if (injectedElectron) electron = injectedElectron;
    if (!hubContents || hubContents.isDestroyed?.()) return;
    ensureIpc();
    ensureQuitUpdateHook();
    spyUpdaterStateOnContents(hubContents);
    trackedContents.add(hubContents);

    let cssKey = null;
    const inject = async () => {
      try {
        if (win?.isDestroyed?.() || hubContents.isDestroyed?.()) return;
        const cssPath = path.join(MOD_DIR, 'mod.css');
        const jsPath = path.join(MOD_DIR, 'mod.js');
        if (fs.existsSync(cssPath)) {
          const css = fs.readFileSync(cssPath, 'utf-8');
          const prev = cssKey;
          const nextKey = await hubContents.insertCSS(css).catch(() => null);
          if (nextKey) {
            cssKey = nextKey;
            if (prev && prev !== nextKey) {
              await hubContents.removeInsertedCSS(prev).catch(() => undefined);
            }
          }
        }
        if (fs.existsSync(jsPath)) {
          const js = fs.readFileSync(jsPath, 'utf-8');
          await hubContents.executeJavaScript(js, true).catch((err) => {
            console.warn('[AgBetterProjects] executeJavaScript failed:', err?.message || err);
          });
        }
        const st = readStateSync();
        const chatCount = Object.keys(st.chats).length;
        const projCount = Object.keys(st.projects).length;
        console.log(
          `[AgBetterProjects] Injected into Hub window (wc=${hubContents.id}, chats=${chatCount}, projects=${projCount})`
        );
      } catch (err) {
        console.warn('[AgBetterProjects] inject error:', err?.message || err);
      }
    };

    hubContents.on('did-finish-load', inject);
    win?.on?.('closed', () => {
      trackedContents.delete(hubContents);
      ctxTargetBySender.delete(hubContents.id);
      try {
        hubContents.off?.('did-finish-load', inject);
      } catch {}
    });
  } catch (err) {
    console.warn('[AgBetterProjects] attach error:', err?.message || err);
  }
}

const api = {
  attach,
  augmentContextMenu,
  buildSwatchPng,
  buildColorWheelPng,
  normalizeHex,
  sanitizeState,
  readStateSync,
  readCatalogSync,
};

global.__agColorMod = api;
module.exports = api;
