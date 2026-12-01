'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const MOD_JS_CODE = fs.readFileSync(path.join(__dirname, '..', 'mod.js'), 'utf-8');

function toCamelCase(prop) {
  return prop.replace(/-([a-z])/g, (_m, c) => c.toUpperCase());
}

function toKebabCase(prop) {
  return prop.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
}

function splitSimpleSelectors(sel) {
  return sel.split(',').map((s) => s.trim()).filter(Boolean);
}

function matchSingleCompound(el, rawSel) {
  if (!el || el.nodeType !== 1) return false;
  let s = rawSel.trim();
  if (!s) return false;

  // Handle :not(...)
  const notRe = /:not\(([^)]+)\)/g;
  const nots = [];
  s = s.replace(notRe, (_m, inner) => {
    nots.push(inner.trim());
    return '';
  });

  // Extract attribute selectors [attr], [attr="val"], [attr*="val"], [attr^="val"]
  const attrs = [];
  s = s.replace(/\[([^\]=^*]+)(?:([*^]?)=["']?([^"'\]]*)["']?)?\]/g, (_m, name, op, val) => {
    attrs.push({ name: name.trim(), op: op || '', val: val ?? null });
    return '';
  });

  // Extract #id and .class (with escaped chars like \[22px\])
  let wantId = null;
  const wantClasses = [];
  s = s.replace(/#([A-Za-z0-9_\-]+)/g, (_m, id) => {
    wantId = id;
    return '';
  });
  s = s.replace(/\.((?:\\.|[A-Za-z0-9_\-])+)/g, (_m, cls) => {
    wantClasses.push(cls.replace(/\\/g, ''));
    return '';
  });

  const wantTag = s.trim().toLowerCase();
  if (wantTag && wantTag !== '*' && el.tagName.toLowerCase() !== wantTag) return false;
  if (wantId !== null && el.id !== wantId) return false;
  for (const c of wantClasses) {
    if (!el.classList.contains(c)) return false;
  }
  for (const a of attrs) {
    if (!el.hasAttribute(a.name)) return false;
    if (a.val !== null) {
      const actual = el.getAttribute(a.name);
      if (a.op === '*') {
        if (!actual.includes(a.val)) return false;
      } else if (a.op === '^') {
        if (!actual.startsWith(a.val)) return false;
      } else if (actual !== a.val) {
        return false;
      }
    }
  }
  for (const n of nots) {
    if (matchSingleCompound(el, n)) return false;
  }
  return true;
}

function matchesSelector(el, selector, scopeRoot) {
  for (const part of splitSimpleSelectors(selector)) {
    if (part.startsWith(':scope >')) {
      const rest = part.slice(':scope >'.length).trim();
      if (el.parentElement === scopeRoot && matchSingleCompound(el, rest)) return true;
      continue;
    }
    // Support simple descendant combinator "A B"
    const tokens = part.split(/\s+/).filter(Boolean);
    if (tokens.length === 1) {
      if (matchSingleCompound(el, tokens[0])) return true;
    } else if (tokens.length === 2) {
      if (!matchSingleCompound(el, tokens[1])) continue;
      let cur = el.parentElement;
      while (cur) {
        if (matchSingleCompound(cur, tokens[0])) return true;
        cur = cur.parentElement;
      }
    }
  }
  return false;
}

