'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const childProcess = require('child_process');
const { fileURLToPath } = require('url');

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
const CUSTOM_ICONS_DIR = path.join(MOD_DIR, 'custom_icons');
const MAX_CUSTOM_ICON_BYTES = 512 * 1024;
const CUSTOM_ICON_EXT_MIME = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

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
const BUILTIN_ICON_ID_RE = /^(?:folder|file|mat):[A-Za-z0-9_.\-]+$/;
const CUSTOM_ICON_FILE_RE = /^[A-Za-z0-9_.\-]+\.(?:svg|png|webp|ico)$/i;
const HEX6_RE = /^#([0-9a-f]{6})$/i;
const HEX3_RE = /^#([0-9a-f]{3})$/i;

const I18N = {
  en: {
    appearance: 'Appearance',
    palette: 'Palette…',
    icon: 'Icon…',
    iconActive: 'Icon…  ✓',
    badgeAlias: 'Badge & Alias…',
    badgeAliasActive: 'Badge & Alias…  ✓',
    badge: 'Badge…',
    badgeActive: 'Badge…  ✓',
    projectGuides: 'Chat Indent Guides',
    resetIcon: 'Reset Icon',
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
    appearance: 'Оформление',
    palette: 'Палитра…',
    icon: 'Иконка…',
    iconActive: 'Иконка…  ✓',
    badgeAlias: 'Бейдж и имя…',
    badgeAliasActive: 'Бейдж и имя…  ✓',
    badge: 'Бейдж…',
    badgeActive: 'Бейдж…  ✓',
    projectGuides: 'Направляющая полоска чатов',
    resetIcon: 'Сбросить иконку',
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
    appearance: 'Оформлення',
    palette: 'Палітра…',
    icon: 'Іконка…',
    iconActive: 'Іконка…  ✓',
    badgeAlias: 'Бейдж та імʼя…',
    badgeAliasActive: 'Бейдж та імʼя…  ✓',
    badge: 'Бейдж…',
    badgeActive: 'Бейдж…  ✓',
    projectGuides: 'Напрямна смужка чатів',
    resetIcon: 'Скинути іконку',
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

// Locale-independent item.id signatures from Antigravity's web bundle
const PROJECT_ONLY_MENU_IDS = new Set([
  'reveal',
  'settings',
  'cider',
  'move-up',
  'move-down',
  'sort-label',
]);

const CHAT_ONLY_MENU_IDS = new Set([
  'mark-read',
  'inbox-resolve',
  'pin-workspace',
  'view-debug',
  'fork',
  'split',
  'share',
  'stop',
  'restore',
]);

const SHARED_MENU_IDS = new Set([
  'pin',
  'copy',
  'rename',
  'archive',
  'delete',
]);

const EDIT_ONLY_MENU_TOKENS = new Set([
  'cut',
  'copy',
  'paste',
  'pasteandmatchstyle',
  'selectall',
  'select all',
  'undo',
  'redo',
  'inspect',
  'inspect element',
  'search with google',
  'look up',
]);

const trackedContents = new Set();
const attachedContents = new WeakSet();
const ctxTargetBySender = new Map();
const iconCache = new Map();
const MAX_ICON_CACHE = 160;
const customIconDataCache = new Map();
const MAX_CUSTOM_ICON_CACHE = 200;
const modAssetCache = new Map();
let cachedCatalog = null;
let cachedCatalogById = null;
let cachedCatalogMtimeMs = -1;
let cachedCatalogSize = -1;
let cachedState = null;
let cachedStateMtimeMs = -1;
let cachedStateSize = -1;
let cachedStatePath = '';
let cachedAppStoragePath = '';
let cachedAppStorageMtimeMs = -1;
let cachedAppStorageSize = -1;
let cachedAppStorageUriMap = null;
let ipcRegistered = false;
let quitHookRegistered = false;
let updatePending = false;
let watcherSpawned = false;
let cachedAsarSha = '';
let cachedAsarMtimeMs = 0;

const UPDATE_PENDING_STATES = new Set(['downloading', 'downloaded', 'updating', 'ready']);
const PNG_MAGIC_8 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHAT_ANCHOR_IDS = new Set(['split', 'copy']);
const PROJECT_ANCHOR_IDS = new Set(['archive', 'delete']);

function statIfExists(filePath) {
  if (typeof filePath !== 'string' || !filePath) return null;
  try {
    return fs.statSync(filePath);
  } catch {
    return null;
  }
}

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

function sanitizeCustomIconFilename(name) {
  if (typeof name !== 'string') return null;
  const trimmed = name.trim();
  if (!trimmed || trimmed.startsWith('.') || trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
    return null;
  }
  return CUSTOM_ICON_FILE_RE.test(trimmed) ? trimmed : null;
}

const EMOJI_VALID_RE =
  /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]\uFE0F?\u20E3|\u200D|\uFE0F|\uFE0E|\p{Emoji_Modifier}|[\u{E0020}-\u{E007F}])+$/u;
const EMOJI_BASE_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]\uFE0F?\u20E3/u;
const GRAPHEME_SEGMENTER =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('en', { granularity: 'grapheme' })
    : null;

function sanitizeEmojiValue(val) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 24) return null;
  if (/[\x00-\x1f\x7f<>"'`\\]/.test(trimmed)) return null;
  if (!EMOJI_VALID_RE.test(trimmed) || !EMOJI_BASE_RE.test(trimmed)) return null;
  if (GRAPHEME_SEGMENTER) {
    let count = 0;
    for (const _seg of GRAPHEME_SEGMENTER.segment(trimmed)) {
      count++;
      if (count > 2) return null;
    }
    if (count === 0) return null;
  }
  return trimmed;
}

function sanitizeIconId(val) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (BUILTIN_ICON_ID_RE.test(trimmed)) return trimmed;
  if (trimmed.startsWith('emoji:')) {
    const emoji = sanitizeEmojiValue(trimmed.slice(6));
    return emoji ? `emoji:${emoji}` : null;
  }
  if (trimmed.startsWith('custom:')) {
    const file = sanitizeCustomIconFilename(trimmed.slice(7));
    return file ? `custom:${file}` : null;
  }
  return null;
}

function sanitizeFillMode(val) {
  return typeof val === 'string' && VALID_FILL_MODES.has(val) ? val : undefined;
}

function sanitizeBadge(raw) {
  if (!raw) return undefined;
  if (typeof raw === 'string') {
    const text = raw.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 16);
    return text ? { text } : undefined;
  }
  if (typeof raw !== 'object') return undefined;
  const text = typeof raw.text === 'string'
    ? raw.text.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 16)
    : '';
  if (!text) return undefined;
  const out = { text };
  const color = normalizeHex(raw.color);
  if (color) out.color = color;
  return out;
}

function sanitizeAlias(raw) {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 80);
  return cleaned || undefined;
}

function sanitizeEntry(raw, isProject) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  const color = normalizeHex(raw.color);
  if (color) out.color = color;
  const fill = sanitizeFillMode(raw.fill);
  if (fill && fill !== 'medium') out.fill = fill;
  const icon = sanitizeIconId(raw.icon);
  if (icon) out.icon = icon;
  const badge = sanitizeBadge(raw.badge);
  if (badge) out.badge = badge;
  if (isProject) {
    if (typeof raw.label === 'string' && raw.label.trim()) {
      out.label = raw.label.trim().slice(0, 140);
    }
    const alias = sanitizeAlias(raw.alias);
    if (alias) out.alias = alias;
  }
  if (!out.color && !out.icon && !out.badge && !out.alias) return null;
  return out;
}

function createEmptyState() {
  return {
    version: 2,
    chats: {},
    projects: {},
    recentColors: [],
    recentIcons: [],
    settings: {
      projectGuides: true,
    },
  };
}

function cloneEntryFast(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  const copy = { ...entry };
  if (entry.badge && typeof entry.badge === 'object') {
    copy.badge = { ...entry.badge };
  }
  return copy;
}

