'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const hook = require('../main_hook.js');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('normalizeHex supports 6-digit, 3-digit, legacy presets, and rejects invalid', () => {
  assert.equal(hook.normalizeHex('#4A90E2'), '#4a90e2');
  assert.equal(hook.normalizeHex(' #f0a '), '#ff00aa');
  assert.equal(hook.normalizeHex('red'), '#e05252');
  assert.equal(hook.normalizeHex('teal'), '#2fb8a6');
  assert.equal(hook.normalizeHex('not-a-color'), null);
  assert.equal(hook.normalizeHex('#12345'), null);
  assert.equal(hook.normalizeHex(null), null);
});

test('sanitizeIconId supports built-in, emoji, and custom icons while blocking unsafe inputs', () => {
  // Built-in
  assert.equal(hook.sanitizeIconId('folder:folder-red'), 'folder:folder-red');
  assert.equal(hook.sanitizeIconId('file:python'), 'file:python');
  assert.equal(hook.sanitizeIconId('mat:RocketLaunchIcon'), 'mat:RocketLaunchIcon');

  // Emoji (single, ZWJ sequence, flag, keycap, skin tone, dingbat)
  assert.equal(hook.sanitizeIconId('emoji:🚀'), 'emoji:🚀');
  assert.equal(hook.sanitizeIconId('emoji:👨‍💻'), 'emoji:👨‍💻');
  assert.equal(hook.sanitizeIconId('emoji:🇺🇦'), 'emoji:🇺🇦');
  assert.equal(hook.sanitizeIconId('emoji:1️⃣'), 'emoji:1️⃣');
  assert.equal(hook.sanitizeIconId('emoji:👍🏽'), 'emoji:👍🏽');
  assert.equal(hook.sanitizeIconId('emoji:⚡'), 'emoji:⚡');
  assert.equal(hook.sanitizeIconId('emoji:⚙️'), 'emoji:⚙️');
  assert.equal(hook.sanitizeIconId('emoji:  🔥  '), 'emoji:🔥');

  // Invalid emojis (plain ASCII, non-ASCII text, mixed text, lone ZWJ, too many graphemes)
  assert.equal(hook.sanitizeIconId('emoji:'), null);
  assert.equal(hook.sanitizeIconId('emoji:   '), null);
  assert.equal(hook.sanitizeIconId('emoji:hello'), null);
  assert.equal(hook.sanitizeIconId('emoji:Привет'), null);
  assert.equal(hook.sanitizeIconId('emoji:日本語'), null);
  assert.equal(hook.sanitizeIconId('emoji:hello🚀'), null);
  assert.equal(hook.sanitizeIconId('emoji:\u200D'), null);
  assert.equal(hook.sanitizeIconId('emoji:<script>🚀'), null);
  assert.equal(hook.sanitizeIconId('emoji:🚀🔥⚡'), null);
  assert.equal(hook.sanitizeIconId('emoji:' + '🚀'.repeat(20)), null);

  // Custom icons
  assert.equal(hook.sanitizeIconId('custom:logo-a1b2c3d4.svg'), 'custom:logo-a1b2c3d4.svg');
  assert.equal(hook.sanitizeIconId('custom:my_icon.png'), 'custom:my_icon.png');
  assert.equal(hook.sanitizeIconId('custom:fav.ico'), 'custom:fav.ico');
  assert.equal(hook.sanitizeIconId('custom:pic.webp'), 'custom:pic.webp');

  // Unsafe / traversal custom icons must be rejected
  assert.equal(hook.sanitizeIconId('custom:../secret.svg'), null);
  assert.equal(hook.sanitizeIconId('custom:dir/logo.png'), null);
  assert.equal(hook.sanitizeIconId('custom:dir\\logo.png'), null);
  assert.equal(hook.sanitizeIconId('custom:.hidden.svg'), null);
  assert.equal(hook.sanitizeIconId('custom:malware.exe'), null);
  assert.equal(hook.sanitizeIconId('unknown:foo'), null);
});