function createDomEnv(opts = {}) {
  const rafQueue = new Map();
  let nextRafId = 1;
  const timers = new Map();
  let nextTimerId = 1;
  const observers = [];
  const storageMap = new Map(Object.entries(opts.localStorage || {}));
  let querySelectorCalls = 0;
  const queriedSelectors = [];

  class MockStyle {
    constructor() {
      this._props = new Map();
      this.colorScheme = '';
      this.backgroundColor = '';
      this.left = '';
      this.top = '';
      this.fontSize = '';
      this.width = '';
      this.height = '';
    }
    setProperty(k, v) {
      this._props.set(k, String(v));
    }
    getPropertyValue(k) {
      return this._props.get(k) || '';
    }
    removeProperty(k) {
      this._props.delete(k);
    }
  }

  class MockClassList {
    constructor(el) {
      this._el = el;
      this._set = new Set();
    }
    _syncFromString(str) {
      this._set = new Set(String(str || '').split(/\s+/).filter(Boolean));
    }
    _toString() {
      return Array.from(this._set).join(' ');
    }
    add(...cls) {
      for (const c of cls) if (c) this._set.add(c);
    }
    remove(...cls) {
      for (const c of cls) this._set.delete(c);
    }
    contains(c) {
      return this._set.has(c);
    }
  }

  class MockNode {
    constructor(nodeType) {
      this.nodeType = nodeType;
      this.parentElement = null;
      this.childNodes = [];
    }
    get children() {
      return this.childNodes.filter((n) => n.nodeType === 1);
    }
    get childElementCount() {
      return this.children.length;
    }
    get firstElementChild() {
      return this.children[0] || null;
    }
    get nextElementSibling() {
      if (!this.parentElement) return null;
      const sibs = this.parentElement.children;
      const idx = sibs.indexOf(this);
      return idx !== -1 && idx + 1 < sibs.length ? sibs[idx + 1] : null;
    }
    get isConnected() {
      let cur = this;
      while (cur) {
        if (cur === doc.documentElement) return true;
        cur = cur.parentElement;
      }
      return false;
    }
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentElement;
      }
      return false;
    }
    appendChild(child) {
      if (child.nodeType === 11) {
        const list = child.childNodes.slice();
        child.childNodes.length = 0;
        for (const c of list) this.appendChild(c);
        return child;
      }
      if (child.parentElement) child.remove();
      child.parentElement = this;
      this.childNodes.push(child);
      return child;
    }
    remove() {
      if (!this.parentElement) return;
      const arr = this.parentElement.childNodes;
      const idx = arr.indexOf(this);
      if (idx !== -1) arr.splice(idx, 1);
      this.parentElement = null;
    }
    insertAdjacentElement(pos, el) {
      if (pos === 'afterend' && this.parentElement) {
        if (el.parentElement) el.remove();
        const arr = this.parentElement.childNodes;
        const idx = arr.indexOf(this);
        el.parentElement = this.parentElement;
        arr.splice(idx + 1, 0, el);
      }
      return el;
    }
  }

  class MockFragment extends MockNode {
    constructor() {
      super(11);
    }
  }

  class MockElement extends MockNode {
    constructor(tagName) {
      super(1);
      this.tagName = String(tagName || 'div').toUpperCase();
      this._attrs = new Map();
      this.classList = new MockClassList(this);
      this.style = new MockStyle();
      this._listeners = new Map();
      this._textContent = '';
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.checked = false;
      this.scrollTop = 0;
      this.offsetWidth = 376;
      this.offsetHeight = 472;
      this.dataset = new Proxy(
        {},
        {
          get: (_t, prop) => this.getAttribute('data-' + toKebabCase(String(prop))) ?? undefined,
          set: (_t, prop, val) => {
            this.setAttribute('data-' + toKebabCase(String(prop)), String(val));
            return true;
          },
        }
      );
    }
    get id() {
      return this.getAttribute('id') || '';
    }
    set id(v) {
      this.setAttribute('id', String(v));
    }
    get className() {
      return this.classList._toString();
    }
    set className(v) {
      this.classList._syncFromString(v);
    }
    get title() {
      return this.getAttribute('title') || '';
    }
    set title(v) {
      this.setAttribute('title', String(v));
    }
    get textContent() {
      if (this.childNodes.length === 0) return this._textContent;
      return this.childNodes.map((c) => c.textContent || '').join('');
    }
    set textContent(v) {
      for (const c of this.childNodes) c.parentElement = null;
      this.childNodes.length = 0;
      this._textContent = String(v ?? '');
    }
    setAttribute(name, val) {
      const v = String(val);
      if (name === 'class') this.classList._syncFromString(v);
      this._attrs.set(name, v);
    }
    getAttribute(name) {
      if (name === 'class') return this.className || null;
      return this._attrs.has(name) ? this._attrs.get(name) : null;
    }
    hasAttribute(name) {
      return this._attrs.has(name);
    }
    removeAttribute(name) {
      if (name === 'class') this.classList._syncFromString('');
      this._attrs.delete(name);
    }
    matches(sel) {
      return matchesSelector(this, sel, this.parentElement);
    }
    closest(sel) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (matchesSelector(cur, sel, cur.parentElement)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelectorAll(sel) {
      querySelectorCalls++;
      queriedSelectors.push({ target: this, sel });
      const out = [];
      const walk = (node) => {
        for (const ch of node.children) {
          if (matchesSelector(ch, sel, this)) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) {
      return this.querySelectorAll(sel)[0] || null;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    dispatchEvent(evt) {
      evt.target = evt.target || this;
      evt.preventDefault = evt.preventDefault || (() => {});
      evt.stopPropagation = evt.stopPropagation || (() => {});
      if (this.isConnected) {
        const docSet = doc._listeners.get(evt.type);
        if (docSet) {
          for (const fn of Array.from(docSet)) fn(evt);
        }
      }
      let cur = this;
      while (cur) {
        const set = cur._listeners?.get(evt.type);
        if (set) {
          for (const fn of Array.from(set)) fn(evt);
        }
        cur = evt.bubbles !== false ? cur.parentElement : null;
      }
      return true;
    }
    getBoundingClientRect() {
      return { left: 100, top: 100, right: 300, bottom: 248, width: 200, height: 148 };
    }
    focus() {
      doc.activeElement = this;
    }
    click() {
      this.dispatchEvent({ type: 'click', bubbles: true });
    }
  }

  class MockMutationObserver {
    constructor(cb) {
      this._cb = cb;
      this._connected = false;
      observers.push(this);
    }
    observe(target, options) {
      this._target = target;
      this._options = options;
      this._connected = true;
    }
    disconnect() {
      this._connected = false;
    }
    trigger(records) {
      if (this._connected) this._cb(records);
    }
  }

  const html = new MockElement('html');
  html.classList.add('dark');
  const body = new MockElement('body');
  html.appendChild(body);

  const doc = {
    documentElement: html,
    body,
    readyState: opts.readyState || 'complete',
    activeElement: null,
    _listeners: new Map(),
    createElement: (tag) => new MockElement(tag),
    createElementNS: (_ns, tag) => new MockElement(tag),
    createDocumentFragment: () => new MockFragment(),
    getElementById: (id) => html.querySelector(`#${id}`),
    querySelector: (sel) => html.querySelector(sel),
    querySelectorAll: (sel) => html.querySelectorAll(sel),
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      const set = this._listeners.get(evt.type);
      if (set) {
        for (const fn of Array.from(set)) fn(evt);
      }
      return true;
    },
  };

  const localStorage = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
  };

  const sandbox = {
    console,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    JSON,
    RegExp,
    Intl,
    URL,
    Uint8Array,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    Element: MockElement,
    KeyboardEvent: class KeyboardEvent {
      constructor(type, init) {
        this.type = type;
        Object.assign(this, init);
      }
    },
    MutationObserver: MockMutationObserver,
    navigator: { language: 'en-US' },
    location: { href: 'http://localhost/' },
    innerWidth: 1280,
    innerHeight: 800,
    document: doc,
    localStorage,
    requestAnimationFrame: (fn) => {
      const id = nextRafId++;
      rafQueue.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => {
      rafQueue.delete(id);
    },
    setTimeout: (fn, ms) => {
      const id = nextTimerId++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => {
      timers.delete(id);
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  if (opts.agColorMod) {
    sandbox.__agColorMod = opts.agColorMod;
  }

  function flushRaf(maxSteps = 20) {
    let steps = 0;
    while (rafQueue.size > 0 && steps < maxSteps) {
      const batch = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [_id, fn] of batch) fn();
      steps++;
    }
    return steps;
  }

  function flushTimers() {
    const batch = Array.from(timers.entries());
    timers.clear();
    for (const [_id, item] of batch) item.fn();
  }

  function runMod() {
    vm.runInNewContext(MOD_JS_CODE, sandbox, { filename: 'mod.js' });
    return sandbox;
  }

  return {
    sandbox,
    doc,
    html,
    body,
    observers,
    rafQueue,
    timers,
    flushRaf,
    flushTimers,
    runMod,
    getQueryCount: () => querySelectorCalls,
    getQueriedSelectors: () => queriedSelectors.slice(),
    resetQueryCount: () => {
      querySelectorCalls = 0;
      queriedSelectors.length = 0;
    },
  };
}

function makeChatRow(doc, cascadeId, title) {
  const row = doc.createElement('div');
  row.setAttribute('data-cascade-id', cascadeId);
  row.setAttribute('data-testid', `conversation-row-${cascadeId}`);
  const link = doc.createElement('a');
  link.setAttribute('aria-label', title);
  const contentDiv = doc.createElement('div');
  contentDiv.className = 'relative flex gap-2 grow min-w-0';
  const col = doc.createElement('div');
  col.className = 'flex flex-col';
  const line = doc.createElement('div');
  line.className = 'flex items-center gap-1.5';
  const span = doc.createElement('span');
  span.className = 'truncate';
  span.textContent = title;
  line.appendChild(span);
  col.appendChild(line);
  contentDiv.appendChild(col);
  row.appendChild(link);
  row.appendChild(contentDiv);
  return { row, line, span };
}

function makeProjectContainer(doc, projUuid, projLabel) {
  const container = doc.createElement('div');
  container.setAttribute('data-testid', 'project-header-container');
  const headerBtn = doc.createElement('button');
  headerBtn.setAttribute('data-testid', 'project-header');
  headerBtn.setAttribute('data-project-label', projLabel);
  const titleSpan = doc.createElement('span');
  const iconOuter = doc.createElement('span');
  iconOuter.setAttribute('data-testid', 'project-header-icon');
  const iconSlot = doc.createElement('span');
  iconOuter.appendChild(iconSlot);
  const nameSpan = doc.createElement('span');
  nameSpan.className = 'truncate';
  nameSpan.textContent = projLabel;
  titleSpan.appendChild(iconOuter);
  titleSpan.appendChild(nameSpan);
  headerBtn.appendChild(titleSpan);

  const actions = doc.createElement('div');
  actions.setAttribute('data-testid', 'project-header-actions');
  const addLink = doc.createElement('a');
  addLink.setAttribute('href', `/new?project=${projUuid}&source=sidebar`);
  actions.appendChild(addLink);

  container.appendChild(headerBtn);
  container.appendChild(actions);
  return { container, headerBtn, iconSlot, titleSpan, nameSpan };
}

test('computePaletteTokens and computeBadgeVisuals memoize and adapt to dark/light themes', () => {
  const env = createDomEnv();
  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;

  const dark1 = dbg.computePaletteTokens('#4a90e2', 'medium', false);
  const dark2 = dbg.computePaletteTokens('#4A90E2', 'medium', false);
  assert.equal(dark1, dark2, 'repeated palette lookup must return exact cached object');
  assert.equal(dark1.mode, 'medium');

  const light1 = dbg.computePaletteTokens('#4a90e2', 'medium', true);
  assert.notEqual(light1.bg, dark1.bg, 'light and dark themes must produce distinct surfaces');
  assert.equal(dbg.computePaletteTokens('invalid', 'medium', false), null);

  const b1 = dbg.computeBadgeVisuals('#e05252', false);
  const b2 = dbg.computeBadgeVisuals('#e05252', false);
  assert.equal(b1, b2, 'repeated badge lookup must return exact cached object');
  const bLight = dbg.computeBadgeVisuals('#e05252', true);
  assert.notEqual(bLight.bg, b1.bg);

  win.__agColorModCleanup();
});

test('extractProjectIdFromHref parses query params quickly without URL allocations', () => {
  const env = createDomEnv();
  const win = env.runMod();
  const extract = win.__agBetterProjectsDebug.extractProjectIdFromHref;

  assert.equal(extract('/new?project=fece130d-6324-45ca-963d-467be2befd71'), 'fece130d-6324-45ca-963d-467be2befd71');
  assert.equal(extract('/chat?foo=1&project=abc-123&bar=2#top'), 'abc-123');
  assert.equal(extract('/chat?project=my+proj%20name&x=1'), 'my proj name');
  assert.equal(extract('/chat#section?project=WRONG'), null);
  assert.equal(extract('/chat?other=123'), null);
  assert.equal(extract(''), null);

  win.__agColorModCleanup();
});

test('startup hydrates immediately from localStorage and loads IPC calls in parallel', async () => {
  const callLog = [];
  let resolveCatalog;
  let resolveCustom;
  let resolveState;

  const cachedState = {
    version: 2,
    chats: { c1: { color: '#e05252' } },
    projects: {},
    recentColors: [],
    recentIcons: [],
    settings: { projectGuides: true },
  };

  const env = createDomEnv({
    localStorage: { ag_better_projects_v2: JSON.stringify(cachedState) },
    agColorMod: {
      getCatalog: () => {
        callLog.push('getCatalog');
        return new Promise((r) => { resolveCatalog = r; });
      },
      listCustomIcons: () => {
        callLog.push('listCustomIcons');
        return new Promise((r) => { resolveCustom = r; });
      },
      loadState: () => {
        callLog.push('loadState');
        return new Promise((r) => { resolveState = r; });
      },
      saveState: async () => true,
    },
  });

  const { row } = makeChatRow(env.doc, 'c1', 'Instant Row');
  env.body.appendChild(row);

  const win = env.runMod();

  // Immediate zero-flash hydration BEFORE IPC resolves
  assert.equal(row.getAttribute('data-ag-color'), '#e05252');
  // All three IPC calls must have been dispatched concurrently in parallel
  assert.deepEqual(callLog, ['getCatalog', 'listCustomIcons', 'loadState']);

  resolveCatalog({
    version: 1,
    total: 1,
    categories: [{ id: 'dev', en: 'Dev' }],
    icons: [{ id: 'mat:RocketIcon', name: 'Rocket', cat: 'dev', kind: 'svg', d: 'M0 0' }],
  });
  resolveCustom([]);
  resolveState({
    version: 2,
    chats: { c1: { color: '#42b86e', icon: 'mat:RocketIcon' } },
    projects: {},
    recentColors: [],
    recentIcons: [],
    settings: { projectGuides: true },
  });

  await new Promise((r) => setImmediate(r));
  assert.equal(row.getAttribute('data-ag-color'), '#42b86e');
  assert.equal(row.getAttribute('data-ag-icon'), 'mat:RocketIcon');

  win.__agColorModCleanup();
});

test('chat row painting skips untouched unstyled rows and handles React recycling & child wipes', () => {
  const env = createDomEnv();
  const styled = makeChatRow(env.doc, 'chat-styled', 'Styled Chat');
  const unstyled = makeChatRow(env.doc, 'chat-plain', 'Plain Chat');
  env.body.appendChild(styled.row);
  env.body.appendChild(unstyled.row);

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.setCatalog({
    version: 1,
    total: 1,
    categories: [],
    icons: [{ id: 'mat:BugIcon', name: 'Bug', cat: 'dev', kind: 'svg', d: 'M1 1' }],
  });
  dbg.setState({
    version: 2,
    chats: {
      'chat-styled': { color: '#4a90e2', icon: 'mat:BugIcon', badge: { text: 'BUG', color: '#e05252' } },
    },
    projects: {},
  });

  assert.equal(styled.row.getAttribute('data-ag-color'), '#4a90e2');
  assert.equal(styled.row.getAttribute('data-ag-icon'), 'mat:BugIcon');
  assert.ok(styled.line.querySelector(':scope > .ag-bp-chat-icon'));
  assert.ok(styled.line.querySelector(':scope > .ag-bp-badge'));
  assert.equal(unstyled.row.getAttribute('data-ag-color'), null);

  // Measure queries on unchanged second repaint: only top-level paintEverything queries, zero per-row inner queries!
  env.resetQueryCount();
  dbg.repaint();
  const queriesOnNoopRepaint = env.getQueryCount();
  // Top-level queries in paintEverything: CHAT_ROW, PROJECT_CONTAINER, [data-project-glyph], (guides fast-skipped!)
  assert.ok(queriesOnNoopRepaint <= 4, `expected <=4 queries on no-op repaint, got ${queriesOnNoopRepaint}`);

  // Simulate React wiping injected icon child inside styled row -> next repaint must restore it
  styled.line.querySelector(':scope > .ag-bp-chat-icon').remove();
  dbg.repaint();
  assert.ok(styled.line.querySelector(':scope > .ag-bp-chat-icon'), 'must restore icon wiped by React');

  // Simulate React recycling styled row DOM element to an unstyled chat ID -> must clear color, icon, and badge
  styled.row.setAttribute('data-cascade-id', 'chat-other-unstyled');
  dbg.repaint();
  assert.equal(styled.row.getAttribute('data-ag-color'), null);
  assert.equal(styled.row.getAttribute('data-ag-icon'), null);
  assert.equal(styled.line.querySelector(':scope > .ag-bp-chat-icon'), null);
  assert.equal(styled.line.querySelector(':scope > .ag-bp-badge'), null);

  win.__agColorModCleanup();
});

test('project folders, aliases, badges, and indent guides handle out-of-order indices and toggle off cleanly', () => {
  const env = createDomEnv();
  const listEl = env.doc.createElement('div');
  listEl.setAttribute('data-testid', 'conversation-list-sidebar');
  const inner = env.doc.createElement('div');
  listEl.appendChild(inner);

  // Add project + two chats intentionally out of data-index order to test sorting
  const projItem = env.doc.createElement('div');
  projItem.setAttribute('data-index', '0');
  projItem.setAttribute('data-sidebar-section-drop-id', 'proj-1');
  const proj = makeProjectContainer(env.doc, 'proj-1', 'Alpha_Raw');
  projItem.appendChild(proj.container);

  const chatItem2 = env.doc.createElement('div');
  chatItem2.setAttribute('data-index', '2');
  chatItem2.setAttribute('data-sidebar-section-id', 'proj-1');

  const chatItem1 = env.doc.createElement('div');
  chatItem1.setAttribute('data-index', '1');
  chatItem1.setAttribute('data-sidebar-section-id', 'proj-1');

  inner.appendChild(projItem);
  inner.appendChild(chatItem2);
  inner.appendChild(chatItem1);
  env.body.appendChild(listEl);

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.setState({
    version: 2,
    chats: {},
    projects: {
      'id:proj-1': {
        color: '#42b86e',
        alias: 'Alpha Clean',
        badge: { text: 'PROD', color: '#42b86e' },
        label: 'Alpha_Raw',
      },
    },
    settings: { projectGuides: true },
  });

  // Alias & badge applied
  assert.equal(proj.nameSpan.getAttribute('data-ag-native-label'), 'true');
  assert.equal(proj.titleSpan.querySelector('.ag-bp-alias')?.textContent, 'Alpha Clean');
  assert.equal(proj.titleSpan.querySelector('.ag-bp-badge')?.textContent, 'PROD');

  // Indent guides must respect logical data-index order (1 is start, 2 is end)
  assert.equal(chatItem1.getAttribute('data-ag-guide'), 'true');
  assert.equal(chatItem1.getAttribute('data-ag-guide-start'), 'true');
  assert.equal(chatItem1.hasAttribute('data-ag-guide-end'), false);
  assert.equal(chatItem2.getAttribute('data-ag-guide'), 'true');
  assert.equal(chatItem2.hasAttribute('data-ag-guide-start'), false);
  assert.equal(chatItem2.getAttribute('data-ag-guide-end'), 'true');

  // Turning off projectGuides clears guides cleanly
  dbg.setState({
    version: 2,
    chats: {},
    projects: { 'id:proj-1': { color: '#42b86e', label: 'Alpha_Raw' } },
    settings: { projectGuides: false },
  });
  assert.equal(chatItem1.hasAttribute('data-ag-guide'), false);
  assert.equal(chatItem2.hasAttribute('data-ag-guide'), false);

  win.__agColorModCleanup();
});

test('Appearance Studio renders icons incrementally, updates active tile in-place, and reuses cached tiles', () => {
  const env = createDomEnv();
  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;

  // Load 250 synthetic icons (> INITIAL_ICON_BATCH of 96)
  const icons = [];
  for (let i = 0; i < 250; i++) {
    icons.push({
      id: `mat:Icon${i}`,
      name: `Icon ${i}`,
      cat: i < 125 ? 'dev' : 'work',
      kind: 'svg',
      d: `M${i} 0`,
      tags: `icon${i}`,
    });
  }
  dbg.setCatalog({
    version: 1,
    total: icons.length,
    categories: [
      { id: 'dev', en: 'Dev' },
      { id: 'work', en: 'Work' },
    ],
    icons,
  });

  dbg.openStudio({ kind: 'project', id: 'id:p1', label: 'Demo' }, 'icon');
  const iconGrid = env.doc.querySelector('.ag-bp-icon-grid');
  assert.ok(iconGrid);

  // Initial synchronous batch must be capped at 96 tiles (no main-thread stall!)
  const initialCount = iconGrid.querySelectorAll('.ag-bp-icon-tile').length;
  assert.equal(initialCount, 96, 'initial synchronous icon render must be capped at 96 tiles');

  // Flush progressive rAF chunks -> all icons (250 catalog + curated emojis) appear
  env.flushRaf();
  const totalCount = iconGrid.querySelectorAll('.ag-bp-icon-tile').length;
  assert.ok(totalCount > 300, `expected >300 rendered tiles after rAF flush, got ${totalCount}`);

  // Clicking an icon must update data-active in-place WITHOUT recreating tile DOM elements!
  const targetTile = iconGrid.querySelector('[data-icon-id="mat:Icon5"]');
  assert.ok(targetTile);
  targetTile.click();
  const sameTileAfterClick = iconGrid.querySelector('[data-icon-id="mat:Icon5"]');
  assert.equal(sameTileAfterClick, targetTile, 'clicking an icon must NOT rebuild tile DOM nodes');
  assert.equal(sameTileAfterClick.getAttribute('data-active'), 'true');

  // Switching category to 'dev' and back to 'all' reuses the exact same cached DOM button node
  const devPill = env.doc.querySelector('.ag-bp-cat-pill[data-cat-id="dev"]');
  devPill.click();
  env.flushRaf();
  assert.equal(iconGrid.querySelector('[data-icon-id="mat:Icon5"]'), targetTile, 'category switch must reuse cached tile node');

  dbg.closeStudio();
  assert.equal(env.doc.getElementById('ag-bp-studio-backdrop'), null);
  assert.equal(env.rafQueue.size, 0, 'closing studio must cancel pending rAF callbacks');

  win.__agColorModCleanup();
});

test('MutationObserver skips AI streaming mutations & own injected nodes, and cleanup clears timers/rAF', () => {
  const env = createDomEnv();
  const streamZone = env.doc.createElement('div');
  streamZone.setAttribute('data-testid', 'conversation-view');
  const streamBubble = env.doc.createElement('div');
  streamZone.appendChild(streamBubble);

  const sidebar = env.doc.createElement('div');
  sidebar.setAttribute('data-testid', 'conversation-list-sidebar');
  env.body.appendChild(streamZone);
  env.body.appendChild(sidebar);

  const win = env.runMod();
  const domObs = env.observers[0];
  assert.ok(domObs);

  // 1. Streaming zone childList mutations must NOT schedule rAF sync
  const tokenNode = env.doc.createElement('span');
  domObs.trigger([{ type: 'childList', target: streamBubble, addedNodes: [tokenNode], removedNodes: [] }]);
  assert.equal(env.rafQueue.size, 0, 'streaming mutations must not schedule sync');

  // 2. Own injected nodes inside sidebar must NOT schedule rAF sync
  const ownBadge = env.doc.createElement('span');
  ownBadge.className = 'ag-bp-badge';
  domObs.trigger([{ type: 'childList', target: sidebar, addedNodes: [ownBadge], removedNodes: [] }]);
  assert.equal(env.rafQueue.size, 0, 'own injected nodes must not schedule sync');

  // 3. Foreign node added inside sidebar MUST schedule rAF sync
  const foreignRow = env.doc.createElement('div');
  domObs.trigger([{ type: 'childList', target: sidebar, addedNodes: [foreignRow], removedNodes: [] }]);
  assert.equal(env.rafQueue.size, 1, 'foreign sidebar mutation must schedule rAF sync');

  // 4. Cleanup cancels pending rAF and disconnects observers
  win.__agColorModCleanup();
  assert.equal(env.rafQueue.size, 0, 'cleanup must cancel pending rAF');
  assert.equal(env.timers.size, 0, 'cleanup must cancel pending timers');
});

test('startup races: loadInitialData preserves newer onStateChanged edits and refreshes an open Studio', async () => {
  let resolveCatalog;
  let resolveCustom;
  let resolveState;
  let onStateCb;

  const env = createDomEnv({
    agColorMod: {
      getCatalog: () => new Promise((r) => { resolveCatalog = r; }),
      listCustomIcons: () => new Promise((r) => { resolveCustom = r; }),
      loadState: () => new Promise((r) => { resolveState = r; }),
      saveState: async () => true,
      onStateChanged: (cb) => {
        onStateCb = cb;
        return () => {};
      },
    },
  });

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;

  // Open Studio BEFORE initial catalog/state IPC resolves
  dbg.openStudio({ kind: 'project', id: 'id:p1', label: 'Demo' }, 'icon');
  const iconTabBtn = env.doc.querySelectorAll('.ag-bp-tab')[1];
  const labelBefore = iconTabBtn.textContent;

  // Newer state arrives via onStateChanged while initial loadState is still in-flight
  onStateCb({ version: 2, chats: { c1: { color: '#42b86e' } }, projects: {} });
  assert.equal(dbg.getState().chats.c1.color, '#42b86e');

  // Now stale initial IPC responses resolve
  resolveCatalog({
    version: 1,
    total: 2,
    categories: [{ id: 'dev', en: 'Dev' }],
    icons: [
      { id: 'mat:AlphaIcon', name: 'Alpha', cat: 'dev', kind: 'svg', d: 'M0 0' },
      { id: 'mat:BetaIcon', name: 'Beta', cat: 'dev', kind: 'svg', d: 'M1 1' },
    ],
  });
  resolveCustom([]);
  resolveState({ version: 2, chats: { c1: { color: '#e05252' } }, projects: {} });

  await new Promise((r) => setImmediate(r));
  env.flushRaf();

  assert.equal(dbg.getState().chats.c1.color, '#42b86e', 'stale loadState must not clobber newer state');
  assert.notEqual(iconTabBtn.textContent, labelBefore, 'open Studio must refresh when initial catalog arrives');
  assert.ok(env.doc.querySelector('[data-icon-id="mat:AlphaIcon"]'), 'newly loaded catalog icon must appear in open Studio');

  win.__agColorModCleanup();
});

test('styled project containers hit O(1) repaint fast path and recover from React child wipes', () => {
  const env = createDomEnv();
  const projs = {};
  const created = [];
  for (let i = 0; i < 10; i++) {
    const p = makeProjectContainer(env.doc, `proj-${i}`, `Project ${i}`);
    env.body.appendChild(p.container);
    created.push(p);
    projs[`id:proj-${i}`] = {
      color: '#42b86e',
      alias: `Clean ${i}`,
      badge: { text: 'PROD', color: '#42b86e' },
      label: `Project ${i}`,
    };
  }

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.setState({ version: 2, chats: {}, projects: projs });

  env.resetQueryCount();
  dbg.repaint();
  const noopQueries = env.getQueryCount();
  assert.ok(noopQueries <= 4, `expected <=4 queries on no-op repaint of 10 styled projects, got ${noopQueries}`);

  // Simulate React wiping alias and badge from project 0 -> next repaint must restore both
  created[0].titleSpan.querySelector('.ag-bp-alias').remove();
  created[0].titleSpan.querySelector('.ag-bp-badge').remove();
  dbg.repaint();
  assert.equal(created[0].titleSpan.querySelector('.ag-bp-alias')?.textContent, 'Clean 0');
  assert.equal(created[0].titleSpan.querySelector('.ag-bp-badge')?.textContent, 'PROD');

  win.__agColorModCleanup();
});

test('Studio syncs external color updates, commits once on drag end, pauses hidden icon chunks, and survives close mid-delete', async () => {
  let onStateCb;
  let saveCalls = 0;
  let resolveDel;
  const env = createDomEnv({
    agColorMod: {
      getCatalog: async () => {
        const icons = [];
        for (let i = 0; i < 200; i++) {
          icons.push({ id: `mat:Ic${i}`, name: `Ic ${i}`, cat: 'dev', kind: 'svg', d: `M${i} 0` });
        }
        return { version: 1, total: icons.length, categories: [{ id: 'dev', en: 'Dev' }], icons };
      },
      listCustomIcons: async () => [
        { id: 'custom:logo.svg', name: 'Logo', cat: 'custom', kind: 'url', src: 'data:image/svg+xml;base64,PHN2Zy8+' },
      ],
      loadState: async () => ({
        version: 2,
        chats: {},
        projects: { 'id:p1': { color: '#4a90e2', label: 'Demo' } },
      }),
      saveState: async () => {
        saveCalls++;
        return true;
      },
      deleteCustomIcon: () => new Promise((r) => { resolveDel = r; }),
      onStateChanged: (cb) => {
        onStateCb = cb;
        return () => {};
      },
    },
  });

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  await new Promise((r) => setImmediate(r));

  dbg.openStudio({ kind: 'project', id: 'id:p1', label: 'Demo' }, 'color');

  // 1. External state update while on Color tab must sync hexInput & SV cursor
  onStateCb({ version: 2, chats: {}, projects: { 'id:p1': { color: '#e05252', label: 'Demo' } } });
  assert.equal(env.doc.querySelector('.ag-bp-hex-input').value, '#E05252');
  assert.equal(env.doc.querySelector('.ag-bp-sv-cursor').style.backgroundColor, '#e05252');

  // 2. SV box drag commits state exactly ONCE on pointerup even when dragRaf was pending
  const svBox = env.doc.querySelector('.ag-bp-sv-box');
  svBox.dispatchEvent({ type: 'pointerdown', clientX: 140, clientY: 140, pointerId: 1 });
  svBox.dispatchEvent({ type: 'pointermove', clientX: 200, clientY: 150, pointerId: 1 });
  svBox.dispatchEvent({ type: 'pointermove', clientX: 240, clientY: 160, pointerId: 1 });
  const versionBeforeUp = dbg.getCacheStats().stateVersion;
  saveCalls = 0;
  svBox.dispatchEvent({ type: 'pointerup', clientX: 240, clientY: 160, pointerId: 1 });
  assert.equal(dbg.getCacheStats().stateVersion - versionBeforeUp, 1, 'pointerup must commit state once');
  assert.equal(saveCalls, 1);

  // 3. Header drag tolerates non-Element (Text node) event targets safely
  const header = env.doc.querySelector('.ag-bp-studio-header');
  const titleEl = env.doc.querySelector('.ag-bp-studio-target-name');
  assert.doesNotThrow(() => {
    header.dispatchEvent({
      type: 'pointerdown',
      target: { nodeType: 3, parentElement: titleEl },
      clientX: 120,
      clientY: 120,
      pointerId: 1,
    });
    header.dispatchEvent({ type: 'pointerup', clientX: 130, clientY: 130, pointerId: 1 });
  });

  // 4. Leaving Icon tab cancels remaining progressive chunks; returning renders all tiles
  const [colorTabBtn, iconTabBtn] = env.doc.querySelectorAll('.ag-bp-tab');
  iconTabBtn.click();
  colorTabBtn.click();
  env.flushRaf();
  const iconGrid = env.doc.querySelector('.ag-bp-icon-grid');
  assert.equal(iconGrid.querySelectorAll('.ag-bp-icon-tile').length, 96, 'hidden icon pane must not render extra chunks');
  iconTabBtn.click();
  env.flushRaf();
  assert.ok(iconGrid.querySelectorAll('.ag-bp-icon-tile').length > 300, 'returning to Icon tab must finish all chunks');

  // 5. Closing Studio while deleteCustomIcon IPC is in-flight must NOT leak rAFs
  const delBtn = env.doc.querySelector('.ag-bp-icon-delete');
  assert.ok(delBtn);
  delBtn.click();
  dbg.closeStudio();
  resolveDel(true);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(env.rafQueue.size, 0, 'in-flight delete resolving after closeStudio must not leak rAFs');

  win.__agColorModCleanup();
});

test('themeObserver skips non-theme <html> mutations and kebab menu injection runs only when menu sync is needed', () => {
  const env = createDomEnv();
  const sidebar = env.doc.createElement('div');
  sidebar.setAttribute('data-testid', 'conversation-list-sidebar');
  const chat = makeChatRow(env.doc, 'chat-menu-1', 'Menu Chat');
  const kebab = env.doc.createElement('button');
  kebab.setAttribute('data-testid', 'conversation-kebab');
  chat.row.appendChild(kebab);
  sidebar.appendChild(chat.row);
  env.body.appendChild(sidebar);

  const win = env.runMod();
  const [domObs, themeObs] = env.observers;

  // 1. Unrelated <html> class mutation must trigger 0 DOM queries
  env.resetQueryCount();
  env.html.classList.add('unrelated-modal-class');
  themeObs.trigger([{ type: 'attributes', attributeName: 'class', target: env.html }]);
  assert.equal(env.getQueryCount(), 0, 'non-theme class change must not repaint');

  // Actual theme switch dark -> light MUST trigger repaint
  env.html.classList.remove('dark');
  env.html.classList.add('light');
  themeObs.trigger([{ type: 'attributes', attributeName: 'class', target: env.html }]);
  assert.ok(env.getQueryCount() > 0, 'real theme switch must repaint');

  // 2. Normal sidebar childList mutation schedules paint WITHOUT scanning for menus
  const extra = env.doc.createElement('div');
  domObs.trigger([{ type: 'childList', target: sidebar, addedNodes: [extra], removedNodes: [] }]);
  env.resetQueryCount();
  env.flushRaf();
  const sidebarSyncQueries = env.getQueryCount();
  assert.ok(sidebarSyncQueries <= 3, `normal sidebar sync should skip menu scans, got ${sidebarSyncQueries} queries`);

  // 3. Clicking kebab + mounting a menu portal injects .ag-color-menu-wrap
  kebab.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 50, clientY: 60, bubbles: true });
  const portal = env.doc.createElement('div');
  portal.setAttribute('role', 'menu');
  const renameItem = env.doc.createElement('div');
  renameItem.setAttribute('data-testid', 'conversation-rename-menu-item');
  portal.appendChild(renameItem);
  env.body.appendChild(portal);
  domObs.trigger([{ type: 'childList', target: env.body, addedNodes: [portal], removedNodes: [] }]);
  env.flushRaf();
  assert.ok(portal.querySelector('.ag-color-menu-wrap'), 'kebab menu portal must receive color/icon section');

  win.__agColorModCleanup();
});

test('cleanup strips all data-ag-* attrs and CSS vars, detaches pending DOMContentLoaded, and cancels menu openStudio timers', () => {
  // 1. Full DOM attribute & CSS var cleanup
  const env = createDomEnv();
  const listEl = env.doc.createElement('div');
  listEl.setAttribute('data-testid', 'conversation-list-sidebar');
  const inner = env.doc.createElement('div');
  listEl.appendChild(inner);

  const projItem = env.doc.createElement('div');
  projItem.setAttribute('data-index', '0');
  projItem.setAttribute('data-sidebar-section-drop-id', 'p-clean');
  const proj = makeProjectContainer(env.doc, 'p-clean', 'CleanProj');
  projItem.appendChild(proj.container);

  const chatItem = env.doc.createElement('div');
  chatItem.setAttribute('data-index', '1');
  chatItem.setAttribute('data-sidebar-section-id', 'p-clean');
  chatItem.setAttribute('data-sidebar-row-folder-id', 'p-clean');
  const chat = makeChatRow(env.doc, 'c-clean', 'Clean Chat');
  const subHost = env.doc.createElement('div');
  const glyph = env.doc.createElement('span');
  glyph.setAttribute('data-project-glyph', 'true');
  const subLabel = env.doc.createElement('span');
  subLabel.textContent = 'CleanProj';
  subHost.appendChild(glyph);
  subHost.appendChild(subLabel);
  chat.row.appendChild(subHost);
  chatItem.appendChild(chat.row);

  const kebab = env.doc.createElement('button');
  kebab.setAttribute('data-testid', 'conversation-kebab');
  chat.row.appendChild(kebab);

  inner.appendChild(projItem);
  inner.appendChild(chatItem);
  env.body.appendChild(listEl);

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.setCatalog({
    version: 1,
    total: 1,
    categories: [{ id: 'dev', en: 'Dev' }],
    icons: [{ id: 'mat:RocketIcon', name: 'Rocket', cat: 'dev', kind: 'svg', d: 'M0 0' }],
  });
  dbg.setState({
    version: 2,
    chats: { 'c-clean': { color: '#e05252', fill: 'strong', icon: 'mat:RocketIcon', badge: { text: 'BUG' } } },
    projects: {
      'id:p-clean': {
        color: '#42b86e',
        fill: 'subtle',
        icon: 'mat:RocketIcon',
        alias: 'Clean Alias',
        badge: { text: 'PROD' },
        label: 'CleanProj',
      },
    },
    settings: { projectGuides: true },
  });

  // Sanity check that styles were applied
  assert.equal(chat.row.getAttribute('data-ag-color'), '#e05252');
  assert.equal(chat.row.getAttribute('data-ag-fill'), 'strong');
  assert.equal(chat.row.getAttribute('data-ag-icon'), 'mat:RocketIcon');
  assert.ok(chat.row.style.getPropertyValue('--ag-bg'));
  assert.equal(proj.container.getAttribute('data-ag-project-colored'), 'subtle');
  assert.equal(proj.headerBtn.getAttribute('data-ag-color'), '#42b86e');
  assert.equal(proj.headerBtn.getAttribute('data-ag-icon'), 'mat:RocketIcon');
  assert.equal(subHost.getAttribute('data-ag-sub-colored'), 'true');
  assert.ok(subHost.style.getPropertyValue('--ag-sub-accent'));
  assert.equal(chatItem.getAttribute('data-ag-guide'), 'true');

  // Open kebab menu & click Palette wheel to schedule the 20ms openStudio timer
  kebab.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 20, clientY: 20, bubbles: true });
  const portal = env.doc.createElement('div');
  portal.setAttribute('role', 'menu');
  const renameItem = env.doc.createElement('div');
  renameItem.setAttribute('data-testid', 'conversation-rename-menu-item');
  portal.appendChild(renameItem);
  env.body.appendChild(portal);
  env.flushRaf();
  const wheelBtn = portal.querySelector('.ag-color-swatch-wheel');
  assert.ok(wheelBtn, 'wheel button should be injected into kebab menu');
  wheelBtn.click();
  assert.ok(env.timers.size >= 1, 'clicking wheelBtn must schedule openStudio timer');

  // Run cleanup -> must strip ALL attributes, CSS vars, injected nodes, and pending openStudio timers
  win.__agColorModCleanup();
  assert.equal(env.timers.size, 0, 'cleanup must clear pending openStudio timers');
  env.flushTimers();
  assert.equal(env.doc.getElementById('ag-bp-studio-backdrop'), null, 'disposed mod must not open Studio');

  assert.equal(chat.row.hasAttribute('data-ag-color'), false);
  assert.equal(chat.row.hasAttribute('data-ag-fill'), false);
  assert.equal(chat.row.hasAttribute('data-ag-icon'), false);
  assert.equal(chat.row.style.getPropertyValue('--ag-bg'), '');
  assert.equal(chat.row.style.getPropertyValue('--ag-accent'), '');
  assert.equal(proj.container.hasAttribute('data-ag-project-colored'), false);
  assert.equal(proj.container.style.getPropertyValue('--ag-bg'), '');
  assert.equal(proj.headerBtn.hasAttribute('data-ag-color'), false);
  assert.equal(proj.headerBtn.hasAttribute('data-ag-fill'), false);
  assert.equal(proj.headerBtn.hasAttribute('data-ag-icon'), false);
  assert.equal(proj.headerBtn.style.getPropertyValue('--ag-bg'), '');
  assert.equal(subHost.hasAttribute('data-ag-sub-colored'), false);
  assert.equal(subHost.style.getPropertyValue('--ag-sub-accent'), '');
  assert.equal(chatItem.hasAttribute('data-ag-guide'), false);
  assert.equal(env.doc.querySelectorAll('.ag-bp-custom-icon, .ag-bp-badge, .ag-bp-alias, .ag-color-menu-wrap').length, 0);

  // 2. Pending DOMContentLoaded listener must be removed by cleanup and start() guarded by disposed
  const envLoading = createDomEnv({ readyState: 'loading' });
  const winLoading = envLoading.runMod();
  assert.equal((envLoading.doc._listeners.get('DOMContentLoaded') || new Set()).size, 1);
  assert.equal(envLoading.observers[0]._connected, false, 'start() must wait for DOMContentLoaded when loading');

  winLoading.__agColorModCleanup();
  assert.equal((envLoading.doc._listeners.get('DOMContentLoaded') || new Set()).size, 0, 'cleanup must detach DOMContentLoaded');
  envLoading.doc.dispatchEvent({ type: 'DOMContentLoaded' });
  assert.equal(envLoading.observers[0]._connected, false, 'disposed instance must never start after cleanup');
});