function cloneState(st) {
  const chats = {};
  if (st.chats) {
    for (const [k, v] of Object.entries(st.chats)) {
      chats[k] = cloneEntryFast(v);
    }
  }
  const projects = {};
  if (st.projects) {
    for (const [k, v] of Object.entries(st.projects)) {
      projects[k] = cloneEntryFast(v);
    }
  }
  return {
    version: st.version ?? 2,
    chats,
    projects,
    recentColors: Array.isArray(st.recentColors) ? st.recentColors.slice() : [],
    recentIcons: Array.isArray(st.recentIcons) ? st.recentIcons.slice() : [],
    settings: {
      projectGuides: st.settings?.projectGuides !== false,
    },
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

  if (raw.settings && typeof raw.settings === 'object') {
    out.settings.projectGuides = raw.settings.projectGuides !== false;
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

function getPendingUpdatePaths(platform = process.platform, env = process.env, homeDir = os.homedir()) {
  const candidates = [];
  if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA;
    if (localAppData) {
      candidates.push(path.join(localAppData, 'antigravity-updater', 'pending', 'update-info.json'));
    }
  } else if (platform === 'darwin') {
    if (homeDir) {
      candidates.push(
        path.join(homeDir, 'Library', 'Caches', 'antigravity-updater', 'pending', 'update-info.json'),
        path.join(homeDir, 'Library', 'Application Support', 'Caches', 'antigravity-updater', 'pending', 'update-info.json'),
        path.join(homeDir, 'Library', 'Caches', 'com.google.antigravity.ShipIt')
      );
    }
  } else {
    const xdgCache = env.XDG_CACHE_HOME || (homeDir ? path.join(homeDir, '.cache') : '');
    if (xdgCache) {
      candidates.push(path.join(xdgCache, 'antigravity-updater', 'pending', 'update-info.json'));
    }
  }
  return candidates;
}

function hasNewPendingUpdate(opts) {
  try {
    const platform = opts?.platform || process.platform;
    const env = opts?.env || process.env;
    const homeDir = opts?.homeDir || os.homedir();
    const refMtimeMs = opts?.asarMtimeMs !== undefined ? opts.asarMtimeMs : cachedAsarMtimeMs;
    const candidates = getPendingUpdatePaths(platform, env, homeDir);
    for (const infoPath of candidates) {
      const st = statIfExists(infoPath);
      if (!st) continue;
      if (st.isDirectory()) {
        // ShipIt staging directory on macOS: check if non-empty and recently updated
        const entries = fs.readdirSync(infoPath);
        if (entries.length === 0) continue;
      }
      if (refMtimeMs > 0 && st.mtimeMs <= refMtimeMs + 5000) {
        continue;
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function findPythonForWatcher() {
  const pathDirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  if (process.platform !== 'win32') {
    const extraDirs = [
      '/opt/homebrew/bin',
      '/usr/local/bin',
      '/usr/bin',
      ...pathDirs,
    ];
    for (const dir of extraDirs) {
      const full = path.join(dir, 'python3');
      try {
        if (fs.existsSync(full)) return full;
      } catch {}
    }
    return 'python3';
  }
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

function spawnPostUpdateWatcher(reason, opts) {
  if (watcherSpawned) return null;
  const watcherScript = opts?.watcherScript || path.join(MOD_DIR, 'repatch_after_update.py');
  const asarPath = opts?.asarPath || getAsarPath();
  if (!asarPath || !fs.existsSync(watcherScript)) return null;

  watcherSpawned = true;
  const py = opts?.pythonBin || findPythonForWatcher();
  const spawnFn = opts?.spawnFn || childProcess.spawn;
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
    const child = spawnFn(py, args, {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    if (!child) {
      watcherSpawned = false;
      return null;
    }
    child.on?.('error', (err) => {
      watcherSpawned = false;
      console.warn('[AgBetterProjects] Post-update watcher spawn error:', err?.message || err);
    });
    child.unref?.();
    console.log(`[AgBetterProjects] Spawned post-update auto-repatch watcher (${reason}, py=${py})`);
    return child;
  } catch (err) {
    watcherSpawned = false;
    console.warn('[AgBetterProjects] Failed to spawn post-update watcher:', err?.message || err);
    return null;
  }
}

function computeFileSha256Async(filePath) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath, { highWaterMark: 256 * 1024 });
    stream.on('data', (chunk) => h.update(chunk));
    stream.on('end', () => resolve(h.digest('hex')));
    stream.on('error', reject);
  });
}

function ensureQuitUpdateHook() {
  if (quitHookRegistered) return;
  quitHookRegistered = true;

  try {
    const asarPath = getAsarPath();
    if (asarPath) {
      const st = statIfExists(asarPath);
      if (st) cachedAsarMtimeMs = st.mtimeMs;
      // Stream SHA-256 asynchronously off the startup critical path (~256 KB RAM instead of full archive)
      setImmediate(() => {
        computeFileSha256Async(asarPath)
          .then((sha) => {
            cachedAsarSha = sha;
          })
          .catch(() => {});
      });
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

function crc32Two(bufA, bufB) {
  let c = 0xffffffff;
  for (let i = 0; i < bufA.length; i++) {
    c = CRC_TABLE[(c ^ bufA[i]) & 0xff] ^ (c >>> 8);
  }
  for (let i = 0; i < bufB.length; i++) {
    c = CRC_TABLE[(c ^ bufB[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const out = Buffer.allocUnsafe(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  if (data.length > 0) data.copy(out, 8);
  out.writeUInt32BE(crc32Two(out.subarray(4, 8), data), 8 + data.length);
  return out;
}

const PNG_IEND_CHUNK = pngChunk('IEND', Buffer.alloc(0));

function encodeRgbaPng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.allocUnsafe((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    PNG_MAGIC_8,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    PNG_IEND_CHUNK,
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

function getCachedIcon(key) {
  if (!iconCache.has(key)) return null;
  const img = iconCache.get(key);
  // Refresh LRU recency
  iconCache.delete(key);
  iconCache.set(key, img);
  return img;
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
  const hit = getCachedIcon(key);
  if (hit) return hit;
  const rgb = norm ? hexToRgb(norm) : null;
  return cacheIcon(key, buildSwatchPng(rgb, Boolean(checked)));
}

function buildIconGridPng(rgb) {
  const size = 28; // 14x14 DIP @ 2x
  const rgba = Buffer.alloc(size * size * 4);
  const centers = [
    [9.25, 9.25],
    [18.75, 9.25],
    [9.25, 18.75],
    [18.75, 18.75],
  ];
  const halfCell = 3.6;
  const radius = 1.4;
  const boxHalf = halfCell - radius;
  const baseR = rgb ? rgb[0] : 178;
  const baseG = rgb ? rgb[1] : 185;
  const baseB = rgb ? rgb[2] : 198;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let minSd = 999;
      for (let i = 0; i < centers.length; i++) {
        const qx = Math.abs(px - centers[i][0]) - boxHalf;
        const qy = Math.abs(py - centers[i][1]) - boxHalf;
        const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
        const inside = Math.min(Math.max(qx, qy), 0);
        const sd = outside + inside - radius;
        if (sd < minSd) minSd = sd;
      }
      if (minSd > 0.75) continue;
      const alpha = Math.max(0, Math.min(1, 0.75 - minSd));
      const idx = (y * size + x) * 4;
      rgba[idx] = baseR;
      rgba[idx + 1] = baseG;
      rgba[idx + 2] = baseB;
      rgba[idx + 3] = Math.round(alpha * 235);
    }
  }
  return encodeRgbaPng(size, size, rgba);
}

function getColorWheelIcon() {
  const key = 'wheel';
  const hit = getCachedIcon(key);
  if (hit) return hit;
  return cacheIcon(key, buildColorWheelPng());
}

function getIconGridIcon(colorVal) {
  const norm = normalizeHex(colorVal);
  const key = `grid:${norm || 'default'}`;
  const hit = getCachedIcon(key);
  if (hit) return hit;
  const rgb = norm ? hexToRgb(norm) : null;
  return cacheIcon(key, buildIconGridPng(rgb));
}

// --- Storage helpers (mtime+size cached in memory) ---
function resetStateCache() {
  cachedState = null;
  cachedStateMtimeMs = -1;
  cachedStateSize = -1;
  cachedStatePath = '';
}

function readStateCached(stylesFilePath = STYLES_FILE, legacyFilePath = LEGACY_COLORS_FILE) {
  const resolvedStylesPath = path.resolve(stylesFilePath);
  try {
    const st = statIfExists(resolvedStylesPath);
    if (st) {
      if (
        cachedState &&
        cachedStatePath === resolvedStylesPath &&
        st.mtimeMs === cachedStateMtimeMs &&
        st.size === cachedStateSize
      ) {
        return cachedState;
      }
      const parsed = JSON.parse(fs.readFileSync(resolvedStylesPath, 'utf-8'));
      const clean = sanitizeState(parsed);
      cachedState = clean;
      cachedStateMtimeMs = st.mtimeMs;
      cachedStateSize = st.size;
      cachedStatePath = resolvedStylesPath;
      return clean;
    }
    if (legacyFilePath && statIfExists(legacyFilePath)) {
      const parsed = JSON.parse(fs.readFileSync(legacyFilePath, 'utf-8'));
      const migrated = sanitizeState(parsed);
      try {
        writeStateSync(migrated, undefined, true, resolvedStylesPath);
      } catch {
        resetStateCache();
      }
      return cachedStatePath === resolvedStylesPath && cachedState ? cachedState : migrated;
    }
    resetStateCache();
    return createEmptyState();
  } catch (err) {
    resetStateCache();
    console.warn('[AgBetterProjects] Failed to read styles.json:', err?.message || err);
    return createEmptyState();
  }
}

function readStateSync(stylesFilePath = STYLES_FILE, legacyFilePath = LEGACY_COLORS_FILE) {
  return cloneState(readStateCached(stylesFilePath, legacyFilePath));
}

function broadcastState(state, excludeSenderId) {
  if (trackedContents.size === 0) return;
  let legacyMap = null;
  for (const wc of Array.from(trackedContents)) {
    if (!wc || wc.isDestroyed?.()) {
      trackedContents.delete(wc);
      continue;
    }
    if (excludeSenderId !== undefined && wc.id === excludeSenderId) continue;
    if (!legacyMap) legacyMap = toLegacyChatColorsMap(state);
    try {
      wc.send('ag-color-mod:state-changed', state);
      wc.send('ag-color-mod:changed', legacyMap);
    } catch {}
  }
}

function writeStateSync(state, excludeSenderId, silent, stylesFilePath = STYLES_FILE) {
  const resolvedStylesPath = path.resolve(stylesFilePath);
  const safe = sanitizeState(state);
  const tmpPath = `${resolvedStylesPath}.tmp`;
  const payload = JSON.stringify(safe, null, 2) + '\n';
  try {
    try {
      fs.writeFileSync(tmpPath, payload, 'utf-8');
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        fs.mkdirSync(path.dirname(resolvedStylesPath), { recursive: true });
        fs.writeFileSync(tmpPath, payload, 'utf-8');
      } else {
        throw err;
      }
    }
    fs.renameSync(tmpPath, resolvedStylesPath);
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch {}
    throw err;
  }
  const st = statIfExists(resolvedStylesPath);
  if (st) {
    cachedState = safe;
    cachedStateMtimeMs = st.mtimeMs;
    cachedStateSize = st.size;
    cachedStatePath = resolvedStylesPath;
  } else {
    resetStateCache();
  }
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
  let prev = state[bucket][id] ? { ...state[bucket][id] } : null;
  if (!prev && kind === 'project' && label && id.startsWith('id:')) {
    const fallbackKey = 'label:' + label;
    if (state[bucket][fallbackKey]) {
      prev = { ...state[bucket][fallbackKey] };
      delete state[bucket][fallbackKey];
    }
  }
  prev = prev || {};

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

  if (Object.prototype.hasOwnProperty.call(patch, 'badge')) {
    const b = sanitizeBadge(patch.badge);
    if (!b) delete prev.badge;
    else prev.badge = b;
  }

  if (kind === 'project' && Object.prototype.hasOwnProperty.call(patch, 'alias')) {
    const a = sanitizeAlias(patch.alias);
    if (!a) delete prev.alias;
    else prev.alias = a;
  }

  if (kind === 'project' && typeof label === 'string' && label.trim()) {
    prev.label = label.trim().slice(0, 140);
  }

  if (!prev.color && !prev.icon && !prev.badge && !prev.alias) {
    delete state[bucket][id];
  } else {
    state[bucket][id] = prev;
  }

  writeStateSync(state, undefined, false);
}

function updateSettings(patch) {
  const state = readStateSync();
  state.settings = state.settings || { projectGuides: true };
  if (Object.prototype.hasOwnProperty.call(patch, 'projectGuides')) {
    state.settings.projectGuides = Boolean(patch.projectGuides);
  }
  writeStateSync(state, undefined, false);
  return state.settings;
}

function resetCatalogCache() {
  cachedCatalog = null;
  cachedCatalogById = null;
  cachedCatalogMtimeMs = -1;
  cachedCatalogSize = -1;
}

function readCatalogSync() {
  try {
    const st = statIfExists(CATALOG_FILE);
    if (st) {
      if (cachedCatalog && st.mtimeMs === cachedCatalogMtimeMs && st.size === cachedCatalogSize) {
        return cachedCatalog;
      }
      const parsed = JSON.parse(fs.readFileSync(CATALOG_FILE, 'utf-8'));
      const byId = new Map();
      const icons = Array.isArray(parsed?.icons) ? parsed.icons : [];
      for (let i = 0; i < icons.length; i++) {
        const ic = icons[i];
        if (ic && ic.id) byId.set(ic.id, ic);
      }
      cachedCatalog = parsed;
      cachedCatalogById = byId;
      cachedCatalogMtimeMs = st.mtimeMs;
      cachedCatalogSize = st.size;
      return cachedCatalog;
    }
    resetCatalogCache();
  } catch (err) {
    resetCatalogCache();
    console.warn('[AgBetterProjects] Failed to read icons_catalog.json:', err?.message || err);
  }
  return { version: 1, total: 0, categories: [], icons: [] };
}

// --- Custom SVG / PNG / WebP / ICO Icons (stored in custom_icons/) ---
function sanitizeSvgContent(svgText) {
  let s = String(svgText || '');
  // Strip active content & inline event handlers (defense-in-depth; also rendered inside <img>)
  s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '');
  s = s.replace(/<script\b[^>]*\/?>/gi, '');
  s = s.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, '');
  s = s.replace(/<foreignObject\b[^>]*\/?>/gi, '');
  s = s.replace(/<(?:iframe|object|embed)\b[^>]*>[\s\S]*?<\/(?:iframe|object|embed)\s*>/gi, '');
  s = s.replace(/<(?:iframe|object|embed)\b[^>]*\/?>/gi, '');
  s = s.replace(/(?:[\s/]+)on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(
    /(?:[\s/]+)(?:xlink:)?href\s*=\s*(?:"\s*(?:javascript|vbscript|data:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data:\s*text\/html)[^']*'|(?:\s*(?:javascript|vbscript|data:\s*text\/html)[^\s>]*))/gi,
    ''
  );
  return s;
}

function readCustomIconFileChecked(filePath) {
  if (typeof filePath !== 'string' || !filePath) {
    throw new Error('Missing icon file path');
  }
  const ext = path.extname(filePath).toLowerCase();
  if (!CUSTOM_ICON_EXT_MIME[ext]) {
    throw new Error(`Unsupported icon format: ${ext || '(none)'}`);
  }
  let st;
  try {
    st = fs.statSync(filePath);
  } catch {
    throw new Error('File not found');
  }
  if (!st.isFile()) {
    throw new Error('Selected path is not a file');
  }
  if (st.size <= 0) {
    throw new Error('Empty icon file');
  }
  if (st.size > MAX_CUSTOM_ICON_BYTES) {
    throw new Error(`Icon exceeds maximum size of ${Math.round(MAX_CUSTOM_ICON_BYTES / 1024)} KB`);
  }
  return fs.readFileSync(filePath);
}

function validateCustomIconBuffer(ext, rawBuf) {
  const lowExt = String(ext || '').toLowerCase();
  if (!CUSTOM_ICON_EXT_MIME[lowExt]) {
    throw new Error(`Unsupported icon format: ${lowExt}`);
  }
  if (!Buffer.isBuffer(rawBuf) || rawBuf.length === 0) {
    throw new Error('Empty icon file');
  }
  if (rawBuf.length > MAX_CUSTOM_ICON_BYTES) {
    throw new Error(`Icon exceeds maximum size of ${Math.round(MAX_CUSTOM_ICON_BYTES / 1024)} KB`);
  }

  if (lowExt === '.png') {
    if (rawBuf.length < 8 || !rawBuf.subarray(0, 8).equals(PNG_MAGIC_8)) {
      throw new Error('Invalid PNG header');
    }
    return rawBuf;
  }
  if (lowExt === '.webp') {
    if (
      rawBuf.length < 12 ||
      rawBuf.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      rawBuf.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      throw new Error('Invalid WebP header');
    }
    return rawBuf;
  }
  if (lowExt === '.ico') {
    const isIco = rawBuf.length >= 4 && rawBuf[0] === 0 && rawBuf[1] === 0 && (rawBuf[2] === 1 || rawBuf[2] === 2) && rawBuf[3] === 0;
    const isPng = rawBuf.length >= 8 && rawBuf[0] === 0x89 && rawBuf[1] === 0x50 && rawBuf[2] === 0x4e && rawBuf[3] === 0x47;
    if (!isIco && !isPng) {
      throw new Error('Invalid ICO header');
    }
    return rawBuf;
  }
  // SVG
  const text = rawBuf.toString('utf-8');
  if (!/<svg\b/i.test(text)) {
    throw new Error('Invalid SVG file (missing <svg> root)');
  }
  return Buffer.from(sanitizeSvgContent(text), 'utf-8');
}

function buildCustomIconMeta(filename, buf) {
  const ext = path.extname(filename).toLowerCase();
  const mime = CUSTOM_ICON_EXT_MIME[ext] || 'application/octet-stream';
  const rawStem = filename.slice(0, -ext.length).replace(/-[0-9a-f]{8}$/i, '');
  const displayName = rawStem
    .replace(/[_\-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Custom Icon';
  return {
    id: `custom:${filename}`,
    name: displayName,
    cat: 'custom',
    kind: 'url',
    src: `data:${mime};base64,${buf.toString('base64')}`,
    tags: `${rawStem.toLowerCase()} custom uploaded user logo свой своя логотип`,
  };
}

function validateAndSaveCustomIcon(origName, rawBuf, targetDir = CUSTOM_ICONS_DIR) {
  const ext = path.extname(String(origName || '')).toLowerCase();
  const cleanBuf = validateCustomIconBuffer(ext, rawBuf);
  const rawStem = path.basename(String(origName || 'icon'), ext)
    .replace(/[^A-Za-z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'icon';
  const hash8 = crypto.createHash('sha256').update(cleanBuf).digest('hex').slice(0, 8);
  const filename = `${rawStem}-${hash8}${ext}`;
  if (!sanitizeCustomIconFilename(filename)) {
    throw new Error('Could not build safe custom icon filename');
  }
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  const dest = path.join(targetDir, filename);
  const tmp = `${dest}.tmp`;
  try {
    fs.writeFileSync(tmp, cleanBuf);
    fs.renameSync(tmp, dest);
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
  return buildCustomIconMeta(filename, cleanBuf);
}

function listCustomIconsSync(targetDir = CUSTOM_ICONS_DIR) {
  try {
    const resolvedDir = path.resolve(targetDir);
    let entries;
    try {
      entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    } catch (err) {
      if (err && err.code === 'ENOENT') return [];
      throw err;
    }
    const found = [];
    for (const ent of entries) {
      if (!ent.isFile()) continue;
      if (!sanitizeCustomIconFilename(ent.name)) continue;
      const full = path.join(resolvedDir, ent.name);
      const st = statIfExists(full);
      if (!st || st.size <= 0 || st.size > MAX_CUSTOM_ICON_BYTES) continue;
      try {
        const cacheKey = `${full}:${st.mtimeMs}:${st.size}`;
        let meta = customIconDataCache.get(cacheKey);
        if (meta) {
          // Refresh LRU recency
          customIconDataCache.delete(cacheKey);
          customIconDataCache.set(cacheKey, meta);
        } else {
          const buf = fs.readFileSync(full);
          meta = buildCustomIconMeta(ent.name, buf);
          if (customIconDataCache.size >= MAX_CUSTOM_ICON_CACHE) {
            const oldestKey = customIconDataCache.keys().next().value;
            if (oldestKey !== undefined) customIconDataCache.delete(oldestKey);
          }
          customIconDataCache.set(cacheKey, meta);
        }
        found.push({ mtimeMs: st.mtimeMs, meta });
      } catch {}
    }
    found.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return found.map((x) => x.meta);
  } catch (err) {
    console.warn('[AgBetterProjects] Failed to list custom_icons:', err?.message || err);
    return [];
  }
}

function deleteCustomIconSync(iconId, targetDir = CUSTOM_ICONS_DIR) {
  const safeId = sanitizeIconId(iconId);
  if (!safeId || !safeId.startsWith('custom:')) return false;
  const filename = safeId.slice(7);
  if (!sanitizeCustomIconFilename(filename)) return false;
  const resolvedDir = path.resolve(targetDir);
  const full = path.resolve(resolvedDir, filename);
  if (path.dirname(full) !== resolvedDir) return false;
  if (!fs.existsSync(full)) return false;
  fs.unlinkSync(full);
  for (const key of Array.from(customIconDataCache.keys())) {
    if (key.startsWith(`${full}:`)) {
      customIconDataCache.delete(key);
    }
  }
  return true;
}

function purgeDeletedCustomIconFromState(iconId, stylesFilePath = STYLES_FILE, legacyFilePath = LEGACY_COLORS_FILE, silent = false) {
  const safeId = sanitizeIconId(iconId);
  if (!safeId || !safeId.startsWith('custom:')) return false;
  const state = readStateSync(stylesFilePath, legacyFilePath);
  let changed = false;

  for (const bucketName of ['chats', 'projects']) {
    const bucket = state[bucketName] || {};
    for (const [k, entry] of Object.entries(bucket)) {
      if (entry && entry.icon === safeId) {
        delete entry.icon;
        changed = true;
        if (!entry.color && !entry.icon && !entry.badge && !entry.alias) {
          delete bucket[k];
        }
      }
    }
  }

  if (Array.isArray(state.recentIcons)) {
    const nextRecent = state.recentIcons.filter((x) => x !== safeId);
    if (nextRecent.length !== state.recentIcons.length) {
      state.recentIcons = nextRecent;
      changed = true;
    }
  }

  if (changed) {
    writeStateSync(state, undefined, silent, stylesFilePath);
  }
  return changed;
}

// --- Auto-Detect Project Stack & Favicon ---
function fileUriToPath(uri) {
  if (typeof uri !== 'string' || !uri) return null;
  if (uri.startsWith('file://')) {
    try {
      return fileURLToPath(uri);
    } catch {
      // Fallback for encoded Windows URIs like file:///s%3A/foo
      try {
        let p = decodeURIComponent(uri.replace(/^file:\/\//i, ''));
        if (process.platform === 'win32' && /^\/[A-Za-z]:/.test(p)) {
          p = p.slice(1);
        }
        return path.normalize(p);
      } catch {
        return null;
      }
    }
  }
  return uri;
}

function isExistingDir(p) {
  const st = statIfExists(p);
  return Boolean(st && st.isDirectory());
}

function getAppStorageDirMap(storagePath) {
  const st = statIfExists(storagePath);
  if (!st || !st.isFile()) return null;
  if (
    cachedAppStorageUriMap &&
    cachedAppStoragePath === storagePath &&
    cachedAppStorageMtimeMs === st.mtimeMs &&
    cachedAppStorageSize === st.size
  ) {
    return cachedAppStorageUriMap;
  }
  const text = fs.readFileSync(storagePath, 'utf-8');
  const map = new Map();
  const re = /file:\/\/\/[^"\\]+/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const p = fileUriToPath(m[0]);
    if (!p) continue;
    const base = path.basename(p).toLowerCase();
    if (!base) continue;
    let list = map.get(base);
    if (!list) {
      list = [];
      map.set(base, list);
    }
    if (!list.includes(p)) list.push(p);
  }
  cachedAppStoragePath = storagePath;
  cachedAppStorageMtimeMs = st.mtimeMs;
  cachedAppStorageSize = st.size;
  cachedAppStorageUriMap = map;
  return map;
}

function resolveProjectDirSync(projectId, label, hintPaths) {
  // 1. Check renderer-provided hints (from React Fiber / Redux sidebarProjects.projects)
  if (Array.isArray(hintPaths)) {
    for (const raw of hintPaths) {
      const p = fileUriToPath(raw);
      if (isExistingDir(p)) return p;
    }
  }

  const rawUuid = typeof projectId === 'string' && projectId.startsWith('id:') ? projectId.slice(3) : projectId;

  // 2. Check Antigravity conversation_summaries.db using Node's built-in node:sqlite (if available)
  if (rawUuid) {
    try {
      const dbPath = path.join(os.homedir(), '.gemini', 'antigravity', 'conversation_summaries.db');
      if (statIfExists(dbPath)) {
        const { DatabaseSync } = require('node:sqlite');
        const db = new DatabaseSync(dbPath, { readOnly: true });
        try {
          const rows = db
            .prepare("SELECT DISTINCT workspace_uris FROM conversation_summaries WHERE project_id = ? AND workspace_uris != '' LIMIT 8")
            .all(rawUuid);
          for (const row of rows) {
            try {
              const uris = JSON.parse(row.workspace_uris);
              if (Array.isArray(uris)) {
                for (const u of uris) {
                  const p = fileUriToPath(u);
                  if (isExistingDir(p)) return p;
                }
              }
            } catch {}
          }
        } finally {
          db.close();
        }
      }
    } catch {}
  }

  // 3. Fallback: scan Antigravity app_storage.json (mtime+size cached) for file:// URIs whose basename matches label
  if (typeof label === 'string' && label.trim()) {
    try {
      const appData =
        process.platform === 'win32'
          ? process.env.APPDATA
          : process.platform === 'darwin'
            ? path.join(os.homedir(), 'Library', 'Application Support')
            : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
      const storagePath = appData ? path.join(appData, 'Antigravity', 'app_storage.json') : '';
      if (storagePath) {
        const uriMap = getAppStorageDirMap(storagePath);
        const candidates = uriMap?.get(label.trim().toLowerCase());
        if (candidates) {
          for (const p of candidates) {
            if (isExistingDir(p)) return p;
          }
        }
      }
    } catch {}
  }

  return null;
}

const FAVICON_CANDIDATE_RELPATHS = [
  'favicon.svg',
  'favicon.png',
  'favicon.ico',
  'public/favicon.svg',
  'public/favicon.png',
  'public/favicon.ico',
  'static/favicon.svg',
  'static/favicon.png',
  'static/favicon.ico',
  'app/icon.svg',
  'app/icon.png',
  'app/favicon.ico',
  'src/favicon.svg',
  'src/favicon.png',
  'src/favicon.ico',
  'assets/icon.svg',
  'assets/icon.png',
  'assets/logo.svg',
  'icon.svg',
  'icon.png',
  'logo.svg',
];

const FAVICON_CANDIDATES = FAVICON_CANDIDATE_RELPATHS.map((rel) => {
  const slash = rel.indexOf('/');
  const relFile = slash === -1 ? rel : rel.slice(slash + 1);
  return {
    rel,
    dir: slash === -1 ? '' : rel.slice(0, slash).toLowerCase(),
    relFile,
    fileLower: relFile.toLowerCase(),
  };
});

const SOURCE_EXT_TO_ICON_ID = {
  '.py': 'file:python',
  '.pyw': 'file:python',
  '.ts': 'file:ts',
  '.tsx': 'file:react-ts',
  '.js': 'file:js',
  '.mjs': 'file:js',
  '.jsx': 'file:react',
  '.rs': 'file:rust',
  '.go': 'file:go',
  '.cpp': 'file:cplus',
  '.cc': 'file:cplus',
  '.cxx': 'file:cplus',
  '.c': 'file:c',
  '.cs': 'file:csharp',
  '.java': 'file:java',
  '.kt': 'file:kotlin',
  '.swift': 'file:swift',
  '.rb': 'file:ruby',
  '.php': 'file:php',
  '.sh': 'file:shell',
  '.ps1': 'file:shell',
  '.yml': 'file:yaml',
  '.yaml': 'file:yaml',
};

function getCatalogIndex(catalogIcons) {
  if (!Array.isArray(catalogIcons)) {
    readCatalogSync();
    if (cachedCatalogById) return cachedCatalogById;
    return new Map();
  }
  if (cachedCatalog && cachedCatalogById && catalogIcons === cachedCatalog.icons) {
    return cachedCatalogById;
  }
  const byId = new Map();
  for (let i = 0; i < catalogIcons.length; i++) {
    const ic = catalogIcons[i];
    if (ic && ic.id) byId.set(ic.id, ic);
  }
  return byId;
}

function detectProjectStack(dirPath, catalogIcons) {
  if (!isExistingDir(dirPath)) {
    return { dirPath: null, suggestions: [] };
  }
  const byId = getCatalogIndex(catalogIcons);

  const suggestions = [];
  const seenIds = new Set();
  const addCatalogSuggestion = (iconId, reason) => {
    if (!iconId || seenIds.has(iconId)) return;
    const meta = byId.get(iconId);
    if (!meta) return;
    seenIds.add(iconId);
    suggestions.push({
      kind: 'catalog',
      iconId: meta.id,
      name: meta.name,
      reason,
    });
  };

  let entries = [];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return { dirPath, suggestions: [] };
  }

  const lowerToReal = new Map();
  const dirLowerToReal = new Map();
  for (const ent of entries) {
    let isFile = ent.isFile();
    let isDir = ent.isDirectory();
    if (!isFile && !isDir && ent.isSymbolicLink()) {
      const st = statIfExists(path.join(dirPath, ent.name));
      if (st) {
        isFile = st.isFile();
        isDir = st.isDirectory();
      }
    }
    if (isFile) {
      lowerToReal.set(ent.name.toLowerCase(), ent.name);
    } else if (isDir) {
      dirLowerToReal.set(ent.name.toLowerCase(), ent.name);
    }
  }
  const hasFile = (name) => lowerToReal.has(name.toLowerCase());
  const hasExt = (ext) => {
    const low = ext.toLowerCase();
    for (const n of lowerToReal.keys()) {
      if (n.endsWith(low)) return true;
    }
    return false;
  };
  const hasDirSuffix = (s1, s2) => {
    for (const d of dirLowerToReal.keys()) {
      if (d.endsWith(s1) || d.endsWith(s2)) return true;
    }
    return false;
  };

  // 1. Inspect package.json dependencies (most specific frameworks first)
  if (hasFile('package.json')) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(dirPath, lowerToReal.get('package.json')), 'utf-8'));
      const deps = {
        ...(pkg.dependencies && typeof pkg.dependencies === 'object' ? pkg.dependencies : {}),
        ...(pkg.devDependencies && typeof pkg.devDependencies === 'object' ? pkg.devDependencies : {}),
      };
      const hasDep = (d) => Object.prototype.hasOwnProperty.call(deps, d);
      const hasTs = hasDep('typescript') || hasFile('tsconfig.json');

      if (hasDep('next')) addCatalogSuggestion('file:next', 'package.json (next)');
      if (hasDep('nuxt') || hasDep('nuxt3')) addCatalogSuggestion('file:nuxt', 'package.json (nuxt)');
      if (hasDep('astro')) addCatalogSuggestion('file:astro', 'package.json (astro)');
      if (hasDep('svelte') || hasDep('@sveltejs/kit')) addCatalogSuggestion('file:svelte', 'package.json (svelte)');
      if (hasDep('@angular/core')) addCatalogSuggestion('file:angular', 'package.json (angular)');
      if (hasDep('vue')) addCatalogSuggestion('file:vue', 'package.json (vue)');
      if (hasDep('react') || hasDep('react-dom')) {
        addCatalogSuggestion(hasTs && byId.has('file:react-ts') ? 'file:react-ts' : 'file:react', 'package.json (react)');
      }
      if (hasDep('@nestjs/core')) addCatalogSuggestion('file:nest', 'package.json (nestjs)');
      if (hasDep('vite')) addCatalogSuggestion('file:vite', 'package.json (vite)');
      if (hasDep('prisma') || hasDep('@prisma/client')) addCatalogSuggestion('file:prisma', 'package.json (prisma)');
      if (hasDep('drizzle-orm')) addCatalogSuggestion('file:drizzle', 'package.json (drizzle)');
      if (hasDep('tailwindcss')) addCatalogSuggestion('file:tailwind', 'package.json (tailwindcss)');
      if (hasDep('graphql')) addCatalogSuggestion('file:graphql', 'package.json (graphql)');
      if (hasDep('@supabase/supabase-js')) addCatalogSuggestion('file:supabase', 'package.json (supabase)');
      if (hasDep('firebase')) addCatalogSuggestion('file:firebase', 'package.json (firebase)');
      if (hasDep('webpack')) addCatalogSuggestion('file:webpack', 'package.json (webpack)');
      if (hasTs) addCatalogSuggestion('file:ts', 'TypeScript');
      else addCatalogSuggestion('file:node', 'package.json');
    } catch {
      addCatalogSuggestion('file:node', 'package.json');
    }
  }

  // 2. Ecosystem & language manifests
  if (hasFile('Cargo.toml')) addCatalogSuggestion('file:rust', 'Cargo.toml');
  if (
    hasFile('pyproject.toml') ||
    hasFile('requirements.txt') ||
    hasFile('setup.py') ||
    hasFile('Pipfile') ||
    hasFile('poetry.lock')
  ) {
    const pyReason = hasFile('pyproject.toml')
      ? 'pyproject.toml'
      : hasFile('requirements.txt')
        ? 'requirements.txt'
        : 'Python';
    addCatalogSuggestion('file:python', pyReason);
  }
  if (hasFile('go.mod')) addCatalogSuggestion('file:go', 'go.mod');
  if (hasFile('composer.json')) {
    try {
      const comp = fs.readFileSync(path.join(dirPath, lowerToReal.get('composer.json')), 'utf-8');
      if (comp.includes('laravel/framework')) addCatalogSuggestion('file:laravel', 'composer.json (laravel)');
    } catch {}
    addCatalogSuggestion('file:php', 'composer.json');
  }
  if (hasFile('Gemfile')) addCatalogSuggestion('file:ruby', 'Gemfile');
  if (hasFile('build.gradle.kts')) {
    addCatalogSuggestion('file:kotlin', 'build.gradle.kts');
    addCatalogSuggestion('file:gradle', 'build.gradle.kts');
  } else if (hasFile('build.gradle')) {
    addCatalogSuggestion('file:gradle', 'build.gradle');
    addCatalogSuggestion('file:java', 'build.gradle');
  }
  if (hasFile('pom.xml')) addCatalogSuggestion('file:java', 'pom.xml');
  if (hasFile('pubspec.yaml')) addCatalogSuggestion('file:dart', 'pubspec.yaml');
  if (hasFile('Package.swift') || hasDirSuffix('.xcodeproj', '.xcworkspace')) {
    addCatalogSuggestion('file:swift', 'Swift / Xcode');
  }
  if (hasExt('.csproj') || hasExt('.sln')) addCatalogSuggestion('file:csharp', '.NET / C#');
  if (hasFile('CMakeLists.txt')) {
    addCatalogSuggestion('file:cmake', 'CMakeLists.txt');
    addCatalogSuggestion('file:cplus', 'CMakeLists.txt');
  }
  if (hasFile('build.zig') || hasFile('build.zig.zon')) addCatalogSuggestion('file:zig', 'Zig');
  if (hasFile('mix.exs')) addCatalogSuggestion('file:elixir', 'mix.exs');
  if (hasFile('deno.json') || hasFile('deno.jsonc')) addCatalogSuggestion('file:deno', 'deno.json');
  if (hasFile('bun.lock') || hasFile('bun.lockb')) addCatalogSuggestion('file:bun', 'Bun');
  if (hasFile('tsconfig.json')) addCatalogSuggestion('file:ts', 'tsconfig.json');
  if (hasFile('AndroidManifest.xml') || dirLowerToReal.has('android')) addCatalogSuggestion('file:android', 'Android');

  if (hasFile('manifest.json')) {
    try {
      const mf = JSON.parse(fs.readFileSync(path.join(dirPath, lowerToReal.get('manifest.json')), 'utf-8'));
      if (mf && mf.manifest_version) {
        addCatalogSuggestion('mat:ExtensionIcon', 'manifest.json (Browser Extension)');
      }
    } catch {}
  }

  if (
    hasFile('Dockerfile') ||
    hasFile('docker-compose.yml') ||
    hasFile('docker-compose.yaml') ||
    hasFile('compose.yml') ||
    hasFile('compose.yaml')
  ) {
    addCatalogSuggestion('file:docker', hasFile('Dockerfile') ? 'Dockerfile' : 'docker-compose');
  }
  if (hasExt('.tf')) addCatalogSuggestion('file:terraform', 'Terraform (.tf)');

  // 3. Fallback: dominant top-level source file extension
  if (suggestions.length === 0) {
    const counts = new Map();
    for (const lowName of lowerToReal.keys()) {
      const ext = path.extname(lowName);
      const targetId = SOURCE_EXT_TO_ICON_ID[ext];
      if (targetId && byId.has(targetId)) {
        counts.set(targetId, (counts.get(targetId) || 0) + 1);
      }
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    for (const [iconId, cnt] of sorted.slice(0, 3)) {
      addCatalogSuggestion(iconId, `${cnt} file(s)`);
    }
  }

  // 4. Detect project favicon / logo files (up to 2) — skip missing top-level files/subdirs without syscalls
  const faviconSuggestions = [];
  for (const cand of FAVICON_CANDIDATES) {
    if (faviconSuggestions.length >= 2) break;
    if (cand.dir ? !dirLowerToReal.has(cand.dir) : !lowerToReal.has(cand.fileLower)) {
      continue;
    }
    const full = cand.dir
      ? path.join(dirPath, dirLowerToReal.get(cand.dir), cand.relFile)
      : path.join(dirPath, lowerToReal.get(cand.fileLower));
    try {
      const st = statIfExists(full);
      if (!st || !st.isFile() || st.size <= 0 || st.size > MAX_CUSTOM_ICON_BYTES) continue;
      const ext = path.extname(full).toLowerCase();
      if (!CUSTOM_ICON_EXT_MIME[ext]) continue;
      const rawBuf = fs.readFileSync(full);
      const validBuf = validateCustomIconBuffer(ext, rawBuf);
      const mime = CUSTOM_ICON_EXT_MIME[ext];
      faviconSuggestions.push({
        kind: 'favicon',
        filePath: full,
        name: path.basename(full),
        reason: cand.rel,
        previewSrc: `data:${mime};base64,${validBuf.toString('base64')}`,
      });
    } catch {}
  }

  // Put stack suggestions + favicons together (cap at 6 total, preserving favicons)
  const merged = [...faviconSuggestions, ...suggestions].slice(0, 6);
  return { dirPath, suggestions: merged };
}

function ensureIpc() {
  if (ipcRegistered) return;
  ipcRegistered = true;
  const { ipcMain, dialog, BrowserWindow } = getElectron();

  ipcMain.handle('ag-color-mod:load-state', async () => readStateCached());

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

  ipcMain.handle('ag-color-mod:list-custom-icons', async () => listCustomIconsSync());

  ipcMain.handle('ag-color-mod:pick-custom-icon', async (event) => {
    try {
      const win = BrowserWindow?.fromWebContents?.(event?.sender) || undefined;
      const res = await dialog.showOpenDialog(win, {
        properties: ['openFile'],
        filters: [
          { name: 'Icon Images (SVG, PNG, WebP, ICO)', extensions: ['svg', 'png', 'webp', 'ico'] },
        ],
      });
      if (!res || res.canceled || !res.filePaths || !res.filePaths[0]) return null;
      const filePath = res.filePaths[0];
      const buf = readCustomIconFileChecked(filePath);
      return validateAndSaveCustomIcon(path.basename(filePath), buf);
    } catch (err) {
      console.warn('[AgBetterProjects] pick-custom-icon failed:', err?.message || err);
      return { error: err?.message || 'Failed to load icon' };
    }
  });

  ipcMain.handle('ag-color-mod:import-custom-icon', async (_event, payload) => {
    try {
      if (!payload || typeof payload !== 'object') return null;
      if (typeof payload.filePath === 'string' && payload.filePath) {
        const buf = readCustomIconFileChecked(payload.filePath);
        return validateAndSaveCustomIcon(path.basename(payload.filePath), buf);
      }
      if (typeof payload.name === 'string' && typeof payload.dataBase64 === 'string') {
        const maxB64Len = Math.ceil((MAX_CUSTOM_ICON_BYTES * 4) / 3) + 64;
        if (payload.dataBase64.length > maxB64Len) {
          throw new Error(`Icon exceeds maximum size of ${Math.round(MAX_CUSTOM_ICON_BYTES / 1024)} KB`);
        }
        const buf = Buffer.from(payload.dataBase64, 'base64');
        return validateAndSaveCustomIcon(payload.name, buf);
      }
      return null;
    } catch (err) {
      console.warn('[AgBetterProjects] import-custom-icon failed:', err?.message || err);
      return { error: err?.message || 'Failed to import icon' };
    }
  });

  ipcMain.handle('ag-color-mod:delete-custom-icon', async (_event, iconId) => {
    try {
      const ok = deleteCustomIconSync(iconId);
      if (ok) {
        purgeDeletedCustomIconFromState(iconId);
      }
      return ok;
    } catch (err) {
      console.warn('[AgBetterProjects] delete-custom-icon failed:', err?.message || err);
      return false;
    }
  });

  ipcMain.handle('ag-color-mod:detect-project-icon', async (_event, payload) => {
    try {
      const p = payload && typeof payload === 'object' ? payload : {};
      const dirPath = p.dirPath && isExistingDir(p.dirPath)
        ? p.dirPath
        : resolveProjectDirSync(p.projectId, p.label, p.folderPaths);
      if (!dirPath) return { dirPath: null, suggestions: [] };
      return detectProjectStack(dirPath, readCatalogSync().icons);
    } catch (err) {
      console.warn('[AgBetterProjects] detect-project-icon failed:', err?.message || err);
      return { dirPath: null, suggestions: [], error: err?.message || String(err) };
    }
  });

  ipcMain.handle('ag-color-mod:pick-project-folder', async (event) => {
    try {
      const win = BrowserWindow?.fromWebContents?.(event?.sender) || undefined;
      const res = await dialog.showOpenDialog(win, {
        properties: ['openDirectory'],
      });
      if (!res || res.canceled || !res.filePaths || !res.filePaths[0]) return null;
      return res.filePaths[0];
    } catch (err) {
      console.warn('[AgBetterProjects] pick-project-folder failed:', err?.message || err);
      return null;
    }
  });

  // Legacy V1 handlers
  ipcMain.handle('ag-color-mod:load', async () => toLegacyChatColorsMap(readStateCached()));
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
      // Preserve icon-only / badge-only chat entries
      for (const [k, entry] of Object.entries(state.chats)) {
        if (!nextChats[k] && (entry.icon || entry.badge)) {
          const kept = {};
          if (entry.icon) kept.icon = entry.icon;
          if (entry.badge) kept.badge = entry.badge;
          nextChats[k] = kept;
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

function isEditOnlyMenu(items) {
  let normalCount = 0;
  let editHits = 0;
  for (const it of items) {
    if (!it || it.type === 'separator') continue;
    normalCount++;
    const role = typeof it.role === 'string' ? it.role.toLowerCase() : '';
    const label = typeof it.label === 'string' ? it.label.trim().toLowerCase() : '';
    const id = typeof it.id === 'string' ? it.id.trim().toLowerCase() : '';
    if (
      (role && EDIT_ONLY_MENU_TOKENS.has(role)) ||
      (label && EDIT_ONLY_MENU_TOKENS.has(label)) ||
      (id && EDIT_ONLY_MENU_TOKENS.has(id) && id !== 'copy')
    ) {
      editHits++;
    }
  }
  return normalCount > 0 && editHits === normalCount;
}

function classifyContextMenu(items, targetKind) {
  if (!Array.isArray(items) || items.length === 0) return null;
  let chatLabelHits = 0;
  let projLabelHits = 0;
  let chatIdHits = 0;
  let projIdHits = 0;
  let sharedIdHits = 0;
  let foreignIdHits = 0;
  let normalItems = 0;

  for (const it of items) {
    if (!it || it.type === 'separator') continue;
    normalItems++;
    if (typeof it.label === 'string') {
      if (CONVERSATION_MENU_LABELS.has(it.label)) chatLabelHits++;
      if (PROJECT_MENU_LABELS.has(it.label) || it.label.startsWith('Reveal in ')) projLabelHits++;
    }
    if (typeof it.id === 'string' && it.id) {
      const id = it.id.toLowerCase();
      if (PROJECT_ONLY_MENU_IDS.has(id) || id.startsWith('sort-')) projIdHits++;
      else if (CHAT_ONLY_MENU_IDS.has(id)) chatIdHits++;
      else if (SHARED_MENU_IDS.has(id)) sharedIdHits++;
      else if (!/^cmi-\d+/.test(id)) foreignIdHits++;
    }
  }

  // 1. Primary: English labels (fast path)
  if (targetKind === 'project' && projLabelHits >= 1) return 'project';
  if (targetKind === 'chat' && chatLabelHits >= 2) return 'chat';

  // 2. Locale-independent fallback: Antigravity item.id signatures
  if (projIdHits >= 1 && chatIdHits === 0) return 'project';
  if (chatIdHits >= 1 && projIdHits === 0) return 'chat';
  if (targetKind === 'project' && (projIdHits >= 1 || sharedIdHits >= 2)) return 'project';
  if (targetKind === 'chat' && (chatIdHits >= 1 || sharedIdHits >= 2)) return 'chat';

  // 3. Secondary label check (when targetKind wasn't passed or mismatched)
  if (projLabelHits >= 2) return 'project';
  if (chatLabelHits >= 2) return 'chat';

  // 4. Final localized fallback using verified rec.kind:
  //    reject edit-only menus and menus carrying explicit foreign (non-sidebar) item.ids
  if (
    (targetKind === 'project' || targetKind === 'chat') &&
    normalItems >= 2 &&
    foreignIdHits === 0 &&
    !isEditOnlyMenu(items)
  ) {
    return targetKind;
  }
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

function insertContextMenuItems(template, idx, items, sepAfter) {
  const toInsert = [];
  if (idx > 0 && template[idx - 1]?.type !== 'separator') {
    toInsert.push({ type: 'separator' });
  }
  toInsert.push(...items);
  if (sepAfter && idx < template.length && template[idx]?.type !== 'separator') {
    toInsert.push({ type: 'separator' });
  }
  template.splice(idx, 0, ...toInsert);
}

function findMenuAnchorIndex(items, template, idSet, labelPredicate) {
  for (let i = 0; i < template.length; i++) {
    const tId = typeof template[i]?.id === 'string' ? template[i].id.toLowerCase() : '';
    const rawId = typeof items?.[i]?.id === 'string' ? items[i].id.toLowerCase() : '';
    if ((tId && idSet.has(tId)) || (rawId && idSet.has(rawId))) {
      return i;
    }
  }
  return template.findIndex((it) => it && typeof it.label === 'string' && labelPredicate(it.label));
}

function augmentContextMenu(sender, items, template, onDone) {
  try {
    if (!sender || !Array.isArray(template)) return;
    const rec = ctxTargetBySender.get(sender.id);
    if (!rec || !rec.id || Date.now() - rec.ts > 4500) return;

    const menuKind = classifyContextMenu(items, rec.kind);
    if (!menuKind || menuKind !== rec.kind) return;

    const state = readStateCached();
    const bucket = menuKind === 'project' ? state.projects : state.chats;
    const entry =
      bucket[rec.id] ||
      (menuKind === 'project' && rec.label ? bucket['label:' + rec.label] : null) ||
      {};
    const activeColor = entry.color || null;
    const activeIcon = entry.icon || null;
    const hasMeta = Boolean(entry.badge || (menuKind === 'project' && entry.alias));
    const t = getStrings();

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

    const metaLabel = menuKind === 'project'
      ? (hasMeta ? t.badgeAliasActive : t.badgeAlias)
      : (hasMeta ? t.badgeActive : t.badge);

    // Single concise "Appearance" submenu: Palette + Icon + Badge/Alias + quick presets + guides toggle + resets
    const submenu = [
      {
        label: t.palette,
        icon: getColorWheelIcon(),
        click: () => openPicker('color'),
      },
      {
        label: activeIcon ? t.iconActive : t.icon,
        icon: getIconGridIcon(activeIcon ? activeColor || '#68a6f5' : null),
        click: () => openPicker('icon'),
      },
      {
        label: metaLabel,
        click: () => openPicker('meta'),
      },
      { type: 'separator' },
    ];

    for (const preset of QUICK_PRESETS) {
      const isActive = preset.hex === activeColor;
      const label = t.colors[preset.id] || preset.id;
      submenu.push({
        label: isActive ? `${label}  ✓` : label,
        icon: getSwatchIcon(preset.hex, isActive),
        click: () => {
          updateTargetStyle(menuKind, rec.id, { color: preset.hex, toggle: true }, rec.label);
          onDone?.();
        },
      });
    }

    if (menuKind === 'project') {
      submenu.push({ type: 'separator' });
      submenu.push({
        label: t.projectGuides,
        type: 'checkbox',
        checked: state.settings?.projectGuides !== false,
        click: (menuItem) => {
          updateSettings({ projectGuides: Boolean(menuItem?.checked) });
          onDone?.();
        },
      });
    }

    if (activeColor || activeIcon) {
      submenu.push({ type: 'separator' });
      if (activeColor) {
        submenu.push({
          label: t.none,
          icon: getSwatchIcon(null, false),
          click: () => {
            updateTargetStyle(menuKind, rec.id, { color: 'none' }, rec.label);
            onDone?.();
          },
        });
      }
      if (activeIcon) {
        submenu.push({
          label: t.resetIcon,
          click: () => {
            updateTargetStyle(menuKind, rec.id, { icon: 'none' }, rec.label);
            onDone?.();
          },
        });
      }
    }

    const appearanceItem = {
      label: t.appearance,
      icon: activeColor ? getSwatchIcon(activeColor, false) : getColorWheelIcon(),
      type: 'submenu',
      submenu,
    };

    if (menuKind === 'chat') {
      const splitIdx = findMenuAnchorIndex(
        items,
        template,
        CHAT_ANCHOR_IDS,
        (lbl) => lbl === 'Split' || lbl === 'Copy'
      );
      if (splitIdx !== -1) {
        let idx = splitIdx;
        while (idx + 1 < template.length && template[idx + 1]?.type !== 'separator') {
          idx++;
        }
        insertContextMenuItems(template, idx + 1, [appearanceItem], true);
      } else {
        insertContextMenuItems(template, template.length, [appearanceItem], false);
      }
    } else {
      // Project context menu: place right before Archive / Delete
      const dangerIdx = findMenuAnchorIndex(
        items,
        template,
        PROJECT_ANCHOR_IDS,
        (lbl) => lbl.startsWith('Archive') || lbl.startsWith('Delete')
      );
      if (dangerIdx > 0) {
        insertContextMenuItems(template, dangerIdx, [appearanceItem], true);
      } else {
        insertContextMenuItems(template, template.length, [appearanceItem], false);
      }
    }
  } catch (err) {
    console.warn('[AgBetterProjects] augmentContextMenu error:', err?.message || err);
  }
}

async function readModAssetCachedAsync(filePath) {
  try {
    const st = await fs.promises.stat(filePath);
    if (!st.isFile()) return null;
    const cached = modAssetCache.get(filePath);
    if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
      return cached.content;
    }
    const content = await fs.promises.readFile(filePath, 'utf-8');
    modAssetCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, content });
    return content;
  } catch {
    modAssetCache.delete(filePath);
    return null;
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
    if (attachedContents.has(hubContents)) return;
    attachedContents.add(hubContents);

    const cssPath = path.join(MOD_DIR, 'mod.css');
    const jsPath = path.join(MOD_DIR, 'mod.js');
    let cssKey = null;
    let injectSeq = 0;
    const inject = async () => {
      const seq = ++injectSeq;
      try {
        if (win?.isDestroyed?.() || hubContents.isDestroyed?.()) return;
        const [css, js] = await Promise.all([
          readModAssetCachedAsync(cssPath),
          readModAssetCachedAsync(jsPath),
        ]);
        if (seq !== injectSeq || win?.isDestroyed?.() || hubContents.isDestroyed?.()) return;
        if (css) {
          const nextKey = await hubContents.insertCSS(css).catch(() => null);
          if (nextKey) {
            if (seq !== injectSeq || win?.isDestroyed?.() || hubContents.isDestroyed?.()) {
              if (nextKey !== cssKey && !hubContents.isDestroyed?.()) {
                await hubContents.removeInsertedCSS(nextKey).catch(() => undefined);
              }
              return;
            }
            const prev = cssKey;
            cssKey = nextKey;
            if (prev && prev !== nextKey) {
              await hubContents.removeInsertedCSS(prev).catch(() => undefined);
            }
          }
        }
        if (seq !== injectSeq || win?.isDestroyed?.() || hubContents.isDestroyed?.()) return;
        if (js) {
          await hubContents.executeJavaScript(js, true).catch((err) => {
            console.warn('[AgBetterProjects] executeJavaScript failed:', err?.message || err);
          });
        }
        if (seq !== injectSeq) return;
        const st = readStateCached();
        const chatCount = Object.keys(st.chats).length;
        const projCount = Object.keys(st.projects).length;
        console.log(
          `[AgBetterProjects] Injected into Hub window (wc=${hubContents.id}, chats=${chatCount}, projects=${projCount})`
        );
      } catch (err) {
        console.warn('[AgBetterProjects] inject error:', err?.message || err);
      }
    };

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      injectSeq++;
      trackedContents.delete(hubContents);
      attachedContents.delete(hubContents);
      ctxTargetBySender.delete(hubContents.id);
      try {
        const remove = hubContents.off || hubContents.removeListener;
        if (typeof remove === 'function') {
          remove.call(hubContents, 'did-finish-load', inject);
          remove.call(hubContents, 'destroyed', cleanup);
        }
      } catch {}
      try {
        const removeWin = win?.off || win?.removeListener;
        if (typeof removeWin === 'function') {
          removeWin.call(win, 'closed', cleanup);
        }
      } catch {}
    };

    hubContents.on('did-finish-load', inject);
    hubContents.once?.('destroyed', cleanup);
    win?.once?.('closed', cleanup);
  } catch (err) {
    console.warn('[AgBetterProjects] attach error:', err?.message || err);
  }
}

const api = {
  attach,
  augmentContextMenu,
  buildSwatchPng,
  buildColorWheelPng,
  computeFileSha256Async,
  normalizeHex,
  sanitizeIconId,
  sanitizeBadge,
  sanitizeAlias,
  sanitizeEntry,
  sanitizeState,
  classifyContextMenu,
  readStateSync,
  writeStateSync,
  resetStateCache,
  readCatalogSync,
  sanitizeSvgContent,
  readCustomIconFileChecked,
  validateAndSaveCustomIcon,
  listCustomIconsSync,
  deleteCustomIconSync,
  purgeDeletedCustomIconFromState,
  detectProjectStack,
  resolveProjectDirSync,
  fileUriToPath,
  hasNewPendingUpdate,
  getPendingUpdatePaths,
  spawnPostUpdateWatcher,
};

global.__agColorMod = api;
module.exports = api;
