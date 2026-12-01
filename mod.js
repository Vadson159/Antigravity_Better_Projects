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
  const BUILTIN_ICON_ID_RE = /^(?:folder|file|mat):[A-Za-z0-9_.\-]+$/;
  const CUSTOM_ICON_FILE_RE = /^[A-Za-z0-9_.\-]+\.(?:svg|png|webp|ico)$/i;
  const HEX6_RE = /^#([0-9a-f]{6})$/i;
  const HEX3_RE = /^#([0-9a-f]{3})$/i;

  const BADGE_PRESETS = [
    { text: 'WIP', color: '#e5a435' },
    { text: 'PROD', color: '#42b86e' },
    { text: 'BUG', color: '#e05252' },
    { text: 'v2', color: '#4a90e2' },
    { text: 'BETA', color: '#9d6be8' },
    { text: 'HOLD', color: '#8e949e' },
    { text: 'DOCS', color: '#2fb8a6' },
    { text: 'AI', color: '#e05c9c' },
  ];

  const BADGE_COLORS = [
    '#e05252',
    '#e0823d',
    '#e5a435',
    '#42b86e',
    '#2fb8a6',
    '#4a90e2',
    '#9d6be8',
    '#e05c9c',
    '#8e949e',
  ];

  const EMOJI_PRESETS = [
    ['🚀', 'Rocket', 'launch deploy release старт ракета запуск релиз'],
    ['⚡', 'Lightning', 'fast speed energy power молния быстро скорость'],
    ['🔥', 'Fire', 'hot flame trending огонь горячее важно'],
    ['💻', 'Laptop', 'code dev computer ноутбук код разработка'],
    ['🖥️', 'Desktop', 'pc monitor screen компьютер монитор'],
    ['📱', 'Mobile', 'phone app ios android телефон мобилка'],
    ['🤖', 'Robot', 'ai bot agent automation робот ии бот агент'],
    ['🧠', 'Brain', 'ai ml neural smart think мозг ии нейросеть'],
    ['⚙️', 'Gear', 'settings config engine настройки конфиг'],
    ['🛠️', 'Tools', 'build dev utils repair инструменты сборка'],
    ['🔧', 'Wrench', 'fix config tool ключ ремонт настройка'],
    ['🧰', 'Toolbox', 'kit sdk utils набор утилиты'],
    ['🧪', 'Test Tube', 'test lab experiment qa тест эксперимент'],
    ['🔬', 'Microscope', 'research debug analyze наука отладка анализ'],
    ['🧬', 'DNA', 'core bio algorithm ядро алгоритм'],
    ['📡', 'Satellite Antenna', 'network router api signal сеть роутер связь'],
    ['🛰️', 'Satellite', 'remote cloud space спутник облако'],
    ['🌐', 'Globe', 'web internet site world веб сайт интернет'],
    ['☁️', 'Cloud', 'cloud server aws gcp облако сервер'],
    ['🗄️', 'Database Cabinet', 'db storage archive база данных хранилище'],
    ['💾', 'Floppy Disk', 'save backup storage диск сохранение бэкап'],
    ['📦', 'Package', 'npm module build box пакет модуль сборка'],
    ['🧩', 'Puzzle', 'plugin extension addon пазл плагин расширение'],
    ['🔌', 'Plug', 'api integration webhook плагин подключение'],
    ['🔐', 'Locked Key', 'auth security secret пароль доступ защита'],
    ['🛡️', 'Shield', 'security guard protect щит безопасность'],
    ['🔑', 'Key', 'token auth api key ключ токен'],
    ['🐛', 'Bug', 'debug issue error баг ошибка отладка'],
    ['🧯', 'Extinguisher', 'hotfix incident rescue хотфикс пожар'],
    ['🚧', 'Construction', 'wip building work стройка в работе'],
    ['🏗️', 'Crane', 'architecture infra build стройка архитектура'],
    ['⭐', 'Star', 'favorite important top звезда избранное важное'],
    ['🌟', 'Glowing Star', 'featured highlight звезда яркое'],
    ['✨', 'Sparkles', 'magic ai clean polish магия ии искры'],
    ['💎', 'Gem', 'ruby premium quality кристалл качество'],
    ['🏆', 'Trophy', 'win prod goal milestone победа релиз цель'],
    ['🎯', 'Target', 'goal focus sprint цель фокус задача'],
    ['📌', 'Pushpin', 'pin important note пин закрепить'],
    ['🚩', 'Flag', 'alert issue milestone флаг проблема'],
    ['🏁', 'Checkered Flag', 'done release finish финиш готово'],
    ['✅', 'Check Mark', 'done ok verified готово выполнено'],
    ['🟢', 'Green Circle', 'prod live online ok зелёный прод'],
    ['🟡', 'Yellow Circle', 'wip staging warn жёлтый тест'],
    ['🟠', 'Orange Circle', 'beta warn orange оранжевый'],
    ['🔴', 'Red Circle', 'bug urgent error красный срочно'],
    ['🟣', 'Purple Circle', 'feature experiment фиолетовый'],
    ['🔵', 'Blue Circle', 'info dev blue синий'],
    ['⚠️', 'Warning', 'warn alert caution внимание предупреждение'],
    ['🚨', 'Siren', 'incident urgent alert тревога срочно'],
    ['💡', 'Light Bulb', 'idea tip brainstorm идея мысль совет'],
    ['📝', 'Memo', 'notes docs draft заметки текст'],
    ['📋', 'Clipboard', 'tasks checklist todo задачи список'],
    ['📊', 'Bar Chart', 'analytics stats metrics статистика график'],
    ['📈', 'Chart Up', 'growth perf finance рост аналитика'],
    ['🗂️', 'Card Index', 'projects organize docs каталог архив'],
    ['📁', 'Folder', 'directory project папка проект'],
    ['📂', 'Open Folder', 'workspace dir открытая папка'],
    ['📚', 'Books', 'docs wiki learning книги документация'],
    ['🔖', 'Bookmark', 'save tag reference закладка тег'],
    ['🏷️', 'Label', 'tag release version метка версия'],
    ['🗓️', 'Calendar', 'schedule plan roadmap календарь план'],
    ['⏰', 'Alarm Clock', 'cron timer schedule таймер расписание'],
    ['⏳', 'Hourglass', 'pending queue wait ожидание очередь'],
    ['🧭', 'Compass', 'router navigation guide роутер навигация'],
    ['🔍', 'Magnifier', 'search inspect find поиск лупа'],
    ['🎨', 'Palette', 'design ui css theme дизайн палитра стили'],
    ['🎬', 'Clapper', 'video media stream видео медиа кино'],
    ['📺', 'TV', 'tv stream broadcast тв эфир плеер'],
    ['🎵', 'Music Note', 'audio sound music музыка звук аудио'],
    ['🎧', 'Headphones', 'audio podcast voice наушники звук'],
    ['🎤', 'Microphone', 'voice speech audio микрофон голос'],
    ['🎮', 'Game Controller', 'game gamedev play игра геймдев'],
    ['🕹️', 'Joystick', 'retro arcade game джойстик игра'],
    ['👾', 'Alien Monster', 'retro pixel game монстр пиксель'],
    ['📷', 'Camera', 'photo capture media камера фото'],
    ['🖼️', 'Framed Picture', 'image gallery assets картинка графика'],
    ['🌈', 'Rainbow', 'color led rgb ambilight радуга подсветка цвет'],
    ['☀️', 'Sun', 'light day bright солнце свет'],
    ['🌙', 'Moon', 'dark night mode луна ночь'],
    ['❄️', 'Snowflake', 'freeze cold hold снег заморожено'],
    ['🌊', 'Wave', 'stream flow data волна поток'],
    ['🌿', 'Herb', 'green eco clean природа зелень'],
    ['🌱', 'Seedling', 'new starter prototype новый прототип'],
    ['🍀', 'Four Leaf Clover', 'luck good green клевер удача'],
    ['🦊', 'Fox', 'firefox gitlab fox лиса'],
    ['🦉', 'Owl', 'night wisdom smart сова мудрость'],
    ['🐙', 'Octopus', 'github git multi осьминог гит'],
    ['🐳', 'Whale', 'docker container кит докер контейнер'],
    ['🦀', 'Crab', 'rust lang краб раст'],
    ['🐍', 'Snake', 'python script змея питон'],
    ['🐹', 'Hamster', 'go golang gopher хомяк го'],
    ['🐝', 'Bee', 'worker busy hive пчела воркер'],
    ['🦄', 'Unicorn', 'magic startup unicorn единорог'],
    ['🐉', 'Dragon', 'power engine dragon дракон'],
    ['☕', 'Coffee', 'java cafe break кофе джава'],
    ['🏠', 'House', 'home local smart home дом локальный'],
    ['🏢', 'Office', 'work enterprise corp работа офис'],
    ['🚗', 'Car', 'auto transport car машина авто'],
    ['✈️', 'Airplane', 'travel deploy flight самолёт полёт'],
    ['💸', 'Money Wings', 'billing finance cost финансы деньги'],
    ['🛒', 'Shopping Cart', 'shop ecommerce store магазин'],
    ['💬', 'Speech Balloon', 'chat message dialog чат сообщение'],
    ['✉️', 'Envelope', 'mail email smtp почта письмо'],
    ['🔔', 'Bell', 'notify alert ping уведомление звонок'],
    ['❤️', 'Red Heart', 'love favorite main сердце любимое'],
    ['🧡', 'Orange Heart', 'orange favorite оранжевое сердце'],
    ['💙', 'Blue Heart', 'blue favorite синее сердце'],
    ['💜', 'Purple Heart', 'purple favorite фиолетовое сердце'],
  ];

  const I18N = {
    en: {
      lang: 'en',
      chatTitle: 'Chat Appearance',
      projectTitle: 'Folder Appearance',
      chatKind: 'Chat',
      projectKind: 'Project',
      colorTab: 'Color',
      iconTab: 'Icons',
      metaTabProject: 'Badge & Alias',
      metaTabChat: 'Badge',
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
      searchPlaceholder: 'Search icons & emoji (EN / RU)…',
      allCategory: 'All',
      recentCategory: 'Recent',
      emojiCategory: 'Emoji',
      customCategory: 'My Icons',
      uploadIconBtn: 'Upload SVG/PNG',
      autoDetectBtn: 'Auto-detect',
      autoDetecting: 'Scanning project…',
      autoDetectTitle: 'Suggested for project',
      autoDetectNotFound: 'Project folder not detected automatically.',
      autoDetectEmpty: 'No known stack files or favicon found in folder.',
      chooseFolderBtn: 'Choose folder…',
      updatePreloadHint: 'Re-run Install.cmd / install.sh to enable this feature.',
      emojiInputPlaceholder: 'Paste or type any emoji (e.g. 🚀)…',
      invalidEmoji: 'Enter a valid emoji (e.g. 🚀)',
      iconTooLarge: 'Icon file exceeds 512 KB limit',
      applyBtn: 'Apply',
      deleteCustomTitle: 'Delete custom icon',
      aliasLabel: 'Visual Alias (folder on disk stays unchanged)',
      aliasPlaceholder: 'Display name…',
      aliasOriginalPrefix: 'Original folder:',
      badgeLabel: 'Status Badge',
      badgePlaceholder: 'Custom badge (WIP, v2…)',
      badgeColorLabel: 'Badge color',
      badgeAutoColor: 'Auto',
      clearBadge: 'Clear',
      clearAlias: 'Reset',
      guideSectionLabel: 'Project → Chats Visual Link',
      guideToggleTitle: 'Colored vertical indent guide',
      guideToggleDesc: 'Shows a subtle project-colored vertical bar beside expanded project chats.',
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
      metaTabProject: 'Бейдж и имя',
      metaTabChat: 'Бейдж',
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
      searchPlaceholder: 'Поиск иконок и эмодзи (RU / EN)…',
      allCategory: 'Все',
      recentCategory: 'Недавние',
      emojiCategory: 'Эмодзи',
      customCategory: 'Мои иконки',
      uploadIconBtn: 'Свой SVG/PNG',
      autoDetectBtn: 'Подобрать авто',
      autoDetecting: 'Анализ проекта…',
      autoDetectTitle: 'Подобрано по проекту',
      autoDetectNotFound: 'Папка проекта не определилась автоматически.',
      autoDetectEmpty: 'В папке не найдены типовые файлы стека или фавиконка.',
      chooseFolderBtn: 'Выбрать папку…',
      updatePreloadHint: 'Запусти Install.cmd / install.sh, чтобы обновить мост preload.',
      emojiInputPlaceholder: 'Вставь любой эмодзи (напр. 🚀)…',
      invalidEmoji: 'Введи корректный эмодзи (напр. 🚀)',
      iconTooLarge: 'Файл иконки превышает лимит 512 КБ',
      applyBtn: 'Применить',
      deleteCustomTitle: 'Удалить свою иконку',
      aliasLabel: 'Псевдоним проекта (папка на диске не меняется)',
      aliasPlaceholder: 'Отображаемое имя…',
      aliasOriginalPrefix: 'Исходное имя:',
      badgeLabel: 'Бейдж статуса',
      badgePlaceholder: 'Свой бейдж (WIP, v2…)',
      badgeColorLabel: 'Цвет бейджа',
      badgeAutoColor: 'Авто',
      clearBadge: 'Убрать',
      clearAlias: 'Сбросить',
      guideSectionLabel: 'Визуальная связь «Проект → чаты»',
      guideToggleTitle: 'Цветная направляющая полоска',
      guideToggleDesc: 'Вертикальная полоска цвета проекта слева от раскрытого списка чатов.',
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
      metaTabProject: 'Бейдж та імʼя',
      metaTabChat: 'Бейдж',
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
      searchPlaceholder: 'Пошук іконок та емодзі (UK / RU / EN)…',
      allCategory: 'Усі',
      recentCategory: 'Нещодавні',
      emojiCategory: 'Емодзі',
      customCategory: 'Мої іконки',
      uploadIconBtn: 'Свій SVG/PNG',
      autoDetectBtn: 'Підібрати авто',
      autoDetecting: 'Аналіз проєкту…',
      autoDetectTitle: 'Підібрано для проєкту',
      autoDetectNotFound: 'Теку проєкту не визначено автоматично.',
      autoDetectEmpty: 'У теці не знайдено файлів стеку або фавіконки.',
      chooseFolderBtn: 'Обрати теку…',
      updatePreloadHint: 'Запусти Install.cmd / install.sh, щоб оновити міст preload.',
      emojiInputPlaceholder: 'Встав будь-який емодзі (напр. 🚀)…',
      invalidEmoji: 'Введи коректний емодзі (напр. 🚀)',
      iconTooLarge: 'Файл іконки перевищує ліміт 512 КБ',
      applyBtn: 'Застосувати',
      deleteCustomTitle: 'Видалити свою іконку',
      aliasLabel: 'Псевдонім проєкту (тека на диску не змінюється)',
      aliasPlaceholder: 'Відображуване імʼя…',
      aliasOriginalPrefix: 'Початкова назва:',
      badgeLabel: 'Бейдж статусу',
      badgePlaceholder: 'Свій бейдж (WIP, v2…)',
      badgeColorLabel: 'Колір бейджа',
      badgeAutoColor: 'Авто',
      clearBadge: 'Прибрати',
      clearAlias: 'Скинути',
      guideSectionLabel: 'Візуальний звʼязок «Проєкт → чати»',
      guideToggleTitle: 'Кольорова напрямна смужка',
      guideToggleDesc: 'Вертикальна смужка кольору проєкту ліворуч від розкритих чатів.',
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
  const SIDEBAR_LIST_SELECTOR = '[data-testid="conversation-list-sidebar"]';

  const EMOJI_CATALOG_ITEMS = EMOJI_PRESETS.map(([emoji, name, tags]) => {
    const id = `emoji:${emoji}`;
    return {
      id,
      name,
      cat: 'emoji',
      kind: 'emoji',
      emoji,
      tags: `emoji эмодзи ${tags}`,
      _hay: `${name} ${id} emoji эмодзи ${tags}`.toLowerCase(),
    };
  });

  const NON_PROJECT_SECTIONS = new Set([
    'pinned',
    'main-section-header',
    'outside-of-project',
    'standalone',
    'all',
    'section-coordinator',
    'inbox-main',
    'inbox-resolved',
  ]);

  const PROJECT_HREF_RE = /[?&]project=([^&]+)/;
  const MAX_PALETTE_CACHE = 256;
  const MAX_BADGE_CACHE = 128;

  let state = createEmptyState();
  let stateVersion = 0;
  let iconIndexVersion = 0;
  let lastLocalStorageJson = '';
  let catalog = { version: 1, total: 0, categories: [], icons: [] };
  let customIcons = [];
  let allIcons = [...EMOJI_CATALOG_ITEMS];
  let iconById = new Map(EMOJI_CATALOG_ITEMS.map((ic) => [ic.id, ic]));

  const paletteTokenCache = new Map();
  const badgeVisualCache = new Map();
  const paintSigCache = new WeakMap();
  const chatRowFullSigCache = new WeakMap();
  const chatRowNodesCache = new WeakMap();
  const containerSigCache = new WeakMap();
  const projectContainerCache = new WeakMap();
  const subtitleSigCache = new WeakMap();
  const subtitleFullCache = new WeakMap();
  const guideSigCache = new WeakMap();
  const projectIdToLabel = new Map();

  let projectIndexCache = null; // { version, light, byLabel, accentByProjectId, accentByLabel, hasColoredProjects, hasStyledProjects, hasStyledChats }
  let hasActiveGuides = true;
  let hasActiveSubtitles = true;
  let hasActiveStyledChats = false;

  let lastMenuTarget = null; // { kind: 'chat'|'project', id, label, x, y, ts }
  let rafScheduled = false;
  let rafId = 0;
  let menuSyncNeeded = false;
  let menuSyncTimer = null;
  let saveTimer = null;
  const pendingStudioOpenTimers = new Set();
  let domContentLoadedBound = false;
  let disposed = false;
  let lastObservedLightTheme = false;
  let unsubState = null;
  let unsubOpenPicker = null;
  let activeStudio = null; // { root, target, tab, destroy }
  let cachedStreamingZone = null;
  let cachedSidebarRoot = null;

  function bumpStateVersion() {
    stateVersion++;
    projectIndexCache = null;
  }

  function cacheSetBounded(map, key, val, maxSize) {
    if (map.size >= maxSize) {
      const oldest = map.keys().next().value;
      if (oldest !== undefined) map.delete(oldest);
    }
    map.set(key, val);
    return val;
  }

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

  const PALETTE_RATIOS_LIGHT = {
    subtle: [0.13, 0.21, 0.28],
    medium: [0.22, 0.31, 0.39],
    strong: [0.46, 0.56, 0.64],
    icon: [0, 0, 0],
  };
  const PALETTE_RATIOS_DARK = {
    subtle: [0.16, 0.24, 0.31],
    medium: [0.28, 0.37, 0.44],
    strong: [0.54, 0.64, 0.72],
    icon: [0, 0, 0],
  };
  const SURFACE_LIGHT = [255, 255, 255];
  const SURFACE_DARK = [24, 25, 30];

  function computePaletteTokens(hex, fillMode, lightOverride) {
    const norm = normalizeHex(hex);
    if (!norm) return null;
    const mode = VALID_FILL_MODES.has(fillMode) ? fillMode : 'medium';
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const cacheKey = `${norm}|${mode}|${light ? 'L' : 'D'}`;
    const cached = paletteTokenCache.get(cacheKey);
    if (cached) return cached;

    const n = parseInt(norm.slice(1), 16);
    const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const baseSurface = light ? SURFACE_LIGHT : SURFACE_DARK;
    const [rBg, rHover, rSel] = (light ? PALETTE_RATIOS_LIGHT : PALETTE_RATIOS_DARK)[mode];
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

    return cacheSetBounded(
      paletteTokenCache,
      cacheKey,
      {
        mode,
        bg: rgbToHex(bgRgb[0], bgRgb[1], bgRgb[2]),
        hover: rgbToHex(hoverRgb[0], hoverRgb[1], hoverRgb[2]),
        selected: rgbToHex(selRgb[0], selRgb[1], selRgb[2]),
        ring: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, ${light ? 0.76 : 0.80})`,
        accent: rgbToHex(accentRgb[0], accentRgb[1], accentRgb[2]),
        text,
        textStrong,
        textMuted,
      },
      MAX_PALETTE_CACHE
    );
  }

  // --- State management ---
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
      const em = sanitizeEmojiValue(trimmed.slice(6));
      return em ? `emoji:${em}` : null;
    }
    if (trimmed.startsWith('custom:')) {
      const fn = sanitizeCustomIconFilename(trimmed.slice(7));
      return fn ? `custom:${fn}` : null;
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

    if (raw.settings && typeof raw.settings === 'object') {
      out.settings.projectGuides = raw.settings.projectGuides !== false;
    }

    return out;
  }

  function pushRecent(arr, val, maxLen) {
    if (!val) return arr;
    const next = arr.filter((x) => x !== val);
    next.unshift(val);
    return next.slice(0, maxLen);
  }

  function getProjectIndex(lightOverride) {
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    if (projectIndexCache && projectIndexCache.version === stateVersion && projectIndexCache.light === light) {
      return projectIndexCache;
    }
    const byLabel = new Map();
    const accentByProjectId = new Map();
    const accentByLabel = new Map();
    let hasColoredProjects = false;
    let hasStyledProjects = false;

    for (const [key, entry] of Object.entries(state.projects || {})) {
      if (!entry) continue;
      hasStyledProjects = true;
      if (entry.label) byLabel.set(entry.label, entry);
      if (key.startsWith('label:')) byLabel.set(key.slice(6), entry);
      if (entry.color) {
        const tokens = computePaletteTokens(entry.color, entry.fill, light);
        if (tokens) {
          hasColoredProjects = true;
          if (key.startsWith('id:')) {
            accentByProjectId.set(key.slice(3), tokens.accent);
          } else if (key.startsWith('label:')) {
            accentByLabel.set(key.slice(6), tokens.accent);
          }
          if (entry.label) {
            accentByLabel.set(entry.label, tokens.accent);
          }
        }
      }
    }

    projectIndexCache = {
      version: stateVersion,
      light,
      byLabel,
      accentByProjectId,
      accentByLabel,
      hasColoredProjects,
      hasStyledProjects,
      hasStyledChats: Object.keys(state.chats || {}).length > 0,
    };
    return projectIndexCache;
  }

  function getEntry(kind, id, label, projIndex) {
    const bucket = kind === 'project' ? state.projects : state.chats;
    if (id && bucket[id]) return bucket[id];
    if (kind === 'project' && label) {
      const labelKey = 'label:' + label;
      if (bucket[labelKey]) return bucket[labelKey];
      const idx = projIndex || getProjectIndex();
      return idx.byLabel.get(label) || null;
    }
    return null;
  }

  function setEntryPatch(kind, id, patch, label, immediate, deferPaint) {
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

    if (Object.prototype.hasOwnProperty.call(patch, 'badge')) {
      const b = sanitizeBadge(patch.badge);
      if (!b) delete next.badge;
      else next.badge = b;
    }

    if (kind === 'project' && Object.prototype.hasOwnProperty.call(patch, 'alias')) {
      const a = sanitizeAlias(patch.alias);
      if (!a) delete next.alias;
      else next.alias = a;
    }

    if (kind === 'project' && typeof label === 'string' && label.trim()) {
      next.label = label.trim().slice(0, 140);
    }

    if (!next.color && !next.icon && !next.badge && !next.alias) {
      delete bucket[id];
    } else {
      bucket[id] = next;
    }

    bumpStateVersion();
    if (deferPaint) {
      scheduleSync();
    } else {
      paintEverything();
    }
    scheduleSave(Boolean(immediate));
  }

  function setSetting(key, value) {
    state.settings = state.settings || { projectGuides: true };
    if (key === 'projectGuides') {
      state.settings.projectGuides = Boolean(value);
    }
    bumpStateVersion();
    paintEverything();
    scheduleSave(true);
  }

  function scheduleSave(immediate) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (disposed) return;
    if (immediate) {
      void persistState();
      return;
    }
    saveTimer = setTimeout(() => {
      saveTimer = null;
      if (disposed) return;
      void persistState();
    }, 180);
  }

  function writeLocalStorageCached(snapshot) {
    try {
      const json = JSON.stringify(snapshot);
      if (json !== lastLocalStorageJson) {
        lastLocalStorageJson = json;
        localStorage.setItem(LOCAL_STORAGE_KEY, json);
      }
    } catch (_) {}
  }

  async function persistState() {
    const snapshot = sanitizeState(state);
    writeLocalStorageCached(snapshot);

    try {
      if (window.__agColorMod && typeof window.__agColorMod.saveState === 'function') {
        await window.__agColorMod.saveState(snapshot);
      }
    } catch (err) {
      console.warn('[AgBetterProjects] IPC saveState failed:', err);
    }
  }

  function rebuildIconIndex() {
    const catIcons = catalog.icons || [];
    for (let i = 0; i < catIcons.length; i++) {
      const ic = catIcons[i];
      if (ic && !ic._hay) {
        ic._hay = `${ic.name || ''} ${ic.id || ''} ${ic.tags || ''}`.toLowerCase();
      }
    }
    const custIcons = customIcons || [];
    for (let i = 0; i < custIcons.length; i++) {
      const ic = custIcons[i];
      if (ic && !ic._hay) {
        ic._hay = `${ic.name || ''} ${ic.id || ''} ${ic.tags || ''}`.toLowerCase();
      }
    }
    allIcons = [...custIcons, ...EMOJI_CATALOG_ITEMS, ...catIcons];
    iconById = new Map();
    for (let i = 0; i < allIcons.length; i++) {
      const ic = allIcons[i];
      if (ic && ic.id) iconById.set(ic.id, ic);
    }
    iconIndexVersion++;
  }

  function resolveIconMeta(iconId) {
    if (!iconId) return null;
    const hit = iconById.get(iconId);
    if (hit) return hit;
    if (typeof iconId === 'string' && iconId.startsWith('emoji:')) {
      const em = sanitizeEmojiValue(iconId.slice(6));
      if (em) {
        return { id: `emoji:${em}`, name: em, cat: 'emoji', kind: 'emoji', emoji: em, tags: '' };
      }
    }
    return null;
  }

  async function refreshCustomIcons() {
    try {
      if (window.__agColorMod && typeof window.__agColorMod.listCustomIcons === 'function') {
        const list = await window.__agColorMod.listCustomIcons();
        if (disposed) return;
        if (Array.isArray(list)) {
          customIcons = list;
          rebuildIconIndex();
        }
      }
    } catch (err) {
      console.warn('[AgBetterProjects] Failed to list custom icons:', err);
    }
  }

  function hydrateStateFromLocalStorage() {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY) || localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
      if (saved) {
        state = sanitizeState(JSON.parse(saved));
        lastLocalStorageJson = saved;
        bumpStateVersion();
        return true;
      }
    } catch (_) {}
    return false;
  }

  async function loadInitialData() {
    const api = window.__agColorMod;
    const stateVersionBeforeLoad = stateVersion;

    // Fetch catalog, custom icons, and persisted state in parallel (single index build!)
    const catPromise = (async () => {
      try {
        if (api && typeof api.getCatalog === 'function') {
          const cat = await api.getCatalog();
          if (cat && Array.isArray(cat.icons)) return cat;
        } else if (window.__agBetterProjectsCatalog) {
          return window.__agBetterProjectsCatalog;
        }
      } catch (err) {
        console.warn('[AgBetterProjects] Failed to load icon catalog:', err);
      }
      return null;
    })();

    const customPromise = (async () => {
      try {
        if (api && typeof api.listCustomIcons === 'function') {
          const list = await api.listCustomIcons();
          if (Array.isArray(list)) return list;
        }
      } catch (err) {
        console.warn('[AgBetterProjects] Failed to list custom icons:', err);
      }
      return null;
    })();

    const statePromise = (async () => {
      try {
        if (api && typeof api.loadState === 'function') {
          return { ok: true, data: await api.loadState() };
        }
      } catch (err) {
        console.warn('[AgBetterProjects] IPC loadState failed, falling back to localStorage:', err);
      }
      return { ok: false, data: null };
    })();

    const [loadedCatalog, loadedCustom, stateRes] = await Promise.all([
      catPromise,
      customPromise,
      statePromise,
    ]);

    if (disposed) return;

    let indexDirty = false;
    if (loadedCatalog) {
      catalog = loadedCatalog;
      indexDirty = true;
    }
    if (loadedCustom) {
      customIcons = loadedCustom;
      indexDirty = true;
    }
    if (indexDirty) {
      rebuildIconIndex();
    }

    // Never clobber newer state if user edits or onStateChanged arrived while IPC was in flight
    if (stateVersion !== stateVersionBeforeLoad) {
      return;
    }

    if (stateRes.ok) {
      state = sanitizeState(stateRes.data);
      bumpStateVersion();
      writeLocalStorageCached(state);
      return;
    }

    if (!lastLocalStorageJson) {
      hydrateStateFromLocalStorage();
    }
  }

  function setCatalog(cat) {
    catalog = cat;
    rebuildIconIndex();
  }

  function extractProjectIdFromHref(href) {
    if (typeof href !== 'string' || !href) return null;
    const hashIdx = href.indexOf('#');
    const queryPart = hashIdx === -1 ? href : href.slice(0, hashIdx);
    if (!queryPart.includes('?')) return null;
    const m = PROJECT_HREF_RE.exec(queryPart);
    if (!m) return null;
    const raw = m[1];
    if (!raw.includes('%') && !raw.includes('+')) return raw;
    try {
      return decodeURIComponent(raw.replace(/\+/g, ' '));
    } catch (_) {
      return raw;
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

    const attrLabel = headerBtn.getAttribute('data-project-label');
    const hasLabelAttr = Boolean(attrLabel && attrLabel.trim());
    const label = (
      attrLabel ||
      headerBtn.querySelector('.truncate:not(.ag-bp-alias)')?.textContent ||
      headerBtn.querySelector('.truncate')?.textContent ||
      headerBtn.textContent ||
      ''
    ).trim();

    let projectId = null;
    let href = '';
    const addLink =
      container.querySelector('[data-testid="project-header-actions"] a[href*="project="]') ||
      container.querySelector('a[href*="project="]');
    if (addLink) {
      href = addLink.getAttribute('href') || '';
      projectId = extractProjectIdFromHref(href);
    }
    let dropHolder = null;
    let dropId = null;
    if (!projectId) {
      dropHolder = container.closest('[data-sidebar-section-drop-id]');
      dropId = dropHolder?.getAttribute('data-sidebar-section-drop-id') || null;
      if (dropId && dropId !== 'all' && dropId !== 'outside-of-project' && !dropId.startsWith('convgroup:')) {
        projectId = dropId;
      }
    }

    const id = projectId ? 'id:' + projectId : label ? 'label:' + label : null;
    if (!id) return null;
    return {
      kind: 'project',
      id,
      label,
      container,
      headerBtn,
      _addLink: addLink,
      _href: href,
      _dropHolder: dropHolder,
      _dropId: dropId,
      _hasLabelAttr: hasLabelAttr,
    };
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

  function extractProjectFolderPaths(projectId, label) {
    const paths = [];
    const seen = new Set();
    const addUri = (u) => {
      if (typeof u === 'string' && u && !seen.has(u)) {
        seen.add(u);
        paths.push(u);
      }
    };
    try {
      const rawId = projectId && projectId.startsWith('id:') ? projectId.slice(3) : projectId;
      const roots = [
        document.querySelector(SIDEBAR_LIST_SELECTOR),
        document.querySelector(PROJECT_CONTAINER_SELECTOR),
        document.getElementById('root'),
      ].filter(Boolean);

      for (const rootEl of roots) {
        const fiberKey = Object.keys(rootEl).find(
          (k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$')
        );
        if (!fiberKey) continue;
        let cur = rootEl[fiberKey];
        let steps = 0;
        while (cur && steps < 90) {
          const store = cur.memoizedProps?.value?.store || cur.memoizedProps?.store;
          if (store && typeof store.getState === 'function') {
            const st = store.getState();
            const projs = st?.sidebarProjects?.projects;
            if (Array.isArray(projs)) {
              for (const p of projs) {
                if (!p) continue;
                const match = (rawId && p.id === rawId) || (label && p.name === label);
                if (match && Array.isArray(p.folderUris)) {
                  p.folderUris.forEach(addUri);
                }
              }
            }
            if (paths.length > 0) return paths;
          }
          cur = cur.return;
          steps++;
        }
      }
    } catch (_) {}
    return paths;
  }

  // --- Icon DOM Rendering (100% React-Safe) ---
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function createIconNode(iconMeta, sizePx, extraClass) {
    if (!iconMeta) return null;
    if (iconMeta.kind === 'emoji' && iconMeta.emoji) {
      const span = document.createElement('span');
      span.className = extraClass ? `ag-bp-icon-emoji ${extraClass}` : 'ag-bp-icon-emoji';
      span.style.fontSize = `${Math.max(11, Math.round(sizePx * 0.92))}px`;
      span.style.width = `${sizePx}px`;
      span.style.height = `${sizePx}px`;
      span.textContent = iconMeta.emoji;
      return span;
    }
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

  function applyColorVars(el, hex, fillMode, lightOverride) {
    const normHex = hex || '';
    const mode = VALID_FILL_MODES.has(fillMode) ? fillMode : 'medium';
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const theme = light ? 'L' : 'D';
    const sig = normHex ? `${normHex}|${mode}|${theme}` : '';

    // Early exit when (hex, fill, theme) and DOM attributes/CSS vars are already up-to-date
    if (
      paintSigCache.get(el) === sig &&
      (el.getAttribute('data-ag-color') || '') === normHex &&
      (!normHex || (el.getAttribute('data-ag-fill') === mode && Boolean(el.style.getPropertyValue('--ag-bg'))))
    ) {
      return;
    }

    if (!normHex) {
      paintSigCache.set(el, '');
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
    const tokens = computePaletteTokens(normHex, mode, light);
    if (!tokens) return;
    paintSigCache.set(el, sig);
    el.setAttribute('data-ag-color', normHex);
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
    const iconMeta = iconId ? resolveIconMeta(iconId) : null;
    const existing = host.querySelector(`:scope > .${wrapperClass}`);
    if (!iconMeta) {
      if (host.hasAttribute('data-ag-hide-native-icon')) {
        host.removeAttribute('data-ag-hide-native-icon');
      }
      if (host.hasAttribute('data-ag-hide-project-glyph')) {
        host.removeAttribute('data-ag-hide-project-glyph');
      }
      if (existing) existing.remove();
      return null;
    }
    if (hideNative === 'glyph') {
      if (host.hasAttribute('data-ag-hide-native-icon')) {
        host.removeAttribute('data-ag-hide-native-icon');
      }
      if (host.getAttribute('data-ag-hide-project-glyph') !== 'true') {
        host.setAttribute('data-ag-hide-project-glyph', 'true');
      }
    } else if (hideNative) {
      if (host.hasAttribute('data-ag-hide-project-glyph')) {
        host.removeAttribute('data-ag-hide-project-glyph');
      }
      if (host.getAttribute('data-ag-hide-native-icon') !== 'true') {
        host.setAttribute('data-ag-hide-native-icon', 'true');
      }
    } else {
      if (host.hasAttribute('data-ag-hide-native-icon')) {
        host.removeAttribute('data-ag-hide-native-icon');
      }
      if (host.hasAttribute('data-ag-hide-project-glyph')) {
        host.removeAttribute('data-ag-hide-project-glyph');
      }
    }
    if (existing && existing.getAttribute('data-ag-rendered-icon') === iconId) {
      return existing;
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
    return wrap;
  }

  const BADGE_SURFACE_LIGHT = [255, 255, 255];
  const BADGE_SURFACE_DARK = [20, 22, 27];

  function computeBadgeVisuals(hex, lightOverride) {
    const norm = normalizeHex(hex || '#4a90e2') || '#4a90e2';
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const cacheKey = `${norm}|${light ? 'L' : 'D'}`;
    const cached = badgeVisualCache.get(cacheKey);
    if (cached) return cached;

    const rgb = hexToRgb(norm) || [74, 144, 226];
    const bgRgb = mixRgb(light ? BADGE_SURFACE_LIGHT : BADGE_SURFACE_DARK, rgb, light ? 0.22 : 0.30);
    const borderRgba = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${light ? 0.48 : 0.56})`;
    const lum = relativeLuminance(rgb);
    const fgRgb = light
      ? (lum > 0.45 ? mixRgb(rgb, [16, 18, 24], 0.48) : mixRgb(rgb, [16, 18, 24], 0.18))
      : (lum < 0.25 ? mixRgb(rgb, [255, 255, 255], 0.52) : mixRgb(rgb, [255, 255, 255], 0.26));
    return cacheSetBounded(
      badgeVisualCache,
      cacheKey,
      {
        bg: rgbToHex(bgRgb[0], bgRgb[1], bgRgb[2]),
        border: borderRgba,
        fg: rgbToHex(fgRgb[0], fgRgb[1], fgRgb[2]),
      },
      MAX_BADGE_CACHE
    );
  }

  function syncBadge(host, badge, fallbackColor, extraClass, lightOverride) {
    if (!host) return null;
    const existing = host.querySelector(':scope > .ag-bp-badge');
    if (!badge || !badge.text) {
      if (existing) existing.remove();
      return null;
    }
    const baseColor = badge.color || fallbackColor || '#4a90e2';
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const theme = light ? 'L' : 'D';
    const sig = `${badge.text}|${baseColor}|${theme}`;
    if (existing && existing.getAttribute('data-ag-badge-sig') === sig) {
      return existing;
    }
    const vis = computeBadgeVisuals(baseColor, light);
    const pill = existing || document.createElement('span');
    pill.className = extraClass ? `ag-bp-badge ${extraClass}` : 'ag-bp-badge';
    pill.setAttribute('data-ag-badge-sig', sig);
    pill.textContent = badge.text;
    pill.title = badge.text;
    pill.style.setProperty('--ag-badge-bg', vis.bg);
    pill.style.setProperty('--ag-badge-border', vis.border);
    pill.style.setProperty('--ag-badge-fg', vis.fg);
    if (!existing) {
      host.appendChild(pill);
    }
    return pill;
  }

  function syncProjectAlias(headerBtn, origLabel, alias) {
    if (!headerBtn) return { nativeSpan: null, aliasEl: null };
    const nativeSpan =
      headerBtn.querySelector('[data-ag-native-label="true"]') ||
      headerBtn.querySelector('.truncate:not(.ag-bp-alias)');
    if (!nativeSpan || !nativeSpan.parentElement) return { nativeSpan: null, aliasEl: null };
    const parent = nativeSpan.parentElement;
    const existingAlias = parent.querySelector(':scope > .ag-bp-alias');

    if (!alias || alias === origLabel) {
      if (nativeSpan.hasAttribute('data-ag-native-label')) {
        nativeSpan.removeAttribute('data-ag-native-label');
      }
      if (existingAlias) existingAlias.remove();
      if (headerBtn.getAttribute('data-ag-managed-title') === 'true') {
        headerBtn.removeAttribute('title');
        headerBtn.removeAttribute('data-ag-managed-title');
      }
      return { nativeSpan, aliasEl: null };
    }

    if (nativeSpan.getAttribute('data-ag-native-label') !== 'true') {
      nativeSpan.setAttribute('data-ag-native-label', 'true');
    }
    if (headerBtn.getAttribute('title') !== origLabel) {
      headerBtn.setAttribute('title', origLabel);
      headerBtn.setAttribute('data-ag-managed-title', 'true');
    }
    if (existingAlias) {
      if (existingAlias.textContent !== alias) existingAlias.textContent = alias;
      if (existingAlias.title !== origLabel) existingAlias.title = origLabel;
      return { nativeSpan, aliasEl: existingAlias };
    }
    const aliasEl = document.createElement('span');
    aliasEl.className = 'ag-bp-alias truncate';
    aliasEl.setAttribute('data-ag-alias', 'true');
    aliasEl.textContent = alias;
    aliasEl.title = origLabel;
    nativeSpan.insertAdjacentElement('afterend', aliasEl);
    return { nativeSpan, aliasEl };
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

  function applyStyleToChatRow(row, lightOverride) {
    const id = row.getAttribute('data-cascade-id');
    if (!id) return false;
    const entry = state.chats[id] || null;
    const prevSig = chatRowFullSigCache.get(row);

    // O(1) zero-querySelector fast path for untouched unstyled chat rows
    if (!entry) {
      if (prevSig === '' && !row.hasAttribute('data-ag-color') && !row.hasAttribute('data-ag-icon')) {
        return false;
      }
      const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
      applyColorVars(row, null, undefined, light);
      const cachedNodes = chatRowNodesCache.get(row);
      if (cachedNodes) {
        if (cachedNodes.iconWrap && cachedNodes.iconWrap.isConnected) cachedNodes.iconWrap.remove();
        if (cachedNodes.badgeEl && cachedNodes.badgeEl.isConnected) cachedNodes.badgeEl.remove();
        chatRowNodesCache.delete(row);
      } else if (prevSig !== undefined || row.hasAttribute('data-ag-icon')) {
        const titleLine = findChatTitleLine(row);
        if (titleLine) {
          syncCustomIconHost(titleLine, null, 15, 'ag-bp-chat-icon', false);
          syncBadge(titleLine, null, null, 'ag-bp-chat-badge', light);
        }
      }
      if (row.hasAttribute('data-ag-icon')) row.removeAttribute('data-ag-icon');
      chatRowFullSigCache.set(row, '');
      return false;
    }

    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const theme = light ? 'L' : 'D';
    const iconId = entry.icon || null;
    const badge = entry.badge || null;
    const fullSig = `${id}|${entry.color || ''}|${entry.fill || 'medium'}|${iconId || ''}|${iconId ? iconIndexVersion : 0}|${badge?.text || ''}|${badge?.color || ''}|${theme}`;

    const cachedNodes = chatRowNodesCache.get(row);
    if (
      prevSig === fullSig &&
      (row.getAttribute('data-ag-color') || '') === (entry.color || '') &&
      (!iconId || !cachedNodes?.iconResolved || (cachedNodes.iconWrap && cachedNodes.iconWrap.isConnected)) &&
      (!badge?.text || (cachedNodes?.badgeEl && cachedNodes.badgeEl.isConnected))
    ) {
      return true;
    }

    applyColorVars(row, entry.color || null, entry.fill, light);

    let iconWrap = null;
    let badgeEl = null;
    const titleLine = findChatTitleLine(row);
    if (titleLine) {
      iconWrap = syncCustomIconHost(titleLine, iconId, 15, 'ag-bp-chat-icon', false);
      if (iconWrap) {
        if (row.getAttribute('data-ag-icon') !== iconId) row.setAttribute('data-ag-icon', iconId);
      } else if (row.hasAttribute('data-ag-icon')) {
        row.removeAttribute('data-ag-icon');
      }
      badgeEl = syncBadge(titleLine, badge, entry.color || null, 'ag-bp-chat-badge', light);
    } else if (!iconId && row.hasAttribute('data-ag-icon')) {
      row.removeAttribute('data-ag-icon');
    }
    chatRowFullSigCache.set(row, fullSig);
    chatRowNodesCache.set(row, { iconWrap, badgeEl, iconResolved: Boolean(iconWrap) });
    return true;
  }

  // --- Paint Project Folders ---
  function applyStyleToProjectContainer(container, lightOverride, projIndex) {
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const theme = light ? 'L' : 'D';

    // O(1) zero-querySelector fast path for untouched project headers (recovers from React recycling & wipes)
    const cached = projectContainerCache.get(container);
    if (cached && cached.headerBtn.isConnected && container.contains(cached.headerBtn)) {
      const labelUnchanged = cached.hasLabelAttr
        ? (cached.headerBtn.getAttribute('data-project-label') || '').trim() === cached.info.label
        : Boolean(cached.nativeLabelSpan && cached.nativeLabelSpan.isConnected && cached.nativeLabelSpan.textContent.trim() === cached.info.label);
      const idSourceUnchanged = cached.addLink
        ? cached.addLink.isConnected && (cached.addLink.getAttribute('href') || '') === cached.href
        : cached.dropHolder
          ? cached.dropHolder.isConnected && (cached.dropHolder.getAttribute('data-sidebar-section-drop-id') || null) === cached.dropId
          : false;
      if (labelUnchanged && idSourceUnchanged) {
        const entry = getEntry('project', cached.info.id, cached.info.label, projIndex);
        const iconId = entry?.icon || null;
        const alias = entry?.alias || '';
        const wantAlias = Boolean(alias && alias !== cached.info.label);
        const badge = entry?.badge || null;
        const fullSig = `${cached.info.id}|${cached.info.label}|${entry?.color || ''}|${entry?.fill || 'medium'}|${iconId || ''}|${iconId ? iconIndexVersion : 0}|${alias}|${badge?.text || ''}|${badge?.color || ''}|${theme}`;
        if (
          cached.fullSig === fullSig &&
          (cached.headerBtn.getAttribute('data-ag-color') || '') === (entry?.color || '') &&
          container.hasAttribute('data-ag-project-colored') === Boolean(entry?.color) &&
          (!iconId || !cached.iconResolved || (cached.iconWrap?.isConnected && cached.iconSlot?.getAttribute('data-ag-hide-native-icon') === 'true')) &&
          (!wantAlias || (cached.aliasEl?.isConnected && cached.nativeLabelSpan?.getAttribute('data-ag-native-label') === 'true')) &&
          (!badge?.text || cached.badgeEl?.isConnected)
        ) {
          return cached.info;
        }
      }
    }

    const info = resolveProjectFromContainer(container);
    if (!info) return null;
    const { id, label, headerBtn } = info;
    if (id.startsWith('id:') && label) {
      projectIdToLabel.set(id.slice(3), label);
    }
    const entry = getEntry('project', id, label, projIndex);

    applyColorVars(headerBtn, entry?.color || null, entry?.fill, light);

    const cSig = entry?.color ? `${entry.color}|${entry.fill || 'medium'}|${theme}` : '';
    const hasAttr = container.hasAttribute('data-ag-project-colored');
    if (containerSigCache.get(container) !== cSig || hasAttr !== Boolean(entry?.color)) {
      containerSigCache.set(container, cSig);
      if (entry?.color) {
        container.setAttribute('data-ag-project-colored', entry.fill || 'medium');
        const tokens = computePaletteTokens(entry.color, entry.fill, light);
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
    }

    const iconOuter = headerBtn.querySelector('[data-testid="project-header-icon"]');
    const iconSlot = iconOuter?.querySelector(':scope > span') || iconOuter;
    const iconId = entry?.icon || null;
    let iconWrap = null;
    if (iconSlot) {
      iconWrap = syncCustomIconHost(iconSlot, iconId, 16, 'ag-bp-project-icon', true);
      if (iconWrap) {
        if (headerBtn.getAttribute('data-ag-icon') !== iconId) headerBtn.setAttribute('data-ag-icon', iconId);
      } else if (headerBtn.hasAttribute('data-ag-icon')) {
        headerBtn.removeAttribute('data-ag-icon');
      }
    } else if (!iconId && headerBtn.hasAttribute('data-ag-icon')) {
      headerBtn.removeAttribute('data-ag-icon');
    }

    // React-safe project alias + status badge
    const { nativeSpan, aliasEl } = syncProjectAlias(headerBtn, label, entry?.alias || null);
    const titleHost = headerBtn.querySelector(':scope > span') || headerBtn;
    const badgeEl = syncBadge(titleHost, entry?.badge || null, entry?.color || null, 'ag-bp-project-badge', light);

    const alias = entry?.alias || '';
    const badge = entry?.badge || null;
    const fullSig = `${id}|${label}|${entry?.color || ''}|${entry?.fill || 'medium'}|${iconId || ''}|${iconId ? iconIndexVersion : 0}|${alias}|${badge?.text || ''}|${badge?.color || ''}|${theme}`;
    projectContainerCache.set(container, {
      info,
      headerBtn,
      addLink: info._addLink,
      href: info._href,
      dropHolder: info._dropHolder,
      dropId: info._dropId,
      hasLabelAttr: info._hasLabelAttr,
      nativeLabelSpan: nativeSpan,
      iconSlot,
      iconWrap,
      iconResolved: Boolean(iconWrap),
      aliasEl,
      badgeEl,
      fullSig,
    });
    return info;
  }

  // Sync pinned conversation project subtitle glyphs ([data-project-glyph]) with project styles
  function paintProjectSubtitles(lightOverride, projIndex) {
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const theme = light ? 'L' : 'D';
    const idx = projIndex || getProjectIndex(light);
    if (!idx.hasStyledProjects && !hasActiveSubtitles) {
      return;
    }
    const byLabel = idx.byLabel;

    const glyphs = document.querySelectorAll('[data-project-glyph]');
    let anyStyled = false;
    for (let i = 0; i < glyphs.length; i++) {
      const glyph = glyphs[i];
      const host = glyph.parentElement;
      if (!host) continue;
      const labelSpan = glyph.nextElementSibling;
      const projLabel = labelSpan ? labelSpan.textContent.trim() : '';
      const cachedSub = subtitleFullCache.get(glyph);
      let folderHolder;
      let nullAnchor = null;
      if (cachedSub && cachedSub.host === host) {
        if (
          cachedSub.folderHolder &&
          cachedSub.folderHolder.isConnected &&
          cachedSub.folderHolder.contains(glyph) &&
          cachedSub.folderHolder.hasAttribute('data-sidebar-row-folder-id')
        ) {
          folderHolder = cachedSub.folderHolder;
        } else if (
          cachedSub.folderHolder === null &&
          cachedSub.nullAnchor &&
          cachedSub.nullAnchor.isConnected
        ) {
          // Walk the short glyph -> nullAnchor ([data-index]) chain without closest():
          // verifies ancestry and catches dynamic attribute additions on intermediate wrappers
          let cur = glyph;
          let foundHolder = null;
          let reachedAnchor = false;
          while (cur) {
            if (cur.hasAttribute('data-sidebar-row-folder-id')) {
              foundHolder = cur;
              break;
            }
            if (cur === cachedSub.nullAnchor) {
              reachedAnchor = true;
              break;
            }
            cur = cur.parentElement;
          }
          if (foundHolder) {
            folderHolder = foundHolder;
          } else if (reachedAnchor) {
            folderHolder = null;
            nullAnchor = cachedSub.nullAnchor;
          } else {
            folderHolder = glyph.closest('[data-sidebar-row-folder-id]');
            if (!folderHolder) nullAnchor = glyph.closest('[data-index]');
          }
        } else {
          folderHolder = glyph.closest('[data-sidebar-row-folder-id]');
          if (!folderHolder) nullAnchor = glyph.closest('[data-index]');
        }
      } else {
        folderHolder = glyph.closest('[data-sidebar-row-folder-id]');
        if (!folderHolder) nullAnchor = glyph.closest('[data-index]');
      }
      const folderId = folderHolder?.getAttribute('data-sidebar-row-folder-id') || '';
      const entry =
        (folderId && state.projects?.['id:' + folderId]) ||
        (projLabel ? byLabel.get(projLabel) : null) ||
        null;

      if (entry) anyStyled = true;

      const iconId = entry?.icon || null;
      const alias = entry?.alias || '';
      const wantAlias = Boolean(labelSpan && alias && alias !== projLabel);
      const fullSig = entry
        ? `${folderId}|${projLabel}|${entry.color || ''}|${entry.fill || 'medium'}|${iconId || ''}|${iconId ? iconIndexVersion : 0}|${alias}|${theme}`
        : '';

      if (
        cachedSub &&
        cachedSub.host === host &&
        cachedSub.labelSpan === labelSpan &&
        cachedSub.fullSig === fullSig &&
        host.hasAttribute('data-ag-sub-colored') === Boolean(entry?.color) &&
        (!iconId || !cachedSub.iconResolved || (cachedSub.iconWrap?.isConnected && host.getAttribute('data-ag-hide-project-glyph') === 'true')) &&
        (!wantAlias || (cachedSub.subAlias?.isConnected && labelSpan.getAttribute('data-ag-native-label') === 'true')) &&
        (entry || (!host.hasAttribute('data-ag-hide-project-glyph') && (!labelSpan || !labelSpan.hasAttribute('data-ag-native-label'))))
      ) {
        if (cachedSub.folderHolder !== folderHolder || cachedSub.nullAnchor !== nullAnchor) {
          cachedSub.folderHolder = folderHolder;
          cachedSub.nullAnchor = nullAnchor;
        }
        continue;
      }

      const sSig = entry?.color ? `${entry.color}|${entry.fill || 'medium'}|${theme}` : '';
      const hasSubAttr = host.hasAttribute('data-ag-sub-colored');
      if (subtitleSigCache.get(host) !== sSig || hasSubAttr !== Boolean(entry?.color)) {
        subtitleSigCache.set(host, sSig);
        if (entry?.color) {
          const tokens = computePaletteTokens(entry.color, entry.fill, light);
          if (tokens) {
            host.style.setProperty('--ag-sub-accent', tokens.accent);
            host.setAttribute('data-ag-sub-colored', 'true');
          }
        } else {
          host.removeAttribute('data-ag-sub-colored');
          host.style.removeProperty('--ag-sub-accent');
        }
      }

      // Use 'glyph' mode so only [data-project-glyph] is hidden, preserving sibling worktree SVG icons
      const iconWrap = syncCustomIconHost(host, iconId, 13, 'ag-bp-subtitle-icon', 'glyph');

      // Sync alias into pinned conversation project subtitle too (React-safe)
      let subAlias = null;
      if (labelSpan) {
        const existingSubAlias = host.querySelector(':scope > .ag-bp-sub-alias');
        if (wantAlias) {
          if (labelSpan.getAttribute('data-ag-native-label') !== 'true') {
            labelSpan.setAttribute('data-ag-native-label', 'true');
          }
          if (existingSubAlias) {
            if (existingSubAlias.textContent !== alias) existingSubAlias.textContent = alias;
            if (existingSubAlias.title !== projLabel) existingSubAlias.title = projLabel;
            subAlias = existingSubAlias;
          } else {
            const el = document.createElement('span');
            el.className = 'ag-bp-alias ag-bp-sub-alias truncate';
            el.textContent = alias;
            el.title = projLabel;
            labelSpan.insertAdjacentElement('afterend', el);
            subAlias = el;
          }
        } else {
          if (labelSpan.hasAttribute('data-ag-native-label')) {
            labelSpan.removeAttribute('data-ag-native-label');
          }
          if (existingSubAlias) existingSubAlias.remove();
        }
      }
      subtitleFullCache.set(glyph, {
        host,
        labelSpan,
        folderHolder,
        nullAnchor,
        fullSig,
        iconWrap,
        iconResolved: Boolean(iconWrap),
        subAlias,
      });
    }
    hasActiveSubtitles = anyStyled;
  }

  // --- Visual Link: Colored Vertical Indent-Guide Stripe for Expanded Project Chats ---
  function clearGuideOnItem(el) {
    if (guideSigCache.get(el) === '' && !el.hasAttribute('data-ag-guide')) return;
    guideSigCache.set(el, '');
    el.removeAttribute('data-ag-guide');
    el.removeAttribute('data-ag-guide-start');
    el.removeAttribute('data-ag-guide-end');
    el.style.removeProperty('--ag-guide-color');
  }

  function applyGuideToItem(el, accentColor, isStart, isEnd) {
    const sig = `${accentColor}|${isStart ? 1 : 0}|${isEnd ? 1 : 0}`;
    if (guideSigCache.get(el) === sig && el.getAttribute('data-ag-guide') === 'true') {
      return;
    }
    guideSigCache.set(el, sig);
    el.setAttribute('data-ag-guide', 'true');
    if (isStart) el.setAttribute('data-ag-guide-start', 'true');
    else el.removeAttribute('data-ag-guide-start');
    if (isEnd) el.setAttribute('data-ag-guide-end', 'true');
    else el.removeAttribute('data-ag-guide-end');
    el.style.setProperty('--ag-guide-color', accentColor);
  }

  function paintProjectGuides(lightOverride, projIndex, resolvedContainerMap, indexItemToProjContainer) {
    const enabled = state.settings?.projectGuides !== false;
    const light = typeof lightOverride === 'boolean' ? lightOverride : isLightTheme();
    const idx = projIndex || getProjectIndex(light);

    if (!enabled || !idx.hasColoredProjects) {
      if (hasActiveGuides) {
        document.querySelectorAll('[data-ag-guide="true"]').forEach(clearGuideOnItem);
        hasActiveGuides = false;
      }
      return;
    }

    const lists = document.querySelectorAll(SIDEBAR_LIST_SELECTOR);
    if (lists.length === 0) return;

    const { accentByProjectId, accentByLabel } = idx;
    const resolveAccentForRawId = (rawId, fallbackLabel) => {
      if (rawId) {
        const direct = accentByProjectId.get(rawId);
        if (direct) return direct;
        const cachedLabel = projectIdToLabel.get(rawId);
        if (cachedLabel && accentByLabel.has(cachedLabel)) {
          return accentByLabel.get(cachedLabel);
        }
      }
      if (fallbackLabel && accentByLabel.has(fallbackLabel)) {
        return accentByLabel.get(fallbackLabel);
      }
      return null;
    };

    let anyApplied = false;

    for (let li = 0; li < lists.length; li++) {
      const listEl = lists[li];
      const inner = listEl.firstElementChild;
      if (!inner) continue;

      // Single pass over direct children to collect [data-index] items and detect order
      const children = inner.children;
      const indexed = [];
      let isSorted = true;
      let prevIdx = -Infinity;
      for (let ci = 0; ci < children.length; ci++) {
        const child = children[ci];
        const rawIdx = child.getAttribute('data-index');
        if (rawIdx === null) continue;
        const numIdx = Number(rawIdx) || 0;
        if (numIdx < prevIdx) isSorted = false;
        prevIdx = numIdx;
        indexed.push({ el: child, idx: numIdx });
      }
      if (indexed.length === 0) continue;
      if (!isSorted) {
        indexed.sort((a, b) => a.idx - b.idx);
      }

      // Map each rendered item to its project accent (or null)
      let currentProjectAccent = null;
      let currentProjectId = null;
      const assignments = new Array(indexed.length).fill(null);

      for (let i = 0; i < indexed.length; i++) {
        const item = indexed[i].el;

        // Fast path: in Antigravity's sidebar, data-sidebar-section-id is exclusively set on chat rows
        const secId = item.getAttribute('data-sidebar-section-id');
        if (secId) {
          // Pinned chats nested under an expanded pinned project carry data-sidebar-row-folder-id
          if (secId === 'pinned') {
            const folderId = item.getAttribute('data-sidebar-row-folder-id');
            if (folderId) {
              const accent = resolveAccentForRawId(folderId, null) || (folderId === currentProjectId ? currentProjectAccent : null);
              currentProjectId = folderId;
              currentProjectAccent = accent;
              if (accent) {
                assignments[i] = { groupKey: folderId, accent };
              }
            } else {
              currentProjectAccent = null;
              currentProjectId = null;
            }
          } else if (NON_PROJECT_SECTIONS.has(secId) || secId.startsWith('convgroup:') || secId.startsWith('location-')) {
            currentProjectAccent = null;
            currentProjectId = null;
          } else {
            const accent = resolveAccentForRawId(secId, null) || (secId === currentProjectId ? currentProjectAccent : null);
            currentProjectId = secId;
            currentProjectAccent = accent;
            if (accent) {
              assignments[i] = { groupKey: secId, accent };
            }
          }
          continue;
        }

        const projContainer = indexItemToProjContainer
          ? indexItemToProjContainer.get(item) || null
          : item.querySelector(PROJECT_CONTAINER_SELECTOR);
        if (projContainer) {
          const collapsed = item.getAttribute('data-sidebar-section-collapsed') === 'true';
          if (collapsed) {
            currentProjectAccent = null;
            currentProjectId = null;
          } else {
            const dropId = item.getAttribute('data-sidebar-section-drop-id');
            const info = resolvedContainerMap?.get(projContainer) || resolveProjectFromContainer(projContainer);
            const rawId = dropId || (info?.id?.startsWith('id:') ? info.id.slice(3) : null);
            if (rawId && info?.label) {
              projectIdToLabel.set(rawId, info.label);
            }
            const accent = resolveAccentForRawId(rawId, info?.label);
            currentProjectId = rawId || info?.id || null;
            currentProjectAccent = accent;
          }
          continue;
        }

        if (item.querySelector('[data-testid="section-header"]')) {
          currentProjectAccent = null;
          currentProjectId = null;
          continue;
        }

        // Trailing show-more / empty-placeholder rows inside an expanded project
        const dropId = item.getAttribute('data-sidebar-section-drop-id');
        const isIndentedChild =
          item.classList.contains('pl-5') ||
          Boolean(item.querySelector('.pl-\\[22px\\], .pl-\\[30px\\]')) ||
          (dropId && dropId === currentProjectId);
        if (isIndentedChild && currentProjectAccent && currentProjectId) {
          assignments[i] = { groupKey: currentProjectId, accent: currentProjectAccent };
        } else {
          currentProjectAccent = null;
          currentProjectId = null;
        }
      }

      for (let i = 0; i < indexed.length; i++) {
        const assign = assignments[i];
        const el = indexed[i].el;
        if (!assign) {
          clearGuideOnItem(el);
          continue;
        }
        anyApplied = true;
        const prev = i > 0 ? assignments[i - 1] : null;
        const next = i + 1 < indexed.length ? assignments[i + 1] : null;
        const isStart = !prev || prev.groupKey !== assign.groupKey;
        const isEnd = !next || next.groupKey !== assign.groupKey;
        applyGuideToItem(el, assign.accent, isStart, isEnd);
      }
    }
    hasActiveGuides = anyApplied;
  }

  function paintEverything() {
    const light = isLightTheme();
    const projIndex = getProjectIndex(light);

    if (projIndex.hasStyledChats || hasActiveStyledChats) {
      const chatRows = document.querySelectorAll(CHAT_ROW_SELECTOR);
      let anyStyledChat = false;
      for (let i = 0; i < chatRows.length; i++) {
        if (applyStyleToChatRow(chatRows[i], light)) {
          anyStyledChat = true;
        }
      }
      hasActiveStyledChats = anyStyledChat;
    }

    const projContainers = document.querySelectorAll(PROJECT_CONTAINER_SELECTOR);
    const guidesNeeded = state.settings?.projectGuides !== false && projIndex.hasColoredProjects;
    const resolvedContainerMap = guidesNeeded && projContainers.length > 0 ? new Map() : null;
    const indexItemToProjContainer = guidesNeeded ? new Map() : undefined;
    for (let i = 0; i < projContainers.length; i++) {
      const container = projContainers[i];
      const info = applyStyleToProjectContainer(container, light, projIndex);
      if (guidesNeeded) {
        if (info && resolvedContainerMap) resolvedContainerMap.set(container, info);
        const indexItem = container.closest('[data-index]');
        if (indexItem) indexItemToProjContainer.set(indexItem, container);
      }
    }
    paintProjectSubtitles(light, projIndex);
    paintProjectGuides(light, projIndex, resolvedContainerMap, indexItemToProjContainer);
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
        const iconMeta = activeIcon ? resolveIconMeta(activeIcon) : null;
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
        const iconMeta = activeIcon ? resolveIconMeta(activeIcon) : null;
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
      scheduleOpenStudio(curTarget, 'color');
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
      scheduleOpenStudio(curTarget, 'color');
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
      scheduleOpenStudio(curTarget, 'icon');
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

  function scheduleOpenStudio(target, tab) {
    if (disposed) return;
    const tid = setTimeout(() => {
      pendingStudioOpenTimers.delete(tid);
      if (disposed) return;
      openStudio(target, tab);
    }, 20);
    pendingStudioOpenTimers.add(tid);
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
    if (disposed || !target || !target.id) return;
    closeStudio();

    const kind = target.kind === 'project' ? 'project' : 'chat';
    const id = target.id;
    const label = target.label || (kind === 'project' ? STRINGS.projectKind : STRINGS.chatKind);

    let currentTab = initialTab === 'icon' ? 'icon' : initialTab === 'meta' ? 'meta' : 'color';
    let searchQuery = '';
    let searchDebounceTimer = null;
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
    const previewTextWrap = document.createElement('span');
    previewTextWrap.className = 'ag-bp-preview-text-wrap';
    const previewText = document.createElement('span');
    previewText.className = 'ag-bp-preview-text';
    previewText.textContent = label;
    previewTextWrap.appendChild(previewText);
    const previewHexBadge = document.createElement('span');
    previewHexBadge.className = 'ag-bp-preview-hex';
    previewRow.appendChild(previewIconWrap);
    previewRow.appendChild(previewTextWrap);
    previewRow.appendChild(previewHexBadge);
    previewBar.appendChild(previewRow);
    panel.appendChild(previewBar);

    // Tabs (Color | Icons | Badge & Alias)
    const tabsRow = document.createElement('div');
    tabsRow.className = 'ag-bp-tabs';

    const colorTabBtn = document.createElement('button');
    colorTabBtn.type = 'button';
    colorTabBtn.className = 'ag-bp-tab';
    colorTabBtn.textContent = STRINGS.colorTab;

    const iconTabBtn = document.createElement('button');
    iconTabBtn.type = 'button';
    iconTabBtn.className = 'ag-bp-tab';
    iconTabBtn.textContent = `${STRINGS.iconTab} (${allIcons.length})`;

    const metaTabBtn = document.createElement('button');
    metaTabBtn.type = 'button';
    metaTabBtn.className = 'ag-bp-tab';
    metaTabBtn.textContent = kind === 'project' ? STRINGS.metaTabProject : STRINGS.metaTabChat;

    tabsRow.appendChild(colorTabBtn);
    tabsRow.appendChild(iconTabBtn);
    tabsRow.appendChild(metaTabBtn);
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

    // Top row: search bar + quick actions (Upload SVG/PNG + Auto-detect for projects)
    const iconTopRow = document.createElement('div');
    iconTopRow.className = 'ag-bp-icon-top-row';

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
      if (searchDebounceTimer) {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = null;
      }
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
    iconTopRow.appendChild(searchWrap);

    const iconActionBtns = document.createElement('div');
    iconActionBtns.className = 'ag-bp-icon-tools';

    // Hidden file input fallback for uploading SVG/PNG when native dialog isn't available
    const fileInputFallback = document.createElement('input');
    fileInputFallback.type = 'file';
    fileInputFallback.accept = '.svg,.png,.webp,.ico';
    fileInputFallback.hidden = true;

    const uploadIconBtn = document.createElement('button');
    uploadIconBtn.type = 'button';
    uploadIconBtn.className = 'ag-bp-tool-btn';
    uploadIconBtn.textContent = `+ ${STRINGS.uploadIconBtn}`;
    iconActionBtns.appendChild(uploadIconBtn);

    let autoDetectBtn = null;
    if (kind === 'project') {
      autoDetectBtn = document.createElement('button');
      autoDetectBtn.type = 'button';
      autoDetectBtn.className = 'ag-bp-tool-btn ag-bp-tool-btn-accent';
      autoDetectBtn.textContent = `✨ ${STRINGS.autoDetectBtn}`;
      iconActionBtns.appendChild(autoDetectBtn);
    }

    iconTopRow.appendChild(iconActionBtns);
    iconPane.appendChild(iconTopRow);
    iconPane.appendChild(fileInputFallback);

    // Inline Auto-Detect Suggestions Strip (hidden until triggered)
    const detectBar = document.createElement('div');
    detectBar.className = 'ag-bp-detect-bar';
    detectBar.hidden = true;
    iconPane.appendChild(detectBar);

    // Inline Custom Emoji Input Strip (shown when Emoji category is active)
    const emojiBar = document.createElement('div');
    emojiBar.className = 'ag-bp-emoji-bar';
    emojiBar.hidden = true;
    const emojiInput = document.createElement('input');
    emojiInput.type = 'text';
    emojiInput.className = 'ag-bp-hex-input ag-bp-emoji-input';
    emojiInput.maxLength = 24;
    emojiInput.placeholder = STRINGS.emojiInputPlaceholder;
    const emojiApplyBtn = document.createElement('button');
    emojiApplyBtn.type = 'button';
    emojiApplyBtn.className = 'ag-bp-secondary-btn';
    emojiApplyBtn.textContent = STRINGS.applyBtn;
    const applyCustomEmoji = () => {
      const em = sanitizeEmojiValue(emojiInput.value);
      if (!em) {
        if (emojiInput.value.trim()) {
          iconStatus.textContent = STRINGS.invalidEmoji;
        }
        return;
      }
      setEntryPatch(kind, id, { icon: `emoji:${em}` }, label, true);
      emojiInput.value = '';
      refreshAllUI();
    };
    emojiApplyBtn.addEventListener('click', applyCustomEmoji);
    emojiInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomEmoji();
      }
    });
    emojiBar.appendChild(emojiInput);
    emojiBar.appendChild(emojiApplyBtn);
    iconPane.appendChild(emojiBar);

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

    // === META TAB DOM (Alias + Status Badge + Project Indent Guide Toggle) ===
    const metaPane = document.createElement('div');
    metaPane.className = 'ag-bp-meta-pane';

    let aliasInput = null;
    let clearAliasBtn = null;
    if (kind === 'project') {
      const aliasSection = document.createElement('div');
      aliasSection.className = 'ag-bp-sub-section';
      const aliasLabel = document.createElement('div');
      aliasLabel.className = 'ag-bp-sub-label';
      aliasLabel.textContent = STRINGS.aliasLabel;

      const aliasRow = document.createElement('div');
      aliasRow.className = 'ag-bp-hex-row';
      aliasInput = document.createElement('input');
      aliasInput.type = 'text';
      aliasInput.className = 'ag-bp-hex-input ag-bp-text-input';
      aliasInput.maxLength = 80;
      aliasInput.placeholder = label || STRINGS.aliasPlaceholder;
      aliasInput.value = existing?.alias || '';

      clearAliasBtn = document.createElement('button');
      clearAliasBtn.type = 'button';
      clearAliasBtn.className = 'ag-bp-secondary-btn';
      clearAliasBtn.textContent = STRINGS.clearAlias;

      aliasInput.addEventListener('input', () => {
        setEntryPatch(kind, id, { alias: aliasInput.value }, label, false, true);
        clearAliasBtn.disabled = !aliasInput.value.trim();
        refreshPreviewAndBadges();
      });
      aliasInput.addEventListener('blur', () => {
        if (saveTimer) scheduleSave(true);
      });
      clearAliasBtn.addEventListener('click', () => {
        aliasInput.value = '';
        setEntryPatch(kind, id, { alias: '' }, label, true);
        refreshAllUI();
      });

      const aliasHint = document.createElement('div');
      aliasHint.className = 'ag-bp-meta-hint';
      aliasHint.textContent = `${STRINGS.aliasOriginalPrefix} ${label}`;

      aliasRow.appendChild(aliasInput);
      aliasRow.appendChild(clearAliasBtn);
      aliasSection.appendChild(aliasLabel);
      aliasSection.appendChild(aliasRow);
      aliasSection.appendChild(aliasHint);
      metaPane.appendChild(aliasSection);
    }

    // Status Badge Section
    const badgeSection = document.createElement('div');
    badgeSection.className = 'ag-bp-sub-section';
    const badgeLabel = document.createElement('div');
    badgeLabel.className = 'ag-bp-sub-label';
    badgeLabel.textContent = STRINGS.badgeLabel;

    const badgePresetsRow = document.createElement('div');
    badgePresetsRow.className = 'ag-bp-badge-presets';

    const badgeInputRow = document.createElement('div');
    badgeInputRow.className = 'ag-bp-hex-row';
    const badgeTextInput = document.createElement('input');
    badgeTextInput.type = 'text';
    badgeTextInput.className = 'ag-bp-hex-input ag-bp-text-input';
    badgeTextInput.maxLength = 16;
    badgeTextInput.placeholder = STRINGS.badgePlaceholder;
    badgeTextInput.value = existing?.badge?.text || '';

    const clearBadgeBtn = document.createElement('button');
    clearBadgeBtn.type = 'button';
    clearBadgeBtn.className = 'ag-bp-secondary-btn';
    clearBadgeBtn.textContent = STRINGS.clearBadge;

    badgeInputRow.appendChild(badgeTextInput);
    badgeInputRow.appendChild(clearBadgeBtn);

    const badgeColorSub = document.createElement('div');
    badgeColorSub.className = 'ag-bp-sub-section';
    const badgeColorLabel = document.createElement('div');
    badgeColorLabel.className = 'ag-bp-sub-label';
    badgeColorLabel.textContent = STRINGS.badgeColorLabel;
    const badgeColorRow = document.createElement('div');
    badgeColorRow.className = 'ag-bp-swatch-grid';

    const applyBadgeState = (nextText, nextColor, immediate, deferPaint) => {
      const cleanText = String(nextText || '').trim().slice(0, 16);
      if (!cleanText) {
        setEntryPatch(kind, id, { badge: null }, label, immediate, deferPaint);
      } else {
        const badgeObj = { text: cleanText };
        const normCol = normalizeHex(nextColor);
        if (normCol) badgeObj.color = normCol;
        setEntryPatch(kind, id, { badge: badgeObj }, label, immediate, deferPaint);
      }
      refreshPreviewAndBadges();
      renderMetaWidgets();
    };

    badgeTextInput.addEventListener('input', () => {
      const cur = getEntry(kind, id, label);
      applyBadgeState(badgeTextInput.value, cur?.badge?.color || null, false, true);
    });
    badgeTextInput.addEventListener('blur', () => {
      if (saveTimer) scheduleSave(true);
    });
    clearBadgeBtn.addEventListener('click', () => {
      badgeTextInput.value = '';
      applyBadgeState('', null, true);
    });

    badgeSection.appendChild(badgeLabel);
    badgeSection.appendChild(badgePresetsRow);
    badgeSection.appendChild(badgeInputRow);
    badgeColorSub.appendChild(badgeColorLabel);
    badgeColorSub.appendChild(badgeColorRow);
    badgeSection.appendChild(badgeColorSub);
    metaPane.appendChild(badgeSection);

    // Project -> Chats Vertical Indent-Guide Setting Toggle (for projects)
    let guideToggleInput = null;
    if (kind === 'project') {
      const guideSection = document.createElement('div');
      guideSection.className = 'ag-bp-sub-section ag-bp-guide-section';
      const guideSecLabel = document.createElement('div');
      guideSecLabel.className = 'ag-bp-sub-label';
      guideSecLabel.textContent = STRINGS.guideSectionLabel;

      const guideRow = document.createElement('label');
      guideRow.className = 'ag-bp-toggle-row';
      const guideTextWrap = document.createElement('div');
      guideTextWrap.className = 'ag-bp-toggle-copy';
      const guideTitle = document.createElement('div');
      guideTitle.className = 'ag-bp-toggle-title';
      guideTitle.textContent = STRINGS.guideToggleTitle;
      const guideDesc = document.createElement('div');
      guideDesc.className = 'ag-bp-toggle-desc';
      guideDesc.textContent = STRINGS.guideToggleDesc;
      guideTextWrap.appendChild(guideTitle);
      guideTextWrap.appendChild(guideDesc);

      guideToggleInput = document.createElement('input');
      guideToggleInput.type = 'checkbox';
      guideToggleInput.className = 'ag-bp-toggle-input';
      guideToggleInput.checked = state.settings?.projectGuides !== false;
      guideToggleInput.addEventListener('change', () => {
        setSetting('projectGuides', guideToggleInput.checked);
      });

      const guideSwitch = document.createElement('span');
      guideSwitch.className = 'ag-bp-toggle-switch';

      guideRow.appendChild(guideTextWrap);
      guideRow.appendChild(guideToggleInput);
      guideRow.appendChild(guideSwitch);
      guideSection.appendChild(guideSecLabel);
      guideSection.appendChild(guideRow);
      metaPane.appendChild(guideSection);
    }

    body.appendChild(colorPane);
    body.appendChild(iconPane);
    body.appendChild(metaPane);

    // --- Custom Icon Upload & Auto-Detect Handlers ---
    async function handleImportedCustomIcon(res) {
      if (!res || res.error) {
        if (res?.error && panel.isConnected) iconStatus.textContent = res.error;
        return;
      }
      if (res.id) {
        await refreshCustomIcons();
        if (disposed || !panel.isConnected) return;
        setEntryPatch(kind, id, { icon: res.id }, label, true);
        selectedCategory = 'custom';
        iconTabBtn.textContent = `${STRINGS.iconTab} (${allIcons.length})`;
        refreshAllUI();
      }
    }

    uploadIconBtn.addEventListener('click', async () => {
      try {
        if (window.__agColorMod && typeof window.__agColorMod.pickCustomIcon === 'function') {
          const res = await window.__agColorMod.pickCustomIcon();
          if (disposed || !panel.isConnected) return;
          await handleImportedCustomIcon(res);
        } else if (window.__agColorMod && typeof window.__agColorMod.importCustomIcon === 'function') {
          fileInputFallback.value = '';
          fileInputFallback.click();
        } else if (panel.isConnected) {
          iconStatus.textContent = STRINGS.updatePreloadHint;
        }
      } catch (err) {
        console.warn('[AgBetterProjects] uploadIcon failed:', err);
        if (panel.isConnected) iconStatus.textContent = String(err?.message || err);
      }
    });

    fileInputFallback.addEventListener('change', async () => {
      const file = fileInputFallback.files && fileInputFallback.files[0];
      if (!file) return;
      if (file.size > 512 * 1024) {
        if (panel.isConnected) iconStatus.textContent = STRINGS.iconTooLarge;
        return;
      }
      try {
        const buf = await file.arrayBuffer();
        if (disposed || !panel.isConnected) return;
        const bytes = new Uint8Array(buf);
        let bin = '';
        const chunkSize = 8192;
        for (let i = 0; i < bytes.length; i += chunkSize) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        const dataBase64 = btoa(bin);
        if (window.__agColorMod && typeof window.__agColorMod.importCustomIcon === 'function') {
          const res = await window.__agColorMod.importCustomIcon({ name: file.name, dataBase64 });
          if (disposed || !panel.isConnected) return;
          await handleImportedCustomIcon(res);
        }
      } catch (err) {
        console.warn('[AgBetterProjects] importCustomIcon failed:', err);
        if (panel.isConnected) iconStatus.textContent = String(err?.message || err);
      }
    });

    let detectReqSeq = 0;
    async function runProjectAutoDetect(overrideDirPath) {
      const reqId = ++detectReqSeq;
      if (!window.__agColorMod || typeof window.__agColorMod.detectProjectIcon !== 'function') {
        detectBar.hidden = false;
        detectBar.textContent = '';
        const msg = document.createElement('span');
        msg.className = 'ag-bp-detect-msg';
        msg.textContent = STRINGS.updatePreloadHint;
        detectBar.appendChild(msg);
        clampPanelToViewport();
        return;
      }
      detectBar.hidden = false;
      detectBar.textContent = '';
      const loading = document.createElement('span');
      loading.className = 'ag-bp-detect-msg';
      loading.textContent = STRINGS.autoDetecting;
      detectBar.appendChild(loading);
      clampPanelToViewport();

      let result;
      try {
        const folderPaths = overrideDirPath ? [overrideDirPath] : extractProjectFolderPaths(id, label);
        result = await window.__agColorMod.detectProjectIcon({
          projectId: id,
          label,
          dirPath: overrideDirPath || undefined,
          folderPaths,
        });
      } catch (err) {
        console.warn('[AgBetterProjects] detectProjectIcon failed:', err);
        if (reqId !== detectReqSeq || disposed || !panel.isConnected) return;
        detectBar.textContent = '';
        const errMsg = document.createElement('span');
        errMsg.className = 'ag-bp-detect-msg';
        errMsg.textContent = String(err?.message || err);
        detectBar.appendChild(errMsg);
        clampPanelToViewport();
        return;
      }
      if (reqId !== detectReqSeq || disposed || !panel.isConnected) return;

      detectBar.textContent = '';
      const headerRow = document.createElement('div');
      headerRow.className = 'ag-bp-detect-header';
      const titleSpan = document.createElement('span');
      titleSpan.className = 'ag-bp-detect-title';
      titleSpan.textContent = result?.dirPath
        ? `${STRINGS.autoDetectTitle} · ${result.dirPath.split(/[\\/]/).filter(Boolean).pop() || ''}`
        : STRINGS.autoDetectTitle;
      const headerActions = document.createElement('div');
      headerActions.className = 'ag-bp-detect-header-actions';
      if (result?.dirPath && window.__agColorMod && typeof window.__agColorMod.pickProjectFolder === 'function') {
        const changeFolderBtn = document.createElement('button');
        changeFolderBtn.type = 'button';
        changeFolderBtn.className = 'ag-bp-tool-btn ag-bp-detect-browse';
        changeFolderBtn.textContent = STRINGS.chooseFolderBtn;
        changeFolderBtn.addEventListener('click', async () => {
          try {
            const chosen = await window.__agColorMod.pickProjectFolder();
            if (disposed || !panel.isConnected) return;
            if (chosen) void runProjectAutoDetect(chosen);
          } catch (err) {
            console.warn('[AgBetterProjects] pickProjectFolder failed:', err);
          }
        });
        headerActions.appendChild(changeFolderBtn);
      }
      const closeDetect = document.createElement('button');
      closeDetect.type = 'button';
      closeDetect.className = 'ag-bp-detect-close';
      closeDetect.textContent = '×';
      closeDetect.addEventListener('click', () => {
        detectBar.hidden = true;
      });
      headerActions.appendChild(closeDetect);
      headerRow.appendChild(titleSpan);
      headerRow.appendChild(headerActions);
      detectBar.appendChild(headerRow);

      const suggestions = Array.isArray(result?.suggestions) ? result.suggestions : [];
      if (suggestions.length === 0) {
        const emptyRow = document.createElement('div');
        emptyRow.className = 'ag-bp-detect-empty';
        const msg = document.createElement('span');
        msg.textContent = result?.dirPath ? STRINGS.autoDetectEmpty : STRINGS.autoDetectNotFound;
        emptyRow.appendChild(msg);
        if (window.__agColorMod && typeof window.__agColorMod.pickProjectFolder === 'function') {
          const browseBtn = document.createElement('button');
          browseBtn.type = 'button';
          browseBtn.className = 'ag-bp-tool-btn';
          browseBtn.textContent = STRINGS.chooseFolderBtn;
          browseBtn.addEventListener('click', async () => {
            try {
              const chosen = await window.__agColorMod.pickProjectFolder();
              if (disposed || !panel.isConnected) return;
              if (chosen) void runProjectAutoDetect(chosen);
            } catch (err) {
              console.warn('[AgBetterProjects] pickProjectFolder failed:', err);
            }
          });
          emptyRow.appendChild(browseBtn);
        }
        detectBar.appendChild(emptyRow);
        clampPanelToViewport();
        return;
      }

      const chipsWrap = document.createElement('div');
      chipsWrap.className = 'ag-bp-detect-chips';
      for (const s of suggestions) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'ag-bp-detect-chip';
        chip.title = `${s.name} (${s.reason})`;

        const icWrap = document.createElement('span');
        icWrap.className = 'ag-bp-detect-chip-icon';
        if (s.kind === 'favicon' && s.previewSrc) {
          const img = document.createElement('img');
          img.src = s.previewSrc;
          img.width = 16;
          img.height = 16;
          img.alt = '';
          img.className = 'ag-bp-icon-img';
          icWrap.appendChild(img);
        } else if (s.iconId) {
          const meta = resolveIconMeta(s.iconId);
          const node = createIconNode(meta, 16, '');
          if (node) icWrap.appendChild(node);
        }
        const nameSpan = document.createElement('span');
        nameSpan.className = 'ag-bp-detect-chip-name';
        nameSpan.textContent = s.name;
        const reasonSpan = document.createElement('span');
        reasonSpan.className = 'ag-bp-detect-chip-reason';
        reasonSpan.textContent = s.reason;

        chip.appendChild(icWrap);
        chip.appendChild(nameSpan);
        chip.appendChild(reasonSpan);

        chip.addEventListener('click', async () => {
          try {
            if (s.kind === 'favicon' && s.filePath && window.__agColorMod?.importCustomIcon) {
              const imported = await window.__agColorMod.importCustomIcon({ filePath: s.filePath });
              if (disposed || !panel.isConnected) return;
              await handleImportedCustomIcon(imported);
            } else if (s.iconId) {
              setEntryPatch(kind, id, { icon: s.iconId }, label, true);
              refreshAllUI();
            }
          } catch (err) {
            console.warn('[AgBetterProjects] apply auto-detected icon failed:', err);
            if (panel.isConnected) iconStatus.textContent = String(err?.message || err);
          }
        });
        chipsWrap.appendChild(chip);
      }
      detectBar.appendChild(chipsWrap);
      clampPanelToViewport();
    }

    if (autoDetectBtn) {
      autoDetectBtn.addEventListener('click', () => {
        void runProjectAutoDetect(null);
      });
    }

    // --- Interactive Color Picker Logic ---
    const studioRafIds = new Set();
    function scheduleStudioRaf(fn) {
      let idRef = 0;
      idRef = requestAnimationFrame(() => {
        studioRafIds.delete(idRef);
        if (panel.isConnected) fn();
      });
      studioRafIds.add(idRef);
      return idRef;
    }
    function cancelStudioRaf(idRef) {
      if (!idRef) return;
      cancelAnimationFrame(idRef);
      studioRafIds.delete(idRef);
    }

    let isColorDragging = false;
    const activeDragResetters = new Set();

    function syncHsvFromModelIfChanged() {
      if (isColorDragging) return;
      const entry = getEntry(kind, id, label);
      if (!entry?.color) return;
      const curRgb = hsvToRgb(curH, curS, curV);
      const curHex = rgbToHex(curRgb[0], curRgb[1], curRgb[2]);
      if (curHex !== entry.color) {
        const rgb = hexToRgb(entry.color);
        if (rgb) {
          [curH, curS, curV] = rgbToHsv(rgb[0], rgb[1], rgb[2]);
          syncColorWidgetsFromHsv(false, false, false);
        }
      }
    }

    function syncColorWidgetsFromHsv(applyToModel, recordRecent, immediateSave, deferPaint) {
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
        setEntryPatch(kind, id, { color: hex, recordRecent }, label, immediateSave, Boolean(deferPaint));
        refreshPreviewAndBadges();
      }
    }

    function selectHex(hex, immediate, deferPaint) {
      const norm = normalizeHex(hex);
      if (!norm) return;
      const rgb = hexToRgb(norm);
      if (!rgb) return;
      [curH, curS, curV] = rgbToHsv(rgb[0], rgb[1], rgb[2]);
      syncColorWidgetsFromHsv(true, true, immediate, deferPaint);
      renderColorSwatches();
    }

    function bindDragTrack(el, onUpdate, onEnd) {
      let dragging = false;
      let cachedRect = null;
      let pendingRx = 0;
      let pendingRy = 0;
      let hasPending = false;
      let dragRaf = 0;

      const invalidateRect = () => {
        cachedRect = null;
      };
      activeDragResetters.add(invalidateRect);

      const computeRatio = (e) => {
        const rect = cachedRect || el.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        return [
          Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
          Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
        ];
      };

      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragging = true;
        isColorDragging = true;
        hasPending = false;
        cachedRect = el.getBoundingClientRect();
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
        const ratio = computeRatio(e);
        if (ratio) onUpdate(ratio[0], ratio[1]);
      });
      el.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const ratio = computeRatio(e);
        if (!ratio) return;
        pendingRx = ratio[0];
        pendingRy = ratio[1];
        hasPending = true;
        if (!dragRaf) {
          dragRaf = scheduleStudioRaf(() => {
            dragRaf = 0;
            if (dragging && hasPending) {
              hasPending = false;
              onUpdate(pendingRx, pendingRy);
            }
          });
        }
      });
      const finish = (e) => {
        if (!dragging) return;
        dragging = false;
        isColorDragging = false;
        let finalRx = null;
        let finalRy = null;
        if (dragRaf) {
          cancelStudioRaf(dragRaf);
          dragRaf = 0;
        }
        if (hasPending) {
          finalRx = pendingRx;
          finalRy = pendingRy;
          hasPending = false;
        }
        cachedRect = null;
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}
        onEnd(finalRx, finalRy);
      };
      el.addEventListener('pointerup', finish);
      el.addEventListener('pointercancel', finish);
    }

    bindDragTrack(
      svBox,
      (rx, ry) => {
        curS = rx;
        curV = 1 - ry;
        syncColorWidgetsFromHsv(true, false, false, true);
      },
      (rx, ry) => {
        if (rx !== null && ry !== null) {
          curS = rx;
          curV = 1 - ry;
        }
        syncColorWidgetsFromHsv(true, true, true, false);
        renderColorSwatches();
      }
    );

    bindDragTrack(
      hueTrack,
      (rx) => {
        curH = rx * 360;
        syncColorWidgetsFromHsv(true, false, false, true);
      },
      (rx) => {
        if (rx !== null) {
          curH = rx * 360;
        }
        syncColorWidgetsFromHsv(true, true, true, false);
        renderColorSwatches();
      }
    );

    nativeColorInput.addEventListener('input', () => {
      selectHex(nativeColorInput.value, false, true);
    });
    nativeColorInput.addEventListener('change', () => {
      selectHex(nativeColorInput.value, true, false);
    });

    hexInput.addEventListener('input', () => {
      let v = hexInput.value.trim();
      if (v && !v.startsWith('#')) v = '#' + v;
      const norm = normalizeHex(v);
      if (norm) {
        const rgb = hexToRgb(norm);
        [curH, curS, curV] = rgbToHsv(rgb[0], rgb[1], rgb[2]);
        syncColorWidgetsFromHsv(true, true, false, true);
        renderColorSwatches();
      }
    });
    hexInput.addEventListener('blur', () => {
      const entry = getEntry(kind, id, label);
      hexInput.value = (entry?.color || rgbToHex(...hsvToRgb(curH, curS, curV))).toUpperCase();
      if (saveTimer) scheduleSave(true);
    });

    clearColorBtn.addEventListener('click', () => {
      setEntryPatch(kind, id, { color: 'none' }, label, true);
      refreshAllUI();
    });

    // Pre-build static Quick Presets buttons once (only toggle data-active/check on updates)
    const presetSwatchButtons = [];
    for (const p of QUICK_SWATCHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-bp-grid-swatch';
      btn.style.backgroundColor = p.hex;
      btn.title = `${STRINGS.colors[p.id] || p.id} (${p.hex.toUpperCase()})`;
      btn.addEventListener('click', () => selectHex(p.hex, true));
      presetsGrid.appendChild(btn);
      presetSwatchButtons.push({ hex: p.hex, btn });
    }

    function syncSwatchActive(btn, isActive) {
      const prev = btn.getAttribute('data-active') === 'true';
      if (prev === isActive && Boolean(btn.firstElementChild) === isActive) return;
      btn.setAttribute('data-active', isActive ? 'true' : 'false');
      const existingCheck = btn.querySelector('.ag-color-swatch-check');
      if (isActive && !existingCheck) {
        btn.appendChild(createCheckSvg('ag-color-swatch-check'));
      } else if (!isActive && existingCheck) {
        existingCheck.remove();
      }
    }

    let lastRecentColorsSig = '';
    function renderColorSwatches() {
      const entry = getEntry(kind, id, label);
      const activeColor = entry?.color || null;

      // Recent colors (only rebuild when list or active color changes)
      const recents = state.recentColors || [];
      recentColorsSection.hidden = recents.length === 0;
      const recentSig = `${recents.join(',')}|${activeColor || ''}`;
      if (recentSig !== lastRecentColorsSig) {
        lastRecentColorsSig = recentSig;
        recentColorsGrid.textContent = '';
        if (recents.length > 0) {
          const frag = document.createDocumentFragment();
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
            frag.appendChild(btn);
          }
          recentColorsGrid.appendChild(frag);
        }
      }

      // Quick presets (in-place active sync)
      for (let i = 0; i < presetSwatchButtons.length; i++) {
        const item = presetSwatchButtons[i];
        syncSwatchActive(item.btn, activeColor === item.hex);
      }
    }

    // Pre-build static Meta tab preset chips & badge color swatches once
    const badgePresetChips = [];
    for (const p of BADGE_PRESETS) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ag-bp-badge-preset-btn';
      chip.textContent = p.text;
      chip.addEventListener('click', () => {
        const cur = getEntry(kind, id, label);
        const isActive = cur?.badge?.text === p.text;
        if (isActive) {
          badgeTextInput.value = '';
          applyBadgeState('', null, true);
        } else {
          badgeTextInput.value = p.text;
          applyBadgeState(p.text, p.color, true);
        }
      });
      badgePresetsRow.appendChild(chip);
      badgePresetChips.push({ text: p.text, color: p.color, chip });
    }

    const badgeAutoBtn = document.createElement('button');
    badgeAutoBtn.type = 'button';
    badgeAutoBtn.className = 'ag-bp-badge-auto-btn';
    badgeAutoBtn.textContent = STRINGS.badgeAutoColor;
    badgeAutoBtn.addEventListener('click', () => {
      const cur = getEntry(kind, id, label);
      const text = badgeTextInput.value.trim() || cur?.badge?.text || '';
      if (text) applyBadgeState(text, null, true);
    });
    badgeColorRow.appendChild(badgeAutoBtn);

    const badgeColorSwatches = [];
    for (const hex of BADGE_COLORS) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'ag-bp-grid-swatch';
      sw.style.backgroundColor = hex;
      sw.title = hex.toUpperCase();
      sw.addEventListener('click', () => {
        const cur = getEntry(kind, id, label);
        const text = badgeTextInput.value.trim() || cur?.badge?.text || 'WIP';
        badgeTextInput.value = text;
        applyBadgeState(text, hex, true);
      });
      badgeColorRow.appendChild(sw);
      badgeColorSwatches.push({ hex, sw });
    }

    let lastMetaTheme = '';
    function renderMetaWidgets() {
      const entry = getEntry(kind, id, label);
      const curBadge = entry?.badge || null;
      const curAlias = entry?.alias || '';
      const light = isLightTheme();
      const themeKey = light ? 'L' : 'D';

      if (aliasInput && document.activeElement !== aliasInput) {
        aliasInput.value = curAlias;
      }
      if (clearAliasBtn) {
        clearAliasBtn.disabled = !curAlias;
      }
      if (document.activeElement !== badgeTextInput) {
        badgeTextInput.value = curBadge?.text || '';
      }
      clearBadgeBtn.disabled = !curBadge?.text;
      if (guideToggleInput) {
        guideToggleInput.checked = state.settings?.projectGuides !== false;
      }

      const themeChanged = themeKey !== lastMetaTheme;
      lastMetaTheme = themeKey;
      for (let i = 0; i < badgePresetChips.length; i++) {
        const item = badgePresetChips[i];
        item.chip.setAttribute('data-active', curBadge?.text === item.text ? 'true' : 'false');
        if (themeChanged) {
          const vis = computeBadgeVisuals(item.color, light);
          item.chip.style.setProperty('--ag-badge-bg', vis.bg);
          item.chip.style.setProperty('--ag-badge-border', vis.border);
          item.chip.style.setProperty('--ag-badge-fg', vis.fg);
        }
      }

      badgeAutoBtn.setAttribute('data-active', curBadge && !curBadge.color ? 'true' : 'false');
      for (let i = 0; i < badgeColorSwatches.length; i++) {
        const item = badgeColorSwatches[i];
        syncSwatchActive(item.sw, curBadge?.color === item.hex);
      }
    }

    // --- Interactive Icon Search & Categories Logic (with Event Delegation + Debounced Search) ---
    function getCategoryLabel(catMeta) {
      if (!catMeta) return '';
      return catMeta[STRINGS.lang] || catMeta.en || catMeta.id;
    }

    function matchesQuery(icon, qTokens) {
      if (qTokens.length === 0) return true;
      const hay = icon._hay || `${icon.name || ''} ${icon.id || ''} ${icon.tags || ''}`.toLowerCase();
      for (let i = 0; i < qTokens.length; i++) {
        if (!hay.includes(qTokens[i])) return false;
      }
      return true;
    }

    function getFilteredIcons() {
      const qTokens = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const matchingAll = [];
      const catCounts = {};
      for (let i = 0; i < allIcons.length; i++) {
        const ic = allIcons[i];
        if (matchesQuery(ic, qTokens)) {
          matchingAll.push(ic);
          catCounts[ic.cat] = (catCounts[ic.cat] || 0) + 1;
        }
      }

      const recentMatches = [];
      if ((state.recentIcons || []).length > 0) {
        for (let i = 0; i < state.recentIcons.length; i++) {
          const ic = resolveIconMeta(state.recentIcons[i]);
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

    let lastCatBarSig = '';
    function renderCategoryBar(matchingAllCount, recentCount, catCounts) {
      const pills = [{ id: 'all', label: STRINGS.allCategory, count: matchingAllCount }];
      if ((state.recentIcons || []).length > 0) {
        pills.push({ id: 'recent', label: STRINGS.recentCategory, count: recentCount });
      }
      if (customIcons.length > 0 || selectedCategory === 'custom') {
        pills.push({ id: 'custom', label: STRINGS.customCategory, count: catCounts.custom || 0 });
      }
      pills.push({ id: 'emoji', label: STRINGS.emojiCategory, count: catCounts.emoji || 0 });
      for (const cat of catalog.categories || []) {
        pills.push({
          id: cat.id,
          label: getCategoryLabel(cat),
          count: catCounts[cat.id] || 0,
        });
      }

      let sig = selectedCategory;
      for (let i = 0; i < pills.length; i++) {
        sig += `|${pills[i].id}:${pills[i].label}:${pills[i].count}`;
      }
      if (sig === lastCatBarSig && catBar.childElementCount === pills.length) {
        return;
      }
      lastCatBarSig = sig;

      const prevScrollTop = catBar.scrollTop;
      catBar.textContent = '';

      const frag = document.createDocumentFragment();
      for (const p of pills) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ag-bp-cat-pill';
        btn.dataset.catId = p.id;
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
        frag.appendChild(btn);
      }
      catBar.appendChild(frag);
      catBar.scrollTop = prevScrollTop;
    }

    // Event delegation on catBar
    catBar.addEventListener('click', (e) => {
      const pill = targetElement(e.target)?.closest('.ag-bp-cat-pill');
      if (!pill || !pill.dataset.catId) return;
      selectedCategory = pill.dataset.catId;
      renderIconGrid();
    });

    // Event delegation on iconGrid (zero per-tile listeners across 700+ tiles!)
    iconGrid.addEventListener('click', async (e) => {
      const targetEl = targetElement(e.target);
      if (!targetEl) return;

      const delBtn = targetEl.closest('.ag-bp-icon-delete');
      if (delBtn) {
        e.preventDefault();
        e.stopPropagation();
        const delId = delBtn.dataset.deleteIconId;
        if (delId && window.__agColorMod && typeof window.__agColorMod.deleteCustomIcon === 'function') {
          try {
            const ok = await window.__agColorMod.deleteCustomIcon(delId);
            if (disposed) return;
            if (ok) {
              await refreshCustomIcons();
              if (disposed) return;
              // Scrub deleted custom icon references locally (main_hook.js already purged & persisted styles.json)
              let scrubbed = false;
              for (const bucketName of ['chats', 'projects']) {
                const bucket = state[bucketName] || {};
                for (const [entryKey, entryVal] of Object.entries(bucket)) {
                  if (entryVal && entryVal.icon === delId) {
                    delete entryVal.icon;
                    scrubbed = true;
                    if (!entryVal.color && !entryVal.icon && !entryVal.badge && !entryVal.alias) {
                      delete bucket[entryKey];
                    }
                  }
                }
              }
              if (Array.isArray(state.recentIcons)) {
                const nextRec = state.recentIcons.filter((x) => x !== delId);
                if (nextRec.length !== state.recentIcons.length) {
                  state.recentIcons = nextRec;
                  scrubbed = true;
                }
              }
              if (scrubbed) {
                bumpStateVersion();
                writeLocalStorageCached(state);
              }
              paintEverything();
              if (panel.isConnected) {
                tileNodeCache.delete(delId);
                refreshAllUI();
              }
            }
          } catch (err) {
            console.warn('[AgBetterProjects] deleteCustomIcon failed:', err);
            if (panel.isConnected) iconStatus.textContent = String(err?.message || err);
          }
        }
        return;
      }

      const tile = targetEl.closest('.ag-bp-icon-tile');
      if (!tile || !tile.dataset.iconId) return;
      setEntryPatch(kind, id, { icon: tile.dataset.iconId }, label, true);
      refreshAllUI();
    });

    iconGrid.addEventListener('mouseover', (e) => {
      const tile = targetElement(e.target)?.closest('.ag-bp-icon-tile');
      if (!tile || !tile.dataset.iconId) return;
      const meta = resolveIconMeta(tile.dataset.iconId);
      if (meta) iconStatus.textContent = meta.name;
    });

    iconGrid.addEventListener('mouseleave', () => {
      const curEntry = getEntry(kind, id, label);
      const curMeta = curEntry?.icon ? resolveIconMeta(curEntry.icon) : null;
      iconStatus.textContent = curMeta ? curMeta.name : STRINGS.hoverHint;
    });

    const INITIAL_ICON_BATCH = 96;
    const CHUNK_ICON_BATCH = 120;
    const tileNodeCache = new Map();
    let lastGridFilterKey = '';
    let lastRenderedListKey = '';
    let activeTileEl = null;
    let iconRenderRaf = 0;
    let iconRenderGen = 0;
    let iconRenderComplete = false;

    function getOrCreateIconTile(ic, isActive) {
      let btn = tileNodeCache.get(ic.id);
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ag-bp-icon-tile';
        btn.dataset.iconId = ic.id;
        btn.title = ic.name;
        btn.setAttribute('aria-label', ic.name);
        const node = createIconNode(ic, 20, ic.kind === 'svg' ? 'ag-bp-tintable' : '');
        if (node) btn.appendChild(node);

        if (ic.cat === 'custom' && ic.id.startsWith('custom:')) {
          const del = document.createElement('span');
          del.className = 'ag-bp-icon-delete';
          del.dataset.deleteIconId = ic.id;
          del.title = STRINGS.deleteCustomTitle;
          del.textContent = '×';
          btn.appendChild(del);
        }
        tileNodeCache.set(ic.id, btn);
      }
      if (isActive) {
        btn.setAttribute('data-active', 'true');
        activeTileEl = btn;
      } else if (btn.hasAttribute('data-active')) {
        btn.removeAttribute('data-active');
      }
      return btn;
    }

    function updateActiveTileInPlace(activeIconId) {
      if (activeTileEl && activeTileEl.dataset.iconId !== activeIconId) {
        activeTileEl.removeAttribute('data-active');
        activeTileEl = null;
      }
      if (activeIconId) {
        const nextTile = tileNodeCache.get(activeIconId);
        if (nextTile && nextTile.parentElement === iconGrid) {
          nextTile.setAttribute('data-active', 'true');
          activeTileEl = nextTile;
        }
      }
    }

    function renderIconGrid() {
      const filterKey = `${selectedCategory}\0${searchQuery}`;
      const preserveScroll = filterKey === lastGridFilterKey;
      const prevScrollTop = preserveScroll ? iconGrid.scrollTop : 0;
      lastGridFilterKey = filterKey;

      const entry = getEntry(kind, id, label);
      const activeIconId = entry?.icon || null;
      const accentColor = entry?.color ? computePaletteTokens(entry.color, entry.fill)?.accent : null;
      iconGrid.style.setProperty('--ag-picker-icon-tint', accentColor || 'currentColor');
      emojiBar.hidden = selectedCategory !== 'emoji';

      const { visible, matchingAllCount, recentCount, catCounts } = getFilteredIcons();
      renderCategoryBar(matchingAllCount, recentCount, catCounts);

      searchCount.textContent = `${visible.length} / ${allIcons.length}`;

      const listKey =
        selectedCategory === 'recent'
          ? `${filterKey}\0${iconIndexVersion}\0${(state.recentIcons || []).join(',')}`
          : `${filterKey}\0${iconIndexVersion}\0${visible.length}`;

      // Fast path: same visible icon list (e.g. clicking an icon or tweaking color) -> update active tile in O(1)!
      if (
        listKey === lastRenderedListKey &&
        (iconRenderComplete || iconRenderRaf !== 0) &&
        visible.length > 0 &&
        iconGrid.firstElementChild
      ) {
        updateActiveTileInPlace(activeIconId);
        return;
      }
      lastRenderedListKey = listKey;

      if (iconRenderRaf) {
        cancelStudioRaf(iconRenderRaf);
        iconRenderRaf = 0;
      }
      const myGen = ++iconRenderGen;
      iconRenderComplete = false;
      activeTileEl = null;
      iconGrid.textContent = '';

      if (visible.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'ag-bp-empty';
        empty.textContent = STRINGS.noResults;
        iconGrid.appendChild(empty);
        iconGrid.scrollTop = 0;
        iconRenderComplete = true;
        return;
      }

      const firstBatchEnd = Math.min(visible.length, INITIAL_ICON_BATCH);
      const frag = document.createDocumentFragment();
      for (let i = 0; i < firstBatchEnd; i++) {
        const ic = visible[i];
        frag.appendChild(getOrCreateIconTile(ic, ic.id === activeIconId));
      }
      iconGrid.appendChild(frag);
      iconGrid.scrollTop = prevScrollTop;

      if (firstBatchEnd < visible.length) {
        let cursor = firstBatchEnd;
        const appendNextChunk = () => {
          iconRenderRaf = 0;
          if (myGen !== iconRenderGen || !panel.isConnected || currentTab !== 'icon') return;
          const curEntry = getEntry(kind, id, label);
          const curActiveId = curEntry?.icon || null;
          const end = Math.min(visible.length, cursor + CHUNK_ICON_BATCH);
          const chunkFrag = document.createDocumentFragment();
          for (; cursor < end; cursor++) {
            const ic = visible[cursor];
            chunkFrag.appendChild(getOrCreateIconTile(ic, ic.id === curActiveId));
          }
          iconGrid.appendChild(chunkFrag);
          if (cursor < visible.length) {
            iconRenderRaf = scheduleStudioRaf(appendNextChunk);
          } else {
            iconRenderComplete = true;
          }
        };
        iconRenderRaf = scheduleStudioRaf(appendNextChunk);
      } else {
        iconRenderComplete = true;
      }
    }

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value;
      searchClear.hidden = searchQuery.length === 0;
      if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => {
        searchDebounceTimer = null;
        renderIconGrid();
      }, 90);
    });

    // --- Live Preview & Tab State Sync ---
    function refreshPreviewAndBadges() {
      const entry = getEntry(kind, id, label);
      const activeColor = entry?.color || null;
      const activeFill = entry?.fill || 'medium';
      const activeIconId = entry?.icon || null;
      const activeAlias = kind === 'project' ? entry?.alias || '' : '';
      const activeBadge = entry?.badge || null;

      applyColorVars(previewRow, activeColor, activeFill);
      previewText.textContent = activeAlias || label;
      previewText.title = label;
      syncBadge(previewTextWrap, activeBadge, activeColor, 'ag-bp-preview-badge');
      previewHexBadge.textContent = activeColor ? activeColor.toUpperCase() : STRINGS.noColor;
      clearColorBtn.disabled = !activeColor;
      resetIconBtn.disabled = !activeIconId;

      for (const [modeId, fb] of fillButtons.entries()) {
        fb.setAttribute('data-active', activeFill === modeId ? 'true' : 'false');
      }

      previewIconWrap.textContent = '';
      const iconMeta = activeIconId ? resolveIconMeta(activeIconId) : null;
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
      if (!panel.isConnected) return;
      iconTabBtn.textContent = `${STRINGS.iconTab} (${allIcons.length})`;
      refreshPreviewAndBadges();
      if (currentTab === 'color') {
        syncHsvFromModelIfChanged();
        renderColorSwatches();
      } else if (currentTab === 'meta') {
        renderMetaWidgets();
      } else if (currentTab === 'icon') {
        renderIconGrid();
      }
    }

    function clampPanelToViewport() {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = panel.offsetWidth || (currentTab === 'icon' ? 524 : 376);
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
      currentTab = nextTab === 'icon' ? 'icon' : nextTab === 'meta' ? 'meta' : 'color';
      panel.dataset.tab = currentTab;
      colorTabBtn.setAttribute('data-active', currentTab === 'color' ? 'true' : 'false');
      iconTabBtn.setAttribute('data-active', currentTab === 'icon' ? 'true' : 'false');
      metaTabBtn.setAttribute('data-active', currentTab === 'meta' ? 'true' : 'false');
      colorPane.hidden = currentTab !== 'color';
      iconPane.hidden = currentTab !== 'icon';
      metaPane.hidden = currentTab !== 'meta';
      if (currentTab !== 'icon' && iconRenderRaf) {
        cancelStudioRaf(iconRenderRaf);
        iconRenderRaf = 0;
        iconRenderGen++;
        if (!iconRenderComplete) {
          lastRenderedListKey = '';
        }
      }
      if (currentTab === 'icon') {
        renderIconGrid();
        clampPanelToViewport();
        scheduleStudioRaf(() => {
          clampPanelToViewport();
          searchInput.focus();
        });
      } else if (currentTab === 'meta') {
        renderMetaWidgets();
        clampPanelToViewport();
        scheduleStudioRaf(() => {
          clampPanelToViewport();
          if (aliasInput) aliasInput.focus();
          else badgeTextInput.focus();
        });
      } else {
        syncHsvFromModelIfChanged();
        syncColorWidgetsFromHsv(false, false, false);
        renderColorSwatches();
        clampPanelToViewport();
      }
    }

    colorTabBtn.addEventListener('click', () => setTab('color'));
    iconTabBtn.addEventListener('click', () => setTab('icon'));
    metaTabBtn.addEventListener('click', () => setTab('meta'));

    // Draggable header (cached geometry + rAF-coalesced writes -> zero forced reflows)
    let dragState = null;
    let headerDragRaf = 0;
    let pendingDragX = 0;
    let pendingDragY = 0;
    header.addEventListener('pointerdown', (e) => {
      if (targetElement(e.target)?.closest('button')) return;
      e.preventDefault();
      const rect = panel.getBoundingClientRect();
      dragState = {
        dx: e.clientX - rect.left,
        dy: e.clientY - rect.top,
        w: rect.width,
        h: rect.height,
        vw: window.innerWidth,
        vh: window.innerHeight,
      };
      try { header.setPointerCapture(e.pointerId); } catch (_) {}
    });
    header.addEventListener('pointermove', (e) => {
      if (!dragState) return;
      pendingDragX = Math.max(8, Math.min(dragState.vw - dragState.w - 8, e.clientX - dragState.dx));
      pendingDragY = Math.max(8, Math.min(dragState.vh - dragState.h - 8, e.clientY - dragState.dy));
      if (!headerDragRaf) {
        headerDragRaf = scheduleStudioRaf(() => {
          headerDragRaf = 0;
          panel.style.left = `${pendingDragX}px`;
          panel.style.top = `${pendingDragY}px`;
        });
      }
    });
    const endDrag = (e) => {
      if (!dragState) return;
      if (headerDragRaf) {
        cancelStudioRaf(headerDragRaf);
        headerDragRaf = 0;
        panel.style.left = `${pendingDragX}px`;
        panel.style.top = `${pendingDragY}px`;
      }
      dragState = null;
      try { header.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    header.addEventListener('pointerup', endDrag);
    header.addEventListener('pointercancel', endDrag);

    const onWindowResize = () => {
      for (const reset of activeDragResetters) reset();
      if (dragState) {
        dragState.vw = window.innerWidth;
        dragState.vh = window.innerHeight;
      }
    };
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('resize', onWindowResize);
    }

    // Mount & position near cursor/row
    panel.dataset.tab = currentTab;
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const panelW = currentTab === 'icon' ? 524 : 376;
    const panelH = 480;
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

    // Initialize state (setTab renders the active tab lazily)
    refreshPreviewAndBadges();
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
        iconRenderGen++;
        isColorDragging = false;
        if (searchDebounceTimer) {
          clearTimeout(searchDebounceTimer);
          searchDebounceTimer = null;
        }
        for (const rid of studioRafIds) {
          cancelAnimationFrame(rid);
        }
        studioRafIds.clear();
        activeDragResetters.clear();
        tileNodeCache.clear();
        activeTileEl = null;
        if (typeof window.removeEventListener === 'function') {
          window.removeEventListener('resize', onWindowResize);
        }
        backdrop.removeEventListener('pointerdown', onBackdropDown);
        document.removeEventListener('keydown', onKeyDown, true);
        backdrop.remove();
      },
    };
  }

  // --- Event Capturing & Filtered MutationObserver ---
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

  function scheduleSync(withMenus) {
    if (withMenus) menuSyncNeeded = true;
    if (rafScheduled || disposed) return;
    rafScheduled = true;
    rafId = requestAnimationFrame(() => {
      rafScheduled = false;
      rafId = 0;
      const runMenus = menuSyncNeeded;
      menuSyncNeeded = false;
      if (disposed) return;
      paintEverything();
      if (runMenus) {
        injectIntoAllMenus();
      }
    });
  }

  function scheduleMenuSync() {
    scheduleSync(true);
    if (menuSyncTimer) clearTimeout(menuSyncTimer);
    menuSyncTimer = setTimeout(() => {
      menuSyncTimer = null;
      scheduleSync(true);
    }, 40);
  }

  function onContextMenuCapture(e) {
    captureEventTarget(e);
    scheduleMenuSync();
  }

  function onPointerDownCapture(e) {
    const el = targetElement(e.target);
    if (!el) return;
    const isKebab =
      el.closest('[data-testid="conversation-kebab"]') ||
      el.closest('[data-testid="project-header-actions"]');
    if (e.button === 2 || isKebab) {
      captureEventTarget(e);
      scheduleMenuSync();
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
      scheduleMenuSync();
    }
  }

  const MENU_PORTAL_SELECTOR = [
    '[data-testid="context-menu-popup"]',
    '[role="menu"]',
    '.agy-overlay',
    '[data-radix-popper-content-wrapper]',
  ].join(',');

  const STREAMING_ZONE_SELECTOR = [
    '[data-testid="conversation-view"]',
    '[data-testid="turn-cards-container"]',
    '[data-testid="agent-message-bubble"]',
    '[data-testid="autoscroll-viewport"]',
  ].join(',');

  const RELEVANT_ADDED_SELECTOR = [
    SIDEBAR_LIST_SELECTOR,
    CHAT_ROW_SELECTOR,
    PROJECT_CONTAINER_SELECTOR,
    MENU_PORTAL_SELECTOR,
    '[data-project-glyph]',
  ].join(',');

  function isOwnInjectedNode(n) {
    if (!(n instanceof Element)) return false;
    const cl = n.classList;
    return (
      n.id === 'ag-bp-studio-backdrop' ||
      cl.contains('ag-bp-custom-icon') ||
      cl.contains('ag-color-menu-wrap') ||
      cl.contains('ag-bp-badge') ||
      cl.contains('ag-bp-alias')
    );
  }

  function nodeContainsRelevantUI(node) {
    if (!(node instanceof Element) || isOwnInjectedNode(node)) return false;
    if (node.matches(RELEVANT_ADDED_SELECTOR)) return true;
    // Skip leaf text/inline nodes quickly before running querySelector
    if (node.childElementCount === 0) return false;
    return Boolean(node.querySelector(RELEVANT_ADDED_SELECTOR));
  }

  function stateHasUnknownCustomIcon(st) {
    if (!st) return false;
    for (const bucket of [st.chats, st.projects]) {
      if (!bucket) continue;
      for (const entry of Object.values(bucket)) {
        if (entry?.icon && entry.icon.startsWith('custom:') && !iconById.has(entry.icon)) {
          return true;
        }
      }
    }
    return false;
  }

  function isInStreamingZone(target) {
    if (cachedStreamingZone && cachedStreamingZone.isConnected && cachedStreamingZone.contains(target)) {
      return true;
    }
    // Prefer caching the outermost conversation-view container so multi-turn bubbles hit the O(1) cache
    const found =
      target.closest('[data-testid="conversation-view"]') ||
      target.closest(STREAMING_ZONE_SELECTOR);
    if (found) {
      cachedStreamingZone = found;
      return true;
    }
    return false;
  }

  function classifySidebarOrPortal(target) {
    if (cachedSidebarRoot && cachedSidebarRoot.isConnected && cachedSidebarRoot.contains(target)) {
      return 'sidebar';
    }
    const sidebar =
      target.closest('[data-sidebar-scroll-container]') ||
      target.closest(SIDEBAR_LIST_SELECTOR);
    if (sidebar) {
      cachedSidebarRoot = sidebar;
      return 'sidebar';
    }
    if (target.closest(MENU_PORTAL_SELECTOR)) {
      return 'portal';
    }
    return null;
  }

  const domObserver = new MutationObserver((mutations) => {
    let needsSync = false;
    let needsMenus = false;
    let paintedChats = null;
    let paintedProjs = null;
    const studioRoot = activeStudio?.root || null;

    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      const target = m.target instanceof Element ? m.target : null;
      if (!target) continue;

      // Ignore mutations inside our own floating studio panel (O(1) contains check)
      if (studioRoot && studioRoot.contains(target)) {
        continue;
      }

      if (m.type === 'attributes') {
        if (needsSync) continue;
        if (target.hasAttribute('data-cascade-id')) {
          if (!paintedChats) paintedChats = new Set();
          if (!paintedChats.has(target)) {
            paintedChats.add(target);
            if (applyStyleToChatRow(target)) hasActiveStyledChats = true;
          }
        } else if (target.matches(PROJECT_HEADER_SELECTOR)) {
          const container = target.closest(PROJECT_CONTAINER_SELECTOR);
          if (container) {
            if (!paintedProjs) paintedProjs = new Set();
            if (!paintedProjs.has(container)) {
              paintedProjs.add(container);
              applyStyleToProjectContainer(container);
            }
          }
          if (m.attributeName === 'aria-expanded' || m.attributeName === 'data-project-label') {
            needsSync = true;
          }
        } else if (
          m.attributeName === 'data-sidebar-section-collapsed' ||
          m.attributeName === 'data-sidebar-section-id' ||
          m.attributeName === 'data-sidebar-row-folder-id' ||
          m.attributeName === 'data-index'
        ) {
          needsSync = true;
        }
        continue;
      }

      if (m.type === 'childList') {
        if (needsSync && needsMenus) break;

        // O(1) cached fast-skip for AI streaming updates inside the conversation transcript viewport
        if (isInStreamingZone(target)) {
          continue;
        }

        const zone = classifySidebarOrPortal(target);
        if (zone) {
          if (zone === 'sidebar' && needsSync) continue;
          // Ignore mutations that only added/removed our own injected helper nodes
          let touchedForeign = false;
          for (let j = 0; j < m.addedNodes.length; j++) {
            const added = m.addedNodes[j];
            if (!isOwnInjectedNode(added)) {
              touchedForeign = true;
              if (zone === 'sidebar' && added instanceof Element && added.matches(MENU_PORTAL_SELECTOR)) {
                needsMenus = true;
              }
              break;
            }
          }
          if (!touchedForeign && m.removedNodes && m.removedNodes.length > 0) {
            for (let j = 0; j < m.removedNodes.length; j++) {
              if (!isOwnInjectedNode(m.removedNodes[j])) {
                touchedForeign = true;
                break;
              }
            }
          }
          if (touchedForeign) {
            needsSync = true;
            if (zone === 'portal') {
              needsMenus = true;
              break;
            }
          }
          continue;
        }

        // Outside sidebar & transcript (e.g., document.body portals or route switches): check added subtrees
        if (m.addedNodes && m.addedNodes.length > 0) {
          for (let j = 0; j < m.addedNodes.length; j++) {
            if (nodeContainsRelevantUI(m.addedNodes[j])) {
              needsSync = true;
              needsMenus = true;
              break;
            }
          }
          if (needsSync && needsMenus) break;
        }
      }
    }
    if (needsSync || needsMenus) {
      scheduleSync(needsMenus);
    }
  });

  const themeObserver = new MutationObserver(() => {
    const nextLight = isLightTheme();
    if (nextLight === lastObservedLightTheme) return;
    lastObservedLightTheme = nextLight;
    paintEverything();
    if (activeStudio && typeof activeStudio.refresh === 'function') {
      activeStudio.refresh();
    }
  });

  function start() {
    if (disposed) return;
    lastObservedLightTheme = isLightTheme();
    document.addEventListener('contextmenu', onContextMenuCapture, true);
    document.addEventListener('pointerdown', onPointerDownCapture, true);
    document.addEventListener('click', onClickCapture, true);

    // Immediate zero-flash hydration from localStorage before IPC round-trips resolve
    if (hydrateStateFromLocalStorage()) {
      paintEverything();
    }

    if (document.body) {
      domObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          'data-cascade-id',
          'data-project-label',
          'aria-expanded',
          'data-sidebar-section-collapsed',
          'data-sidebar-section-id',
          'data-sidebar-row-folder-id',
          'data-index',
        ],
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
        if (disposed) return;
        if (saveTimer) {
          clearTimeout(saveTimer);
          saveTimer = null;
        }
        state = sanitizeState(nextState);
        bumpStateVersion();
        writeLocalStorageCached(state);
        const syncAndRepaint = () => {
          if (disposed) return;
          paintEverything();
          if (activeStudio && typeof activeStudio.refresh === 'function') {
            activeStudio.refresh();
          }
        };
        if (stateHasUnknownCustomIcon(state)) {
          void refreshCustomIcons().then(syncAndRepaint);
        } else {
          syncAndRepaint();
        }
      });
    }

    if (window.__agColorMod && typeof window.__agColorMod.onOpenPicker === 'function') {
      unsubOpenPicker = window.__agColorMod.onOpenPicker((payload) => {
        if (disposed || !payload || !payload.id) return;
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
        if (activeStudio && typeof activeStudio.refresh === 'function') {
          activeStudio.refresh();
        }
      }
    });
  }

  function onDomContentLoaded() {
    domContentLoadedBound = false;
    start();
  }

  // Expose helper for debugging / preview harness / automated tests
  window.__agBetterProjectsDebug = {
    openStudio,
    closeStudio,
    getState: () => state,
    setState: (next) => {
      state = sanitizeState(next);
      bumpStateVersion();
      paintEverything();
    },
    getCatalog: () => catalog,
    setCatalog,
    getCustomIcons: () => customIcons,
    repaint: paintEverything,
    computePaletteTokens,
    computeBadgeVisuals,
    extractProjectIdFromHref,
    normalizeHex,
    sanitizeIconId,
    sanitizeState,
    getCacheStats: () => ({
      paletteCacheSize: paletteTokenCache.size,
      badgeCacheSize: badgeVisualCache.size,
      stateVersion,
      iconIndexVersion,
    }),
  };

  window.__agColorModCleanup = () => {
    disposed = true;
    if (domContentLoadedBound) {
      document.removeEventListener('DOMContentLoaded', onDomContentLoaded);
      domContentLoadedBound = false;
    }
    for (const tid of pendingStudioOpenTimers) {
      clearTimeout(tid);
    }
    pendingStudioOpenTimers.clear();
    closeStudio();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      rafScheduled = false;
    }
    if (menuSyncTimer) {
      clearTimeout(menuSyncTimer);
      menuSyncTimer = null;
    }
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    cachedStreamingZone = null;
    cachedSidebarRoot = null;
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
    document
      .querySelectorAll('.ag-color-menu-wrap, .ag-bp-custom-icon, .ag-bp-badge, .ag-bp-alias')
      .forEach((el) => el.remove());
    document.querySelectorAll('[data-ag-color], [data-ag-fill]').forEach((el) => {
      paintSigCache.delete(el);
      applyColorVars(el, null);
    });
    document.querySelectorAll('[data-ag-icon]').forEach((el) => el.removeAttribute('data-ag-icon'));
    document.querySelectorAll('[data-ag-project-colored]').forEach((el) => {
      containerSigCache.delete(el);
      el.removeAttribute('data-ag-project-colored');
      el.style.removeProperty('--ag-bg');
      el.style.removeProperty('--ag-hover');
      el.style.removeProperty('--ag-accent');
      el.style.removeProperty('--ag-text');
    });
    document.querySelectorAll('[data-ag-sub-colored]').forEach((el) => {
      subtitleSigCache.delete(el);
      el.removeAttribute('data-ag-sub-colored');
      el.style.removeProperty('--ag-sub-accent');
    });
    document.querySelectorAll('[data-ag-native-label]').forEach((el) => el.removeAttribute('data-ag-native-label'));
    document.querySelectorAll('[data-ag-hide-native-icon]').forEach((el) => el.removeAttribute('data-ag-hide-native-icon'));
    document.querySelectorAll('[data-ag-hide-project-glyph]').forEach((el) => el.removeAttribute('data-ag-hide-project-glyph'));
    document.querySelectorAll('[data-ag-managed-title="true"]').forEach((el) => {
      el.removeAttribute('title');
      el.removeAttribute('data-ag-managed-title');
    });
    document.querySelectorAll('[data-ag-guide="true"]').forEach(clearGuideOnItem);
    menuSyncNeeded = false;
    hasActiveGuides = false;
    hasActiveSubtitles = false;
    hasActiveStyledChats = false;
  };

  if (document.readyState === 'loading') {
    domContentLoadedBound = true;
    document.addEventListener('DOMContentLoaded', onDomContentLoaded, { once: true });
  } else {
    start();
  }
})();
