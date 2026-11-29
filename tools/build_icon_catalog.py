#!/usr/bin/env python3
"""Build categorized icons_catalog.json from installed Antigravity language_server binary.

Extracts:
  - 78 folder SVG icons from symbols-icons/icons/folders/ (served natively at /symbols-icons/...)
  - 236 file/technology SVG icons from symbols-icons/icons/files/ (served natively at /symbols-icons/...)
  - 271 Material Symbols inline SVG paths from main.js (JSa icon registry)

Generates icons_catalog.json in the repository root with categories and EN/RU search keywords.
"""

from __future__ import annotations

import argparse
import io
import json
import os
import re
import struct
import sys
import zipfile
from pathlib import Path

MOD_DIR = Path(__file__).resolve().parent.parent
DEFAULT_OUT = MOD_DIR / "icons_catalog.json"


def find_language_server() -> Path:
    candidates: list[Path] = []
    if sys.platform == "win32":
        local_app_data = os.environ.get("LOCALAPPDATA")
        if local_app_data:
            candidates.extend([
                Path(local_app_data) / "Programs" / "Antigravity" / "resources" / "bin" / "language_server.exe",
                Path(local_app_data) / "Programs" / "antigravity" / "resources" / "bin" / "language_server.exe",
            ])
    elif sys.platform == "darwin":
        candidates.extend([
            Path("/Applications/Antigravity.app/Contents/Resources/bin/language_server"),
            Path.home() / "Applications" / "Antigravity.app" / "Contents" / "Resources" / "bin" / "language_server",
        ])
    else:
        candidates.extend([
            Path("/opt/Antigravity/resources/bin/language_server"),
            Path("/usr/lib/antigravity/resources/bin/language_server"),
            Path.home() / ".local" / "share" / "antigravity" / "resources" / "bin" / "language_server",
        ])
    for cand in candidates:
        if cand.exists():
            return cand
    return candidates[0] if candidates else Path("language_server.exe")


def open_embedded_web_zip(ls_path: Path) -> zipfile.ZipFile:
    data = ls_path.read_bytes()
    pos = 0
    while True:
        eocd = data.find(b"PK\x05\x06", pos)
        if eocd == -1:
            break
        pos = eocd + 1
        if eocd + 22 > len(data):
            continue
        cd_size, cd_off = struct.unpack("<II", data[eocd + 12 : eocd + 20])
        zip_start = eocd - cd_size - cd_off
        if zip_start < 0 or zip_start >= eocd:
            continue
        try:
            zf = zipfile.ZipFile(io.BytesIO(data[zip_start : eocd + 22]))
            names = set(zf.namelist())
            if "main.js" in names and "symbols-icons/symbol-icon-theme.json" in names:
                return zf
        except Exception:
            continue
    raise RuntimeError(f"Could not locate embedded Hub web bundle ZIP inside {ls_path}")


COLOR_WORDS = {
    "red": "красный red",
    "orange": "оранжевый orange",
    "yellow": "жёлтый желтый yellow",
    "green": "зелёный зеленый green",
    "blue": "синий blue",
    "sky": "голубой sky cyan",
    "purple": "фиолетовый purple violet",
    "pink": "розовый pink",
    "gray": "серый gray grey",
}