test('onStateChanged cancels pending debounced saveTimer so stale saves cannot overwrite external state', () => {
  let onStateCb;
  let saveCalls = 0;
  const env = createDomEnv({
    agColorMod: {
      loadState: async () => ({ version: 2, chats: {}, projects: {} }),
      saveState: async () => {
        saveCalls++;
        return true;
      },
      onStateChanged: (cb) => {
        onStateCb = cb;
        return () => {};
      },
    },
  });

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.openStudio({ kind: 'project', id: 'id:p1', label: 'Orig' }, 'meta');

  // Typing in alias input schedules a 180ms debounced saveTimer
  const aliasInput = env.doc.querySelector('.ag-bp-text-input');
  assert.ok(aliasInput);
  aliasInput.value = 'Draft Local Alias';
  aliasInput.dispatchEvent({ type: 'input', bubbles: true });
  assert.ok(env.timers.size >= 1, 'debounced saveTimer should be pending');

  // External state arrives before saveTimer fires -> must cancel pending saveTimer
  onStateCb({
    version: 2,
    chats: {},
    projects: { 'id:p1': { color: '#42b86e', alias: 'External Winner', label: 'Orig' } },
  });
  assert.equal(env.timers.size, 0, 'onStateChanged must cancel pending debounced saveTimer');
  env.flushTimers();
  assert.equal(saveCalls, 0, 'cancelled debounced save must not call saveState');
  assert.equal(dbg.getState().projects['id:p1'].alias, 'External Winner');

  win.__agColorModCleanup();
});