test('sanitizeState migrates V1 flat color map to V2 cleanly', () => {
  const legacyV1 = {
    'chat-1': 'red',
    'chat-2': '#0f8',
    'chat-3': 'invalid-color',
    '': '#ffffff',
  };
  const migrated = hook.sanitizeState(legacyV1);
  assert.equal(migrated.version, 2);
  assert.deepEqual(migrated.chats, {
    'chat-1': { color: '#e05252' },
    'chat-2': { color: '#00ff88' },
  });
  assert.deepEqual(migrated.projects, {});
  assert.deepEqual(migrated.settings, { projectGuides: true });
});

test('sanitizeState handles V2 projects with alias, badge, emoji, custom icons, and settings', () => {
  const raw = {
    version: 2,
    chats: {
      c1: 'blue',
      c2: { badge: 'BUG', color: '#e05252' },
      c3: { badge: { text: 'WIP\x00', color: '#e5a435' } }, // badge-only must be kept
      c4: { color: 'nope', icon: 'bad' }, // empty must be dropped
    },
    projects: {
      'id:p1': {
        label: 'Orange_Router_Setup',
        alias: 'Router Setup',
        badge: { text: 'PROD', color: '#42b86e' },
        icon: 'emoji:📡',
        color: '#e2924a',
        fill: 'icon',
      },
      'id:p2': {
        label: 'AliasOnly',
        alias: 'Clean Name',
      },
      'id:p3': {
        label: 'ShouldDrop',
        icon: 'custom:../evil.svg',
      },
    },
    recentColors: ['#111', '#111111', 'red', 'invalid'],
    recentIcons: ['emoji:🚀', 'custom:a.svg', 'custom:../x.svg', 'emoji:🚀'],
    settings: { projectGuides: false },
  };

  const clean = hook.sanitizeState(raw);
  assert.equal(clean.version, 2);
  assert.deepEqual(clean.chats.c1, { color: '#4a90e2' });
  assert.deepEqual(clean.chats.c2, { color: '#e05252', badge: { text: 'BUG' } });
  assert.deepEqual(clean.chats.c3, { badge: { text: 'WIP', color: '#e5a435' } });
  assert.equal(clean.chats.c4, undefined);

  assert.deepEqual(clean.projects['id:p1'], {
    color: '#e2924a',
    fill: 'icon',
    icon: 'emoji:📡',
    badge: { text: 'PROD', color: '#42b86e' },
    label: 'Orange_Router_Setup',
    alias: 'Router Setup',
  });
  assert.deepEqual(clean.projects['id:p2'], {
    label: 'AliasOnly',
    alias: 'Clean Name',
  });
  assert.equal(clean.projects['id:p3'], undefined);

  assert.deepEqual(clean.recentColors, ['#111111', '#e05252']);
  assert.deepEqual(clean.recentIcons, ['emoji:🚀', 'custom:a.svg']);
  assert.deepEqual(clean.settings, { projectGuides: false });
});