RU_TAG_MAP: dict[str, str] = {
    "folder": "папка директория каталог проект",
    "open": "открытая открыт",
    "outline": "контур контурная",
    "code": "код программирование скрипт",
    "brackets": "скобки код json конфиг",
    "app": "приложение app",
    "src": "исходники src source",
    "core": "ядро core основа",
    "assets": "ресурсы ассеты файлы",
    "auth": "авторизация вход логин безопасность",
    "config": "конфиг настройки параметры",
    "constants": "константы",
    "context": "контекст",
    "database": "база данных бд sql db",
    "db": "база данных бд",
    "mongo": "монго база бд nosql",
    "prisma": "призма орм база бд",
    "drizzle": "дризл орм база бд",
    "supabase": "супабейс база бд",
    "firebase": "фаербейс облако бд",
    "github": "гитхаб git репозиторий",
    "gitlab": "гитлаб git репозиторий",
    "git": "гит версия ветка коммит",
    "android": "андроид мобилка телефон",
    "ios": "айос iphone apple мобилка",
    "images": "картинки изображения фото",
    "image": "картинка изображение фото",
    "mail": "почта письмо email",
    "router": "роутер маршруты сеть",
    "services": "сервисы службы api",
    "shared": "общие shared",
    "utils": "утилиты инструменты хелперы",
    "helpers": "хелперы помощники утилиты",
    "hooks": "хуки перехват",
    "layout": "макет верстка дизайн",
    "models": "модели данные схемы",
    "modules": "модули пакеты",
    "middleware": "мидлвар прослойка",
    "providers": "провайдеры",
    "interfaces": "интерфейсы типы",
    "actions": "действия события",
    "effects": "эффекты",
    "pipes": "пайпы потоки",
    "target": "цель билд сборка",
    "python": "питон python py скрипт",
    "rust": "раст rust rs",
    "go": "го golang",
    "ts": "тайпскрипт typescript ts",
    "js": "джаваскрипт javascript js",
    "react": "реакт react jsx tsx",
    "vue": "вью vue",
    "angular": "ангуляр angular",
    "svelte": "свелт svelte",
    "next": "некст nextjs",
    "nuxt": "накст nuxtjs",
    "astro": "астро astro",
    "docker": "докер docker контейнер",
    "node": "нода nodejs бэкенд",
    "bun": "бан bun",
    "deno": "дено deno",
    "php": "пхп php",
    "ruby": "руби ruby",
    "java": "джава java",
    "kotlin": "котлин kotlin",
    "swift": "свифт swift apple",
    "dart": "дарт dart flutter",
    "csharp": "сишарп c# dotnet",
    "cplus": "сиплюсплюс c++ cpp",
    "shell": "шелл bash консоль терминал",
    "markdown": "маркдаун md документация текст",
    "yaml": "ямл yaml yml конфиг",
    "xml": "хмл xml",
    "tailwind": "тейлвинд css стили",
    "sass": "сасс scss css стили",
    "vite": "вит vite сборщик",
    "webpack": "вебпак сборщик",
    "terraform": "терраформ облако инфраструктура",
    "graphql": "графql api",
    "vercel": "версель хостинг деплой",
    "netlify": "нетлифай хостинг деплой",
    "cloudflare": "клаудфлер облако воркер",
    "audio": "аудио звук музыка",
    "video": "видео фильм ролик",
    "pdf": "пдф документ книга",
    "csv": "таблица данные csv",
    "xls": "эксель таблица excel",
    "font": "шрифт текст",
    "document": "документ файл текст",
    "text": "текст заметка txt",
    "exe": "программа исполняемый windows",
    "minecraft": "майнкрафт игра",
    "robot": "робот бот автоматизация ии ai",
    "puzzle": "пазл плагин расширение",
    "gear": "шестеренка настройки конфиг",
    "lock": "замок защита приватный пароль",
    "license": "лицензия право",
    "chat": "чат диалог сообщение беседа",
    "forum": "форум обсуждение чат",
    "comment": "комментарий отзыв",
    "bubble": "чат облако сообщение",
    "star": "звезда избранное важное",
    "bookmark": "закладка сохранить",
    "keep": "закрепить пин скрепка",
    "pin": "закрепить пин",
    "home": "дом главная домашняя",
    "work": "работа портфель бизнес задача",
    "rocket": "ракета запуск старт деплой релиз",
    "bug": "баг ошибка жук отладка debug",
    "build": "сборка инструмент ключ ремонт",
    "handyman": "инструменты ремонт утилиты",
    "terminal": "терминал консоль командная строка cli",
    "science": "наука эксперимент тест колба",
    "extension": "расширение плагин аддон пазл",
    "cloud": "облако сервер удаленный",
    "hub": "хаб сеть узел граф",
    "spark": "искра ии ai магия нейросеть",
    "awesome": "магия ии ai звезды авто",
    "smart": "умный бот ии ai",
    "bolt": "молния быстро энергия скорость",
    "speed": "скорость производительность",
    "shield": "щит безопасность защита",
    "verified": "проверено галочка ок",
    "check": "галочка готово выполнено задача",
    "checklist": "чеклист список задач туду todo",
    "task": "задача выполнено чеклист",
    "assignment": "задание задача план",
    "book": "книга гайд документация учеба",
    "article": "статья текст документ",
    "description": "описание документ файл",
    "note": "заметка запись блокнот",
    "edit": "редактировать карандаш правка",
    "lightbulb": "идея лампочка совет мысль",
    "palette": "палитра цвет дизайн тема",
    "package": "пакет коробка посылка модуль",
    "inventory": "архив коробка склад",
    "archive": "архив коробка",
    "inbox": "входящие почта ящик",
    "schedule": "расписание часы время таймер",
    "timer": "таймер время секундомер",
    "history": "история время назад",
    "hourglass": "песочные часы ожидание",
    "search": "поиск лупа найти",
    "filter": "фильтр воронка",
    "settings": "настройки шестеренка параметры",
    "tune": "настройка ползунки тонкая",
    "dashboard": "дашборд панель виджеты",
    "table": "таблица данные",
    "chart": "график диаграмма статистика аналитика",
    "graph": "граф схема сеть диаграмма",
    "tree": "дерево структура ветки иерархия",
    "commit": "коммит git гит",
    "fork": "форк ветка git гит",
    "split": "разделить сплит ветка",
    "route": "маршрут путь навигация",
    "link": "ссылка цепь связь",
    "share": "поделиться экспорт",
    "download": "скачать загрузка",
    "upload": "загрузить отправка",
    "send": "отправить самолет сообщение",
    "delete": "удалить корзина мусор",
    "warning": "внимание предупреждение опасно",
    "error": "ошибка стоп проблема",
    "info": "инфо информация справка",
    "help": "помощь вопрос справка",
    "quiz": "тест квиз вопрос",
    "group": "группа команда люди",
    "person": "человек профиль пользователь",
    "people": "люди пользователь",
    "owl": "сова мудрость ночь",
    "swords": "мечи битва дуэль игра",
    "radar": "радар скан мониторинг",
    "gavel": "молоток закон правила суд",
    "music": "музыка нота аудио",
    "camera": "камера фото снимок",
    "videocam": "видео камера запись",
    "mic": "микрофон голос аудио",
    "volume": "звук громкость аудио",
    "play": "плей запуск воспроизвести",
    "pause": "пауза стоп",
    "stop": "стоп остановка",
    "replay": "повтор заново",
    "refresh": "обновить синхронизация",
    "dark": "тёмная темная ночь луна",
    "light": "светлая солнце день",
    "computer": "компьютер пк десктоп",
    "monitor": "монитор экран дисплей",
    "smartphone": "смартфон телефон мобильный",
    "keyboard": "клавиатура клавиши горячие",
    "mouse": "мышь курсор клик",
    "dock": "док панель окно макет",
    "window": "окно экран",
    "fullscreen": "полный экран развернуть",
    "zoom": "зум масштаб лупа",
    "notifications": "уведомления колокольчик",
    "visibility": "глаз просмотр видимость",
    "language": "язык глобус мир веб интернет",
    "chrome": "хром браузер веб",
    "drive": "диск гугл drive облако",
    "docs": "документы гугл docs",
    "data": "данные json объект код",
    "deployed": "деплой куб 3d релиз",
    "stacks": "стек слои стопка",
    "cleaning": "очистка метла уборка",
    "priority": "приоритет важно срочно восклицание",
    "arrow": "стрелка направление",
    "chevron": "стрелка шеврон",
    "menu": "меню список",
    "more": "еще точки меню",
    "add": "плюс добавить новый",
    "remove": "минус убрать",
    "close": "крестик закрыть",
    "cancel": "отмена крестик",
    "block": "блок запрет стоп",
}