test('Studio deleteCustomIcon avoids redundant saveState IPC and async handlers catch errors & guard detached panel', async () => {
  let saveCalls = 0;
  let deleteCalls = 0;
  let customList = [
    { id: 'custom:logo.svg', name: 'Logo', cat: 'custom', kind: 'url', src: 'data:image/svg+xml;base64,PHN2Zy8+' },
  ];

  let resolvePick;
  let resolveDetect;
  let resolveFolder;
  let resolveImport;
  let rejectMode = false;

  const env = createDomEnv({
    agColorMod: {
      getCatalog: async () => ({
        version: 1,
        total: 1,
        categories: [{ id: 'dev', en: 'Dev' }],
        icons: [{ id: 'file:python', name: 'Python', cat: 'dev', kind: 'url', src: '/p.svg' }],
      }),
      listCustomIcons: async () => customList.slice(),
      loadState: async () => ({
        version: 2,
        chats: {},
        projects: { 'id:p1': { color: '#4a90e2', icon: 'custom:logo.svg', label: 'Demo' } },
        recentIcons: ['custom:logo.svg'],
      }),
      saveState: async () => {
        saveCalls++;
        return true;
      },
      deleteCustomIcon: async (iconId) => {
        deleteCalls++;
        if (rejectMode) throw new Error('delete boom');
        customList = customList.filter((ic) => ic.id !== iconId);
        return true;
      },
      pickCustomIcon: () => {
        if (rejectMode) return Promise.reject(new Error('pick boom'));
        return new Promise((r) => { resolvePick = r; });
      },
      detectProjectIcon: () => {
        if (rejectMode) return Promise.reject(new Error('detect boom'));
        return new Promise((r) => { resolveDetect = r; });
      },
      pickProjectFolder: () => {
        if (rejectMode) return Promise.reject(new Error('folder boom'));
        return new Promise((r) => { resolveFolder = r; });
      },
      importCustomIcon: () => {
        if (rejectMode) return Promise.reject(new Error('import boom'));
        return new Promise((r) => { resolveImport = r; });
      },
    },
  });

  const proj = makeProjectContainer(env.doc, 'p1', 'Demo');
  env.body.appendChild(proj.container);

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  await new Promise((r) => setImmediate(r));

  dbg.openStudio({ kind: 'project', id: 'id:p1', label: 'Demo' }, 'icon');
  env.flushRaf();

  // 1. Delete custom icon -> must NOT call redundant saveState IPC, must scrub local state + localStorage
  saveCalls = 0;
  const delBtn = env.doc.querySelector('.ag-bp-icon-delete');
  assert.ok(delBtn);
  delBtn.click();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(deleteCalls, 1);
  assert.equal(saveCalls, 0, 'deleteCustomIcon must not trigger redundant saveState IPC');
  assert.equal(dbg.getState().projects['id:p1'].icon, undefined, 'local state must scrub deleted custom icon');
  assert.deepEqual(Array.from(dbg.getState().recentIcons), []);
  const savedLocal = JSON.parse(env.sandbox.localStorage.getItem('ag_better_projects_v2'));
  assert.equal(savedLocal.projects['id:p1'].icon, undefined, 'localStorage cache must also scrub deleted custom icon');
  assert.equal(proj.headerBtn.hasAttribute('data-ag-icon'), false);

  // 2. Async IPC rejections in uploadIconBtn, runProjectAutoDetect, chip click, browseBtn must be caught safely
  rejectMode = true;
  const toolBtns = env.doc.querySelectorAll('.ag-bp-icon-tools .ag-bp-tool-btn');
  const uploadBtn = toolBtns[0];
  const autoDetectBtn = toolBtns[1];
  uploadBtn.click();
  autoDetectBtn.click();
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(env.doc.querySelector('.ag-bp-icon-status').textContent.includes('pick boom'));
  assert.ok(env.doc.querySelector('.ag-bp-detect-msg').textContent.includes('detect boom'));

  // 3. Closing Studio while pickCustomIcon / detectProjectIcon / importCustomIcon are in flight must not mutate state
  rejectMode = false;
  saveCalls = 0;
  uploadBtn.click();
  autoDetectBtn.click();
  resolveDetect({
    dirPath: '/tmp/demo',
    suggestions: [{ kind: 'favicon', filePath: '/tmp/demo/favicon.svg', name: 'favicon.svg', reason: 'favicon.svg', previewSrc: 'data:image/svg+xml;base64,PHN2Zy8+' }],
  });
  await new Promise((r) => setTimeout(r, 15));
  const favChip = env.doc.querySelector('.ag-bp-detect-chip');
  assert.ok(favChip);
  favChip.click();
  const changeFolderBtn = env.doc.querySelector('.ag-bp-detect-browse');
  assert.ok(changeFolderBtn);
  changeFolderBtn.click();

  dbg.closeStudio();
  resolvePick({ id: 'custom:late.svg' });
  resolveImport({ id: 'custom:late2.svg' });
  resolveFolder('/tmp/other');
  await new Promise((r) => setTimeout(r, 25));

  assert.equal(saveCalls, 0, 'in-flight Studio async handlers resolving after close must not persist mutations');
  assert.equal(dbg.getState().projects['id:p1'].icon, undefined);

  win.__agColorModCleanup();
});