test('classifyContextMenu works with English labels, localized IDs, and rec.kind fallback while rejecting edit menus', () => {
  // English labels
  assert.equal(
    hook.classifyContextMenu([{ label: 'Pin Project' }, { label: 'Delete Project' }], 'project'),
    'project'
  );
  assert.equal(
    hook.classifyContextMenu([{ label: 'Rename' }, { label: 'Archive' }], 'chat'),
    'chat'
  );

  // Non-English localized labels with Antigravity item.id
  assert.equal(
    hook.classifyContextMenu(
      [
        { id: 'pin', label: 'Закрепить проект' },
        { id: 'reveal', label: 'Показать в проводнике' },
        { id: 'archive', label: 'Архивировать проект' },
      ],
      'project'
    ),
    'project'
  );
  assert.equal(
    hook.classifyContextMenu(
      [
        { id: 'mark-read', label: 'Отметить прочитанным' },
        { id: 'rename', label: 'Переименовать' },
        { id: 'delete', label: 'Удалить' },
      ],
      'chat'
    ),
    'chat'
  );

  // Localized labels without item.id (or with synthetic cmi-* IDs) -> safe fallback to rec.kind
  assert.equal(
    hook.classifyContextMenu(
      [{ id: 'cmi-0', label: 'Показать папку' }, { id: 'cmi-1', label: 'Удалить проект' }],
      'project'
    ),
    'project'
  );

  // Unrelated native menus carrying explicit foreign item.ids must NOT receive Appearance injection
  assert.equal(
    hook.classifyContextMenu(
      [
        { id: 'close-tab', label: 'Close Tab' },
        { id: 'close-others', label: 'Close Other Tabs' },
        { id: 'split-right', label: 'Split Right' },
      ],
      'chat'
    ),
    null
  );

  // Edit-only right-click menu (Cut/Copy/Paste) must be rejected even with targetKind
  assert.equal(
    hook.classifyContextMenu(
      [{ role: 'cut', label: 'Cut' }, { role: 'copy', label: 'Copy' }, { role: 'paste', label: 'Paste' }],
      'chat'
    ),
    null
  );
  assert.equal(hook.classifyContextMenu([], 'chat'), null);
});

