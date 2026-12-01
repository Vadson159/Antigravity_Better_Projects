# Antigravity Better Projects

**Arbitrary color palette & 585 categorized searchable icons for both Project Folders and Sidebar Chats in Google Antigravity.**

*Read in other languages: [Русский](README.ru.md)*

A fork of `antigravity-color-labels` expanded to customize both **project folders** and **conversations** in Antigravity's sidebar.

<p align="center">
  <img src="docs/preview-palette.png" alt="Antigravity Better Projects — Arbitrary Color Palette &amp; Fill Styles" width="708" />
  <br />
  <sub><em>Interactive 2D color palette, HEX input, 4 fill modes (Soft, Classic, Vivid, Icon Only), and customized sidebar projects</em></sub>
</p>

<p align="center">
  <img src="docs/preview-icons.png" alt="Antigravity Better Projects — 585 Categorized Searchable Icons" width="848" />
  <br />
  <sub><em>585 built-in Antigravity icons across 7 categories with instant EN / RU search</em></sub>
</p>

## Features

- **Project Folders & Chats**: Customize colors, icons, and badges for both project folders (`Projects`) and individual conversations (with automatic project icon, color, and alias sync in `Pinned Conversations` subtitles).
- **Arbitrary Color Palette Picker**:
  - Interactive 2D Saturation/Value canvas + 360° Hue spectrum slider, direct `#HEX` input, native system color picker / eyedropper, quick presets, and recent colors history.
  - 4 fill styles: **Soft**, **Classic** (muted Photoshop-style dark & light theme fills with automatic contrast-aware text), **Vivid**, and **Icon Only** (accent stripe + icon tint without full row fill).
- **585 Built-in Icons + Emoji + Custom SVG/PNG + Stack Auto-Detect**:
  - **All 585 built-in Antigravity icons** across 7 categories (**Folders**, **Project Folders**, **Languages**, **Frameworks & Tools**, **Dev & AI**, **Chats & Work**, **Media & UI**) + **Recent** + instant EN / RU search.
  - **Emoji icons**: 100+ curated project/dev/status emojis plus a custom input for any Unicode emoji.
  - **Custom SVG / PNG / WebP / ICO uploads**: saved locally in `custom_icons/` with SVG sanitization and instant deletion.
  - **Auto-detect by project stack**: scans project files (`package.json`, `Cargo.toml`, `pyproject.toml`, `go.mod`, `Dockerfile`, `build.gradle.kts`, `favicon.svg`/`favicon.ico`, etc.) and proposes matching framework/language icons or the project's favicon.
- **Status Badges & Visual Project Aliases**:
  - Colored mini status badges (`WIP`, `PROD`, `BUG`, `v2`, or any custom short tag) rendered beside project and chat names.
  - Visual project aliases (e.g. display `Router Setup` instead of `Orange_Router_Setup`) without renaming folders on disk, keeping the original folder name in tooltips.
- **Visual "Project → Chats" Indent Guides**:
  - Optional project-colored vertical indent guide beside expanded project chat lists so project groups stand out clearly from one another.
- **Native Right-Click Menu + `⋮` Dropdown**:
  - Adds a concise **Appearance ▸** submenu (with **Palette…**, **Icon…**, **Badge & Alias…**, quick HiDPI color swatches, **Chat Indent Guides** toggle, and conditional reset actions) with locale-independent menu detection.
  - Injects quick swatches, palette button, and icon picker button into both project and chat `⋮` dropdowns.
- **Performance & Reliability**:
  - Filtered `MutationObserver` (skips AI streaming mutations), memoized style painting, event-delegated icon grid with debounced search, `mtimeMs`-cached `styles.json` reads, structural icon catalog extraction, and automatic catalog rebuild after Antigravity updates.
- **Safe Reversible Patcher + Cross-Platform Scripts + Doctor**: Zero-dependency Python ASAR patcher (`asar_patch.py`), `node --check` validation, `app.asar.bak` backup, `install.sh` / `uninstall.sh` for macOS & Linux, `--action doctor` diagnostics, and post-update `repatch_after_update.py`.

## Installation

### Windows

```powershell
powershell -ExecutionPolicy Bypass -File .\patch.ps1 -ForceClose
```

Or double-click **`Install.cmd`**.

### macOS / Linux

```bash
chmod +x install.sh uninstall.sh
./install.sh --force-close
```

Or manually (close Antigravity first):

```bash
python3 asar_patch.py --action patch
```

## Diagnostics (`doctor`)

Check patch status, ASAR path, backup, `styles.json`, `custom_icons/`, and `icons_catalog.json`:

```bash
python3 asar_patch.py --action doctor
```

## Rebuilding the Icon Catalog

After future Antigravity updates that add new built-in icons, `repatch_after_update.py` automatically rebuilds the catalog when `language_server` changes. You can also run it manually:

```bash
python tools/build_icon_catalog.py
```

## Uninstall / Rollback

- **Windows**: Double-click **`Uninstall.cmd`** or run `powershell -ExecutionPolicy Bypass -File .\unpatch.ps1 -ForceClose`.
- **macOS / Linux**: Run `./uninstall.sh --force-close` or `python3 asar_patch.py --action unpatch`.

## License

[MIT](LICENSE)

---

<p align="center">
  If you enjoy using <strong>Antigravity Better Projects</strong>, consider supporting the project:<br /><br />
  <a href="https://ko-fi.com/vadson"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Support me on Ko-fi" height="54" /></a>
  &nbsp;&nbsp;
  <a href="https://buymeacoffee.com/vadson"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="54" /></a>
</p>