test('perf: paintEverything skips CHAT_ROW_SELECTOR when unstyled, guides resolve headers in O(1), subtitles cache folderHolder, and category bar memoizes', () => {
  const env = createDomEnv();
  const listEl = env.doc.createElement('div');
  listEl.setAttribute('data-testid', 'conversation-list-sidebar');
  const inner = env.doc.createElement('div');
  listEl.appendChild(inner);

  const projsState = {};
  for (let i = 0; i < 4; i++) {
    const pItem = env.doc.createElement('div');
    pItem.setAttribute('data-index', String(i * 3));
    pItem.setAttribute('data-sidebar-section-drop-id', `p-${i}`);
    const p = makeProjectContainer(env.doc, `p-${i}`, `Proj ${i}`);
    pItem.appendChild(p.container);
    inner.appendChild(pItem);

    for (let j = 1; j <= 2; j++) {
      const cItem = env.doc.createElement('div');
      cItem.setAttribute('data-index', String(i * 3 + j));
      cItem.setAttribute('data-sidebar-section-id', `p-${i}`);
      const c = makeChatRow(env.doc, `chat-${i}-${j}`, `Chat ${i}-${j}`);
      cItem.appendChild(c.row);
      inner.appendChild(cItem);
    }
    projsState[`id:p-${i}`] = { color: '#42b86e', alias: `Alias ${i}`, label: `Proj ${i}` };
  }

  // Add a pinned conversation subtitle with [data-sidebar-row-folder-id] + [data-project-glyph]
  const pinnedRow = env.doc.createElement('div');
  pinnedRow.setAttribute('data-index', '99');
  pinnedRow.setAttribute('data-sidebar-section-id', 'pinned');
  pinnedRow.setAttribute('data-sidebar-row-folder-id', 'p-0');
  const subHost = env.doc.createElement('div');
  const glyph = env.doc.createElement('span');
  glyph.setAttribute('data-project-glyph', 'true');
  const subLabel = env.doc.createElement('span');
  subLabel.textContent = 'Proj 0';
  subHost.appendChild(glyph);
  subHost.appendChild(subLabel);
  pinnedRow.appendChild(subHost);
  inner.appendChild(pinnedRow);
  env.body.appendChild(listEl);

  let glyphClosestCalls = 0;
  const origGlyphClosest = glyph.closest.bind(glyph);
  glyph.closest = (sel) => {
    glyphClosestCalls++;
    return origGlyphClosest(sel);
  };

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.setState({ version: 2, chats: {}, projects: projsState, settings: { projectGuides: true } });

  assert.equal(subHost.getAttribute('data-ag-sub-colored'), 'true');
  assert.equal(subHost.querySelector('.ag-bp-sub-alias')?.textContent, 'Alias 0');
  assert.equal(glyphClosestCalls, 1, 'initial subtitle paint calls glyph.closest once');

  // 1 & 2 & 3. No-op repaint with 0 styled chats, 4 colored projects + guides + pinned subtitle:
  //    - CHAT_ROW_SELECTOR ([data-cascade-id]) MUST be skipped completely
  //    - paintProjectGuides MUST NOT run per-item querySelector on project headers
  //    - paintProjectSubtitles MUST NOT call glyph.closest on fast-path hit
  env.resetQueryCount();
  glyphClosestCalls = 0;
  dbg.repaint();
  const selectors = env.getQueriedSelectors().map((x) => x.sel);
  assert.equal(selectors.includes('[data-cascade-id]'), false, 'must skip CHAT_ROW_SELECTOR when no styled chats exist');
  assert.equal(selectors.includes('[data-testid="section-header"]'), false, 'project headers must resolve via O(1) map without querying section-header');
  assert.equal(glyphClosestCalls, 0, 'subtitle fast-path must reuse cached folderHolder without calling glyph.closest');
  assert.ok(env.getQueryCount() <= 3, `expected <=3 top-level queries for entire 13-row sidebar, got ${env.getQueryCount()} (${selectors.join(', ')})`);

  // Recycling data-sidebar-row-folder-id on cached folderHolder updates subtitle with 0 glyph.closest calls
  pinnedRow.setAttribute('data-sidebar-row-folder-id', 'p-1');
  subLabel.textContent = 'Proj 1';
  glyphClosestCalls = 0;
  dbg.repaint();
  assert.equal(glyphClosestCalls, 0, 'recycled folderHolder attribute change must still avoid glyph.closest');
  assert.equal(subHost.querySelector('.ag-bp-sub-alias')?.textContent, 'Alias 1');

  // Styling a chat enables CHAT_ROW_SELECTOR; clearing it runs one cleanup pass then skips again
  dbg.setState({ version: 2, chats: { 'chat-0-1': { color: '#e05252' } }, projects: projsState });
  assert.equal(env.doc.querySelector('[data-cascade-id="chat-0-1"]').getAttribute('data-ag-color'), '#e05252');
  dbg.setState({ version: 2, chats: {}, projects: projsState });
  assert.equal(env.doc.querySelector('[data-cascade-id="chat-0-1"]').hasAttribute('data-ag-color'), false);
  env.resetQueryCount();
  dbg.repaint();
  assert.equal(
    env.getQueriedSelectors().some((x) => x.sel === '[data-cascade-id]'),
    false,
    'after clearing styled chats, subsequent repaints must skip CHAT_ROW_SELECTOR again'
  );

  // 4. renderCategoryBar memoization: clicking an already-recent icon does not recreate category pill nodes
  dbg.setCatalog({
    version: 1,
    total: 2,
    categories: [{ id: 'dev', en: 'Dev' }, { id: 'work', en: 'Work' }],
    icons: [
      { id: 'mat:AlphaIcon', name: 'Alpha', cat: 'dev', kind: 'svg', d: 'M0 0' },
      { id: 'mat:BetaIcon', name: 'Beta', cat: 'work', kind: 'svg', d: 'M1 1' },
    ],
  });
  dbg.openStudio({ kind: 'project', id: 'id:p-0', label: 'Proj 0' }, 'icon');
  env.flushRaf();

  // First click adds AlphaIcon to recentIcons (recent pill appears)
  env.doc.querySelector('[data-icon-id="mat:AlphaIcon"]').click();
  const pillsAfterFirst = env.doc.querySelectorAll('.ag-bp-cat-pill');
  assert.ok(pillsAfterFirst.length >= 4);

  // Second click on same already-recent icon -> counts & active category unchanged -> exact same pill DOM nodes!
  env.doc.querySelector('[data-icon-id="mat:AlphaIcon"]').click();
  const pillsAfterSecond = env.doc.querySelectorAll('.ag-bp-cat-pill');
  assert.equal(pillsAfterSecond.length, pillsAfterFirst.length);
  for (let i = 0; i < pillsAfterFirst.length; i++) {
    assert.equal(pillsAfterSecond[i], pillsAfterFirst[i], 'renderCategoryBar must not destroy/recreate unchanged category pills');
  }

  win.__agColorModCleanup();
});