test('readStateSync caches by mtimeMs + size and invalidates on disk updates', () => {
  const dir = makeTempDir('ag-bp-state-');
  try {
    const stylesPath = path.join(dir, 'styles.json');
    hook.resetStateCache();
    hook.writeStateSync(
      { version: 2, chats: { a: { color: '#4a90e2' } }, projects: {}, recentColors: [], recentIcons: [] },
      undefined,
      true,
      stylesPath
    );

    const origReadFileSync = fs.readFileSync;
    let diskReads = 0;
    fs.readFileSync = (...args) => {
      if (args[0] === stylesPath) diskReads++;
      return origReadFileSync(...args);
    };
    try {
      const s1 = hook.readStateSync(stylesPath, null);
      assert.equal(diskReads, 0, 'writeStateSync should prime the cache');
      // Mutate returned copy -> must NOT corrupt cache
      s1.chats.a.color = '#000000';

      const s2 = hook.readStateSync(stylesPath, null);
      assert.equal(diskReads, 0, 'cached read should not hit disk');
      assert.equal(s2.chats.a.color, '#4a90e2', 'cache must be isolated from caller mutations');

      // External modification changes size -> must invalidate and re-read from disk
      fs.writeFileSync(
        stylesPath,
        JSON.stringify({ version: 2, chats: { a: { color: '#e05252' }, b: { icon: 'emoji:🔥' } }, projects: {} }),
        'utf-8'
      );
      const s3 = hook.readStateSync(stylesPath, null);
      assert.equal(diskReads, 1, 'external file modification must trigger exactly one re-read');
      assert.equal(s3.chats.a.color, '#e05252');
      assert.equal(s3.chats.b.icon, 'emoji:🔥');
    } finally {
      fs.readFileSync = origReadFileSync;
      hook.resetStateCache();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('custom icons sanitize SVG, validate PNG/size, list data URLs, and safely delete', () => {
  const dir = makeTempDir('ag-bp-custom-');
  try {
    const dirtySvg =
      '<svg/onload=alert(1) xmlns="http://www.w3.org/2000/svg">' +
      '<script src="https://evil.test/x.js"/>' +
      '<script>evil()</script >' +
      '<foreignObject/>' +
      '<a href=javascript:alert(2)><rect width="10" height="10"/></a></svg>';
    const savedSvg = hook.validateAndSaveCustomIcon('My Logo!.svg', Buffer.from(dirtySvg, 'utf-8'), dir);
    assert.ok(savedSvg.id.startsWith('custom:My-Logo-'));
    assert.ok(savedSvg.src.startsWith('data:image/svg+xml;base64,'));
    const decodedSvg = Buffer.from(savedSvg.src.split(',')[1], 'base64').toString('utf-8');
    assert.ok(!decodedSvg.includes('<script'));
    assert.ok(!decodedSvg.includes('<foreignObject'));
    assert.ok(!decodedSvg.includes('onload='));
    assert.ok(!decodedSvg.includes('javascript:'));
    assert.ok(decodedSvg.includes('<rect width="10" height="10"/>'));

    // Pre-read file validation rejects directories, oversized files, and unsupported extensions
    const bigFile = path.join(dir, 'huge.png');
    fs.writeFileSync(bigFile, Buffer.alloc(600 * 1024));
    assert.throws(() => hook.readCustomIconFileChecked(bigFile), /exceeds maximum size/i);
    assert.throws(() => hook.readCustomIconFileChecked(dir), /Unsupported icon format/i);
    fs.unlinkSync(bigFile);

    // Valid PNG via built-in PNG encoder
    const pngBuf = hook.buildSwatchPng([74, 144, 226], false);
    const savedPng = hook.validateAndSaveCustomIcon('badge.png', pngBuf, dir);
    assert.ok(savedPng.id.endsWith('.png'));
    assert.ok(savedPng.src.startsWith('data:image/png;base64,'));

    // Reject invalid PNG header, disallowed extension, and oversized files
    assert.throws(() => hook.validateAndSaveCustomIcon('fake.png', Buffer.from('not-a-png'), dir));
    assert.throws(() => hook.validateAndSaveCustomIcon('evil.exe', Buffer.from('MZ1234'), dir));
    assert.throws(() => hook.validateAndSaveCustomIcon('huge.svg', Buffer.from('<svg>' + 'a'.repeat(600 * 1024) + '</svg>'), dir));

    const listed = hook.listCustomIconsSync(dir);
    assert.equal(listed.length, 2);

    // Path traversal deletion must fail safely
    assert.equal(hook.deleteCustomIconSync('custom:../outside.svg', dir), false);
    assert.equal(hook.deleteCustomIconSync(savedSvg.id, dir), true);
    assert.equal(hook.listCustomIconsSync(dir).length, 1);

    // Deleting a custom icon must purge stale references across chats, projects, and recentIcons
    const stylesPath = path.join(dir, 'styles.json');
    hook.resetStateCache();
    hook.writeStateSync(
      {
        version: 2,
        chats: {
          cIconOnly: { icon: savedSvg.id },
          cWithColor: { color: '#4a90e2', icon: savedSvg.id },
        },
        projects: {
          'id:p1': { color: '#42b86e', icon: savedSvg.id, label: 'Alpha' },
          'id:p2': { icon: savedSvg.id, label: 'Beta' },
        },
        recentColors: [],
        recentIcons: [savedSvg.id, 'emoji:🚀'],
      },
      undefined,
      true,
      stylesPath
    );
    const purged = hook.purgeDeletedCustomIconFromState(savedSvg.id, stylesPath, null, true);
    assert.equal(purged, true);
    const afterPurge = hook.readStateSync(stylesPath, null);
    assert.equal(afterPurge.chats.cIconOnly, undefined);
    assert.deepEqual(afterPurge.chats.cWithColor, { color: '#4a90e2' });
    assert.deepEqual(afterPurge.projects['id:p1'], { color: '#42b86e', label: 'Alpha' });
    assert.equal(afterPurge.projects['id:p2'], undefined);
    assert.deepEqual(afterPurge.recentIcons, ['emoji:🚀']);
    hook.resetStateCache();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('detectProjectStack identifies frameworks, languages, Docker, and favicons', () => {
  const catalog = hook.readCatalogSync().icons;
  assert.ok(catalog.length > 500, 'icons_catalog.json should be loaded');

  const dirReact = makeTempDir('ag-bp-react-');
  const dirRust = makeTempDir('ag-bp-rust-');
  const dirPy = makeTempDir('ag-bp-py-');
  const dirEmpty = makeTempDir('ag-bp-empty-');
  try {
    // 1. React + TS + Docker + favicon.svg
    fs.writeFileSync(
      path.join(dirReact, 'package.json'),
      JSON.stringify({ dependencies: { react: '^19.0.0' }, devDependencies: { typescript: '^5.0.0', vite: '^6.0.0' } })
    );
    fs.writeFileSync(path.join(dirReact, 'Dockerfile'), 'FROM node:22\n');
    fs.mkdirSync(path.join(dirReact, 'public'));
    fs.writeFileSync(path.join(dirReact, 'public', 'favicon.svg'), '<svg viewBox="0 0 16 16"></svg>');

    const r1 = hook.detectProjectStack(dirReact, catalog);
    const ids1 = r1.suggestions.map((s) => s.iconId || s.kind);
    assert.ok(ids1.includes('favicon'), 'should detect public/favicon.svg');
    assert.ok(ids1.includes('file:react-ts'), 'should detect React + TS');
    assert.ok(ids1.includes('file:docker'), 'should detect Dockerfile');

    // 2. Rust
    fs.writeFileSync(path.join(dirRust, 'Cargo.toml'), '[package]\nname = "demo"\n');
    const r2 = hook.detectProjectStack(dirRust, catalog);
    assert.equal(r2.suggestions[0].iconId, 'file:rust');

    // 3. Python
    fs.writeFileSync(path.join(dirPy, 'pyproject.toml'), '[project]\nname = "demo"\n');
    const r3 = hook.detectProjectStack(dirPy, catalog);
    assert.equal(r3.suggestions[0].iconId, 'file:python');

    // 4. Empty directory
    const r4 = hook.detectProjectStack(dirEmpty, catalog);
    assert.deepEqual(r4.suggestions, []);
  } finally {
    for (const d of [dirReact, dirRust, dirPy, dirEmpty]) {
      fs.rmSync(d, { recursive: true, force: true });
    }
  }
});

test('hasNewPendingUpdate detects pending updates across Windows, macOS, and Linux', () => {
  const dir = makeTempDir('ag-bp-upd-');
  try {
    // Linux XDG_CACHE_HOME
    const linuxPending = path.join(dir, 'xdg', 'antigravity-updater', 'pending');
    fs.mkdirSync(linuxPending, { recursive: true });
    fs.writeFileSync(path.join(linuxPending, 'update-info.json'), '{}');
    assert.equal(
      hook.hasNewPendingUpdate({ platform: 'linux', env: { XDG_CACHE_HOME: path.join(dir, 'xdg') }, homeDir: dir, asarMtimeMs: 1 }),
      true
    );
    assert.equal(
      hook.hasNewPendingUpdate({ platform: 'linux', env: { XDG_CACHE_HOME: path.join(dir, 'xdg') }, homeDir: dir, asarMtimeMs: Date.now() + 60000 }),
      false
    );

    // macOS Library/Caches
    const macPending = path.join(dir, 'Library', 'Caches', 'antigravity-updater', 'pending');
    fs.mkdirSync(macPending, { recursive: true });
    fs.writeFileSync(path.join(macPending, 'update-info.json'), '{}');
    assert.equal(
      hook.hasNewPendingUpdate({ platform: 'darwin', env: {}, homeDir: dir, asarMtimeMs: 1 }),
      true
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('computeFileSha256Async streams accurately across empty, small, and multi-chunk files', async () => {
  const crypto = require('node:crypto');
  const dir = makeTempDir('ag-bp-sha-');
  try {
    const cases = [
      ['empty.bin', Buffer.alloc(0)],
      ['small.bin', Buffer.from('antigravity-better-projects')],
      ['large.bin', crypto.randomBytes(640 * 1024)],
    ];
    for (const [name, buf] of cases) {
      const p = path.join(dir, name);
      fs.writeFileSync(p, buf);
      const expected = crypto.createHash('sha256').update(buf).digest('hex');
      const actual = await hook.computeFileSha256Async(p);
      assert.equal(actual, expected, `streaming sha256 mismatch for ${name}`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('readStateSync isolates nested badge/settings mutations and custom icon cache invalidates on relative paths', () => {
  const dir = makeTempDir('ag-bp-iso-');
  try {
    const stylesPath = path.join(dir, 'styles.json');
    hook.resetStateCache();
    hook.writeStateSync(
      {
        version: 2,
        chats: { c1: { color: '#4a90e2', badge: { text: 'WIP', color: '#e5a435' } } },
        projects: { 'id:p1': { badge: { text: 'PROD', color: '#42b86e' }, label: 'Demo' } },
        recentColors: ['#4a90e2'],
        recentIcons: ['emoji:🚀'],
        settings: { projectGuides: true },
      },
      undefined,
      true,
      stylesPath
    );

    const s1 = hook.readStateSync(stylesPath, null);
    s1.chats.c1.badge.text = 'CORRUPTED';
    s1.projects['id:p1'].badge.color = '#000000';
    s1.recentColors.push('#ffffff');
    s1.settings.projectGuides = false;

    const s2 = hook.readStateSync(stylesPath, null);
    assert.equal(s2.chats.c1.badge.text, 'WIP');
    assert.equal(s2.projects['id:p1'].badge.color, '#42b86e');
    assert.deepEqual(s2.recentColors, ['#4a90e2']);
    assert.equal(s2.settings.projectGuides, true);

    // Custom icon cache invalidation when called with a relative directory path
    const relDir = path.relative(process.cwd(), dir);
    const saved = hook.validateAndSaveCustomIcon('rel-test.svg', Buffer.from('<svg viewBox="0 0 16 16"/>'), relDir);
    assert.equal(hook.listCustomIconsSync(relDir).length, 1);
    assert.equal(hook.deleteCustomIconSync(saved.id, relDir), true);
    assert.equal(hook.listCustomIconsSync(relDir).length, 0);
  } finally {
    hook.resetStateCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('attach guards against duplicate listener registration and cleans up on destroyed', () => {
  const listeners = new Map();
  const winListeners = new Map();
  const fakeHub = {
    id: 9991,
    isDestroyed: () => false,
    send: () => {},
    on: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    once: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    off: (ev, fn) => {
      const arr = listeners.get(ev);
      if (arr) listeners.set(ev, arr.filter((f) => f !== fn));
    },
    insertCSS: async () => 'css-key-1',
    removeInsertedCSS: async () => {},
    executeJavaScript: async () => {},
  };
  const fakeWin = {
    isDestroyed: () => false,
    once: (ev, fn) => {
      if (!winListeners.has(ev)) winListeners.set(ev, []);
      winListeners.get(ev).push(fn);
    },
  };
  const fakeElectron = {
    ipcMain: { handle: () => {}, on: () => {} },
    app: { on: () => {} },
    dialog: {},
    BrowserWindow: {},
  };

  hook.attach(fakeWin, fakeHub, fakeElectron);
  hook.attach(fakeWin, fakeHub, fakeElectron);
  assert.equal((listeners.get('did-finish-load') || []).length, 1, 'duplicate attach must not duplicate did-finish-load');

  // Trigger destroyed -> must detach did-finish-load
  for (const fn of listeners.get('destroyed') || []) fn();
  assert.equal((listeners.get('did-finish-load') || []).length, 0, 'destroyed must remove did-finish-load listener');
});

test('readStateSync legacy fallback does not leak stale cache and concurrent attach deduplicates CSS/JS injection', async () => {
  const dir = makeTempDir('ag-bp-legacy-');
  try {
    const stylesA = path.join(dir, 'a_styles.json');
    hook.resetStateCache();
    hook.writeStateSync(
      { version: 2, chats: { oldChat: { color: '#e05252' } }, projects: {} },
      undefined,
      true,
      stylesA
    );

    // Relative path to same file should hit cache cleanly
    const relStylesA = path.relative(process.cwd(), stylesA);
    assert.equal(hook.readStateSync(relStylesA, null).chats.oldChat.color, '#e05252');

    // Legacy migration when target stylesPath cannot be written must return migrated data, NOT stylesA cache
    const blockerFile = path.join(dir, 'not_a_dir');
    fs.writeFileSync(blockerFile, 'x');
    const blockedStyles = path.join(blockerFile, 'styles.json');
    const legacyFile = path.join(dir, 'colors.json');
    fs.writeFileSync(legacyFile, JSON.stringify({ migratedChat: 'green' }));

    const migrated = hook.readStateSync(blockedStyles, legacyFile);
    assert.deepEqual(migrated.chats, { migratedChat: { color: '#42b86e' } });
  } finally {
    hook.resetStateCache();
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // Concurrent did-finish-load must not leak CSS keys or execute mod.js twice
  const listeners = new Map();
  const inserted = [];
  const removed = [];
  const execs = [];
  const resolvers = [];
  const fakeHub = {
    id: 9992,
    isDestroyed: () => false,
    send: () => {},
    on: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    once: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    off: (ev, fn) => {
      const arr = listeners.get(ev);
      if (arr) listeners.set(ev, arr.filter((f) => f !== fn));
    },
    insertCSS: () =>
      new Promise((resolve) => {
        const key = `css-${inserted.length + 1}`;
        inserted.push(key);
        resolvers.push(() => resolve(key));
      }),
    removeInsertedCSS: async (key) => {
      removed.push(key);
    },
    executeJavaScript: async () => {
      execs.push(true);
    },
  };
  const fakeWin = { isDestroyed: () => false, once: () => {} };
  const fakeElectron = {
    ipcMain: { handle: () => {}, on: () => {} },
    app: { on: () => {} },
    dialog: {},
    BrowserWindow: {},
  };

  hook.attach(fakeWin, fakeHub, fakeElectron);
  const onLoad = listeners.get('did-finish-load')[0];
  const p1 = onLoad();
  const p2 = onLoad();
  await new Promise((r) => setTimeout(r, 40));
  for (const r of resolvers) r();
  await Promise.all([p1, p2]);

  assert.equal(execs.length, 1, 'superseded did-finish-load must not double-execute mod.js');
  assert.equal(inserted.length - removed.length, 1, 'must leave exactly one active CSS key');
});

test('attach cleanup detaches win closed and hubContents destroyed listeners in both destruction orders', () => {
  const { EventEmitter } = require('node:events');
  const fakeElectron = {
    ipcMain: { handle: () => {}, on: () => {} },
    app: { on: () => {} },
    dialog: {},
    BrowserWindow: {},
  };

  // Order 1: hubContents destroyed BEFORE win closes -> win must not retain closed listener over hubContents
  const hub1 = new EventEmitter();
  hub1.id = 9993;
  hub1.isDestroyed = () => false;
  hub1.send = () => {};
  hub1.insertCSS = async () => 'k1';
  hub1.removeInsertedCSS = async () => {};
  hub1.executeJavaScript = async () => {};
  const win1 = new EventEmitter();
  win1.isDestroyed = () => false;

  hook.attach(win1, hub1, fakeElectron);
  assert.equal(hub1.listenerCount('did-finish-load'), 1);
  assert.equal(hub1.listenerCount('destroyed'), 1);
  assert.equal(win1.listenerCount('closed'), 1);

  hub1.emit('destroyed');
  assert.equal(hub1.listenerCount('did-finish-load'), 0);
  assert.equal(hub1.listenerCount('destroyed'), 0);
  assert.equal(win1.listenerCount('closed'), 0, 'hubContents destroyed must remove win closed listener');

  // Order 2: win closed BEFORE hubContents destroyed -> hubContents must not retain destroyed/did-finish-load listeners
  const hub2 = new EventEmitter();
  hub2.id = 9994;
  hub2.isDestroyed = () => false;
  hub2.send = () => {};
  hub2.insertCSS = async () => 'k2';
  hub2.removeInsertedCSS = async () => {};
  hub2.executeJavaScript = async () => {};
  const win2 = new EventEmitter();
  win2.isDestroyed = () => false;

  hook.attach(win2, hub2, fakeElectron);
  win2.emit('closed');
  assert.equal(hub2.listenerCount('did-finish-load'), 0);
  assert.equal(hub2.listenerCount('destroyed'), 0, 'win closed must remove hubContents destroyed listener');
  assert.equal(win2.listenerCount('closed'), 0);
});

test('spawnPostUpdateWatcher handles async ENOENT error without crashing and resets watcherSpawned', async () => {
  const { EventEmitter } = require('node:events');
  const dir = makeTempDir('ag-bp-spawn-');
  try {
    const fakeAsar = path.join(dir, 'app.asar');
    fs.writeFileSync(fakeAsar, 'asar');

    // 1. Real child_process.spawn with nonexistent executable -> must emit handled 'error', not uncaught exception
    const badChild = hook.spawnPostUpdateWatcher('test-enoent', {
      asarPath: fakeAsar,
      pythonBin: '__definitely_missing_python_binary_ag_bp_test__',
    });
    assert.ok(badChild, 'expected ChildProcess instance');
    assert.ok(badChild.listenerCount('error') >= 1, 'spawnPostUpdateWatcher must attach error listener');
    await new Promise((resolve) => {
      badChild.once('error', () => resolve());
    });

    // 2. watcherSpawned was reset by the error handler -> next spawn attempt must run
    let spawnCount = 0;
    const mockChild = new EventEmitter();
    mockChild.unref = () => {};
    const spawned = hook.spawnPostUpdateWatcher('test-retry', {
      asarPath: fakeAsar,
      pythonBin: 'python',
      spawnFn: () => {
        spawnCount++;
        return mockChild;
      },
    });
    assert.equal(spawned, mockChild);
    assert.equal(spawnCount, 1, 'spawn must retry after previous async ENOENT reset watcherSpawned');

    // 3. While active (no error), duplicate calls are deduplicated
    const dup = hook.spawnPostUpdateWatcher('test-dup', {
      asarPath: fakeAsar,
      pythonBin: 'python',
      spawnFn: () => {
        spawnCount++;
        return new EventEmitter();
      },
    });
    assert.equal(dup, null);
    assert.equal(spawnCount, 1, 'duplicate spawn call must be suppressed while watcherSpawned is true');

    // Reset watcherSpawned cleanly via error event so later tests in the same process aren't affected
    mockChild.emit('error', new Error('simulated reset'));

    // 4. Nullish spawnFn return must reset watcherSpawned rather than leaving it permanently stuck
    const nullRes = hook.spawnPostUpdateWatcher('test-null', {
      asarPath: fakeAsar,
      pythonBin: 'python',
      spawnFn: () => null,
    });
    assert.equal(nullRes, null);
    let retriedAfterNull = 0;
    const mockChild2 = new EventEmitter();
    mockChild2.unref = () => {};
    hook.spawnPostUpdateWatcher('test-after-null', {
      asarPath: fakeAsar,
      pythonBin: 'python',
      spawnFn: () => {
        retriedAfterNull++;
        return mockChild2;
      },
    });
    assert.equal(retriedAfterNull, 1, 'watcherSpawned must reset if spawnFn returns nullish');
    mockChild2.emit('error', new Error('simulated cleanup'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
