# Antigravity Better Projects

**Произвольные цвета палитры и 585 категоризированных иконок с поиском для папок проектов и чатов в Google Antigravity.**

*Read in [English](README.md)*

Форк `antigravity-color-labels`, расширенный для полного визуального оформления **и папок проектов, и отдельных чатов** в сайдбаре Antigravity.

<p align="center">
  <img src="docs/preview-palette.png" alt="Antigravity Better Projects — Палитра цветов и стили заливки" width="708" />
  <br />
  <sub><em>Интерактивная 2D-палитра, ввод HEX, 4 режима заливки (Soft, Classic, Vivid, Icon Only) и настроенные папки проектов</em></sub>
</p>

<p align="center">
  <img src="docs/preview-icons.png" alt="Antigravity Better Projects — 585 иконок по категориям с поиском" width="848" />
  <br />
  <sub><em>585 встроенных иконок Antigravity в 7 категориях с мгновенным поиском на русском и английском</em></sub>
</p>

## Возможности

- **Папки проектов И чаты**: раскрашивай, назначай иконки и бейджи как папкам проектов (`Projects`), так и отдельным чатам (включая синхронизацию иконки, цвета и псевдонима проекта в подписях закреплённых чатов `Pinned Conversations`).
- **Произвольный выбор цвета из палитры**:
  - Полноценный интерактивный 2D-пикер (насыщенность/яркость + спектр оттенка Hue), ввод любого `#HEX`, системная пипетка (`<input type="color">`), быстрые пресеты и история недавних цветов.
  - 4 режима заливки: **Мягкий**, **Классика** (приглушённый Photoshop-стиль под тёмную и светлую темы с автоматическим подбором контрастного текста), **Яркий** и **Только иконка** (цветная акцентная полоска + окраска иконки без заливки строки).
- **585 встроенных иконок + эмодзи + свои SVG/PNG + авто-подбор по стеку**:
  - Все **585 встроенных иконок** Antigravity в 7 категориях + **Недавние** + мгновенный поиск на русском и английском.
  - **Эмодзи**: более 100 популярных эмодзи для проектов/задач и поле ввода любого эмодзи без файлов и лишнего веса.
  - **Свои SVG / PNG / WebP / ICO**: загрузка логотипа проекта с сохранением в `custom_icons/` и санитайзингом SVG.
  - **Авто-подбор по стеку проекта**: кнопка **«Подобрать авто»** анализирует файлы в папке (`package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`, `Dockerfile`, `build.gradle.kts`, `favicon.svg`/`favicon.ico` и др.) и предлагает иконку языка/фреймворка или фавиконку проекта.
- **Короткие бейджи статуса и псевдонимы (Alias) проектов**:
  - Цветной мини-бейдж справа от названия (`WIP`, `PROD`, `BUG`, `v2` или любой свой короткий текст).
  - Визуальный псевдоним для папки (например, `Router Setup` вместо `Orange_Router_Setup`) без переименования папки на диске и с сохранением исходного имени в `title`.
- **Визуальная связь «Проект → его чаты»**:
  - Опциональная цветная вертикальная полоска-направляющая (как indent-guide) слева от раскрытого списка чатов проекта — мгновенно отделяет группы чатов друг от друга.
- **Нативное ПКМ-меню + меню `⋮`**:
  - В ПКМ-меню чата и папки добавляется лаконичный пункт **«Оформление ▸»** (внутри: **Палитра…**, **Иконка…**, **Бейдж и имя…**, быстрые HiDPI-свотчи, переключатель направляющей полоски и сброс) с устойчивостью к локализации интерфейса.
  - В выпадающем меню `⋮` появляются быстрые свотчи, кнопка цветного круга палитры и кнопка выбора иконки.
- **Производительность и надёжность**:
  - Отфильтрованный `MutationObserver` (не перерисовывает сайдбар во время стриминга ответов ИИ), кэш применённых стилей, делегирование событий в сетке иконок + debounce поиска, кэш `styles.json` по `mtimeMs`, структурный поиск реестра иконок и авто-пересборка каталога после обновлений Antigravity.
- **Безопасный патчер, скрипты для macOS/Linux и диагностика `doctor`**: чистый Python (`asar_patch.py`), проверка синтаксиса через `node --check`, бэкап `app.asar.bak`, `install.sh` / `uninstall.sh`, `--action doctor` и фоновый `repatch_after_update.py`.

## Установка (Windows)

1. Склонируй репозиторий в постоянную папку (из неё подгружаются `main_hook.js`, `mod.js`, `mod.css` и `icons_catalog.json`).
2. Запусти **`Install.cmd`** двойным кликом или в PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\patch.ps1 -ForceClose
```

### macOS / Linux

```bash
chmod +x install.sh uninstall.sh
./install.sh --force-close
```

Или вручную (предварительно закрой Antigravity):

```bash
python3 asar_patch.py --action patch
```

## Диагностика (`doctor`)

Проверить статус патча, путь к ASAR, бэкап, валидность `styles.json`, `custom_icons/` и каталога иконок:

```bash
python3 asar_patch.py --action doctor
```

## Обновление каталога иконок

После обновлений Antigravity `repatch_after_update.py` автоматически пересобирает каталог при изменении `language_server`. Также можно пересобрать его вручную:

```bash
python tools/build_icon_catalog.py
```

## Откат

- **Windows**: запусти **`Uninstall.cmd`** или `powershell -ExecutionPolicy Bypass -File .\unpatch.ps1 -ForceClose`.
- **macOS / Linux**: запусти `./uninstall.sh --force-close` или `python3 asar_patch.py --action unpatch`.

## Лицензия

[MIT](LICENSE)

---

<p align="center">
  Если проект <strong>Antigravity Better Projects</strong> оказался полезен, вы можете поддержать разработку:<br /><br />
  <a href="https://ko-fi.com/vadson"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Support me on Ko-fi" height="54" /></a>
  &nbsp;&nbsp;
  <a href="https://buymeacoffee.com/vadson"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="54" /></a>
</p>