test('mod.css has balanced braces, keyboard focus-within delete button, and prefers-reduced-motion rules', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'mod.css'), 'utf-8');
  // Strip block comments before counting braces
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (let i = 0; i < stripped.length; i++) {
    if (stripped[i] === '{') depth++;
    else if (stripped[i] === '}') depth--;
    assert.ok(depth >= 0, 'mod.css has unmatched closing brace');
  }
  assert.equal(depth, 0, 'mod.css has unbalanced braces');
  assert.ok(
    /\.ag-bp-icon-tile:focus-within\s+\.ag-bp-icon-delete/.test(css),
    'mod.css must reveal .ag-bp-icon-delete on :focus-within for keyboard accessibility'
  );
  assert.ok(
    /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/.test(css),
    'mod.css must include @media (prefers-reduced-motion: reduce) rules'
  );
});

test('Studio blur flushes pending saveTimer once without double-saving and skips save after onStateChanged', () => {
  let onStateCb;
  let saveCalls = 0;
  const env = createDomEnv({
    agColorMod: {
      loadState: async () => ({ version: 2, chats: {}, projects: {} }),
      saveState: async () => {
        saveCalls++;
        return true;
      },
      onStateChanged: (cb) => {
        onStateCb = cb;
        return () => {};
      },
    },
  });

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.openStudio({ kind: 'project', id: 'id:p-blur', label: 'BlurProj' }, 'meta');

  const aliasInput = env.doc.querySelector('.ag-bp-text-input');
  assert.ok(aliasInput);

  // 1. Typing then blurring flushes ONCE immediately and clears saveTimer (no second delayed save!)
  aliasInput.value = 'Once Alias';
  aliasInput.dispatchEvent({ type: 'input', bubbles: true });
  assert.ok(env.timers.size >= 1);
  aliasInput.dispatchEvent({ type: 'blur' });
  assert.equal(saveCalls, 1, 'blur must flush pending debounced save immediately');
  assert.equal(env.timers.size, 0, 'blur must cancel pending saveTimer to prevent double save');
  env.flushTimers();
  assert.equal(saveCalls, 1, 'flushing timers after blur must NOT trigger a second saveState');

  // 2. Typing, receiving external onStateChanged (cancels saveTimer), then blurring -> 0 saveState calls
  saveCalls = 0;
  aliasInput.value = 'Stale Draft';
  aliasInput.dispatchEvent({ type: 'input', bubbles: true });
  onStateCb({ version: 2, chats: {}, projects: { 'id:p-blur': { alias: 'External', label: 'BlurProj' } } });
  aliasInput.dispatchEvent({ type: 'blur' });
  env.flushTimers();
  assert.equal(saveCalls, 0, 'blur after onStateChanged cancelled saveTimer must not save stale draft');

  win.__agColorModCleanup();
});

