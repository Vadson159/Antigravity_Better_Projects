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

- **Папки проектов И чаты**: раскрашивай и меняй иконки как у папок проектов (`Projects`), так и у отдельных чатов (включая синхронизацию иконки/цвета проекта в подписях закреплённых чатов `Pinned Conversations`).
- **Произвольный выбор цвета из палитры**:
  - Полноценный интерактивный 2D-пикер (насыщенность/яркость + спектр оттенка Hue), ввод любого `#HEX`, системная пипетка (`<input type="color">`), быстрые пресеты и история недавних цветов.
  - 4 режима заливки: **Мягкий**, **Классика** (приглушённый Photoshop-стиль под тёмную и светлую темы с автоматическим подбором контрастного текста), **Яркий** и **Только иконка** (цветная акцентная полоска + окраска иконки без заливки строки).
- **Все 585 встроенных иконок Antigravity по категориям с поиском**:
  - **Папки** (41) — цветные, контурные, с кодом и Material-папки.
  - **Тематические папки** (45) — GitHub, GitLab, Firebase, Database, Android, iOS, App, Src, Assets, Auth, Config и др.
  - **Языки и код** (113) — Python, TypeScript, JS, Rust, Go, C++, C#, Swift, Kotlin, Dart, YAML, Markdown и др.
  - **Фреймворки и стек** (99) — React, Vue, Angular, Next.js, Docker, Prisma, Supabase, Tailwind, Vite и др.
  - **Разработка и ИИ** (87) — терминал, ракета, робот, баги, ветки Git, облако, шестерёнки, молния и др.
  - **Чаты и задачи** (86) — звёзды, закладки, заметки, чеклисты, книги, идеи, щиты и др.
  - **Медиа и UI** (114) — документы, аудио, видео, интерфейс и системные значки.
  - Мгновенный поиск на **русском и английском** языках, счётчики по категориям и вкладка **Недавние**.
- **Нативное ПКМ-меню + меню `⋮`**:
  - В ПКМ-меню чата и папки проекта добавляется один лаконичный пункт **«Оформление ▸»** (внутри: **Палитра…**, **Иконка…**, быстрые HiDPI-свотчи и сброс, если стиль задан).
  - В выпадающем меню `⋮` появляются быстрые свотчи, кнопка цветного круга палитры и кнопка выбора иконки.
- **Безопасное хранение и миграция**: настройки сохраняются в `styles.json` (при первом запуске автоматически мигрируют старые метки из `colors.json`) и синхронизируются между всеми окнами.
- **Безопасный патчер с откатом и авто-восстановлением после обновлений**: чистый Python (`asar_patch.py`), проверка синтаксиса через `node --check`, бэкап `app.asar.bak` и фоновый `repatch_after_update.py`.

## Установка (Windows)

1. Склонируй репозиторий в постоянную папку (из неё подгружаются `main_hook.js`, `mod.js`, `mod.css` и `icons_catalog.json`).
2. Запусти **`Install.cmd`** двойным кликом или в PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\patch.ps1 -ForceClose
```

### macOS / Linux

Закрой Antigravity и выполни:

```bash
python3 asar_patch.py --action patch
```

## Обновление каталога иконок

Если в будущей версии Antigravity появятся новые встроенные иконки, пересобери `icons_catalog.json` одной командой:

```bash
python tools/build_icon_catalog.py
```

## Откат

Запусти **`Uninstall.cmd`** или:

```powershell
powershell -ExecutionPolicy Bypass -File .\unpatch.ps1 -ForceClose
```

## Лицензия

[MIT](LICENSE)

---

<p align="center">
  Если проект <strong>Antigravity Better Projects</strong> оказался полезен, вы можете поддержать разработку:<br /><br />
  <a href="https://ko-fi.com/vadson"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Support me on Ko-fi" height="54" /></a>
  &nbsp;&nbsp;
  <a href="https://buymeacoffee.com/vadson"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="54" /></a>
</p>