LANGUAGE_FILE_STEMS = {
    "abap", "ada", "assembly", "brainfuck", "c", "carbon", "cel", "clojure",
    "cobol", "coffeescript", "coldfusion", "cplus", "crystal", "csharp", "cuda",
    "dart", "dts", "elixir", "elm", "erlang", "forth", "fortran", "foxpro",
    "fsharp", "func", "gleam", "go", "go-mod", "h", "haml", "haskell", "idris",
    "java", "jinja", "js", "js-test", "jsonnet", "julia", "julia-markdown",
    "kotlin", "lean", "liquid", "lisp", "lua", "luau", "markdoc", "markdown",
    "matlab", "mdx", "nix", "nunjucks", "ocaml", "opencl", "pascal", "perl",
    "php", "pkl", "prolog", "proto", "pug", "python", "r", "racket", "razor",
    "rego", "rescript", "rescript-interface", "ruby", "rust", "sas", "sass",
    "scala", "scheme", "shell", "sml", "solidity", "soy", "starlark", "stylus",
    "svx", "swift", "systemverilog", "tcl", "tex", "tlaplus", "ts", "ts-test",
    "ts-types", "twig", "v", "verilog", "vhdl", "xml", "yaml", "zig",
}

MEDIA_DOC_FILE_STEMS = {
    "audio", "csv", "document", "drawio", "exe", "font", "gear", "gif",
    "http", "i18n", "ignore", "image", "license", "lock", "minecraft",
    "notebook", "patch", "pdf", "puzzle", "robot", "svg", "text", "video", "xls",
}