test('paintProjectSubtitles catches intermediate wrapper folder-id additions and caches unstyled folderHolder transitions', () => {
  const env = createDomEnv();
  const listEl = env.doc.createElement('div');
  listEl.setAttribute('data-testid', 'conversation-list-sidebar');
  const inner = env.doc.createElement('div');
  listEl.appendChild(inner);

  const indexRow = env.doc.createElement('div');
  indexRow.setAttribute('data-index', '0');
  const midWrap = env.doc.createElement('div');
  const subHost = env.doc.createElement('div');
  const glyph = env.doc.createElement('span');
  glyph.setAttribute('data-project-glyph', 'true');
  const subLabel = env.doc.createElement('span');
  subLabel.textContent = 'Unrelated';
  subHost.appendChild(glyph);
  subHost.appendChild(subLabel);
  midWrap.appendChild(subHost);
  indexRow.appendChild(midWrap);
  inner.appendChild(indexRow);
  env.body.appendChild(listEl);

  let glyphClosestCalls = 0;
  const origClosest = glyph.closest.bind(glyph);
  glyph.closest = (sel) => {
    glyphClosestCalls++;
    return origClosest(sel);
  };

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  dbg.setState({
    version: 2,
    chats: {},
    projects: { 'id:p-styled': { color: '#42b86e', alias: 'MidWrap Alias', label: 'StyledProj' } },
  });

  // 1. Add unstyled folder-id onto indexRow while fullSig remains '' -> must update cached folderHolder
  indexRow.setAttribute('data-sidebar-row-folder-id', 'p-unstyled');
  glyphClosestCalls = 0;
  dbg.repaint();
  // Next repaint must hit cached folderHolder with 0 glyph.closest calls (not loop calling closest every frame)
  glyphClosestCalls = 0;
  dbg.repaint();
  assert.equal(glyphClosestCalls, 0, 'unstyled folderHolder transition must be cached so subsequent repaints skip closest()');

  // 2. Remove folder-id from indexRow, repaint (back to nullAnchor), then attach styled folder-id on midWrap
  indexRow.removeAttribute('data-sidebar-row-folder-id');
  dbg.repaint();
  assert.equal(subHost.hasAttribute('data-ag-sub-colored'), false);

  midWrap.setAttribute('data-sidebar-row-folder-id', 'p-styled');
  glyphClosestCalls = 0;
  dbg.repaint();
  assert.equal(glyphClosestCalls, 0, 'walking host -> nullAnchor detects intermediate wrapper without calling closest()');
  assert.equal(subHost.getAttribute('data-ag-sub-colored'), 'true');
  assert.equal(subHost.querySelector('.ag-bp-sub-alias')?.textContent, 'MidWrap Alias');

  win.__agColorModCleanup();
});