DEV_AI_MATERIAL_PATTERNS = (
    "Code", "Terminal", "Bug", "Build", "Handyman", "Commit", "Fork",
    "AccountTree", "Extension", "Hub", "DataObject", "DeployedCode", "Robot",
    "SmartToy", "Spark", "AutoAwesome", "Science", "Rocket", "Cloud",
    "Settings", "Tune", "Package", "Inventory", "RegularExpression", "Shield",
    "Lock", "NoEncryption", "Bolt", "Speed", "Radar", "Graph", "Stacks",
    "Computer", "Monitor", "Smartphone", "Keyboard", "Chrome", "Language",
    "Link", "CallSplit", "Route", "Difference", "Tenancy", "Upgrade",
    "CleaningServices", "Cached", "RestartAlt", "Memory", "Dashboard",
    "IpyNotebook", "DominoMask", "HomeRepairService", "SelectWindow",
    "TableChart", "BarChart", "MatchCase", "MatchWord", "ManageSearch",
    "SavedSearch", "FindInPage", "Atr", "AlternateEmail",
)

WORK_CHAT_MATERIAL_PATTERNS = (
    "Chat", "Forum", "Comment", "Reply", "Send", "MarkChat", "Star", "Bookmark",
    "Keep", "Work", "Home", "Inbox", "Archive", "Unarchive", "Article",
    "Description", "Draft", "Edit", "Note", "Book", "ImportContacts",
    "Assignment", "Checklist", "Task", "Ballot", "PlaylistAddCheck", "DoneAll",
    "Check", "Verified", "Lightbulb", "Palette", "Schedule", "Timer", "History",
    "Hourglass", "Pending", "Notifications", "Group", "Person", "EmojiPeople",
    "Accessibility", "Gavel", "License", "Feedback", "Help", "LiveHelp", "Quiz",
    "Info", "Warning", "Error", "PriorityHigh", "GppMaybe", "Owl", "Swords",
    "ReceiptLong", "Toc", "Title", "FormatList", "FormatIndent", "FormatText",
    "AddReaction", "Drive", "Docs", "AttachFile", "FileCopy", "ContentCopy",
    "FileDownload",
)

FOLDER_MATERIAL_NAMES = {
    "FolderIcon",
    "FolderOpenIcon",
    "FolderCodeIcon",
    "FolderOffIcon",
    "CreateNewFolderIcon",
    "FolderRoundedIcon",
    "FolderOpenRoundedIcon",
    "DriveFolderUploadIcon",
}


def humanize_slug(slug: str) -> str:
    parts = [p for p in re.split(r"[-_]+", slug) if p]
    out = []
    acronyms = {
        "ts": "TS", "js": "JS", "tsx": "TSX", "jsx": "JSX", "css": "CSS",
        "html": "HTML", "xml": "XML", "yaml": "YAML", "svg": "SVG", "pdf": "PDF",
        "csv": "CSV", "xls": "XLS", "php": "PHP", "sql": "SQL", "ios": "iOS",
        "api": "API", "sdk": "SDK", "cli": "CLI", "ui": "UI", "ai": "AI",
        "ml": "ML", "mdx": "MDX", "dts": "d.ts", "npm": "npm", "pnpm": "pnpm",
        "swc": "SWC", "sbt": "SBT", "sml": "SML", "tcl": "TCL", "vhdl": "VHDL",
        "gif": "GIF", "exe": "EXE", "http": "HTTP", "i18n": "i18n", "cuda": "CUDA",
        "abap": "ABAP", "sas": "SAS", "tex": "TeX", "r": "R", "c": "C", "h": "H",
        "v": "V", "go": "Go", "cplus": "C++", "csharp": "C#", "fsharp": "F#",
    }
    for p in parts:
        low = p.lower()
        out.append(acronyms.get(low, p.capitalize()))
    return " ".join(out)


def humanize_pascal(name: str) -> str:
    base = re.sub(r"Icon$", "", name)
    spaced = re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[A-Za-z])(?=[0-9])", " ", base)
    return spaced.strip()


def build_tags(tokens: list[str], extra: list[str] | None = None) -> str:
    tags: list[str] = []
    seen: set[str] = set()

    def add_words(text: str) -> None:
        for w in re.split(r"[\s_\-]+", text.lower()):
            if w and w not in seen:
                seen.add(w)
                tags.append(w)

    for tok in tokens:
        low = tok.lower()
        add_words(low)
        if low in COLOR_WORDS:
            add_words(COLOR_WORDS[low])
        if low in RU_TAG_MAP:
            add_words(RU_TAG_MAP[low])
    if extra:
        for ex in extra:
            add_words(ex)
    return " ".join(tags)


def classify_folder_svg(stem: str) -> str:
    if stem in ("folder", "folder-open"):
        return "folders"
    for color in COLOR_WORDS:
        if stem == f"folder-{color}" or stem.startswith(f"folder-{color}-"):
            return "folders"
    return "project_folders"


def classify_file_svg(stem: str) -> str:
    if stem.startswith("brackets-") or stem.startswith("code-"):
        return "languages"
    if stem in LANGUAGE_FILE_STEMS:
        return "languages"
    if stem in MEDIA_DOC_FILE_STEMS:
        return "media_ui"
    return "frameworks"


def classify_material(name: str) -> str:
    if name in FOLDER_MATERIAL_NAMES:
        return "folders"
    for pat in DEV_AI_MATERIAL_PATTERNS:
        if pat in name:
            return "dev"
    for pat in WORK_CHAT_MATERIAL_PATTERNS:
        if pat in name:
            return "work"
    return "media_ui"


def extract_material_symbols(main_js: str) -> list[dict]:
    m1 = main_js.find("var JSa={")
    if m1 == -1:
        raise RuntimeError("Could not find JSa icon registry in main.js")
    m2 = main_js.find("};", m1)
    jsa_body = main_js[m1 + len("var JSa={") : m2]
    pairs = re.findall(r"([A-Za-z0-9_$]+)\s*:\s*([A-Za-z0-9_$]+)", jsa_body)

    items: list[dict] = []
    for icon_name, var_name in pairs:
        pos = main_js.rfind(f"{var_name}=", 0, m1)
        if pos == -1:
            continue
        dn = main_js.find(f"{var_name}.displayName=", pos, pos + 5000)
        snippet = main_js[pos : dn if dn != -1 else pos + 2500]
        m_path = re.search(r'd:\s*["\']([^"\']+)["\']', snippet)
        if not m_path:
            continue
        m_vb = re.search(r'viewBox:\s*["\']([^"\']+)["\']', snippet)
        vb = m_vb.group(1) if m_vb else "0 -960 960 960"
        d = m_path.group(1)

        label = humanize_pascal(icon_name)
        tokens = [w.lower() for w in label.split()]
        cat = classify_material(icon_name)
        items.append({
            "id": f"mat:{icon_name}",
            "name": label,
            "cat": cat,
            "kind": "svg",
            "vb": vb,
            "d": d,
            "tags": build_tags(tokens, [icon_name, "material", "symbol", "иконка"]),
        })
    items.sort(key=lambda x: x["name"].lower())
    return items