test('Studio fileInputFallback base64 upload aborts safely if Studio closes mid-arrayBuffer()', async () => {
  let importCalls = 0;
  let resolveBuf;
  const env = createDomEnv({
    agColorMod: {
      loadState: async () => ({ version: 2, chats: {}, projects: {} }),
      listCustomIcons: async () => [],
      // Deliberately omit pickCustomIcon so uploadIconBtn falls back to fileInputFallback
      importCustomIcon: async () => {
        importCalls++;
        return { id: 'custom:late.svg' };
      },
    },
  });

  const win = env.runMod();
  const dbg = win.__agBetterProjectsDebug;
  await new Promise((r) => setImmediate(r));

  dbg.openStudio({ kind: 'project', id: 'id:p-fb', label: 'FallbackProj' }, 'icon');
  env.flushRaf();

  const fileInput = env.doc.querySelectorAll('input').find((el) => el.type === 'file');
  assert.ok(fileInput, 'hidden file input fallback should exist in Studio');
  fileInput.files = [
    {
      name: 'demo.svg',
      size: 20,
      arrayBuffer: () => new Promise((r) => { resolveBuf = r; }),
    },
  ];
  fileInput.dispatchEvent({ type: 'change' });

  // Close Studio BEFORE arrayBuffer() resolves -> importCustomIcon must never be called
  dbg.closeStudio();
  resolveBuf(new Uint8Array(Buffer.from('<svg/>')).buffer);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(importCalls, 0, 'closing Studio mid-arrayBuffer() must abort fileInputFallback before importCustomIcon');

  // Reopen Studio and confirm normal base64 fallback upload DOES succeed when panel stays open
  dbg.openStudio({ kind: 'project', id: 'id:p-fb', label: 'FallbackProj' }, 'icon');
  env.flushRaf();
  const fileInput2 = env.doc.querySelectorAll('input').find((el) => el.type === 'file');
  assert.ok(fileInput2);
  let resolveBuf2;
  fileInput2.files = [
    {
      name: 'ok.svg',
      size: 16,
      arrayBuffer: () => new Promise((r) => { resolveBuf2 = r; }),
    },
  ];
  fileInput2.dispatchEvent({ type: 'change' });
  resolveBuf2(new Uint8Array(Buffer.from('<svg/>')).buffer);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(importCalls, 1, 'base64 fallback upload should invoke importCustomIcon when Studio remains open');

  win.__agColorModCleanup();
});