def build_catalog(ls_path: Path) -> dict:
    zf = open_embedded_web_zip(ls_path)
    names = zf.namelist()

    folder_items: list[dict] = []
    for rel in sorted(n for n in names if n.startswith("symbols-icons/icons/folders/") and n.endswith(".svg")):
        stem = Path(rel).stem
        label = humanize_slug(stem)
        tokens = stem.split("-")
        cat = classify_folder_svg(stem)
        folder_items.append({
            "id": f"folder:{stem}",
            "name": label,
            "cat": cat,
            "kind": "url",
            "src": f"/symbols-icons/icons/folders/{stem}.svg",
            "tags": build_tags(tokens, [stem, "folder", "папка"]),
        })

    file_items: list[dict] = []
    for rel in sorted(n for n in names if n.startswith("symbols-icons/icons/files/") and n.endswith(".svg")):
        stem = Path(rel).stem
        label = humanize_slug(stem)
        tokens = stem.split("-")
        cat = classify_file_svg(stem)
        extra = [stem]
        if cat == "languages":
            extra.extend(["language", "lang", "язык", "код"])
        elif cat == "frameworks":
            extra.extend(["framework", "tool", "stack", "стек", "фреймворк"])
        file_items.append({
            "id": f"file:{stem}",
            "name": label,
            "cat": cat,
            "kind": "url",
            "src": f"/symbols-icons/icons/files/{stem}.svg",
            "tags": build_tags(tokens, extra),
        })

    main_js = zf.read("main.js").decode("utf-8", errors="replace")
    material_items = extract_material_symbols(main_js)

    # Order: Folders -> Project Folders -> Languages -> Frameworks -> Dev/AI -> Work/Chats -> Media/UI
    cat_order = {
        "folders": 0,
        "project_folders": 1,
        "languages": 2,
        "frameworks": 3,
        "dev": 4,
        "work": 5,
        "media_ui": 6,
    }
    all_items = folder_items + file_items + material_items
    all_items.sort(key=lambda x: (cat_order.get(x["cat"], 99), x["name"].lower()))

    categories = [
        {"id": "folders", "en": "Folders", "ru": "Папки", "uk": "Теки"},
        {"id": "project_folders", "en": "Project Folders", "ru": "Тематические папки", "uk": "Тематичні теки"},
        {"id": "languages", "en": "Languages", "ru": "Языки и код", "uk": "Мови та код"},
        {"id": "frameworks", "en": "Frameworks & Tools", "ru": "Фреймворки и стек", "uk": "Фреймворки та стек"},
        {"id": "dev", "en": "Dev & AI", "ru": "Разработка и ИИ", "uk": "Розробка та ШІ"},
        {"id": "work", "en": "Chats & Work", "ru": "Чаты и задачи", "uk": "Чати та задачі"},
        {"id": "media_ui", "en": "Media & UI", "ru": "Медиа и UI", "uk": "Медіа та UI"},
    ]

    return {
        "version": 1,
        "total": len(all_items),
        "categories": categories,
        "icons": all_items,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Build categorized Antigravity icons catalog")
    parser.add_argument("--ls-bin", type=Path, default=find_language_server())
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()

    if not args.ls_bin.exists():
        print(f"[ERROR] language_server binary not found: {args.ls_bin}", file=sys.stderr)
        return 1

    catalog = build_catalog(args.ls_bin)
    args.out.write_text(
        json.dumps(catalog, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    counts: dict[str, int] = {}
    for icon in catalog["icons"]:
        counts[icon["cat"]] = counts.get(icon["cat"], 0) + 1
    size_kb = args.out.stat().st_size / 1024
    print(f"[OK] Wrote {catalog['total']} icons to {args.out} ({size_kb:.1f} KB)")
    for cat in catalog["categories"]:
        print(f"  - {cat['id']:16s} ({cat['ru']}): {counts.get(cat['id'], 0)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
